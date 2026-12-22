// 🔔 EVENTOS DA SIMULAÇÃO NO CLIENTE
// UM ÚNICO tratador para o que o mundo (shared/sim/worldSim.js) avisa ao jogador.
// O multiplayer liga os eventos do socket aqui e o singleplayer liga o onEmit do sim aqui:
// o que acontece na tela é exatamente igual nos dois modos.
//
// ctx = { meuId, ehRede }
//   meuId   → id do jogador no sim ("local" no singleplayer, socket.id no multiplayer)
//   ehRede  → true quando as listas de entidades são cópias vindas da rede (precisam remover quem morreu);
//             false quando as listas são os próprios objetos do sim (o sim já cuida delas)
import { otherPlayers, aplicarEstruturaRede, getEscalaInterpolacaoRede } from './multiplayer.js';
import { LUAS } from '../data/moons.js';
import { weapons } from '../data/weapons.js';
import { birdNests, bees, birds, fishes, jaguars, rabbitHoles, state, zombieSpits } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { adicionarAoInventario, destruirEstrutura, moverRecursoMapa, player } from '../entities/player.js';
import { SONS, tocarOncaComendo, tocarRosnadoArbusto, tocarSom, tocarSomExplosao, tocarSomLua, tocarSomOnca, tocarSomTrovao } from '../audio/sounds.js';
import { hintSystem } from '../ui/hud.js';
import { fecharInventario } from '../ui/menus.js';
import { criarZonaFogoRaio, weatherState } from '../world/weather.js';
import { onBossEvent } from '../render/bossFx.js';
import { spawnTextoFlutuante } from '../core/render/avisos.js';
import { t } from '../lang/i18n.js';
import { portalHappyTime } from './portals.js';
import { isInRiver } from '../world/map.js';

export const EVENTOS_DO_SIM = [
    "world-state", "weather-lightning", "zombie-spit", "zombie-exploded", "entity-killed",
    "take-damage", "structure-placed", "structure-damaged", "structure-destroyed", "resource-respawned", "resource-grown", "resource-destroyed", "bush-picked", "bush-respawned", "bush-burning", "bush-burned", "bush-regrown",
    "plantation-added", "plantation-ready", "plantation-harvested", "plantation-burning", "plantation-extinguished", "plantation-removed", "plant-rejected",
    "hole-added", "hole-updated", "hole-destroyed",
    "nest-added", "nest-updated", "nest-destroyed",
    "hive-created", "hive-grown",
    "player-pinned", "player-released", "fish-bite", "jaguar-event", "fauna-event", "tree-burning", "tree-extinguished", "bush-extinguished", "resource-damaged", "fire-boss-spawned", "drop-collected", "drop-updated", "drop-rejected",
    "boss-telegraph", "boss-impact", "boss-fire", "boss-phase", "leader-order", "bee-swarm"
];

const _faunaMap = new Map();

// 🔊 som posicional com um único objeto de opções reutilizado (o tocarSom lê tudo na hora)
const _optSom = { x: 0, y: 0, alcance: 800 };
function somEm(som, x, y, alcance) {
    if (!state.isGameStarted || !Number.isFinite(x) || !Number.isFinite(y)) return;
    _optSom.x = x; _optSom.y = y; _optSom.alcance = alcance;
    tocarSom(som, _optSom);
}

function acharRecursoDinamico(id, tipo = null) {
    const inicio = state._staticResCount || 0;
    for (let i = inicio; i < state.resources.length; i++) {
        const r = state.resources[i];
        if (r.id === id && (!tipo || r.type === tipo)) return i;
    }
    return -1;
}

function removerPorId(lista, id) {
    for (let i = 0; i < lista.length; i++) {
        if (lista[i].id === id) {
            lista.splice(i, 1);
            return true;
        }
    }
    return false;
}

function multFacaEquipado() {
    const w = weapons[player.weapon];
    if (!w || w.style !== "knife") return 1.0;
    return (w.tier || 0) >= 5 ? 2.0 : 1.5;
}

// ---------- estado do mundo (dia/noite/lua/clima) ----------
export function aplicarEstadoMundo(data) {
    if (!data) return;
    const eraDia = state.isDay;
    const eraSangue = Boolean(state.isBloodMoon);
    const climaAnterior = weatherState.current;

    if (data.worldTime !== undefined) state.worldTime = data.worldTime;
    if (data.isDay !== undefined) state.isDay = data.isDay;
    if (data.dayCount !== undefined) state.dayCount = data.dayCount;
    if (data.isBloodMoon !== undefined) state.isBloodMoon = data.isBloodMoon;

    if (data.currentMoonId !== undefined) {
        state.currentMoon = data.currentMoonId ? (LUAS.find(l => l.id === data.currentMoonId) || null) : null;
    }
    if (data.nightTempProfile !== undefined) {
        state.nightTempProfile = data.nightTempProfile;
    }

    if (eraDia && !state.isDay) {
        state.avisouAnoitecer = false;
        if (state.isBloodMoon) {
            state.showBloodMoonText = 180;
            if (state.isGameStarted) tocarSomLua(null, true);
        } else if (state.currentMoon) {
            state.moonBannerTimer = 300;
            if (state.isGameStarted) tocarSomLua(state.currentMoon.id, false);
        }
        if (state.isGameStarted && !player.dead && state.nightTempProfile !== "mild") {
            hintSystem.show(
                state.nightTempProfile === "cold"
                    ? t("ui.alerts.nightCold")
                    : t("ui.alerts.nightMild"),
                state.nightTempProfile === "cold" ? "alert" : "tip"
            );
        }
    } else if (!eraDia && state.isDay) {
        state.avisouAmanhecer = false;
        if (state.isGameStarted && !player.dead) {
            portalHappyTime(eraSangue ? 1 : 0.6);
            player.daysSurvived = (player.daysSurvived || 1) + 1;
            try {
                const recAtual = Number(localStorage.getItem("zumi_record_dias")) || 1;
                if (player.daysSurvived > recAtual) {
                    localStorage.setItem("zumi_record_dias", player.daysSurvived);
                    const recEl = document.getElementById("menuRecordDays");
                    if (recEl) recEl.textContent = String(player.daysSurvived);
                }
            } catch (e) {}
        }
    }
    if (data.weather && data.weather !== climaAnterior) {
        weatherState.current = data.weather;
        weatherState.isRaining = (data.weather === "rain" || data.weather === "storm");
        state.isRaining = weatherState.isRaining;
        state.currentWeather = data.weather;

        if (state.isGameStarted && !player.dead) {
            if (data.weather === "cloudy") hintSystem.show(t("ui.alerts.weatherCloudy"), "tip");
            else if (data.weather === "rain") hintSystem.show(t("ui.alerts.weatherRain"), "tip");
            else if (data.weather === "storm") {
                hintSystem.show(t("ui.alerts.weatherStorm"), "alert");
                weatherState.rainTextTimer = 240;
            }
        }
    }
}

