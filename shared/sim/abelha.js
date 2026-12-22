// ABELHAS & VESPAS — coleta de polen, brigas territoriais, ataque a animais e reconstrucao de colmeia
import { gridNearby } from "../grid.js";

const DEFESA_MS = 8500;
const MAX_ENXAME = 10;
const VEL_ATAQUE = 3.15;
const RAIO_FOGO = 110;
const RAIO_FUMACA = 170;
const RAIO_TOCHA = 90;
const VENOM_MAX_STACKS = 3;
const VENOM_DURATION_MS = 3200;
const VENOM_TICK_MS = 1500;
const _bushBuf = [];
const _obsArvoreBuf = [];

export function criarAbelhasSim({ sim, emit, isInRiver, acharFloresPerto }) {
    const venoms = new Map();
    const _enxameBuf = [];
    const _floresBeeBuf = [];

    function criarAbelha(hive, now = Date.now(), temp = false) {
        const wild = Boolean(hive.wild);
        const wasp = hive.wasp !== undefined ? Boolean(hive.wasp) : false;
        const dentro = !temp && !wild && Math.random() < 0.20;
        const kind = wasp
            ? "wasp"
            : (temp
                ? (Math.random() < 0.50 ? "guard" : "worker")
                : (wild ? "worker" : (Math.random() < 0.25 ? "guard" : "worker")));
        const bee = {
            id: "bee_" + (sim.nextEntityId++),
            hiveMapIdx: wild ? -1 : hive.mapIdx,
            wild,
            wasp,
            hx: hive.x, hy: hive.y,
            x: hive.x + (Math.random() - 0.5) * 24,
            y: hive.y + (Math.random() - 0.5) * 24,
            angle: Math.random() * Math.PI * 2,
            state: dentro ? "inside" : "foraging", // inside | foraging | returning | defend | flee | fight | rebuild
            kind,
            insideUntil: dentro ? now + 3000 + Math.random() * 7000 : 0,
            waitUntil: 0,
            visitsLeft: 1 + Math.floor(Math.random() * 3),
            pollen: false,
            target: null,
            temp,
            rebuilding: false,
            rebuildTree: null,
            fightTarget: null,
            fightUntil: 0,
            nextBrawlCheckAt: now + 1800 + Math.random() * 2500,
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
            if (col.stage === undefined) col.stage = 2;
            if (col.wasp === undefined) col.wasp = Math.random() < 0.14;
            const q = col.wasp ? 2 : (3 + Math.floor(Math.random() * 2));
            for (let k = 0; k < q; k++) criarAbelha(col);
        }
        const flores = sim.flores || [];
        const arbs = sim.arbustosFlow || [];
        const totalWild = 84;
        for (let i = 0; i < totalWild; i++) {
            let fx = null, fy = null;
            if (flores.length > 0 && (arbs.length === 0 || Math.random() < 0.72)) {
                const fl = flores[Math.floor(Math.random() * flores.length)];
                fx = fl.x; fy = fl.y;
            } else if (arbs.length > 0) {
                const ab = arbs[Math.floor(Math.random() * arbs.length)];
                fx = ab.x; fy = ab.y;
            }
            if (fx !== null) criarAbelha({ mapIdx: -1, x: fx, y: fy, wild: true, wasp: Math.random() < 0.08 });
        }
    }

    function repor(now) {
        let write = 0;
        for (let i = 0; i < sim.bees.length; i++) {
            if (sim.bees[i].active) sim.bees[write++] = sim.bees[i];
        }
        sim.bees.length = write;

        for (let ci = 0; ci < sim.colmeias.length; ci++) {
            const col = sim.colmeias[ci];
            if (sim.destroyedResources[col.mapIdx]) continue;

            // Crescimento gradual de colmeias recem-reconstruidas (0 pequena -> 1 media -> 2 adulta)
            if (col.stage < 2 && col.growAt && now >= col.growAt) {
                col.stage++;
                col.growAt = col.stage < 2 ? now + 90000 : 0;
                emit("hive-grown", { mapIdx: col.mapIdx, stage: col.stage, wasp: Boolean(col.wasp) });
            }

            if (now < (col.nextBeeAt || 0)) continue;
            col.nextBeeAt = now + 22000;
            const maxCap = col.stage === 0 ? 1 : (col.stage === 1 ? 2 : 3);
            let perm = 0;
            for (let bi = 0; bi < sim.bees.length; bi++) {
                const b = sim.bees[bi];
                if (b.hiveMapIdx === col.mapIdx && !b.temp && ++perm >= maxCap) break;
            }
            if (perm < maxCap) criarAbelha(col, now);
        }
    }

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

        _enxameBuf.length = 0;
        let jaDefendia = false;
        for (let i = 0; i < sim.bees.length; i++) {
            const b = sim.bees[i];
            if (b.active && b.hiveMapIdx === col.mapIdx) {
                _enxameBuf.push(b);
                if (b.state === "defend") jaDefendia = true;
            }
        }
        if (_enxameBuf.length === 0) {
            if (now < (col.emptyUntil || 0)) return false;
            for (let k = 0; k < 2; k++) _enxameBuf.push(criarAbelha(col, now, false));
        }
        const maxSwarm = col.wasp
            ? (col.stage === 0 ? 3 : (col.stage === 1 ? 4 : 5))
            : (col.stage === 0 ? 4 : (col.stage === 1 ? 6 : 8));
        if (!jaDefendia) {
            while (_enxameBuf.length < maxSwarm) _enxameBuf.push(criarAbelha(col, now, true));
            emit("bee-swarm", { mapIdx: col.mapIdx, x: col.x, y: col.y, targetId: pid, wasp: Boolean(col.wasp) });
        }
        for (let idx = 0; idx < _enxameBuf.length; idx++) {
            const bee = _enxameBuf[idx];
            if (bee.state === "flee" || bee.state === "rebuild") continue;
            if (bee.state === "inside") { bee.x = bee.hx; bee.y = bee.hy; }
            bee.state = "defend";
            bee.targetPid = pid;
            bee.defendUntil = now + DEFESA_MS;
            bee.attackAt = now + (idx % 3) * 140 + Math.random() * 140;
            bee.orbitSign = (idx & 1) ? 1 : -1;
            bee.target = null;
        }
        return true;
    }

    // Quando a arvore da colmeia cai: 1 sobrevivente foge para tentar reconstruir nova colmeia pequena
    function aoDerrubarColmeia(mapIdx) {
        const idx = Number(mapIdx);
        let sobreviventeEscolhida = false;
        for (const bee of sim.bees) {
            if (bee.hiveMapIdx !== idx) continue;
            if (bee.state === "defend") {
                if (!sobreviventeEscolhida && !bee.temp) {
                    bee.rebuilding = true;
                    sobreviventeEscolhida = true;
                }
                continue;
            }
            if (!sobreviventeEscolhida && !bee.temp && bee.state !== "inside") {
                bee.rebuilding = true;
                bee.state = "flee";
                bee.fleeUntil = Date.now() + 2600;
                bee.fleeAng = Math.random() * Math.PI * 2;
                sobreviventeEscolhida = true;
            } else {
                bee.active = false;
            }
        }
    }

    function acharArvoreParaColmeia(x, y) {
        const cel = gridNearby(sim.obsGrid, x, y, _obsArvoreBuf);
        let melhor = null, md = 760;
        for (let i = 0; i < cel.length; i++) {
            const o = cel[i];
            if (o._moved || o.type !== "tree" || sim.destroyedResources[o.mapIdx]) continue;
            let jaTem = false;
            for (let ci = 0; ci < sim.colmeias.length; ci++) {
                if (sim.colmeias[ci].mapIdx === o.mapIdx) { jaTem = true; break; }
            }
            if (jaTem) continue;
            const d = Math.hypot(o.x - x, o.y - y);
            if (d < md) { md = d; melhor = o; }
        }
        return melhor;
    }

    function fogoPerto(bee, alvo, fogueiras) {
        if (alvo && alvo.torchLit && alvo.hasTorch !== false && Math.hypot(bee.x - alvo.x, bee.y - alvo.y) < RAIO_TOCHA) return alvo;
        for (let i = 0; i < fogueiras.length; i++) {
            const f = fogueiras[i];
            const raio = f.r >= 230 ? RAIO_FUMACA : RAIO_FOGO;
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

    function separarInsetos(beesList, dt) {
        const raioMin = 14;
        const raioMin2 = raioMin * raioMin;
        const len = beesList.length;
        for (let i = 0; i < len; i++) {
            const b1 = beesList[i];
            if (!b1.active || b1.state === "inside" || (!b1._perto && b1.state !== "defend" && b1.state !== "fight")) continue;
            for (let j = i + 1; j < len; j++) {
                const b2 = beesList[j];
                if (!b2.active || b2.state === "inside" || (!b2._perto && b2.state !== "defend" && b2.state !== "fight")) continue;
                const dx = b2.x - b1.x;
                const dy = b2.y - b1.y;
                if (Math.abs(dx) >= raioMin || Math.abs(dy) >= raioMin) continue;
                const d2 = dx * dx + dy * dy;
                if (d2 < raioMin2 && d2 > 0.001) {
                    const d = Math.sqrt(d2);
                    const forca = ((raioMin - d) / d) * 0.45 * dt;
                    const fx = dx * forca;
                    const fy = dy * forca;
                    b1.x -= fx;
                    b1.y -= fy;
                    b2.x += fx;
                    b2.y += fy;
                }
            }
        }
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

    function tentarPicarAnimal(bee, now) {
        if (!bee.wasp || now < (bee.stingAt || 0) || now < (bee.nextAnimalCheckAt || 0)) return false;
        bee.nextAnimalCheckAt = now + 380;
        for (let i = 0; i < sim.animals.length; i++) {
            const a = sim.animals[i];
            if (!a.alive || a.isInHole) continue;
            const dx = a.x - bee.x, dy = a.y - bee.y;
            if (Math.abs(dx) < 34 && Math.abs(dy) < 34 && dx * dx + dy * dy < 1156) {
                bee.stingAt = now + 1800;
                a.hp -= 5;
                a.run = true;
                a.alertUntil = now + 2600;
                a.alertAngle = Math.atan2(dy, dx);
                if (a.hp <= 0) {
                    a.hp = 0; a.alive = false;
                    emit("entity-killed", { kind: "animal", id: a.id, killerId: null, x: a.x, y: a.y });
                }
                return true;
            }
        }
        for (let i = 0; i < sim.jaguars.length; i++) {
            const j = sim.jaguars[i];
            if (!j.alive || j.fleeing) continue;
            const dx = j.x - bee.x, dy = j.y - bee.y;
            if (Math.abs(dx) < 42 && Math.abs(dy) < 42 && dx * dx + dy * dy < 1764) {
                bee.stingAt = now + 2400;
                j.hp = Math.max(1, j.hp - 4);
                return true;
            }
        }
        return false;
    }

    function tick({ dt, now, fogueiras }) {
        const faseLonge = (_beeTickIdx = (_beeTickIdx + 1) & 3);
        for (let bi = 0; bi < sim.bees.length; bi++) {
            const bee = sim.bees[bi];
            if (!bee.active) continue;
            const destruida = !bee.wild && Boolean(sim.destroyedResources[bee.hiveMapIdx]);

            if (bee.state === "rebuild") {
                const arv = bee.rebuildTree;
                if (!arv || sim.destroyedResources[arv.mapIdx]) {
                    bee.active = false;
                    continue;
                }
                const dA = Math.hypot(arv.x - bee.x, arv.y - bee.y);
                if (dA < 22) {
                    const novaCol = {
                        mapIdx: arv.mapIdx,
                        x: arv.x, y: arv.y, r: arv.origR || arv.r || 45,
                        stage: 0, growAt: now + 75000, wasp: bee.wasp, rebuilt: true
                    };
                    sim.colmeias.push(novaCol);
                    bee.hiveMapIdx = novaCol.mapIdx;
                    bee.hx = novaCol.x; bee.hy = novaCol.y;
                    bee.rebuilding = false;
                    bee.rebuildTree = null;
                    bee.state = "inside";
                    bee.insideUntil = now + 6000;
                    emit("hive-created", { mapIdx: novaCol.mapIdx, x: novaCol.x, y: novaCol.y, stage: 0, wasp: bee.wasp });
                } else {
                    voar(bee, arv.x, arv.y, 2.5, dt);
                }
                continue;
            }

            if (bee.state === "fight") {
                const rival = bee.fightTarget;
                if (!rival || !rival.active || now >= bee.fightUntil) {
                    bee.fightTarget = null;
                    bee.state = destruida ? (bee.rebuilding ? "flee" : "returning") : "returning";
                    continue;
                }
                const dF = Math.hypot(rival.x - bee.x, rival.y - bee.y);
                voar(bee, rival.x, rival.y, VEL_ATAQUE * (bee.wasp ? 1.15 : 1.0), dt);
                if (dF < 16 && now >= (bee.stingAt || 0)) {
                    bee.stingAt = now + 650;
                    if (bee.wasp) {
                        rival.active = false;
                        bee.pollen = bee.pollen || rival.pollen;
                        bee.fightTarget = null;
                        bee.state = "returning";
                    } else if (Math.random() < 0.45) {
                        rival.state = "flee";
                        rival.fleeUntil = now + 2200;
                        rival.fleeAng = Math.atan2(rival.y - bee.y, rival.x - bee.x);
                        bee.fightTarget = null;
                        bee.state = "returning";
                    } else {
                        bee.state = "flee";
                        bee.fleeUntil = now + 2000;
                        bee.fleeAng = Math.atan2(bee.y - rival.y, bee.x - rival.x);
                    }
                }
                continue;
            }

            if (bee.state === "defend") {
                const p = sim.players[bee.targetPid];
                const fogo = fogoPerto(bee, p, fogueiras);
                if (fogo) {
                    bee.state = "flee";
                    bee.fleeUntil = now + 2500;
                    bee.fleeAng = Math.atan2(bee.y - fogo.y, bee.x - fogo.x) + (Math.random() - 0.5) * 0.6;
                    continue;
                }
                if (!p || p.dead || p.inCabin || now >= bee.defendUntil || isInRiver(p.x, p.y) ||
                    Math.hypot(p.x - bee.hx, p.y - bee.hy) > 900) {
                    if (destruida && bee.rebuilding) {
                        const arv = acharArvoreParaColmeia(bee.x, bee.y);
                        if (arv) { bee.rebuildTree = arv; bee.state = "rebuild"; continue; }
                    }
                    bee.state = "returning";
                    continue;
                }
                const d = Math.hypot(p.x - bee.x, p.y - bee.y);
                if (now < (bee.attackAt || 0) && d < 120) {
                    const angOrb = Math.atan2(bee.y - p.y, bee.x - p.x) + 0.065 * (bee.orbitSign || 1) * dt;
                    voar(bee, p.x + Math.cos(angOrb) * 46, p.y + Math.sin(angOrb) * 46, VEL_ATAQUE * 1.15, dt);
                    continue;
                }
                if (d > 6) {
                    const multTipo = bee.wasp ? 1.38 : (bee.kind === "guard" ? 1.42 : 1.35);
                    voar(bee, p.x, p.y, VEL_ATAQUE * multTipo, dt);
                }
                if (d <= 12 && now >= (bee.stingAt || 0) && now >= (bee.attackAt || 0)) {
                    const danoBase = bee.wasp ? 2 : (bee.kind === "guard" ? 2 : 1);
                    emit("take-damage", { targetId: bee.targetPid, damage: danoBase, fromBee: true, fromWasp: Boolean(bee.wasp), stingX: Math.round(bee.x), stingY: Math.round(bee.y) });
                    if (!bee.wasp) {
                        let v = venoms.get(bee.targetPid);
                        if (!v) {
                            v = { stacks: 0, until: 0, nextTick: 0, wasp: false };
                            venoms.set(bee.targetPid, v);
                        }
                        v.stacks = Math.min(VENOM_MAX_STACKS, v.stacks + 1);
                        v.until = now + VENOM_DURATION_MS;
                        if (!v.nextTick || v.nextTick < now) v.nextTick = now + VENOM_TICK_MS;
                    }

                    if (bee.wasp) {
                        bee.stingAt = now + 1250;
                        bee.attackAt = now + 260;
                    } else {
                        const chanceMorrer = bee.kind === "guard" ? 0.55 : 0.78;
                        if (Math.random() < chanceMorrer) {
                            bee.dieAfterFlee = true;
                            bee.state = "flee";
                            bee.fleeUntil = now + 260;
                            bee.fleeAng = Math.atan2(bee.y - p.y, bee.x - p.x) + (Math.random() - 0.5) * 0.8;
                        } else {
                            bee.state = "flee";
                            bee.fleeUntil = now + 3500;
                            bee.fleeAng = Math.atan2(bee.y - p.y, bee.x - p.x) + (Math.random() - 0.5) * 0.8;
                        }
                    }
                }
                continue;
            }

            if (bee.state === "flee") {
                if (now >= bee.fleeUntil) {
                    if (bee.dieAfterFlee) {
                        bee.active = false;
                        let sobrou = false;
                        for (let si = 0; si < sim.bees.length; si++) {
                            const o = sim.bees[si];
                            if (o.active && o.hiveMapIdx === bee.hiveMapIdx) { sobrou = true; break; }
                        }
                        if (!sobrou) {
                            for (let ci = 0; ci < sim.colmeias.length; ci++) {
                                if (sim.colmeias[ci].mapIdx === bee.hiveMapIdx) {
                                    sim.colmeias[ci].emptyUntil = now + 45000;
                                    break;
                                }
                            }
                        }
                        continue;
                    }
                    if (destruida && bee.rebuilding) {
                        const arv = acharArvoreParaColmeia(bee.x, bee.y);
                        if (arv) { bee.rebuildTree = arv; bee.state = "rebuild"; continue; }
                    }
                    bee.state = "returning";
                } else {
                    bee.angle = bee.fleeAng;
                    bee.x += Math.cos(bee.angle) * VEL_ATAQUE * dt;
                    bee.y += Math.sin(bee.angle) * VEL_ATAQUE * dt;
                }
                continue;
            }

            if (destruida) {
                if (bee.rebuilding) {
                    const arv = acharArvoreParaColmeia(bee.x, bee.y);
                    if (arv) { bee.rebuildTree = arv; bee.state = "rebuild"; continue; }
                }
                bee.active = false;
                continue;
            }

            const perto = pertoDeJogador(bee.x, bee.y);
            bee._perto = perto;
            let dtStep = dt;
            if (!perto) {
                if ((bi & 3) !== faseLonge) continue;
                dtStep = Math.min(dt * 4, 6);
            } else if (bee.state === "foraging") {
                // Vespas podem picar animais perto e brigar com abelhas de outras colmeias
                tentarPicarAnimal(bee, now);
                if (now >= (bee.nextBrawlCheckAt || 0)) {
                    bee.nextBrawlCheckAt = now + 3200 + Math.random() * 2400;
                    for (let oi = 0; oi < sim.bees.length; oi++) {
                        const o = sim.bees[oi];
                        if (o === bee || !o.active || !o._perto || o.state !== "foraging") continue;
                        if (o.hiveMapIdx === bee.hiveMapIdx) continue;
                        if (!bee.wasp && !o.wasp && Math.random() > 0.25) continue; // vespas brigam muito mais
                        const dxB = o.x - bee.x, dyB = o.y - bee.y;
                        if (Math.abs(dxB) < 42 && Math.abs(dyB) < 42 && dxB * dxB + dyB * dyB < 1764) {
                            bee.state = "fight";
                            bee.fightTarget = o;
                            bee.fightUntil = now + 3500;
                            if (!o.wasp && Math.random() < 0.7) {
                                o.state = "fight";
                                o.fightTarget = bee;
                                o.fightUntil = now + 3500;
                            }
                            break;
                        }
                    }
                    if (bee.state === "fight") continue;
                }
            }

            if (bee.state === "inside") {
                if (sim.isDay && now >= bee.insideUntil) {
                    bee.state = "foraging";
                    bee.x = bee.hx; bee.y = bee.hy;
                    bee.pollen = false;
                    bee.visitsLeft = 1 + Math.floor(Math.random() * 3);
                    bee.target = null;
                }
            } else if (bee.state === "foraging") {
                if (!sim.isDay && !bee.wild) {
                    bee.state = "returning";
                    bee.target = null;
                    continue;
                }
                if (bee.waitUntil > now) {
                    bee.angle += 0.06 * dtStep;
                    continue;
                }
                if (!bee.target) {
                    const cands = acharFloresPerto(bee.hx, bee.hy, 360, _floresBeeBuf);
                    const arbs = gridNearby(sim.bushGrid, bee.hx, bee.hy, _bushBuf);
                    for (let ai = 0; ai < arbs.length; ai++) {
                        const ab = arbs[ai];
                        if (!ab.dead && !ab.burning && ab.variante === "flowered" && Math.abs(ab.x - bee.hx) < 380 && Math.abs(ab.y - bee.hy) < 380) {
                            cands.push(ab);
                        }
                    }
                    if (cands.length > 0) {
                        bee.target = cands[Math.floor(Math.random() * cands.length)];
                    } else {
                        if (!bee._randTarget) bee._randTarget = { x: 0, y: 0 };
                        bee._randTarget.x = bee.hx + (Math.random() - 0.5) * 220;
                        bee._randTarget.y = bee.hy + (Math.random() - 0.5) * 220;
                        bee.target = bee._randTarget;
                    }
                }
                const dxT = bee.target.x - bee.x, dyT = bee.target.y - bee.y;
                if (dxT * dxT + dyT * dyT < 256) {
                    bee.waitUntil = now + 2000 + Math.random() * 2000;
                    bee.pollen = true;
                    bee.visitsLeft--;
                    bee.target = null;
                    if (bee.visitsLeft <= 0) bee.state = "returning";
                } else {
                    voar(bee, bee.target.x, bee.target.y, bee.wasp ? 2.65 : 2.35, dtStep);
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
                    voar(bee, bee.hx, bee.hy, bee.wasp ? 2.85 : 2.55, dtStep);
                }
            }
        }

        separarInsetos(sim.bees, dt);

        if (venoms.size > 0) {            for (const [pid, v] of venoms) {
                const p = sim.players[pid];
                if (!p || p.dead || p.inCabin || now >= v.until || isInRiver(p.x, p.y)) {
                    venoms.delete(pid);
                    continue;
                }
                if (now >= v.nextTick) {
                    v.nextTick = now + VENOM_TICK_MS;
                    const danoVeneno = v.stacks >= 3 ? 2 : 1;
                    emit("take-damage", { targetId: pid, damage: danoVeneno, fromBee: true, fromBeeVenom: true, fromWasp: Boolean(v.wasp) });
                }
            }
        }
    }

    return { criarAbelha, popular, repor, agredir, aoDerrubarColmeia, tick };
}