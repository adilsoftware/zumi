// 🧠 SIMULAÇÃO UNIFICADA DO MUNDO (Servidor Multiplayer + Cliente Singleplayer)
import {
    MAP, SAFE_SPAWN_DIST, ZOMBIE_SPREAD_DIST,
    DAY_DURATION, NIGHT_DURATION, BLOOD_MOON_DURATION, BLOOD_MOON_CHANCE
} from "../constants.js";
import { criarPRNG } from "../seed.js";
import { luaMod, sortearLua } from "../moons.js";
import { gridInsert, gridNearby } from "../grid.js";
import { gerarMundo, isInRiver, inMountain } from "../world.js";

function gerarObstaculos(seed) {
    const mundo = gerarMundo(criarPRNG(seed));
    const obsGrid = new Map();
    for (const r of mundo.recursos) {
        if (r.type === "stick") continue;
        gridInsert(obsGrid, { type: r.type, x: r.x, y: r.y, r: r.colR ?? r.r, mapIdx: r.mapIdx });
    }
    return obsGrid;
}

function acharSpawnLivre() {
    for (let i = 0; i < 80; i++) {
        const x = Math.random() * MAP;
        const y = Math.random() * MAP;
        if (!isInRiver(x, y) && !inMountain(x, y, 40)) return { x, y };
    }
    return { x: 13000, y: 10000 };
}

function verificarPanicoOnca(j) {
    if (j.panicChecked || !j.alive || j.hp <= 0) return;
    if (j.hp < j.maxHp * 0.10) {
        j.panicChecked = true;
        j.fleeing = Math.random() < 0.55;
    }
}

