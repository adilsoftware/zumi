// 🧠 SIMULAÇÃO UNIFICADA DO MUNDO (Servidor Multiplayer + Cliente Singleplayer)
import {
    MAP, SAFE_SPAWN_DIST, ZOMBIE_SPREAD_DIST,
    DAY_DURATION, NIGHT_DURATION, BLOOD_MOON_DURATION, BLOOD_MOON_CHANCE
} from "../constants.js";
import { criarPRNG } from "../seed.js";
import { luaMod, sortearLua } from "../moons.js";
import { gridInsert, gridNearby } from "../grid.js";
import { gerarMundo, isInRiver, inMountain, RIO_RETANGULO } from "../world.js";
import { ONCA, estadoInicialOnca, atualizarOnca, provocarOnca, aliviarPin } from "./onca.js";

export { ONCA };

// Cores dos peixes (mesmas do desenho antigo do cliente)
const CORES_CAMUFLADAS = ["#3b78b5", "#2c5d8f", "#4a6b5d"];
const CORES_VIBRANTES = ["#FF8C00", "#FFD700", "#00FF00"];
const FRUTAS_SEMENTE = ["apple", "grape", "pepper"];

function gerarObstaculos(seed) {
    const mundo = gerarMundo(criarPRNG(seed));
    const obsGrid = new Map();
    for (const r of mundo.recursos) {
        if (r.type === "stick") continue;
        gridInsert(obsGrid, { type: r.type, x: r.x, y: r.y, r: r.colR ?? r.r, mapIdx: r.mapIdx });
    }
    return { obsGrid, arbustos: mundo.arbustos.map(b => ({ x: b.x, y: b.y, r: b.r })) };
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
    const obstaculos = gerarObstaculos(seed);
    const sim = {
        seed,
        obsGrid: obstaculos.obsGrid,
        arbustos: obstaculos.arbustos,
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
        toxicClouds: [],
        tocas: [],
        plantations: {},
        birds: [],
        fish: [],
        nextFishRespawnAt: 0,
        lastStruggleAt: {}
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
            evadeTimer: 0,
            isInHole: false, holeUntil: 0, holeId: null,
            digging: false, digTimer: 0, digCooldown: 300 + Math.random() * 600,
            burrowBanUntil: 0,
            crippled: false, run: false
        });
    }

    function criarPassaro() {
        let x = Math.random() * MAP, y = Math.random() * MAP;
        for (let t = 0; t < 30 && inMountain(x, y, 10); t++) { x = Math.random() * MAP; y = Math.random() * MAP; }
        sim.birds.push({
            id: "b_" + (sim.nextEntityId++),
            x, y, r: 10, hp: 15, maxHp: 15,
            maxSpeed: 1.5 + Math.random(), speed: 1.5,
            angle: Math.random() * Math.PI * 2,
            timer: Math.random() * 10,
            stamina: 8 + Math.random() * 4,
            resting: false, restTimer: 0, active: true
        });
    }

    // 🐟 formas: 0 normal, 1 comprido e fino, 2 gordinho, 3 grande, 4 pequeno
    function sortearFormaPeixe() {
        const x = Math.random();
        return x < 0.4 ? 0 : x < 0.57 ? 1 : x < 0.74 ? 2 : x < 0.87 ? 3 : 4;
    }

    function criarPeixe() {
        const r = RIO_RETANGULO;
        const cor = Math.random() > 0.3
            ? CORES_CAMUFLADAS[Math.floor(Math.random() * CORES_CAMUFLADAS.length)]
            : CORES_VIBRANTES[Math.floor(Math.random() * CORES_VIBRANTES.length)];
        sim.fish.push({
            id: "f_" + (sim.nextEntityId++),
            x: r.x + Math.random() * r.w, y: r.y + Math.random() * r.h,
            r: 13, angle: Math.random() * Math.PI * 2,
            color: cor, pele: Math.floor(Math.random() * 3),
            forma: sortearFormaPeixe(),
            alive: true, isBoosting: false, boostUntil: 0, lastBoost: 0,
            refuseUntil: 0, hookedBy: null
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
            ...estadoInicialOnca()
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

    function danoNaOnca(j, dano, quem = null, now = Date.now()) {
        j.hp -= dano;
        if (quem && j.hp > 0) provocarOnca(j, quem, now);
        if (j.hp <= 0) {
            j.hp = 0;
            j.alive = false;
            soltarPresaDaOnca(j);
            emit("entity-killed", { kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y });
            return;
        }
        verificarPanicoOnca(j);
    }

    function alertarZumbisContraOnca(origem, jaguar, now) {
        const vivosLocal = Object.values(sim.players).filter(p => !p.dead);
        sim.zombies.forEach(o => {
            if (!o.active) return;
            if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 450) {
                const playerExtremamentePerto = vivosLocal.some(p => !p.inCabin && Math.hypot(p.x - o.x, p.y - o.y) < 180);
                // Minoria (~18%) mantém o foco no jogador se ele estiver colado; o bando foca na onça
                if (playerExtremamentePerto && Math.random() < 0.18) return;
                o.alertJaguarId = jaguar.id;
                o.alertUntil = now + 15000;
            }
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

    function alertarZumbisDoMato(origem) {
        sim.zombies.forEach(o => {
            if (!o.active) return;
            if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 450) o.bushIgnora = false;
        });
    }

    function matarEntidade(kind, ent, killerId = null) {
        emit("entity-killed", { kind, id: ent.id, killerId, x: ent.x, y: ent.y });
    }

    function soltarPresaDaOnca(j) {
        if (j.pinPid != null) { acoesOnca.soltarJogador(j.pinPid, j.angle); j.pinPid = null; }
    }

    // O que a IA da onça (onca.js) pode fazer no mundo
    const acoesOnca = {
        danoJogador(id, dano, ang) {
            emit("take-damage", { targetId: id, damage: dano, knockAngle: ang, fromJaguar: true });
        },
        prenderJogador(id, j, ms) {
            const p = sim.players[id];
            if (p) p.pinnedBy = j.id;
            emit("player-pinned", { targetId: id, jaguarId: j.id, ms });
        },
        soltarJogador(id, ang) {
            const p = sim.players[id];
            if (p) p.pinnedBy = null;
            emit("player-released", { targetId: id, knockAngle: ang });
        },
        danoCoelho(a, dano) {
            a.hp -= dano;
            if (a.hp <= 0) { a.hp = 0; a.alive = false; matarEntidade("animal", a); }
        },
        matarCoelho(a) {
            if (!a.alive) return;
            a.hp = 0; a.alive = false;
            matarEntidade("animal", a);
        },
        danoZumbi(z, dano) {
            z.hp -= dano;
            if (z.hp <= 0) {
                z.hp = 0; z.active = false;
                if (z.type === "bomber" && !z.exploded) explodirZumbi(z, Date.now());
                matarEntidade("zombie", z);
            }
        }
    };

    for (let i = 0; i < 30; i++) criarCoelho();
    for (let i = 0; i < 200; i++) criarPassaro();
    for (let i = 0; i < 90; i++) criarPeixe();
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

        for (const pl of Object.values(sim.plantations)) {
            if (pl.ready) continue;
            pl.growTimer++;
            if (pl.growTimer >= pl.growTime) {
                pl.ready = true;
                emit("plantation-ready", { id: pl.id });
            }
        }

        sim.birds = sim.birds.filter(b => b.active);
        if (sim.birds.length < 100) for (let i = 0; i < 5; i++) criarPassaro();

        sim.fish = sim.fish.filter(f => f.alive);
        if (sim.fish.length < 25 && now >= sim.nextFishRespawnAt) {
            const q = Math.floor(Math.random() * 3) + 1;
            for (let i = 0; i < q; i++) criarPeixe();
            sim.nextFishRespawnAt = now + 60000 + Math.random() * 120000;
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
                    if (!a.alive || a.isInHole || isInRiver(a.x, a.y)) continue;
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
                        if (!a.alive || a.isInHole || isInRiver(a.x, a.y)) continue;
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
                    alertarZumbisContraOnca(z, presaFera, now);
                    danoNaOnca(presaFera, z.type === "blood" ? 18 : 10, { kind: "zombie", ref: z }, now);
                } else {
                    presaFera.hp -= 25;
                    if (presaFera.hp <= 0) {
                        presaFera.alive = false;
                        emit("entity-killed", { kind: "animal", id: presaFera.id, killerId: null, x: presaFera.x, y: presaFera.y });
                    }
                }
            }

            empurrarDeObstaculos(z, z.r);

            for (const t of sim.tocas) {
                if (!t.occupied) continue;
                const dxt = z.x - t.x, dyt = z.y - t.y;
                const dtoc = Math.hypot(dxt, dyt);
                const minT = z.r + t.r;
                if (dtoc < minT && dtoc > 0) {
                    const angT = Math.atan2(dyt, dxt);
                    z.x += Math.cos(angT) * (minT - dtoc);
                    z.y += Math.sin(angT) * (minT - dtoc);
                }
            }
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

        const playersEnv = vivos.map(([id, p]) => ({
            id, x: p.x, y: p.y, r: 20, hidden: p.hidden, inCabin: p.inCabin,
            exhausted: p.exhausted, stamina: p.stamina, maxStamina: p.maxStamina, hp: p.hp, dead: false
        }));
        const envOnca = { now, dt, emRio: isInRiver, players: playersEnv, rabbits: sim.animals, acoes: acoesOnca };

        sim.jaguars.forEach(j => {
            if (!j.alive) return;
            atualizarOnca(j, envOnca);

            // efeitos sonoros: só avisa quando o modo muda ou ela ataca
            if (j._pm !== j.mode) {
                if (j.mode === "crouch") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "agachar" });
                else if (j.mode === "pounce") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "pulo" });
                else if (j.mode === "pin") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "mordida" });
                j._pm = j.mode;
            }
            if (j.atk > (j._pa || 0) && j.mode !== "pounce") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "mordida" });
            j._pa = j.atk;

            if (j.mode !== "pin") {
                const angObsJ = empurrarDeObstaculos(j, j.r);
                if (angObsJ !== null && (j.mode === "wander" || j.mode === "flee")) {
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
                            if (j.mode === "wander" || j.mode === "flee") j.angle = ang + (Math.random() - 0.5);
                        }
                    }
                }
                for (const t of sim.tocas) {
                    if (!t.occupied) continue;
                    const dx = j.x - t.x, dy = j.y - t.y;
                    const d = Math.hypot(dx, dy);
                    const minD = j.r + t.r;
                    if (d < minD && d > 0) {
                        const ang = Math.atan2(dy, dx);
                        j.x += Math.cos(ang) * (minD - d);
                        j.y += Math.sin(ang) * (minD - d);
                        if (j.mode === "wander" || j.mode === "flee") j.angle = ang + (Math.random() - 0.5);
                    }
                }
            }

            if (j.x <= j.r || j.x >= MAP - j.r || j.y <= j.r || j.y >= MAP - j.r) {
                j.x = Math.max(j.r, Math.min(MAP - j.r, j.x));
                j.y = Math.max(j.r, Math.min(MAP - j.r, j.y));
                if (j.mode === "wander" || j.mode === "flee") j.angle = Math.atan2(MAP / 2 - j.y, MAP / 2 - j.x);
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
                if (!a.alive || a.isInHole) continue;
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
                const emCombateComZumbi =
                    j1.mode === "serious" &&
                    j1.provoker && j1.provoker.kind === "zombie" &&
                    (j1.provoker.ref === zb || zb.alertJaguarId === j1.id);

                if (emCombateComZumbi && (j1.zBiteCooldown || 0) <= 0) {
                    j1.zBiteCooldown = 45;
                    j1.atk = 1;
                    j1.paw *= -1;
                    zb.hp -= 25;
                    alertarZumbisContraOnca(zb, j1, now);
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

            // na toca: sai de dia, quando não há perigo por perto
            if (a.isInHole) {
                a.run = false;
                a.digging = false;
                const toca = sim.tocas.find(t => t.id === a.holeId);
                if (!toca) {
                    a.isInHole = false;
                    a.holeId = null;
                } else if (sim.isDay && now >= a.holeUntil) {
                    const perigo = vivos.some(([, p]) => Math.hypot(p.x - a.x, p.y - a.y) < 400) ||
                        sim.jaguars.some(j => j.alive && (j.mode === "crouch" || j.mode === "pounce" || j.mode === "finish") &&
                            Math.hypot(j.x - a.x, j.y - a.y) < 300);
                    if (!perigo) {
                        const oldId = a.holeId;
                        a.isInHole = false;
                        a.holeId = null;
                        a.stamina = 100;
                        a.isExhausted = false;
                        atualizarOcupacaoToca(oldId);
                    }
                }
                return;
            }

            // quem está ameaçando este coelho?
            let amea = null, distAm = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const d2 = Math.hypot(p.x - a.x, p.y - a.y);
                if (d2 < 300 && d2 < distAm) { distAm = d2; amea = p; }
            }
            for (const j of sim.jaguars) {
                if (!j.alive || (j.mode !== "crouch" && j.mode !== "pounce" && j.mode !== "finish")) continue;
                const d2 = Math.hypot(j.x - a.x, j.y - a.y);
                const lim = j.mode === "crouch" ? 120 : 260;
                if (d2 < lim && d2 < distAm) { distAm = d2; amea = j; }
            }
            for (const z of sim.zombies) {
                if (!z.active || !(z.isMad || z.huntsAnimals)) continue;
                const d2 = Math.hypot(z.x - a.x, z.y - a.y);
                if (d2 < 240 && d2 < distAm) { distAm = d2; amea = z; }
                Math.hypot(z.x - a.x, z.y - a.y)
            }

            let spd = 2.4;
            const fugindo = Boolean(amea) && !a.crippled;
            let alvoToca = null;
            a.run = false;
            if (a.evadeTimer > 0) a.evadeTimer -= dt;
            if (fugindo && a.digging) { a.digging = false; a.digTimer = 0; }

            // 🕳️ IA de escavação: quando seguro, o coelho para, cava e instancia uma nova toca
            if (!fugindo && !a.crippled && sim.isDay && !isInRiver(a.x, a.y) && !inMountain(a.x, a.y, 60)) {
                if (a.digging) {
                    a.digTimer -= dt;
                    if (a.digTimer <= 0) {
                        a.digging = false;
                        a.digCooldown = 1800 + Math.random() * 1800;
                        if (sim.tocas.length < 70 && !tocaMaisPerto(a.x, a.y, 350)) {
                            const toca = {
                                id: "t_" + (sim.nextEntityId++),
                                x: Math.round(a.x),
                                y: Math.round(a.y),
                                r: 18,
                                hp: 800,
                                maxHp: 800,
                                occupied: false
                            };
                            sim.tocas.push(toca);
                            emit("hole-added", { ...toca });
                        }
                    }
                    return;
                }
                if (a.digCooldown > 0) a.digCooldown -= dt;
                else if (sim.tocas.length < 70 && !tocaMaisPerto(a.x, a.y, 420) && Math.random() < 0.008 * dt) {
                    a.digging = true;
                    a.digTimer = 180 + Math.random() * 60;
                    a.digCooldown = 1800;
                    return;
                }
            }

            const podeUsarToca = now >= (a.burrowBanUntil || 0);

            if (a.crippled) {
                // machucado pela onça: quase não se mexe
                spd = 0.35;
                a.timer -= dt / 60;
                if (a.timer <= 0) { a.angle = Math.random() * Math.PI * 2; a.timer = 2 + Math.random() * 3; }
            } else if (fugindo) {
                const toca = podeUsarToca ? tocaMaisPerto(a.x, a.y, 450) : null;
                if (toca) {
                    alvoToca = toca;
                    a.angle = (a.evadeTimer > 0) ? a.evadeAngle : Math.atan2(toca.y - a.y, toca.x - a.x);
                } else if (a.evadeTimer > 0) {
                    a.angle = a.evadeAngle;
                } else {
                    a.angle = Math.atan2(a.y - amea.y, a.x - amea.x);
                }
                if (a.stamina > 0 && !a.isExhausted) {
                    spd = 6.0;
                    a.run = true;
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
                const casa = (!sim.isDay && podeUsarToca) ? tocaMaisPerto(a.x, a.y, 3500) : null;
                if (casa) {
                    // à noite todo coelho corre pra sua toca
                    alvoToca = casa;
                    a.angle = (a.evadeTimer > 0) ? a.evadeAngle : Math.atan2(casa.y - a.y, casa.x - a.x);
                } else {
                    a.timer -= dt / 60;
                    if (a.timer <= 0) {
                        a.angle = Math.random() * Math.PI * 2;
                        a.timer = 3 + Math.random() * 4;
                    }
                }
            }

            if (alvoToca && Math.hypot(alvoToca.x - a.x, alvoToca.y - a.y) < 14 + spd * dt) {
                a.isInHole = true;
                a.holeId = alvoToca.id;
                a.digging = false;
                a.x = alvoToca.x; a.y = alvoToca.y;
                a.holeUntil = fugindo ? now + 6000 + Math.random() * 6000 : 0;
                a.run = false;
                atualizarOcupacaoToca(alvoToca.id);
                return;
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

            if (a.x <= a.r || a.x >= MAP - a.r || a.y <= a.r || a.y >= MAP - a.r) {
                a.x = Math.max(a.r, Math.min(MAP - a.r, a.x));
                a.y = Math.max(a.r, Math.min(MAP - a.r, a.y));
                a.angle = Math.atan2(MAP / 2 - a.y, MAP / 2 - a.x);
                a.evadeTimer = 0;
            }
        });

        // 🐦 PÁSSAROS (mesmo comportamento que existia no cliente)
        const dtS = 0.016 * dt;
        for (const b of sim.birds) {
            if (!b.active) continue;
            let dP = Infinity, pP = null;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const d2 = Math.hypot(p.x - b.x, p.y - b.y);
                if (d2 < dP) { dP = d2; pP = p; }
            }
            if (dP < 1000) {
                if (b.resting) {
                    b.speed = 0;
                    b.restTimer += dtS;
                    if (b.restTimer >= 2) { b.resting = false; b.restTimer = 0; b.stamina = 8 + Math.random() * 4; }
                } else {
                    if (dP < 250) {
                        b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
                        b.speed = b.maxSpeed * 3;
                        b.stamina -= dtS;
                    } else {
                        b.speed = b.maxSpeed * 0.5;
                        b.timer -= dtS;
                        if (b.timer <= 0) { b.angle = Math.random() * Math.PI * 2; b.timer = 3 + Math.random() * 5; }
                        if (b.stamina < 8) b.stamina += dtS * 0.1;
                    }
                    b.x += Math.cos(b.angle) * b.speed * dt;
                    b.y += Math.sin(b.angle) * b.speed * dt;
                    b.stamina -= 0.005 * dt;
                    if (b.stamina <= 0) b.resting = true;
                }
            } else {
                b.x += Math.cos(b.angle) * (b.maxSpeed * 0.5 * dt);
                b.y += Math.sin(b.angle) * (b.maxSpeed * 0.5 * dt);
            }
            let borda = false;
            if (b.x <= 50) { b.x = 50; borda = true; }
            if (b.x >= MAP - 50) { b.x = MAP - 50; borda = true; }
            if (b.y <= 50) { b.y = 50; borda = true; }
            if (b.y >= MAP - 50) { b.y = MAP - 50; borda = true; }
            if (borda) {
                b.angle = Math.atan2(MAP / 2 - b.y, MAP / 2 - b.x) + (Math.random() - 0.5) * 0.5;
                b.timer = 3 + Math.random() * 5;
            }
        }

        // 🐟 PEIXES
        const RIO = RIO_RETANGULO;
        for (const f of sim.fish) {
            if (!f.alive) continue;
            let dP = Infinity, pP = null;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const d2 = Math.hypot(p.x - f.x, p.y - f.y);
                if (d2 < dP) { dP = d2; pP = p; }
            }
            if (dP <= 1000) {
                if (f.hookedBy) {
                    const dono = sim.players[f.hookedBy];
                    if (dono && dono.hook && !dono.dead) {
                        f.x = dono.hook.x; f.y = dono.hook.y; f.angle += 0.25 * dt;
                    } else {
                        f.hookedBy = null;
                    }
                }
                if (!f.hookedBy) {
                    if (f.isBoosting && now > f.boostUntil) f.isBoosting = false;
                    const virar = (alvoAng) => {
                        let diff = alvoAng - f.angle;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        f.angle += diff * Math.min(1, 0.1 * dt);
                    };
                    if (dP < 220) {
                        if (dP < 120 && now - f.lastBoost > 2000) {
                            f.isBoosting = true; f.lastBoost = now; f.boostUntil = now + 600;
                            f.angle = Math.atan2(f.y - pP.y, f.x - pP.x);
                        }
                        virar(Math.atan2(f.y - pP.y, f.x - pP.x));
                    }
                    if (now >= f.refuseUntil) {
                        for (const [pid, p] of vivos) {
                            if (!p.hook || p.fishOn) continue;
                            const dA = Math.hypot(f.x - p.hook.x, f.y - p.hook.y);
                            if (dA >= 200) continue;
                            if (Math.random() < 0.005 * dt) { f.refuseUntil = now + 8000; f.angle += Math.PI; break; }
                            virar(Math.atan2(p.hook.y - f.y, p.hook.x - f.x));
                            if (dA < 15) {
                                f.hookedBy = pid;
                                p.fishOn = f.id;
                                emit("fish-bite", { targetId: pid, fishId: f.id });
                            }
                            break;
                        }
                    }
                    const v = f.isBoosting ? 9.5 : (dP < 220 ? 3.5 : 1.2);
                    f.x += Math.cos(f.angle) * v * dt;
                    f.y += Math.sin(f.angle) * v * dt;
                }
            } else {
                f.x += Math.cos(f.angle) * 1.2 * dt;
                f.y += Math.sin(f.angle) * 1.2 * dt;
            }
            if (f.x < RIO.x + f.r) { f.x = RIO.x + f.r; f.angle = 0; }
            if (f.x > RIO.x + RIO.w - f.r) { f.x = RIO.x + RIO.w - f.r; f.angle = Math.PI; }
            if (f.y < RIO.y + f.r) { f.y = RIO.y + f.r; f.angle = Math.PI / 2; }
            if (f.y > RIO.y + RIO.h - f.r) { f.y = RIO.y + RIO.h - f.r; f.angle = -Math.PI / 2; }
        }
    };

    sim.hitEntity = (kind, id, damage, killerId = null, now = Date.now()) => {
        if (kind === "hole") {
            if (!(damage > 0)) return false;
            const idx = sim.tocas.findIndex(t => t.id === id);
            if (idx === -1) return false;
            const toca = sim.tocas[idx];
            toca.hp = (toca.hp ?? 800) - damage;

            // Expulsa qualquer coelho que esteja escondido nesta toca
            const p = killerId ? sim.players[killerId] : null;
            for (const a of sim.animals) {
                if (a.alive && a.isInHole && a.holeId === toca.id) {
                    a.isInHole = false;
                    a.holeId = null;
                    a.holeUntil = 0;
                    a.burrowBanUntil = now + 8000;
                    a.stamina = Math.max(a.stamina, 60);
                    a.isExhausted = false;
                    const ang = p ? Math.atan2(a.y - p.y, a.x - p.x) : Math.random() * Math.PI * 2;
                    a.angle = ang;
                    a.x = toca.x + Math.cos(ang) * (toca.r + a.r + 6);
                    a.y = toca.y + Math.sin(ang) * (toca.r + a.r + 6);
                }
            }
            toca.occupied = false;

            if (toca.hp <= 0) {
                sim.tocas.splice(idx, 1);
                emit("hole-destroyed", { id: toca.id, x: toca.x, y: toca.y });
            } else {
                emit("hole-updated", { id: toca.id, hp: Math.round(toca.hp), maxHp: toca.maxHp || 800, occupied: false });
            }
            return true;
        }
        const list = kind === "zombie" ? sim.zombies : kind === "jaguar" ? sim.jaguars
            : kind === "bird" ? sim.birds : kind === "animal" ? sim.animals : null;
        if (!list || !(damage > 0)) return false;
        const ativo = (kind === "zombie" || kind === "bird") ? (e => e.active) : (e => e.alive);
        const ent = list.find(e => e.id === id && ativo(e));
        if (!ent) return false;
        if (kind === "animal" && ent.isInHole) return false;

        ent.hp -= damage;
        if (kind === "jaguar") {
            verificarPanicoOnca(ent);
            if (ent.hp > 0 && killerId && sim.players[killerId]) {
                provocarOnca(ent, { kind: "player", id: killerId }, now); // qualquer tapa deixa a onça séria
            }
        }
        if (kind === "bird" && ent.hp > 0) {
            ent.resting = false;
            ent.stamina = 5;
            const p = killerId ? sim.players[killerId] : null;
            if (p) ent.angle = Math.atan2(ent.y - p.y, ent.x - p.x);
            return true;
        }
        if (ent.hp <= 0) {
            ent.hp = 0;
            if (kind === "zombie" || kind === "bird") ent.active = false;
            else ent.alive = false;
            if (kind === "jaguar") soltarPresaDaOnca(ent);

            if (kind === "zombie" && ent.type === "bomber" && !ent.exploded) {
                explodirZumbi(ent, now);
            }
            emit("entity-killed", { kind, id, killerId, x: ent.x, y: ent.y });
        }
        return true;
    };

    // 🌱 PLANTAÇÕES (enxada)
    const plantacaoPublica = (pl) => ({ id: pl.id, x: pl.x, y: pl.y, r: pl.r, fruitId: pl.fruitId, growTimer: pl.growTimer, growTime: pl.growTime, ready: pl.ready });

    sim.plantSeed = (pid, d) => {
        const p = sim.players[pid];
        const recusar = () => { if (d && d.fruitId) emit("plant-rejected", { targetId: pid, fruitId: d.fruitId }); return false; };
        if (!p || p.dead || !d) return false;
        const x = Number(d.x), y = Number(d.y);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !FRUTAS_SEMENTE.includes(d.fruitId)) return recusar();
        if (Math.hypot(p.x - x, p.y - y) > 320 || x < 0 || y < 0 || x > MAP || y > MAP) return recusar();
        if (isInRiver(x, y)) return recusar();
        for (const o of gridNearby(sim.obsGrid, x, y)) {
            if (sim.destroyedResources[o.mapIdx]) continue;
            if (Math.hypot(x - o.x, y - o.y) < o.r + 15) return recusar();
        }
        for (const b of sim.arbustos) if (Math.hypot(x - b.x, y - b.y) < b.r + 15) return recusar();
        for (const st of Object.values(sim.structures)) {
            if (["base_marker", "cabin", "bed", "loot_bag"].includes(st.type)) continue;
            if (Math.hypot(x - st.x, y - st.y) < (st.r || 20) + 15) return recusar();
        }
        let minhas = 0;
        for (const pl of Object.values(sim.plantations)) {
            if (Math.hypot(x - pl.x, y - pl.y) < 30) return recusar();
            if (pl.ownerId === pid) minhas++;
        }
        if (minhas >= 40) return recusar();
        const id = "p_" + (sim.nextEntityId++);
        const pl = { id, x, y, r: 16, fruitId: d.fruitId, growTimer: 0, growTime: 90, ready: false, ownerId: pid };
        sim.plantations[id] = pl;
        emit("plantation-added", plantacaoPublica(pl));
        return true;
    };

    sim.harvestPlantation = (pid, id) => {
        const p = sim.players[pid];
        const pl = sim.plantations[id];
        if (!p || p.dead || !pl || !pl.ready) return false;
        if (Math.hypot(p.x - pl.x, p.y - pl.y) > 160) return false;
        delete sim.plantations[id];
        emit("plantation-removed", { id, harvesterId: pid, fruitId: pl.fruitId, x: pl.x, y: pl.y });
        return true;
    };

    // 🛏️ Renascer na cama: zumbis e onças por perto são afastados (agora vale nos dois modos)
    sim.respawnAtBed = (pid, bedId) => {
        const bed = sim.structures[bedId];
        const p = sim.players[pid];
        if (!bed || bed.type !== "bed" || !p) return false;
        if (bed.ownerId && bed.ownerId !== pid) return false;
        for (const z of sim.zombies) {
            if (z.active && Math.hypot(z.x - bed.x, z.y - bed.y) < 350) { z.active = false; z.noExplode = true; }
        }
        for (const j of sim.jaguars) {
            if (!j.alive || Math.hypot(j.x - bed.x, j.y - bed.y) >= 350) continue;
            soltarPresaDaOnca(j);
            const ang = Math.atan2(j.y - bed.y, j.x - bed.x);
            j.x = Math.max(60, Math.min(MAP - 60, bed.x + Math.cos(ang) * 600));
            j.y = Math.max(60, Math.min(MAP - 60, bed.y + Math.sin(ang) * 600));
            j.mode = "wander"; j.seriousUntil = 0; j.provoker = null; j.estado = "vadiando";
        }
        p.dead = false;
        p.pinnedBy = null;
        return true;
    };

    // 🐆 o jogador se debate quando a onça o prende
    sim.struggle = (pid, now = Date.now()) => {
        if (now - (sim.lastStruggleAt[pid] || 0) < 100) return false;
        sim.lastStruggleAt[pid] = now;
        for (const j of sim.jaguars) {
            if (j.alive && j.mode === "pin" && j.pinPid === pid) { aliviarPin(j, 220); return true; }
        }
        return false;
    };

    // 🎣 PESCA: o servidor decide qual peixe morde; o minigame continua no cliente
    sim.fishCaught = (pid) => {
        const p = sim.players[pid];
        if (!p) return false;
        let f = sim.fish.find(q => q.alive && q.hookedBy === pid);
        if (!f && p.hook) {
            let md = 400;
            for (const q of sim.fish) {
                if (!q.alive) continue;
                const d = Math.hypot(q.x - p.hook.x, q.y - p.hook.y);
                if (d < md) { md = d; f = q; }
            }
        }
        p.fishOn = null;
        if (!f) return false;
        f.alive = false; f.hookedBy = null;
        emit("entity-killed", { kind: "fish", id: f.id, killerId: pid, x: f.x, y: f.y });
        return true;
    };

    sim.fishReleased = (pid, now = Date.now()) => {
        const p = sim.players[pid];
        if (p) p.fishOn = null;
        for (const f of sim.fish) {
            if (f.alive && f.hookedBy === pid) {
                f.hookedBy = null;
                f.isBoosting = true; f.boostUntil = now + 1500; f.lastBoost = now; f.refuseUntil = now + 8000;
                f.angle = Math.random() * Math.PI * 2;
            }
        }
    };

    // Despachante único dos eventos que o jogador envia (servidor e singleplayer usam o MESMO caminho)
    sim.clientEvent = (pid, ev, data, now = Date.now()) => {
        switch (ev) {
            case "plant-seed": return sim.plantSeed(pid, data);
            case "harvest-plantation": return sim.harvestPlantation(pid, data && data.id);
            case "respawn-bed": return sim.respawnAtBed(pid, data && data.bedId);
            case "struggle": return sim.struggle(pid, now);
            case "fish-caught": return sim.fishCaught(pid);
            case "fish-released": return sim.fishReleased(pid, now);
            default: return false;
        }
    };
    sim.CLIENT_EVENTS = ["plant-seed", "harvest-plantation", "respawn-bed", "struggle", "fish-caught", "fish-released"];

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
        jaguars: sim.jaguars.filter(j => j.alive).map(j => ({
            id: j.id, x: Math.round(j.x), y: Math.round(j.y), r: j.r,
            hp: Math.round(j.hp), maxHp: j.maxHp, angle: Number(j.angle.toFixed(2)),
            fleeing: Boolean(j.fleeing),
            estado: j.estado, isDashing: j.isDashing,
            mode: j.mode, atk: Number((j.atk || 0).toFixed(2)), paw: j.paw, lp: Number((j.lp || 0).toFixed(2)),
            cp: j.chasingPlayerId || null
        })),
        animals: sim.animals.filter(a => a.alive).map(a => ({
            id: a.id, x: Math.round(a.x), y: Math.round(a.y), r: a.r,
            hp: Math.round(a.hp), maxHp: a.maxHp, angle: Number(a.angle.toFixed(2)),
            h: a.isInHole ? 1 : 0, cr: a.crippled ? 1 : 0, run: a.run ? 1 : 0, dig: a.digging ? 1 : 0
        }))
    });

    // Pássaros e peixes só vão para quem está perto (rede leve)
    sim.getWildlifeFor = (p, raio = 1300) => {
        const px = p ? p.x : 0, py = p ? p.y : 0;
        const perto = (e) => Math.abs(e.x - px) < raio && Math.abs(e.y - py) < raio;
        return {
            birds: sim.birds.filter(b => b.active && perto(b)).map(b => ({
                id: b.id, x: Math.round(b.x), y: Math.round(b.y), a: Number(b.angle.toFixed(2)),
                rs: b.resting ? 1 : 0, sp: Number(b.speed.toFixed(2)), ms: Number(b.maxSpeed.toFixed(2)), hp: b.hp
            })),
            fish: sim.fish.filter(f => f.alive && perto(f)).map(f => ({
                id: f.id, x: Math.round(f.x), y: Math.round(f.y), a: Number(f.angle.toFixed(2)),
                b: f.isBoosting ? 1 : 0, p: f.hookedBy ? 1 : 0, c: f.color, pl: f.pele, fm: f.forma || 0
            }))
        };
    };

    // Dados estáticos/lentos que o cliente precisa ao entrar
    sim.getWorldExtras = () => ({
        tocas: sim.tocas,
        plantations: Object.values(sim.plantations).map(plantacaoPublica)
    });

    return sim;
}