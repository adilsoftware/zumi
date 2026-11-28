// 🔔 EVENTOS DA SIMULAÇÃO NO CLIENTE
// UM ÚNICO tratador para o que o mundo (shared/sim/worldSim.js) avisa ao jogador.
// O multiplayer liga os eventos do socket aqui e o singleplayer liga o onEmit do sim aqui:
// o que acontece na tela é exatamente igual nos dois modos.
//
// ctx = { meuId, ehRede }
//   meuId   → id do jogador no sim ("local" no singleplayer, socket.id no multiplayer)
//   ehRede  → true quando as listas de entidades são cópias vindas da rede (precisam remover quem morreu);
//             false quando as listas são os próprios objetos do sim (o sim já cuida delas)
import { otherPlayers } from './multiplayer.js';
import { LUAS } from '../data/moons.js';
import { LIMITES } from '../data/recipes.js';
import { birdNests, birds, fishes, jaguars, rabbitHoles, state, zombieSpits } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { adicionarAoInventario, destruirEstrutura, player } from '../entities/player.js';
import { SONS, tocarSom, tocarSomExplosao, tocarSomLua, tocarSomOnca, tocarSomTrovao } from '../audio/sounds.js';
import { hintSystem } from '../ui/hud.js';
import { fecharInventario } from '../ui/menus.js';
import { criarZonaFogoRaio, weatherState } from '../world/weather.js';

export const EVENTOS_DO_SIM = [
    "world-state", "weather-lightning", "zombie-spit", "zombie-exploded", "entity-killed",
    "take-damage", "structure-damaged", "structure-destroyed", "resource-respawned", "bush-respawned",
    "plantation-added", "plantation-ready", "plantation-removed", "plant-rejected",
    "hole-added", "hole-updated", "hole-destroyed",
    "nest-added", "nest-updated", "nest-destroyed",
    "player-pinned", "player-released", "fish-bite", "jaguar-event"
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

    if (eraDia && !state.isDay) {
        state.avisouAnoitecer = false;
        if (state.isBloodMoon) {
            state.showBloodMoonText = 180;
            tocarSomLua(null, true);
        } else if (state.currentMoon) {
            state.moonBannerTimer = 300;
            tocarSomLua(state.currentMoon.id, false);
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
            hp: n.hp ?? 40, maxHp: n.maxHp ?? 40
        }));
    }
    state.resources = state.resources.filter(r => r.type !== "plantacao");
    if (d && Array.isArray(d.plantations)) d.plantations.forEach(adicionarPlantacao);
}


