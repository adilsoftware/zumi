import express from "express";
import { Server } from "socket.io";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { MAP, MAX_PLAYERS_PER_ROOM } from "../shared/constants.js";
import { createWorldSim } from "../shared/sim/worldSim.js";
import { limparTextoChat, validarENormalizarNome, validarNomeCla, validarTagCla } from "../src/net/nameFilter.js";
import { agruparPorCelula, filtrarSnapshot, idsDeChefes, idsPerto } from "./interesse.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const distPath = path.join(__dirname, "../dist");
app.use(express.static(distPath, {
    maxAge: "1d",
    setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
    }
}));

const io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] },
    perMessageDeflate: false,
    pingInterval: 20000,
    pingTimeout: 45000,
    connectTimeout: 20000
});

function sanitizarNomeServidor(raw) {
    const res = validarENormalizarNome(raw);
    return res.ok ? res.name : "Zumi.io";
}

function sanitizarChatServidor(raw) {
    return limparTextoChat(raw);
}

const PUBLIC_SERVERS = new Set(["brasil", "argentina", "eua", "europa", "japao"]);
const MAX_PRIVATE_ROOMS = Number(process.env.MAX_PRIVATE_ROOMS) || 8;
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
                if (ev === "structure-destroyed" && payload?.id && rooms[id]?.chestLocks) {
                    delete rooms[id].chestLocks[payload.id];
                }
                // eventos com targetId (dano, prisão da onça, peixe mordendo...) vão só para o jogador alvo
                if (payload && payload.targetId !== undefined) {
                    const sock = io.sockets.sockets.get(payload.targetId);
                    if (sock) sock.emit(ev, payload);
                    return;
                }
                // rugidos/mordidas de onça são locais: só quem está perto precisa ouvir
                if (ev === "jaguar-event") {
                    const perto = idsPerto(rooms[id]?.players, payload.x, payload.y);
                    if (perto.length) io.to(perto).emit(ev, payload); // lista vazia enviaria para TODOS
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
            clanReqAt: {},
            chestLocks: {},
            disconnectedSessions: {},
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
    for (const id of PUBLIC_SERVERS) {
        const r = Object.hasOwn(rooms, id) ? rooms[id] : null;
        info[id] = {
            players: r ? Object.keys(r.players).length : 0,
            max: MAX_PLAYERS_PER_ROOM
        };
    }
    res.json(info);
});

getRoom("brasil");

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

function removerMembroCla(room, memberId, clanId = null) {
    let mudou = false;
    const alvos = clanId && room.clans[clanId] ? [room.clans[clanId]] : Object.values(room.clans);
    for (const clan of alvos) {
        if (!clan.members.includes(memberId)) continue;
        clan.members = clan.members.filter(m => m !== memberId);
        if (clan.members.length === 0) {
            delete room.clans[clan.id];
        } else if (clan.ownerId === memberId) {
            clan.ownerId = clan.members[0];
        }
        mudou = true;
    }
    if (mudou) emitirClas(room);
}

function removerDoClaAtual(room, socketId) {
    const p = room.players[socketId];
    if (!p || !p.clanId) return;
    const oldClanId = p.clanId;
    p.clanId = null;
    p.clanTag = "";
    removerMembroCla(room, socketId, oldClanId);
}

function liberarTravasBau(room, socketId) {
    if (!room?.chestLocks) return;
    for (const [chestId, holder] of Object.entries(room.chestLocks)) {
        if (holder === socketId) {
            delete room.chestLocks[chestId];
            io.to(room.id).emit("chest-state", { id: chestId, open: false });
        }
    }
}

function limparPedidosDoJogador(room, socketId) {
    let mudou = false;
    for (const cid in room.clans) {
        const c = room.clans[cid];
        if (c.requests && c.requests[socketId]) {
            delete c.requests[socketId];
            mudou = true;
        }
    }
    return mudou;
}

function limparEstadoJogadorNaSala(room, socketId) {
    if (!room) return;
    liberarTravasBau(room, socketId);
    room.sim.fishReleased(socketId);
    delete room.sim.lastStruggleAt[socketId];
    delete room.clanReqAt?.[socketId];
    if (limparPedidosDoJogador(room, socketId)) emitirClas(room);
}