export function createWorldSim({ seed, onEmit }) {
    const emit = onEmit || (() => {});
    const sim = {
        seed,
        obsGrid: gerarObstaculos(seed),
        players: {},
        structures: {},
        destroyedResources: {},
        pickedBushes: {},
        worldTime: 0,
        isDay: true,
        dayCount: 1,
        isBloodMoon: false,
        bloodMoonTimer: 0,
        currentMoonId: null,
        weather: "clear",
        weatherTimer: 120 + Math.random() * 60,
        nextLightningAt: 0,
        zombieSpawnTimer: 0,
        zombies: [],
        jaguars: [],
        animals: [],
        nextEntityId: 1,
        fireZones: [],
        toxicClouds: []
    };

    function criarCoelho() {
        const pos = acharSpawnLivre();
        sim.animals.push({
            id: "r_" + (sim.nextEntityId++),
            x: pos.x, y: pos.y, r: 15,
            hp: 160, maxHp: 160, alive: true,
            stamina: 100, isExhausted: false,
            color: "#8d6e63",
            angle: Math.random() * Math.PI * 2,
            timer: 2 + Math.random() * 4,
            evadeAngle: 0,
            evadeTimer: 0
        });
    }

    function criarOnca() {
        const pos = acharSpawnLivre();
        sim.jaguars.push({
            id: "j_" + (sim.nextEntityId++),
            x: pos.x, y: pos.y, r: 25,
            hp: 750, maxHp: 750, alive: true,
            angle: Math.random() * Math.PI * 2,
            speed: 4.05,
            estado: "vadiando",
            timer: 3 + Math.random() * 5,
            lastDash: Date.now(),
            dashEndTime: 0,
            isDashing: false,
            biteCooldown: 0,
            zBiteCooldown: 0,
            fleeing: false,
            panicChecked: false
        });
    }

    function acharPosSpawnZumbi(vivos) {
        const ancora = vivos[Math.floor(Math.random() * vivos.length)];
        const etapas = [SAFE_SPAWN_DIST, 1450, 1100, 800];
        for (const minDist of etapas) {
            for (let t = 0; t < 25; t++) {
                let x, y;
                if (t < 15) {
                    const ang = Math.random() * Math.PI * 2;
                    const dist = minDist + Math.random() * 650;
                    x = Math.max(80, Math.min(MAP - 80, ancora.x + Math.cos(ang) * dist));
                    y = Math.max(80, Math.min(MAP - 80, ancora.y + Math.sin(ang) * dist));
                } else {
                    x = 80 + Math.random() * (MAP - 160);
                    y = 80 + Math.random() * (MAP - 160);
                }
                if (isInRiver(x, y) || inMountain(x, y, 30)) continue;
                const pertoDeAlguem = vivos.some(p => Math.hypot(x - p.x, y - p.y) < minDist);
                const pertoDeZumbi = sim.zombies.some(z => Math.hypot(x - z.x, y - z.y) < ZOMBIE_SPREAD_DIST);
                if (!pertoDeAlguem && !pertoDeZumbi) return { x, y };
            }
        }
        return null;
    }

    function criarZumbi(type = "normal", forcedPos = null) {
        if (sim.zombies.length >= 45) return;
        const vivos = Object.values(sim.players).filter(p => !p.dead);
        if (vivos.length === 0) return;

        const pos = forcedPos || acharPosSpawnZumbi(vivos);
        if (!pos) return;
        const x = pos.x, y = pos.y;

        const variant = Math.random() < 0.25 ? 0 : Math.floor(Math.random() * 7) + 1;
        if (type === "normal" && Math.random() < 0.25) type = "spitter";
        if (type === "normal") {
            const sorte = Math.random();
            if (sim.dayCount >= 2 && sorte < 0.12) type = "bomber";
            else if (sim.dayCount >= 3 && sorte < 0.22) type = "brute";
            else if (sim.dayCount >= 2 && sorte < 0.34) type = "runner";
        }

        const hpMult = luaMod(sim.currentMoonId, "hp");
        const velMult = luaMod(sim.currentMoonId, "vel");

        let mutation = null;
        if (type === "normal" && Math.random() < 0.12) mutation = "red_eyes";
        else if (type === "spitter" && Math.random() < 0.18) mutation = "radioactive";
        else if (type === "runner" && Math.random() < 0.10) mutation = "blue_dash";
        else if (type === "bomber" && Math.random() < 0.15) mutation = "toxic";

        const z = {
            id: "z_" + (sim.nextEntityId++),
            x, y, r: 22,
            hp: sim.isBloodMoon ? 300 : 150,
            maxHp: sim.isBloodMoon ? 300 : 150,
            speed: sim.isBloodMoon ? 3.3 : 2.3,
            active: true,
            type,
            clothesVariant: variant,
            angle: 0,
            attackProgress: 0,
            atkCooldown: 0,
            isSaboteur: Math.random() < 0.20,
            rainBehavior: Math.random() < 0.5 ? "flee" : "attack",
            spitTimer: 120 + Math.random() * 60,
            fuse: -1,
            wanderAng: Math.random() * Math.PI * 2,
            wanderTimer: 0,
            huntsAnimals: Math.random() < 0.05,
            mutation,
            dashState: "idle",
            dashTimer: 0,
            dashCooldown: 0,
            dashAngle: 0,
            isMad: Math.random() < 0.01,
            alertJaguarId: null,
            alertUntil: 0,
            bushKey: null,
            bushIgnora: false,
            burning: false
        };

        if (type === "blood") {
            z.r = 66; z.hp = 450; z.maxHp = 450; z.speed = 0.96;
        } else if (type === "spitter") {
            z.r = 20; z.hp = 120; z.maxHp = 120; z.speed = 1.6;
        } else if (type === "bomber") {
            z.r = 21; z.hp = 90; z.maxHp = 90; z.speed = 2.9; z.clothesVariant = 0;
        } else if (type === "brute") {
            z.r = 36; z.hp = 420; z.maxHp = 420; z.speed = 1.1; z.clothesVariant = 0;
        } else if (type === "runner") {
            z.r = 17; z.hp = 55; z.maxHp = 55; z.speed = 3.7;
        }

        z.hp = Math.round(z.hp * hpMult);
        z.maxHp = Math.round(z.maxHp * hpMult);
        z.speed = z.speed * velMult;
        if (mutation === "red_eyes") z.speed *= 1.05;
        sim.zombies.push(z);
    }

    function criarBando(qtd) {
        const vivos = Object.values(sim.players).filter(p => !p.dead);
        if (vivos.length === 0 || sim.zombies.length >= 45) return;
        const centro = acharPosSpawnZumbi(vivos);
        if (!centro) return;
        for (let k = 0; k < qtd; k++) {
            const ang = Math.random() * Math.PI * 2;
            const d = k === 0 ? 0 : 50 + Math.random() * 90;
            const x = Math.max(80, Math.min(MAP - 80, centro.x + Math.cos(ang) * d));
            const y = Math.max(80, Math.min(MAP - 80, centro.y + Math.sin(ang) * d));
            if (isInRiver(x, y) || inMountain(x, y, 30)) continue;
            criarZumbi("normal", { x, y });
        }
    }

    function spawnarZumbisEmBandos(total) {
        let restantes = total;
        while (restantes > 0) {
            const emBando = Math.random() < 0.70;
            const qtd = emBando ? 5 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
            criarBando(qtd);
            restantes -= qtd;
        }
    }

    function explodirZumbi(z, now) {
        if (z.exploded) return;
        z.exploded = true;
        const R = 140;
        const isToxic = z.mutation === "toxic";
        emit("zombie-exploded", { id: z.id, x: z.x, y: z.y, r: R, toxic: isToxic });

        if (isToxic) {
            sim.toxicClouds.push({ x: z.x, y: z.y, r: R, expiresAt: now + 5000, nextTickAt: now + 1000 });
        }

        Object.entries(sim.players).forEach(([pid, p]) => {
            if (p.dead) return;
            const dp = Math.hypot(p.x - z.x, p.y - z.y);
            if (dp < R + 20) {
                const f = 1 - Math.min(1, dp / (R + 20));
                const dmg = 10 + 30 * f;
                emit("take-damage", { targetId: pid, damage: dmg, fromZombie: true });
            }
        });

        sim.zombies.forEach(o => {
            if (o === z || !o.active) return;
            const dz = Math.hypot(o.x - z.x, o.y - z.y);
            if (dz < R) {
                o.hp -= 70 * (1 - dz / R);
                if (o.hp <= 0) o.active = false;
            }
        });

        Object.values(sim.structures).forEach(res => {
            if (!["wall_wood", "gate_wood", "campfire", "cabin", "bed", "chest"].includes(res.type)) return;
            const dr = Math.hypot(res.x - z.x, res.y - z.y);
            if (dr < R) {
                res.hp -= 20 + 80 * (1 - dr / R);
                if (res.hp <= 0) {
                    delete sim.structures[res.id];
                    emit("structure-destroyed", { id: res.id });
                } else {
                    emit("structure-damaged", { id: res.id, hp: res.hp });
                }
            }
        });
    }

    function empurrarDeObstaculos(ent, radiusEnt) {
        let colidiuAng = null;
        const perto = gridNearby(sim.obsGrid, ent.x, ent.y);
        for (let i = 0; i < perto.length; i++) {
            const obs = perto[i];
            if (sim.destroyedResources[obs.mapIdx]) continue;
            const dx = ent.x - obs.x;
            const dy = ent.y - (obs.type === "palm" ? obs.y + 10 : obs.y);
            const minD = radiusEnt + obs.r;
            if (Math.abs(dx) < minD && Math.abs(dy) < minD) {
                const d = Math.hypot(dx, dy);
                if (d < minD && d > 0) {
                    const ang = Math.atan2(dy, dx);
                    ent.x += Math.cos(ang) * (minD - d);
                    ent.y += Math.sin(ang) * (minD - d);
                    colidiuAng = ang;
                }
            }
        }
        return colidiuAng;
    }

    function spitterTemVisaoLivre(ox, oy, ax, ay) {
        const estruturas = Object.values(sim.structures);
        for (let i = 1; i <= 6; i++) {
            const px = ox + (ax - ox) * (i / 6);
            const py = oy + (ay - oy) * (i / 6);
            const perto = gridNearby(sim.obsGrid, px, py);
            for (const obs of perto) {
                if (sim.destroyedResources[obs.mapIdx]) continue;
                if (Math.hypot(px - obs.x, py - obs.y) < obs.r) return false;
            }
            for (const st of estruturas) {
                if (["wall_wood", "gate_wood", "campfire", "chest"].includes(st.type) &&
                    Math.hypot(px - st.x, py - st.y) < (st.r || 24)) return false;
            }
        }
        return true;
    }

    function danoNaOnca(j, dano) {
        j.hp -= dano;
        if (j.hp <= 0) {
            j.hp = 0;
            j.alive = false;
            emit("entity-killed", { kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y });
            return;
        }
        verificarPanicoOnca(j);
    }

    function alertarZumbisContraOnca(origem, jaguar, now) {
        sim.zombies.forEach(o => {
            if (!o.active || o.type === "spitter") return;
            if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 400) {
                o.alertJaguarId = jaguar.id;
                o.alertUntil = now + 15000;
            }
        });
    }

    function alertarZumbisDoMato(origem) {
        sim.zombies.forEach(o => {
            if (!o.active) return;
            if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 450) o.bushIgnora = false;
        });
    }

    for (let i = 0; i < 30; i++) criarCoelho();
    for (let i = 0; i < 10; i++) criarOnca();

    sim.resetCycle = () => {
        sim.worldTime = 0;
        sim.isDay = true;
        sim.dayCount = 1;
        sim.isBloodMoon = false;
        sim.bloodMoonTimer = 0;
        sim.currentMoonId = null;
        sim.zombieSpawnTimer = 0;
        sim.zombies = [];
    };

    sim.tickSecond = (now = Date.now()) => {
        for (const [idx, info] of Object.entries(sim.destroyedResources)) {
            if (now >= info.respawnAt) {
                delete sim.destroyedResources[idx];
                emit("resource-respawned", { mapIdx: Number(idx) });
            }
        }

        const harvestBonus = (!sim.isDay && sim.currentMoonId === "harvest") ? 1000 : 0;
        for (const [idx, info] of Object.entries(sim.pickedBushes)) {
            if (harvestBonus && info.respawnAt) info.respawnAt -= harvestBonus;
            if (now >= info.respawnAt) {
                delete sim.pickedBushes[idx];
                emit("bush-respawned", { bushIdx: Number(idx) });
            }
        }

        const listaPlayers = Object.values(sim.players);
        if (listaPlayers.length === 0) return;
        if (!listaPlayers.some(p => !p.dead)) return;

        sim.worldTime++;
        if (sim.isDay && sim.worldTime >= DAY_DURATION) {
            sim.isDay = false;
            sim.worldTime = 0;
            sim.zombieSpawnTimer = 0;

            if (sim.dayCount >= 5 && Math.random() < BLOOD_MOON_CHANCE) {
                sim.isBloodMoon = true;
                sim.bloodMoonTimer = 0;
                sim.currentMoonId = null;
                for (let i = 0; i < 3; i++) criarZumbi("blood");
            } else {
                sim.isBloodMoon = false;
                const lua = sortearLua(sim.dayCount);
                sim.currentMoonId = lua.id;
            }

            const spawnMult = luaMod(sim.currentMoonId, "spawn");
            const qtdInvasao = Math.max(1, Math.round((sim.isBloodMoon ? 12 : 5) * spawnMult));
            spawnarZumbisEmBandos(qtdInvasao);
        } else if (!sim.isDay && sim.worldTime >= NIGHT_DURATION) {
            sim.isDay = true;
            sim.worldTime = 0;
            sim.dayCount++;
            sim.isBloodMoon = false;
            sim.currentMoonId = null;
            sim.zombieSpawnTimer = 0;
        }

        sim.weatherTimer--;
        if (sim.weatherTimer <= 0) {
            if (sim.weather === "clear") {
                sim.weather = Math.random() < 0.45 ? "cloudy" : "clear";
                sim.weatherTimer = 90 + Math.random() * 90;
            } else if (sim.weather === "cloudy") {
                if (sim.dayCount === 1) sim.weather = Math.random() < 0.5 ? "clear" : "cloudy";
                else {
                    const r = Math.random();
                    sim.weather = r < 0.35 ? "clear" : r < 0.75 ? "rain" : "storm";
                }
                sim.weatherTimer = 80 + Math.random() * 80;
            } else if (sim.weather === "rain") {
                sim.weather = Math.random() < 0.35 ? "storm" : "cloudy";
                sim.weatherTimer = 70 + Math.random() * 70;
            } else {
                sim.weather = "rain";
                sim.weatherTimer = 60 + Math.random() * 60;
            }
        }

        if (sim.weather === "storm" && now >= sim.nextLightningAt) {
            sim.nextLightningAt = now + 5000 + Math.random() * 7000;
            const vivos = listaPlayers.filter(p => !p.dead);
            if (vivos.length > 0) {
                const alvo = vivos[Math.floor(Math.random() * vivos.length)];
                const rx = Math.random() < 0.04 ? alvo.x + (Math.random() - 0.5) * 60 : alvo.x + (Math.random() - 0.5) * 900;
                const ry = Math.random() < 0.04 ? alvo.y + (Math.random() - 0.5) * 60 : alvo.y + (Math.random() - 0.5) * 700;
                emit("weather-lightning", { x: rx, y: ry });
                if (!isInRiver(rx, ry)) {
                    sim.fireZones.push({ x: rx, y: ry, r: 44, expiresAt: now + 4000 });
                }
            }
        }

        if (!sim.isDay) {
            sim.zombieSpawnTimer++;
            if (sim.isBloodMoon) {
                sim.bloodMoonTimer++;
                if (sim.bloodMoonTimer >= BLOOD_MOON_DURATION) sim.isBloodMoon = false;
            }
            if (sim.zombieSpawnTimer >= 45) {
                const spawnMult = luaMod(sim.currentMoonId, "spawn");
                const normalCount = Math.round((sim.isBloodMoon ? 12 : 4) * spawnMult);
                const bloodCount = sim.isBloodMoon ? 2 : 0;
                spawnarZumbisEmBandos(normalCount);
                for (let i = 0; i < bloodCount; i++) criarZumbi("blood");
                sim.zombieSpawnTimer = 0;
            }
        }

        sim.animals = sim.animals.filter(a => a.alive);
        if (sim.animals.length < 15) criarCoelho();

        sim.jaguars = sim.jaguars.filter(j => j.alive);
        if (sim.jaguars.length < 5 && Math.random() < 0.15) criarOnca();

        emit("world-state", {
            worldTime: sim.worldTime,
            isDay: sim.isDay,
            dayCount: sim.dayCount,
            isBloodMoon: sim.isBloodMoon,
            currentMoonId: sim.currentMoonId,
            weather: sim.weather
        });
    };

    sim.tickStep = (dt, now = Date.now()) => {
        const vivos = Object.entries(sim.players).filter(([, p]) => !p.dead);

        if (sim.fireZones.length > 0) {
            sim.fireZones = sim.fireZones.filter(fz => now < fz.expiresAt);
        }
        if (sim.toxicClouds.length > 0) {
            sim.toxicClouds = sim.toxicClouds.filter(tc => now < tc.expiresAt);
            sim.toxicClouds.forEach(tc => {
                if (now >= tc.nextTickAt) {
                    tc.nextTickAt = now + 1000;
                    vivos.forEach(([pid, p]) => {
                        if (Math.hypot(p.x - tc.x, p.y - tc.y) < tc.r + 20) {
                            emit("take-damage", { targetId: pid, damage: 3.5, fromZombie: true });
                        }
                    });
                }
            });
        }

        if (Object.keys(sim.players).length === 0) return;

        const estruturasSolidas = Object.values(sim.structures);
        const chovendo = (sim.weather === "rain" || sim.weather === "storm");
        const TWO_SCREENS = 2500;

        sim.zombies.forEach(z => {
            if (!z.active) return;

            let alvoPid = null, alvoP = null, dist = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - z.x, vivos[i][1].y - z.y);
                if (d2 < dist) { dist = d2; alvoPid = vivos[i][0]; alvoP = vivos[i][1]; }
            }

            if (sim.isDay && vivos.length > 0 && dist > 2200) { z.active = false; z.noExplode = true; return; }
            if (z.atkCooldown > 0) z.atkCooldown -= dt;

            const inWater = isInRiver(z.x, z.y);
            const speedZ = inWater ? z.speed / 2 : z.speed;
            const isBurning = sim.isDay && !inWater;
            const sunFactor = chovendo ? 0.25 : (sim.weather === "cloudy" ? 0.50 : 1.0);
            z.burning = Boolean(isBurning || z.burnTimer > 0);

            let ignoraPeloMato = false;
            if (alvoP && alvoP.hidden && !alvoP.inCabin) {
                const chaveMato = alvoPid + ":" + (alvoP.bushSession || 0);
                if (z.bushKey !== chaveMato) {
                    z.bushKey = chaveMato;
                    z.bushIgnora = Math.random() < 0.25;
                }
                ignoraPeloMato = z.bushIgnora && dist > 60;
            } else {
                z.bushKey = null;
                z.bushIgnora = false;
            }

            const veJogador = Boolean(alvoP && dist <= TWO_SCREENS && !(alvoP.inCabin && z.type !== "blood") && !ignoraPeloMato);

            let presaFera = null, presaKind = null;
            if (z.alertJaguarId && now < z.alertUntil) {
                const jj = sim.jaguars.find(j => j.alive && j.id === z.alertJaguarId);
                if (jj && Math.hypot(jj.x - z.x, jj.y - z.y) < 1200) { presaFera = jj; presaKind = "jaguar"; }
            } else if (z.alertJaguarId) {
                z.alertJaguarId = null;
            }

            if (!presaFera && z.isMad) {
                let melhorD = 600;
                for (const j of sim.jaguars) {
                    if (!j.alive) continue;
                    const dj = Math.hypot(j.x - z.x, j.y - z.y);
                    if (dj < melhorD) { melhorD = dj; presaFera = j; presaKind = "jaguar"; }
                }
                for (const a of sim.animals) {
                    if (!a.alive || isInRiver(a.x, a.y)) continue;
                    const da = Math.hypot(a.x - z.x, a.y - z.y);
                    if (da < melhorD) { melhorD = da; presaFera = a; presaKind = "animal"; }
                }
            }

            let alvoX = z.x, alvoY = z.y;
            let perseguindoCoelho = null;
            let vagando = false;

            if (isBurning && alvoP) {
                z.hp -= 0.8 * sunFactor * dt;
                if (z.hp <= 0) { z.active = false; z.noExplode = true; return; }
                alvoX = alvoP.x; alvoY = alvoP.y;
                z.angle = (z.rainBehavior === "flee" || !chovendo)
                    ? Math.atan2(z.y - alvoP.y, z.x - alvoP.x)
                    : Math.atan2(alvoY - z.y, alvoX - z.x);
            } else if (presaFera) {
                alvoX = presaFera.x; alvoY = presaFera.y;
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            } else if (veJogador) {
                alvoX = alvoP.x; alvoY = alvoP.y;
                if (z.isSaboteur && dist > 110) {
                    const estPerto = estruturasSolidas.find(r =>
                        ["wall_wood", "gate_wood", "campfire", "cabin", "bed", "chest"].includes(r.type) &&
                        Math.hypot(z.x - r.x, z.y - r.y) < 350
                    );
                    if (estPerto) { alvoX = estPerto.x; alvoY = estPerto.y; }
                }
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            } else {
                vagando = true;
                if (z.huntsAnimals) {
                    let melhorD = 350;
                    for (let ai = 0; ai < sim.animals.length; ai++) {
                        const a = sim.animals[ai];
                        if (!a.alive || isInRiver(a.x, a.y)) continue;
                        const da = Math.hypot(a.x - z.x, a.y - z.y);
                        if (da < melhorD) { melhorD = da; perseguindoCoelho = a; }
                    }
                }
                if (perseguindoCoelho) {
                    alvoX = perseguindoCoelho.x;
                    alvoY = perseguindoCoelho.y;
                    z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
                } else {
                    if (z.wanderTimer <= 0) {
                        z.wanderAng = Math.random() * Math.PI * 2;
                        z.wanderTimer = 120 + Math.random() * 180;
                    }
                    z.wanderTimer -= dt;
                    alvoX = z.x + Math.cos(z.wanderAng) * 600;
                    alvoY = z.y + Math.sin(z.wanderAng) * 600;
                    z.angle = z.wanderAng;
                }
            }

            const distAlvo = Math.hypot(alvoX - z.x, alvoY - z.y);
            const spitterParado = (!vagando && z.type === "spitter" && distAlvo < 420 && !isBurning && spitterTemVisaoLivre(z.x, z.y, alvoX, alvoY));
            const moveMult = (vagando && !perseguindoCoelho) ? 0.55 : 1.0;

            let moveMultDash = 1.0;
            let moveAng = z.angle;
            let podeMover = !spitterParado && (isBurning || vagando || distAlvo > z.r + 16);
            if (!vagando && !isBurning && z.type === "runner" && z.mutation === "blue_dash" && alvoP) {
                if (z.dashCooldown > 0) z.dashCooldown -= dt;
                if (z.dashState === "idle" && z.dashCooldown <= 0 && distAlvo >= 110 && distAlvo <= 280 && !alvoP.inCabin) {
                    z.dashState = "charging";
                    z.dashTimer = 30;
                    z.dashAngle = Math.atan2(alvoY - z.y, alvoX - z.x);
                    podeMover = false;
                } else if (z.dashState === "charging") {
                    podeMover = false;
                    z.angle = z.dashAngle;
                    z.dashTimer -= dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "dashing";
                        z.dashTimer = 22;
                    }
                } else if (z.dashState === "dashing") {
                    podeMover = true;
                    moveMultDash = 2.3;
                    moveAng = z.dashAngle;
                    z.angle = z.dashAngle;
                    z.dashTimer -= dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "idle";
                        z.dashCooldown = 180;
                    }
                }
            }
            if (podeMover) {
                z.x += Math.cos(moveAng) * speedZ * moveMult * moveMultDash * dt;
                z.y += Math.sin(moveAng) * speedZ * moveMult * moveMultDash * dt;
            }
            if (z.attackProgress > 0) z.attackProgress = Math.max(0, z.attackProgress - 0.05 * dt);

            if (spitterParado) {
                if (z.spitTimer > 0) z.spitTimer -= dt;
                else {
                    const pertoFogoRaio = sim.fireZones.some(fz => Math.hypot(z.x - fz.x, z.y - fz.y) < fz.r + 45);
                    emit("zombie-spit", {
                        x: z.x, y: z.y,
                        vx: Math.cos(z.angle) * 8.5,
                        vy: Math.sin(z.angle) * 8.5,
                        damage: pertoFogoRaio ? 20 : 12,
                        isFire: pertoFogoRaio,
                        isRadioactive: z.mutation === "radioactive"
                    });
                    z.attackProgress = 1.0;
                    z.spitTimer = 110 + Math.random() * 60;
                }
            }

            if (perseguindoCoelho && perseguindoCoelho.alive &&
                Math.hypot(perseguindoCoelho.x - z.x, perseguindoCoelho.y - z.y) < z.r + perseguindoCoelho.r + 6 &&
                z.atkCooldown <= 0) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                perseguindoCoelho.hp -= 25;
                if (perseguindoCoelho.hp <= 0) {
                    perseguindoCoelho.alive = false;
                    emit("entity-killed", { kind: "animal", id: perseguindoCoelho.id, killerId: null, x: perseguindoCoelho.x, y: perseguindoCoelho.y });
                }
            }

            if (presaFera && z.atkCooldown <= 0 &&
                Math.hypot(presaFera.x - z.x, presaFera.y - z.y) < z.r + presaFera.r + 6) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                if (presaKind === "jaguar") {
                    if (z.isMad) alertarZumbisContraOnca(z, presaFera, now);
                    danoNaOnca(presaFera, z.type === "blood" ? 18 : 10);
                } else {
                    presaFera.hp -= 25;
                    if (presaFera.hp <= 0) {
                        presaFera.alive = false;
                        emit("entity-killed", { kind: "animal", id: presaFera.id, killerId: null, x: presaFera.x, y: presaFera.y });
                    }
                }
            }

            empurrarDeObstaculos(z, z.r);

            for (const res of estruturasSolidas) {
                if (!sim.structures[res.id]) continue;
                if (["base_marker", "cabin", "bed", "loot_bag"].includes(res.type)) {
                    if ((res.type === "cabin" || res.type === "bed") && z.isSaboteur && z.atkCooldown <= 0 &&
                        Math.hypot(z.x - res.x, z.y - res.y) < (res.r || 30) + z.r) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (res.hp <= 0) {
                            delete sim.structures[res.id];
                            emit("structure-destroyed", { id: res.id });
                        } else {
                            emit("structure-damaged", { id: res.id, hp: res.hp });
                        }
                    }
                    continue;
                }
                const dx = z.x - res.x, dy = z.y - res.y;
                const d = Math.hypot(dx, dy);
                const minD = z.r + (res.r || 24);
                if (d < minD && d > 0) {
                    const ang = Math.atan2(dy, dx);
                    z.x += Math.cos(ang) * (minD - d);
                    z.y += Math.sin(ang) * (minD - d);
                    if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type) && z.atkCooldown <= 0) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (res.type === "campfire") z.burnTimer = 60;
                        if (res.hp <= 0) {
                            delete sim.structures[res.id];
                            emit("structure-destroyed", { id: res.id });
                        } else {
                            emit("structure-damaged", { id: res.id, hp: res.hp });
                        }
                    }
                }
            }

            if (z.burnTimer > 0) {
                if (inWater) {
                    z.burnTimer = 0;
                } else {
                    z.burnTimer -= (chovendo ? 2.5 : 1.0) * dt;
                    z.hp -= 0.40 * dt;
                    if (z.hp <= 0) { z.active = false; z.noExplode = true; return; }
                }
            }

            if (z.type === "bomber" && !isBurning && alvoP) {
                if (z.fuse < 0 && dist < 80 && !alvoP.inCabin) z.fuse = 55;
                if (z.fuse >= 0) {
                    z.fuse -= dt;
                    if (z.fuse <= 0) { z.hp = 0; z.active = false; }
                }
            }

            if (alvoP && z.type !== "bomber" && !(alvoP.inCabin && z.type !== "blood") && dist < 24 + z.r && z.atkCooldown <= 0) {
                z.attackProgress = 1.0;
                z.atkCooldown = (z.type === "brute") ? 80 : 60;
                let dmg = (z.type === "blood") ? 12 : (z.type === "brute") ? 16 : (z.type === "runner") ? 3.5 : 5;
                if (z.mutation === "red_eyes") dmg *= 1.10;
                emit("take-damage", { targetId: alvoPid, damage: dmg, fromZombie: true });
                if (alvoP.hidden && !alvoP.inCabin) alertarZumbisDoMato(z);
            }

            if (z.x <= z.r || z.x >= MAP - z.r || z.y <= z.r || z.y >= MAP - z.r) {
                z.x = Math.max(z.r, Math.min(MAP - z.r, z.x));
                z.y = Math.max(z.r, Math.min(MAP - z.r, z.y));
                z.wanderAng = Math.atan2(MAP / 2 - z.y, MAP / 2 - z.x);
            }
        });

        for (let i = 0; i < sim.zombies.length; i++) {
            const z1 = sim.zombies[i];
            if (!z1.active) continue;
            for (let k = i + 1; k < sim.zombies.length; k++) {
                const z2 = sim.zombies[k];
                if (!z2.active) continue;
                const dx = z1.x - z2.x, dy = z1.y - z2.y;
                const minD = z1.r + z2.r;
                if (Math.abs(dx) < minD && Math.abs(dy) < minD) {
                    const d = Math.hypot(dx, dy);
                    if (d < minD) {
                        const ang = d > 0 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
                        const ov = (minD - d) * 0.5;
                        z1.x += Math.cos(ang) * ov; z1.y += Math.sin(ang) * ov;
                        z2.x -= Math.cos(ang) * ov; z2.y -= Math.sin(ang) * ov;
                    }
                }
            }
        }

        let houveExplosao = true;
        while (houveExplosao) {
            houveExplosao = false;
            sim.zombies.forEach(z => {
                if (!z.active && z.type === "bomber" && !z.exploded && !z.noExplode) {
                    explodirZumbi(z, now);
                    houveExplosao = true;
                }
            });
        }
        sim.zombies = sim.zombies.filter(z => z.active);

        sim.jaguars.forEach(j => {
            if (!j.alive) return;
            if (j.biteCooldown > 0) j.biteCooldown -= dt;
            if (j.zBiteCooldown > 0) j.zBiteCooldown -= dt;

            let alvoPid = null, alvoP = null, dist = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - j.x, vivos[i][1].y - j.y);
                if (d2 < dist) { dist = d2; alvoPid = vivos[i][0]; alvoP = vivos[i][1]; }
            }

            const podeVer = Boolean(alvoP && !alvoP.inCabin && (!alvoP.hidden || dist < 80));
            let moveSpeed = 2.5;
            if (j.fleeing) {
                j.isDashing = false;
                j.estado = "vadiando";
                if (alvoP && dist < 900) {
                    j.angle = Math.atan2(j.y - alvoP.y, j.x - alvoP.x);
                    moveSpeed = j.speed * 0.8;
                } else {
                    j.timer -= dt / 60;
                    if (j.timer <= 0) { j.angle = Math.random() * Math.PI * 2; j.timer = 3 + Math.random() * 5; }
                    moveSpeed = 2.5 * 0.8;
                }
            } else if (dist < 500 && podeVer) {
                j.estado = "cacando";
                j.angle = Math.atan2(alvoP.y - j.y, alvoP.x - j.x);
                if (now - j.lastDash > 2000 && !j.isDashing) {
                    j.isDashing = true; j.lastDash = now; j.dashEndTime = now + 400;
                }
                if (j.isDashing && now > j.dashEndTime) j.isDashing = false;
                moveSpeed = j.isDashing ? j.speed * 1.8 : j.speed;

                if (dist < j.r + 22 && j.biteCooldown <= 0) {
                    j.biteCooldown = 45;
                    j.isDashing = false;
                    j.lastDash = now;
                    emit("take-damage", {
                        targetId: alvoPid,
                        damage: 12,
                        knockAngle: Math.atan2(alvoP.y - j.y, alvoP.x - j.x)
                    });
                }
            } else {
                j.estado = "vadiando";
                j.isDashing = false;
                j.timer -= dt / 60;
                if (j.timer <= 0) {
                    j.angle = Math.random() * Math.PI * 2;
                    j.timer = 3 + Math.random() * 5;
                }
            }

            if (isInRiver(j.x, j.y)) moveSpeed /= 2;
            if (dist > j.r + 18 || j.estado === "vadiando") {
                j.x += Math.cos(j.angle) * moveSpeed * dt;
                j.y += Math.sin(j.angle) * moveSpeed * dt;
            }

            const angObsJ = empurrarDeObstaculos(j, j.r);
            if (angObsJ !== null && j.estado === "vadiando") {
                j.angle = angObsJ + (Math.random() - 0.5) * 0.8;
                j.timer = Math.max(j.timer, 1.0);
            }
            for (const res of estruturasSolidas) {
                if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type)) {
                    const dx = j.x - res.x, dy = j.y - res.y;
                    const d = Math.hypot(dx, dy);
                    const minD = j.r + (res.r || 24);
                    if (d < minD && d > 0) {
                        const ang = Math.atan2(dy, dx);
                        j.x += Math.cos(ang) * (minD - d);
                        j.y += Math.sin(ang) * (minD - d);
                        j.angle = ang + (Math.random() - 0.5);
                    }
                }
            }

            if (j.x <= j.r || j.x >= MAP - j.r || j.y <= j.r || j.y >= MAP - j.r) {
                j.x = Math.max(j.r, Math.min(MAP - j.r, j.x));
                j.y = Math.max(j.r, Math.min(MAP - j.r, j.y));
                j.angle = Math.atan2(MAP / 2 - j.y, MAP / 2 - j.x);
            }
        });

        for (let i = 0; i < sim.jaguars.length; i++) {
            const j1 = sim.jaguars[i];
            if (!j1.alive) continue;
            for (let k = i + 1; k < sim.jaguars.length; k++) {
                const j2 = sim.jaguars[k];
                if (!j2.alive) continue;
                const d = Math.hypot(j1.x - j2.x, j1.y - j2.y);
                if (d < j1.r + j2.r && d > 0) {
                    const ang = Math.atan2(j1.y - j2.y, j1.x - j2.x);
                    const ov = (j1.r + j2.r - d) * 0.5;
                    j1.x += Math.cos(ang) * ov; j1.y += Math.sin(ang) * ov;
                    j2.x -= Math.cos(ang) * ov; j2.y -= Math.sin(ang) * ov;
                }
            }
            for (let ai = 0; ai < sim.animals.length; ai++) {
                const a = sim.animals[ai];
                if (!a.alive) continue;
                const d = Math.hypot(a.x - j1.x, a.y - j1.y);
                if (d < a.r + j1.r && d > 0) {
                    const ang = Math.atan2(a.y - j1.y, a.x - j1.x);
                    const ov = (a.r + j1.r - d) * 0.5;
                    j1.x -= Math.cos(ang) * ov; j1.y -= Math.sin(ang) * ov;
                    a.x += Math.cos(ang) * ov; a.y += Math.sin(ang) * ov;
                }
            }
            for (let zi = 0; zi < sim.zombies.length; zi++) {
                const zb = sim.zombies[zi];
                if (!zb.active) continue;
                const dxz = zb.x - j1.x, dyz = zb.y - j1.y;
                const minZ = j1.r + zb.r;
                if (Math.abs(dxz) >= minZ || Math.abs(dyz) >= minZ) continue;
                const dz = Math.hypot(dxz, dyz);
                if (dz >= minZ) continue;
                const angZ = dz > 0 ? Math.atan2(dyz, dxz) : Math.random() * Math.PI * 2;
                const ovZ = (minZ - dz) * 0.5;
                j1.x -= Math.cos(angZ) * ovZ; j1.y -= Math.sin(angZ) * ovZ;
                zb.x += Math.cos(angZ) * ovZ; zb.y += Math.sin(angZ) * ovZ;
                if ((j1.zBiteCooldown || 0) <= 0) {
                    j1.zBiteCooldown = 45;
                    zb.hp -= 25;
                    if (zb.hp <= 0) {
                        zb.hp = 0;
                        zb.active = false;
                        if (zb.type === "bomber" && !zb.exploded) explodirZumbi(zb, now);
                        emit("entity-killed", { kind: "zombie", id: zb.id, killerId: null, x: zb.x, y: zb.y });
                    }
                }
            }
        }

        sim.animals.forEach(a => {
            if (!a.alive) return;
            let alvoP = null, dist = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - a.x, vivos[i][1].y - a.y);
                if (d2 < dist) { dist = d2; alvoP = vivos[i][1]; }
            }

            let spd = 2.4;
            const fugindo = Boolean(alvoP && dist < 300);
            if (a.evadeTimer > 0) a.evadeTimer -= dt;

            if (fugindo) {
                if (a.evadeTimer > 0) {
                    a.angle = a.evadeAngle;
                } else {
                    a.angle = Math.atan2(a.y - alvoP.y, a.x - alvoP.x);
                }
                if (a.stamina > 0 && !a.isExhausted) {
                    spd = 6.0;
                    a.stamina -= 1.05 * dt;
                    if (a.stamina <= 0) { a.stamina = 0; a.isExhausted = true; }
                } else {
                    spd = 1.8;
                    a.stamina = Math.min(100, a.stamina + 0.3 * dt);
                    if (a.stamina >= 50) a.isExhausted = false;
                }
            } else {
                a.stamina = Math.min(100, a.stamina + 0.45 * dt);
                if (a.stamina >= 50) a.isExhausted = false;
                a.timer -= dt / 60;
                if (a.timer <= 0) {
                    a.angle = Math.random() * Math.PI * 2;
                    a.timer = 3 + Math.random() * 4;
                }
            }

            if (isInRiver(a.x, a.y)) spd /= 2;
            a.x += Math.cos(a.angle) * spd * dt;
            a.y += Math.sin(a.angle) * spd * dt;

            let angCol = empurrarDeObstaculos(a, a.r + 2);
            for (const res of estruturasSolidas) {
                if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type)) {
                    const d = Math.hypot(a.x - res.x, a.y - res.y);
                    const minD = a.r + (res.r || 24);
                    if (d < minD && d > 0) {
                        const ang = Math.atan2(a.y - res.y, a.x - res.x);
                        a.x += Math.cos(ang) * (minD - d);
                        a.y += Math.sin(ang) * (minD - d);
                        angCol = ang;
                    }
                }
            }

            if (angCol !== null) {
                if (fugindo && alvoP) {
                    const fAng = Math.atan2(a.y - alvoP.y, a.x - alvoP.x);
                    const t1 = angCol + Math.PI / 2;
                    const t2 = angCol - Math.PI / 2;
                    const d1 = Math.cos(t1 - fAng);
                    const d2 = Math.cos(t2 - fAng);
                    a.evadeAngle = d1 >= d2 ? t1 : t2;
                    a.evadeTimer = 18;
                    a.angle = a.evadeAngle;
                } else {
                    a.angle = angCol + (Math.random() - 0.5) * 1.0;
                    a.timer = Math.max(a.timer, 1.0);
                }
            }

            if (a.x <= a.r || a.x >= MAP - a.r || a.y <= a.r || a.y >= MAP - a.r) {
                a.x = Math.max(a.r, Math.min(MAP - a.r, a.x));
                a.y = Math.max(a.r, Math.min(MAP - a.r, a.y));
                a.angle = Math.atan2(MAP / 2 - a.y, MAP / 2 - a.x);
                a.evadeTimer = 0;
            }
        });
    };

    sim.hitEntity = (kind, id, damage, killerId = null, now = Date.now()) => {
        const list = kind === "zombie" ? sim.zombies : kind === "jaguar" ? sim.jaguars : sim.animals;
        const ent = list.find(e => e.id === id && (kind === "zombie" ? e.active : e.alive));
        if (!ent) return false;

        ent.hp -= damage;
        if (kind === "jaguar") verificarPanicoOnca(ent);
        if (ent.hp <= 0) {
            ent.hp = 0;
            if (kind === "zombie") ent.active = false;
            else ent.alive = false;

            if (kind === "zombie" && ent.type === "bomber" && !ent.exploded) {
                explodirZumbi(ent, now);
            }
            emit("entity-killed", { kind, id, killerId, x: ent.x, y: ent.y });
        }
        return true;
    };

    sim.placeStructure = (obj) => {
        if (!obj || !obj.id || !obj.type) return null;
        sim.structures[obj.id] = { ...obj };
        return sim.structures[obj.id];
    };

    sim.damageStructure = (id, hp) => {
        if (sim.structures[id]) sim.structures[id].hp = hp;
    };

    sim.destroyStructure = (id) => {
        delete sim.structures[id];
    };

    sim.destroyResource = (mapIdx, type, now = Date.now()) => {
        if (mapIdx === undefined) return;
        const tempoMs = type === "gold" ? 180000 : (type === "iron" ? 150000 : 120000);
        sim.destroyedResources[mapIdx] = { respawnAt: now + tempoMs, type };
    };

    sim.pickBush = (bushIdx, now = Date.now()) => {
        if (bushIdx === undefined) return;
        sim.pickedBushes[bushIdx] = { respawnAt: now + 120000 };
    };

    sim.getEntitiesSnapshot = () => ({
        zombies: sim.zombies.filter(z => z.active).map(z => ({
            id: z.id, x: Math.round(z.x), y: Math.round(z.y), r: z.r,
            hp: Math.round(z.hp), maxHp: z.maxHp, angle: Number(z.angle.toFixed(2)),
            type: z.type, clothesVariant: z.clothesVariant,
            attackProgress: Number(z.attackProgress.toFixed(2)), fuse: z.fuse,
            burning: Boolean(z.burning),
            isMad: Boolean(z.isMad),
            mutation: z.mutation || null,
            dashState: z.dashState || "idle"
        })),
        jaguars: sim.jaguars.map(j => ({
            id: j.id, x: Math.round(j.x), y: Math.round(j.y), r: j.r,
            hp: Math.round(j.hp), maxHp: j.maxHp, angle: Number(j.angle.toFixed(2)),
            fleeing: Boolean(j.fleeing),
            estado: j.estado, isDashing: j.isDashing
        })),
        animals: sim.animals.map(a => ({
            id: a.id, x: Math.round(a.x), y: Math.round(a.y), r: a.r,
            hp: Math.round(a.hp), maxHp: a.maxHp, angle: Number(a.angle.toFixed(2))
        }))
    });

    return sim;
}