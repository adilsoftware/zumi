// 🐟 PEIXES: criação, crescimento, reprodução e IA — extraído de worldSim.js
import { pontoAleatorioNaAgua, pontoEmPantano, pontoEmRioCongelado, pontoNoBiomaFrio } from "../world.js";
import { RACAS_PEIXE, RACAS_PEIXE_FRIO, RACAS_PEIXE_PANTANO, fatorDanoGenes, sortearGenes, herdarGenes } from "./genetica.js";
import { resolverColisoesGrupo } from "./colisoes.js";

export const MAX_FISH = 320;
const TEMPO_CRESCIMENTO_PEIXE_MS = 100000; // 1 min 40s

export function itemDoPeixe(f) {
    if (!f) return "fish";
    const iq = f.iq ?? (f.genes?.iq ?? 0.5);
    const sz = f.genes?.sz || 1;
    if (f.isBaby || f.forma === 4 || (sz < 0.96 && f.forma !== 3) || (iq < 0.35 && sz < 1.04)) return "fish_small";
    // Piranha comum (predador menor, sem corpo de traíra/lúcio) dá peixe normal em vez de grande
    if (f.aggro && !f.isGoldenPred && f.forma !== 3 && f.genes?.f2 !== 4) return "fish";
    if (f.isGiantPeaceful || f.isGoldenPred || sz >= 1.08 || (f.forma === 3 && sz >= 1.00) || iq >= 0.76) return "fish_big";
    return "fish";
}

function ehPiranhaPeixe(f) {
    return Boolean(f && f.aggro && !f.isGoldenPred && f.forma !== 3 && f.genes?.f2 !== 4);
}
function ehTrairaPeixe(f) {
    return Boolean(f && f.aggro && !f.isGoldenPred && (f.forma === 3 || f.genes?.f2 === 4 || (f.genes?.sz || 1) >= 1.12));
}
function ehGrandePassivoPeixe(f) {
    return Boolean(f && !f.aggro && !f.isGiantPeaceful && !f.noBreed &&
        ((f.genes?.sz || 1) >= 1.08 || f.forma === 3 || f.forma === 5 || (f.iq ?? 0.5) >= 0.70));
}


function virarPeixe(f, alvoAng, dt, taxa = 0.1) {
    let diff = alvoAng - f.angle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    f.angle += diff * Math.min(1, taxa * dt);
}

function acharPeixePresa(fishList, huntTargetId) {
    for (let i = 0; i < fishList.length; i++) {
        const q = fishList[i];
        if (q.id === huntTargetId && q.alive && !q.hookedBy) return q;
    }
    return null;
}

function acharPaiPeixe(fishList, motherId, fatherId) {
    for (let i = 0; i < fishList.length; i++) {
        const o = fishList[i];
        if (o.alive && (o.id === motherId || o.id === fatherId)) return o;
    }
    return null;
}

function manterPeixeNaAgua(f, layout, refletir = true) {
    const r = f.r || 13;
    const aguas = layout.aguas;
    const noGelo = pontoEmRioCongelado(layout, f.x, f.y);
    if (!noGelo && f._aguaIdx !== undefined && aguas[f._aguaIdx] && !aguas[f._aguaIdx].frozen) {
        const a0 = aguas[f._aguaIdx];
        const maxR0 = Math.max(4, a0.r - r);
        if (a0.kind === "circle") {
            const dx0 = f.x - a0.x, dy0 = f.y - a0.y;
            if (dx0 * dx0 + dy0 * dy0 <= maxR0 * maxR0) return;
        } else {
            const dx = a0.x2 - a0.x1, dy = a0.y2 - a0.y1, len2 = dx * dx + dy * dy;
            let t = len2 > 0 ? ((f.x - a0.x1) * dx + (f.y - a0.y1) * dy) / len2 : 0;
            if (t < 0) t = 0; else if (t > 1) t = 1;
            const ex0 = f.x - (a0.x1 + t * dx), ey0 = f.y - (a0.y1 + t * dy);
            if (ex0 * ex0 + ey0 * ey0 <= maxR0 * maxR0) return;
        }
    }
    let melhorX = f.x, melhorY = f.y, minDist = Infinity, melhorForma = null, melhorIdx = 0;


    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        if (a.frozen) continue;
        const maxR = Math.max(4, a.r - r);
        if (a.kind === "circle") {
            const dx = f.x - a.x, dy = f.y - a.y;
            const d = Math.hypot(dx, dy);
            if (!noGelo && d <= maxR) { f._aguaIdx = i; return; }
            const distFora = d - maxR;
            if (distFora < minDist) {
                minDist = distFora;
                melhorForma = a;
                melhorIdx = i;
                const inv = d > 0 ? maxR / d : 0;
                melhorX = a.x + dx * inv;
                melhorY = a.y + dy * inv;
            }
        } else {
            const dx = a.x2 - a.x1, dy = a.y2 - a.y1;
            const len2 = dx * dx + dy * dy;
            let t = len2 > 0 ? ((f.x - a.x1) * dx + (f.y - a.y1) * dy) / len2 : 0;
            if (t < 0) t = 0; else if (t > 1) t = 1;
            const sx = a.x1 + t * dx, sy = a.y1 + t * dy;
            const vx = f.x - sx, vy = f.y - sy;
            const d = Math.hypot(vx, vy);
            if (!noGelo && d <= maxR) { f._aguaIdx = i; return; }
            const distFora = d - maxR;
            if (distFora < minDist) {
                minDist = distFora;
                melhorForma = a;
                melhorIdx = i;
                const inv = d > 0 ? maxR / d : 0;
                melhorX = sx + vx * inv;
                melhorY = sy + vy * inv;
            }
        }
    }

    f._aguaIdx = melhorIdx;
    let fx = melhorX;
    let fy = melhorY;
    if (melhorForma && (noGelo || pontoEmRioCongelado(layout, fx, fy))) {
        let ax = melhorForma.kind === "circle" ? melhorForma.x : (melhorForma.x1 + melhorForma.x2) * 0.5;
        let ay = melhorForma.kind === "circle" ? melhorForma.y : (melhorForma.y1 + melhorForma.y2) * 0.5;
        if (melhorForma.kind !== "circle" && pontoEmRioCongelado(layout, ax, ay)) {
            if (!pontoEmRioCongelado(layout, melhorForma.x1, melhorForma.y1)) {
                ax = melhorForma.x1; ay = melhorForma.y1;
            } else if (!pontoEmRioCongelado(layout, melhorForma.x2, melhorForma.y2)) {
                ax = melhorForma.x2; ay = melhorForma.y2;
            }
        }
        for (let step = 1; step <= 8 && pontoEmRioCongelado(layout, fx, fy); step++) {
            const k = step / 8;
            fx = melhorX + (ax - melhorX) * k;
            fy = melhorY + (ay - melhorY) * k;
        }
        const dA = Math.hypot(ax - fx, ay - fy);
        if (dA > 1) {
            fx += ((ax - fx) / dA) * Math.min(dA * 0.25, r + 6);
            fy += ((ay - fy) / dA) * Math.min(dA * 0.25, r + 6);
        }
        if (refletir) {
            f.angle = Math.atan2(ay - fy, ax - fx) + (Math.random() - 0.5) * 0.7;
        }
    } else if (refletir && melhorForma) {
        const cx = melhorForma.kind === "circle" ? melhorForma.x : (melhorForma.x1 + melhorForma.x2) * 0.5;
        const cy = melhorForma.kind === "circle" ? melhorForma.y : (melhorForma.y1 + melhorForma.y2) * 0.5;
        f.angle = Math.atan2(cy - fy, cx - fx) + (Math.random() - 0.5) * 0.9;
    }
    f.x = fx;
    f.y = fy;
}

