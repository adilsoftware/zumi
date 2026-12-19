// Sapos fisicos do pantano - zero-GC e LOD para Raspberry Pi 3
import { MAP } from "../constants.js";

const MAX_SAPOS = 24;
const DIST_ATIVACAO_2 = 1350 * 1350;
const DIST_PASSO_RAPIDO_2 = 215 * 215;
const DIST_SUSTO_PERTO_2 = 85 * 85;
const DIST_JACARE_2 = 165 * 165;
const DIST_FOGO_2 = 150 * 150;
const REPOUSO_MIN_MS = 1400;
const REPOUSO_MAX_MS = 4200;
const MERGULHO_MS = 4200;
const RESPAWN_MS = 45000;

// 3 paletas neon de sapo-dardo venenoso (constantes de modulo = zero-GC)
const VENENO_PALETAS = [
    { b: "#ffea00", s: "#1565c0", ey: "#ff1744", ps: 1 },
    { b: "#ff5722", s: "#1a1a1a", ey: "#00e5ff", ps: 1 },
    { b: "#76ff03", s: "#d500f9", ey: "#ffea00", ps: 1 }
];

export function criarSaposSim(ctx) {
    const lista = new Array(MAX_SAPOS);
    const frogVenoms = new Map();
    const pontosPantanoX = new Float32Array(96);
    const pontosPantanoY = new Float32Array(96);
    let totalPontos = 0;

    // Ring buffer de 8 payloads para zero-GC ao emitir eventos
    const evRing = new Array(8);
    for (let i = 0; i < 8; i++) evRing[i] = { ev: "", x: 0, y: 0 };
    let evIdx = 0;
    let ultimoCoaxoGlobal = 0;

    // Cache fixo de velocidade dos jogadores (zero-GC) para detectar passos rapidos
    const MAX_TRACK_P = 32;
    const pIds = new Array(MAX_TRACK_P).fill(null);
    const pPrevX = new Float64Array(MAX_TRACK_P);
    const pPrevY = new Float64Array(MAX_TRACK_P);
    const pFast = new Uint8Array(MAX_TRACK_P);
    let pTrackLen = 0;

    const emitFn = ctx.emit || (ctx.sim && ctx.sim.emit) || null;
    const layout = ctx.sim ? ctx.sim.layout : null;
    const isInSwamp = ctx.isInSwamp || null;
    const isInMud = ctx.isInMud || null;
    const isInRiver = ctx.isInRiver || null;
    const inMountain = ctx.inMountain || null;

    function emitir(nome, x, y) {
        if (!emitFn) return;
        const p = evRing[evIdx];
        evIdx = (evIdx + 1) & 7;
        p.ev = nome;
        p.x = Math.round(x);
        p.y = Math.round(y);
        emitFn("fauna-event", p);
    }

    function ehPantano(x, y) {
        if (isInSwamp && isInSwamp(x, y)) return true;
        if (isInMud && isInMud(x, y)) return true;
        return false;
    }

    function ehAguaOuLama(x, y) {
        if (isInMud && isInMud(x, y)) return true;
        if (isInRiver && isInRiver(x, y)) return true;
        return false;
    }

    function atualizarVelJogadores(vivos, dt) {
        const invDt2 = dt > 0.01 ? 1 / (dt * dt) : 1;
        for (let j = 0; j < vivos.length; j++) {
            const pid = vivos[j][0];
            const p = vivos[j][1];
            let slot = -1;
            for (let k = 0; k < pTrackLen; k++) {
                if (pIds[k] === pid) { slot = k; break; }
            }
            if (slot === -1) {
                if (pTrackLen < MAX_TRACK_P) {
                    slot = pTrackLen++;
                    pIds[slot] = pid;
                    pPrevX[slot] = p.x;
                    pPrevY[slot] = p.y;
                    pFast[slot] = 0;
                }
                continue;
            }
            const dx = p.x - pPrevX[slot];
            const dy = p.y - pPrevY[slot];
            pPrevX[slot] = p.x;
            pPrevY[slot] = p.y;
            const vel2 = (dx * dx + dy * dy) * invDt2;
            pFast[slot] = (p.sprinting || p.running || (vel2 > 22 && vel2 < 400)) ? 1 : 0;
        }
    }

    function jogadorCorrendo(pid, p) {
        if (p.sprinting || p.running) return true;
        for (let k = 0; k < pTrackLen; k++) {
            if (pIds[k] === pid) return pFast[k] === 1;
        }
        return false;
    }

    function mapearPontosPantano() {
        totalPontos = 0;
        const ps = layout && layout.pantanos;
        if (!ps || ps.length === 0) return;

        for (let pi = 0; pi < ps.length && totalPontos < 96; pi++) {
            const p = ps[pi];
            const porPantano = Math.floor(96 / ps.length);
            let achados = 0;
            for (let t = 0; t < 240 && achados < porPantano && totalPontos < 96; t++) {
                const ang = Math.random() * Math.PI * 2;
                const d = Math.sqrt(Math.random()) * p.r * 0.92;
                const x = Math.max(80, Math.min(MAP - 80, p.x + Math.cos(ang) * d));
                const y = Math.max(80, Math.min(MAP - 80, p.y + Math.sin(ang) * d));
                if (inMountain && inMountain(x, y, 30)) continue;
                if (!ehPantano(x, y)) continue;
                // Prefere borda de agua, lama ou terra umida (evita meio de lagoa funda se puder)
                if (isInRiver && isInRiver(x, y) && Math.random() < 0.72) continue;
                pontosPantanoX[totalPontos] = x;
                pontosPantanoY[totalPontos] = y;
                totalPontos++;
                achados++;
            }
        }
    }

    function sortearPontoPantano(e) {
        if (totalPontos > 0) {
            const idx = (Math.random() * totalPontos) | 0;
            e.x = Math.max(80, Math.min(MAP - 80, pontosPantanoX[idx] + (Math.random() - 0.5) * 60));
            e.y = Math.max(80, Math.min(MAP - 80, pontosPantanoY[idx] + (Math.random() - 0.5) * 60));
            return true;
        }
        return false;
    }

    function resetarSapo(e, idx, now) {
        e.id = "sap_" + idx;
        e.r = 9;
        e.hp = 4;
        e.maxHp = 4;
        e.angle = Math.random() * Math.PI * 2;
        e.vx = 0;
        e.vy = 0;
        e.hopT = 0;
        e.hopDur = 0;
        e.nextHopAt = now + REPOUSO_MIN_MS + Math.random() * (REPOUSO_MAX_MS - REPOUSO_MIN_MS);
        e.nextCroakAt = now + 2000 + Math.random() * 9000;
        e.run = false;
        e.fleeUntil = 0;
        e.digging = false;
        e.submergedUntil = 0;
        e.crippled = false;
        e.burnTimer = 0;
        e.isBaby = false;
        e.loveUntil = 0;
        e.poisonous = Math.random() < 0.18;
        if (e.poisonous) { e.hp = 5; e.maxHp = 5; }
        e.genes = e.poisonous ? VENENO_PALETAS[(Math.random() * VENENO_PALETAS.length) | 0] : null;
        e.respawnAt = 0;
        e.alive = sortearPontoPantano(e);
    }

    for (let i = 0; i < MAX_SAPOS; i++) {
        lista[i] = {
            id: "sap_" + i, alive: false, x: 0, y: 0, r: 9,
            hp: 10, maxHp: 10, angle: 0, vx: 0, vy: 0,
            hopT: 0, hopDur: 0, nextHopAt: 0, nextCroakAt: 0,
            run: false, fleeUntil: 0, digging: false, submergedUntil: 0,
            crippled: false, burnTimer: 0, isBaby: false, loveUntil: 0,
            genes: null, respawnAt: 0
        };
    }

    function popular(now) {
        mapearPontosPantano();
        const qtd = totalPontos > 0 ? Math.min(MAX_SAPOS, Math.max(8, totalPontos >> 2)) : 0;
        for (let i = 0; i < MAX_SAPOS; i++) {
            if (i < qtd) resetarSapo(lista[i], i, now);
            else lista[i].alive = false;
        }
    }

    function iniciarPulo(e, ang, forca, dur, fugindo) {
        e.angle = ang;
        e.vx = Math.cos(ang) * forca;
        e.vy = Math.sin(ang) * forca;
        e.hopT = 0;
        e.hopDur = dur;
        e.run = fugindo;
    }

    function mergulhar(e, now) {
        e.digging = true;
        e.submergedUntil = now + MERGULHO_MS + Math.random() * 2000;
        e.hopDur = 0;
        e.vx = 0;
        e.vy = 0;
        e.run = false;
        emitir("sapo_mergulho", e.x, e.y);
    }

    function tick(env) {
        const dt = env.dt;
        const now = env.now;
        const vivos = env.vivos;
        const nVivos = vivos.length;

        if (frogVenoms.size > 0 && emitFn && ctx.sim && ctx.sim.players) {
            for (const [pid, v] of frogVenoms) {
                const p = ctx.sim.players[pid];
                if (!p || p.dead || p.inCabin || v.ticks <= 0) {
                    frogVenoms.delete(pid);
                    continue;
                }
                if (now >= v.nextTick) {
                    v.nextTick = now + 900;
                    v.ticks--;
                    emitFn("take-damage", { targetId: pid, damage: 5, fromFrog: true, fromFrogVenom: true });
                }
            }
        }

        if (nVivos === 0) return;

        atualizarVelJogadores(vivos, dt);

        for (let i = 0; i < MAX_SAPOS; i++) {
            const e = lista[i];
            if (!e.alive) continue;

            if (e.digging) {
                if (now >= e.submergedUntil) {
                    e.digging = false;
                    e.nextHopAt = now + 800 + Math.random() * 1400;
                }
                continue;
            }

            let perto = false;
            let ameacado = false;
            let ameacaX = 0;
            let ameacaY = 0;
            let melhorD2 = DIST_ATIVACAO_2;

            for (let j = 0; j < nVivos; j++) {
                const p = vivos[j][1];
                const dx = p.x - e.x;
                const dy = p.y - e.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < melhorD2) {
                    melhorD2 = d2;
                    perto = true;
                }
                if (d2 < DIST_PASSO_RAPIDO_2) {
                    const correndo = jogadorCorrendo(vivos[j][0], p);
                    if (correndo || d2 < DIST_SUSTO_PERTO_2) {
                        ameacado = true;
                        ameacaX = p.x;
                        ameacaY = p.y;
                    }
                }
            }

            if (!perto) continue;

            if (!ameacado && env.jacares) {
                const jacs = env.jacares;
                for (let j = 0; j < jacs.length; j++) {
                    const jac = jacs[j];
                    if (!jac.alive) continue;
                    const dx = jac.x - e.x;
                    const dy = jac.y - e.y;
                    if (dx * dx + dy * dy < DIST_JACARE_2) {
                        ameacado = true;
                        ameacaX = jac.x;
                        ameacaY = jac.y;
                        break;
                    }
                }
            }

            if (!ameacado && env.fogos) {
                const fogos = env.fogos;
                for (let j = 0; j < fogos.length; j++) {
                    const fg = fogos[j];
                    const dx = fg.x - e.x;
                    const dy = fg.y - e.y;
                    if (dx * dx + dy * dy < DIST_FOGO_2) {
                        ameacado = true;
                        ameacaX = fg.x;
                        ameacaY = fg.y;
                        break;
                    }
                }
            }

            if (ameacado) {
                e.fleeUntil = now + 2200;
                if (e.hopDur <= 0) {
                    if (ehAguaOuLama(e.x, e.y) && Math.random() < 0.65) {
                        mergulhar(e, now);
                        continue;
                    }
                    const angFuga = Math.atan2(e.y - ameacaY, e.x - ameacaX) + (Math.random() - 0.5) * 0.55;
                    iniciarPulo(e, angFuga, 3.6, 13, true);
                }
            } else if (e.fleeUntil > now && e.hopDur <= 0) {
                if (ehAguaOuLama(e.x, e.y)) {
                    mergulhar(e, now);
                    continue;
                }
                iniciarPulo(e, e.angle + (Math.random() - 0.5) * 0.4, 3.2, 12, true);
            }

            if (e.hopDur > 0) {
                e.hopT += dt;
                if (e.hopT >= e.hopDur) {
                    e.hopDur = 0;
                    e.vx = 0;
                    e.vy = 0;
                    e.run = false;
                    e.nextHopAt = now + (e.fleeUntil > now ? 120 : (REPOUSO_MIN_MS + Math.random() * (REPOUSO_MAX_MS - REPOUSO_MIN_MS)));
                    if (e.fleeUntil > now && ehAguaOuLama(e.x, e.y)) {
                        mergulhar(e, now);
                        continue;
                    }
                } else {
                    const nx = e.x + e.vx * dt;
                    const ny = e.y + e.vy * dt;
                    if (nx > 60 && nx < MAP - 60) e.x = nx;
                    if (ny > 60 && ny < MAP - 60) e.y = ny;
                }
            } else if (now >= e.nextHopAt) {
                let ang = e.angle + (Math.random() - 0.5) * 1.8;
                const px = e.x + Math.cos(ang) * 44;
                const py = e.y + Math.sin(ang) * 44;
                if (!ehPantano(px, py) && !ehAguaOuLama(px, py)) {
                    ang += Math.PI;
                }
                iniciarPulo(e, ang, 1.85, 11, false);
            }
        }
    }

    function tickSecond(env) {
        const now = env.now;
        const vivos = env.vivos;
        const nVivos = vivos.length;
        const chovendo = Boolean(env.chovendo);

        for (let i = 0; i < MAX_SAPOS; i++) {
            const e = lista[i];
            if (!e.alive) {
                if (e.respawnAt > 0 && now >= e.respawnAt) {
                    resetarSapo(e, i, now);
                }
                continue;
            }
            if (e.digging || e.fleeUntil > now) continue;

            if (now >= e.nextCroakAt) {
                e.nextCroakAt = now + (chovendo ? 3500 : 6500) + Math.random() * 7500;
                if (now - ultimoCoaxoGlobal < 650) continue;

                for (let j = 0; j < nVivos; j++) {
                    const p = vivos[j][1];
                    const dx = p.x - e.x;
                    const dy = p.y - e.y;
                    if (dx * dx + dy * dy < 760 * 760) {
                        ultimoCoaxoGlobal = now;
                        emitir("sapo_coaxo", e.x, e.y);
                        break;
                    }
                }
            }
        }
    }

    function dano(e, damage, killerId, now) {
        if (!e || !e.alive || e.digging) return false;
        if (e.poisonous && killerId && ctx.sim && ctx.sim.players) {
            const p = ctx.sim.players[killerId];
            if (p && !p.dead && (p.weapon === 0 || p.weapon === undefined) && emitFn) {
                emitFn("take-damage", { targetId: killerId, damage: 12, fromFrog: true });
                let v = frogVenoms.get(killerId);
                if (!v) {
                    v = { ticks: 5, nextTick: now + 900 };
                    frogVenoms.set(killerId, v);
                } else {
                    v.ticks = 5;
                    v.nextTick = now + 900;
                }
            }
        }
        e.hp -= damage;
        if (e.hp <= 0) {
            e.alive = false;
            e.hp = 0;
            e.respawnAt = now + RESPAWN_MS;
            if (emitFn) {
                emitFn("entity-killed", {
                    kind: "animal",
                    id: e.id,
                    x: Math.round(e.x),
                    y: Math.round(e.y),
                    killerId: killerId || null,
                    isBaby: false
                });
            }
            return true;
        }
        e.fleeUntil = now + 2600;
        e.nextHopAt = now;
        return true;
    }

    return { lista, popular, tick, tickSecond, dano };
}