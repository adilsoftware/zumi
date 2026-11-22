import express from "express";
import { Server } from "socket.io";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const distPath = path.join(__dirname, "../dist");
app.use(express.static(distPath));

const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

const MAP = 26000;
const DAY_DURATION = 300;
const NIGHT_DURATION = 240;
const BLOOD_MOON_CHANCE = 0.10;
const BLOOD_MOON_DURATION = 8 * 60;
const SAFE_SPAWN_DIST = 1875;
const ZOMBIE_SPREAD_DIST = 150;
const MAX_PLAYERS_PER_ROOM = 50;
const SAND_WIDTH = 450;

function isInSand(x, y) {
    if (isInRiver(x, y)) return false;
    if (y > (riverRect.y - SAND_WIDTH) && y < (riverRect.y + riverRect.h + SAND_WIDTH)) return true;
    if (Math.hypot(x - circularRiver.x, y - circularRiver.y) < circularRiver.r + SAND_WIDTH) return true;
    return false;
}

function hashSeedSrv(seed) {
    const str = String(seed ?? "brasil");
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function criarPRNGSrv(seed) {
    let a = typeof seed === "number" ? (seed >>> 0) : hashSeedSrv(seed);
    if (a === 0) a = 123456789;
    return function rng() {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function gridInsert(grid, obj) {
    const cx = Math.floor(obj.x / 250);
    const cy = Math.floor(obj.y / 250);
    const key = `${cx},${cy}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(obj);
}

function gridNearby(grid, x, y) {
    const res = [];
    const cx = Math.floor(x / 250);
    const cy = Math.floor(y / 250);
    for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
            const lista = grid.get(`${cx + i},${cy + j}`);
            if (lista) for (let k = 0; k < lista.length; k++) res.push(lista[k]);
        }
    }
    return res;
}

function gerarObstaculosDaSala(seed) {
    const rng = criarPRNGSrv(seed);
    const obsGrid = new Map();
    const tempGrid = new Map();
    const mGold = [[], [], [], []];
    const mStone = [[], [], [], []];
    const mIron = [[], [], [], []];
    
    mountains.forEach((m, mi) => {
        for (let i = 0; i < 25; i++) {
            const a = rng() * Math.PI * 2;
            const d = m.r * (0.4 + rng() * 0.5);
            const n1 = 6 + Math.floor(rng() * 5);
            for (let k = 0; k < n1; k++) rng();
            mGold[mi].push({ type: "gold", x: m.x + Math.cos(a) * d, y: m.y + Math.sin(a) * d, r: 25 });

            const a2 = rng() * Math.PI * 2;
            const d2 = m.r * (0.4 + rng() * 0.5);
            const n2 = 6 + Math.floor(rng() * 5);
            for (let k = 0; k < n2; k++) rng();
            mStone[mi].push({ type: "stone", x: m.x + Math.cos(a2) * d2, y: m.y + Math.sin(a2) * d2, r: 30 });
        }
    });
    mountains.forEach((m, mi) => {
      for (let i = 0; i < 18; i++) {
          const a3 = rng() * Math.PI * 2;
          const d3 = m.r * (0.4 + rng() * 0.5);
          const n3 = 6 + Math.floor(rng() * 5);
          for (let k = 0; k < n3; k++) rng();
          mIron[mi].push({ type: "iron", x: m.x + Math.cos(a3) * d3, y: m.y + Math.sin(a3) * d3, r: 27 });
      }
  });
    for (let i = 0; i < 150; i++) {
        rng(); rng();
        const numStalks = Math.floor(rng() * 3) + 1;
        for (let j = 0; j < numStalks; j++) { rng(); rng(); rng(); rng(); rng(); }
        rng();
    }

    let mapIdx = 0;
    for (let mi = 0; mi < 4; mi++) {
      mGold[mi].forEach(r => { r.mapIdx = mapIdx++; gridInsert(obsGrid, r); });
      mStone[mi].forEach(r => { r.mapIdx = mapIdx++; gridInsert(obsGrid, r); });
      mIron[mi].forEach(r => { r.mapIdx = mapIdx++; gridInsert(obsGrid, r); });
  }

    for (let i = 0; i < 9500; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        const inM = mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r);
        let tooClose = false;
        const perto = gridNearby(tempGrid, x, y);
        for (let k = 0; k < perto.length; k++) {
            const p = perto[k];
            if (Math.hypot(x - p.x, y - p.y) < p.lim) { tooClose = true; break; }
        }
        if (!isInRiver(x, y) && !isInSand(x, y) && !inM && !tooClose) {
            if (rng() < 0.50) {
                const isLarge = rng() > 0.7;
                const tree = { type: "tree", x, y, r: isLarge ? 75 : 54, mapIdx: mapIdx++, lim: 160 };
                gridInsert(obsGrid, tree);
                gridInsert(tempGrid, tree);
            } else {
                rng();
                gridInsert(tempGrid, { x, y, lim: 140 });
            }
        }
    }

    const palmGrid = new Map();
    for (let i = 0; i < 2400; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        if (isInSand(x, y)) {
            const pertoP = gridNearby(palmGrid, x, y);
            if (!pertoP.some(p => Math.hypot(x - p.x, y - p.y) < 80)) {
                const palm = { type: "palm", x, y, r: 20, mapIdx: mapIdx++ };
                gridInsert(obsGrid, palm);
                gridInsert(palmGrid, palm);
            }
        }
    }

    return obsGrid;
}
const LUAS_META = [
    { id: "full",     peso: 18, minDia: 1, spawn: 1,    hp: 1,    vel: 1 },
    { id: "crescent", peso: 18, minDia: 1, spawn: 1,    hp: 1,    vel: 1 },
    { id: "waning",   peso: 18, minDia: 1, spawn: 1.05, hp: 1,    vel: 1 },
    { id: "new",      peso: 16, minDia: 1, spawn: 1,    hp: 1,    vel: 1 },
    { id: "harvest",  peso: 6,  minDia: 1, spawn: 1,    hp: 1,    vel: 1 },
    { id: "blue",     peso: 4,  minDia: 1, spawn: 0.8,  hp: 0.85, vel: 1 },
    { id: "super",    peso: 6,  minDia: 2, spawn: 1.1,  hp: 1.15, vel: 1.06 },
    { id: "hunter",   peso: 6,  minDia: 1, spawn: 1.15, hp: 1,    vel: 1 },
    { id: "wolf",     peso: 6,  minDia: 2, spawn: 1.25, hp: 1,    vel: 1.10 },
    { id: "cold",     peso: 6,  minDia: 2, spawn: 1,    hp: 1,    vel: 1 },
    { id: "black",    peso: 3,  minDia: 4, spawn: 1.25, hp: 1.10, vel: 1 }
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
        biteCooldown: 0,
        zBiteCooldown: 0,
        fleeing: false,
        panicChecked: false
    });
}

function acharPosSpawnZumbi(room, vivos) {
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
            const pertoDeZumbi = room.zombies.some(z => Math.hypot(x - z.x, y - z.y) < ZOMBIE_SPREAD_DIST);
            if (!pertoDeAlguem && !pertoDeZumbi) return { x, y };
        }
    }
    return null;
}

function criarBando(room, qtd) {
    const vivos = Object.values(room.players).filter(p => !p.dead);
    if (vivos.length === 0 || room.zombies.length >= 45) return;
    const centro = acharPosSpawnZumbi(room, vivos);
    if (!centro) return;
    for (let k = 0; k < qtd; k++) {
        const ang = Math.random() * Math.PI * 2;
        const d = k === 0 ? 0 : 50 + Math.random() * 90;
        const x = Math.max(80, Math.min(MAP - 80, centro.x + Math.cos(ang) * d));
        const y = Math.max(80, Math.min(MAP - 80, centro.y + Math.sin(ang) * d));
        if (isInRiver(x, y) || inMountain(x, y, 30)) continue;
        criarZumbi(room, "normal", { x, y });
    }
}

function spawnarZumbisEmBandos(room, total) {
    let restantes = total;
    while (restantes > 0) {
        const emBando = Math.random() < 0.70;
        const qtd = emBando ? 5 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
        criarBando(room, qtd);
        restantes -= qtd;
    }
}

function criarZumbi(room, type = "normal", forcedPos = null) {
    if (room.zombies.length >= 45) return;
    const vivos = Object.values(room.players).filter(p => !p.dead);
    if (vivos.length === 0) return;

    const pos = forcedPos || acharPosSpawnZumbi(room, vivos);
    if (!pos) return;
    const x = pos.x, y = pos.y;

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
    
    let mutation = null;
    if (type === "normal" && Math.random() < 0.12) mutation = "red_eyes";
    else if (type === "spitter" && Math.random() < 0.18) mutation = "radioactive";
    else if (type === "runner" && Math.random() < 0.10) mutation = "blue_dash";
    else if (type === "bomber" && Math.random() < 0.15) mutation = "toxic";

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
        bushIgnora: false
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
    room.zombies.push(z);
}

function getRoom(serverId = "brasil") {
    const id = String(serverId || "brasil").toLowerCase();
    if (!rooms[id]) {
        const room = {
            id,
            seed: Math.floor(100000 + Math.random() * 899999),
            players: {},
            clans: {}, // clanId -> { id, tag, name, ownerId, members: [socketId] }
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
            lastTick: Date.now(),
            emptySince: null,
            fireZones: [],
            toxicClouds: []
        };
        room.obsGrid = gerarObstaculosDaSala(room.seed);
        for (let i = 0; i < 30; i++) criarCoelho(room);
        for (let i = 0; i < 10; i++) criarOnca(room);
        rooms[id] = room;
        console.log(`🌍 Sala "${id}" criada com seed:`, room.seed);
    }
    rooms[id].emptySince = null;
    return rooms[id];
}
app.get("/api/servers", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    const info = {};
    ["brasil", "argentina", "eua", "europa", "japao"].forEach(id => {
        const r = rooms[id];
        info[id] = {
            players: r ? Object.keys(r.players).length : 0,
            max: MAX_PLAYERS_PER_ROOM
        };
    });
    res.json(info);
});
["brasil", "argentina", "eua", "europa", "japao"].forEach(id => getRoom(id));

function serializarClas(room) {
    return Object.values(room.clans).map(c => ({
        id: c.id,
        tag: c.tag,
        name: c.name,
        ownerId: c.ownerId,
        members: c.members.map(mid => ({
            id: mid,
            name: room.players[mid]?.name || "Zumi.io"
        })),
        requests: Object.values(c.requests || {})
    }));
}

function emitirClas(room) {
    io.to(room.id).emit("clans-update", serializarClas(room));
}

function removerDoClaAtual(room, socketId) {
    const p = room.players[socketId];
    if (!p || !p.clanId) return;
    const clan = room.clans[p.clanId];
    p.clanId = null;
    p.clanTag = "";
    if (!clan) return;

    clan.members = clan.members.filter(m => m !== socketId);
    if (clan.members.length === 0) {
        delete room.clans[clan.id];
    } else if (clan.ownerId === socketId) {
        clan.ownerId = clan.members[0];
    }
    emitirClas(room);
}
function limparPedidosDoJogador(room, socketId) {
    let mudou = false;
    Object.values(room.clans).forEach(c => {
        if (c.requests && c.requests[socketId]) {
            delete c.requests[socketId];
            mudou = true;
        }
    });
    return mudou;
}
function explodirZumbiServidor(room, z) {
    if (z.exploded) return;
    z.exploded = true;
    const R = 140;
    const isToxic = z.mutation === "toxic";
    io.to(room.id).emit("zombie-exploded", { id: z.id, x: z.x, y: z.y, r: R, toxic: isToxic });
    if (isToxic) {
        if (!room.toxicClouds) room.toxicClouds = [];
        room.toxicClouds.push({ x: z.x, y: z.y, r: R, expiresAt: Date.now() + 5000, nextTickAt: Date.now() + 1000 });
    }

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

    room.zombies.forEach(o => {
        if (o === z || !o.active) return;
        const dz = Math.hypot(o.x - z.x, o.y - z.y);
        if (dz < R) {
            o.hp -= 70 * (1 - dz / R);
            if (o.hp <= 0) o.active = false;
        }
    });

    Object.values(room.structures).forEach(res => {
        if (!["wall_wood", "gate_wood", "campfire", "cabin", "bed", "chest"].includes(res.type)) return;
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
        if (!room.players[socket.id] && Object.keys(room.players).length >= MAX_PLAYERS_PER_ROOM) {
            socket.emit("server-full", `Este servidor atingiu o limite de ${MAX_PLAYERS_PER_ROOM} jogadores! Escolha outra região.`);
            return;
        }
        const nomeSeguro = sanitizarNomeServidor(data.name);

        if (socket.data.roomId && socket.data.roomId !== room.id) {
            const oldRoom = rooms[socket.data.roomId];
            if (oldRoom) {
                removerDoClaAtual(oldRoom, socket.id);
                delete oldRoom.players[socket.id];
                socket.to(oldRoom.id).emit("player-disconnected", socket.id);
            }
            socket.leave(socket.data.roomId);
        }

        socket.data.roomId = room.id;
        socket.join(room.id);

        room.players[socket.id] = {
            x: 13000, y: 10500, angle: 0, weapon: 0, accessory: null,
            attacking: false, attackProgress: 0, hp: 100, maxHp: 100,
            dead: false, hidden: false, inCabin: false,
            daysSurvived: 1, kills: 0,
            clanId: null, clanTag: "",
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
            clans: serializarClas(room),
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
        const estavaNoMato = Boolean(p.hidden && !p.inCabin);
        p.x = data.x; p.y = data.y; p.angle = data.angle;
        p.weapon = data.weapon || 0;
        p.accessory = data.accessory || null;
        p.attacking = data.attacking || false;
        p.attackProgress = data.attackProgress || 0;
        p.hp = data.hp ?? p.hp;
        p.maxHp = data.maxHp ?? p.maxHp;
        p.dead = data.dead || false;
        p.hidden = data.hidden || false;
        p.inCabin = data.inCabin || false;
        if (p.hidden && !p.inCabin && !estavaNoMato) p.bushSession = (p.bushSession || 0) + 1;
        if (data.daysSurvived !== undefined) p.daysSurvived = data.daysSurvived;
        if (data.kills !== undefined) p.kills = data.kills;
        if (data.name !== undefined) p.name = sanitizarNomeServidor(data.name);
    });

    // 🛡️ CLÃS
    socket.on("create-clan", ({ tag, name } = {}) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;

        const tagLimpa = String(tag || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4);
        const nomeLimpo = String(name || "").replace(/[\u0000-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);

        if (tagLimpa.length < 2 || nomeLimpo.length < 2) {
            socket.emit("clan-error", "Tag e nome precisam ter pelo menos 2 caracteres.");
            return;
        }
        if (temPalavraProibida(tagLimpa) || temPalavraProibida(nomeLimpo)) {
            socket.emit("clan-error", "Nome ou tag de clã não permitido!");
            return;
        }
        const jaExiste = Object.values(room.clans).some(c => c.tag === tagLimpa || c.name.toLowerCase() === nomeLimpo.toLowerCase());
        if (jaExiste) {
            socket.emit("clan-error", "Já existe um clã com essa TAG ou nome nessa sala.");
            return;
        }

        removerDoClaAtual(room, socket.id);
        const clanId = "clan_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
        room.clans[clanId] = {
            id: clanId,
            tag: tagLimpa,
            name: nomeLimpo,
            ownerId: socket.id,
            members: [socket.id],
            requests: {}
        };
        room.players[socket.id].clanId = clanId;
        room.players[socket.id].clanTag = tagLimpa;
        emitirClas(room);
    });

    socket.on("join-clan", ({ clanId } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const clan = room?.clans[clanId];
        if (!room || !p || !clan) return;
        if (p.clanId === clanId) return;

        if (!clan.requests) clan.requests = {};
        if (clan.requests[socket.id]) {
            socket.emit("clan-error", "Você já enviou um pedido! Aguarde a resposta do líder.");
            return;
        }

        const agora = Date.now();
        if (!p.clanReqAt) p.clanReqAt = {};
        if (agora - (p.clanReqAt[clanId] || 0) < 15000) {
            const falta = Math.ceil((15000 - (agora - p.clanReqAt[clanId])) / 1000);
            socket.emit("clan-error", `Aguarde ${falta}s para pedir novamente a este clã.`);
            return;
        }

        p.clanReqAt[clanId] = agora;
        clan.requests[socket.id] = { id: socket.id, name: p.name || "Zumi.io" };

        io.to(clan.ownerId).emit("clan-join-request", {
            clanId: clan.id,
            requesterId: socket.id,
            requesterName: p.name || "Zumi.io"
        });
        emitirClas(room);
    });

    socket.on("respond-clan-request", ({ clanId, requesterId, accept } = {}) => {
        const room = rooms[socket.data.roomId];
        const clan = room?.clans[clanId];
        if (!room || !clan || clan.ownerId !== socket.id) return;
        if (!clan.requests || !clan.requests[requesterId]) return;

        delete clan.requests[requesterId];
        const alvo = room.players[requesterId];
        const tagNome = `[${clan.tag}] ${clan.name}`;

        if (accept && alvo) {
            limparPedidosDoJogador(room, requesterId);
            removerDoClaAtual(room, requesterId);
            if (!clan.members.includes(requesterId)) clan.members.push(requesterId);
            alvo.clanId = clan.id;
            alvo.clanTag = clan.tag;
            io.to(requesterId).emit("clan-request-result", { clanId, accepted: true, clanName: tagNome });
        } else if (alvo) {
            io.to(requesterId).emit("clan-request-result", { clanId, accepted: false, clanName: tagNome });
        }
        emitirClas(room);
    });

    socket.on("leave-clan", () => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;
        if (limparPedidosDoJogador(room, socket.id)) emitirClas(room);
        removerDoClaAtual(room, socket.id);
    });

    socket.on("pvp-hit", (data) => {
        const room = rooms[socket.data.roomId];
        if (!room || !data?.targetId) return;

        const attacker = room.players[socket.id];
        const targetPlayer = room.players[data.targetId];
        const target = io.sockets.sockets.get(data.targetId);

        if (attacker && targetPlayer && attacker.clanId && attacker.clanId === targetPlayer.clanId) {
            return; // 🛡️ Sem fogo amigo no mesmo clã!
        }

        if (target && targetPlayer) {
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

    socket.on("chat-message", (data) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;
        const text = sanitizarChatServidor(data?.text);
        if (!text) return;
        const p = room.players[socket.id];
        const nomeComTag = p.clanTag ? `[${p.clanTag}] ${p.name}` : (p.name || "Zumi.io");
        io.to(room.id).emit("chat-message", {
            id: socket.id,
            name: nomeComTag,
            text
        });
    });

    // 🧱 CONSTRUÇÕES
    socket.on("place-structure", (obj) => {
        const room = rooms[socket.data.roomId];
        if (!room || !obj || !obj.id || !obj.type) return;

        const p = room.players[socket.id];
        room.structures[obj.id] = {
            ...obj,
            ownerId: obj.ownerId || socket.id,
            clanId: obj.clanId ?? (p ? p.clanId : null)
        };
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
        const tempoMs = type === "gold" ? 180000 : (type === "iron" ? 150000 : 120000);
        room.destroyedResources[mapIdx] = { respawnAt: Date.now() + tempoMs, type };
        socket.to(room.id).emit("resource-destroyed", { mapIdx });
    });

    socket.on("pick-bush", ({ bushIdx }) => {
        const room = rooms[socket.data.roomId];
        if (!room || bushIdx === undefined) return;
        room.pickedBushes[bushIdx] = { respawnAt: Date.now() + 120000 };
        socket.to(room.id).emit("bush-picked", { bushIdx });
    });

    // 🧟 DANO EM ENTIDADES
    socket.on("entity-hit", ({ kind, id, damage }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !damage) return;

        let list = kind === "zombie" ? room.zombies : kind === "jaguar" ? room.jaguars : room.animals;
        const ent = list.find(e => e.id === id && (kind === "zombie" ? e.active : e.alive));
        if (!ent) return;

        ent.hp -= damage;
        if (kind === "jaguar") verificarPanicoOnca(ent);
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
            if (limparPedidosDoJogador(room, socket.id)) emitirClas(room);
            removerDoClaAtual(room, socket.id);
            delete room.players[socket.id];
            io.to(room.id).emit("player-disconnected", socket.id);
            if (Object.keys(room.players).length === 0) room.emptySince = Date.now();
        }
    });
});

setInterval(() => {
    Object.values(rooms).forEach((room) => {
        if (Object.keys(room.players).length > 0) {
            io.to(room.id).emit("players-update", room.players);
        }
    });
}, 30);

setInterval(() => {
    const agora = Date.now();
    Object.entries(rooms).forEach(([roomId, room]) => {
        // Limpa salas privadas vazias após 10 minutos
        if (roomId.startsWith("priv_") && room.emptySince && agora - room.emptySince > 600000) {
            delete rooms[roomId];
            return;
        }

        for (const [idx, info] of Object.entries(room.destroyedResources)) {
            if (agora >= info.respawnAt) {
                delete room.destroyedResources[idx];
                io.to(room.id).emit("resource-respawned", { mapIdx: Number(idx) });
            }
        }
        const harvestBonus = (!room.isDay && room.currentMoonId === "harvest") ? 1000 : 0;
        for (const [idx, info] of Object.entries(room.pickedBushes)) {
            if (harvestBonus && info.respawnAt) info.respawnAt -= harvestBonus;
            if (agora >= info.respawnAt) {
                delete room.pickedBushes[idx];
                io.to(room.id).emit("bush-respawned", { bushIdx: Number(idx) });
            }
        }

        if (Object.keys(room.players).length === 0) {
            // Se ninguém estiver jogando há 15s, reseta o ciclo e limpa zumbis acumulados
            if (room.emptySince && agora - room.emptySince >= 15000 && (room.zombies.length > 0 || !room.isDay || room.dayCount > 1)) {
                room.worldTime = 0;
                room.isDay = true;
                room.dayCount = 1;
                room.isBloodMoon = false;
                room.bloodMoonTimer = 0;
                room.currentMoonId = null;
                room.zombieSpawnTimer = 0;
                room.zombies = [];
            }
            return;
        }
        // Se todos os jogadores da sala estiverem mortos no Game Over, pausa o tempo/spawn
        if (!Object.values(room.players).some(p => !p.dead)) return;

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
             spawnarZumbisEmBandos(room, qtdInvasao);
        } else if (!room.isDay && room.worldTime >= NIGHT_DURATION) {
            room.isDay = true;
            room.worldTime = 0;
            room.dayCount++;
            room.isBloodMoon = false;
            room.currentMoonId = null;
            room.zombieSpawnTimer = 0;
        }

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
                if (!isInRiver(rx, ry)) {
                    if (!room.fireZones) room.fireZones = [];
                    room.fireZones.push({ x: rx, y: ry, r: 44, expiresAt: agora + 4000 });
                }
            }
        }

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
                // Spawn em Bandos (70% bando de 5+, 30% solitário ou dupla)
                spawnarZumbisEmBandos(room, normalCount);
                for (let i = 0; i < bloodCount; i++) criarZumbi(room, "blood");
                room.zombieSpawnTimer = 0;
            }
        }

        room.animals = room.animals.filter(a => a.alive);
        if (room.animals.length < 15) criarCoelho(room);

        room.jaguars = room.jaguars.filter(j => j.alive);
        if (room.jaguars.length < 5 && Math.random() < 0.15) criarOnca(room);

        emitirWorldState(room);
    });
}, 1000);

function empurrarDeObstaculos(room, ent, radiusEnt) {
    if (!room.obsGrid) return;
    const perto = gridNearby(room.obsGrid, ent.x, ent.y);
    for (let i = 0; i < perto.length; i++) {
        const obs = perto[i];
        if (room.destroyedResources[obs.mapIdx]) continue;
        const dx = ent.x - obs.x;
        const dy = ent.y - (obs.type === "palm" ? obs.y + 10 : obs.y);
        const minD = radiusEnt + obs.r;
        if (Math.abs(dx) < minD && Math.abs(dy) < minD) {
            const d = Math.hypot(dx, dy);
            if (d < minD && d > 0) {
                const ang = Math.atan2(dy, dx);
                ent.x += Math.cos(ang) * (minD - d);
                ent.y += Math.sin(ang) * (minD - d);
            }
        }
    }
}

function spitterTemVisaoLivreSrv(room, ox, oy, ax, ay) {
    const estruturas = Object.values(room.structures);
    for (let i = 1; i <= 6; i++) {
        const px = ox + (ax - ox) * (i / 6);
        const py = oy + (ay - oy) * (i / 6);
        if (room.obsGrid) {
            const perto = gridNearby(room.obsGrid, px, py);
            for (const obs of perto) {
                if (room.destroyedResources[obs.mapIdx]) continue;
                if (Math.hypot(px - obs.x, py - obs.y) < obs.r) return false;
            }
        }
        for (const st of estruturas) {
            if (["wall_wood", "gate_wood", "campfire", "chest"].includes(st.type) &&
                Math.hypot(px - st.x, py - st.y) < (st.r || 24)) return false;
        }
    }
    return true;
}
function verificarPanicoOnca(j) {
    if (j.panicChecked || !j.alive || j.hp <= 0) return;
    if (j.hp < j.maxHp * 0.10) {
        j.panicChecked = true;
        j.fleeing = Math.random() < 0.55;
    }
}

function danoNaOncaServidor(room, j, dano) {
    j.hp -= dano;
    if (j.hp <= 0) {
        j.hp = 0;
        j.alive = false;
        io.to(room.id).emit("entity-killed", { kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y });
        return;
    }
    verificarPanicoOnca(j);
}

function alertarZumbisContraOnca(room, origem, jaguar, agora) {
    room.zombies.forEach(o => {
        if (!o.active || o.type === "spitter") return;
        if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 400) {
            o.alertJaguarId = jaguar.id;
            o.alertUntil = agora + 15000;
        }
    });
}

function alertarZumbisDoMato(room, origem) {
    room.zombies.forEach(o => {
        if (!o.active) return;
        if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 450) o.bushIgnora = false;
    });
}
setInterval(() => {
    const agora = Date.now();
    Object.values(rooms).forEach((room) => {
        const dt = Math.min((agora - room.lastTick) / 16.67, 3.3);
        room.lastTick = agora;
        const vivos = Object.entries(room.players).filter(([, p]) => !p.dead);

        if (room.fireZones && room.fireZones.length > 0) {
          room.fireZones = room.fireZones.filter(fz => agora < fz.expiresAt);
        }
        if (room.toxicClouds && room.toxicClouds.length > 0) {
            room.toxicClouds = room.toxicClouds.filter(tc => agora < tc.expiresAt);
            room.toxicClouds.forEach(tc => {
                if (agora >= tc.nextTickAt) {
                    tc.nextTickAt = agora + 1000;
                    vivos.forEach(([pid, p]) => {
                        if (Math.hypot(p.x - tc.x, p.y - tc.y) < tc.r + 20) {
                            const sock = io.sockets.sockets.get(pid);
                            if (sock) sock.emit("take-damage", { damage: 3.5, fromZombie: true });
                        }
                    });
                }
            });
        }
        if (Object.keys(room.players).length === 0) return;

        const estruturasSolidas = Object.values(room.structures);
        const solBloqueado = (room.weather === "cloudy" || room.weather === "rain" || room.weather === "storm");
        const chovendo = (room.weather === "rain" || room.weather === "storm");
        const TWO_SCREENS = 2500;

        room.zombies.forEach(z => {
            if (!z.active) return;

            let alvoPid = null, alvoP = null, dist = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - z.x, vivos[i][1].y - z.y);
                if (d2 < dist) { dist = d2; alvoPid = vivos[i][0]; alvoP = vivos[i][1]; }
            }

            if (room.isDay && vivos.length > 0 && dist > 2200) { z.active = false; z.noExplode = true; return; }
            if (z.atkCooldown > 0) z.atkCooldown -= dt;

            const inWater = isInRiver(z.x, z.y);
          const speedZ = inWater ? z.speed / 2 : z.speed;
          const isBurning = room.isDay && !inWater;
          const sunFactor = chovendo ? 0.25 : (room.weather === "cloudy" ? 0.50 : 1.0);
          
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
            if (z.alertJaguarId && agora < z.alertUntil) {
                const jj = room.jaguars.find(j => j.alive && j.id === z.alertJaguarId);
                if (jj && Math.hypot(jj.x - z.x, jj.y - z.y) < 1200) { presaFera = jj; presaKind = "jaguar"; }
            } else if (z.alertJaguarId) {
                z.alertJaguarId = null;
            }
            if (!presaFera && z.isMad) {
                let melhorD = 600;
                for (const j of room.jaguars) {
                    if (!j.alive) continue;
                    const dj = Math.hypot(j.x - z.x, j.y - z.y);
                    if (dj < melhorD) { melhorD = dj; presaFera = j; presaKind = "jaguar"; }
                }
                for (const a of room.animals) {
                    if (!a.alive || isInRiver(a.x, a.y)) continue;
                    const da = Math.hypot(a.x - z.x, a.y - z.y);
                    if (da < melhorD) { melhorD = da; presaFera = a; presaKind = "animal"; }
                }
            }
            let perseguindoCoelho = null;
            let vagando = false;
            let alvoX = z.x, alvoY = z.y;
            
            if (isBurning && alvoP) {
              z.hp -= 0.8 * sunFactor * dt;
              if (z.hp <= 0) { z.active = false; z.noExplode = true; return; }
              if (alvoP) {
                  alvoX = alvoP.x; alvoY = alvoP.y;
                  z.angle = (z.rainBehavior === "flee" || !chovendo)
                      ? Math.atan2(z.y - alvoP.y, z.x - alvoP.x)
                      : Math.atan2(alvoY - z.y, alvoX - z.x);
              }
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
                    for (let ai = 0; ai < room.animals.length; ai++) {
                        const a = room.animals[ai];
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
            const spitterParado = (!vagando && z.type === "spitter" && distAlvo < 420 && !isBurning && spitterTemVisaoLivreSrv(room, z.x, z.y, alvoX, alvoY));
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
                    const pertoFogoRaio = (room.fireZones || []).some(fz => Math.hypot(z.x - fz.x, z.y - fz.y) < fz.r + 45);
                  io.to(room.id).emit("zombie-spit", {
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
                    io.to(room.id).emit("entity-killed", { kind: "animal", id: perseguindoCoelho.id, killerId: null, x: perseguindoCoelho.x, y: perseguindoCoelho.y });
                }
            }
             if (presaFera && z.atkCooldown <= 0 &&
                Math.hypot(presaFera.x - z.x, presaFera.y - z.y) < z.r + presaFera.r + 6) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                if (presaKind === "jaguar") {
                    if (z.isMad) alertarZumbisContraOnca(room, z, presaFera, agora);
                    danoNaOncaServidor(room, presaFera, z.type === "blood" ? 18 : 10);
                } else {
                    presaFera.hp -= 25;
                    if (presaFera.hp <= 0) {
                        presaFera.alive = false;
                        io.to(room.id).emit("entity-killed", { kind: "animal", id: presaFera.id, killerId: null, x: presaFera.x, y: presaFera.y });
                    }
                }
            }
            empurrarDeObstaculos(room, z, z.r);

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
                    if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type) && z.atkCooldown <= 0) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (res.type === "campfire") z.burnTimer = 60;
                        if (res.hp <= 0) {
                            delete room.structures[res.id];
                            io.to(room.id).emit("structure-destroyed", { id: res.id });
                        } else {
                            io.to(room.id).emit("structure-damaged", { id: res.id, hp: res.hp });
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
                const sock = io.sockets.sockets.get(alvoPid);
                if (sock) sock.emit("take-damage", { damage: dmg, fromZombie: true });
                if (alvoP.hidden && !alvoP.inCabin) alertarZumbisDoMato(room, z);
            }

            if (z.x <= z.r || z.x >= MAP - z.r || z.y <= z.r || z.y >= MAP - z.r) {
                z.x = Math.max(z.r, Math.min(MAP - z.r, z.x));
                z.y = Math.max(z.r, Math.min(MAP - z.r, z.y));
                z.wanderAng = Math.atan2(MAP / 2 - z.y, MAP / 2 - z.x);
            }
        });

        for (let i = 0; i < room.zombies.length; i++) {
            const z1 = room.zombies[i];
            if (!z1.active) continue;
            for (let k = i + 1; k < room.zombies.length; k++) {
                const z2 = room.zombies[k];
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

        room.zombies.forEach(z => {
            if (!z.active && z.type === "bomber" && !z.exploded && !z.noExplode) {
                explodirZumbiServidor(room, z);
            }
        });
        room.zombies = room.zombies.filter(z => z.active);

        room.jaguars.forEach(j => {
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
                if (agora - j.lastDash > 2000 && !j.isDashing) {
                    j.isDashing = true; j.lastDash = agora; j.dashEndTime = agora + 400;
                }
                if (j.isDashing && agora > j.dashEndTime) j.isDashing = false;
                moveSpeed = j.isDashing ? j.speed * 1.8 : j.speed;

                if (dist < j.r + 22 && j.biteCooldown <= 0) {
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
            if (dist > j.r + 18 || j.estado === "vadiando") {
                j.x += Math.cos(j.angle) * moveSpeed * dt;
                j.y += Math.sin(j.angle) * moveSpeed * dt;
            }

            empurrarDeObstaculos(room, j, j.r);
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

        for (let i = 0; i < room.jaguars.length; i++) {
            const j1 = room.jaguars[i];
            if (!j1.alive) continue;
            for (let k = i + 1; k < room.jaguars.length; k++) {
                const j2 = room.jaguars[k];
                if (!j2.alive) continue;
                const d = Math.hypot(j1.x - j2.x, j1.y - j2.y);
                if (d < j1.r + j2.r && d > 0) {
                    const ang = Math.atan2(j1.y - j2.y, j1.x - j2.x);
                    const ov = (j1.r + j2.r - d) * 0.5;
                    j1.x += Math.cos(ang) * ov; j1.y += Math.sin(ang) * ov;
                    j2.x -= Math.cos(ang) * ov; j2.y -= Math.sin(ang) * ov;
                }
            }
            for (let ai = 0; ai < room.animals.length; ai++) {
                const a = room.animals[ai];
                if (!a.alive) continue;
                const d = Math.hypot(a.x - j1.x, a.y - j1.y);
                if (d < a.r + j1.r && d > 0) {
                    const ang = Math.atan2(a.y - j1.y, a.x - j1.x);
                    const ov = (a.r + j1.r - d) * 0.5;
                    j1.x -= Math.cos(ang) * ov; j1.y -= Math.sin(ang) * ov;
                    a.x += Math.cos(ang) * ov; a.y += Math.sin(ang) * ov;
                }
            }
            for (let zi = 0; zi < room.zombies.length; zi++) {
                const zb = room.zombies[zi];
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
                        if (zb.type === "bomber" && !zb.exploded) explodirZumbiServidor(room, zb);
                        io.to(room.id).emit("entity-killed", { kind: "zombie", id: zb.id, killerId: null, x: zb.x, y: zb.y });
                    }
                }
            }
        }

        room.animals.forEach(a => {
            if (!a.alive) return;
            let alvoP = null, dist = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - a.x, vivos[i][1].y - a.y);
                if (d2 < dist) { dist = d2; alvoP = vivos[i][1]; }
            }

            let spd = 2.4;
            if (alvoP && dist < 300) {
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

            empurrarDeObstaculos(room, a, a.r + 2);
            for (const res of estruturasSolidas) {
                if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type)) {
                    const d = Math.hypot(a.x - res.x, a.y - res.y);
                    const minD = a.r + (res.r || 24);
                    if (d < minD && d > 0) {
                        const ang = Math.atan2(a.y - res.y, a.x - res.x);
                        a.x += Math.cos(ang) * (minD - d);
                        a.y += Math.sin(ang) * (minD - d);
                    }
                }
            }

            if (a.x <= a.r || a.x >= MAP - a.r || a.y <= a.r || a.y >= MAP - a.r) {
                a.x = Math.max(a.r, Math.min(MAP - a.r, a.x));
                a.y = Math.max(a.r, Math.min(MAP - a.r, a.y));
                a.angle = Math.atan2(MAP / 2 - a.y, MAP / 2 - a.x);
            }
        });

        io.to(room.id).emit("entities-update", {
            zombies: room.zombies.filter(z => z.active).map(z => ({
                id: z.id, x: Math.round(z.x), y: Math.round(z.y), r: z.r,
                hp: Math.round(z.hp), maxHp: z.maxHp, angle: Number(z.angle.toFixed(2)),
                type: z.type, clothesVariant: z.clothesVariant,
                attackProgress: Number(z.attackProgress.toFixed(2)), fuse: z.fuse,
                burning: Boolean((room.isDay && !isInRiver(z.x, z.y)) || z.burnTimer > 0),
                isMad: Boolean(z.isMad),
                mutation: z.mutation || null,
                dashState: z.dashState || "idle"
            })),
            jaguars: room.jaguars.map(j => ({
                id: j.id, x: Math.round(j.x), y: Math.round(j.y), r: j.r,
                hp: Math.round(j.hp), maxHp: j.maxHp, angle: Number(j.angle.toFixed(2)),
                fleeing: Boolean(j.fleeing),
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