io.on("connection", (socket) => {
    console.log("NOVA CONEXÃO:", socket.id);

    // um cliente mandando `null` não passa pelo "= {}" dos handlers e derrubaria o servidor
    socket.use((packet, next) => {
        if (packet[1] === null) packet[1] = undefined;
        next();
    });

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
                limparEstadoJogadorNaSala(oldRoom, socket.id);
                removerDoClaAtual(oldRoom, socket.id);
                delete oldRoom.players[socket.id];
                socket.to(oldRoom.id).emit("player-disconnected", socket.id);
                if (Object.keys(oldRoom.players).length === 0) oldRoom.emptySince = Date.now();
            }
            socket.leave(socket.data.roomId);
        } else if (room.players[socket.id]) {
            limparEstadoJogadorNaSala(room, socket.id);
            removerDoClaAtual(room, socket.id);
        }

        socket.data.roomId = room.id;
        socket.join(room.id);

        const sessionToken = (typeof data.sessionToken === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(data.sessionToken))
            ? data.sessionToken : null;
        const agora = Date.now();
        let sessaoAntiga = null;
        if (sessionToken && room.disconnectedSessions[sessionToken]) {
            const cand = room.disconnectedSessions[sessionToken];
            delete room.disconnectedSessions[sessionToken];
            if (agora < cand.expiresAt) sessaoAntiga = cand;
        }
        socket.data.sessionToken = sessionToken;

        const sim = room.sim;
        let restoredPlayer = null;
        let clanIdRestaurado = null;
        let clanTagRestaurado = "";

        if (sessaoAntiga) {
            const oldId = sessaoAntiga.oldId;
            for (const st of Object.values(sim.structures)) {
                if (st.ownerId === oldId) st.ownerId = socket.id;
            }
            for (const pl of Object.values(sim.plantations)) {
                if (pl.ownerId === oldId) pl.ownerId = socket.id;
            }
            if (sessaoAntiga.clanId && room.clans[sessaoAntiga.clanId]) {
                const clan = room.clans[sessaoAntiga.clanId];
                const idxM = clan.members.indexOf(oldId);
                if (idxM !== -1) clan.members[idxM] = socket.id;
                else if (!clan.members.includes(socket.id)) clan.members.push(socket.id);
                if (clan.ownerId === oldId || sessaoAntiga.wasOwner) clan.ownerId = socket.id;
                clanIdRestaurado = clan.id;
                clanTagRestaurado = clan.tag;
                emitirClas(room);
            }
            io.to(room.id).emit("structure-owner-rebound", { oldOwnerId: oldId, newOwnerId: socket.id });
            restoredPlayer = {
                x: sessaoAntiga.player.x,
                y: sessaoAntiga.player.y,
                hp: sessaoAntiga.player.hp,
                maxHp: sessaoAntiga.player.maxHp,
                daysSurvived: sessaoAntiga.player.daysSurvived,
                kills: sessaoAntiga.player.kills
            };
        }

        room.players[socket.id] = {
            x: restoredPlayer ? restoredPlayer.x : 19000,
            y: restoredPlayer ? restoredPlayer.y : 20000,
            angle: 0, weapon: 0, accessory: null, coat: null,
            attacking: false, attackProgress: 0,
            hp: restoredPlayer ? restoredPlayer.hp : 100,
            maxHp: restoredPlayer ? restoredPlayer.maxHp : 100,
            dead: false, hidden: false, inCabin: false,
            daysSurvived: restoredPlayer ? restoredPlayer.daysSurvived : 1,
            kills: restoredPlayer ? restoredPlayer.kills : 0,
            clanId: clanIdRestaurado, clanTag: clanTagRestaurado,
            name: nomeSeguro,
            bushSession: 0,
            stamina: 100, maxStamina: 100, exhausted: false,
            hook: null, fishOn: null, pinnedBy: null
        };

        socket.emit("world-init", {
            serverId: room.id,
            seed: sim.seed,
            worldTime: sim.worldTime,
            isDay: sim.isDay,
            dayCount: sim.dayCount,
            isBloodMoon: sim.isBloodMoon,
            currentMoonId: sim.currentMoonId,
            nightTempProfile: sim.nightTempProfile,
            weather: sim.weather,
            structures: Object.values(sim.structures),
            destroyedResources: Object.keys(sim.destroyedResources).map(Number),
            pickedBushes: Object.keys(sim.pickedBushes).map(Number),
            clans: serializarClas(room),
            entities: filtrarSnapshot(sim.getEntitiesSnapshot(), room.players[socket.id].x, room.players[socket.id].y, idsDeChefes(sim), 0),
            restoredPlayer,
            ...sim.getWorldExtras()
        });

        console.log(`🟢 ${nomeSeguro} (${socket.id}) ${sessaoAntiga ? "reconectou" : "entrou"} em [${room.id}]`);
    });

    socket.on("player-movement", (data) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id] || !data) return;

        const p = room.players[socket.id];
        const estavaNoMato = Boolean(p.hidden && !p.inCabin);
        if (Number.isFinite(data.x)) p.x = Math.max(0, Math.min(MAP, data.x));
        if (Number.isFinite(data.y)) p.y = Math.max(0, Math.min(MAP, data.y));
        if (Number.isFinite(data.angle)) p.angle = data.angle;
        p.weapon = data.weapon || 0;
        p.accessory = data.accessory || null;
        p.coat = data.coat || null;
        p.torchLit = Boolean(p.accessory === "torch" || p.weapon === 6 || p.weapon === "torch" || data.torchLit);
        p.hasTorch = p.torchLit;
        p.attacking = Boolean(data.attacking);
        p.attackProgress = Number.isFinite(data.attackProgress) ? data.attackProgress : 0;
        if (Number.isFinite(data.hp)) p.hp = Math.max(0, data.hp);
        if (Number.isFinite(data.maxHp) && data.maxHp > 0) p.maxHp = data.maxHp;
        p.dead = Boolean(data.dead);
        p.hidden = Boolean(data.hidden);
        p.inCabin = Boolean(data.inCabin);
        if (p.hidden && !p.inCabin && !estavaNoMato) p.bushSession = (p.bushSession || 0) + 1;
        if (Number.isFinite(data.stamina)) p.stamina = data.stamina;
        if (Number.isFinite(data.maxStamina)) p.maxStamina = data.maxStamina;
        p.exhausted = Boolean(data.exhausted);
        p.moving = Boolean(data.moving);
        p.hook = (data.hook && Number.isFinite(data.hook.x) && Number.isFinite(data.hook.y))
            ? { x: data.hook.x, y: data.hook.y } : null;
        if (Number.isFinite(data.daysSurvived)) p.daysSurvived = data.daysSurvived;
        if (Number.isFinite(data.kills)) p.kills = data.kills;
        if (data.name !== undefined) p.name = sanitizarNomeServidor(data.name);
    });

    // 🛡️ CLÃS
    socket.on("create-clan", ({ tag, name } = {}) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;

        const resTag = validarTagCla(tag);
        if (!resTag.ok) {
            socket.emit("clan-error", resTag.error);
            return;
        }
        const resNome = validarNomeCla(name);
        if (!resNome.ok) {
            socket.emit("clan-error", resNome.error);
            return;
        }
        const tagLimpa = resTag.tag;
        const nomeLimpo = resNome.name.slice(0, 14).trim();
        if (nomeLimpo.length < 2) {
            socket.emit("clan-error", "O nome do clã precisa de pelo menos 2 caracteres!");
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
        if (!room.clanReqAt[socket.id]) room.clanReqAt[socket.id] = {};
        const reqMap = room.clanReqAt[socket.id];
        if (agora - (reqMap[clanId] || 0) < 15000) {
            const falta = Math.ceil((15000 - (agora - reqMap[clanId])) / 1000);
            socket.emit("clan-error", `Aguarde ${falta}s para pedir novamente a este clã.`);
            return;
        }

        reqMap[clanId] = agora;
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
        const dmg = Number(data.damage);

        if (!attacker || !targetPlayer || attacker.dead || targetPlayer.dead) return;
        if (!Number.isFinite(dmg) || dmg <= 0) return;
        if (attacker.clanId && attacker.clanId === targetPlayer.clanId) return;
        if (Math.hypot(attacker.x - targetPlayer.x, attacker.y - targetPlayer.y) > 850) return;

        if (target) {
            target.emit("take-damage", {
                damage: Math.min(120, dmg),
                attackerId: socket.id,
                isFireHit: Boolean(data.isFireHit)
            });
        }
    });

    socket.on("shoot-arrow", (arrow) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        if (!room || !p || p.dead || !arrow) return;
        const x = Number(arrow.x), y = Number(arrow.y), vx = Number(arrow.vx), vy = Number(arrow.vy);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(vx) || !Number.isFinite(vy)) return;
        socket.to(room.id).emit("arrow-shot", {
            x, y,
            angle: Number.isFinite(Number(arrow.angle)) ? Number(arrow.angle) : 0,
            vx, vy,
            maxDist: Math.min(700, Math.max(50, Number(arrow.maxDist) || 600)),
            damage: Math.min(100, Math.max(1, Number(arrow.damage) || 25)),
            shooterId: socket.id
        });
    });

    socket.on("player-died", () => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;

        liberarTravasBau(room, socket.id);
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
        const p = room?.players[socket.id];
        if (!room || !p || p.dead || !obj || typeof obj.id !== "string") return;

        const LIMITES_EST = {
            campfire:      { r: 30, maxHp: 420 },
            campfire_coal: { r: 32, maxHp: 650 },
            wall_wood:   { r: 24, maxHp: 400 },
            gate_wood:   { r: 24, maxHp: 450 },
            base_marker: { r: 14, maxHp: 100 },
            cabin:       { r: 55, maxHp: 600 },
            bed:         { r: 26, maxHp: 250 },
            chest:       { r: 24, maxHp: 400 }
        };
        const spec = LIMITES_EST[obj.type];
        const x = Number(obj.x), y = Number(obj.y);
        if (!spec || !Number.isFinite(x) || !Number.isFinite(y)) return;
        if (Math.hypot(p.x - x, p.y - y) > 280) return;

        const payload = {
            id: obj.id.slice(0, 64),
            type: obj.type,
            x, y,
            r: spec.r,
            hp: spec.maxHp,
            maxHp: spec.maxHp,
            ownerId: socket.id,
            clanId: p.clanId || null
        };
        if (obj.angle !== undefined && Number.isFinite(Number(obj.angle))) payload.angle = Number(obj.angle);
        if (obj.type === "base_marker" && typeof obj.color === "string") payload.color = obj.color.slice(0, 20);
        if (obj.type === "chest") payload.slots = new Array(10).fill(null);

        const st = room.sim.placeStructure(payload);
        if (!st) return;
        socket.to(room.id).emit("structure-placed", st);
    });

    socket.on("update-structure-color", ({ id, color } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        if (!room || !p || p.dead || !id || !room.sim.structures[id] || typeof color !== "string") return;
        const corLimpa = color.slice(0, 20);
        room.sim.structures[id].color = corLimpa;
        socket.to(room.id).emit("structure-updated", { id, color: corLimpa });
    });

    socket.on("open-chest", ({ id } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const st = id ? room?.sim.structures[id] : null;
        const ehContainer = st && (st.type === "chest" || st.type === "loot_bag" || (st.type === "gravestone" && st.hasLoot && Array.isArray(st.slots) && st.slots.length > 0));
        if (!room || !p || p.dead || !ehContainer) {
            socket.emit("chest-open-denied", "Este baú não existe mais!");
            return;
        }
        if (Math.hypot(p.x - st.x, p.y - st.y) > 130) {
            socket.emit("chest-open-denied", "CHEGUE MAIS PERTO!");
            return;
        }
        const lockId = room.chestLocks[id];
        if (lockId && lockId !== socket.id) {
            const outro = room.players[lockId];
            if (outro && !outro.dead) {
                socket.emit("chest-open-denied", "Outro jogador já está usando isto!");
                return;
            }
        }
        room.chestLocks[id] = socket.id;
        socket.emit("chest-open-granted", { id, slots: st.slots || new Array(10).fill(null) });
        socket.to(room.id).emit("chest-state", { id, open: true });
    });

    socket.on("close-chest", ({ id } = {}) => {
        const room = rooms[socket.data.roomId];
        if (!room || !id) return;
        if (room.chestLocks[id] === socket.id) {
            delete room.chestLocks[id];
            socket.to(room.id).emit("chest-state", { id, open: false });
        }
    });

    socket.on("chest-update", ({ id, slots } = {}) => {
        const room = rooms[socket.data.roomId];
        const st = id ? room?.sim.structures[id] : null;
        if (!room || !st || (st.type !== "chest" && st.type !== "loot_bag" && st.type !== "gravestone")) return;
        if (room.chestLocks[id] !== socket.id) return;
        const tamEsperado = Array.isArray(st.slots) ? st.slots.length : 10;
        if (!Array.isArray(slots) || slots.length !== tamEsperado) return;
        st.slots = slots.map(s => (s && s.id && Number(s.count) > 0)
            ? { id: String(s.id), count: Math.floor(Number(s.count)) }
            : null);
        socket.to(room.id).emit("chest-updated", { id, slots: st.slots });
    });
    
    socket.on("damage-structure", ({ id, hp } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const st = id ? room?.sim.structures[id] : null;
        const novoHp = Number(hp);
        if (!room || !p || p.dead || !st || !Number.isFinite(novoHp)) return;
        if (Math.hypot(p.x - st.x, p.y - st.y) > 320) return;
        const hpSeguro = Math.max(0, Math.min(st.maxHp || 1000, novoHp));
        room.sim.damageStructure(id, hpSeguro);
        socket.to(room.id).emit("structure-damaged", { id, hp: st.hp });
    });

    socket.on("destroy-structure", ({ id } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const st = id ? room?.sim.structures[id] : null;
        if (!room || !p || p.dead || !st) return;
        if (Math.hypot(p.x - st.x, p.y - st.y) > 320) return;
        delete room.chestLocks[id];
        room.sim.destroyStructure(id);
        socket.to(room.id).emit("structure-destroyed", { id });
        if (st.type === "chest" && Array.isArray(st.slots) && st.slots.some(s => s)) {
            const bag = {
                type: "loot_bag",
                x: st.x, y: st.y, r: 18, hp: 1, maxHp: 1,
                id: "bag_" + (room.sim.nextEntityId++),
                slots: st.slots.map(s => s ? { ...s } : null)
            };
            room.sim.structures[bag.id] = bag;
            io.to(room.id).emit("structure-placed", bag);
        }
    });

    // 🌲 RECURSOS E ARBUSTOS
    socket.on("damage-resource", ({ mapIdx, hp } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const idx = Number(mapIdx);
        const novoHp = Number(hp);
        const res = Number.isInteger(idx) ? room?.sim.resByIdx[idx] : null;
        if (!room || !p || p.dead || !res || room.sim.destroyedResources[idx] || !Number.isFinite(novoHp) || novoHp < 0) return;
        if (Math.hypot(p.x - res.x, p.y - res.y) > (res.origR || res.r || 40) + 280) return;
        room.sim.damageResource(idx, novoHp, Date.now(), socket.id);
        socket.to(room.id).emit("resource-damaged", { mapIdx: idx, hp: res.hp });
    });

    socket.on("destroy-resource", ({ mapIdx } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const idx = Number(mapIdx);
        const res = Number.isInteger(idx) ? room?.sim.resByIdx[idx] : null;
        if (!room || !p || p.dead || !res || room.sim.destroyedResources[idx]) return;
        if (Math.hypot(p.x - res.x, p.y - res.y) > (res.origR || res.r || 40) + 280) return;
        room.sim.destroyResource(idx, res.type, Date.now(), socket.id);
        socket.to(room.id).emit("resource-destroyed", { mapIdx: idx });
    });

    socket.on("pick-bush", ({ bushIdx } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const idx = Number(bushIdx);
        const bush = Number.isInteger(idx) ? room?.sim.arbustos[idx] : null;
        if (!room || !p || p.dead || !bush || bush.dead || bush.burning || room.sim.pickedBushes[idx]) return;
        if (Math.hypot(p.x - bush.x, p.y - bush.y) > 220) return;
        room.sim.pickBush(idx, Date.now());
        socket.to(room.id).emit("bush-picked", { bushIdx: idx });
    });

    // 🧟 DANO EM ENTIDADES
    socket.on("entity-hit", ({ kind, id, damage, burn } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const dmg = Number(damage);
        if (!room || !p || p.dead || !id || !Number.isFinite(dmg) || dmg <= 0) return;
        room.sim.hitEntity(kind, id, Math.min(150, dmg), socket.id, Date.now(), Boolean(burn));
    });

    // 🎮 Eventos do jogador que a simulação compartilhada entende (plantar, colher, cama, debater, pesca, fogo)
    for (const ev of ["plant-seed", "harvest-plantation", "respawn-bed", "struggle", "fish-caught", "fish-released", "ignite-bush", "ignite-tree", "ignite-plantation", "create-gravestone", "drop-item", "collect-drop"]) {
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
            limparEstadoJogadorNaSala(room, socket.id);

            const p = room.players[socket.id];
            const token = socket.data.sessionToken;
            if (p && !p.dead && token) {
                const clan = p.clanId ? room.clans[p.clanId] : null;
                room.disconnectedSessions[token] = {
                    oldId: socket.id,
                    player: { ...p },
                    clanId: p.clanId || null,
                    wasOwner: Boolean(clan && clan.ownerId === socket.id),
                    expiresAt: Date.now() + 60000
                };
            } else {
                removerDoClaAtual(room, socket.id);
            }

            delete room.players[socket.id];
            io.to(room.id).emit("player-disconnected", socket.id);
            if (Object.keys(room.players).length === 0) room.emptySince = Date.now();
        }
    });
});

