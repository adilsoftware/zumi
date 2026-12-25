// Sapos fisicos do pantano - zero-GC e LOD para Raspberry Pi 3
//
// Novidades desta versao:
//  - CHUVA: pulam mais (repouso ~55% menor, saltos maiores e "saltos alegres") e cantam em CORO
//    (cada coaxo contagia os vizinhos, ate 3 coaxos por segundo; evento "sapo_coro" quando o coro pega).
//  - SAPOS-DARDO (genes.ps = 1): ousados. Nao fogem de quem anda; fazem AVISO (e.aviso = true, encaram
//    o jogador, evento "sapo_aviso"), dao BLEFES (pulinho em direcao ao jogador) e quase nunca mergulham.
//    So recuam se o jogador correr bem perto, ou por fogo/jacare muito proximo.
//  - LINGUA: sapos parados comem abelhas/vespas que voam baixo perto deles (e.tongueT/tongueX/tongueY
//    para o render desenhar a lingua; evento "sapo_lingua"; "sapo_nham" quando acerta).
//    Vespa pode revidar com ferroada em sapo comum; sapo-dardo e imune.
//  - EXTRAS: alarme em cadeia (um sapo assustado alerta os vizinhos comuns), sapo GORDO (comeu 3 insetos:
//    mais resistente e maior) e drop de veneno ao matar sapo-dardo (dropVeneno no entity-killed).
//
// Como ligar os insetos: passe no env do tick arrays `abelhas`, `vespas` e/ou `insetos`, cada item com
// {x, y, alive?, z?, tipo?}. Se z existir, so conta quem voa baixo (z <= ALTURA_MAX_LINGUA).
// Para o jogo remover o inseto, passe ctx.comerInseto(inseto, sapoId) (ou ctx.sim.comerInseto);
// sem o hook, o codigo apenas faz inseto.alive = false.
import { MAP } from "../constants.js";
import { empurrarDeEstruturas } from "./colisaoObstaculos.js";
import { RACAS_SAPO, RACAS_SAPO_DARDO, fatorDanoGenes, herdarGenes, sortearGenes } from "./genetica.js";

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

// Sapo-dardo: mais corajoso que o sapo comum
const DIST_DARDO_RAPIDO_2 = 120 * 120;
const DIST_DARDO_SUSTO_2 = 48 * 48;
const DIST_DARDO_JACARE_2 = 90 * 90;
const DIST_AVISO_2 = 200 * 200;
const DIST_BLEFE_MIN_2 = 70 * 70;
const DIST_BLEFE_MAX_2 = 150 * 150;

// Alarme em cadeia entre sapos comuns
const DIST_ALARME_2 = 230 * 230;

// Chuva e coro
const DIST_CORO_2 = 340 * 340;
const MAX_COAXOS_CHUVA_POR_SEG = 3;

// Lingua
const DIST_LINGUA_2 = 125 * 125;
const ALTURA_MAX_LINGUA = 45;
const FONTES_INSETO = ["abelhas", "vespas", "insetos"];
const IDX_VESPAS = 1;
const FOME_GORDO = 3;

