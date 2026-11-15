import express from "express";
import { Server } from "socket.io";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const rootPath = path.join(__dirname, "../");
app.use(express.static(rootPath));

const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

const MAP = 26000;
const DAY_DURATION = 300;
const NIGHT_DURATION = 240;
const BLOOD_MOON_CHANCE = 0.10;
const BLOOD_MOON_DURATION = 8 * 60;
const SAFE_SPAWN_DIST = 1200;
const ZOMBIE_SPREAD_DIST = 150;

const LUAS_META = [
    { id: "new",     peso: 14, minDia: 2, spawn: 1.15, hp: 1,   vel: 1 },
    { id: "full",    peso: 22, minDia: 1, spawn: 1,    hp: 1,   vel: 1 },
    { id: "super",   peso: 7,  minDia: 2, spawn: 1.1,  hp: 1.2, vel: 1.08 },
    { id: "harvest", peso: 8,  minDia: 1, spawn: 1,    hp: 1,   vel: 1 },
    { id: "hunter",  peso: 8,  minDia: 1, spawn: 1.2,  hp: 1,   vel: 1 },
    { id: "wolf",    peso: 9,  minDia: 2, spawn: 1.3,  hp: 1,   vel: 1.12 },
    { id: "cold",    peso: 9,  minDia: 2, spawn: 1,    hp: 1,   vel: 1 },
    { id: "black",   peso: 4,  minDia: 4, spawn: 1.5,  hp: 1.2, vel: 1.05 },
    { id: "blue",    peso: 5,  minDia: 1, spawn: 0.8,  hp: 0.85,vel: 1 }
];

const circularRiver = { x: MAP / 2, y: MAP / 2, r: 1500 };
const riverRect = { x: 0, y: MAP / 2 - 300, w: MAP, h: 600 };
const M_RADIUS = 1875;
const mountains = [
    { x: M_RADIUS, y: M_RADIUS, r: M_RADIUS },
    { x: MAP - M_RADIUS, y: M_RADIUS, r: M_RADIUS },
    { x: M_RADIUS, y: MAP - M_RADIUS, r: M_RADIUS },
    { x: MAP - M_RADIUS, y: MAP - M_RADIUS, r: M_RADIUS }
];

function isInRiver(x, y) {
    if (x > riverRect.x && x < riverRect.x + riverRect.w && y > riverRect.y && y < riverRect.y + riverRect.h) return true;
    if (Math.hypot(x - circularRiver.x, y - circularRiver.y) < circularRiver.r) return true;
    return false;
}

function inMountain(x, y, pad = 20) {
    return mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r + pad);
}

// Filtro de nomes e chat no servidor
const PALAVRAS_PROIBIDAS = [
    "porra", "caralho", "cacete", "buceta", "xoxota", "xereca", "pussy",
    "puta", "puto", "vadia", "vagabunda", "vagabundo", "piranha", "rapariga",
    "cuzao", "cuzão", "foda", "foder", "fudido", "fuder", "fuck", "bitch",
    "shit", "dick", "cock", "penis", "pinto", "rola", "piroca", "pau",
    "boquete", "punheta", "siririca", "gozar", "porn", "sex", "nude",
    "viado", "bicha", "boiola", "sapatona", "traveco",
    "nigger", "nigga", "macaco", "preto imundo", "nazis", "hitler",
    "arrombado", "desgraca", "corno", "otario", "imbecil", "fdp", "pqp", "vsf", "kct"
];

function normalizarFiltro(t) {
    return String(t || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e")
        .replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t")
        .replace(/@/g, "a").replace(/\$/g, "s")
        .replace(/[^a-z]/g, "")
        .replace(/(.)\1{2,}/g, "$1$1");
}

function temPalavraProibida(texto) {
    const norm = normalizarFiltro(texto);
    return PALAVRAS_PROIBIDAS.some(p => {
        const pn = normalizarFiltro(p);
        return pn.length >= 3 && norm.includes(pn);
    });
}

function sanitizarNomeServidor(raw) {
    const limpo = String(raw || "")
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 16);
    if (!limpo) return "Zumi.io";
    return temPalavraProibida(limpo) ? "Zumi.io" : limpo;
}