function adicionarPlantacao(pl) {
    if (!pl || state.resources.some(r => r.type === "plantacao" && r.id === pl.id)) return;
    state.resources.push({
        type: "plantacao", id: pl.id, x: pl.x, y: pl.y, r: pl.r || 16, hp: 1, maxHp: 1, alive: true,
        fruitId: pl.fruitId, growTimer: pl.growTimer || 0, growTime: pl.growTime || 90, ready: Boolean(pl.ready)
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
            b.isBaby = Boolean(s.bb); b.love = Boolean(s.lv);
            b.genes = s.gn ?? b.genes ?? null;
            nova.push(b);
        }
        birds.length = 0;
        nova.forEach(b => birds.push(b));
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
            weatherState.lightningFlash = 1.0;
            state.screenShake = Math.max(state.screenShake, 16);
            try { tocarSomTrovao(); } catch (e) {}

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
            tocarSom(SONS.cuspe_disparo, { x: d.x, y: d.y });
            zombieSpits.push({
                x: d.x, y: d.y, vx: d.vx, vy: d.vy,
                dist: 0, maxDist: 450, active: true,
                damage: d.damage || 12,
                isFire: Boolean(d.isFire),
                isRadioactive: Boolean(d.isRadioactive)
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
            const minha = d.killerId === meuId;
            if (d.kind === "zombie") {
                if (ehRede) { const i = state.zombies.findIndex(z => z.id === d.id); if (i !== -1) state.zombies.splice(i, 1); }
                createParticles(d.x, d.y, "#6aff6a", 8, 1.0, null, true);
                if (minha) player.kills = (player.kills || 0) + 1;
            } else if (d.kind === "jaguar") {
                if (ehRede) { const i = jaguars.findIndex(j => j.id === d.id); if (i !== -1) jaguars.splice(i, 1); }
                createParticles(d.x, d.y, "#d3a625", 10, 1.0, null, true);
                if (minha) adicionarAoInventario(d.isBaby ? "small_meat" : "meat", d.isBaby ? 1 : 2);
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
                    const mult = (player.weapon === 13) ? 1.5 : 1.0;
                    const basePenas = d.isBaby ? (Math.random() < 0.5 ? 3 : 4) : (Math.random() < 0.5 ? 8 : 10);
                    const qtd = Math.round(basePenas * mult);
                    player.feather = Math.min(LIMITES.penas, player.feather + qtd);
                    adicionarAoInventario("feather", qtd);
                }
            } else if (d.kind === "fish") {
                if (ehRede) { const i = fishes.findIndex(f => f.id === d.id); if (i !== -1) fishes.splice(i, 1); }
            }
            break;
        }
        case "nest-added":
            if (d.id && !birdNests.some(n => n.id === d.id)) {
                birdNests.push({
                    id: d.id, x: d.x, y: d.y, r: d.r || 16,
                    eggs: d.eggs ?? 1, hatched: Boolean(d.hatched),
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
            if (player.dead) return;
            player.hp -= d.damage;
            if (d.attackerId && otherPlayers[d.attackerId]) {
                player.lastDamageCause = `⚔️ Eliminado por ${otherPlayers[d.attackerId].name || "outro jogador"}!`;
            } else if (d.fromJaguar) {
                player.lastDamageCause = "🐆 Atacado por uma Onça!";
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
                const nomesZ = { blood: "Zumbi da Lua de Sangue", brute: "Brutamontes", runner: "Zumbi Corredor", spitter: "Zumbi Cuspidor" };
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
            if (d.fromPurpleBrute) {
                createParticles(player.x, player.y, "#ad1457", 7, 1.3, null, false, false, "diamond");
                createParticles(player.x, player.y, "#ce93d8", 6, 1.1, null, false, false, "star");
            }
            createParticles(player.x, player.y, "#ff4d4d", 8, 1.2, null, true);
            tocarSom(SONS.dano_jogador);
            state._playedHitSfxThisFrame = true;
            break;

        case "structure-damaged": {
            const r = state.resources.find(item => item.id === d.id && item.alive);
            if (r) r.hp = d.hp;
            break;
        }
        case "structure-destroyed": {
            const r = state.resources.find(item => item.id === d.id && item.alive);
            if (r) destruirEstrutura(r, true);
            break;
        }

        case "resource-respawned": {
            const res = state.mapResourcesByIdx[d.mapIdx];
            if (res && !res.alive) {
                res.alive = true;
                res.respawnTimer = 0;
                res.hp = res.maxHp || 100;
                if (res.ref) res.ref.active = true;
            }
            break;
        }
        case "bush-respawned": {
            const b = state.bushesByIdx[d.bushIdx];
            if (b && b.isBerryBush) { b.hasFruit = true; b.respawnTimer = 0; }
            break;
        }

        // 🌱 plantações
        case "plantation-added":
            adicionarPlantacao(d);
            break;
        case "plantation-ready": {
            const pl = state.resources.find(r => r.type === "plantacao" && r.id === d.id);
            if (pl) { pl.ready = true; pl.growTimer = pl.growTime; }
            break;
        }
        case "plantation-removed": {
            const i = state.resources.findIndex(r => r.type === "plantacao" && r.id === d.id);
            if (i !== -1) state.resources.splice(i, 1);
            createParticles(d.x, d.y, "#8bc34a", 8, 1.0);
            if (d.harvesterId === meuId) {
                adicionarAoInventario(d.fruitId, 3);
                tocarSom(SONS.fruta);
            }
            break;
        }
        case "plant-rejected":
            adicionarAoInventario(d.fruitId, 1); // devolve a semente
            tocarSom(SONS.erro);
            hintSystem.show("NÃO DÁ PARA PLANTAR AQUI!", "alert");
            break;

        // 🐆 onça prende / solta o jogador
        case "player-pinned":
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
         }
         break;

        case "jaguar-event": {
         const evSom = d.ev === "pulo" ? "dash" : d.ev === "mordida" ? "mordida" : d.ev === "rugido" ? "rugido" : "cacando";
         tocarSomOnca(evSom, d.x, d.y);
         break;
     }
    }
}
