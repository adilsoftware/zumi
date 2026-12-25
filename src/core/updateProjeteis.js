// 🏹 FLECHAS, CUSPES, NUVENS TÓXICAS E EXPLOSÕES

import { SONS, tocarSom, tocarSomFlechaAcerto } from '../audio/sounds.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { weatherState } from '../world/weather.js';
import { arrows, birds, fishes, jaguars, state, zombieSpits } from './state.js';
import { luaMult } from '../entities/enemies.js';
import { createParticles } from '../entities/particles.js';
import { destruirEstrutura, flechaBateuEmObstaculo, player } from '../entities/player.js';
import { hintSystem } from '../ui/hud.js';
import { otherPlayers, causarDanoPvP, enviarDanoEntidade, enviarDanoEstrutura } from '../net/multiplayer.js';
import { localSimHitEntity } from './localSim.js';
import { t } from '../lang/i18n.js';

export function atualizarNuvensEExplosoes(comParticulas) {
    const dtSafe = Math.min(Math.max(state.dt || 0, 0), 4);
    for (let ti = state.toxicClouds.length - 1; ti >= 0; ti--) {
        const tc = state.toxicClouds[ti];
        tc.life -= dtSafe;
        if (comParticulas && Math.random() < 0.25) {
            createParticles(
                tc.x + (Math.random() - 0.5) * tc.r * 1.4,
                tc.y + (Math.random() - 0.5) * tc.r * 1.4,
                "#76ff03", 1, 0.45
            );
        }
        if (tc.life <= 0) state.toxicClouds.splice(ti, 1);
    }
    for (let ei = state.explosions.length - 1; ei >= 0; ei--) {
        state.explosions[ei].life -= dtSafe;
        if (state.explosions[ei].life <= 0) state.explosions.splice(ei, 1);
    }
}

function checarAlvoFlecha(a, lista, ehBichoVivo, tipo) {
    for (let j = 0; j < lista.length; j++) {
        if (!a.active) break;
        const obj = lista[j];
        const estaAtivo = ehBichoVivo ? obj.alive : obj.active;
        if (!estaAtivo) continue;
        if (tipo === "animal" && obj.isInHole) continue;
        if (tipo === "fish" && obj.presoNoAnzol) continue;

        const dx = a.x - obj.x, dy = a.y - obj.y;
        const raioAcerto = (obj.r || 20) + 10;
        if (Math.abs(dx) < raioAcerto && Math.abs(dy) < raioAcerto && dx * dx + dy * dy < raioAcerto * raioAcerto) {
            a.active = false;
            obj._hitUntil = Date.now() + 135;
            createParticles(obj.x, obj.y, "#ff0000", 5);
            tocarSomFlechaAcerto("carne", obj.x, obj.y);
            if (a.isRemote) break;

            const dano = (a.damage || 25) * (tipo === "zombie" ? luaMult("dano") : 1);
            if (state.isMultiplayer) {
                enviarDanoEntidade(tipo, obj.id, dano);
            } else {
                localSimHitEntity(tipo, obj.id, dano);
            }
        }
    }
}