function sanitizarChatServidor(raw) {
    const limpo = String(raw || "")
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);
    if (!limpo) return "";
    return temPalavraProibida(limpo) ? "***" : limpo;
}

const rooms = {};

function sortearLuaDaNoite(dayCount) {
    const pool = LUAS_META.filter(l => dayCount >= l.minDia);
    let total = 0;
    pool.forEach(l => total += l.peso);
    let r = Math.random() * total;
    for (const l of pool) {
        r -= l.peso;
        if (r <= 0) return l;
    }
    return pool[pool.length - 1];
}

function acharSpawnLivre() {
    for (let i = 0; i < 80; i++) {
        const x = Math.random() * MAP;
        const y = Math.random() * MAP;
        if (!isInRiver(x, y) && !inMountain(x, y, 40)) return { x, y };
    }
    return { x: 13000, y: 10000 };
}

function criarCoelho(room) {
    const pos = acharSpawnLivre();
    room.animals.push({
        id: "r_" + (room.nextEntityId++),
        x: pos.x, y: pos.y, r: 15,
        hp: 160, maxHp: 160, alive: true,
        stamina: 100, isExhausted: false,
        angle: Math.random() * Math.PI * 2,
        timer: 2 + Math.random() * 4
    });
}

function criarOnca(room) {
    const pos = acharSpawnLivre();
    room.jaguars.push({
        id: "j_" + (room.nextEntityId++),
        x: pos.x, y: pos.y, r: 25,
        hp: 750, maxHp: 750, alive: true,
        angle: Math.random() * Math.PI * 2,
        speed: 4.05,
        estado: "vadiando",
        timer: 3 + Math.random() * 5,
        lastDash: Date.now(),
        dashEndTime: 0,
        isDashing: false,
        biteCooldown: 0
    });
}

