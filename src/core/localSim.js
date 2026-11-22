// 🎮 ADAPTADOR SINGLEPLAYER: roda o mesmo shared/sim/worldSim.js localmente no navegador
import { createWorldSim } from '../../shared/sim/worldSim.js';
import { jaguars, state, zombieSpits } from './state.js';
import { adicionarAoInventario, destruirEstrutura, player } from '../entities/player.js';
import { createParticles } from '../entities/particles.js';
import { criarZonaFogoRaio, weatherState } from '../world/weather.js';
import { hintSystem } from '../ui/hud.js';
import { SONS, tocarSom, tocarSomExplosao, tocarSomTrovao } from '../audio/sounds.js';
import { aplicarEstadoMundo, setLocalSimBridge } from '../net/multiplayer.js';

let sim = null;

function sincronizarListas() {
    if (!sim) return;
    state.zombies = sim.zombies;
    state.animals = sim.animals;
    jaguars.length = 0;
    for (let i = 0; i < sim.jaguars.length; i++) {
        jaguars.push(sim.jaguars[i]);
    }
}

export function iniciarLocalSim(seed) {
    sim = createWorldSim({
        seed,
        onEmit: (ev, data) => {
            if (ev === "world-state") {
                aplicarEstadoMundo(data);
            } else if (ev === "weather-lightning") {
                if (!state.isGameStarted || player.dead) return;
                weatherState.lightningFlash = 1.0;
                state.screenShake = Math.max(state.screenShake, 16);
                try { tocarSomTrovao(); } catch (e) {}

                const segmentos = [];
                let currX = data.x + (Math.random() - 0.5) * 180;
                let currY = data.y - 800;
                for (let s = 0; s < 12; s++) {
                    const nextX = (s === 11) ? data.x : (currX + (data.x - currX) * 0.35 + (Math.random() - 0.5) * 45);
                    const nextY = currY + 800 / 12;
                    segmentos.push({ x1: currX, y1: currY, x2: nextX, y2: nextY });
                    currX = nextX; currY = nextY;
                }
                weatherState.activeLightnings.push({ x: data.x, y: data.y, segmentos, life: 9 });
                createParticles(data.x, data.y, "#ffffff", 14, 2.0);
                createParticles(data.x, data.y, "#ff9800", 10, 1.6);

                if (Math.hypot(player.x - data.x, player.y - data.y) < player.r + 32) {
                    player.hp -= 20;
                    player.burnTimer = 180;
                    state.screenShake = Math.max(state.screenShake, 24);
                    hintSystem.show("VOCÊ FOI ATINGIDO POR UM RAIO! ENTRE NA ÁGUA!", "alert");
                }
                criarZonaFogoRaio(data.x, data.y);
            } else if (ev === "zombie-spit") {
                if (Math.hypot(data.x - player.x, data.y - player.y) < 900) {
                    tocarSom(SONS.cuspe_disparo);
                }
                zombieSpits.push({
                    x: data.x, y: data.y, vx: data.vx, vy: data.vy,
                    dist: 0, maxDist: 450, active: true,
                    damage: data.damage || 12,
                    isFire: Boolean(data.isFire),
                    isRadioactive: Boolean(data.isRadioactive)
                });
            } else if (ev === "zombie-exploded") {
                state.explosions.push({ x: data.x, y: data.y, life: 26, max: 26, r: data.r || 140 });
                createParticles(data.x, data.y, "#ff9800", 18, 2.2);
                createParticles(data.x, data.y, "#ffeb3b", 12, 1.8);
                createParticles(data.x, data.y, "#424242", 10, 1.4);
                state.screenShake = Math.max(state.screenShake, 18);
                try { tocarSomExplosao(Boolean(data.toxic)); } catch (e) {}
                if (data.toxic) {
                    state.toxicClouds.push({ x: data.x, y: data.y, r: data.r || 140, life: 300, max: 300 });
                    createParticles(data.x, data.y, "#76ff03", 18, 2.0);
                }
            } else if (ev === "entity-killed") {
                if (data.kind === "zombie") {
                    createParticles(data.x, data.y, "#6aff6a", 8, 1.0, null, true);
                    if (data.killerId === "local") player.kills = (player.kills || 0) + 1;
                } else if (data.kind === "jaguar") {
                    createParticles(data.x, data.y, "#d3a625", 10, 1.0, null, true);
                    if (data.killerId === "local") adicionarAoInventario("meat", 2);
                } else if (data.kind === "animal") {
                    createParticles(data.x, data.y, "#fce4ec", 8, 1.0, null, true);
                    if (data.killerId === "local") adicionarAoInventario("meat", 1);
                }
            } else if (ev === "take-damage") {
                if (player.dead) return;
                player.hp -= data.damage;
                if (data.knockAngle !== undefined) {
                    player.knockVX = Math.cos(data.knockAngle) * 9;
                    player.knockVY = Math.sin(data.knockAngle) * 9;
                    state.screenShake = Math.max(state.screenShake, 9);
                } else {
                    state.screenShake = Math.max(state.screenShake, 5);
                }
                createParticles(player.x, player.y, "#ff4d4d", 8, 1.2, null, true);
                tocarSom(SONS.dano_jogador);
                state._playedHitSfxThisFrame = true;
            } else if (ev === "structure-damaged") {
                const r = state.resources.find(item => item.id === data.id && item.alive);
                if (r) r.hp = data.hp;
            } else if (ev === "structure-destroyed") {
                const r = state.resources.find(item => item.id === data.id && item.alive);
                if (r) destruirEstrutura(r, true);
            } else if (ev === "resource-respawned") {
                const res = state.mapResourcesByIdx[data.mapIdx];
                if (res && !res.alive) {
                    res.alive = true;
                    res.respawnTimer = 0;
                    res.hp = res.maxHp || 100;
                    if (res.ref) res.ref.active = true;
                }
            } else if (ev === "bush-respawned") {
                const b = state.bushesByIdx[data.bushIdx];
                if (b && b.isBerryBush) {
                    b.hasFruit = true;
                    b.respawnTimer = 0;
                }
            }
        }
    });

    sim.players["local"] = {
        x: player.x, y: player.y, angle: player.angle,
        hp: player.hp, maxHp: player.maxHp,
        dead: player.dead, hidden: player.hidden, inCabin: player.inCabin,
        bushSession: state.bushSession || 0
    };

    setLocalSimBridge({
        placeStructure: (obj) => sim && sim.placeStructure(obj),
        damageStructure: (id, hp) => sim && sim.damageStructure(id, hp),
        destroyStructure: (id) => sim && sim.destroyStructure(id),
        destroyResource: (mapIdx, type) => sim && sim.destroyResource(mapIdx, type, Date.now()),
        pickBush: (bushIdx) => sim && sim.pickBush(bushIdx, Date.now())
    });

    sincronizarListas();
}

export function tickLocalSim(dt, agora, passouUmSegundo) {
    if (!sim) return;
    const p = sim.players["local"];
    if (p) {
        p.x = player.x;
        p.y = player.y;
        p.angle = player.angle;
        p.hp = player.hp;
        p.maxHp = player.maxHp;
        p.dead = player.dead;
        p.hidden = player.hidden;
        p.inCabin = player.inCabin;
        p.bushSession = state.bushSession || 0;
    }

    if (passouUmSegundo) sim.tickSecond(agora);
    sim.tickStep(dt, agora);
    sincronizarListas();
}

export function localSimHitEntity(kind, id, damage) {
    if (!sim) return;
    sim.hitEntity(kind, id, damage, "local", Date.now());
}