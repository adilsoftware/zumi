import express from "express";
import { Server } from "socket.io";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { MAX_PLAYERS_PER_ROOM } from "../shared/constants.js";
import { createWorldSim } from "../shared/sim/worldSim.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const distPath = path.join(__dirname, "../dist");
app.use(express.static(distPath));

const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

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

const PUBLIC_SERVERS = new Set(["brasil", "argentina", "eua", "europa", "japao"]);
const MAX_PRIVATE_ROOMS = 100;
const rooms = Object.create(null);

function sanitizeRoomId(raw) {
    const id = String(raw || "brasil").trim().toLowerCase();
    if (PUBLIC_SERVERS.has(id)) return id;
    if (/^priv_[a-z0-9_-]{3,10}$/.test(id)) return id;
    return "brasil";
}

function getRoom(serverId = "brasil") {
    const id = sanitizeRoomId(serverId);
    if (!Object.hasOwn(rooms, id)) {
        if (id.startsWith("priv_")) {
            const privateCount = Object.keys(rooms).filter(k => k.startsWith("priv_")).length;
            if (privateCount >= MAX_PRIVATE_ROOMS) return null;
        }
        const seed = Math.floor(100000 + Math.random() * 899999);
        const sim = createWorldSim({
            seed,
            onEmit: (ev, payload) => {
                // eventos com targetId (dano, prisão da onça, peixe mordendo...) vão só para o jogador alvo
                if (payload && payload.targetId !== undefined) {
                    const sock = io.sockets.sockets.get(payload.targetId);
                    if (sock) sock.emit(ev, payload);
                    return;
                }
                io.to(id).emit(ev, payload);
            }
        });
        rooms[id] = {
            id,
            sim,
            players: sim.players,
            clans: {},
            lastTick: Date.now(),
            emptySince: null
        };
        console.log(`🌍 Sala "${id}" criada com seed:`, seed);
    }
    rooms[id].emptySince = null;
    return rooms[id];
}

app.get("/api/servers", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    const info = {};
    ["brasil", "argentina", "eua", "europa", "japao"].forEach(id => {
        const r = Object.hasOwn(rooms, id) ? rooms[id] : null;
        info[id] = {
            players: r ? Object.keys(r.players).length : 0,
            max: MAX_PLAYERS_PER_ROOM
        };
    });
    res.json(info);
});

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