export function aplicarExtrasMundo(d) {
    rabbitHoles.length = 0;
    if (d && Array.isArray(d.tocas)) {
        d.tocas.forEach(t => rabbitHoles.push({
            id: t.id, x: t.x, y: t.y, r: t.r || 18,
            hp: t.hp ?? 800, maxHp: t.maxHp ?? 800,
            occupied: Boolean(t.occupied)
        }));
    }
    birdNests.length = 0;
    if (d && Array.isArray(d.nests)) {
        d.nests.forEach(n => birdNests.push({
            id: n.id, kind: n.kind || "bird", x: n.x, y: n.y, r: n.r || 16,
            eggs: n.eggs ?? 0, hatched: Boolean(n.hatched),
            onTree: Boolean(n.onTree),
            hp: n.hp ?? 40, maxHp: n.maxHp ?? 40
        }));
    }
    for (let i = state.resources.length - 1; i >= (state._staticResCount || 0); i--) {
        if (state.resources[i].type === "plantacao") state.resources.splice(i, 1);
    }
    if (d && Array.isArray(d.plantations)) d.plantations.forEach(adicionarPlantacao);
    if (d && Array.isArray(d.burnedBushes)) {
        d.burnedBushes.forEach(idx => {
            const b = state.bushesByIdx[idx];
            if (b) { b.dead = true; b.burning = false; b.hasFruit = false; }
        });
    }
    const agoraExtras = (d && (Array.isArray(d.burningBushes) || Array.isArray(d.burningTrees))) ? Date.now() : 0;
    if (d && Array.isArray(d.burningBushes)) {
        d.burningBushes.forEach(info => {
            const b = state.bushesByIdx[info.bushIdx];
            if (b) {
                b.burning = true; b.dead = false; b.hasFruit = false;
                b.burnDuration = 14000;
                b.burnStart = agoraExtras - Math.max(0, 14000 - (info.remainingMs || 14000));
            }
        });
    }
    if (d && Array.isArray(d.modifiedResources)) {
        d.modifiedResources.forEach(m => aplicarAtualizacaoRecurso(m, false));
    }
    if (d && Array.isArray(d.burningTrees)) {
        d.burningTrees.forEach(info => {
            const res = state.mapResourcesByIdx[info.mapIdx];
            if (res && res.alive) {
                res.hp = info.hp;
                res.burning = true;
                res.burnDuration = 10000;
                res.burnStart = agoraExtras - Math.max(0, 10000 - (info.remainingMs || 10000));
            }
        });
    }
    if (d && Array.isArray(d.damagedResources)) {
        d.damagedResources.forEach(info => {
            const res = state.mapResourcesByIdx[info.mapIdx];
            if (res && res.alive) res.hp = info.hp;
        });
    }
    if (d && Array.isArray(d.bossFireZones)) {
        const agoraFx = performance.now();
        d.bossFireZones.forEach(fz => onBossEvent("boss-fire", fz, agoraFx));
    }
    if (d && Array.isArray(d.hives)) {
        for (let i = 0; i < d.hives.length; i++) {
            const hv = d.hives[i];
            const res = state.mapResourcesByIdx[hv.mapIdx];
            if (!res) continue;
            res.hasHive = true;
            res.hiveStage = hv.stage ?? 2;
            res.hiveWasp = Boolean(hv.wasp);
            if (res.ref) {
                res.ref.hasHive = true;
                res.ref.hiveStage = res.hiveStage;
                res.ref.hiveWasp = res.hiveWasp;
            }
        }
    }
}

function aplicarAtualizacaoRecurso(d, comEfeito = true) {
    const res = state.mapResourcesByIdx[d.mapIdx];
    if (!res) return;
    if (res._origR === undefined) res._origR = res.r;
    if (res._origColR === undefined) res._origColR = (res.type === "palm" ? 20 : res.r);
    if (d.x !== undefined && d.y !== undefined) moverRecursoMapa(res, d.x, d.y);
    if (d.stage !== undefined) {
        res.stage = d.stage;
        const escCol = d.stage === 0 ? 0.62 : (d.stage === 1 ? 0.82 : 1.0);
        if (res.type !== "tree" && res.type !== "palm") res.r = Math.max(8, Math.round(res._origR * escCol));
        if (res.ref) res.ref.stage = d.stage;
    }
    if (d.maxHp !== undefined) res.maxHp = d.maxHp;
    if (d.hp !== undefined) res.hp = d.hp;
    if (comEfeito && Math.hypot(player.x - res.x, player.y - res.y) < 1100) {
        const cor = (res.type === "tree" || res.type === "palm") ? "#2ecc71"
            : (res.type === "diamond" ? "#00e5ff"
            : (res.type === "coal" ? "#495057"
            : (res.type === "gold" ? "#f1c40f" : "#95a5a6")));
        createParticles(res.x, res.y, cor, 6, 0.7);
    }
}


function adicionarPlantacao(pl) {
    if (!pl || state.resources.some(r => r.type === "plantacao" && r.id === pl.id)) return;
    state.resources.push({
        type: "plantacao", id: pl.id, x: pl.x, y: pl.y, r: pl.r || 22, hp: 1, maxHp: 1, alive: true,
        fruitId: pl.fruitId, growTimer: pl.growTimer || 0, growTime: pl.growTime || 55, ready: Boolean(pl.ready), fertile: Boolean(pl.fertile)
    });
}

