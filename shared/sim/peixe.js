// 🐟 PEIXES: criação, crescimento, reprodução e IA — extraído de worldSim.js
import { pontoAleatorioNaAgua } from "../world.js";
import { RACAS_PEIXE, sortearGenes, herdarGenes } from "./genetica.js";
import { resolverColisoesGrupo } from "./colisoes.js";

export const MAX_FISH = 160;
const TEMPO_CRESCIMENTO_PEIXE_MS = 100000; // 1 min 40s

export function itemDoPeixe(f) {
    if (!f) return "fish";
    const iq = f.iq ?? (f.genes?.iq ?? 0.5);
    const sz = f.genes?.sz || 1;
    if (f.isBaby || f.forma === 4 || (sz < 0.96 && f.forma !== 3) || (iq < 0.35 && sz < 1.04)) return "fish_small";
    if (sz >= 1.08 || (f.forma === 3 && sz >= 1.00) || iq >= 0.76) return "fish_big";
    return "fish";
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
    if (f._aguaIdx !== undefined && aguas[f._aguaIdx]) {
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
        const maxR = Math.max(4, a.r - r);
        if (a.kind === "circle") {
            const dx = f.x - a.x, dy = f.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d <= maxR) { f._aguaIdx = i; return; }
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
            if (d <= maxR) { f._aguaIdx = i; return; }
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
    f.x = melhorX;
    f.y = melhorY;
    if (refletir && melhorForma) {
        const cx = melhorForma.kind === "circle" ? melhorForma.x : (melhorForma.x1 + melhorForma.x2) * 0.5;
        const cy = melhorForma.kind === "circle" ? melhorForma.y : (melhorForma.y1 + melhorForma.y2) * 0.5;
        f.angle = Math.atan2(cy - f.y, cx - f.x) + (Math.random() - 0.5) * 0.9;
    }
}

export function criarPeixesSim(ctx) {
    const { sim, emit, isInRiver } = ctx;

    function criarPeixe(opts = {}) {
        const isBaby = Boolean(opts.isBaby);
        const now = opts.now || Date.now();
        const emRioGrande = opts.x === undefined ? (Math.random() < 0.82) : true;
        const posAgua = opts.x !== undefined ? { x: opts.x, y: opts.y, big: true } : pontoAleatorioNaAgua(Math.random, sim.layout, emRioGrande);
        let genes = opts.genes || sortearGenes(RACAS_PEIXE);
        if (!opts.genes && !posAgua.big && genes.ag) {
            // Mini-rios ficam com poucos peixes e menores (sem grandes predadores)
            genes = sortearGenes(RACAS_PEIXE.slice(0, 3));
        }
        const cor = opts.color || genes.b;
        const iqP = genes.iq ?? 0.5;
        const szP = genes.sz || 1;
        const hpAdulto = genes.ag
            ? Math.round(55 + szP * 18)
            : (genes.f1 === 3 || iqP >= 0.70)
                ? Math.round(45 + szP * 14)
                : (iqP >= 0.35 || szP >= 1.05)
                    ? Math.round(32 + szP * 10)
                    : Math.round(22 + szP * 6);
        const hpPeixe = isBaby ? 18 : hpAdulto;
        sim.fish.push({
            id: "f_" + (sim.nextEntityId++),
            x: posAgua.x,
            y: posAgua.y,
            r: isBaby ? 8 : 13, hp: hpPeixe, maxHp: hpPeixe, adultMaxHp: hpAdulto, angle: Math.random() * Math.PI * 2,
            color: cor,
            pele: opts.pele !== undefined ? opts.pele : Math.floor(Math.random() * 3),
            forma: opts.forma !== undefined ? opts.forma : genes.f1,
            genes,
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
                f.isBaby = false; f.r = 13; f.nurseryX = null; f.nurseryY = null;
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
            (f) => f.alive && !f.isBaby && !f.hookedBy,
            (mae, pai) => {
                if (mae.maxHp) mae.hp = Math.min(mae.maxHp, (mae.hp || mae.maxHp) + 15);
                if (pai.maxHp) pai.hp = Math.min(pai.maxHp, (pai.hp || pai.maxHp) + 15);
                let formaFilho;
                if (mae.forma === 3 && pai.forma === 3) formaFilho = 3;
                else if (mae.forma === 4 && pai.forma === 4) formaFilho = 4;
                else formaFilho = Math.random() < 0.5 ? mae.forma : pai.forma;
                const donoPele = Math.random() < 0.5 ? mae : pai;
                const qtd = Math.random() < 0.55 ? 1 : 2;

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
                    const genesFilho = herdarGenes(mae.genes, pai.genes, RACAS_PEIXE);
                    if ((mae.forma === 3 && pai.forma === 3) || (mae.forma === 4 && pai.forma === 4)) {
                        genesFilho.f1 = formaFilho;
                    } else {
                        formaFilho = genesFilho.f1;
                    }
                    criarPeixe({
                        isBaby: true,
                        x: mae.x + (Math.random() - 0.5) * 24,
                        y: mae.y + (Math.random() - 0.5) * 24,
                        nurseryX: nx, nurseryY: ny,
                        forma: formaFilho, pele: donoPele.pele, color: genesFilho.b, genes: genesFilho,
                        motherId: mae.id, fatherId: pai.id, now
                    });
                }
            }
        );
    }

    // IA por tick (env: now, dt, vivos)
    function tick(env) {
        const { now, dt, vivos } = env;
        // 🐟 PEIXES (filhotes nas algas/vitórias-régias, predadores caçando às vezes com cansaço e fuga)
        const cacadosPor = new Map();
        const predatorFish = [];
        for (let fi = 0; fi < sim.fish.length; fi++) {
            const pred = sim.fish[fi];
            if (!pred.alive || !pred.aggro) continue;
            if (!pred.isBaby) predatorFish.push(pred);
            if (pred.huntTargetId) cacadosPor.set(pred.huntTargetId, pred);
        }

        for (const f of sim.fish) {
            if (!f.alive) continue;
            if (f.biteCooldown > 0) f.biteCooldown -= dt;
            if (f.stamina === undefined) f.stamina = 100;
            const iq = f.iq ?? (f.genes?.iq ?? 0.5);

            let dP = Infinity, pP = null, pPid = null;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const d2 = Math.hypot(p.x - f.x, p.y - f.y);
                if (d2 < dP) { dP = d2; pP = p; pPid = vivos[i][0]; }
            }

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

            let cacandoJogador = false;
            let cacandoPeixe = false;
            let fugindoPredador = false;
            let inspecionando = false;
            let velDesejada = 1.25;

            // 1) Peixe predador (Piranha / Traíra) ataca jogador dentro da água OU caça outro peixe de vez em quando
            if (f.aggro && !f.isBaby) {
                if (pP && isInRiver(pP.x, pP.y) && dP < 310) {
                    cacandoJogador = true;
                    f.huntTargetId = null;
                    const angP = Math.atan2(pP.y - f.y, pP.x - f.x);
                    virarPeixe(f, angP, dt, 0.16);
                    if (dP < 180 && !f.isBoosting && f.biteCooldown <= 0 && now - f.lastBoost > 1800) {
                        f.isBoosting = true; f.boostUntil = now + 550; f.lastBoost = now;
                    }
                    if (dP < f.r + 22 && f.biteCooldown <= 0) {
                        f.biteCooldown = 110;
                        f.isBoosting = false;
                        const dano = (f.genes?.sz || 1) > 1.05 ? 7 : 4;
                        emit("take-damage", { targetId: pPid, damage: dano, knockAngle: angP, knockForce: 5, fromFish: true });
                        f.angle = angP + Math.PI + (Math.random() - 0.5) * 0.8;
                    }
                } else {
                    // Procura primeiro filhotes de animais (coelho/onça) que entraram na água!
                    let filhoteAgua = null, mdFil = 280, filKind = null;
                    for (let ai = 0; ai < sim.animals.length; ai++) {
                        const a = sim.animals[ai];
                        if (!a.alive || a.isInHole || !a.isBaby || !isInRiver(a.x, a.y)) continue;
                        const d = Math.hypot(a.x - f.x, a.y - f.y);
                        if (d < mdFil) { mdFil = d; filhoteAgua = a; filKind = "animal"; }
                    }
                    for (let ji = 0; ji < sim.jaguars.length; ji++) {
                        const j = sim.jaguars[ji];
                        if (!j.alive || !j.isBaby || !isInRiver(j.x, j.y)) continue;
                        const d = Math.hypot(j.x - f.x, j.y - f.y);
                        if (d < mdFil) { mdFil = d; filhoteAgua = j; filKind = "jaguar"; }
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
                            filhoteAgua.hp -= 6;
                            if (filhoteAgua.hp <= 0) {
                                filhoteAgua.hp = 0; filhoteAgua.alive = false;
                                f.hp = Math.min(f.maxHp || 65, (f.hp ?? f.maxHp ?? 65) + 20);
                                emit("entity-killed", { kind: filKind, id: filhoteAgua.id, killerId: null, x: filhoteAgua.x, y: filhoteAgua.y, isBaby: true });
                            }
                        }
                    } else {
                    // Procura um peixe não-predador de vez em quando para se alimentar
                    if (!f.huntTargetId && !f.exhausted && f.stamina > 50 && now >= (f.nextHuntAt || 0)) {
                        let melhor = null, md = 310;
                        for (let qi = 0; qi < sim.fish.length; qi++) {
                            const q = sim.fish[qi];
                            if (!q.alive || q.aggro || q.hookedBy) continue;
                            // Filhotes bem escondidos dentro da vitória-régia/alga são mais difíceis de perceber
                            if (q.isBaby && q.nurseryX != null && Math.hypot(q.x - q.nurseryX, q.y - q.nurseryY) < 34) continue;
                            const dq = Math.hypot(q.x - f.x, q.y - f.y);
                            if (dq < md) { md = dq; melhor = q; }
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
            if (!f.aggro) {
                const cacador = cacadosPor.get(f.id) || null;
                let amPred = cacador;
                let dAm = amPred ? Math.hypot(amPred.x - f.x, amPred.y - f.y) : Infinity;
                if (!amPred) {
                    for (let pi = 0; pi < predatorFish.length; pi++) {
                        const p = predatorFish[pi];
                        if (Math.abs(p.x - f.x) >= 170 || Math.abs(p.y - f.y) >= 170) continue;
                        const dp2 = Math.hypot(p.x - f.x, p.y - f.y);
                        if (dp2 < 170 && dp2 < dAm) { dAm = dp2; amPred = p; }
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
                if (!cacandoJogador && !cacandoPeixe && !fugindoPredador && !f.isBaby && now >= f.refuseUntil) {
                    for (const [pid, p] of vivos) {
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

                const raioFuga = 110 + iq * 125;
                if (!cacandoJogador && !cacandoPeixe && !fugindoPredador && !inspecionando && pP && dP < raioFuga) {
                    const angFuga = Math.atan2(f.y - pP.y, f.x - pP.x);
                    virarPeixe(f, angFuga, dt, 0.14);
                    if (iq > 0.6 && !f.isBoosting && now - f.lastBoost > 3000) {
                        f.isBoosting = true; f.boostUntil = now + 500; f.lastBoost = now;
                    }
                    velDesejada = 2.5 + iq * 1.8;
                }

                if (pP && dP < f.r + 20 && dP > 0) {
                    const angEmp = Math.atan2(f.y - pP.y, f.x - pP.x);
                    const ov = (f.r + 20 - dP) * 0.65;
                    f.x += Math.cos(angEmp) * ov;
                    f.y += Math.sin(angEmp) * ov;
                }

                if (inspecionando) velDesejada = 1.8;
            }

            const v = f.isBoosting ? 8.5 : (cacandoJogador ? 4.2 : velDesejada);
            f.x += Math.cos(f.angle) * v * dt;
            f.y += Math.sin(f.angle) * v * dt;
            manterPeixeNaAgua(f, sim.layout, true);
        }

     // Colisão suave entre peixes (via Sweep-and-Prune, mantendo todos dentro da água)
     resolverColisoesGrupo(sim.fish, (f) => f.alive && !f.hookedBy, (f) => f.r + 2, 0.4, null, (f1, f2) => {
         manterPeixeNaAgua(f1, sim.layout, false);
         manterPeixeNaAgua(f2, sim.layout, false);
     });
    }

    return { criarPeixe, crescer, reproduzir, tick };
}
