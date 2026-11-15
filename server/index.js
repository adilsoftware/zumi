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
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Filtro de nomes também no servidor (protege mesmo se alguém tentar burlar o cliente)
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

function sanitizarNomeServidor(raw) {
    const limpo = String(raw || "")
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 16);
    if (!limpo) return "Zumi.io";
    const norm = normalizarFiltro(limpo);
    const ruim = PALAVRAS_PROIBIDAS.some(p => {
        const pn = normalizarFiltro(p);
        return pn.length >= 3 && norm.includes(pn);
    });
    return ruim ? "Zumi.io" : limpo;
}

// Salas por servidor (cada servidor tem sua seed, jogadores, construções e recursos)
const rooms = {};

function getRoom(serverId = "brasil") {
    const id = String(serverId || "brasil").toLowerCase();
    if (!rooms[id]) {
        rooms[id] = {
            id,
            seed: Math.floor(100000 + Math.random() * 899999),
            players: {},
            structures: {},
            destroyedResources: {}, // mapIdx -> { respawnAt, type }
            pickedBushes: {}        // bushIdx -> { respawnAt }
        };
        console.log(`🌍 Sala "${id}" criada com seed:`, rooms[id].seed);
    }
    return rooms[id];
}

// Garante a sala Brasil pronta ao iniciar
getRoom("brasil");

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
            name: nomeSeguro
        };

        // Envia a seed da sala + construções e recursos já alterados para o jogador montar o mapa igual!
        socket.emit("world-init", {
            serverId: room.id,
            seed: room.seed,
            structures: Object.values(room.structures),
            destroyedResources: Object.keys(room.destroyedResources).map(Number),
            pickedBushes: Object.keys(room.pickedBushes).map(Number)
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

    socket.on("player-died", () => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;

        room.players[socket.id].dead = true;
        room.players[socket.id].hp = 0;
        io.to(room.id).emit("player-eliminated", socket.id);
    });

    // 🧱 CONSTRUÇÕES SINCRONIZADAS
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

    socket.on("destroy-structure", ({ id }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.structures[id]) return;
        delete room.structures[id];
        socket.to(room.id).emit("structure-destroyed", { id });
    });

    // 🌲 RECURSOS E ARBUSTOS SINCRONIZADOS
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

    socket.on("disconnect", () => {
        console.log("JOGADOR SAIU:", socket.id);
        const room = rooms[socket.data.roomId];
        if (room) {
            delete room.players[socket.id];
            io.to(room.id).emit("player-disconnected", socket.id);
        }
    });
});

// Envia posições a cada 30ms por sala
setInterval(() => {
    Object.values(rooms).forEach((room) => {
        if (Object.keys(room.players).length > 0) {
            io.to(room.id).emit("players-update", room.players);
        }
    });
}, 30);

// Controla respawn sincronizado de árvores/pedras/arbustos no servidor
setInterval(() => {
    const agora = Date.now();
    Object.values(rooms).forEach((room) => {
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
    });
}, 1000);

const PORT = process.env.PORT || 3001;

server.listen(PORT, "0.0.0.0", () => {
    console.log("=================================");
    console.log(" ZUMI.IO MULTIPLAYER ONLINE");
    console.log(" Porta:", PORT);
    console.log("=================================");
});