export function criarSaposSim(ctx) {
    const lista = new Array(MAX_SAPOS);
    const frogVenoms = new Map();
    const pontosPantanoX = new Float32Array(96);
    const pontosPantanoY = new Float32Array(96);
    let totalPontos = 0;

    // Ring buffer de 8 payloads para zero-GC ao emitir eventos
    const evRing = new Array(8);
    for (let i = 0; i < 8; i++) evRing[i] = { ev: "", x: 0, y: 0, tx: 0, ty: 0 };
    let evIdx = 0;
    let ultimoCoaxoGlobal = 0;

    // Estado de chuva e coro
    let chuva = false;
    let coroN = 0;
    let coroUltimo = 0;
    let coroEmitidoEm = 0;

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
    const empurrarDeObstaculos = ctx.empurrarDeObstaculos || null;
    const estruturasPerto = ctx.estruturasPerto || null;
    const ESTRUTURAS_BLOQUEIO = ctx.ESTRUTURAS_BLOQUEIO || null;
    const comerInseto = ctx.comerInseto || (ctx.sim && ctx.sim.comerInseto) || null;

    // Resultado da ultima busca de inseto (evita alocar objeto)
    let achouVespa = false;

    function emitir(nome, x, y, tx, ty) {
        if (!emitFn) return;
        const p = evRing[evIdx];
        evIdx = (evIdx + 1) & 7;
        p.ev = nome;
        p.x = Math.round(x);
        p.y = Math.round(y);
        p.tx = tx === undefined ? 0 : Math.round(tx);
        p.ty = ty === undefined ? 0 : Math.round(ty);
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

    function resetarSapo(e, idx, now, comoFilhote = false, px = 0, py = 0, venenoArg = null, genesArg = null) {
        e.id = "sap_" + idx;
        e.isBaby = Boolean(comoFilhote);
        e.growAt = comoFilhote ? now + 90000 : 0;
        e.mateCdAt = now + 25000 + Math.random() * 30000;
        e.poisonous = genesArg ? Boolean(genesArg.ps) : (venenoArg !== null ? Boolean(venenoArg) : (Math.random() < 0.18));
        const genes = genesArg || sortearGenes(e.poisonous ? RACAS_SAPO_DARDO : RACAS_SAPO);
        genes.ps = e.poisonous ? 1 : 0;
        const sz = genes.sz || 1;
        e.genes = genes;
        e.speedMult = genes.sp || 1;
        e.r = comoFilhote ? Math.max(5, Math.round(6 * sz)) : Math.max(7, Math.round(9 * sz));
        e.adultMaxHp = Math.max(3, Math.round((e.poisonous ? 6 : 4) * sz));
        e.hp = comoFilhote ? Math.max(2, Math.round(e.adultMaxHp * 0.5)) : e.adultMaxHp;
        e.maxHp = e.hp;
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
        e.loveUntil = 0;
        e.aviso = false;
        e.nextAvisoAt = 0;
        e.nextBlefeAt = now + 1500 + Math.random() * 3000;
        e.nextTongueAt = now + 1000 + Math.random() * 2000;
        e.tongueT = 0;
        e.tongueX = 0;
        e.tongueY = 0;
        e.fed = 0;
        e.gordo = false;
        e.alegre = false;
        e.respawnAt = 0;
        if (comoFilhote) {
            e.x = Math.max(80, Math.min(MAP - 80, px));
            e.y = Math.max(80, Math.min(MAP - 80, py));
            e.alive = true;
        } else {
            e.alive = sortearPontoPantano(e);
        }
    }

    for (let i = 0; i < MAX_SAPOS; i++) {
        lista[i] = {
            id: "sap_" + i, alive: false, x: 0, y: 0, r: 9,
            hp: 10, maxHp: 10, adultMaxHp: 4, speedMult: 1, angle: 0, vx: 0, vy: 0,
            hopT: 0, hopDur: 0, nextHopAt: 0, nextCroakAt: 0,
            run: false, fleeUntil: 0, digging: false, submergedUntil: 0,
            crippled: false, burnTimer: 0, isBaby: false, growAt: 0, mateCdAt: 0, loveUntil: 0,
            poisonous: false,
            aviso: false, nextAvisoAt: 0, nextBlefeAt: 0,
            nextTongueAt: 0, tongueT: 0, tongueX: 0, tongueY: 0,
            fed: 0, gordo: false, alegre: false,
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
        const fReal = forca * (e.speedMult || 1) * (e.isBaby ? 0.85 : 1);
        e.angle = ang;
        e.vx = Math.cos(ang) * fReal;
        e.vy = Math.sin(ang) * fReal;
        e.hopT = 0;
        e.hopDur = dur;
        e.run = fugindo;
    }

    function mergulhar(e, now) {
        e.digging = true;
        e.aviso = false;
        e.alegre = false;
        e.submergedUntil = now + MERGULHO_MS + Math.random() * 2000;
        e.hopDur = 0;
        e.vx = 0;
        e.vy = 0;
        e.run = false;
        emitir("sapo_mergulho", e.x, e.y);
    }

    // Um sapo comum assustado alerta os vizinhos comuns (sapo-dardo ignora o alarme)
    function alarmar(e, ameacaX, ameacaY, now) {
        for (let k = 0; k < MAX_SAPOS; k++) {
            const o = lista[k];
            if (o === e || !o.alive || o.digging || o.poisonous || o.fleeUntil > now) continue;
            const dx = o.x - e.x;
            const dy = o.y - e.y;
            if (dx * dx + dy * dy > DIST_ALARME_2) continue;
            o.fleeUntil = now + 1400 + Math.random() * 600;
            o.angle = Math.atan2(o.y - ameacaY, o.x - ameacaX) + (Math.random() - 0.5) * 0.6;
            o.nextHopAt = now + Math.random() * 250;
        }
    }

    // Procura o inseto baixo mais proximo dentro do alcance da lingua
    function buscarInseto(e, env) {
        let melhor = null;
        let melhorD2 = DIST_LINGUA_2;
        achouVespa = false;
        for (let f = 0; f < FONTES_INSETO.length; f++) {
            const arr = env[FONTES_INSETO[f]];
            if (!arr) continue;
            for (let j = 0; j < arr.length; j++) {
                const ins = arr[j];
                if (!ins || ins.alive === false || ins.active === false || ins.state === "inside" || ins.state === "defend" || ins.dead) continue;
                if (ins.z !== undefined && ins.z > ALTURA_MAX_LINGUA) continue;
                const dx = ins.x - e.x;
                const dy = ins.y - e.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < melhorD2) {
                    melhorD2 = d2;
                    melhor = ins;
                    achouVespa = Boolean(ins.wasp) || f === IDX_VESPAS || ins.tipo === "vespa" || ins.kind === "vespa";
                }
            }
        }
        return melhor;
    }

    function lancarLingua(e, ins, ehVespa, now) {
        e.angle = Math.atan2(ins.y - e.y, ins.x - e.x);
        e.tongueT = 8;
        e.tongueX = ins.x;
        e.tongueY = ins.y;
        e.nextTongueAt = now + 1800 + Math.random() * 2200;
        e.nextHopAt = Math.max(e.nextHopAt, now + 500);
        emitir("sapo_lingua", e.x, e.y, ins.x, ins.y);

        // Sapo-dardo e imune a vespa; sapo comum erra mais contra vespa
        const acertou = ehVespa ? (e.poisonous || Math.random() < 0.6) : Math.random() < 0.85;
        if (!acertou) {
            // vespa revida em sapo comum
            if (ehVespa && !e.poisonous && Math.random() < 0.4) dano(e, 1, null, now);
            return;
        }

        if (comerInseto) comerInseto(ins, e.id);
        else { ins.active = false; ins.alive = false; }
        emitir("sapo_nham", ins.x, ins.y);

        e.fed++;
        if (e.fed >= FOME_GORDO && !e.gordo) {
            e.gordo = true;
            e.r = Math.max(8, Math.round(10 * (e.genes?.sz || 1)));
            e.maxHp += 2;
            e.hp = Math.min(e.maxHp, e.hp + 2);
        }
    }

    function registrarCoro(e, now) {
        // Contagia vizinhos: eles cantam logo em seguida
        for (let k = 0; k < MAX_SAPOS; k++) {
            const o = lista[k];
            if (o === e || !o.alive || o.digging || o.fleeUntil > now) continue;
            const dx = o.x - e.x;
            const dy = o.y - e.y;
            if (dx * dx + dy * dy > DIST_CORO_2) continue;
            const alvo = now + 250 + Math.random() * 1100;
            if (alvo < o.nextCroakAt) o.nextCroakAt = alvo;
        }
        // Coro "pegou": 4+ coaxos numa janela de 2.5s
        if (now - coroUltimo < 2500) coroN++;
        else coroN = 1;
        coroUltimo = now;
        if (coroN >= 4 && now - coroEmitidoEm > 5000) {
            coroEmitidoEm = now;
            emitir("sapo_coro", e.x, e.y);
        }
    }

    let _sapoFrame = 0;
    function empurrarSapoDeSolidos(e) {
        let angCol = empurrarDeObstaculos ? empurrarDeObstaculos(e, e.r) : null;
        if (estruturasPerto && ESTRUTURAS_BLOQUEIO) {
            const angEst = empurrarDeEstruturas(e, e.r, estruturasPerto(e.x, e.y, 120), ESTRUTURAS_BLOQUEIO);
            if (angEst !== null) angCol = angEst;
        }
        return angCol;
    }

    function tick(env) {
        _sapoFrame++;
        const dt = env.dt;
        const now = env.now;
        const vivos = env.vivos;
        const nVivos = vivos.length;
        const chovendo = env.chovendo === undefined ? chuva : Boolean(env.chovendo);
        const fatorRepouso = chovendo ? 0.45 : 1;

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
                    emitFn("take-damage", { targetId: pid, damage: v.dmg || 5, fromFrog: true, fromFrogVenom: true });
                }
            }
        }

        if (nVivos === 0) return;

        atualizarVelJogadores(vivos, dt);

        for (let i = 0; i < MAX_SAPOS; i++) {
            const e = lista[i];
            if (!e.alive) continue;

            if (e.tongueT > 0) e.tongueT -= dt;

            if (e.digging) {
                if (now >= e.submergedUntil) {
                    e.digging = false;
                    e.nextHopAt = now + 800 + Math.random() * 1400;
                }
                continue;
            }

            const dardo = e.poisonous;
            const dRapido2 = dardo ? DIST_DARDO_RAPIDO_2 : DIST_PASSO_RAPIDO_2;
            const dSusto2 = dardo ? DIST_DARDO_SUSTO_2 : DIST_SUSTO_PERTO_2;

            let perto = false;
            let ameacado = false;
            let ameacaX = 0;
            let ameacaY = 0;
            let melhorD2 = DIST_ATIVACAO_2;
            let avisoD2 = DIST_AVISO_2;
            let avisoX = 0;
            let avisoY = 0;

            for (let j = 0; j < nVivos; j++) {
                const p = vivos[j][1];
                const dx = p.x - e.x;
                const dy = p.y - e.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < melhorD2) {
                    melhorD2 = d2;
                    perto = true;
                }
                if (d2 < dRapido2) {
                    const correndo = jogadorCorrendo(vivos[j][0], p);
                    if (correndo || d2 < dSusto2) {
                        ameacado = true;
                        ameacaX = p.x;
                        ameacaY = p.y;
                    }
                }
                if (dardo && d2 < avisoD2) {
                    avisoD2 = d2;
                    avisoX = p.x;
                    avisoY = p.y;
                }
            }

            if (!perto) continue;

            if (!ameacado && env.jacares) {
                const dJac2 = dardo ? DIST_DARDO_JACARE_2 : DIST_JACARE_2;
                const jacs = env.jacares;
                for (let j = 0; j < jacs.length; j++) {
                    const jac = jacs[j];
                    if (!jac.alive) continue;
                    const dx = jac.x - e.x;
                    const dy = jac.y - e.y;
                    if (dx * dx + dy * dy < dJac2) {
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

            // Lingua: sapo calmo e parado caca inseto baixo
            if (!ameacado && e.hopDur <= 0 && e.fleeUntil <= now && now >= e.nextTongueAt) {
                const ins = buscarInseto(e, env);
                if (ins) {
                    lancarLingua(e, ins, achouVespa, now);
                    continue;
                }
                e.nextTongueAt = now + 400 + Math.random() * 400;
            }

            // Sapo-dardo: aviso + blefe em vez de fugir
            if (dardo && !ameacado && avisoD2 < DIST_AVISO_2) {
                e.aviso = true;
                e.angle = Math.atan2(avisoY - e.y, avisoX - e.x);
                if (now >= e.nextAvisoAt) {
                    e.nextAvisoAt = now + 5000 + Math.random() * 3000;
                    emitir("sapo_aviso", e.x, e.y);
                }
                if (e.hopDur <= 0 && now >= e.nextBlefeAt && avisoD2 > DIST_BLEFE_MIN_2 && avisoD2 < DIST_BLEFE_MAX_2) {
                    e.nextBlefeAt = now + 4000 + Math.random() * 3500;
                    const bx = e.x + Math.cos(e.angle) * 30;
                    const by = e.y + Math.sin(e.angle) * 30;
                    if (ehPantano(bx, by) || ehAguaOuLama(bx, by)) {
                        iniciarPulo(e, e.angle, 2.2, 7, false);
                    }
                }
            } else {
                e.aviso = false;
            }

            if (ameacado) {
                if (!dardo && e.fleeUntil <= now) alarmar(e, ameacaX, ameacaY, now);
                e.aviso = false;
                e.fleeUntil = now + 2200;
                if (e.hopDur <= 0) {
                    if (ehAguaOuLama(e.x, e.y) && Math.random() < (dardo ? 0.2 : 0.65)) {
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
                    e.alegre = false;
                    e.nextHopAt = now + (e.fleeUntil > now ? 120 : (REPOUSO_MIN_MS + Math.random() * (REPOUSO_MAX_MS - REPOUSO_MIN_MS)) * fatorRepouso);
                    if (e.fleeUntil > now && ehAguaOuLama(e.x, e.y)) {
                        mergulhar(e, now);
                        continue;
                    }
                } else {
                    const nx = e.x + e.vx * dt;
                    const ny = e.y + e.vy * dt;
                    if (nx > 60 && nx < MAP - 60) e.x = nx;
                    if (ny > 60 && ny < MAP - 60) e.y = ny;
                    const angCol = empurrarSapoDeSolidos(e);
                    if (angCol !== null) {
                        const spdAtual = Math.hypot(e.vx, e.vy);
                        const novoAng = angCol + (Math.random() < 0.5 ? 0.65 : -0.65);
                        e.angle = novoAng;
                        e.vx = Math.cos(novoAng) * spdAtual;
                        e.vy = Math.sin(novoAng) * spdAtual;
                    }
                }
            } else {
                if (((_sapoFrame + i) & 3) === 0) empurrarSapoDeSolidos(e);
                if (!e.aviso && now >= e.nextHopAt) {
                let ang = e.angle + (Math.random() - 0.5) * 1.8;
                const px = e.x + Math.cos(ang) * 44;
                const py = e.y + Math.sin(ang) * 44;
                if (!ehPantano(px, py) && !ehAguaOuLama(px, py)) {
                    ang += Math.PI;
                }
                if (chovendo) {
                    // chuva: pulos maiores e, de vez em quando, um salto alegre
                    const saltoAlegre = Math.random() < 0.18;
                    e.alegre = true;
                    iniciarPulo(e, ang, saltoAlegre ? 2.9 : 2.3, saltoAlegre ? 13 : 11, false);
                } else {
                    iniciarPulo(e, ang, 1.85, 11, false);
                }
                }
            }
        }
    }

    function tickSecond(env) {
        const now = env.now;
        const vivos = env.vivos;
        const nVivos = vivos.length;
        const chovendo = Boolean(env.chovendo);
        chuva = chovendo;
        let emitidos = 0;
        let saposVivos = 0;

        for (let i = 0; i < MAX_SAPOS; i++) {
            const e = lista[i];
            if (!e.alive) {
                if (e.respawnAt > 0 && now >= e.respawnAt) {
                    resetarSapo(e, i, now);
                }
                continue;
            }
            saposVivos++;
            if (e.loveUntil > 0 && now >= e.loveUntil) e.loveUntil = 0;
            if (e.isBaby && e.growAt > 0 && now >= e.growAt) {
                e.isBaby = false;
                e.growAt = 0;
                const szS = e.genes?.sz || 1;
                e.r = Math.max(7, Math.round((e.gordo ? 10 : 9) * szS));
                e.maxHp = (e.adultMaxHp || (e.poisonous ? 6 : 4)) + (e.gordo ? 2 : 0);
                e.hp = e.maxHp;
            }
            if (e.hp < e.maxHp && e.fleeUntil <= now) {
                e.hp = Math.min(e.maxHp, e.hp + (e.digging ? 0.8 : 0.4));
            }
            if (e.digging || e.fleeUntil > now) continue;

            // Reproducao natural no pantano (mais ativa na chuva ou quando bem alimentados)
            if (!e.isBaby && (chovendo || e.fed >= 1) && e.loveUntil === 0 && now >= (e.mateCdAt || 0) && saposVivos < MAX_SAPOS) {
                let slotLivre = -1;
                for (let s = 0; s < MAX_SAPOS; s++) {
                    if (!lista[s].alive) { slotLivre = s; break; }
                }
                if (slotLivre !== -1) {
                    for (let k = i + 1; k < MAX_SAPOS; k++) {
                        const o = lista[k];
                        if (!o.alive || o.isBaby || o.digging || o.fleeUntil > now || o.loveUntil > 0 || now < (o.mateCdAt || 0)) continue;
                        if (Math.abs(o.x - e.x) > 135 || Math.abs(o.y - e.y) > 135) continue;
                        if ((o.x - e.x) * (o.x - e.x) + (o.y - e.y) * (o.y - e.y) > 135 * 135) continue;
                        if (Math.random() < (chovendo ? 0.25 : 0.08)) {
                            e.loveUntil = now + 2600;
                            o.loveUntil = now + 2600;
                            e.mateCdAt = now + 95000;
                            o.mateCdAt = now + 95000;
                            const dardoFilho = e.poisonous ? (o.poisonous || Math.random() < 0.5) : (o.poisonous && Math.random() < 0.5);
                            const poolS = dardoFilho ? RACAS_SAPO_DARDO : RACAS_SAPO;
                            const genesFilho = herdarGenes(e.genes, o.genes, poolS);
                            genesFilho.ps = dardoFilho ? 1 : 0;
                            resetarSapo(lista[slotLivre], slotLivre, now, true,
                                (e.x + o.x) * 0.5 + (Math.random() - 0.5) * 24,
                                (e.y + o.y) * 0.5 + (Math.random() - 0.5) * 24,
                                dardoFilho, genesFilho);
                            saposVivos++;
                        }
                        break;
                    }
                }
            }

            if (now >= e.nextCroakAt) {
                e.nextCroakAt = now + (chovendo ? 2200 + Math.random() * 4000 : 6500 + Math.random() * 7500);
                // chuva: ate 3 coaxos por segundo (coro); seco: 1 a cada 650ms
                if (chovendo) {
                    if (emitidos >= MAX_COAXOS_CHUVA_POR_SEG) continue;
                } else if (now - ultimoCoaxoGlobal < 650) {
                    continue;
                }

                for (let j = 0; j < nVivos; j++) {
                    const p = vivos[j][1];
                    const dx = p.x - e.x;
                    const dy = p.y - e.y;
                    if (dx * dx + dy * dy < 760 * 760) {
                        ultimoCoaxoGlobal = now;
                        emitidos++;
                        emitir("sapo_coaxo", e.x, e.y);
                        if (chovendo) registrarCoro(e, now);
                        break;
                    }
                }
            }
        }

        // Protecao contra extincao (se ficarem menos de 4 sapos vivos no pantano, agenda/nasce reforco)
        if (saposVivos < 4 && totalPontos > 0) {
            for (let s = 0; s < MAX_SAPOS && saposVivos < 4; s++) {
                if (!lista[s].alive && lista[s].respawnAt === 0) {
                    resetarSapo(lista[s], s, now);
                    if (lista[s].alive) saposVivos++;
                }
            }
        }
    }

    function dano(e, damage, killerId, now) {
        if (!e || !e.alive) return false;
        if (e.digging) {
            e.digging = false;
            e.submergedUntil = 0;
        }
        if (e.poisonous && killerId && ctx.sim && ctx.sim.players) {
            const p = ctx.sim.players[killerId];
            if (p && !p.dead && (p.weapon === 0 || p.weapon === undefined) && emitFn) {
                const multD = fatorDanoGenes(e.genes);
                const dmgContato = Math.max(8, Math.round(12 * multD));
                const dmgTick = Math.max(3, Math.round(5 * multD));
                emitFn("take-damage", { targetId: killerId, damage: dmgContato, fromFrog: true });
                let v = frogVenoms.get(killerId);
                if (!v) {
                    v = { ticks: 5, nextTick: now + 900, dmg: dmgTick };
                    frogVenoms.set(killerId, v);
                } else {
                    v.ticks = 5;
                    v.nextTick = now + 900;
                    v.dmg = dmgTick;
                }
            }
        }
        e.hp -= damage;
        if (e.hp <= 0) {
            e.alive = false;
            e.hp = 0;
            e.aviso = false;
            e.tongueT = 0;
            e.respawnAt = now + RESPAWN_MS;
            if (emitFn) {
                emitFn("entity-killed", {
                    kind: "animal",
                    id: e.id,
                    x: Math.round(e.x),
                    y: Math.round(e.y),
                    killerId: killerId || null,
                    isBaby: false,
                    poisonous: e.poisonous,
                    dropVeneno: e.poisonous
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
