// 🐝 ABELHAS — coleta de pólen + modo DEFESA da colmeia
import { gridNearby } from "../grid.js";

const DEFESA_MS = 8500;
const MAX_ENXAME = 10;         // abelhas por colmeia durante a defesa (as extras são temporárias)
const VEL_ATAQUE = 3.4;
const RAIO_FOGO = 110;         // fogueira, raio, arbusto/árvore em chamas
const RAIO_FUMACA = 170;       // fogueira de carvão faz mais fumaça
const RAIO_TOCHA = 90;
const VENOM_MAX_STACKS = 3;    // acúmulo máximo do veneno das picadas
const VENOM_DURATION_MS = 3200;
const VENOM_TICK_MS = 1500;
const _bushBuf = [];

export function criarAbelhasSim({ sim, emit, isInRiver, acharFloresPerto }) {
    const venoms = new Map();

    function criarAbelha(hive, now = Date.now(), temp = false) {
        const wild = Boolean(hive.wild);
        const dentro = !temp && !wild && Math.random() < 0.20;
        const kind = temp
            ? (Math.random() < 0.50 ? "guard" : "worker")
            : (wild ? "worker" : (Math.random() < 0.25 ? "guard" : "worker"));
        const bee = {
            id: "bee_" + (sim.nextEntityId++),
            hiveMapIdx: wild ? -1 : hive.mapIdx,
            wild,
            hx: hive.x, hy: hive.y,
            x: hive.x + (Math.random() - 0.5) * 24,
            y: hive.y + (Math.random() - 0.5) * 24,
            angle: Math.random() * Math.PI * 2,
            state: dentro ? "inside" : "foraging", // inside | foraging | returning | defend | flee
            kind, // worker (1 dano) | guard (2 dano)
            insideUntil: dentro ? now + 3000 + Math.random() * 7000 : 0,
            waitUntil: 0,
            visitsLeft: 1 + Math.floor(Math.random() * 3),
            pollen: false,
            target: null,
            temp,
            targetPid: null,
            defendUntil: 0,
            fleeUntil: 0,
            fleeAng: 0,
            stingAt: 0,
            active: true
        };
        sim.bees.push(bee);
        return bee;
    }

    function popular() {
        for (const col of sim.colmeias) {
            const q = 3 + Math.floor(Math.random() * 2);
            for (let k = 0; k < q; k++) criarAbelha(col);
        }
        // Abelhas silvestres polinizando canteiros de flores e arbustos floridos pelo mapa
        const flores = sim.flores || [];
        const arbs = sim.arbustosFlow || [];
        const totalWild = 90;
        for (let i = 0; i < totalWild; i++) {
            let fx = null, fy = null;
            if (flores.length > 0 && (arbs.length === 0 || Math.random() < 0.72)) {
                const fl = flores[Math.floor(Math.random() * flores.length)];
                fx = fl.x; fy = fl.y;
            } else if (arbs.length > 0) {
                const ab = arbs[Math.floor(Math.random() * arbs.length)];
                fx = ab.x; fy = ab.y;
            }
            if (fx !== null) criarAbelha({ mapIdx: -1, x: fx, y: fy, wild: true });
        }
    }

    // Colmeias repõem abelhas devagar se os pássaros comerem algumas (chamado 1x por segundo)
    function repor(now) {
        // Compacta in-place para evitar alocação de array todo segundo
        let write = 0;
        for (let i = 0; i < sim.bees.length; i++) {
            if (sim.bees[i].active) sim.bees[write++] = sim.bees[i];
        }
        sim.bees.length = write;

        for (let ci = 0; ci < sim.colmeias.length; ci++) {
            const col = sim.colmeias[ci];
            if (sim.destroyedResources[col.mapIdx] || now < (col.nextBeeAt || 0)) continue;
            col.nextBeeAt = now + 22000;
            let perm = 0;
            for (let bi = 0; bi < sim.bees.length; bi++) {
                const b = sim.bees[bi];
                if (b.hiveMapIdx === col.mapIdx && !b.temp && ++perm >= 3) break;
            }
            if (perm < 3) criarAbelha(col, now);
        }
    }

    // A árvore da colmeia foi golpeada ou derrubada. pid é opcional: sem ele, culpa o jogador mais próximo.
    function agredir(mapIdx, pid = null, now = Date.now()) {
        const col = sim.colmeias.find(c => c.mapIdx === Number(mapIdx));
        if (!col) return false;
        let alvo = pid != null ? sim.players[pid] : null;
        if (!alvo || alvo.dead) {
            alvo = null;
            let md = 260;
            for (const id in sim.players) {
                const p = sim.players[id];
                if (p.dead) continue;
                const d = Math.hypot(p.x - col.x, p.y - col.y);
                if (d < md) { md = d; alvo = p; pid = id; }
            }
        }
        if (!alvo) return false;

        let enxame = sim.bees.filter(b => b.active && b.hiveMapIdx === col.mapIdx);
        if (enxame.length === 0) {
            if (now < (col.emptyUntil || 0)) return false; // enxame esgotado em defesa recente
            // Abelhas que estavam dentro da colmeia saem para defender (evita colmeia muda se pássaros comeram as externas)
            for (let k = 0; k < 2; k++) enxame.push(criarAbelha(col, now, false));
        }
        const jaDefendia = enxame.some(b => b.state === "defend");
        // Só convoca reforço quando o ataque começa, para golpes seguidos não repovoarem o enxame
        if (!jaDefendia) {
            while (enxame.length < MAX_ENXAME) enxame.push(criarAbelha(col, now, true));
            emit("bee-swarm", { mapIdx: col.mapIdx, x: col.x, y: col.y, targetId: pid });
        }
        for (let idx = 0; idx < enxame.length; idx++) {
            const bee = enxame[idx];
            if (bee.state === "flee") continue;
            if (bee.state === "inside") { bee.x = bee.hx; bee.y = bee.hy; }
            bee.state = "defend";
            bee.targetPid = pid;
            bee.defendUntil = now + DEFESA_MS;
            bee.attackAt = now + idx * 520 + Math.random() * 280; // ataque escalonado realista
            bee.orbitSign = (idx & 1) ? 1 : -1;
            bee.target = null;
        }
        return true;
    }

    // Árvore derrubada: quem está defendendo continua até o fim; o resto do enxame some junto.
    function aoDerrubarColmeia(mapIdx) {
        for (const bee of sim.bees) {
            if (bee.hiveMapIdx !== Number(mapIdx) || bee.state === "defend") continue;
            bee.active = false;
        }
    }

    // Devolve o fogo/fumaça que está incomodando a abelha (ou null)
    function fogoPerto(bee, alvo, fogueiras) {
        if (alvo && alvo.torchLit && alvo.hasTorch !== false && Math.hypot(bee.x - alvo.x, bee.y - alvo.y) < RAIO_TOCHA) return alvo;
        for (let i = 0; i < fogueiras.length; i++) {
            const f = fogueiras[i];
            const raio = f.r >= 230 ? RAIO_FUMACA : RAIO_FOGO; // fogueirasTick usa r=230 para carvão
            if (Math.abs(bee.x - f.x) < raio && Math.abs(bee.y - f.y) < raio && Math.hypot(bee.x - f.x, bee.y - f.y) < raio) return f;
        }
        for (const idx in sim.burningTrees) {
            const t = sim.resByIdx[idx];
            if (t && Math.hypot(bee.x - t.x, bee.y - t.y) < RAIO_FOGO) return t;
        }
        return null;
    }

    function voar(bee, x, y, vel, dt) {
        bee.angle = Math.atan2(y - bee.y, x - bee.x);
        bee.x += Math.cos(bee.angle) * vel * dt;
        bee.y += Math.sin(bee.angle) * vel * dt;
    }

    let _beeTickIdx = 0;

    function pertoDeJogador(x, y) {
        for (const pid in sim.players) {
            const p = sim.players[pid];
            if (!p || p.dead) continue;
            if (Math.abs(x - p.x) < 1900 && Math.abs(y - p.y) < 1900) return true;
        }
        return false;
    }

    function tick({ dt, now, fogueiras }) {
        const faseLonge = (_beeTickIdx = (_beeTickIdx + 1) & 3);
        for (let bi = 0; bi < sim.bees.length; bi++) {
            const bee = sim.bees[bi];
            if (!bee.active) continue;
            const destruida = !bee.wild && Boolean(sim.destroyedResources[bee.hiveMapIdx]);

            if (bee.state === "defend") {
                const p = sim.players[bee.targetPid];
                const fogo = fogoPerto(bee, p, fogueiras);
                if (fogo) {
                    bee.state = "flee";
                    bee.fleeUntil = now + 2500;
                    bee.fleeAng = Math.atan2(bee.y - fogo.y, bee.x - fogo.x) + (Math.random() - 0.5) * 0.6;
                    continue;
                }
                // Desiste se o alvo morreu, se abrigou, mergulhou, fugiu longe ou a raiva passou
                if (!p || p.dead || p.inCabin || now >= bee.defendUntil || isInRiver(p.x, p.y) ||
                    Math.hypot(p.x - bee.hx, p.y - bee.hy) > 900) {
                    bee.state = "returning";
                    continue;
                }
                const d = Math.hypot(p.x - bee.x, p.y - bee.y);
                if (now < (bee.attackAt || 0)) {
                    // Aguarda a vez orbitando visivelmente ao redor do jogador (~62px)
                    const angOrb = Math.atan2(bee.y - p.y, bee.x - p.x) + 0.055 * (bee.orbitSign || 1) * dt;
                    voar(bee, p.x + Math.cos(angOrb) * 62, p.y + Math.sin(angOrb) * 62, VEL_ATAQUE, dt);
                    continue;
                }
                if (d > 20) {
                    const multTipo = bee.kind === "guard" ? 1.42 : 1.32;
                    voar(bee, p.x, p.y, VEL_ATAQUE * multTipo, dt);
                }
                if (d < 26) {
                    const danoBase = bee.kind === "guard" ? 2 : 1;
                    emit("take-damage", { targetId: bee.targetPid, damage: danoBase, fromBee: true, stingX: Math.round(bee.x), stingY: Math.round(bee.y) });
                    // Veneno leve acumulativo da picada (lava na água ou some na cabana)
                    let v = venoms.get(bee.targetPid);
                    if (!v) {
                        v = { stacks: 0, until: 0, nextTick: 0 };
                        venoms.set(bee.targetPid, v);
                    }
                    v.stacks = Math.min(VENOM_MAX_STACKS, v.stacks + 1);
                    v.until = now + VENOM_DURATION_MS;
                    if (!v.nextTick || v.nextTick < now) v.nextTick = now + VENOM_TICK_MS;

                    // Operária perde o ferrão com mais frequência (75%); guardiã sobrevive mais (50%)
                    const chanceMorrer = bee.kind === "guard" ? 0.50 : 0.75;
                    if (Math.random() < chanceMorrer) {
                        bee.active = false;
                        if (!sim.bees.some(o => o.active && o.hiveMapIdx === bee.hiveMapIdx)) {
                            const colVazia = sim.colmeias.find(c => c.mapIdx === bee.hiveMapIdx);
                            if (colVazia) colVazia.emptyUntil = now + 45000;
                        }
                    } else {
                        bee.state = "flee";
                        bee.fleeUntil = now + 3500;
                        bee.fleeAng = Math.atan2(bee.y - p.y, bee.x - p.x) + (Math.random() - 0.5) * 0.8;
                    }
                }
                continue;
            }

            if (bee.state === "flee") {
                if (now >= bee.fleeUntil) bee.state = "returning";
                else {
                    bee.angle = bee.fleeAng;
                    bee.x += Math.cos(bee.angle) * VEL_ATAQUE * dt;
                    bee.y += Math.sin(bee.angle) * VEL_ATAQUE * dt;
                }
                continue;
            }

            if (destruida) { bee.active = false; continue; }

            let dtStep = dt;
            if (!pertoDeJogador(bee.x, bee.y)) {
                if ((bi & 3) !== faseLonge) continue;
                dtStep = Math.min(dt * 4, 6);
            }

            if (bee.state === "inside") {
                if (now >= bee.insideUntil && (sim.isDay || Math.random() < 0.002 * dtStep)) {
                    bee.state = "foraging";
                    bee.x = bee.hx; bee.y = bee.hy;
                    bee.pollen = false;
                    bee.visitsLeft = 1 + Math.floor(Math.random() * 3);
                    bee.target = null;
                }
            } else if (bee.state === "foraging") {
                if (bee.waitUntil > now) {
                    bee.angle += 0.06 * dtStep;
                    continue;
                }
                if (!bee.target) {
                    const cands = acharFloresPerto(bee.hx, bee.hy, 360);
                    const arbs = gridNearby(sim.bushGrid, bee.hx, bee.hy, _bushBuf);
                    for (let ai = 0; ai < arbs.length; ai++) {
                        const ab = arbs[ai];
                        if (!ab.dead && !ab.burning && ab.variante === "flowered" && Math.abs(ab.x - bee.hx) < 380 && Math.abs(ab.y - bee.hy) < 380) {
                            cands.push(ab);
                        }
                    }
                    bee.target = cands.length > 0
                        ? cands[Math.floor(Math.random() * cands.length)]
                        : { x: bee.hx + (Math.random() - 0.5) * 220, y: bee.hy + (Math.random() - 0.5) * 220 };
                }
                const dxT = bee.target.x - bee.x, dyT = bee.target.y - bee.y;
                if (dxT * dxT + dyT * dyT < 256) {
                    bee.waitUntil = now + 2000 + Math.random() * 2000;
                    bee.pollen = true;
                    bee.visitsLeft--;
                    bee.target = null;
                    if (bee.visitsLeft <= 0) bee.state = "returning";
                } else {
                    voar(bee, bee.target.x, bee.target.y, 2.35, dtStep);
                }
            } else if (bee.state === "returning") {
                const dxH = bee.hx - bee.x, dyH = bee.hy - bee.y;
                if (dxH * dxH + dyH * dyH < 324) {
                    if (bee.temp) { bee.active = false; continue; }
                    if (bee.wild) {
                        bee.state = "foraging";
                        bee.pollen = false;
                        bee.visitsLeft = 2 + Math.floor(Math.random() * 3);
                        bee.waitUntil = now + 800 + Math.random() * 1200;
                        continue;
                    }
                    bee.state = "inside";
                    bee.pollen = false;
                    bee.insideUntil = now + 4000 + Math.random() * 7000;
                } else {
                    voar(bee, bee.hx, bee.hy, 2.55, dtStep);
                }
            }
        }

        // Aplica pulsos balanceados do veneno das picadas (1 a 2 de dano conforme acúmulo)
        if (venoms.size > 0) {
            for (const [pid, v] of venoms) {
                const p = sim.players[pid];
                if (!p || p.dead || p.inCabin || now >= v.until || isInRiver(p.x, p.y)) {
                    venoms.delete(pid);
                    continue;
                }
                if (now >= v.nextTick) {
                    v.nextTick = now + VENOM_TICK_MS;
                    const danoVeneno = v.stacks >= 3 ? 2 : 1;
                    emit("take-damage", { targetId: pid, damage: danoVeneno, fromBee: true, fromBeeVenom: true });
                }
            }
        }
    }

    return { criarAbelha, popular, repor, agredir, aoDerrubarColmeia, tick };
}
