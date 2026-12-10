// 🔔 EVENTOS DA SIMULAÇÃO NO CLIENTE
// UM ÚNICO tratador para o que o mundo (shared/sim/worldSim.js) avisa ao jogador.
// O multiplayer liga os eventos do socket aqui e o singleplayer liga o onEmit do sim aqui:
// o que acontece na tela é exatamente igual nos dois modos.
//
// ctx = { meuId, ehRede }
//   meuId   → id do jogador no sim ("local" no singleplayer, socket.id no multiplayer)
//   ehRede  → true quando as listas de entidades são cópias vindas da rede (precisam remover quem morreu);
//             false quando as listas são os próprios objetos do sim (o sim já cuida delas)
import { otherPlayers, aplicarEstruturaRede } from './multiplayer.js';
import { LUAS } from '../data/moons.js';
import { LIMITES } from '../data/recipes.js';
import { birdNests, bees, birds, fishes, jaguars, rabbitHoles, state, zombieSpits } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { adicionarAoInventario, destruirEstrutura, moverRecursoMapa, player } from '../entities/player.js';
import { SONS, tocarOncaComendo, tocarRosnadoArbusto, tocarSom, tocarSomExplosao, tocarSomLua, tocarSomOnca, tocarSomTrovao } from '../audio/sounds.js';
import { hintSystem } from '../ui/hud.js';
import { fecharInventario } from '../ui/menus.js';
import { criarZonaFogoRaio, weatherState } from '../world/weather.js';

export const EVENTOS_DO_SIM = [
    "world-state", "weather-lightning", "zombie-spit", "zombie-exploded", "entity-killed",
    "take-damage", "structure-placed", "structure-damaged", "structure-destroyed", "resource-respawned", "resource-grown", "resource-destroyed", "bush-picked", "bush-respawned", "bush-burning", "bush-burned", "bush-regrown",
    "plantation-added", "plantation-ready", "plantation-harvested", "plantation-burning", "plantation-extinguished", "plantation-removed", "plant-rejected",
    "hole-added", "hole-updated", "hole-destroyed",
    "nest-added", "nest-updated", "nest-destroyed",
    "player-pinned", "player-released", "fish-bite", "jaguar-event", "tree-burning", "tree-extinguished", "bush-extinguished", "resource-damaged", "fire-boss-spawned", "drop-collected", "drop-updated"
];