const r2d = (v) => Math.round(v * 100) / 100;

function montarSnapshotJogadores(players) {
    let total = 0;
    for (const _ in players) {
        if (++total > 1) break;
    }
    if (total <= 1) return null;

    const snap = {};
    for (const pid in players) {
        const p = players[pid];
        snap[pid] = {
            x: Math.round(p.x),
            y: Math.round(p.y),
            angle: r2d(p.angle || 0),
            weapon: p.weapon,
            accessory: p.accessory,
            coat: p.coat,
            attacking: p.attacking,
            attackProgress: r2d(p.attackProgress || 0),
            hp: Math.round(p.hp),
            maxHp: Math.round(p.maxHp || 100),
            dead: p.dead,
            hidden: p.hidden,
            inCabin: p.inCabin,
            moving: p.moving,
            daysSurvived: p.daysSurvived,
            kills: p.kills,
            clanId: p.clanId,
            clanTag: p.clanTag,
            name: p.name
        };
    }
    return snap;
}

setInterval(() => {
    const agora = Date.now();
    for (const roomId in rooms) {
        const room = rooms[roomId];
        if (room.disconnectedSessions) {
            for (const tok in room.disconnectedSessions) {
                const sess = room.disconnectedSessions[tok];
                if (agora >= sess.expiresAt) {
                    delete room.disconnectedSessions[tok];
                    if (sess.clanId) removerMembroCla(room, sess.oldId, sess.clanId);
                }
            }
        }
        if (roomId.startsWith("priv_") && room.emptySince && agora - room.emptySince > 600000) {
            delete rooms[roomId];
            continue;
        }
        let temJogador = false;
        for (const _ in room.players) { temJogador = true; break; }
        const sim = room.sim;
        if (!temJogador) {
            if (room.emptySince && agora - room.emptySince >= 15000) {
                if (sim.zombies.length > 0 || !sim.isDay || sim.dayCount > 1) sim.resetCycle();
                continue; // sala vazia já resetada: economiza CPU na Raspberry Pi 3
            }
        }
        sim.tickSecond(agora);
    }
}, 1000);