// ---------- pássaros e peixes (só os que estão perto de você) ----------
export function ingerirFauna(w) {
    if (!w) return;
    if (Array.isArray(w.birds)) {
        _faunaMap.clear();
        for (let i = 0; i < birds.length; i++) _faunaMap.set(birds[i].id, birds[i]);
        birds.length = 0;
        for (let i = 0; i < w.birds.length; i++) {
            const s = w.birds[i];
            let b = _faunaMap.get(s.id);
            if (!b) b = { id: s.id, r: 10, maxHp: 15, color: "#ffcc00", wingColor: "#e6b800", active: true, timer: 0, restTimer: 0, stamina: 8 };
            b.tx = s.x; b.ty = s.y; b.ta = s.a;
            if (b.x === undefined) { b.x = s.x; b.y = s.y; b.angle = s.a; }
            b.resting = Boolean(s.rs); b.speed = s.sp; b.maxSpeed = s.ms; b.hp = s.hp; b.active = true;
            b.isBaby = Boolean(s.bb); b.maxHp = s.mh || (b.isBaby ? 8 : 15); b.love = Boolean(s.lv);
            b.genes = s.gn ?? b.genes ?? null;
            birds.push(b);
        }
        _faunaMap.clear();
    }
    if (Array.isArray(w.bees)) {
        _faunaMap.clear();
        for (let i = 0; i < bees.length; i++) _faunaMap.set(bees[i].id, bees[i]);
        bees.length = 0;
        for (let i = 0; i < w.bees.length; i++) {
            const s = w.bees[i];
            let b = _faunaMap.get(s.id);
            if (!b) b = { id: s.id };
            b.tx = s.x; b.ty = s.y; b.ta = s.a;
            if (b.x === undefined) { b.x = s.x; b.y = s.y; b.angle = s.a; }
            b.pollen = Boolean(s.pl);
            b.defending = Boolean(s.df);
            b.wasp = Boolean(s.wp);
            bees.push(b);
        }
        _faunaMap.clear();
    }
    if (Array.isArray(w.fish)) {
        _faunaMap.clear();
        for (let i = 0; i < fishes.length; i++) _faunaMap.set(fishes[i].id, fishes[i]);
        fishes.length = 0;
        for (let i = 0; i < w.fish.length; i++) {
            const s = w.fish[i];
            let f = _faunaMap.get(s.id);
            if (!f) f = { id: s.id, r: 13, alive: true };
            f.tx = s.x; f.ty = s.y; f.ta = s.a;
            if (f.x === undefined) { f.x = s.x; f.y = s.y; f.angle = s.a; }
            f.isBoosting = Boolean(s.b); f.presoNoAnzol = Boolean(s.p);
            f.color = s.c; f.pele = s.pl; f.forma = s.fm || 0; f.alive = true;
            f.hp = s.hp ?? f.hp ?? 35; f.maxHp = s.mh ?? f.maxHp ?? 35;
            f.isBaby = Boolean(s.bb); f.love = Boolean(s.lv);
            f.genes = s.gn ?? f.genes ?? null;
            f.aggro = Boolean(s.ag || (f.genes && f.genes.ag));
            f.spiked = Boolean(s.sk);
            f.shocking = Boolean(s.sh);
            f.isGiantPeaceful = Boolean(s.gp);
            fishes.push(f);
        }
        _faunaMap.clear();
    }
}

function suavizarFaunaLista(lista, fPos, fAng) {
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (e.tx !== undefined) {
            const dx = e.tx - e.x, dy = e.ty - e.y;
            if (dx * dx + dy * dy > 90000) { e.x = e.tx; e.y = e.ty; }
            else { e.x += dx * fPos; e.y += dy * fPos; }
        }
        if (e.ta !== undefined) {
            let da = e.ta - (e.angle || 0);
            while (da < -Math.PI) da += Math.PI * 2;
            while (da > Math.PI) da -= Math.PI * 2;
            e.angle = (e.angle || 0) + da * fAng;
        }
    }
}

// passaros, abelhas e peixes: 10 Hz quando calmos (~5.2), 20 Hz quando em ataque (~3.2)
export function interpolarFauna(dt) {
    const esc = getEscalaInterpolacaoRede();
    let abelhaBrava = false;
    for (let i = 0; i < bees.length; i++) {
        if (bees[i].defending) { abelhaBrava = true; break; }
    }
    const tau = abelhaBrava ? 2.6 : 4.2;
    const fPos = 1 - Math.exp(-dt / (tau * esc));
    const fAng = Math.min(0.85, fPos * 1.4);
    suavizarFaunaLista(birds, fPos, fAng);
    suavizarFaunaLista(bees, fPos, fAng);
    suavizarFaunaLista(fishes, fPos, fAng);
}