// ---------- estado do mundo (dia/noite/lua/clima) ----------
export function aplicarEstadoMundo(data) {
    if (!data) return;
    const eraDia = state.isDay;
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
            tocarSomLua(null, true);
        } else if (state.currentMoon) {
            state.moonBannerTimer = 300;
            tocarSomLua(state.currentMoon.id, false);
        }
        if (state.isGameStarted && !player.dead && state.nightTempProfile !== "mild") {
            hintSystem.show(
                state.nightTempProfile === "cold"
                    ? "❄️ Esta noite será bem fria, especialmente na madrugada!"
                    : "🌤️ Esta noite está mais amena e quentinha.",
                state.nightTempProfile === "cold" ? "alert" : "tip"
            );
        }
    } else if (!eraDia && state.isDay) {
        state.avisouAmanhecer = false;
        if (state.isGameStarted && !player.dead) {
            player.daysSurvived = (player.daysSurvived || 1) + 1;
        }
    }
    if (data.weather && data.weather !== climaAnterior) {
        weatherState.current = data.weather;
        weatherState.isRaining = (data.weather === "rain" || data.weather === "storm");
        state.isRaining = weatherState.isRaining;
        state.currentWeather = data.weather;

        if (state.isGameStarted && !player.dead) {
            if (data.weather === "cloudy") hintSystem.show("O céu está ficando nublado...", "tip");
            else if (data.weather === "rain") hintSystem.show("Começou a chover!", "tip");
            else if (data.weather === "storm") {
                hintSystem.show("TEMPESTADE SE APROXIMANDO! Cuidado com os raios!", "alert");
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
            id: n.id, x: n.x, y: n.y, r: n.r || 16,
            eggs: n.eggs ?? 0, hatched: Boolean(n.hatched),
            onTree: Boolean(n.onTree),
            hp: n.hp ?? 40, maxHp: n.maxHp ?? 40
        }));
    }
    state.resources = state.resources.filter(r => r.type !== "plantacao");
    if (d && Array.isArray(d.plantations)) d.plantations.forEach(adicionarPlantacao);
    if (d && Array.isArray(d.burnedBushes)) {
        d.burnedBushes.forEach(idx => {
            const b = state.bushesByIdx[idx];
            if (b) { b.dead = true; b.burning = false; b.hasFruit = false; }
        });
    }
    if (d && Array.isArray(d.burningBushes)) {
        const agoraB = Date.now();
        d.burningBushes.forEach(info => {
            const b = state.bushesByIdx[info.bushIdx];
            if (b) {
                b.burning = true; b.dead = false; b.hasFruit = false;
                b.burnDuration = 14000;
                b.burnStart = agoraB - Math.max(0, 14000 - (info.remainingMs || 14000));
            }
        });
    }
    if (d && Array.isArray(d.modifiedResources)) {
        d.modifiedResources.forEach(m => aplicarAtualizacaoRecurso(m, false));
    }
    if (d && Array.isArray(d.burningTrees)) {
        const agoraT = Date.now();
        d.burningTrees.forEach(info => {
            const res = state.mapResourcesByIdx[info.mapIdx];
            if (res && res.alive) {
                res.hp = info.hp;
                res.burning = true;
                res.burnDuration = 10000;
                res.burnStart = agoraT - Math.max(0, 10000 - (info.remainingMs || 10000));
            }
        });
    }
    if (d && Array.isArray(d.damagedResources)) {
        d.damagedResources.forEach(info => {
            const res = state.mapResourcesByIdx[info.mapIdx];
            if (res && res.alive) res.hp = info.hp;
        });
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
        const porId = new Map(birds.map(b => [b.id, b]));
        const nova = [];
        for (const s of w.birds) {
            let b = porId.get(s.id);
            if (!b) b = { id: s.id, r: 10, maxHp: 15, color: "#ffcc00", wingColor: "#e6b800", active: true, timer: 0, restTimer: 0, stamina: 8 };
            b.tx = s.x; b.ty = s.y;
            if (b.x === undefined) { b.x = s.x; b.y = s.y; }
            b.angle = s.a; b.resting = Boolean(s.rs); b.speed = s.sp; b.maxSpeed = s.ms; b.hp = s.hp; b.active = true;
            b.isBaby = Boolean(s.bb); b.maxHp = s.mh || (b.isBaby ? 8 : 15); b.love = Boolean(s.lv);
            b.genes = s.gn ?? b.genes ?? null;
            nova.push(b);
        }
        birds.length = 0;
        nova.forEach(b => birds.push(b));
    }
    if (Array.isArray(w.bees)) {
        const porId = new Map(bees.map(b => [b.id, b]));
        const nova = [];
        for (const s of w.bees) {
            let b = porId.get(s.id);
            if (!b) b = { id: s.id };
            b.tx = s.x; b.ty = s.y;
            if (b.x === undefined) { b.x = s.x; b.y = s.y; }
            b.angle = s.a; b.pollen = Boolean(s.pl);
            nova.push(b);
        }
        bees.length = 0;
        nova.forEach(b => bees.push(b));
    }
    if (Array.isArray(w.fish)) {
        const porId = new Map(fishes.map(f => [f.id, f]));
        const nova = [];
        for (const s of w.fish) {
            let f = porId.get(s.id);
            if (!f) f = { id: s.id, r: 13, alive: true };
            f.tx = s.x; f.ty = s.y;
            if (f.x === undefined) { f.x = s.x; f.y = s.y; }
            f.angle = s.a; f.isBoosting = Boolean(s.b); f.presoNoAnzol = Boolean(s.p);
            f.color = s.c; f.pele = s.pl; f.forma = s.fm || 0; f.alive = true;
            f.hp = s.hp ?? f.hp ?? 35; f.maxHp = s.mh ?? f.maxHp ?? 35;
            f.isBaby = Boolean(s.bb); f.love = Boolean(s.lv);
            f.genes = s.gn ?? f.genes ?? null;
            f.aggro = Boolean(s.ag || (f.genes && f.genes.ag));
            nova.push(f);
        }
        fishes.length = 0;
        nova.forEach(f => fishes.push(f));
    }
}