io.on("connection", (socket) => {
    console.log("NOVA CONEXÃO:", socket.id);

    socket.on("join-server", (data = {}) => {
        const room = getRoom(data.serverId || "brasil");
        if (!room) {
            socket.emit("server-full", "Limite de salas privadas atingido no momento. Tente novamente em instantes!");
            return;
        }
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
            name: nomeSeguro,
            bushSession: 0,
            stamina: 100, maxStamina: 100, exhausted: false,
            hook: null, fishOn: null, pinnedBy: null
        };

        const sim = room.sim;
        socket.emit("world-init", {
            serverId: room.id,
            seed: sim.seed,
            worldTime: sim.worldTime,
            isDay: sim.isDay,
            dayCount: sim.dayCount,
            isBloodMoon: sim.isBloodMoon,
            currentMoonId: sim.currentMoonId,
            weather: sim.weather,
            structures: Object.values(sim.structures),
            destroyedResources: Object.keys(sim.destroyedResources).map(Number),
            pickedBushes: Object.keys(sim.pickedBushes).map(Number),
            clans: serializarClas(room),
            entities: sim.getEntitiesSnapshot(),
            ...sim.getWorldExtras()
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
        if (Number.isFinite(data.stamina)) p.stamina = data.stamina;
        if (Number.isFinite(data.maxStamina)) p.maxStamina = data.maxStamina;
        p.exhausted = Boolean(data.exhausted);
        p.hook = (data.hook && Number.isFinite(data.hook.x) && Number.isFinite(data.hook.y))
            ? { x: data.hook.x, y: data.hook.y } : null;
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
            return;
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
        const st = room.sim.placeStructure({
            ...obj,
            ownerId: obj.ownerId || socket.id,
            clanId: obj.clanId ?? (p ? p.clanId : null)
        });
        socket.to(room.id).emit("structure-placed", st);
    });

    socket.on("update-structure-color", ({ id, color }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.sim.structures[id]) return;
        room.sim.structures[id].color = color;
        socket.to(room.id).emit("structure-updated", { id, color });
    });

    socket.on("chest-update", ({ id, slots }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.sim.structures[id]) return;
        room.sim.structures[id].slots = slots;
        socket.to(room.id).emit("chest-updated", { id, slots });
    });

    socket.on("damage-structure", ({ id, hp }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.sim.structures[id]) return;
        room.sim.damageStructure(id, hp);
        socket.to(room.id).emit("structure-damaged", { id, hp });
    });

    socket.on("destroy-structure", ({ id }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !room.sim.structures[id]) return;
        room.sim.destroyStructure(id);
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
        room.sim.destroyResource(mapIdx, type, Date.now());
        socket.to(room.id).emit("resource-destroyed", { mapIdx });
    });

    socket.on("pick-bush", ({ bushIdx }) => {
        const room = rooms[socket.data.roomId];
        if (!room || bushIdx === undefined) return;
        room.sim.pickBush(bushIdx, Date.now());
        socket.to(room.id).emit("bush-picked", { bushIdx });
    });

    // 🧟 DANO EM ENTIDADES
    socket.on("entity-hit", ({ kind, id, damage }) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id || !damage) return;
        room.sim.hitEntity(kind, id, damage, socket.id, Date.now());
    });

    // 🎮 Eventos do jogador que a simulação compartilhada entende (plantar, colher, cama, debater, pesca)
    for (const ev of ["plant-seed", "harvest-plantation", "respawn-bed", "struggle", "fish-caught", "fish-released"]) {
        socket.on(ev, (data) => {
            const room = rooms[socket.data.roomId];
            if (!room || !room.players[socket.id]) return;
            room.sim.clientEvent(socket.id, ev, data, Date.now());
        });
    }

    socket.on("disconnect", () => {
        console.log("JOGADOR SAIU:", socket.id);
        const room = rooms[socket.data.roomId];
        if (room) {
            room.sim.fishReleased(socket.id);
            delete room.sim.lastStruggleAt[socket.id];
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
        if (roomId.startsWith("priv_") && room.emptySince && agora - room.emptySince > 600000) {
            delete rooms[roomId];
            return;
        }
        if (Object.keys(room.players).length === 0) {
            const sim = room.sim;
            if (room.emptySince && agora - room.emptySince >= 15000 && (sim.zombies.length > 0 || !sim.isDay || sim.dayCount > 1)) {
                sim.resetCycle();
            }
            sim.tickSecond(agora);
            return;
        }
        room.sim.tickSecond(agora);
    });
}, 1000);

setInterval(() => {
    const agora = Date.now();
    Object.values(rooms).forEach((room) => {
        const dt = Math.min((agora - room.lastTick) / 16.67, 3.3);
        room.lastTick = agora;
        room.sim.tickStep(dt, agora);
        if (Object.keys(room.players).length > 0) {
            io.to(room.id).emit("entities-update", room.sim.getEntitiesSnapshot());
            // pássaros e peixes: só para quem está perto, a 10 Hz (rede leve)
            room.wildTick = (room.wildTick || 0) + 1;
            if (room.wildTick % 2 === 0) {
                for (const [pid, p] of Object.entries(room.players)) {
                    const sock = io.sockets.sockets.get(pid);
                    if (sock) sock.emit("wildlife-update", room.sim.getWildlifeFor(p));
                }
            }
        }
    });
}, 50);

const PORT = process.env.PORT || 3001;
server.listen(PORT, "0.0.0.0", () => {
    console.log("=================================");
    console.log(" ZUMI.IO MULTIPLAYER ONLINE");
    console.log(" Porta:", PORT);
    console.log("=================================");
});