export function atualizarProjeteis(verificarColisoes, playerNaAgua = false) {
    const dtSafe = Math.min(Math.max(state.dt || 0, 0), 4);
    for (let i = arrows.length - 1; i >= 0; i--) {
        const a = arrows[i];
        if (a._speed === undefined) a._speed = Math.hypot(a.vx, a.vy);
        a.x += a.vx * dtSafe;
        a.y += a.vy * dtSafe;
        a.dist += a._speed * dtSafe;

        if (!verificarColisoes) {
            if (a.dist > a.maxDist) arrows.splice(i, 1);
            continue;
        }

        if (a.dist > a.maxDist) a.active = false;
        if (a.active) flechaBateuEmObstaculo(a);

        checarAlvoFlecha(a, state.zombies, false, "zombie");
        checarAlvoFlecha(a, state.wolves, true, "wolf");
        checarAlvoFlecha(a, jaguars, true, "jaguar");
        checarAlvoFlecha(a, state.animals, true, "animal");
        checarAlvoFlecha(a, birds, false, "bird");
        checarAlvoFlecha(a, fishes, true, "fish");

        if (!a.isRemote && a.active) {
            for (const id in otherPlayers) {
                if (!a.active) break;
                const op = otherPlayers[id];
                if (!op || op.dead) continue;
                if (op.clanId && player.clanId && op.clanId === player.clanId) continue;
                const dx = a.x - op.x, dy = a.y - op.y;
                if (Math.abs(dx) < 30 && Math.abs(dy) < 30 && dx * dx + dy * dy < 900) {
                    op.hitTimer = 8;
                    causarDanoPvP(id, a.damage || 25);
                    a.active = false;
                    createParticles(op.x, op.y, "#ff4d4d", 6, 1.0, a.angle, true);
                    tocarSomFlechaAcerto("carne", op.x, op.y);
                }
            }
        }

        if (!a.active) arrows.splice(i, 1);
    }

   for (let i = zombieSpits.length - 1; i >= 0; i--) {
        const s = zombieSpits[i];
        if (s._speed === undefined) s._speed = Math.hypot(s.vx, s.vy);
        s.x += s.vx * dtSafe;
        s.y += s.vy * dtSafe;
        s.dist += s._speed * dtSafe;

        if (!verificarColisoes) {
            if (s.dist > s.maxDist) zombieSpits.splice(i, 1);
            continue;
        }

        if (s.isRadioactive && Math.random() < 0.7) {
            createParticles(s.x, s.y, "#76ff03", 1, 0.4);
        }
        if (s.isFire && Math.random() < 0.6) {
            createParticles(s.x, s.y, "#ff5722", 1, 0.4);
        }
        if (s.dist > s.maxDist) s.active = false;

        if (s.active) {
            const pdx = player.x - s.x, pdy = player.y - s.y;
            const pRaio = player.r + 6;
            if (Math.abs(pdx) < pRaio && Math.abs(pdy) < pRaio && pdx * pdx + pdy * pdy < pRaio * pRaio) {
                player.hp -= s.damage;
                player.hitTimer = 10;
                player.lastDamageCause = s.isRadioactive ? t("death.zombie_radioactive") : (s.isFire ? t("death.fire") : t("death.zombie_spitter"));
                state._hitDirAngle = Math.atan2(s.y - player.y, s.x - player.x);
                state._hitDirUntil = Date.now() + 650;
                state.screenShake = Math.max(state.screenShake, s.isFire ? 8 : 5);
                s.active = false;
                createParticles(player.x, player.y, s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71"), 8, 0.9);
                tocarSom(SONS.cuspe_acerto, { x: s.x, y: s.y });
                state._playedHitSfxThisFrame = true;
                if (s.isFire && !playerNaAgua) {
                    player.burnTimer = 150;
                    hintSystem.show(t("ui.alerts.lightningFireHit"), "alert");
                }
                if (s.isRadioactive) {
                    if (player.radTimer <= 0) player.radTickTimer = 90;
                    player.radTimer = 360;
                    createParticles(player.x, player.y, "#76ff03", 8, 0.9);
                    hintSystem.show(t("ui.alerts.radiationPoison"), "alert");
                }
            }
        }

        const pertoCuspe = SpatialGrid.getNearby(s.x, s.y);
        for (let ri = 0; ri < pertoCuspe.length; ri++) {
            const res = pertoCuspe[ri];
            if (!res.alive || !s.active) continue;
            const rdx = s.x - res.x, rdy = s.y - res.y;
            if (res.type === "tree" || res.type === "palm" || res.type === "stone" || res.type === "coal" || res.type === "gold" || res.type === "iron" || res.type === "diamond") {
                const rr = (res.r || 20) + 6;
                if (Math.abs(rdx) < rr && Math.abs(rdy) < rr && rdx * rdx + rdy * rdy < rr * rr) {
                    s.active = false;
                    createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#2ecc71", 5, 0.7);
                    break;
                }
            }
            if (!s.isFire && (res.type === "campfire" || res.type === "campfire_coal")) {
                const rf = res.r + 25;
                if (Math.abs(rdx) < rf && Math.abs(rdy) < rf && rdx * rdx + rdy * rdy < rf * rf) {
                    s.isFire = true; s.damage += 8;
                    createParticles(s.x, s.y, "#ff5722", 8, 1.2);
                }
            }
            if (res.type === "wall_wood" || res.type === "gate_wood") {
                const rw = res.r + 6;
                if (Math.abs(rdx) < rw && Math.abs(rdy) < rw && rdx * rdx + rdy * rdy < rw * rw) {
                    if (!state.isMultiplayer) {
                        res.hp -= s.damage;
                        if (res.hp <= 0) destruirEstrutura(res);
                        else if (res.id) enviarDanoEstrutura(res.id, res.hp);
                    }
                    s.active = false;
                    createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#8d6e63", 6, 0.8);
                    break;
                }
            }
        }

        if (s.active && !s.isFire) {
            for (let fi = 0; fi < weatherState.fireZones.length; fi++) {
                const fz = weatherState.fireZones[fi];
                const fdx = s.x - fz.x, fdy = s.y - fz.y;
                const rfz = fz.r + 15;
                if (Math.abs(fdx) < rfz && Math.abs(fdy) < rfz && fdx * fdx + fdy * fdy < rfz * rfz) {
                    s.isFire = true;
                    s.damage += 8;
                    createParticles(s.x, s.y, "#ff5722", 8, 1.2);
                    break;
                }
            }
        }

        if (!s.active) zombieSpits.splice(i, 1);
    }
}