function criarZumbi(room, type = "normal") {
    if (room.zombies.length >= 45) return;
    const vivos = Object.values(room.players).filter(p => !p.dead);
    if (vivos.length === 0) return;

    const ancora = vivos[Math.floor(Math.random() * vivos.length)];
    let x, y, ok = false;
    for (let t = 0; t < 40; t++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = SAFE_SPAWN_DIST + Math.random() * 600;
        x = Math.max(80, Math.min(MAP - 80, ancora.x + Math.cos(ang) * dist));
        y = Math.max(80, Math.min(MAP - 80, ancora.y + Math.sin(ang) * dist));
        const pertoDeAlguem = vivos.some(p => Math.hypot(x - p.x, y - p.y) < SAFE_SPAWN_DIST * 0.85);
        const pertoDeZumbi = room.zombies.some(z => Math.hypot(x - z.x, y - z.y) < ZOMBIE_SPREAD_DIST);
        if (!pertoDeAlguem && !pertoDeZumbi) { ok = true; break; }
    }
    if (!ok) return;

    const variant = Math.random() < 0.25 ? 0 : Math.floor(Math.random() * 7) + 1;
    if (type === "normal" && Math.random() < 0.25) type = "spitter";
    if (type === "normal") {
        const sorte = Math.random();
        if (room.dayCount >= 2 && sorte < 0.12) type = "bomber";
        else if (room.dayCount >= 3 && sorte < 0.22) type = "brute";
        else if (room.dayCount >= 2 && sorte < 0.34) type = "runner";
    }

    const moon = LUAS_META.find(l => l.id === room.currentMoonId);
    const hpMult = moon ? moon.hp : 1;
    const velMult = moon ? moon.vel : 1;

    let z = {
        id: "z_" + (room.nextEntityId++),
        x, y, r: 22,
        hp: room.isBloodMoon ? 300 : 150,
        maxHp: room.isBloodMoon ? 300 : 150,
        speed: room.isBloodMoon ? 3.3 : 2.3,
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
        wanderAng: 0,
        wanderTimer: 0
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
    room.zombies.push(z);
}

function getRoom(serverId = "brasil") {
    const id = String(serverId || "brasil").toLowerCase();
    if (!rooms[id]) {
        const room = {
            id,
            seed: Math.floor(100000 + Math.random() * 899999),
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
            lastTick: Date.now()
        };
        for (let i = 0; i < 30; i++) criarCoelho(room);
        for (let i = 0; i < 10; i++) criarOnca(room);
        rooms[id] = room;
        console.log(`🌍 Sala "${id}" criada com seed:`, room.seed);
    }
    return rooms[id];
}

getRoom("brasil");

function explodirZumbiServidor(room, z) {
    if (z.exploded) return;
    z.exploded = true;
    const R = 140;
    io.to(room.id).emit("zombie-exploded", { id: z.id, x: z.x, y: z.y, r: R });

    // Dano nos jogadores próximos
    Object.entries(room.players).forEach(([pid, p]) => {
        if (p.dead) return;
        const dp = Math.hypot(p.x - z.x, p.y - z.y);
        if (dp < R + 20) {
            const f = 1 - Math.min(1, dp / (R + 20));
            const dmg = 10 + 30 * f;
            const sock = io.sockets.sockets.get(pid);
            if (sock) sock.emit("take-damage", { damage: dmg, fromZombie: true });
        }
    });

    // Dano em outros zumbis
    room.zombies.forEach(o => {
        if (o === z || !o.active) return;
        const dz = Math.hypot(o.x - z.x, o.y - z.y);
        if (dz < R) {
            o.hp -= 70 * (1 - dz / R);
            if (o.hp <= 0) o.active = false;
        }
    });

    // Dano em estruturas
    Object.values(room.structures).forEach(res => {
        if (!["wall_wood", "campfire", "cabin", "bed", "chest"].includes(res.type)) return;
        const dr = Math.hypot(res.x - z.x, res.y - z.y);
        if (dr < R) {
            res.hp -= 20 + 80 * (1 - dr / R);
            if (res.hp <= 0) {
                delete room.structures[res.id];
                io.to(room.id).emit("structure-destroyed", { id: res.id });
            } else {
                io.to(room.id).emit("structure-damaged", { id: res.id, hp: res.hp });
            }
        }
    });
}

function emitirWorldState(room) {
    io.to(room.id).emit("world-state", {
        worldTime: room.worldTime,
        isDay: room.isDay,
        dayCount: room.dayCount,
        isBloodMoon: room.isBloodMoon,
        currentMoonId: room.currentMoonId,
        weather: room.weather
    });
}

io.on("connection", (socket) => {
    console.log("NOVA CONEXÃO:", socket.id);

    socket.on("join-server", (data = {}) => {
        const room = getRoom(data.serverId || "brasil");
        const nomeSeguro = sanitizarNomeServidor(data.name);

        if (socket.data.roomId && socket.data.roomId !== room.id) {
            const oldRoom = rooms[socket.data.roomId];
            if (oldRoom) {
                delete oldRoom.players[socket.id];
                socket.to(oldRoom.id).emit("player-disconnected", socket.id);
            }
            socket.leave(socket.data.roomId);
        }

        socket.data.roomId = room.id;
        socket.join(room.id);

        room.players[socket.id] = {
            x: 13000,
            y: 10500,
            angle: 0,
            weapon: 0,
            accessory: null,
            attacking: false,
            attackProgress: 0,
            hp: 100,
            maxHp: 100,
            dead: false,
            hidden: false,
            inCabin: false,
            daysSurvived: 1,
            kills: 0,
            name: nomeSeguro
        };

        socket.emit("world-init", {
            serverId: room.id,
            seed: room.seed,
            worldTime: room.worldTime,
            isDay: room.isDay,
            dayCount: room.dayCount,
            isBloodMoon: room.isBloodMoon,
            currentMoonId: room.currentMoonId,
            weather: room.weather,
            structures: Object.values(room.structures),
            destroyedResources: Object.keys(room.destroyedResources).map(Number),
            pickedBushes: Object.keys(room.pickedBushes).map(Number),
            entities: {
                zombies: room.zombies,
                jaguars: room.jaguars,
                animals: room.animals
            }
        });

        console.log(`🟢 ${nomeSeguro} (${socket.id}) entrou em [${room.id}]`);
    });

    socket.on("player-movement", (data) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id] || !data) return;

        const p = room.players[socket.id];
        p.x = data.x;
        p.y = data.y;
        p.angle = data.angle;
        p.weapon = data.weapon || 0;
        p.accessory = data.accessory || null;
        p.attacking = data.attacking || false;
        p.attackProgress = data.attackProgress || 0;
        p.hp = data.hp ?? p.hp;
        p.maxHp = data.maxHp ?? p.maxHp;
        p.dead = data.dead || false;
        p.hidden = data.hidden || false;
        p.inCabin = data.inCabin || false;
        if (data.daysSurvived !== undefined) p.daysSurvived = data.daysSurvived;
        if (data.kills !== undefined) p.kills = data.kills;
        if (data.name !== undefined) p.name = sanitizarNomeServidor(data.name);
    });

    socket.on("pvp-hit", (data) => {
        const room = rooms[socket.data.roomId];
        if (!room || !data?.targetId) return;

        const target = io.sockets.sockets.get(data.targetId);
        if (target && room.players[data.targetId]) {
            target.emit("take-damage", {
                damage: data.damage,
                attackerId: socket.id
            });
        }
    });

    socket.on("shoot-arrow", (arrow) => {
        const room = rooms[socket.data.roomId];
        if (!room || !arrow) return;
        socket.to(room.id).emit("arrow-shot", { ...arrow, shooterId: socket.id });
    });

    socket.on("player-died", () => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;

        room.players[socket.id].dead = true;
        room.players[socket.id].hp = 0;
        io.to(room.id).emit("player-eliminated", socket.id);
    });

    // 💬 CHAT RÁPIDO
    socket.on("chat-message", (data) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;
        const text = sanitizarChatServidor(data?.text);
        if (!text) return;
        io.to(room.id).emit("chat-message", {
            id: socket.id,
            name: room.players[socket.id].name || "Zumi.io",
            text
        });
    });

    // 🧱 CONSTRUÇÕES
    socket.on("place-structure", (obj) => {
        const room = rooms[socket.data.roomId];
        if (!room || !obj || !obj.id || !obj.type) return;

        room.structures[obj.id] = { ...obj, ownerId: obj.ownerId || socket.id };
        socket.to(room.id).emit("structure-placed", room.structures[obj.id]);
    });

    socket.on("update-structure-color", ({ id, color }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.structures[id]) return;
        room.structures[id].color = color;
        socket.to(room.id).emit("structure-updated", { id, color });
    });

    socket.on("chest-update", ({ id, slots }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.structures[id]) return;
        room.structures[id].slots = slots;
        socket.to(room.id).emit("chest-updated", { id, slots });
    });

    socket.on("damage-structure", ({ id, hp }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.structures[id]) return;
        room.structures[id].hp = hp;
        socket.to(room.id).emit("structure-damaged", { id, hp });
    });

    socket.on("destroy-structure", ({ id }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.structures[id]) return;
        delete room.structures[id];
        socket.to(room.id).emit("structure-destroyed", { id });
    });

    // 🌲 RECURSOS E ARBUSTOS
    socket.on("damage-resource", ({ mapIdx, hp }) => {
        const room = rooms[socket.data.roomId];
        if (!room || mapIdx === undefined) return;
        socket.to(room.id).emit("resource-damaged", { mapIdx, hp });
    });

    socket.on("destroy-resource", ({ mapIdx, type }) => {
        const room = rooms[socket.data.roomId];
        if (!room || mapIdx === undefined) return;
        const tempoMs = type === "gold" ? 180000 : 120000;
        room.destroyedResources[mapIdx] = { respawnAt: Date.now() + tempoMs, type };
        socket.to(room.id).emit("resource-destroyed", { mapIdx });
    });

    socket.on("pick-bush", ({ bushIdx }) => {
        const room = rooms[socket.data.roomId];
        if (!room || bushIdx === undefined) return;
        room.pickedBushes[bushIdx] = { respawnAt: Date.now() + 120000 };
        socket.to(room.id).emit("bush-picked", { bushIdx });
    });

    // 🧟 DANO EM ZUMBIS / ONÇAS / COELHOS DO SERVIDOR
    socket.on("entity-hit", ({ kind, id, damage }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !damage) return;

        let list = kind === "zombie" ? room.zombies : kind === "jaguar" ? room.jaguars : room.animals;
        const ent = list.find(e => e.id === id && (kind === "zombie" ? e.active : e.alive));
        if (!ent) return;

        ent.hp -= damage;
        if (ent.hp <= 0) {
            ent.hp = 0;
            if (kind === "zombie") ent.active = false;
            else ent.alive = false;

            if (kind === "zombie" && ent.type === "bomber" && !ent.exploded) {
                explodirZumbiServidor(room, ent);
            }
            io.to(room.id).emit("entity-killed", { kind, id, killerId: socket.id, x: ent.x, y: ent.y });
        }
    });

    socket.on("disconnect", () => {
        console.log("JOGADOR SAIU:", socket.id);
        const room = rooms[socket.data.roomId];
        if (room) {
            delete room.players[socket.id];
            io.to(room.id).emit("player-disconnected", socket.id);
        }
    });
});

