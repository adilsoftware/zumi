// 🐝 ABELHAS — coleta de pólen + modo DEFESA da colmeia
import { gridNearby } from "../grid.js";

const DEFESA_MS = 8000;
const MAX_ENXAME = 7;          // abelhas por colmeia durante a defesa (as extras são temporárias)
const VEL_ATAQUE = 3.4;
const RAIO_FOGO = 110;         // fogueira, raio, arbusto/árvore em chamas
const RAIO_FUMACA = 170;       // fogueira de carvão faz mais fumaça
const RAIO_TOCHA = 90;

export function criarAbelhasSim({ sim, emit, isInRiver, acharFloresPerto }) {
    function criarAbelha(hive, now = Date.now(), temp = false) {
        const dentro = !temp && Math.random() < 0.35;
        const bee = {
            id: "bee_" + (sim.nextEntityId++),
            hiveMapIdx: hive.mapIdx,
            hx: hive.x, hy: hive.y,
            x: hive.x + (Math.random() - 0.5) * 24,
            y: hive.y + (Math.random() - 0.5) * 24,
            angle: Math.random() * Math.PI * 2,
            state: dentro ? "inside" : "foraging", // inside | foraging | returning | defend | flee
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
            const q = 2 + Math.floor(Math.random() * 2);
            for (let k = 0; k < q; k++) criarAbelha(col);
        }
    }

    // Colmeias repõem abelhas devagar se os pássaros comerem algumas (chamado 1x por segundo)
    function repor(now) {
        sim.bees = sim.bees.filter(b => b.active);
        for (const col of sim.colmeias) {
            if (sim.destroyedResources[col.mapIdx] || now < (col.nextBeeAt || 0)) continue;
            col.nextBeeAt = now + 25000;
            if (sim.bees.filter(b => b.hiveMapIdx === col.mapIdx && !b.temp).length < 2) criarAbelha(col, now);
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
        if (enxame.length === 0) return false; // colmeia vazia não se defende
        const jaDefendia = enxame.some(b => b.state === "defend");
        // Só convoca reforço quando o ataque começa, para golpes seguidos não repovoarem o enxame
        if (!jaDefendia) {
            while (enxame.length < MAX_ENXAME) enxame.push(criarAbelha(col, now, true));
            emit("bee-swarm", { mapIdx: col.mapIdx, x: col.x, y: col.y, targetId: pid });
        }
        for (const bee of enxame) {
            if (bee.state === "flee") continue;
            if (bee.state === "inside") { bee.x = bee.hx; bee.y = bee.hy; }
            bee.state = "defend";
            bee.targetPid = pid;
            bee.defendUntil = now + DEFESA_MS;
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

    function tick({ dt, now, fogueiras }) {
        for (const bee of sim.bees) {
            if (!bee.active) continue;
            const destruida = Boolean(sim.destroyedResources[bee.hiveMapIdx]);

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
                if (d > 16) {
                    // zumbido em zigue-zague
                    const tremor = Math.sin(now / 90 + bee.x) * 14;
                    voar(bee, p.x + tremor, p.y - tremor, VEL_ATAQUE, dt);
                }
                if (d < 24 && now >= bee.stingAt) {
                    bee.stingAt = now + 1000;
                    emit("take-damage", { targetId: bee.targetPid, damage: 1, fromBee: true });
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

            if (bee.state === "inside") {
                if (now >= bee.insideUntil && (sim.isDay || Math.random() < 0.002 * dt)) {
                    bee.state = "foraging";
                    bee.x = bee.hx; bee.y = bee.hy;
                    bee.pollen = false;
                    bee.visitsLeft = 1 + Math.floor(Math.random() * 3);
                    bee.target = null;
                }
            } else if (bee.state === "foraging") {
                if (bee.waitUntil > now) {
                    bee.angle += 0.06 * dt;
                    continue;
                }
                if (!bee.target) {
                    const cands = acharFloresPerto(bee.hx, bee.hy, 260);
                    for (const ab of gridNearby(sim.bushGrid, bee.hx, bee.hy)) {
                        if (!ab.dead && !ab.burning && ab.variante === "flowered" && Math.abs(ab.x - bee.hx) < 320 && Math.abs(ab.y - bee.hy) < 320) {
                            cands.push(ab);
                        }
                    }
                    bee.target = cands.length > 0
                        ? cands[Math.floor(Math.random() * cands.length)]
                        : { x: bee.hx + (Math.random() - 0.5) * 140, y: bee.hy + (Math.random() - 0.5) * 140 };
                }
                if (Math.hypot(bee.target.x - bee.x, bee.target.y - bee.y) < 10) {
                    bee.waitUntil = now + 2000 + Math.random() * 2000;
                    bee.pollen = true;
                    bee.visitsLeft--;
                    bee.target = null;
                    if (bee.visitsLeft <= 0) bee.state = "returning";
                } else {
                    voar(bee, bee.target.x, bee.target.y, 2.35, dt);
                }
            } else if (bee.state === "returning") {
                if (Math.hypot(bee.hx - bee.x, bee.hy - bee.y) < 18) {
                    if (bee.temp) { bee.active = false; continue; }
                    bee.state = "inside";
                    bee.pollen = false;
                    bee.insideUntil = now + 4000 + Math.random() * 7000;
                } else {
                    voar(bee, bee.hx, bee.hy, 2.55, dt);
                }
            }
        }
    }

    return { criarAbelha, popular, repor, agredir, aoDerrubarColmeia, tick };
}