export function criarPeixesSim(ctx) {
    const { sim, emit, isInRiver } = ctx;
    const _cacadosPor = new Map();
    const _predatorFish = [];
    const _fishVenoms = new Map();
    let _fishTickIdx = 0;
    const _fAtivo = (f) => f.alive && !f.hookedBy && f._perto;
    const _fRaio = (f) => f.r + 2;
    const _fColidir = (f1, f2) => {
        manterPeixeNaAgua(f1, sim.layout, false);
        manterPeixeNaAgua(f2, sim.layout, false);
    };

    function criarPeixe(opts = {}) {
        const isBaby = Boolean(opts.isBaby);
        const now = opts.now || Date.now();
        const filtroAgua = opts.filtro || (opts.x === undefined ? (Math.random() < 0.80) : true);
        const posAgua = opts.x !== undefined
            ? { x: opts.x, y: opts.y, big: true, cold: pontoNoBiomaFrio(sim.layout, opts.x, opts.y), swamp: pontoEmPantano(sim.layout, opts.x, opts.y) }
            : pontoAleatorioNaAgua(Math.random, sim.layout, filtroAgua);
        const ehFrio = Boolean(posAgua.cold || pontoNoBiomaFrio(sim.layout, posAgua.x, posAgua.y));
        const ehPantano = Boolean(posAgua.swamp || pontoEmPantano(sim.layout, posAgua.x, posAgua.y));
        const poolPeixe = ehFrio ? RACAS_PEIXE_FRIO : (ehPantano ? RACAS_PEIXE_PANTANO : RACAS_PEIXE);
        let genes = opts.genes || sortearGenes(poolPeixe);
        if (!opts.genes && !posAgua.big && !ehFrio && !ehPantano && genes.ag) {
            // Mini-rios temperados ficam com poucos peixes e menores (sem grandes predadores)
            genes = sortearGenes(RACAS_PEIXE.slice(0, 3));
        }
        const cor = opts.color || genes.b;
        const iqP = genes.iq ?? 0.5;
        const szP = genes.sz || 1;
        const spP = genes.sp || 1;
        const isGoldenPred = Boolean(opts.isGoldenPred);
        const isGiantPeaceful = Boolean(opts.isGiantPeaceful);
        const formaFinal = opts.forma !== undefined ? opts.forma : genes.f1;
        const isSpikyFish = Boolean(opts.isSpikyFish || formaFinal === 6);
        const hpAdulto = isGiantPeaceful
            ? 145
            : (isGoldenPred
                ? 108
                : (isSpikyFish
                    ? Math.round(28 + szP * 8) // mais fraco que piranhas (~76)
                    : (genes.ag
                        ? Math.round(55 + szP * 22)
                        : (genes.f1 === 3 || genes.f1 === 5 || iqP >= 0.70)
                            ? Math.round(44 + szP * 18)
                            : (iqP >= 0.35 || szP >= 1.05)
                                ? Math.round(30 + szP * 12)
                                : Math.round(18 + szP * 8))));
        const hpPeixe = isBaby ? (isGiantPeaceful ? 36 : (isGoldenPred ? 28 : (isSpikyFish ? 14 : 18))) : hpAdulto;
        const adultR = isSpikyFish ? Math.round(11 * Math.max(0.85, szP)) : Math.round(13 * Math.max(0.85, Math.min(1.32, szP)));
        sim.fish.push({
            id: "f_" + (sim.nextEntityId++),
            x: posAgua.x,
            y: posAgua.y,
            r: isBaby ? 8 : adultR, adultR, hp: hpPeixe, maxHp: hpPeixe, adultMaxHp: hpAdulto, angle: Math.random() * Math.PI * 2,
            isGoldenPred,
            isGiantPeaceful,
            isSpikyFish,
            noBreed: Boolean(opts.noBreed || isGoldenPred || isGiantPeaceful),
            dropCount: opts.dropCount || ((isGoldenPred || isGiantPeaceful) ? 2 : 1),
            color: cor,
            pele: opts.pele !== undefined ? opts.pele : Math.floor(Math.random() * 3),
            forma: opts.forma !== undefined ? opts.forma : genes.f1,
            genes,
            speedMult: spP,
            iq: genes.iq ?? 0.5,
            aggro: genes.ag ? 1 : 0,
            biteCooldown: 0,
            inspectTimer: 0,
            stamina: 100,
            exhausted: false,
            nextHuntAt: now + 15000 + Math.random() * 25000,
            huntTargetId: null,
            huntEndAt: 0,
            nurseryX: opts.nurseryX ?? null,
            nurseryY: opts.nurseryY ?? null,
            orbitDir: Math.random() < 0.5 ? 1 : -1,
            alive: true, isBoosting: false, boostUntil: 0, lastBoost: 0,
            refuseUntil: 0, hookedBy: null,
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_PEIXE_MS : 0,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 20000, courtWith: null, courtSec: 0
        });
    }

    // Regeneração passiva + crescimento dos filhotes (chamado 1x por segundo)
    function crescer(now) {
        for (const f of sim.fish) {
            if (!f.alive || f.hp >= f.maxHp) continue;
            if (!f.hookedBy && !f.isBoosting && !f.huntTargetId) {
                f.hp = Math.min(f.maxHp, f.hp + 1.5);
            }
        }
        for (const f of sim.fish) {
            if (f.isBaby && now >= f.growAt) {
                f.isBaby = false; f.r = f.adultR || 13; f.nurseryX = null; f.nurseryY = null;
                f.maxHp = f.adultMaxHp || 40;
                f.hp = f.maxHp;
            }
        }
    }

    // Namoro e nascimento de filhotes (chamado 1x por segundo)
    function reproduzir(now, processarNamoro) {
        // Peixes (10s perto -> pais escolhem vitória-régia ou alga e regeneram parte do HP ao acasalar)
        processarNamoro(
            sim.fish, MAX_FISH, 110, 90000, 0.85,
            (f) => f.alive && !f.isBaby && !f.hookedBy && !f.noBreed,
            (mae, pai) => {
                if (mae.maxHp) mae.hp = Math.min(mae.maxHp, (mae.hp || mae.maxHp) + 15);
                if (pai.maxHp) pai.hp = Math.min(pai.maxHp, (pai.hp || pai.maxHp) + 15);
                let formaFilho;
                if (mae.forma === 3 && pai.forma === 3) formaFilho = 3;
                else if (mae.forma === 4 && pai.forma === 4) formaFilho = 4;
                else formaFilho = Math.random() < 0.5 ? mae.forma : pai.forma;
                const donoPele = Math.random() < 0.5 ? mae : pai;

                const cruzPiranhaTraira = (ehPiranhaPeixe(mae) && ehTrairaPeixe(pai)) || (ehTrairaPeixe(mae) && ehPiranhaPeixe(pai));
                const cruzGigante = !cruzPiranhaTraira && ehGrandePassivoPeixe(mae) && ehGrandePassivoPeixe(pai);
                const nasceDourado = cruzPiranhaTraira && Math.random() < 0.24;
                const nasceGigante = !nasceDourado && cruzGigante && Math.random() < 0.18;
                const qtd = (nasceDourado || nasceGigante) ? 1 : (Math.random() < 0.55 ? 1 : 2);

                // Os pais escolhem uma vitória-régia ou alga próxima para os filhotes ficarem protegidos
                let abrigo = null, menorD = 1100;
                const refX = (mae.x + pai.x) * 0.5, refY = (mae.y + pai.y) * 0.5;
                for (let ai = 0; ai < sim.abrigosPeixe.length; ai++) {
                    const ab = sim.abrigosPeixe[ai];
                    const d = Math.hypot(ab.x - refX, ab.y - refY);
                    if (d < menorD) { menorD = d; abrigo = ab; }
                }
                const nx = abrigo ? abrigo.x : mae.x;
                const ny = abrigo ? abrigo.y : mae.y;

                for (let k = 0; k < qtd && sim.fish.length < MAX_FISH; k++) {
                    let genesFilho = herdarGenes(mae.genes, pai.genes, RACAS_PEIXE);
                    let peleFilho = donoPele.pele;
                    if (nasceDourado) {
                        genesFilho = { b: "#ffd54f", s: "#ff8f00", pt: 5, f1: 3, f2: 1, ey: "#ff1744", sz: 1.14, sp: 1.24, iq: 0.94, ag: 1 };
                        formaFilho = 3;
                        peleFilho = 2;
                    } else if (nasceGigante) {
                        genesFilho = { ...genesFilho, pt: 5, f1: 3, f2: 3, sz: 1.32, sp: 0.72, iq: 0.95, ag: 0 };
                        formaFilho = 3;
                    } else if ((mae.forma === 3 && pai.forma === 3) || (mae.forma === 4 && pai.forma === 4)) {
                        genesFilho.f1 = formaFilho;
                    } else {
                        formaFilho = genesFilho.f1;
                    }
                    criarPeixe({
                        isBaby: true,
                        isGoldenPred: nasceDourado,
                        isGiantPeaceful: nasceGigante,
                        noBreed: nasceDourado || nasceGigante,
                        dropCount: (nasceDourado || nasceGigante) ? 2 : 1,
                        x: mae.x + (Math.random() - 0.5) * 24,
                        y: mae.y + (Math.random() - 0.5) * 24,
                        nurseryX: nx, nurseryY: ny,
                        forma: formaFilho, pele: peleFilho, color: genesFilho.b, genes: genesFilho,
                        motherId: mae.id, fatherId: pai.id, now
                    });
                }
            }
        );
    }

    // IA por tick (env: now, dt, vivos)
    function tick(env) {
        const { now, dt, vivos } = env;
        const faseScan = (_fishTickIdx = (_fishTickIdx + 1) & 3);
        // 🐟 PEIXES (filhotes nas algas/vitórias-régias, predadores caçando às vezes com cansaço e fuga)
        _cacadosPor.clear();
        _predatorFish.length = 0;
        const cacadosPor = _cacadosPor;
        const predatorFish = _predatorFish;
        for (let fi = 0; fi < sim.fish.length; fi++) {
            const pred = sim.fish[fi];
            if (!pred.alive || !pred.aggro) continue;
            if (!pred.isBaby) predatorFish.push(pred);
            if (pred.huntTargetId) cacadosPor.set(pred.huntTargetId, pred);
        }

        for (let fi = 0; fi < sim.fish.length; fi++) {
            const f = sim.fish[fi];
            if (!f.alive) continue;
            const tomouDano = f._prevHp !== undefined && f.hp < f._prevHp;
            f._prevHp = f.hp;
            if (f.biteCooldown > 0) f.biteCooldown -= dt;
            if (f.stamina === undefined) f.stamina = 100;
            const iq = f.iq ?? (f.genes?.iq ?? 0.5);

            // ⚡ Peixe Gigante Passivo: solta descarga elétrica quando sofre dano
            if (f.isGiantPeaceful && !f.isBaby && tomouDano && now >= (f.shockCdAt || 0)) {
                f.shockCdAt = now + 3200;
                f.shockUntil = now + 850;
                f.isBoosting = true;
                f.boostUntil = now + 850;
                const multGChoque = fatorDanoGenes(f.genes, 0.6);
                const danoChoqueP = Math.max(8, Math.round(12 * multGChoque));
                const danoChoquePr = Math.max(14, Math.round(20 * multGChoque));
                for (let vi = 0; vi < vivos.length; vi++) {
                    const p = vivos[vi][1];
                    if (p.inCabin) continue;
                    const dx = p.x - f.x, dy = p.y - f.y;
                    if (dx * dx + dy * dy < 27225) { // 165px
                        emit("take-damage", {
                            targetId: vivos[vi][0], damage: danoChoqueP,
                            knockAngle: Math.atan2(dy, dx), knockForce: 7,
                            fromFish: true, fromElectric: true
                        });
                    }
                }
                for (let pi = 0; pi < predatorFish.length; pi++) {
                    const pr = predatorFish[pi];
                    const dx = pr.x - f.x, dy = pr.y - f.y;
                    if (dx * dx + dy * dy < 27225) {
                        pr.hp -= danoChoquePr;
                        pr.angle = Math.atan2(dy, dx);
                        pr.isBoosting = true; pr.boostUntil = now + 600;
                        if (pr.hp <= 0) {
                            pr.hp = 0; pr.alive = false;
                            emit("entity-killed", { kind: "fish", id: pr.id, killerId: null, x: pr.x, y: pr.y, isBaby: Boolean(pr.isBaby), itemId: itemDoPeixe(pr) });
                        }
                    }
                }
            }

            let dP2 = Infinity, pP = null, pPid = null;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const dx = p.x - f.x, dy = p.y - f.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < dP2) { dP2 = d2; pP = p; pPid = vivos[i][0]; }
            }
            const dP = pP ? Math.sqrt(dP2) : Infinity;
            f._perto = dP < 1450;

            if (f.hookedBy) {
                const dono = sim.players[f.hookedBy];
                if (dono && dono.hook && !dono.dead) {
                    f.x = dono.hook.x; f.y = dono.hook.y; f.angle += (0.20 + iq * 0.18) * dt;
                } else {
                    if (dono && dono.fishOn === f.id) dono.fishOn = null;
                    f.hookedBy = null;
                }
                manterPeixeNaAgua(f, sim.layout, true);
                continue;
            }

            if (f.isBoosting && now > f.boostUntil) f.isBoosting = false;

            if (!f._perto && !f.isBoosting && !f.huntTargetId && !f.spikyMode) {
                if ((fi & 3) !== faseScan) continue;
                const dtLonge = Math.min(dt * 4, 6);
                if (f.biteCooldown > 0) f.biteCooldown -= dtLonge;
                f.stamina = Math.min(100, f.stamina + 0.35 * dtLonge);
                if (f.exhausted && f.stamina >= 45) f.exhausted = false;
                const vLonge = 1.25 * (f.speedMult || 1) * (f.isBaby ? 0.78 : 1);
                const nxL = f.x + Math.cos(f.angle) * vLonge * dtLonge;
                const nyL = f.y + Math.sin(f.angle) * vLonge * dtLonge;
                const radGeloL = (f.r || 13) + 6;
                if (pontoEmRioCongelado(sim.layout, nxL, nyL) ||
                    pontoEmRioCongelado(sim.layout, nxL + Math.cos(f.angle) * radGeloL, nyL + Math.sin(f.angle) * radGeloL)) {
                    f.angle += Math.PI + (Math.random() - 0.5) * 0.8;
                } else {
                    f.x = nxL;
                    f.y = nyL;
                }
                manterPeixeNaAgua(f, sim.layout, true);
                continue;
            }

            let cacandoJogador = false;
            let cacandoPeixe = false;
            let fugindoPredador = false;
            let fugindoVidaBaixa = false;
            let spikyAtivo = false;
            let inspecionando = false;
            let velDesejada = 1.25;

            // 🐡 Peixe-Espinho do Pântano: se assustado (dano ou perto), foge inflando espinhos, volta para morder com veneno e foge de novo
            if (f.isSpikyFish && !f.isBaby) {
                if ((tomouDano || (pP && !pP.inCabin && dP < 125)) && !f.spikyMode && now >= (f.spikyCdAt || 0)) {
                    f.spikyMode = "flee";
                    f.spikyUntil = now + 1100;
                    f.spikyTargetPid = pPid;
                    f.spiked = true;
                }
                if (f.spikyMode) {
                    const alvoS = f.spikyTargetPid ? sim.players[f.spikyTargetPid] : pP;
                    if (!alvoS || alvoS.dead || alvoS.inCabin) {
                        f.spikyMode = null;
                        f.spiked = false;
                    } else if (f.spikyMode === "flee") {
                        spikyAtivo = true;
                        f.spiked = true;
                        const angF = Math.atan2(f.y - alvoS.y, f.x - alvoS.x);
                        virarPeixe(f, angF, dt, 0.24);
                        velDesejada = 4.2;
                        if (now >= f.spikyUntil) {
                            f.spikyMode = f.spikyHitDone ? null : "strike";
                            f.spikyUntil = now + 3200;
                            if (!f.spikyMode) { f.spiked = false; f.spikyHitDone = false; f.spikyCdAt = now + 3500; }
                        }
                    } else if (f.spikyMode === "strike") {
                        spikyAtivo = true;
                        f.spiked = true;
                        const dxs = alvoS.x - f.x, dys = alvoS.y - f.y;
                        const ds = Math.sqrt(dxs * dxs + dys * dys);
                        if (ds > 340 || now >= f.spikyUntil) {
                            f.spikyMode = null; f.spiked = false; f.spikyCdAt = now + 2500;
                        } else {
                            const angA = Math.atan2(dys, dxs);
                            virarPeixe(f, angA, dt, 0.22);
                            velDesejada = 4.1;
                            if (ds < f.r + 22) {
                                const multGS = fatorDanoGenes(f.genes, 0.5);
                                const dmgEsp = Math.max(2, Math.round(3 * multGS));
                                emit("take-damage", {
                                    targetId: f.spikyTargetPid || pPid, damage: dmgEsp,
                                    knockAngle: angA, knockForce: 4,
                                    fromFish: true, fromFishVenom: true
                                });
                                const vPid = f.spikyTargetPid || pPid;
                                let v = _fishVenoms.get(vPid);
                                if (!v) { v = { stacks: 0, until: 0, nextTick: 0, mult: multGS }; _fishVenoms.set(vPid, v); }
                                else { v.mult = multGS; }
                                v.stacks = Math.min(3, v.stacks + 1);
                                v.until = now + 3600;
                                if (!v.nextTick || v.nextTick < now) v.nextTick = now + 1100;
                                f.spikyHitDone = true;
                                f.spikyMode = "flee";
                                f.spikyUntil = now + 1700;
                            }
                        }
                    }
                } else {
                    f.spiked = false;
                }
            }

            // Peixe Dourado Predador: somente ele foge ao ficar abaixo de 40% da vida
            if (f.isGoldenPred && !f.isBaby && f.hp < (f.maxHp || 108) * 0.40 && pP && dP < 420) {
                fugindoVidaBaixa = true;
                f.huntTargetId = null;
                f.refuseUntil = now + 4000;
                virarPeixe(f, Math.atan2(f.y - pP.y, f.x - pP.x), dt, 0.22);
                if (!f.isBoosting && dP < 220 && now - f.lastBoost > 1800) {
                    f.isBoosting = true; f.boostUntil = now + 650; f.lastBoost = now;
                }
                velDesejada = 4.6;
            }

            // 1) Peixe predador (Piranha / Traíra / Dourado) ataca jogador dentro da água OU caça outro peixe de vez em quando
            if (f.aggro && !f.isBaby && !fugindoVidaBaixa) {
                if (pP && isInRiver(pP.x, pP.y) && isInRiver(f.x, f.y) && dP < 310) {
                    cacandoJogador = true;
                    f.huntTargetId = null;
                    const angP = Math.atan2(pP.y - f.y, pP.x - f.x);
                    virarPeixe(f, angP, dt, 0.16);
                    if (dP < 180 && !f.isBoosting && f.biteCooldown <= 0 && now - f.lastBoost > 1800) {
                        f.isBoosting = true; f.boostUntil = now + 550; f.lastBoost = now;
                    }
                    if (dP < f.r + 14 && f.biteCooldown <= 0) {
                        f.biteCooldown = f.isGoldenPred ? 90 : 110;
                        f.isBoosting = false;
                        const baseD = f.isGoldenPred ? 10 : (((f.genes?.sz || 1) >= 1.12 || f.forma === 3 || f.genes?.f2 === 4) ? 7 : 4);
                        const dano = Math.max(3, Math.round(baseD * fatorDanoGenes(f.genes, 0.6)));
                        emit("take-damage", { targetId: pPid, damage: dano, knockAngle: angP, knockForce: 5, fromFish: true });
                        f.angle = angP + Math.PI + (Math.random() - 0.5) * 0.8;
                    }
                } else {
                    // Procura primeiro filhotes de animais (coelho/onça) que entraram na água (a cada 4 ticks)
                    let filhoteAgua = null, mdFil = 280, mdFil2 = 78400, filKind = null;
                    if (!f.huntTargetId && (fi & 3) === faseScan) {
                        for (let ai = 0; ai < sim.animals.length; ai++) {
                            const a = sim.animals[ai];
                            if (!a.alive || !a.isBaby || a.isInHole) continue;
                            const dx = a.x - f.x, dy = a.y - f.y;
                            if (Math.abs(dx) >= mdFil || Math.abs(dy) >= mdFil) continue;
                            const d2 = dx * dx + dy * dy;
                            if (d2 < mdFil2 && isInRiver(a.x, a.y)) { mdFil2 = d2; mdFil = Math.sqrt(d2); filhoteAgua = a; filKind = "animal"; }
                        }
                        for (let ji = 0; ji < sim.jaguars.length; ji++) {
                            const j = sim.jaguars[ji];
                            if (!j.alive || !j.isBaby) continue;
                            const dx = j.x - f.x, dy = j.y - f.y;
                            if (Math.abs(dx) >= mdFil || Math.abs(dy) >= mdFil) continue;
                            const d2 = dx * dx + dy * dy;
                            if (d2 < mdFil2 && isInRiver(j.x, j.y)) { mdFil2 = d2; mdFil = Math.sqrt(d2); filhoteAgua = j; filKind = "jaguar"; }
                        }
                    }
                    if (filhoteAgua) {
                        cacandoJogador = true;
                        f.huntTargetId = null;
                        const angF = Math.atan2(filhoteAgua.y - f.y, filhoteAgua.x - f.x);
                        virarPeixe(f, angF, dt, 0.16);
                        if (mdFil < 160 && !f.isBoosting && f.biteCooldown <= 0 && now - f.lastBoost > 1800) {
                            f.isBoosting = true; f.boostUntil = now + 500; f.lastBoost = now;
                        }
                        if (mdFil < f.r + (filhoteAgua.r || 10) + 5 && f.biteCooldown <= 0) {
                            f.biteCooldown = 95;
                            f.isBoosting = false;
                            filhoteAgua.hp -= Math.max(4, Math.round(6 * fatorDanoGenes(f.genes, 0.6)));
                            if (filhoteAgua.hp <= 0) {
                                filhoteAgua.hp = 0; filhoteAgua.alive = false;
                                f.hp = Math.min(f.maxHp || 65, (f.hp ?? f.maxHp ?? 65) + 20);
                                emit("entity-killed", { kind: filKind, id: filhoteAgua.id, killerId: null, x: filhoteAgua.x, y: filhoteAgua.y, isBaby: true });
                            }
                        }
                    } else {
                    // Procura um peixe não-predador de vez em quando para se alimentar (a cada 4 ticks)
                    if (!f.huntTargetId && !f.exhausted && f.stamina > 50 && now >= (f.nextHuntAt || 0) && (fi & 3) === faseScan) {
                        let melhor = null, md2 = 310 * 310;
                        for (let qi = 0; qi < sim.fish.length; qi++) {
                            const q = sim.fish[qi];
                            if (!q.alive || q.aggro || q.hookedBy) continue;
                            if (q.isBaby && q.nurseryX != null) {
                                const dnx = q.x - q.nurseryX, dny = q.y - q.nurseryY;
                                if (dnx * dnx + dny * dny < 1156) continue;
                            }
                            const dxq = q.x - f.x, dyq = q.y - f.y;
                            if (Math.abs(dxq) >= 310 || Math.abs(dyq) >= 310) continue;
                            const dq2 = dxq * dxq + dyq * dyq;
                            if (dq2 < md2) { md2 = dq2; melhor = q; }
                        }
                        if (melhor) {
                            f.huntTargetId = melhor.id;
                            f.huntEndAt = now + 7500;
                        } else {
                            f.nextHuntAt = now + 8000;
                        }
                    }

                    if (f.huntTargetId) {
                        const presa = acharPeixePresa(sim.fish, f.huntTargetId);
                        if (!presa || now >= f.huntEndAt || f.exhausted || f.stamina <= 0) {
                            // Predador cansou ou desistiu: a presa escapou!
                            f.huntTargetId = null;
                            f.isBoosting = false;
                            f.nextHuntAt = now + 18000 + Math.random() * 22000;
                        } else {
                            cacandoPeixe = true;
                            const angPr = Math.atan2(presa.y - f.y, presa.x - f.x);
                            const dp = Math.hypot(presa.x - f.x, presa.y - f.y);
                            virarPeixe(f, angPr, dt, 0.16);
                            f.stamina -= 0.45 * dt;
                            if (f.stamina <= 0) { f.stamina = 0; f.exhausted = true; }
                            velDesejada = f.exhausted ? 1.5 : 5.3;

                            if (dp < f.r + presa.r + 3) {
                                // Devorou a presa e regenera vida!
                                presa.alive = false;
                                f.hp = Math.min(f.maxHp || 65, (f.hp ?? f.maxHp ?? 65) + 20);
                                emit("entity-killed", { kind: "fish", id: presa.id, killerId: null, x: presa.x, y: presa.y });
                                f.huntTargetId = null;
                                f.isBoosting = false;
                                f.nextHuntAt = now + 32000 + Math.random() * 28000;
                            }
                        }
                    }
                    }
                }
            }

            // 2) Peixe não-predador foge do predador até escapar ou cansar
            if (!f.aggro && !spikyAtivo) {
                const cacador = cacadosPor.get(f.id) || null;
                let amPred = cacador;
                let dAm = amPred ? Math.hypot(amPred.x - f.x, amPred.y - f.y) : Infinity;
                if (!amPred && (fi & 3) === faseScan) {
                    for (let pi = 0; pi < predatorFish.length; pi++) {
                        const p = predatorFish[pi];
                        if (Math.abs(p.x - f.x) >= 170 || Math.abs(p.y - f.y) >= 170) continue;
                        const dp2 = Math.hypot(p.x - f.x, p.y - f.y);
                        if (dp2 < 170 && dp2 < dAm) { dAm = dp2; amPred = p; }
                    }
                    if (amPred) {
                        f._predFleeAng = Math.atan2(f.y - amPred.y, f.x - amPred.x);
                        f._predFleeUntil = now + 260;
                    }
                }
                if (amPred && dAm < 340) {
                    fugindoPredador = true;
                    const angFugaP = Math.atan2(f.y - amPred.y, f.x - amPred.x);
                    virarPeixe(f, angFugaP, dt, 0.20);
                    if (!f.exhausted && f.stamina > 0) {
                        velDesejada = 5.6;
                        f.stamina -= 0.50 * dt;
                        if (f.stamina <= 0) { f.stamina = 0; f.exhausted = true; }
                    } else {
                        velDesejada = 2.0; // cansou: corre risco de ser devorado!
                    }
                } else if (now < (f._predFleeUntil || 0)) {
                    fugindoPredador = true;
                    virarPeixe(f, f._predFleeAng, dt, 0.20);
                    velDesejada = f.exhausted ? 2.0 : 5.2;
                }
            }

            // 3) Filhotes circulam a vitória-régia ou alga escolhida pelos pais
            if (!fugindoPredador && f.isBaby) {
                if (f.nurseryX != null && f.nurseryY != null) {
                    const dxN = f.x - f.nurseryX, dyN = f.y - f.nurseryY;
                    const dN = Math.hypot(dxN, dyN);
                    const angCentro = Math.atan2(-dyN, -dxN);
                    if (dN > 56) {
                        virarPeixe(f, angCentro, dt, 0.14);
                        velDesejada = 2.4;
                    } else {
                        // Orbita suavemente em volta da vitória-régia/alga
                        const raioAlvo = (dP < 180) ? 16 : 34;
                        const corr = (dN - raioAlvo) * 0.025;
                        const angOrb = angCentro - (f.orbitDir || 1) * (Math.PI * 0.5 - corr);
                        virarPeixe(f, angOrb, dt, 0.12);
                        velDesejada = 1.4;
                    }
                } else if (dP >= 200) {
                    const paiP = acharPaiPeixe(sim.fish, f.motherId, f.fatherId);
                    if (paiP && Math.hypot(paiP.x - f.x, paiP.y - f.y) > 40) {
                        virarPeixe(f, Math.atan2(paiP.y - f.y, paiP.x - f.x), dt);
                    }
                }
            }

            // Recupera fôlego quando não está em perseguição nem fuga
            if (!cacandoPeixe && !fugindoPredador) {
                f.stamina = Math.min(100, f.stamina + 0.35 * dt);
                if (f.exhausted && f.stamina >= 45) f.exhausted = false;
            }

            // 4) Reação ao anzol e fuga do jogador (só para peixes próximos do jogador)
            if (dP <= 1050) {
                if (!cacandoJogador && !cacandoPeixe && !fugindoPredador && !fugindoVidaBaixa && !spikyAtivo && !f.isBaby && now >= f.refuseUntil) {
                    for (let vi = 0; vi < vivos.length; vi++) {
                        const pid = vivos[vi][0], p = vivos[vi][1];
                        if (!p.hook) { p.fishOn = null; continue; }
                        if (p.fishOn) continue;
                        const dA = Math.hypot(f.x - p.hook.x, f.y - p.hook.y);
                        const raioDet = 240 - iq * 75;
                        if (dA >= raioDet) continue;

                        const angIsca = Math.atan2(p.hook.y - f.y, p.hook.x - f.x);
                        if (iq >= 0.55) {
                            const dJogadorAnzol = Math.hypot(p.x - p.hook.x, p.y - p.hook.y);
                            const chanceRecusa = (dJogadorAnzol < 95 ? 0.018 : 0.008) * iq * dt;
                            if (Math.random() < chanceRecusa) {
                                f.refuseUntil = now + 9000;
                                f.isBoosting = true; f.boostUntil = now + 700;
                                f.angle = angIsca + Math.PI;
                                f.inspectTimer = 0;
                                break;
                            }
                            if (dA < 65 && f.inspectTimer < 55 * iq) {
                                f.inspectTimer += dt;
                                virarPeixe(f, angIsca + Math.PI * 0.42, dt, 0.14);
                                inspecionando = true;
                                break;
                            }
                        } else {
                            if (Math.random() < 0.0012 * dt) {
                                f.refuseUntil = now + 4000; f.angle += Math.PI; break;
                            }
                        }

                        virarPeixe(f, angIsca, dt, iq < 0.4 ? 0.15 : 0.10);
                        if (dA < 16) {
                            f.hookedBy = pid;
                            f.inspectTimer = 0;
                            p.fishOn = f.id;
                            emit("fish-bite", { targetId: pid, fishId: f.id, iq, aggro: f.aggro ? 1 : 0, itemId: itemDoPeixe(f) });
                        }
                        break;
                    }
                }

                // Peixes percebem mira de arco e fogem lateralmente antes mesmo da flecha sair
                let assustadoArco = false;
                if (pP && pP.weapon === 8 && dP < 360) {
                    const dxJ = f.x - pP.x, dyJ = f.y - pP.y;
                    const invD = dP > 1 ? 1 / dP : 1;
                    const dot = (dxJ * Math.cos(pP.angle || 0) + dyJ * Math.sin(pP.angle || 0)) * invD;
                    if (dot > 0.72) {
                        assustadoArco = true;
                        const angPerp = (pP.angle || 0) + (f.orbitDir || 1) * (Math.PI * 0.52);
                        virarPeixe(f, angPerp, dt, 0.28);
                        if (!f.isBoosting && now - f.lastBoost > 900) {
                            f.isBoosting = true; f.boostUntil = now + 650; f.lastBoost = now;
                        }
                        velDesejada = 4.5;
                    }
                }

                const raioFuga = 68 + iq * 72;
                if (!assustadoArco && !cacandoJogador && !cacandoPeixe && !fugindoPredador && !fugindoVidaBaixa && !spikyAtivo && !inspecionando && pP && dP < raioFuga) {
                    const angFuga = Math.atan2(f.y - pP.y, f.x - pP.x);
                    virarPeixe(f, angFuga, dt, 0.14);
                    if (iq > 0.6 && dP < 82 && !f.isBoosting && now - f.lastBoost > 3200) {
                        f.isBoosting = true; f.boostUntil = now + 450; f.lastBoost = now;
                    }
                    velDesejada = 2.0 + iq * 1.2;
                }

                if (pP && dP < f.r + 20 && dP > 0) {
                    const angEmp = Math.atan2(f.y - pP.y, f.x - pP.x);
                    const ov = (f.r + 20 - dP) * 0.65;
                    f.x += Math.cos(angEmp) * ov;
                    f.y += Math.sin(angEmp) * ov;
                }

                if (inspecionando) velDesejada = 1.8;
            }

            const v = (f.isBoosting ? 8.5 : (cacandoJogador ? 4.2 : velDesejada)) * (f.speedMult || 1) * (f.isBaby ? 0.78 : 1);
            const nxF = f.x + Math.cos(f.angle) * v * dt;
            const nyF = f.y + Math.sin(f.angle) * v * dt;
            const radGeloF = (f.r || 13) + 6;
            if (pontoEmRioCongelado(sim.layout, nxF, nyF) ||
                pontoEmRioCongelado(sim.layout, nxF + Math.cos(f.angle) * radGeloF, nyF + Math.sin(f.angle) * radGeloF)) {
                f.angle += Math.PI + (Math.random() - 0.5) * 0.8;
            } else {
                f.x = nxF;
                f.y = nyF;
            }
            manterPeixeNaAgua(f, sim.layout, true);
        }

     // Pulsos de veneno do Peixe-Espinho do Pântano
     if (_fishVenoms.size > 0) {
         for (const [pid, v] of _fishVenoms) {
             const p = sim.players[pid];
             if (!p || p.dead || p.inCabin || now >= v.until) {
                 _fishVenoms.delete(pid);
                 continue;
             }
             if (now >= v.nextTick) {
                 v.nextTick = now + 1100;
                 const dmgV = v.stacks >= 2 ? Math.max(2, Math.round(2 * (v.mult || 1))) : 1;
                 emit("take-damage", {
                     targetId: pid,
                     damage: dmgV,
                     fromFish: true,
                     fromFishVenom: true
                 });
             }
         }
     }

     // Colisão suave entre peixes (via Sweep-and-Prune, mantendo todos dentro da água)
     resolverColisoesGrupo(sim.fish, _fAtivo, _fRaio, 0.4, null, _fColidir);
    }

    function assustarFlecha(ax, ay, vx, vy, now = Date.now()) {
        const vLen = Math.hypot(vx, vy);
        if (vLen < 0.1) return;
        const ux = vx / vLen, uy = vy / vLen;
        for (let i = 0; i < sim.fish.length; i++) {
            const f = sim.fish[i];
            if (!f.alive || f.hookedBy) continue;
            const dx = f.x - ax, dy = f.y - ay;
            const proj = dx * ux + dy * uy;
            if (proj < -20 || proj > 650) continue;
            const perp = Math.abs(-dx * uy + dy * ux);
            if (perp < 120) {
                const lado = (-dx * uy + dy * ux) >= 0 ? 1 : -1;
                f.angle = Math.atan2(uy, ux) + lado * (Math.PI * 0.52);
                f.isBoosting = true;
                f.boostUntil = now + 900;
                f.lastBoost = now;
                f.refuseUntil = Math.max(f.refuseUntil, now + 5000);
            }
        }
    }

    return { criarPeixe, crescer, reproduzir, tick, assustarFlecha };
}