// Envia posições dos jogadores a cada 30ms
setInterval(() => {
    Object.values(rooms).forEach((room) => {
        if (Object.keys(room.players).length > 0) {
            io.to(room.id).emit("players-update", room.players);
        }
    });
}, 30);

// Tick de 1 segundo: Relógio Dia/Noite, Lua, Clima, Raios e Respawns
setInterval(() => {
    const agora = Date.now();
    Object.values(rooms).forEach((room) => {
        // Respawn de recursos e arbustos
        for (const [idx, info] of Object.entries(room.destroyedResources)) {
            if (agora >= info.respawnAt) {
                delete room.destroyedResources[idx];
                io.to(room.id).emit("resource-respawned", { mapIdx: Number(idx) });
            }
        }
        for (const [idx, info] of Object.entries(room.pickedBushes)) {
            if (agora >= info.respawnAt) {
                delete room.pickedBushes[idx];
                io.to(room.id).emit("bush-respawned", { bushIdx: Number(idx) });
            }
        }

        const temJogadores = Object.keys(room.players).length > 0;
        if (!temJogadores) return;

        // Relógio do mundo
        room.worldTime++;
        if (room.isDay && room.worldTime >= DAY_DURATION) {
            room.isDay = false;
            room.worldTime = 0;
            room.zombieSpawnTimer = 0;

            if (room.dayCount >= 5 && Math.random() < BLOOD_MOON_CHANCE) {
                room.isBloodMoon = true;
                room.bloodMoonTimer = 0;
                room.currentMoonId = null;
                for (let i = 0; i < 3; i++) criarZumbi(room, "blood");
            } else {
                room.isBloodMoon = false;
                const lua = sortearLuaDaNoite(room.dayCount);
                room.currentMoonId = lua.id;
            }

            const moon = LUAS_META.find(l => l.id === room.currentMoonId);
            const spawnMult = moon ? moon.spawn : 1;
            const qtdInvasao = Math.max(1, Math.round((room.isBloodMoon ? 12 : 5) * spawnMult));
            for (let i = 0; i < qtdInvasao; i++) criarZumbi(room, "normal");
        } else if (!room.isDay && room.worldTime >= NIGHT_DURATION) {
            room.isDay = true;
            room.worldTime = 0;
            room.dayCount++;
            room.isBloodMoon = false;
            room.currentMoonId = null;
            room.zombieSpawnTimer = 0;
        }

        // Clima sincronizado
        room.weatherTimer--;
        if (room.weatherTimer <= 0) {
            if (room.weather === "clear") {
                room.weather = Math.random() < 0.45 ? "cloudy" : "clear";
                room.weatherTimer = 90 + Math.random() * 90;
            } else if (room.weather === "cloudy") {
                if (room.dayCount === 1) room.weather = Math.random() < 0.5 ? "clear" : "cloudy";
                else {
                    const r = Math.random();
                    room.weather = r < 0.35 ? "clear" : r < 0.75 ? "rain" : "storm";
                }
                room.weatherTimer = 80 + Math.random() * 80;
            } else if (room.weather === "rain") {
                room.weather = Math.random() < 0.35 ? "storm" : "cloudy";
                room.weatherTimer = 70 + Math.random() * 70;
            } else {
                room.weather = "rain";
                room.weatherTimer = 60 + Math.random() * 60;
            }
        }

        if (room.weather === "storm" && agora >= room.nextLightningAt) {
            room.nextLightningAt = agora + 5000 + Math.random() * 7000;
            const vivos = Object.values(room.players).filter(p => !p.dead);
            if (vivos.length > 0) {
                const alvo = vivos[Math.floor(Math.random() * vivos.length)];
                const rx = Math.random() < 0.04 ? alvo.x + (Math.random() - 0.5) * 60 : alvo.x + (Math.random() - 0.5) * 900;
                const ry = Math.random() < 0.04 ? alvo.y + (Math.random() - 0.5) * 60 : alvo.y + (Math.random() - 0.5) * 700;
                io.to(room.id).emit("weather-lightning", { x: rx, y: ry });
            }
        }

        // Spawn periódico de zumbis à noite
        if (!room.isDay) {
            room.zombieSpawnTimer++;
            if (room.isBloodMoon) {
                room.bloodMoonTimer++;
                if (room.bloodMoonTimer >= BLOOD_MOON_DURATION) room.isBloodMoon = false;
            }
            if (room.zombieSpawnTimer >= 45) {
                const moon = LUAS_META.find(l => l.id === room.currentMoonId);
                const spawnMult = moon ? moon.spawn : 1;
                const normalCount = Math.round((room.isBloodMoon ? 12 : 4) * spawnMult);
                const bloodCount = room.isBloodMoon ? 2 : 0;
                for (let i = 0; i < normalCount; i++) criarZumbi(room, "normal");
                for (let i = 0; i < bloodCount; i++) criarZumbi(room, "blood");
                room.zombieSpawnTimer = 0;
            }
        }

        // Respawn de coelhos e onças
        room.animals = room.animals.filter(a => a.alive);
        if (room.animals.length < 15) criarCoelho(room);

        room.jaguars = room.jaguars.filter(j => j.alive);
        if (room.jaguars.length < 5 && Math.random() < 0.15) criarOnca(room);

        emitirWorldState(room);
    });
}, 1000);

