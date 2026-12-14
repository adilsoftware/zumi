// 🐇 COELHOS: criação, tocas, crescimento, reprodução e IA — extraído de worldSim.js
import { MAP } from "../constants.js";
import { gridNearby } from "../grid.js";
import { pontoNoBiomaFrio } from "../world.js";
import { RACAS_COELHO, sortearGenes, herdarGenes } from "./genetica.js";
import { resolverColisoesGrupo } from "./colisoes.js";

export const MAX_RABBITS = 64;
const TEMPO_CRESCIMENTO_COELHO_MS = 120000; // 2 min
const ESTRUTURAS_BLOQUEIO_COELHO = new Set(["wall_wood", "gate_wood", "campfire", "campfire_coal", "chest"]);

function ehArbustoFrutifero(b, pickedBushes) {
    return b && !b.dead && !b.burning &&
        (b.variante === "red" || b.variante === "grape" || b.variante === "pepper") &&
        !pickedBushes[b.idx];
}

function acharPaiCoelho(animals, motherId, fatherId) {
    for (let i = 0; i < animals.length; i++) {
        const p = animals[i];
        if (p.alive && (p.id === motherId || p.id === fatherId)) return p;
    }
    return null;
}

export function criarCoelhosSim(ctx) {
    const { sim, emit, isInRiver, inMountain, acharSpawnLivre } = ctx;

   function criarCoelho(opts = {}) {
        const isBaby = Boolean(opts.isBaby);
        const pos = opts.x !== undefined ? { x: opts.x, y: opts.y } : acharSpawnLivre(sim.layout);
        let genes = opts.genes;
        if (!genes) {
            if (pontoNoBiomaFrio(sim.layout, pos.x, pos.y)) {
                const baseN = RACAS_COELHO[1];
                genes = { b: baseN.b, s: baseN.s, pt: baseN.pt, f1: baseN.f1, f2: baseN.f2, ey: baseN.ey, sz: baseN.sz, iq: 0.5, ag: 0 };
            } else {
                genes = sortearGenes(RACAS_COELHO);
            }
        }
        const now = opts.now || Date.now();
        const szC = genes.sz || 1;
        const hpAdulto = Math.max(92, Math.min(150, Math.round(120 * (0.82 + (szC - 0.84) * 1.05)))); // ~95 a 145 HP
        const hpCoelho = isBaby ? Math.max(32, Math.round(hpAdulto * 0.35)) : hpAdulto;
        const velMultC = 1.0 + (1.0 - szC) * 1.5 + (genes.pt === 2 ? 0.04 : 0) - (genes.f1 === 2 ? 0.05 : 0);
        const maxStamC = Math.round(Math.max(65, Math.min(135, (72 + (hpAdulto - 92) * 0.72) * (0.90 + Math.random() * 0.22))));
        const stamDrainC = Number((0.88 + velMultC * 0.28 + (Math.random() - 0.5) * 0.16).toFixed(2));
        sim.animals.push({
            id: "r_" + (sim.nextEntityId++),
            x: pos.x, y: pos.y, r: isBaby ? 10 : 15,
            hp: hpCoelho, maxHp: hpCoelho, adultMaxHp: hpAdulto, alive: true,
            stamina: maxStamC, maxStamina: maxStamC, staminaDrain: stamDrainC, isExhausted: false,
            genes,
            color: genes.b,
            angle: Math.random() * Math.PI * 2,
            timer: 2 + Math.random() * 4,
            evadeAngle: 0,
            evadeTimer: 0,
            isInHole: false, holeUntil: 0, holeId: null,
            knownHoles: Array.isArray(opts.knownHoles) ? [...opts.knownHoles] : [],
            digging: false, digTimer: 0, digTarget: null, digTargetTimer: 0,
            digCooldown: 300 + Math.random() * 600,
            burrowBanUntil: 0,
            crippled: false, run: false,
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_COELHO_MS : 0,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 20000, courtWith: null, courtSec: 0
        });
    }

    function atualizarOcupacaoToca(holeId) {
        if (!holeId) return;
        const t = sim.tocas.find(q => q.id === holeId);
        if (!t) return;
        const agoraOcupada = sim.animals.some(a => a.alive && a.isInHole && a.holeId === holeId);
        if (Boolean(t.occupied) !== agoraOcupada) {
            t.occupied = agoraOcupada;
            emit("hole-updated", { id: t.id, hp: t.hp, maxHp: t.maxHp, occupied: t.occupied });
        }
    }

    function tocaMaisPerto(x, y, max) {
        let melhor = null, md = max;
        for (const t of sim.tocas) {
            const d = Math.hypot(t.x - x, t.y - y);
            if (d < md) { md = d; melhor = t; }
        }
        return melhor;
    }
    function emHorarioDeCavar() {
        // Depois de um tempo (15s) ao começar a amanhecer ou ao começar a anoitecer
        return sim.worldTime >= 15 && sim.worldTime <= 75;
    }

    let holeCountsCache = null;
    let tocasByIdCache = null;

    function obterTocaPorId(holeId) {
        if (!holeId) return null;
        if (tocasByIdCache) return tocasByIdCache.get(holeId) || null;
        for (let i = 0; i < sim.tocas.length; i++) {
            if (sim.tocas[i].id === holeId) return sim.tocas[i];
        }
        return null;
    }

    function aprenderToca(a, holeId) {
        if (!holeId) return;
        if (!Array.isArray(a.knownHoles)) a.knownHoles = [];
        if (a.knownHoles.includes(holeId)) return;
        if (a.knownHoles.length >= 6) {
            a.knownHoles = a.knownHoles.filter(id => Boolean(obterTocaPorId(id)));
            if (a.knownHoles.length >= 6) a.knownHoles.shift();
        }
        a.knownHoles.push(holeId);
    }

    function contarNaToca(holeId) {
        if (holeCountsCache) return holeCountsCache.get(holeId) || 0;
        let n = 0;
        for (let i = 0; i < sim.animals.length; i++) {
            const r = sim.animals[i];
            if (r.alive && r.isInHole && r.holeId === holeId) n++;
        }
        return n;
    }

    function tocaConhecidaMaisPerto(a, max) {
        const known = a.knownHoles;
        if (!known || known.length === 0 || sim.tocas.length === 0) return null;
        let melhor = null, md = max;
        for (let i = 0; i < known.length; i++) {
            const t = obterTocaPorId(known[i]);
            if (!t) continue;
            if (contarNaToca(t.id) >= 4) continue;
            const dx = t.x - a.x, dy = t.y - a.y;
            if (Math.abs(dx) >= md || Math.abs(dy) >= md) continue;
            const d = Math.hypot(dx, dy);
            if (d < md) { md = d; melhor = t; }
        }
        return melhor;
    }

    function acharLocalCavarPertoArbusto(ax, ay) {
        if (Math.random() >= 0.80 || sim.arbustos.length === 0) return null;
        let candidatos = [];
        for (let i = 0; i < sim.arbustos.length; i++) {
            const b = sim.arbustos[i];
            const d = Math.hypot(b.x - ax, b.y - ay);
            if (d < 460 && !tocaMaisPerto(b.x, b.y, 320)) {
                candidatos.push(b);
                if (candidatos.length >= 8) break;
            }
        }
        if (candidatos.length === 0) return null;
        const arb = candidatos[Math.floor(Math.random() * candidatos.length)];
        for (let t = 0; t < 6; t++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = (arb.r || 40) + 22;
            const tx = Math.max(80, Math.min(MAP - 80, arb.x + Math.cos(ang) * dist));
            const ty = Math.max(80, Math.min(MAP - 80, arb.y + Math.sin(ang) * dist));
            if (isInRiver(tx, ty) || inMountain(tx, ty, 60)) continue;
            const obs = gridNearby(sim.obsGrid, tx, ty).some(o =>
                !o._moved && !sim.destroyedResources[o.mapIdx] && Math.hypot(tx - o.x, ty - o.y) < o.r + 18
            );
            if (!obs) return { x: Math.round(tx), y: Math.round(ty) };
        }
        return null;
    }

    function criarNovaTocaEm(a) {
        if (sim.tocas.length >= 95 || tocaMaisPerto(a.x, a.y, 300)) return null;
        const toca = {
            id: "t_" + (sim.nextEntityId++),
            x: Math.round(a.x),
            y: Math.round(a.y),
            r: 18,
            hp: 800,
            maxHp: 800,
            age: 0,
            occupied: false
        };
        sim.tocas.push(toca);
        aprenderToca(a, toca.id);
        emit("hole-added", { ...toca });
        return toca;
    }

    // Crescimento dos filhotes + regeneração dentro da toca (chamado 1x por segundo)
    function crescer(now) {
        for (let i = 0; i < sim.animals.length; i++) {
            const a = sim.animals[i];
            if (!a.alive) continue;
            if (a.isBaby && now >= a.growAt) {
                a.isBaby = false; a.r = 15; a.maxHp = a.adultMaxHp || 120; a.hp = a.maxHp;
            }
            if (a.isInHole && a.hp < a.maxHp) {
                a.hp = Math.min(a.maxHp, a.hp + 4);
            }
        }
    }

    // Namoro e nascimento de ninhadas (chamado 1x por segundo)
    function reproduzir(now, processarNamoro) {
        // Coelhos (10s perto -> ninhada de 2 a 3 filhotes)
        processarNamoro(
            sim.animals, MAX_RABBITS, 110, 120000, 0.80,
            (a) => a.alive && !a.isBaby && !a.isInHole && !a.run && !a.crippled,
            (mae, pai) => {
                const qtd = Math.random() < 0.60 ? 2 : 3;
                const tocasPais = [...new Set([...(mae.knownHoles || []), ...(pai.knownHoles || [])])];
                for (let k = 0; k < qtd && sim.animals.length < MAX_RABBITS; k++) {
                    criarCoelho({
                        genes: herdarGenes(mae.genes, pai.genes, RACAS_COELHO),
                        isBaby: true, x: mae.x + (Math.random() - 0.5) * 28, y: mae.y + (Math.random() - 0.5) * 28,
                        motherId: mae.id, fatherId: pai.id, knownHoles: tocasPais, now
                    });
                }
            }
        );
    }

    // IA por tick (env: now, dt, vivos, chovendo, empurrarDeObstaculos, estruturasPerto)
    function tick(env) {
        const { now, dt, vivos, chovendo, empurrarDeObstaculos, estruturasPerto } = env;
        holeCountsCache = new Map();
        tocasByIdCache = new Map();
        for (let i = 0; i < sim.tocas.length; i++) {
            const t = sim.tocas[i];
            tocasByIdCache.set(t.id, t);
        }
        for (let i = 0; i < sim.animals.length; i++) {
            const r = sim.animals[i];
            if (r.alive && r.isInHole && r.holeId) {
                holeCountsCache.set(r.holeId, (holeCountsCache.get(r.holeId) || 0) + 1);
            }
        }

        for (let ai = 0; ai < sim.animals.length; ai++) {
            const a = sim.animals[ai];
            if (!a.alive) continue;
            if (a.burnTimer > 0) {
                if (isInRiver(a.x, a.y) || sim.weather === "storm") {
                    a.burnTimer = 0;
                } else {
                    a.burnTimer -= (chovendo ? 4.0 : 1.0) * dt;
                    a.hp -= 0.30 * dt;
                    if (a.hp <= 0) {
                        a.hp = 0; a.alive = false;
                        if (a.isInHole && a.holeId) {
                            const oldId = a.holeId;
                            a.isInHole = false;
                            a.holeId = null;
                            atualizarOcupacaoToca(oldId);
                        }
                        emit("entity-killed", { kind: "animal", id: a.id, killerId: null, x: a.x, y: a.y, isBaby: Boolean(a.isBaby) });
                        continue;
                    }
                }
            }

            // na toca: sai de dia, quando não há perigo por perto
            if (a.isInHole) {
                a.run = false;
                a.digging = false;
                a.digTarget = null;
                const toca = obterTocaPorId(a.holeId);
                if (!toca) {
                    a.isInHole = false;
                    a.holeId = null;
                } else if (sim.isDay && now >= a.holeUntil) {
                    const perigo = vivos.some(([, p]) => Math.hypot(p.x - a.x, p.y - a.y) < 400) ||
                        sim.jaguars.some(j => j.alive && (j.mode === "crouch" || j.mode === "pounce" || j.mode === "finish") &&
                            Math.hypot(j.x - a.x, j.y - a.y) < 300) ||
                        sim.zombies.some(z => z.active && Math.hypot(z.x - a.x, z.y - a.y) < 260);
                    if (!perigo) {
                        const oldId = a.holeId;
                        a.isInHole = false;
                        a.holeId = null;
                        a.stamina = a.maxStamina || 100;
                        a.isExhausted = false;
                        atualizarOcupacaoToca(oldId);
                    }
                }
                continue;
            }

            // 🕳️ Se esbarrar numa toca desconhecida pelo caminho, guarda na memória!
            for (let ti = 0; ti < sim.tocas.length; ti++) {
                const tc = sim.tocas[ti];
                const limT = (tc.r || 18) + a.r + 16;
                const dxT = tc.x - a.x, dyT = tc.y - a.y;
                if (Math.abs(dxT) < limT && Math.abs(dyT) < limT && dxT * dxT + dyT * dyT < limT * limT) {
                    aprenderToca(a, tc.id);
                }
            }

            // quem está ameaçando este coelho? (Jogador, Onça e Zumbis)
            const gA = a.genes || {};
            const velMult = gA.sz
                ? (1.0 + (1.0 - gA.sz) * 1.5 + (gA.pt === 2 ? 0.04 : 0) - (gA.f1 === 2 ? 0.05 : 0))
                : 1.0;
            const raioMedo = (gA.f1 === 2) ? 245 : 300; // Lop (orelha caída) é um pouco mais calmo

            let amea = null, distAm = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const d2 = Math.hypot(p.x - a.x, p.y - a.y);
                if (p.hidden && !p.inCabin && !p.moving && d2 >= 75) continue;
                if (d2 < raioMedo && d2 < distAm) { distAm = d2; amea = p; }
            }
            for (const j of sim.jaguars) {
                if (!j.alive) continue;
                const d2 = Math.hypot(j.x - a.x, j.y - a.y);
                const lim = (j.mode === "pounce" || j.mode === "finish") ? 260 : 200;
                if (d2 < lim && d2 < distAm) { distAm = d2; amea = j; }
            }
            const tocaPerto = tocaConhecidaMaisPerto(a, 550);
            const conheceAlguma = Boolean(tocaPerto);
            for (const z of sim.zombies) {
                if (!z.active) continue;
                const limZ = (z.isMad || z.huntsAnimals) ? 260 : (conheceAlguma ? 230 : 155);
                if (Math.abs(z.x - a.x) >= limZ || Math.abs(z.y - a.y) >= limZ) continue;
                const d2 = Math.hypot(z.x - a.x, z.y - a.y);
                if (d2 < limZ && d2 < distAm) { distAm = d2; amea = z; }
            }

            if ((a.alertUntil || 0) > now && !amea) {
                amea = { x: a.x - Math.cos(a.alertAngle || 0) * 120, y: a.y - Math.sin(a.alertAngle || 0) * 120 };
                distAm = 120;
            }
            const estavaCorrendo = Boolean(a.run);
            const fugindo = Boolean(amea) && !a.crippled;
            let spd = 2.4;
            let alvoToca = null;
            a.run = false;
            if (a.evadeTimer > 0) a.evadeTimer -= dt;
            if (fugindo) {
                a.digging = false;
                a.digTimer = 0;
                a.digTarget = null;
                a.bushTarget = null;
                a.grazeUntil = 0;
            }

            // 🕳️ IA de escavação: só inicia no amanhecer/anoitecer e na maioria das vezes perto de arbustos
            if (!a.isBaby && !fugindo && !a.crippled && !isInRiver(a.x, a.y) && !inMountain(a.x, a.y, 60)) {
                if (a.digging) {
                    a.digTimer -= dt;
                    if (a.digTimer <= 0) {
                        a.digging = false;
                        a.digCooldown = 1800 + Math.random() * 1800;
                        criarNovaTocaEm(a);
                    }
                    continue;
                }
                if (emHorarioDeCavar()) {
                    if (a.digTarget) {
                        a.digTargetTimer -= dt;
                        const dtarg = Math.hypot(a.digTarget.x - a.x, a.digTarget.y - a.y);
                        if (dtarg < 18) {
                            a.digTarget = null;
                            a.digging = true;
                            a.digTimer = 180 + Math.random() * 60;
                            a.digCooldown = 1800;
                            continue;
                        } else if (a.digTargetTimer <= 0) {
                            a.digTarget = null;
                            a.digCooldown = 300;
                        }
                    } else if (a.digCooldown > 0) {
                        a.digCooldown -= dt;
                    } else if (sim.tocas.length < 75 && !tocaMaisPerto(a.x, a.y, 350) && Math.random() < 0.012 * dt) {
                        const localArbusto = acharLocalCavarPertoArbusto(a.x, a.y);
                        if (localArbusto) {
                            a.digTarget = localArbusto;
                            a.digTargetTimer = 320;
                        } else {
                            a.digging = true;
                            a.digTimer = 180 + Math.random() * 60;
                            a.digCooldown = 1800;
                            continue;
                        }
                    }
                } else {
                    a.digTarget = null;
                    if (a.digCooldown > 0) a.digCooldown -= dt;
                }
            }

            const podeUsarToca = now >= (a.burrowBanUntil || 0);

            if (a.crippled) {
                spd = 0.35;
                a.timer -= dt / 60;
                if (a.timer <= 0) { a.angle = Math.random() * Math.PI * 2; a.timer = 2 + Math.random() * 3; }
            } else if (fugindo) {
                const toca = podeUsarToca ? tocaPerto : null;
                if (toca) {
                    alvoToca = toca;
                    a.angle = (a.evadeTimer > 0) ? a.evadeAngle : Math.atan2(toca.y - a.y, toca.x - a.x);
                } else if (a.evadeTimer > 0) {
                    a.angle = a.evadeAngle;
                } else {
                    const zig = distAm < 150 ? Math.sin(now * 0.0085 + (a._zig || (a._zig = Math.random() * 6))) * 0.55 : 0;
                    a.angle = Math.atan2(a.y - amea.y, a.x - amea.x) + zig;
                }
                if (a.stamina > 0 && !a.isExhausted) {
                    spd = 6.0 * velMult;
                    a.run = true;
                    if (!estavaCorrendo) {
                        for (let ri = 0; ri < sim.animals.length; ri++) {
                            const o = sim.animals[ri];
                            if (o === a || !o.alive || o.isInHole || o.crippled) continue;
                            const dxO = o.x - a.x, dyO = o.y - a.y;
                            if (Math.abs(dxO) < 175 && Math.abs(dyO) < 175 && dxO * dxO + dyO * dyO < 175 * 175) {
                                o.alertUntil = now + 1800;
                                o.alertAngle = a.angle;
                            }
                        }
                    }
                    const maxStamA = a.maxStamina || 100;
                    a.stamina -= (a.staminaDrain || 1.05) * dt;
                    if (a.stamina <= 0) { a.stamina = 0; a.isExhausted = true; }
                } else {
                    const maxStamA = a.maxStamina || 100;
                    spd = 1.65;
                    a.stamina = Math.min(maxStamA, a.stamina + 0.32 * dt);
                    if (a.stamina >= maxStamA * 0.52) a.isExhausted = false;
                }
            } else if (a.digTarget) {
                spd = 2.6;
                a.angle = Math.atan2(a.digTarget.y - a.y, a.digTarget.x - a.x);
            } else {
                const maxStamA = a.maxStamina || 100;
                a.stamina = Math.min(maxStamA, a.stamina + 0.45 * dt);
                if (a.stamina >= maxStamA * 0.52) a.isExhausted = false;
                const casa = (!sim.isDay && podeUsarToca) ? tocaConhecidaMaisPerto(a, 3500) : null;
                if (casa) {
                    alvoToca = casa;
                    a.angle = (a.evadeTimer > 0) ? a.evadeAngle : Math.atan2(casa.y - a.y, casa.x - a.x);
                } else if (a.isBaby) {
                    const pai = acharPaiCoelho(sim.animals, a.motherId, a.fatherId);
                    if (pai) {
                        if (pai.isInHole && pai.holeId) {
                            aprenderToca(a, pai.holeId);
                            const tPai = obterTocaPorId(pai.holeId);
                            if (tPai) { alvoToca = tPai; a.angle = Math.atan2(tPai.y - a.y, tPai.x - a.x); }
                        } else {
                            const dp = Math.hypot(pai.x - a.x, pai.y - a.y);
                            if (dp > 42) {
                                a.angle = Math.atan2(pai.y - a.y, pai.x - a.x);
                                spd = dp > 120 ? 4.2 : 2.6;
                            } else {
                                spd = 0.6;
                            }
                        }
                    } else {
                        a.timer -= dt / 60;
                        if (a.timer <= 0) { a.angle = Math.random() * Math.PI * 2; a.timer = 3 + Math.random() * 4; }
                    }
                } else {
                    if ((a.grazeUntil || 0) > now) {
                        spd = 0;
                    } else if (!a.bushTarget && Math.random() < (a.hp < a.maxHp ? 0.03 : 0.008) * dt && sim.arbustos.length > 0) {
                        let melhorArb = null;
                        const pertoArb = gridNearby(sim.bushGrid, a.x, a.y);
                        for (let bi = 0; bi < pertoArb.length; bi++) {
                            const b = pertoArb[bi];
                            if (b.dead || b.burning) continue;
                            const da = Math.hypot(b.x - a.x, b.y - a.y);
                            if (da <= 55 || da >= 420) continue;
                            if (ehArbustoFrutifero(b, sim.pickedBushes)) { melhorArb = b; break; }
                            if (!melhorArb) melhorArb = b;
                        }
                        if (melhorArb) { a.bushTarget = melhorArb; a.bushTargetUntil = now + 6000; }
                    }
                    if ((a.grazeUntil || 0) <= now) {
                        if (a.bushTarget) {
                            const arb = a.bushTarget;
                            const db = Math.hypot(arb.x - a.x, arb.y - a.y);
                            if (now > a.bushTargetUntil || db < (arb.r || 40) + 16) {
                                if (db < (arb.r || 40) + 22) {
                                    a.grazeUntil = now + 2200 + Math.random() * 2000;
                                    if (ehArbustoFrutifero(arb, sim.pickedBushes) && (a.hp < a.maxHp || Math.random() < 0.35)) {
                                        sim.pickBush(arb.idx, now);
                                        emit("bush-picked", { bushIdx: arb.idx });
                                        a.hp = Math.min(a.maxHp, a.hp + 24);
                                    }
                                }
                                a.bushTarget = null;
                            } else {
                                a.angle = Math.atan2(arb.y - a.y, arb.x - a.x);
                                spd = a.hp < a.maxHp ? 2.7 : 2.1;
                            }
                        } else {
                            a.timer -= dt / 60;
                            if (a.timer <= 0) {
                                a.angle = Math.random() * Math.PI * 2;
                                a.timer = 3 + Math.random() * 4;
                            }
                        }
                    }
                }
            }

            if (alvoToca && Math.hypot(alvoToca.x - a.x, alvoToca.y - a.y) < 16 + spd * dt && contarNaToca(alvoToca.id) < 4) {
                a.isInHole = true;
                a.holeId = alvoToca.id;
                if (holeCountsCache) holeCountsCache.set(alvoToca.id, (holeCountsCache.get(alvoToca.id) || 0) + 1);
                aprenderToca(a, alvoToca.id);
                a.digging = false;
                a.digTarget = null;
                a.bushTarget = null;
                a.x = alvoToca.x; a.y = alvoToca.y;
                a.holeUntil = fugindo ? now + 6000 + Math.random() * 6000 : 0;
                a.run = false;
                atualizarOcupacaoToca(alvoToca.id);
                continue;
            }

            if (isInRiver(a.x, a.y)) spd /= 2;
            a.x += Math.cos(a.angle) * spd * dt;
            a.y += Math.sin(a.angle) * spd * dt;

            let angCol = empurrarDeObstaculos(a, a.r + 2);
            const estPerto = estruturasPerto(a.x, a.y, 170);
            for (let ei = 0; ei < estPerto.length; ei++) {
                const res = estPerto[ei];
                if (ESTRUTURAS_BLOQUEIO_COELHO.has(res.type)) {
                    const minD = a.r + (res.r || 24);
                    const dxE = a.x - res.x, dyE = a.y - res.y;
                    if (Math.abs(dxE) >= minD || Math.abs(dyE) >= minD) continue;
                    const d2 = dxE * dxE + dyE * dyE;
                    if (d2 < minD * minD && d2 > 0) {
                        const d = Math.sqrt(d2);
                        const inv = (minD - d) / d;
                        a.x += dxE * inv;
                        a.y += dyE * inv;
                        angCol = Math.atan2(dyE, dxE);
                    }
                }
            }

            if (angCol !== null) {
                const rumo = alvoToca ? Math.atan2(alvoToca.y - a.y, alvoToca.x - a.x)
                    : (fugindo ? Math.atan2(a.y - amea.y, a.x - amea.x) : null);
                if (rumo !== null) {
                    const t1 = angCol + Math.PI / 2;
                    const t2 = angCol - Math.PI / 2;
                    const d1 = Math.cos(t1 - rumo);
                    const d2 = Math.cos(t2 - rumo);
                    a.evadeAngle = d1 >= d2 ? t1 : t2;
                    a.evadeTimer = 18;
                    a.angle = a.evadeAngle;
                } else {
                    a.angle = angCol + (Math.random() - 0.5) * 1.0;
                    a.timer = Math.max(a.timer, 1.0);
                }
            }

            // Não atravessar tocas ocupadas (a não ser que esteja entrando na própria toca alvo)
            for (let ti = 0; ti < sim.tocas.length; ti++) {
                const tc = sim.tocas[ti];
                if (!tc.occupied || (alvoToca && alvoToca.id === tc.id)) continue;
                const minD = a.r + (tc.r || 18);
                const dx = a.x - tc.x, dy = a.y - tc.y;
                if (Math.abs(dx) >= minD || Math.abs(dy) >= minD) continue;
                const d2 = dx * dx + dy * dy;
                if (d2 < minD * minD && d2 > 0) {
                    const d = Math.sqrt(d2);
                    const inv = (minD - d) / d;
                    a.x += dx * inv;
                    a.y += dy * inv;
                }
            }

            // Empurrão suave se esbarrar em zumbi
            for (let zi = 0; zi < sim.zombies.length; zi++) {
                const zb = sim.zombies[zi];
                if (!zb.active) continue;
                const dx = a.x - zb.x, dy = a.y - zb.y;
                const minD = a.r + zb.r;
                if (Math.abs(dx) >= minD || Math.abs(dy) >= minD) continue;
                const d2 = dx * dx + dy * dy;
                if (d2 < minD * minD && d2 > 0) {
                    const d = Math.sqrt(d2);
                    const inv = ((minD - d) * 0.6) / d;
                    a.x += dx * inv; a.y += dy * inv;
                }
            }

            if (a.x <= a.r || a.x >= MAP - a.r || a.y <= a.r || a.y >= MAP - a.r) {
                a.x = Math.max(a.r, Math.min(MAP - a.r, a.x));
                a.y = Math.max(a.r, Math.min(MAP - a.r, a.y));
                a.angle = Math.atan2(MAP / 2 - a.y, MAP / 2 - a.x);
                a.evadeTimer = 0;
            }
        }
        holeCountsCache = null;
        tocasByIdCache = null;
        resolverColisoesGrupo(sim.animals, (a) => a.alive && !a.isInHole, (a) => a.r, 0.5);
    }

    return { criarCoelho, crescer, reproduzir, tick };
}