// pássaros/peixes vindos da rede chegam a 10 Hz: suaviza até a posição nova
export function interpolarFauna(dt) {
    const f = Math.min(0.9, 0.3 * dt);
    for (const b of birds) if (b.tx !== undefined) { b.x += (b.tx - b.x) * f; b.y += (b.ty - b.y) * f; }
    for (const b of bees) if (b.tx !== undefined) { b.x += (b.tx - b.x) * f; b.y += (b.ty - b.y) * f; }
    for (const p of fishes) if (p.tx !== undefined) { p.x += (p.tx - p.x) * f; p.y += (p.ty - p.y) * f; }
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
            if (!state.isGameStarted || player.dead) return;
            const { x, y } = d;
            const distRaio = Math.hypot(player.x - x, player.y - y);
            if (distRaio > 2100) return;
            const pertoFator = Math.max(0.15, 1 - distRaio / 1800);
            weatherState.lightningFlash = Math.max(weatherState.lightningFlash, 0.35 + 0.65 * pertoFator);
            state.screenShake = Math.max(state.screenShake, Math.round(16 * pertoFator));
            try { tocarSomTrovao(Math.min(0.95, distRaio / 1600), 0.7 + 0.4 * pertoFator); } catch (e) {}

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

            if (Math.hypot(player.x - x, player.y - y) < player.r + 32) {
                player.hp -= 20;
                player.lastDamageCause = "⚡ Atingido por um raio!";
                player.burnTimer = 180;
                state.screenShake = Math.max(state.screenShake, 24);
                hintSystem.show("VOCÊ FOI ATINGIDO POR UM RAIO! ENTRE NA ÁGUA!", "alert");
            }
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
            if (res) res.burning = false;
            break;
        }
        case "bush-extinguished": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b) b.burning = false;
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
            hintSystem.show("🔥 UM ZUMBI DE FOGO SURGIU NO IMPACTO DO RAIO! VEJA O MINIMAPA!", "alert");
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
            const i = rabbitHoles.findIndex(q => q.id === d.id);
            if (i !== -1) rabbitHoles.splice(i, 1);
            createParticles(d.x, d.y, "#5d4037", 14, 1.3);
            createParticles(d.x, d.y, "#8d6e63", 8, 1.0);
            break;
        }
        case "zombie-spit":
            if (!state.isGameStarted) return;
            tocarSom(SONS.cuspe_disparo, { x: d.x, y: d.y });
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
            if (ehRede) {
                const idx = state.zombies.findIndex(z => z.id === d.id);
                if (idx !== -1) state.zombies.splice(idx, 1);
            }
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
                if (ehRede) { const i = state.zombies.findIndex(z => z.id === d.id); if (i !== -1) state.zombies.splice(i, 1); }
                createParticles(d.x, d.y, "#6aff6a", 8, 1.0, null, true);
                if (minha) player.kills = (player.kills || 0) + 1;
            } else if (d.kind === "jaguar") {
                if (ehRede) { const i = jaguars.findIndex(j => j.id === d.id); if (i !== -1) jaguars.splice(i, 1); }
                createParticles(d.x, d.y, "#d3a625", 10, 1.0, null, true);
                if (minha) {
                    adicionarAoInventario(d.isBaby ? "small_meat" : "meat", d.isBaby ? 1 : 2);
                    const multP = (player.weapon === 26) ? 2.0 : ((player.weapon === 13) ? 1.5 : 1.0);
                    const qtdPele = Math.max(1, Math.round((d.isBaby ? 1 : 2) * multP));
                    adicionarAoInventario("jaguar_pelt", qtdPele);
                }
            } else if (d.kind === "wolf") {
                if (ehRede) { const i = state.wolves.findIndex(w => w.id === d.id); if (i !== -1) state.wolves.splice(i, 1); }
                createParticles(d.x, d.y, "#90a4ae", 10, 1.0, null, true);
                if (minha) adicionarAoInventario("meat", d.isAlpha ? 2 : 1);
            } else if (d.kind === "animal") {
                if (ehRede) { const i = state.animals.findIndex(a => a.id === d.id); if (i !== -1) state.animals.splice(i, 1); }
                createParticles(d.x, d.y, "#fce4ec", 8, 1.0, null, true);
                if (minha) adicionarAoInventario(d.isBaby ? "small_meat" : "meat", 1);
            } else if (d.kind === "bird") {
                if (ehRede) { const i = birds.findIndex(b => b.id === d.id); if (i !== -1) birds.splice(i, 1); }
                createParticles(d.x, d.y, "#ff4d4d", 10, 1.0, null, true);
                createParticles(d.x, d.y, "#ffffff", 5);
                if (minha) {
                    adicionarAoInventario("small_meat", 1);
                    const mult = (player.weapon === 26) ? 2.0 : ((player.weapon === 13) ? 1.5 : 1.0);
                    const basePenas = d.feathers || (d.isBaby ? 3 : 8);
                    const qtd = Math.round(basePenas * mult);
                    adicionarAoInventario("feather", qtd);
                }
            } else if (d.kind === "fish") {
                if (ehRede) { const i = fishes.findIndex(f => f.id === d.id); if (i !== -1) fishes.splice(i, 1); }
                createParticles(d.x, d.y, "#4fc3f7", 8, 1.0, null, false, true);
                if (minha && !d.caughtByRod) {
                    adicionarAoInventario(d.itemId || "fish", 1);
                    tocarSom(SONS.agua_anzol, { x: d.x, y: d.y });
                }
            }
            break;
        }
        case "nest-added":
            if (d.id && !birdNests.some(n => n.id === d.id)) {
                birdNests.push({
                    id: d.id, x: d.x, y: d.y, r: d.r || 16,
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
                if (d.eggs !== undefined) n.eggs = d.eggs;
                if (d.hatched !== undefined) n.hatched = Boolean(d.hatched);
                if (d.hp !== undefined) n.hp = d.hp;
                if (d.maxHp !== undefined) n.maxHp = d.maxHp;
            }
            break;
        }

        case "nest-destroyed": {
            const i = birdNests.findIndex(q => q.id === d.id);
            if (i !== -1) birdNests.splice(i, 1);
            createParticles(d.x, d.y, "#8d6e63", 8, 1.0);
            break;
        }
        case "take-damage":
            player.hitTimer = 10;
            if (player.dead) return;
            player.hp -= d.damage;
            if (d.attackerId && otherPlayers[d.attackerId]) {
                player.lastDamageCause = `⚔️ Eliminado por ${otherPlayers[d.attackerId].name || "outro jogador"}!`;
            } else if (d.fromJaguar) {
                player.lastDamageCause = "🐆 Atacado por uma Onça!";
            } else if (d.fromWolf) {
                player.lastDamageCause = "🐺 Atacado por uma matilha de Lobos!";
            } else if (d.fromBomber) {
                player.lastDamageCause = "💣 Explodido por um Zumbi Explosivo!";
            } else if (d.fromToxic) {
                player.lastDamageCause = "☣️ Sufocado por uma nuvem tóxica!";
            } else if (d.fromPurpleBrute) {
                player.lastDamageCause = "🟣 Esmagado por um Brutamontes Mutante!";
            } else if (d.isRadioactive) {
                player.lastDamageCause = "☢️ Morto por um Zumbi Radioativo!";
            } else if (d.fromFish) {
             player.lastDamageCause = "🐟 Mordido por um peixe predador!";
             createParticles(player.x, player.y, "#4fc3f7", 8, 1.0, null, false, true);
            } else if (d.fromZombie) {
                const nomesZ = { blood: "Zumbi da Lua de Sangue", brute: "Brutamontes", runner: "Zumbi Corredor", spitter: "Zumbi Cuspidor", fire_boss: "Zumbi de Fogo (Boss)" };
                player.lastDamageCause = `🧟 Morto por um ${nomesZ[d.zombieType] || "Zumbi"}!`;
            }
            if (d.knockAngle !== undefined) {
                const force = d.knockForce || 9;
                player.knockVX = Math.cos(d.knockAngle) * force;
                player.knockVY = Math.sin(d.knockAngle) * force;
                state.screenShake = Math.max(state.screenShake, d.fromPurpleBrute ? 12 : 9);
            } else {
                state.screenShake = Math.max(state.screenShake, 5);
            }
            if (d.isRadioactive) {
                player.radTimer = 360;
                player.radTickTimer = 90;
                createParticles(player.x, player.y, "#76ff03", 8, 0.9);
                hintSystem.show("VOCÊ FOI ENVENENADO POR RADIAÇÃO!", "alert");
            }
            if (d.isFireHit && !player.inCabin) {
                player.burnTimer = Math.max(player.burnTimer || 0, 120);
            }
            if (d.fromPurpleBrute) {
                createParticles(player.x, player.y, "#ad1457", 7, 1.3, null, false, false, "diamond");
                createParticles(player.x, player.y, "#ce93d8", 6, 1.1, null, false, false, "star");
            }
            createParticles(player.x, player.y, "#ff4d4d", 8, 1.2, null, true);
            tocarSom(d.fromFish ? SONS.peixe_mordida : SONS.dano_jogador);
            state._playedHitSfxThisFrame = true;
            break;

        case "structure-damaged": {
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const r = state.resources[i];
                if (r.id === d.id && r.alive) { r.hp = d.hp; break; }
            }
            break;
        }
        case "structure-destroyed": {
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const r = state.resources[i];
                if (r.id === d.id && r.alive) { destruirEstrutura(r, true); break; }
            }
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
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const pl = state.resources[i];
                if (pl.type === "plantacao" && pl.id === d.id) { pl.ready = true; pl.growTimer = pl.growTime; break; }
            }
            break;
        }
        case "plantation-harvested": {
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const pl = state.resources[i];
                if (pl.type === "plantacao" && pl.id === d.id) { pl.ready = false; pl.growTimer = 0; break; }
            }
            createParticles(d.x, d.y, "#8bc34a", 8, 1.0);
            if (d.harvesterId === meuId) {
                adicionarAoInventario(d.fruitId, 1);
                tocarSom(SONS.fruta);
            }
            break;
        }
        case "plantation-burning": {
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const pl = state.resources[i];
                if (pl.type === "plantacao" && pl.id === d.id) {
                    pl.burning = true;
                    pl.ready = false;
                    pl.burnStart = Date.now();
                    pl.burnDuration = d.duration || 10000;
                    createParticles(pl.x, pl.y, "#ff5722", 10, 1.2);
                    tocarSom(SONS.tocha_equipar, { x: pl.x, y: pl.y });
                    break;
                }
            }
            break;
        }
        case "plantation-extinguished": {
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const pl = state.resources[i];
                if (pl.type === "plantacao" && pl.id === d.id) { pl.burning = false; break; }
            }
            break;
        }
        case "plantation-removed": {
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const pl = state.resources[i];
                if (pl.type === "plantacao" && pl.id === d.id) { state.resources.splice(i, 1); break; }
            }
            createParticles(d.x, d.y, (d.burned || d.expired) ? "#555555" : "#8bc34a", 8, 0.9);
            break;
        }
        case "plant-rejected":
            adicionarAoInventario(d.fruitId, 1); // devolve a semente
            tocarSom(SONS.erro);
            hintSystem.show("NÃO DÁ PARA PLANTAR AQUI!", "alert");
            break;

        // 🐆 onça prende / solta o jogador
        case "player-pinned":
            if (player.dead) return;
            player.pinnedUntil = Date.now() + (d.ms || 3200);
            player.pinnedBy = d.jaguarId;
            state.inventoryOpen = false;
            state.craftingOpen = false;
            try { fecharInventario(); } catch (e) {}
            state.screenShake = Math.max(state.screenShake, 12);
            createParticles(player.x, player.y, "#ff4d4d", 10, 1.3, null, true);
            tocarSomOnca("mordida");
            hintSystem.show("A ONÇA TE PRENDEU! Aperte ataque/movimento bem rápido para se debater!", "alert");
            break;
        case "player-released":
            player.pinnedUntil = 0;
            player.pinnedBy = null;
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
     case "structure-placed":
            aplicarEstruturaRede(d);
            break;

        case "drop-collected":
            if (d.item) {
                adicionarAoInventario(d.item.id, d.item.count);
                tocarSom(SONS.item_pegar);
                createParticles(d.x, d.y, "#ffffff", 6, 0.8);
            }
            break;

        case "drop-updated": {
            for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                const dr = state.resources[i];
                if (dr.id === d.id && dr.alive) {
                    dr.item = d.item;
                    dr._collectingUntil = 0;
                    break;
                }
            }
            break;
        }
    }
}