setInterval(() => {
    const agora = Date.now();
    for (const roomId in rooms) {
        const room = rooms[roomId];
        room.lastTick = agora;
        let temJogador = false;
        for (const _ in room.players) { temJogador = true; break; }
        if (!temJogador) continue;

        const dt = Math.min((agora - (room._prevStepAt || agora)) / 16.67, 3.3);
        room._prevStepAt = agora;
        room.sim.tickStep(dt || 1, agora);

        const playersSnap = montarSnapshotJogadores(room.players);
        // volatile: conexão lenta descarta o pacote velho em vez de acumular fila na Pi
        if (playersSnap) io.to(room.id).volatile.emit("players-update", playersSnap);

        // 📡 entidades só da região de cada grupo de jogadores
        const snap = room.sim.getEntitiesSnapshot();
        const chefes = idsDeChefes(room.sim);
        for (const g of agruparPorCelula(room.players)) {
            io.to(g.ids).volatile.emit("entities-update", filtrarSnapshot(snap, g.cx, g.cy, chefes));
        }

        // pássaros e peixes: 10 Hz por jogador, intercalado em 2 grupos para diluir pico de CPU em salas cheias
        room.wildTick = (room.wildTick || 0) + 1;
        const grupo = room.wildTick & 1;
        let idx = 0;
        for (const pid in room.players) {
            if ((idx++ & 1) !== grupo) continue;
            const sock = io.sockets.sockets.get(pid);
            if (sock) sock.volatile.emit("wildlife-update", room.sim.getWildlifeFor(room.players[pid]));
        }
    }
}, 50);

const PORT = process.env.PORT || 3001;
server.listen(PORT, "0.0.0.0", () => {
    console.log("=================================");
    console.log(" ZUMI.IO MULTIPLAYER ONLINE");
    console.log(" Porta:", PORT);
    console.log("=================================");
});