// ---------- o tratador único ----------
export function tratarEventoSim(ev, d, ctx = {}) {
    const meuId = ctx.meuId;
    const ehRede = Boolean(ctx.ehRede);
    d = d || {};

    switch (ev) {
        case "world-state":
            aplicarEstadoMundo(d);
            break;

        case "weather-lightning": {
            if (!state.isGameStarted && !state.isSpectatingMenu) return;
            const { x, y } = d;
            const refX = state.isGameStarted ? player.x : (state.menuCamX + 640);
            const refY = state.isGameStarted ? player.y : (state.menuCamY + 360);
            const distRaio = Math.hypot(refX - x, refY - y);
            if (distRaio > 2100) return;
            const pertoFator = Math.max(0.15, 1 - distRaio / 1800);
            weatherState.lightningFlash = Math.max(weatherState.lightningFlash, 0.35 + 0.65 * pertoFator);
            if (state.isGameStarted) {
                state.screenShake = Math.max(state.screenShake, Math.round(16 * pertoFator));
                try { tocarSomTrovao(Math.min(0.95, distRaio / 1600), 0.7 + 0.4 * pertoFator); } catch (e) {}
            }

            const segmentos = [];
            let currX = x + (Math.random() - 0.5) * 180;
            let currY = y - 800;
            for (let s = 0; s < 12; s++) {
                const nextX = (s === 11) ? x : (currX + (x - currX) * 0.35 + (Math.random() - 0.5) * 45);
                const nextY = currY + 800 / 12;
                segmentos.push({ x1: currX, y1: currY, x2: nextX, y2: nextY });
                currX = nextX; currY = nextY;
            }
            weatherState.activeLightnings.push({ x, y, segmentos, life: 9 });
            createParticles(x, y, "#ffffff", 14, 2.0);
            createParticles(x, y, "#ff9800", 10, 1.6);

            if (!player.dead && distRaio < player.r + 32) {
                player.hp -= 20;
                player.lastDamageCause = t("death.lightning");
                player.lastDeathTheme = "lightning";
                player.burnTimer = 180;
                state.screenShake = Math.max(state.screenShake, 24);
                hintSystem.show(t("ui.alerts.lightningHit"), "alert");
            }
            somEm(SONS.raio_estalo, x, y, 1400);
            criarZonaFogoRaio(x, y);
            break;
        }
        case "tree-burning": {
            const res = state.mapResourcesByIdx[d.mapIdx];
            if (res && res.alive) {
                res.hp = d.hp;
                res.burning = true;
                res.burnStart = Date.now();
                res.burnDuration = d.duration || 10000;
                createParticles(res.x, res.y, "#ff5722", 10, 1.3);
            }
            break;
        }
        case "tree-extinguished": {
            const res = state.mapResourcesByIdx[d.mapIdx];
            if (res) {
                if (res.burning) somEm(SONS.fogo_apaga, res.x, res.y, 750);
                res.burning = false;
            }
            break;
        }
        case "bush-extinguished": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b) {
                if (b.burning) somEm(SONS.fogo_apaga, b.x, b.y, 750);
                b.burning = false;
            }
            break;
        }
        case "resource-damaged": {
            const res = state.mapResourcesByIdx[d.mapIdx];
            if (res && res.alive) res.hp = d.hp;
            break;
        }
        case "fire-boss-spawned": {
            if (!state.isGameStarted) break;
            try { tocarSomExplosao(false, d.x, d.y); } catch (e) {}
            state.screenShake = Math.max(state.screenShake, 20);
            hintSystem.show(t("ui.alerts.fireBossSpawned"), "alert");
            break;
        }
        case "hole-added":
            if (d.id && !rabbitHoles.some(h => h.id === d.id)) {
                rabbitHoles.push({
                    id: d.id, x: d.x, y: d.y, r: d.r || 18,
                    hp: d.hp ?? 800, maxHp: d.maxHp ?? 800,
                    occupied: Boolean(d.occupied)
                });
                createParticles(d.x, d.y, "#6d4c41", 8, 0.9);
            }
            break;

        case "hole-updated": {
            const h = rabbitHoles.find(q => q.id === d.id);
            if (h) {
                if (d.hp !== undefined) h.hp = d.hp;
                if (d.maxHp !== undefined) h.maxHp = d.maxHp;
                if (d.occupied !== undefined) h.occupied = Boolean(d.occupied);
            }
            break;
        }

        case "hole-destroyed": {
            removerPorId(rabbitHoles, d.id);
            somEm(SONS.toca_desaba, d.x, d.y, 850);
            createParticles(d.x, d.y, "#5d4037", 14, 1.3);
            createParticles(d.x, d.y, "#8d6e63", 8, 1.0);
            break;
        }
        case "zombie-spit":
            if (!state.isGameStarted && !state.isSpectatingMenu) return;
            if (state.isGameStarted) tocarSom(SONS.cuspe_disparo, { x: d.x, y: d.y });
            zombieSpits.push({
                x: d.x, y: d.y, vx: d.vx, vy: d.vy,
                dist: 0, maxDist: 450, active: true,
                damage: d.damage || 12,
                isFire: Boolean(d.isFire),
                isRadioactive: Boolean(d.isRadioactive),
                isDart: Boolean(d.isDart)
            });
            break;

        case "zombie-exploded":
            if (ehRede) removerPorId(state.zombies, d.id);
            state.explosions.push({ x: d.x, y: d.y, life: 26, max: 26, r: d.r || 140 });
            createParticles(d.x, d.y, "#ff9800", 18, 2.2);
            createParticles(d.x, d.y, "#ffeb3b", 12, 1.8);
            createParticles(d.x, d.y, "#424242", 10, 1.4);
            state.screenShake = Math.max(state.screenShake, 18);
            try { tocarSomExplosao(Boolean(d.toxic), d.x, d.y); } catch (e) {}
            if (d.toxic) {
                state.toxicClouds.push({ x: d.x, y: d.y, r: d.r || 140, life: 300, max: 300 });
                createParticles(d.x, d.y, "#76ff03", 18, 2.0);
            }
            break;

        case "entity-killed": {
            const minha = d.killerId === meuId && !player.dead;
            if (d.kind === "zombie") {
                let tipoZ = d.zombieType || d.type || null;
                if (!tipoZ) {
                    for (let zi = 0; zi < state.zombies.length; zi++) {
                        const zz = state.zombies[zi];
                        if (zz && zz.id === d.id) { tipoZ = zz.type; break; }
                    }
                }
                if (ehRede) removerPorId(state.zombies, d.id);
                createParticles(d.x, d.y, "#6aff6a", 8, 1.0, null, true);
                if (minha) player.kills = (player.kills || 0) + 1;
                if (!player.dead && (tipoZ === "fire_boss" || tipoZ === "blood") && (minha || Math.hypot(player.x - d.x, player.y - d.y) < 1600)) {
                    portalHappyTime(1);
                }
            } else if (d.kind === "jaguar") {
                if (ehRede) removerPorId(jaguars, d.id);
                const corJ = d.isBlackMiniBoss ? "#212121" : (d.isSabertooth ? "#e6c79c" : "#d3a625");
                createParticles(d.x, d.y, corJ, d.isBlackMiniBoss ? 14 : 10, 1.0, null, true);
                if (minha) {
                    const qCarne = d.isBlackMiniBoss ? (d.isBaby ? 2 : 5) : (d.isBaby ? 1 : (d.isSabertooth ? 3 : 2));
                    const idCarne = d.isBaby ? "small_meat" : "meat";
                    adicionarAoInventario(idCarne, qCarne);
                    const basePele = d.isBlackMiniBoss ? (d.isBaby ? 2 : 5) : (d.isBaby ? 1 : 2);
                    const qtdPele = Math.max(1, Math.round(basePele * multFacaEquipado()));
                    adicionarAoInventario("jaguar_pelt", qtdPele);
                    spawnTextoFlutuante(d.x, d.y - 20, `+${qCarne}`, "#f1c40f", idCarne, `+${qtdPele}`, "jaguar_pelt");
                }
            } else if (d.kind === "wolf") {
                if (ehRede) removerPorId(state.wolves, d.id);
                createParticles(d.x, d.y, "#90a4ae", 10, 1.0, null, true);
                if (minha) {
                    const idLobo = d.isBaby ? "small_meat" : "meat";
                    const qLobo = d.isBaby ? 1 : (d.isAlpha ? 2 : 1);
                    adicionarAoInventario(idLobo, qLobo);
                    spawnTextoFlutuante(d.x, d.y - 18, `+${qLobo}`, "#ffb74d", idLobo);
                }
            } else if (d.kind === "animal") {
                const ehJacare = typeof d.id === "string" && d.id.startsWith("jac_");
                const ehCapivara = typeof d.id === "string" && d.id.startsWith("cap_");
                const ehSapo = typeof d.id === "string" && d.id.startsWith("sap_");
                if (ehRede) removerPorId(state.animals, d.id);
                if (ehJacare) somEm(SONS.jacare_morte, d.x, d.y, 1100);
                else if (ehCapivara) somEm(SONS.capivara_morte, d.x, d.y, 850);
                else if (ehSapo && SONS.sapo_mergulho) somEm(SONS.sapo_mergulho, d.x, d.y, 650);
                const corPart = ehJacare ? "#4c6b31" : (ehCapivara ? "#8b5e3c" : (ehSapo ? "#558b2f" : "#fce4ec"));
                createParticles(d.x, d.y, corPart, ehJacare ? 12 : (ehSapo ? 6 : 8), 1.0, null, true);
                if (minha) {
                    if (ehJacare) {
                        const idJac = d.isBaby ? "small_meat" : "meat";
                        const baseJac = d.isAlbinoBoss ? 4 : 2;
                        const qtdJac = d.isBaby ? 1 : Math.max(baseJac, Math.round(baseJac * multFacaEquipado()));
                        adicionarAoInventario(idJac, qtdJac);
                        spawnTextoFlutuante(d.x, d.y - 20, `+${qtdJac}`, "#8bc34a", idJac);
                    } else if (ehCapivara) {
                        const idCap = d.isBaby ? "small_meat" : "meat";
                        const qCap = d.isBaby ? 1 : 2;
                        adicionarAoInventario(idCap, qCap);
                        spawnTextoFlutuante(d.x, d.y - 18, `+${qCap}`, "#ffb74d", idCap);
                    } else if (ehSapo) {
                        adicionarAoInventario("small_meat", 1);
                        spawnTextoFlutuante(d.x, d.y - 14, "+1", "#8bc34a", "small_meat");
                    } else {
                        const idCoe = d.isBaby ? "small_meat" : "meat";
                        adicionarAoInventario(idCoe, 1);
                        spawnTextoFlutuante(d.x, d.y - 16, "+1", "#ffb74d", idCoe);
                    }
                }
            } else if (d.kind === "bird") {
                if (ehRede) removerPorId(birds, d.id);
                createParticles(d.x, d.y, "#ff4d4d", 10, 1.0, null, true);
                createParticles(d.x, d.y, "#ffffff", 5);
                if (minha) {
                    adicionarAoInventario("small_meat", 1);
                    const basePenas = d.feathers || (d.isBaby ? 3 : 8);
                    const qtd = Math.round(basePenas * multFacaEquipado());
                    adicionarAoInventario("feather", qtd);
                    spawnTextoFlutuante(d.x, d.y - 18, "+1", "#eceff1", "small_meat", `+${qtd}`, "feather");
                }
            } else if (d.kind === "fish") {
                if (ehRede) removerPorId(fishes, d.id);
                createParticles(d.x, d.y, "#4fc3f7", 8, 1.0, null, false, true);
                if (minha && !d.caughtByRod) {
                    const fId = d.itemId || "fish";
                    const qPeixe = d.fishCount || 1;
                    adicionarAoInventario(fId, qPeixe);
                    spawnTextoFlutuante(d.x, d.y - 16, `+${qPeixe}`, "#4fc3f7", fId);
                    tocarSom(SONS.agua_anzol, { x: d.x, y: d.y });
                }
            }
            break;
        }
        case "nest-added":
            if (d.id && !birdNests.some(n => n.id === d.id)) {
                birdNests.push({
                    id: d.id, kind: d.kind || "bird", x: d.x, y: d.y, r: d.r || 16,
                    eggs: d.eggs ?? 1, hatched: Boolean(d.hatched),
                    onTree: Boolean(d.onTree),
                    hp: d.hp ?? 40, maxHp: d.maxHp ?? 40
                });
                createParticles(d.x, d.y, "#8d6e63", 6, 0.7);
            }
            break;

        case "nest-updated": {
            const n = birdNests.find(q => q.id === d.id);
            if (n) {
                const antesChocado = Boolean(n.hatched);
                if (d.eggs !== undefined) n.eggs = d.eggs;
                if (d.hatched !== undefined) n.hatched = Boolean(d.hatched);
                if (d.hp !== undefined) n.hp = d.hp;
                if (d.maxHp !== undefined) n.maxHp = d.maxHp;
                if (!antesChocado && n.hatched && SONS.ninho_eclosao) {
                    somEm(SONS.ninho_eclosao, n.x, n.y, 750);
                }
            }
            break;
        }

        case "nest-destroyed": {
            removerPorId(birdNests, d.id);
            somEm(SONS.ninho_quebra, d.x, d.y, 750);
            createParticles(d.x, d.y, "#8d6e63", 8, 1.0);
            break;
        }
        case "take-damage":
            if (player.dead) return;
            if (!ehRede && Date.now() < (player.spawnProtectUntil || 0)) return;
            player.hitTimer = 10;
            player.hp -= d.damage;
            if (d.attackerId && otherPlayers[d.attackerId]) {
                const opA = otherPlayers[d.attackerId];
                player.lastDeathTheme = null;
                player.lastDamageCause = t("death.player", { name: opA.name || "Player" });
                state._hitDirAngle = Math.atan2(opA.y - player.y, opA.x - player.x);
                state._hitDirUntil = Date.now() + 650;
            } else if (d.fromJaguar) {
                player.lastDeathTheme = d.fromBlackMiniBoss ? "black_miniboss" : (d.fromSaber ? "sabertooth" : null);
                player.lastDamageCause = t(d.fromBlackMiniBoss ? "death.black_miniboss" : (d.fromSaber ? "death.sabertooth" : "death.jaguar"));
                if (d.bleedMs > 0) {
                    player.bleedUntil = Date.now() + d.bleedMs;
                    player.bleedHeavy = Boolean(d.fromSaber);
                    player.bleedFromBlack = Boolean(d.fromBlackMiniBoss);
                }
            } else if (d.fromCaiman) {
                player.lastDeathTheme = d.fromAlbinoCaiman ? "albino_caiman" : "caiman";
                player.lastDamageCause = t(d.fromAlbinoCaiman ? "death.albino_caiman" : "death.caiman");
            } else if (d.fromCapybara) {
                player.lastDeathTheme = null;
                player.lastDamageCause = t("death.capybara");
                if (SONS.capivara_cabecada) {
                    tocarSom(SONS.capivara_cabecada);
                    state._playedHitSfxThisFrame = true;
                }
            } else if (d.fromFrog) {
                player.lastDeathTheme = "venom_swarm";
                player.lastDamageCause = t("death.poison_frog");
                createParticles(player.x, player.y, "#ffea00", 6, 0.9);
                createParticles(player.x, player.y, "#d500f9", 4, 0.85);
                if (SONS.sapo_veneno_contato) {
                    tocarSom(SONS.sapo_veneno_contato);
                    state._playedHitSfxThisFrame = true;
                }
            } else if (d.fromWolf) {
                player.lastDeathTheme = d.fromLoneWolf ? "lone_wolf" : "wolf_pack";
                player.lastDamageCause = t(d.fromLoneWolf ? "death.lone_wolf" : "death.wolf");
            } else if (d.fromBee) {
                player.lastDeathTheme = "venom_swarm";
                player.lastDamageCause = t(d.fromWasp ? "death.wasp" : "death.bee");
                if (d.fromBeeVenom) {
                    createParticles(player.x, player.y, "#9ccc65", 6, 0.85, null, false, false, "bubble");
                    createParticles(player.x, player.y, "#ab47bc", 4, 0.75);
                } else {
                    const sx = d.stingX ?? player.x;
                    const sy = d.stingY ?? player.y;
                    player._beeVenomUntil = Date.now() + 3400;
                    createParticles(sx, sy, "#aeea00", 7, 1.0, null, false, false, "bubble");
                    createParticles(sx, sy, "#ab47bc", 5, 0.9);
                }
            } else if (d.fromBomber) {
                player.lastDeathTheme = null;
                player.lastDamageCause = t("death.zombie_explosive");
            } else if (d.fromToxic) {
                player.lastDeathTheme = null;
                player.lastDamageCause = t("death.toxic");
            } else if (d.fromPurpleBrute) {
                player.lastDeathTheme = null;
                player.lastDamageCause = t("death.zombie_purple_titan");
            } else if (d.isRadioactive) {
                player.lastDeathTheme = null;
                player.lastDamageCause = t("death.zombie_radioactive");
            } else if (d.fromFish) {
                player.lastDeathTheme = null;
                player.lastDamageCause = t("death.fish");
                if (d.fromElectric) {
                    createParticles(player.x, player.y, "#00e5ff", 10, 1.2, null, false, false, "star");
                    createParticles(player.x, player.y, "#ffffff", 6, 1.0);
                    state.screenShake = Math.max(state.screenShake, 10);
                } else if (d.fromFishVenom) {
                    createParticles(player.x, player.y, "#9ccc65", 6, 0.85, null, false, false, "bubble");
                    createParticles(player.x, player.y, "#76ff03", 4, 0.7);
                } else {
                    createParticles(player.x, player.y, "#4fc3f7", 8, 1.0, null, false, true);
                }
            } else if (d.fromRabbit) {
                player.lastDeathTheme = null;
                createParticles(player.x, player.y, "#fce4ec", 5, 0.8);
            } else if (d.fromZombie) {
                player.lastDeathTheme = d.zombieType === "fire_boss" ? "fire_boss" : (d.zombieType === "blood" ? "blood_boss" : null);
                const mapaCausaZ = {
                    blood: t("death.boss_blood_moon"),
                    brute: t("death.zombie_brute"),
                    runner: t("death.zombie_runner"),
                    spitter: t("death.zombie_spitter"),
                    healer: t("death.zombie_healer"),
                    fire_boss: t("death.zombie_fire")
                };
                player.lastDamageCause = mapaCausaZ[d.zombieType] || t("death.zombie");
            }
            if (d.knockAngle !== undefined) {
                const force = d.knockForce || 9;
                player.knockVX = Math.cos(d.knockAngle) * force;
                player.knockVY = Math.sin(d.knockAngle) * force;
                state._hitDirAngle = d.knockAngle + Math.PI;
                state._hitDirUntil = Date.now() + 650;
                state.screenShake = Math.max(state.screenShake, d.fromPurpleBrute ? 12 : 9);
            } else {
                state.screenShake = Math.max(state.screenShake, 5);
            }
            if (d.isRadioactive) {
                if (player.radTimer <= 0) player.radTickTimer = 90;
                player.radTimer = 360;
                createParticles(player.x, player.y, "#76ff03", 8, 0.9);
                hintSystem.show(t("ui.alerts.radiationPoison"), "alert");
            }
            if (d.isFireHit && !player.inCabin) {
                player.burnTimer = Math.max(player.burnTimer || 0, 120);
            }
            if (d.isFrostHit && !player.inCabin) {
                player.temp = Math.max(0, (player.temp ?? 100) - 8);
                createParticles(player.x, player.y, "#b3e5fc", 7, 0.9);
            }
            if (d.slowMs > 0) {
                player.slowUntil = Date.now() + d.slowMs;
            }
            if (d.fromPurpleBrute) {
                createParticles(player.x, player.y, "#ad1457", 7, 1.3, null, false, false, "diamond");
                createParticles(player.x, player.y, "#ce93d8", 6, 1.1, null, false, false, "star");
            }
            createParticles(player.x, player.y, "#ff4d4d", 8, 1.2, null, true);
            tocarSom(d.fromFish ? SONS.peixe_mordida : (d.fromBee ? SONS.abelha_picada : SONS.dano_jogador));
            state._playedHitSfxThisFrame = true;
            break;

        case "structure-damaged": {
            const idx = acharRecursoDinamico(d.id);
            if (idx !== -1 && state.resources[idx].alive) {
                const res = state.resources[idx];
                // _hpSom = último hp já "ouvido": reparo não soa como dano e o meu golpe não soa duas vezes
                const antes = res._hpSom ?? (ehRede ? res.hp : (res.maxHp || Infinity));
                if (d.hp < antes && d.hp > 0) somEm(SONS.estrutura_dano, res.x, res.y, 850);
                res._hpSom = d.hp;
                res.hp = d.hp;
            }
            break;
        }
        case "structure-destroyed": {
            const idx = acharRecursoDinamico(d.id);
            if (idx !== -1 && state.resources[idx].alive) destruirEstrutura(state.resources[idx], true);
            break;
        }

        case "resource-respawned": {
            const res = state.mapResourcesByIdx[d.mapIdx];
            if (res) {
                res.burning = false;
                res.alive = true;
                res.respawnTimer = 0;
                if (res.ref) res.ref.active = true;
                aplicarAtualizacaoRecurso(d, true);
            }
            break;
        }
        case "resource-grown": {
            aplicarAtualizacaoRecurso(d, true);
            break;
        }
        case "resource-destroyed": {
            const res = state.mapResourcesByIdx[d.mapIdx];
            if (res) {
                res.burning = false;
                if (res.alive) {
                    res.alive = false;
                    res.respawnTimer = 0;
                    if (res.ref) res.ref.active = false;
                }
            }
            break;
        }
        case "bush-picked": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b && b.isBerryBush) {
                b.hasFruit = false;
                b.respawnTimer = 0;
            }
            break;
        }
        case "bush-respawned": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b && !b.dead && b.isBerryBush) { b.hasFruit = true; b.respawnTimer = 0; }
            break;
        }
        case "bush-burning": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b) {
                b.burning = true;
                b.dead = false;
                b.hasFruit = false;
                b.burnStart = Date.now();
                b.burnDuration = d.duration || 14000;
                createParticles(b.x, b.y, "#ff5722", 12, 1.4);
                createParticles(b.x, b.y, "#ffd54f", 8, 1.0);
                tocarSom(SONS.tocha_equipar, { x: b.x, y: b.y });
            }
            break;
        }
        case "bush-burned": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b) {
                b.burning = false;
                b.dead = true;
                b.hasFruit = false;
                createParticles(b.x, b.y, "#555555", 10, 0.8);
                createParticles(b.x, b.y, "#3e2723", 6, 0.7);
            }
            break;
        }
        case "bush-regrown": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b) {
                b.dead = false;
                b.burning = false;
                if (b.isBerryBush) b.hasFruit = true;
            }
            break;
        }

        // 🌱 plantações
        case "plantation-added":
            adicionarPlantacao(d);
            break;
        case "plantation-ready": {
            const idx = acharRecursoDinamico(d.id, "plantacao");
            if (idx !== -1) {
                const pl = state.resources[idx];
                pl.ready = true;
                pl.growTimer = pl.growTime;
                somEm(SONS.planta_pronta, pl.x, pl.y, 600);
            }
            break;
        }
        case "plantation-harvested": {
            const idx = acharRecursoDinamico(d.id, "plantacao");
            if (idx !== -1) {
                const pl = state.resources[idx];
                pl.ready = false;
                pl.growTimer = 0;
            }
            createParticles(d.x, d.y, "#8bc34a", 8, 1.0);
            if (d.harvesterId === meuId) {
                adicionarAoInventario(d.fruitId, 1);
                if (d.wood > 0) adicionarAoInventario("wood", d.wood);
                if (d.sticks > 0) adicionarAoInventario("sticks", d.sticks);
                if (d.wood > 0 || d.sticks > 0) {
                    spawnTextoFlutuante(d.x, d.y - 22, "+1", "#8bc34a", d.fruitId, `+${d.wood || 1}`, "wood");
                } else {
                    spawnTextoFlutuante(d.x, d.y - 18, "+1", "#8bc34a", d.fruitId);
                }
                tocarSom(SONS.colheita);
            } else {
                somEm(SONS.colheita, d.x, d.y, 650);
            }
            break;
        }
        case "plantation-burning": {
            const idx = acharRecursoDinamico(d.id, "plantacao");
            if (idx !== -1) {
                const pl = state.resources[idx];
                pl.burning = true;
                pl.ready = false;
                pl.burnStart = Date.now();
                pl.burnDuration = d.duration || 10000;
                createParticles(pl.x, pl.y, "#ff5722", 10, 1.2);
                tocarSom(SONS.tocha_equipar, { x: pl.x, y: pl.y });
            }
            break;
        }
        case "plantation-extinguished": {
            const idx = acharRecursoDinamico(d.id, "plantacao");
            if (idx !== -1) {
                const pl = state.resources[idx];
                if (pl.burning) somEm(SONS.fogo_apaga, pl.x, pl.y, 750);
                pl.burning = false;
            }
            break;
        }
        case "plantation-removed": {
            const idx = acharRecursoDinamico(d.id, "plantacao");
            if (idx !== -1) state.resources.splice(idx, 1);
            createParticles(d.x, d.y, (d.burned || d.expired) ? "#555555" : "#8bc34a", 8, 0.9);
            break;
        }
        case "plant-rejected":
            adicionarAoInventario(d.fruitId, 1); // devolve a semente
            tocarSom(SONS.erro);
            hintSystem.show(t("ui.alerts.cantPlantHere"), "alert");
            break;

        // Onca prende / solta o jogador
        case "player-pinned":
            if (player.dead) return;
            if (!ehRede && Date.now() < (player.spawnProtectUntil || 0)) return;
            player.pinnedUntil = Date.now() + (d.ms || 3200);
            player.pinnedBy = d.jaguarId;
            state.inventoryOpen = false;
            state.craftingOpen = false;
            try { fecharInventario(); } catch (e) {}
            state.screenShake = Math.max(state.screenShake, 12);
            createParticles(player.x, player.y, "#ff4d4d", 10, 1.3, null, true);
            tocarSomOnca("mordida");
            hintSystem.show(t("ui.alerts.jaguarPinned"), "alert");
            break;
        case "player-released":
            player.pinnedUntil = 0;
            player.pinnedBy = null;
            if (d.bleedMs > 0) {
                player.bleedUntil = Date.now() + d.bleedMs;
                player.bleedHeavy = Boolean(d.fromSaber);
            }
            if (d.knockAngle !== undefined) {
                player.knockVX = Math.cos(d.knockAngle) * 8;
                player.knockVY = Math.sin(d.knockAngle) * 8;
            }
            break;

        case "fish-bite":
         if (state.isFishing && !state.fishBite) {
             state.fishBite = true;
             state.fishTimer = Math.round(190 - (d.iq || 0.4) * 75);
             state.hookedFishIQ = d.iq ?? 0.5;
             state.hookedFishItem = d.itemId || "fish";
         }
         break;

        case "jaguar-event": {
            if (d.ev === "comer") {
                tocarOncaComendo(d.x, d.y);
            } else if (d.ev === "rosnado_arbusto") {
                tocarRosnadoArbusto(d.x, d.y);
            } else {
                const evSom = d.ev === "pulo" ? "dash" : d.ev === "mordida" ? "mordida" : d.ev === "rugido" ? "rugido" : "cacando";
                tocarSomOnca(evSom, d.x, d.y);
            }
            break;
        }
        case "fauna-event": {
            if (d.ev === "capivara_alarme") {
                somEm(SONS.capivara_alarme, d.x, d.y, 1000);
            } else if (d.ev === "jacare_sibilo") {
                somEm(SONS.jacare_sibilo, d.x, d.y, 850);
            } else if (d.ev === "jacare_mordida") {
                somEm(isInRiver(d.x, d.y) ? SONS.jacare_mordida_agua : SONS.jacare_mordida_terra, d.x, d.y, 1000);
            } else if (d.ev === "jacare_giro") {
                somEm(SONS.jacare_giro, d.x, d.y, 850);
            } else if (d.ev === "jacare_rugido") {
                somEm(SONS.jacare_rugido, d.x, d.y, 1400);
            } else if (d.ev === "sapo_coaxo") {
                if (SONS.sapo_coaxo) somEm(SONS.sapo_coaxo, d.x, d.y, 750);
            } else if (d.ev === "sapo_mergulho") {
                if (SONS.sapo_mergulho) somEm(SONS.sapo_mergulho, d.x, d.y, 700);
            } else if (d.ev === "lobo_uivo") {
                if (SONS.lobo_uivo_ataque) somEm(SONS.lobo_uivo_ataque, d.x, d.y, 1350);
            } else if (d.ev === "zumbi_emerge") {
                if (SONS.zumbi_emerge) somEm(SONS.zumbi_emerge, d.x, d.y, 850);
            } else if (d.ev === "pocao_quebra") {
                if (SONS.pocao_quebra) somEm(SONS.pocao_quebra, d.x, d.y, 850);
            }
            break;
        }
     case "structure-placed":
            aplicarEstruturaRede(d);
            break;

        case "drop-collected":
            if (d.item) {
                adicionarAoInventario(d.item.id, d.item.count);
                spawnTextoFlutuante(d.x, d.y - 16, `+${d.item.count}`, "#ffffff", d.item.id);
                tocarSom(SONS.item_pegar);
                createParticles(d.x, d.y, "#ffffff", 6, 0.8);
            }
            break;

        case "drop-rejected":
            if (d.item && d.item.id && d.item.count > 0) {
                adicionarAoInventario(d.item.id, d.item.count, true);
                tocarSom(SONS.erro);
            }
            break;

        case "drop-updated": {
            const idx = acharRecursoDinamico(d.id);
            if (idx !== -1 && state.resources[idx].alive) {
                const dr = state.resources[idx];
                dr.item = d.item;
                dr._collectingUntil = 0;
            }
            break;
        }
        case "boss-telegraph":
        case "boss-fire":
            if (!state.isGameStarted && !state.isSpectatingMenu) break;
            onBossEvent(ev, d);
            break;
        case "leader-order":
            if (!state.isGameStarted && !state.isSpectatingMenu) break;
            onBossEvent(ev, d);
            if (state.isGameStarted && SONS.zumbi_lider_ordem) somEm(SONS.zumbi_lider_ordem, d.x, d.y, 950);
            break;
        case "boss-impact":
        case "boss-phase":
            if (!state.isGameStarted && !state.isSpectatingMenu) break;
            onBossEvent(ev, d);
            if (state.isGameStarted && Math.hypot(player.x - d.x, player.y - d.y) < 1200) {
                const baseShake = d.shake !== undefined ? Math.round(12 * d.shake) : (d.kind === "stomp" ? 16 : 12);
                if (baseShake > 0) state.screenShake = Math.max(state.screenShake, baseShake);
                try { tocarSomExplosao(false, d.x, d.y); } catch (e) {}
            }
            break;
        case "hive-created":
        case "hive-grown": {
            const res = state.mapResourcesByIdx[d.mapIdx];
            if (res) {
                res.hasHive = true;
                res.hiveStage = d.stage ?? (ev === "hive-created" ? 0 : 2);
                res.hiveWasp = Boolean(d.wasp);
                if (res.ref) {
                    res.ref.hasHive = true;
                    res.ref.hiveStage = res.hiveStage;
                    res.ref.hiveWasp = res.hiveWasp;
                }
                if (Math.hypot(player.x - res.x, player.y - res.y) < 1100) {
                    createParticles(res.x, res.y, d.wasp ? "#ff8f00" : "#ffca28", 6, 0.7);
                }
            }
            break;
        }
        case "bee-swarm":
            if (!state.isGameStarted) break;
            createParticles(d.x, d.y, "#ffca28", 8, 1.0);
            somEm(SONS.abelha_enxame, d.x, d.y, 800);
            if (d.targetId === meuId && !player.dead) {
                hintSystem.show(t("ui.alerts.beeSwarm"), "alert");
            }
            break;
    }
}