// Tick de 50ms (20Hz): IA leve de Zumbis, Onças e Coelhos
setInterval(() => {
    const agora = Date.now();
    Object.values(rooms).forEach((room) => {
        const dt = Math.min((agora - room.lastTick) / 16.67, 4.0);
        room.lastTick = agora;

        const vivos = Object.entries(room.players).filter(([, p]) => !p.dead);
        if (vivos.length === 0) return;

        const estruturasSolidas = Object.values(room.structures);
        const solBloqueado = (room.weather === "cloudy" || room.weather === "rain" || room.weather === "storm");

        // 1) ZUMBIS
        room.zombies.forEach(z => {
            if (!z.active) return;

            let alvoPid = vivos[0][0], alvoP = vivos[0][1];
            let dist = Math.hypot(alvoP.x - z.x, alvoP.y - z.y);
            for (let i = 1; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - z.x, vivos[i][1].y - z.y);
                if (d2 < dist) { dist = d2; alvoPid = vivos[i][0]; alvoP = vivos[i][1]; }
            }

            if (room.isDay && dist > 2200) { z.active = false; z.noExplode = true; return; }
            if (z.atkCooldown > 0) z.atkCooldown -= dt;

            let alvoX = alvoP.x, alvoY = alvoP.y;
            if (alvoP.inCabin && z.type !== "blood") {
                if (z.wanderTimer <= 0) {
                    z.wanderAng = Math.random() * Math.PI * 2;
                    z.wanderTimer = 120 + Math.random() * 120;
                }
                z.wanderTimer -= dt;
                alvoX = z.x + Math.cos(z.wanderAng) * 600;
                alvoY = z.y + Math.sin(z.wanderAng) * 600;
            } else if (z.isSaboteur && dist > 110) {
                const estPerto = estruturasSolidas.find(r =>
                    ["wall_wood", "campfire", "cabin", "bed", "chest"].includes(r.type) &&
                    Math.hypot(z.x - r.x, z.y - r.y) < 350
                );
                if (estPerto) { alvoX = estPerto.x; alvoY = estPerto.y; }
            }

            const inWater = isInRiver(z.x, z.y);
            const speedZ = inWater ? z.speed / 2 : z.speed;
            const isBurning = room.isDay && !inWater && !solBloqueado;

            if (isBurning) {
                z.hp -= (room.weather === "rain" || room.weather === "storm" ? 0.25 : 0.8) * dt;
                if (z.hp <= 0) { z.active = false; z.noExplode = true; return; }
                z.angle = (z.rainBehavior === "flee" || !(room.weather === "rain" || room.weather === "storm"))
                    ? Math.atan2(z.y - alvoP.y, z.x - alvoP.x)
                    : Math.atan2(alvoY - z.y, alvoX - z.x);
            } else {
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            }

            const distAlvo = Math.hypot(alvoX - z.x, alvoY - z.y);
            const spitterParado = (z.type === "spitter" && distAlvo < 420 && !isBurning);
            if (!spitterParado) {
                z.x += Math.cos(z.angle) * speedZ * dt;
                z.y += Math.sin(z.angle) * speedZ * dt;
            }
            if (z.attackProgress > 0) z.attackProgress = Math.max(0, z.attackProgress - 0.05 * dt);

            if (spitterParado) {
                if (z.spitTimer > 0) z.spitTimer -= dt;
                else {
                    io.to(room.id).emit("zombie-spit", {
                        x: z.x, y: z.y,
                        vx: Math.cos(z.angle) * 8.5,
                        vy: Math.sin(z.angle) * 8.5,
                        damage: 12
                    });
                    z.attackProgress = 1.0;
                    z.spitTimer = 110 + Math.random() * 60;
                }
            }

            // Colisão com estruturas
            for (const res of estruturasSolidas) {
                if (!room.structures[res.id]) continue;
                if (["base_marker", "cabin", "bed", "loot_bag"].includes(res.type)) {
                    if ((res.type === "cabin" || res.type === "bed") && z.isSaboteur && z.atkCooldown <= 0 &&
                        Math.hypot(z.x - res.x, z.y - res.y) < (res.r || 30) + z.r) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (res.hp <= 0) {
                            delete room.structures[res.id];
                            io.to(room.id).emit("structure-destroyed", { id: res.id });
                        } else {
                            io.to(room.id).emit("structure-damaged", { id: res.id, hp: res.hp });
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
                    if (["wall_wood", "campfire", "chest"].includes(res.type) && z.atkCooldown <= 0) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (res.hp <= 0) {
                            delete room.structures[res.id];
                            io.to(room.id).emit("structure-destroyed", { id: res.id });
                        } else {
                            io.to(room.id).emit("structure-damaged", { id: res.id, hp: res.hp });
                        }
                    }
                }
            }

            if (z.type === "bomber" && !isBurning) {
                if (z.fuse < 0 && dist < 80 && !alvoP.inCabin) z.fuse = 55;
                if (z.fuse >= 0) {
                    z.fuse -= dt;
                    if (z.fuse <= 0) { z.hp = 0; z.active = false; }
                }
            }

            if (z.type !== "bomber" && !(alvoP.inCabin && z.type !== "blood") && dist < 20 + z.r && z.atkCooldown <= 0) {
                z.attackProgress = 1.0;
                z.atkCooldown = (z.type === "brute") ? 80 : 60;
                const dmg = (z.type === "blood") ? 12 : (z.type === "brute") ? 16 : (z.type === "runner") ? 3.5 : 5;
                const sock = io.sockets.sockets.get(alvoPid);
                if (sock) sock.emit("take-damage", { damage: dmg, fromZombie: true });
            }

            z.x = Math.max(z.r, Math.min(MAP - z.r, z.x));
            z.y = Math.max(z.r, Math.min(MAP - z.r, z.y));
        });

        room.zombies.forEach(z => {
            if (!z.active && z.type === "bomber" && !z.exploded && !z.noExplode) {
                explodirZumbiServidor(room, z);
            }
        });
        room.zombies = room.zombies.filter(z => z.active);

        // 2) ONÇAS
        room.jaguars.forEach(j => {
            if (!j.alive) return;
            if (j.biteCooldown > 0) j.biteCooldown -= dt;

            let alvoPid = vivos[0][0], alvoP = vivos[0][1];
            let dist = Math.hypot(alvoP.x - j.x, alvoP.y - j.y);
            for (let i = 1; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - j.x, vivos[i][1].y - j.y);
                if (d2 < dist) { dist = d2; alvoPid = vivos[i][0]; alvoP = vivos[i][1]; }
            }

            const podeVer = !alvoP.inCabin && (!alvoP.hidden || dist < 80);
            let moveSpeed = 2.5;
            if (dist < 500 && podeVer) {
                j.estado = "cacando";
                j.angle = Math.atan2(alvoP.y - j.y, alvoP.x - j.x);
                if (agora - j.lastDash > 2000 && !j.isDashing) {
                    j.isDashing = true; j.lastDash = agora; j.dashEndTime = agora + 400;
                }
                if (j.isDashing && agora > j.dashEndTime) j.isDashing = false;
                moveSpeed = j.isDashing ? j.speed * 1.8 : j.speed;

                if (dist < j.r + 20 && j.biteCooldown <= 0) {
                    j.biteCooldown = 45;
                    j.isDashing = false;
                    j.lastDash = agora;
                    const sock = io.sockets.sockets.get(alvoPid);
                    if (sock) {
                        sock.emit("take-damage", {
                            damage: 12,
                            knockAngle: Math.atan2(alvoP.y - j.y, alvoP.x - j.x)
                        });
                    }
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
            if (dist > 10 || j.estado === "vadiando") {
                j.x += Math.cos(j.angle) * moveSpeed * dt;
                j.y += Math.sin(j.angle) * moveSpeed * dt;
            }
            if (j.x <= j.r || j.x >= MAP - j.r || j.y <= j.r || j.y >= MAP - j.r) {
                j.x = Math.max(j.r, Math.min(MAP - j.r, j.x));
                j.y = Math.max(j.r, Math.min(MAP - j.r, j.y));
                j.angle = Math.atan2(MAP / 2 - j.y, MAP / 2 - j.x);
            }
        });

        // 3) COELHOS
        room.animals.forEach(a => {
            if (!a.alive) return;
            let alvoP = vivos[0][1];
            let dist = Math.hypot(alvoP.x - a.x, alvoP.y - a.y);
            for (let i = 1; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - a.x, vivos[i][1].y - a.y);
                if (d2 < dist) { dist = d2; alvoP = vivos[i][1]; }
            }

            let spd = 2.4;
            if (dist < 300) {
                a.angle = Math.atan2(a.y - alvoP.y, a.x - alvoP.x);
                if (a.stamina > 0 && !a.isExhausted) {
                    spd = 6.0;
                    a.stamina -= 1.35 * dt;
                    if (a.stamina <= 0) a.isExhausted = true;
                } else {
                    spd = 1.8;
                }
            } else {
                a.stamina = Math.min(100, a.stamina + 0.4 * dt);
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
            if (a.x <= a.r || a.x >= MAP - a.r || a.y <= a.r || a.y >= MAP - a.r) {
                a.x = Math.max(a.r, Math.min(MAP - a.r, a.x));
                a.y = Math.max(a.r, Math.min(MAP - a.r, a.y));
                a.angle = Math.atan2(MAP / 2 - a.y, MAP / 2 - a.x);
            }
        });

        io.to(room.id).emit("entities-update", {
            zombies: room.zombies.map(z => ({
                id: z.id, x: Math.round(z.x), y: Math.round(z.y), r: z.r,
                hp: Math.round(z.hp), maxHp: z.maxHp, angle: Number(z.angle.toFixed(2)),
                type: z.type, clothesVariant: z.clothesVariant,
                attackProgress: Number(z.attackProgress.toFixed(2)), fuse: z.fuse
            })),
            jaguars: room.jaguars.map(j => ({
                id: j.id, x: Math.round(j.x), y: Math.round(j.y), r: j.r,
                hp: Math.round(j.hp), maxHp: j.maxHp, angle: Number(j.angle.toFixed(2)),
                estado: j.estado, isDashing: j.isDashing
            })),
            animals: room.animals.map(a => ({
                id: a.id, x: Math.round(a.x), y: Math.round(a.y), r: a.r,
                hp: Math.round(a.hp), maxHp: a.maxHp, angle: Number(a.angle.toFixed(2))
            }))
        });
    });
}, 50);

const PORT = process.env.PORT || 3001;
server.listen(PORT, "0.0.0.0", () => {
    console.log("=================================");
    console.log(" ZUMI.IO MULTIPLAYER ONLINE");
    console.log(" Porta:", PORT);
    console.log("=================================");
});