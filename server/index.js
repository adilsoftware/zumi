import express from "express";
import { Server } from "socket.io";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { MAP, MAX_PLAYERS_PER_ROOM } from "../shared/constants.js";
import { createWorldSim } from "../shared/sim/worldSim.js";
import { limparTextoChat, validarENormalizarNome, validarNomeCla, validarTagCla } from "../src/net/nameFilter.js";
import { agruparPorCelula, filtrarSnapshot, idsDeChefes, idsPerto } from "./interesse.js";
import {
    acharEntidadeSim,
    alcanceMaxPorArma,
    aplicarHeadersSeguranca,
    aplicarProtecaoSocket,
    arcoTemVisaoLivre,
    armaDoJogador,
    atualizarMovimentoSeguro,
    capSessoesDesconectadas,
    checkRate,
    checkRateHttp,
    distanciaAlvoJogador,
    distanciaEntidadeSim,
    idSeguro,
    limitarDanoPorArma,
    podeAtualizarCorEstrutura,
    podeDestruirEstrutura,
    podeMinerarRecurso,
    registrarConexaoIP,
    registrarDanoServidor,
    registrarHistoricoPos,
    registrarStrikeCheat,
    sanitizarClientEvent,
    sanitizarSlotsBau,
    validarCooldownMelee,
    validarDanoEstrutura,
    validarDanoRecurso,
    validarEstruturaColocada
} from "./seguranca.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
aplicarHeadersSeguranca(app);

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
    maxHttpBufferSize: 16 * 1024, // 16 KB máx por pacote para proteger a RAM da Pi 3
    perMessageDeflate: false,
    pingInterval: 12000,
    pingTimeout: 25000,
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

const MAX_PRIVATE_PER_IP = 2;
function getRoom(serverId = "brasil", creatorIp = null) {
    const id = sanitizeRoomId(serverId);
    if (!Object.hasOwn(rooms, id)) {
        if (id.startsWith("priv_")) {
            const privList = Object.keys(rooms).filter(k => k.startsWith("priv_"));
            if (privList.length >= MAX_PRIVATE_ROOMS) return null;
            if (creatorIp) {
                let doIp = 0;
                for (let i = 0; i < privList.length; i++) {
                    if (rooms[privList[i]]?.creatorIp === creatorIp) doIp++;
                }
                if (doIp >= MAX_PRIVATE_PER_IP) return null;
            }
        }
        const seed = Math.floor(100000 + Math.random() * 899999);
        const sim = createWorldSim({
            seed,
            onRecordPos: registrarHistoricoPos,
            onEmit: (ev, payload) => {
                if (ev === "structure-destroyed" && payload?.id && rooms[id]?.chestLocks) {
                    delete rooms[id].chestLocks[payload.id];
                }
                // eventos com targetId (dano, prisao da onca, peixe mordendo...) vao so para o jogador alvo
                if (payload && payload.targetId !== undefined) {
                    const pAlvo = rooms[id]?.players?.[payload.targetId];
                    if ((ev === "take-damage" || ev === "player-pinned") && pAlvo && pAlvo._spawnProtectUntil && Date.now() < pAlvo._spawnProtectUntil) {
                        return;
                    }
                    if (ev === "take-damage" && pAlvo) {
                        registrarDanoServidor(pAlvo, payload.damage);
                    }
                    const sock = io.sockets.sockets.get(payload.targetId);
                    if (sock) sock.emit(ev, payload);
                    return;
                }
                // rugidos/mordidas de onça, capivara e jacaré são locais: só quem está perto precisa ouvir
                if (ev === "jaguar-event" || ev === "fauna-event") {
                    const perto = idsPerto(rooms[id]?.players, payload.x, payload.y);
                    if (perto.length) io.to(perto).emit(ev, payload); // lista vazia enviaria para TODOS
                    return;
                }
                io.to(id).emit(ev, payload);
            }
        });
        rooms[id] = {
            id,
            creatorIp,
            sim,
            players: sim.players,
            spectators: Object.create(null),
            clans: {},
            clanReqAt: {},
            chestLocks: {},
            disconnectedSessions: {},
            nextPlayerNum: 0,
            lastTick: Date.now(),
            emptySince: null
        };
        console.log(`🌍 Sala "${id}" criada com seed:`, seed);
    }
    rooms[id].emptySince = null;
    return rooms[id];
}

function getLimiteSala(roomId, room = null) {
    if (String(roomId).startsWith("priv_")) return 12;
    const tetoBase = Math.min(25, MAX_PLAYERS_PER_ROOM || 25);
    if (!room) return tetoBase;
    const avgMs = room._avgStepMs || 0;
    const zCount = room.sim ? room.sim.zombies.length : 0;
    const pCount = room.players ? Object.keys(room.players).length : 0;
    if (avgMs > 24 || zCount > 210) return 20;
    if (pCount >= 20 && avgMs < 14 && zCount < 150) return 30;
    return tetoBase;
}

app.get("/health", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.json({ ok: true, uptime: Math.round(process.uptime()) });
});

app.get("/api/servers", (req, res) => {
    if (!checkRateHttp(req, 30, 10000)) {
        res.status(429).json({ error: "Too many requests" });
        return;
    }
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    const info = {};
    for (const id of PUBLIC_SERVERS) {
        const r = Object.hasOwn(rooms, id) ? rooms[id] : null;
        info[id] = {
            players: r ? Object.keys(r.players).length : 0,
            max: getLimiteSala(id, r)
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

function removerEspectador(socket) {
    const specRoomId = socket.data.spectateRoomId;
    if (!specRoomId) return;
    const oldSpecRoom = rooms[specRoomId];
    if (oldSpecRoom?.spectators) delete oldSpecRoom.spectators[socket.id];
    if (socket.data.roomId !== specRoomId) socket.leave(specRoomId);
    socket.data.spectateRoomId = null;
}

io.on("connection", (socket) => {
    if (!registrarConexaoIP(socket)) return;
    console.log("NOVA CONEXÃO:", socket.id);
    aplicarProtecaoSocket(socket);

    socket.on("latency-ping", (seq, ack) => {
        if (typeof ack === "function") ack(seq);
    });

    // Anti-Ghost-Socket: desconecta sockets ociosos que não entraram nem espectam em 15s
    const idleGuard = setTimeout(() => {
        if (!socket.data.roomId && !socket.data.spectateRoomId) socket.disconnect(true);
    }, 15000);
    socket.once("disconnect", () => clearTimeout(idleGuard));

    // 🎥 Espectador da tela inicial: só assiste ao mundo real do servidor selecionado (sem corpo, sem vaga e sem agro)
    socket.on("spectate-server", (data = {}) => {
        if (!data || typeof data !== "object" || !checkRate(socket, "spectate", 6, 10000)) return;
        const reqId = String(data.serverId || "brasil").trim().toLowerCase();
        const safeId = PUBLIC_SERVERS.has(reqId) ? reqId : "brasil";
        const room = getRoom(safeId);
        if (!room) return;
        if (socket.data.roomId && rooms[socket.data.roomId]?.players[socket.id]) return;

        removerEspectador(socket);
        socket.data.spectateRoomId = room.id;
        socket.join(room.id);

        const sx = Number.isFinite(Number(data.x)) ? Math.max(0, Math.min(MAP, Number(data.x))) : 19000;
        const sy = Number.isFinite(Number(data.y)) ? Math.max(0, Math.min(MAP, Number(data.y))) : 20000;
        room.spectators[socket.id] = { x: sx, y: sy, _lastAt: 0 };

        const sim = room.sim;
        socket.emit("spectate-init", {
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
            entities: filtrarSnapshot(sim.getEntitiesSnapshot(), sx, sy, idsDeChefes(sim), 300),
            ...sim.getWorldExtras()
        });
    });

    socket.on("spectator-move", (data = {}) => {
        const specRoomId = socket.data.spectateRoomId;
        const sp = specRoomId ? rooms[specRoomId]?.spectators?.[socket.id] : null;
        if (!sp || !data) return;
        const agora = Date.now();
        if (agora - sp._lastAt < 180) return;
        sp._lastAt = agora;
        if (Number.isFinite(data.x)) sp.x = Math.max(0, Math.min(MAP, data.x));
        if (Number.isFinite(data.y)) sp.y = Math.max(0, Math.min(MAP, data.y));
    });

    socket.on("join-server", (data = {}) => {
        if (!data || typeof data !== "object" || !checkRate(socket, "join", 4, 15000)) return;
        removerEspectador(socket);
        const room = getRoom(data.serverId || "brasil", socket.data._clientIp || null);
        if (!room) {
            socket.emit("server-full", "Limite de salas privadas atingido no momento. Tente novamente em instantes!");
            return;
        }
        const limiteSala = getLimiteSala(room.id, room);
        if (!room.players[socket.id] && Object.keys(room.players).length >= limiteSala) {
            socket.emit("server-full", `Este servidor atingiu o limite de ${limiteSala} jogadores! Escolha outra região.`);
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
        const outrosConectados = Object.keys(room.players).some(pid => pid !== socket.id);
        let outrasSessoes = false;
        for (const tok in room.disconnectedSessions) {
            if (tok !== sessionToken && agora < room.disconnectedSessions[tok].expiresAt) {
                outrasSessoes = true;
                break;
            }
        }
        const salaSoComEsteJogador = !outrosConectados && !outrasSessoes;
        const reinicioDoUnicoJogador = salaSoComEsteJogador && (Boolean(data.isPageReload) || !sessionToken || !room.disconnectedSessions[sessionToken]);

        let sessaoAntiga = null;
        if (reinicioDoUnicoJogador) {
            if (sessionToken) delete room.disconnectedSessions[sessionToken];
            room.clans = {};
            room.clanReqAt = {};
            room.chestLocks = {};
            room.nextPlayerNum = 0;
            room.sim.resetFull();
        } else if (sessionToken && room.disconnectedSessions[sessionToken]) {
            const cand = room.disconnectedSessions[sessionToken];
            if (!cand.ip || !socket.data._clientIp || cand.ip === socket.data._clientIp) {
                delete room.disconnectedSessions[sessionToken];
                if (agora < cand.expiresAt) sessaoAntiga = cand;
            }
        }
        socket.data.sessionToken = sessionToken;

        const sim = room.sim;
        let restoredPlayer = null;
        let clanIdRestaurado = null;
        let clanTagRestaurado = "";

        if (sessaoAntiga) {
            const oldId = sessaoAntiga.oldId;
            for (const sid in sim.structures) {
                const st = sim.structures[sid];
                if (st.ownerId === oldId) st.ownerId = socket.id;
            }
            for (const plId in sim.plantations) {
                const pl = sim.plantations[plId];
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
                kills: sessaoAntiga.player.kills,
                playerNum: sessaoAntiga.player.playerNum
            };
        }

        const playerNum = (restoredPlayer && restoredPlayer.playerNum)
            ? restoredPlayer.playerNum
            : (++room.nextPlayerNum);

        room.players[socket.id] = {
            x: restoredPlayer ? restoredPlayer.x : 19000,
            y: restoredPlayer ? restoredPlayer.y : 20000,
            angle: 0, weapon: 0, heldItem: null, accessory: null, coat: null,
            attacking: false, attackProgress: 0,
            hp: restoredPlayer ? restoredPlayer.hp : 100,
            maxHp: restoredPlayer ? restoredPlayer.maxHp : 100,
            _serverHp: restoredPlayer ? restoredPlayer.hp : 100,
            _healBucket: 26,
            _serverStamina: 100,
            dead: false, hidden: false, inCabin: false,
            daysSurvived: restoredPlayer ? restoredPlayer.daysSurvived : 1,
            kills: restoredPlayer ? restoredPlayer.kills : 0,
            clanId: clanIdRestaurado, clanTag: clanTagRestaurado,
            name: nomeSeguro,
            playerNum,
            bushSession: 0,
            stamina: 100, maxStamina: 100, exhausted: false,
            hook: null, fishOn: null, pinnedBy: null,
            _lastMoveAt: agora,
            _lastMovePacketAt: 0,
            _allowFirstSpawn: true,
            _allowTeleportUntil: 0,
            _spawnProtectUntil: restoredPlayer ? 0 : (agora + 5000)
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
        const p = room?.players[socket.id];
        if (!room || !p || !data || typeof data !== "object") return;
        atualizarMovimentoSeguro(p, data, room.sim.dayCount, Date.now(), sanitizarNomeServidor, room.sim);
        if (p._forceEliminated) {
            p._forceEliminated = false;
            liberarTravasBau(room, socket.id);
            io.to(room.id).emit("player-eliminated", socket.id);
        }
    });

    // 🛡️ CLÃS
    socket.on("create-clan", ({ tag, name } = {}) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;
        if (!checkRate(socket, "clan", 2, 10000)) return;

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
        if (Object.keys(room.clans).length >= 20) {
            socket.emit("clan-error", "Limite de clãs nesta sala atingido.");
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
        if (!room || !p || !clan || !checkRate(socket, "joinClan", 4, 10000)) return;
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
            if (clan.members.length >= 12) {
                socket.emit("clan-error", "Este clã já atingiu o limite de 12 membros.");
                return;
            }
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
        if (!room || !idSeguro(data?.targetId) || !checkRate(socket, "pvp", 12, 1000)) return;

        const agora = Date.now();
        const attacker = room.players[socket.id];
        const targetPlayer = room.players[data.targetId];
        const target = io.sockets.sockets.get(data.targetId);
        const dmg = Number(data.damage);

        if (!attacker || !targetPlayer || attacker.dead || targetPlayer.dead) return;
        if ((attacker._spawnProtectUntil && agora < attacker._spawnProtectUntil) ||
            (targetPlayer._spawnProtectUntil && agora < targetPlayer._spawnProtectUntil)) return;
        if (!Number.isFinite(dmg) || dmg <= 0) return;
        if (attacker.clanId && attacker.clanId === targetPlayer.clanId) return;

        const distPvp = distanciaAlvoJogador(attacker, targetPlayer, agora);
        const tiroRecente = attacker.weapon === 8 || (agora - (attacker._lastShotAt || 0) <= 2500);
        const maxDistPvp = alcanceMaxPorArma(attacker, tiroRecente, 90);
        if (distPvp > maxDistPvp) { registrarStrikeCheat(socket, 2); return; }
        if (tiroRecente && distPvp > 165 && !arcoTemVisaoLivre(room.sim, attacker.x, attacker.y, targetPlayer.x, targetPlayer.y)) {
            registrarStrikeCheat(socket, 2);
            return;
        }
        if (!validarCooldownMelee(attacker, "p:" + data.targetId, agora)) return;

        const podeFogo = attacker.weapon === 6;
        const danoSeguroPvP = limitarDanoPorArma(attacker, dmg, false, tiroRecente && distPvp > 100);
        if (target && danoSeguroPvP > 0) {
            registrarDanoServidor(targetPlayer, danoSeguroPvP, agora);
            target.emit("take-damage", {
                damage: danoSeguroPvP,
                attackerId: socket.id,
                isFireHit: Boolean(data.isFireHit) && podeFogo
            });
        }
    });

    socket.on("shoot-arrow", (arrow) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        if (!room || !p || p.dead || p.weapon !== 8 || !arrow || !checkRate(socket, "arrow", 4, 1000)) return;
        const agora = Date.now();
        if (agora - (p._lastShotAt || 0) < 380) return;
        const x = Number(arrow.x), y = Number(arrow.y), vx = Number(arrow.vx), vy = Number(arrow.vy);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(vx) || !Number.isFinite(vy)) return;
        if (Math.hypot(p.x - x, p.y - y) > 100) { registrarStrikeCheat(socket, 2); return; }
        if (Math.hypot(vx, vy) > 24) { registrarStrikeCheat(socket, 3); return; }
        p._lastShotAt = agora;
        room.sim.assustarPeixesFlecha(x, y, vx, vy, agora);
        socket.to(room.id).emit("arrow-shot", {
            x, y,
            angle: Number.isFinite(Number(arrow.angle)) ? Number(arrow.angle) : 0,
            vx, vy,
            maxDist: Math.min(800, Math.max(50, Number(arrow.maxDist) || 600)),
            damage: Math.min(40, Math.max(1, Number(arrow.damage) || 25)),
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

    const RAIO_CHAT_PROX = 1600;
    function temNomeDuplicadoNaSala(room, pid, nomeBase) {
        const alvo = String(nomeBase || "").trim().toLowerCase();
        for (const oid in room.players) {
            if (oid === pid) continue;
            if (String(room.players[oid]?.name || "").trim().toLowerCase() === alvo) return true;
        }
        return false;
    }

    socket.on("chat-message", (data) => {
        const room = rooms[socket.data.roomId];
        if (!room || !room.players[socket.id]) return;
        if (!checkRate(socket, "chat", 3, 4000)) return;
        const text = sanitizarChatServidor(data?.text);
        if (!text) return;
        const p = room.players[socket.id];
        const clan = p.clanId ? room.clans[p.clanId] : null;
        const nomeComTag = p.clanTag ? `[${p.clanTag}] ${p.name}` : (p.name || "Zumi.io");
        const dupName = temNomeDuplicadoNaSala(room, socket.id, p.name);
        const payload = {
            id: socket.id,
            name: nomeComTag,
            rawName: p.name || "Zumi.io",
            num: p.playerNum || 1,
            dupName,
            clanOnly: Boolean(clan),
            text
        };

        if (clan) {
            for (let i = 0; i < clan.members.length; i++) {
                const sock = io.sockets.sockets.get(clan.members[i]);
                if (sock) sock.emit("chat-message", payload);
            }
        } else {
            const raioSq = RAIO_CHAT_PROX * RAIO_CHAT_PROX;
            for (const pid in room.players) {
                const other = room.players[pid];
                if (!other) continue;
                if (pid !== socket.id) {
                    const dx = other.x - p.x, dy = other.y - p.y;
                    if (dx * dx + dy * dy > raioSq) continue;
                }
                const sock = io.sockets.sockets.get(pid);
                if (sock) sock.emit("chat-message", payload);
            }
        }
    });

    socket.on("tactical-ping", (data) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        if (!room || !p || p.dead) return;
        if (!checkRate(socket, "radio", 4, 5000)) return;
        const code = typeof data?.code === "string" ? data.code.trim() : "";
        if (!/^[a-z0-9_]{2,24}$/.test(code)) return;

        const clan = p.clanId ? room.clans[p.clanId] : null;
        const nomeComTag = p.clanTag ? `[${p.clanTag}] ${p.name}` : (p.name || "Zumi.io");
        const dupName = temNomeDuplicadoNaSala(room, socket.id, p.name);
        const payload = {
            id: socket.id,
            name: nomeComTag,
            rawName: p.name || "Zumi.io",
            num: p.playerNum || 1,
            dupName,
            code,
            clanOnly: Boolean(clan)
        };

        if (clan) {
            for (let i = 0; i < clan.members.length; i++) {
                const sock = io.sockets.sockets.get(clan.members[i]);
                if (sock) sock.emit("tactical-ping", payload);
            }
        } else {
            io.to(room.id).emit("tactical-ping", payload);
        }
    });

    // 🧱 CONSTRUÇÕES
    socket.on("place-structure", (obj) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        if (!room || !p || p.dead || !checkRate(socket, "build", 6, 2000)) return;
        if (Object.keys(room.sim.structures).length >= 1200) return;
        const payload = validarEstruturaColocada(obj, p, socket.id);
        if (!payload) return;
        const st = room.sim.placeStructure(payload);
        if (!st) return;
        socket.to(room.id).emit("structure-placed", st);
    });

    socket.on("update-structure-color", ({ id, color } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const st = (idSeguro(id) && Object.hasOwn(room?.sim.structures || {}, id)) ? room.sim.structures[id] : null;
        if (!room || !p || p.dead || typeof color !== "string") return;
        if (!/^#[0-9a-fA-F]{6}$/.test(color)) return;
        if (!podeAtualizarCorEstrutura(st, p, socket.id)) return;
        st.color = color;
        socket.to(room.id).emit("structure-updated", { id, color });
    });

    socket.on("open-chest", ({ id } = {}) => {
        const room = rooms[socket.data.roomId];
        if (!room || !idSeguro(id) || !checkRate(socket, "chest", 6, 2000)) return;
        const p = room?.players[socket.id];
        const st = Object.hasOwn(room?.sim.structures || {}, id) ? room.sim.structures[id] : null;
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
        if (!room || !idSeguro(id)) return;
        if (room.chestLocks[id] === socket.id) {
            delete room.chestLocks[id];
            socket.to(room.id).emit("chest-state", { id, open: false });
        }
    });

    socket.on("chest-update", ({ id, slots } = {}) => {
        const room = rooms[socket.data.roomId];
        const st = (idSeguro(id) && Object.hasOwn(room?.sim.structures || {}, id)) ? room.sim.structures[id] : null;
        if (!room || !st || (st.type !== "chest" && st.type !== "loot_bag" && st.type !== "gravestone")) return;
        if (room.chestLocks[id] !== socket.id) return;
        const tamEsperado = Array.isArray(st.slots) ? st.slots.length : 10;
        const limpos = sanitizarSlotsBau(slots, tamEsperado);
        if (!limpos) return;
        st.slots = limpos;
        socket.to(room.id).emit("chest-updated", { id, slots: st.slots });
    });
    
    function finalizarDestruicaoEstrutura(room, id, st) {
        delete room.chestLocks[id];
        room.sim.destroyStructure(id);
        io.to(room.id).emit("structure-destroyed", { id });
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
    }

    socket.on("damage-structure", ({ id, hp, dmg } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const st = (idSeguro(id) && Object.hasOwn(room?.sim.structures || {}, id)) ? room.sim.structures[id] : null;
        if (!room || !p || p.dead || !st || !checkRate(socket, "dmgSt", 16, 1000)) return;
        const hpSeguro = validarDanoEstrutura(st, p, socket.id, Number(hp), Date.now(), Number(dmg) || 0);
        if (hpSeguro === null) return;
        room.sim.damageStructure(id, hpSeguro);
        if (st.hp <= 0) {
            finalizarDestruicaoEstrutura(room, id, st);
        } else {
            io.to(room.id).emit("structure-damaged", { id, hp: st.hp });
        }
    });

    socket.on("destroy-structure", ({ id } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const st = (idSeguro(id) && Object.hasOwn(room?.sim.structures || {}, id)) ? room.sim.structures[id] : null;
        if (!room || !p || p.dead || !st || !checkRate(socket, "dstSt", 10, 2000)) return;
        const w = armaDoJogador(p);
        if (Math.hypot(p.x - st.x, p.y - st.y) > (st.r || 24) + (w.range || 30) + 120) { registrarStrikeCheat(socket, 2); return; }
        if (!podeDestruirEstrutura(st, p)) { registrarStrikeCheat(socket, 3); return; }
        finalizarDestruicaoEstrutura(room, id, st);
    });

    // 🌲 RECURSOS E ARBUSTOS
    socket.on("damage-resource", ({ mapIdx, hp } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const idx = Number(mapIdx);
        const res = Number.isInteger(idx) ? room?.sim.resByIdx[idx] : null;
        if (!room || !p || p.dead || !res || room.sim.destroyedResources[idx] || !checkRate(socket, "res", 16, 1000)) return;
        const hpSeguro = validarDanoRecurso({ ...res, mapIdx: idx }, p, Number(hp), Date.now());
        if (hpSeguro === null) return;
        room.sim.damageResource(idx, hpSeguro, Date.now(), socket.id);
        socket.to(room.id).emit("resource-damaged", { mapIdx: idx, hp: res.hp });
    });

    socket.on("destroy-resource", ({ mapIdx } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const idx = Number(mapIdx);
        const res = Number.isInteger(idx) ? room?.sim.resByIdx[idx] : null;
        if (!room || !p || p.dead || !res || room.sim.destroyedResources[idx] || !checkRate(socket, "dstRes", 12, 2000)) return;
        if (!podeMinerarRecurso(res, p)) { registrarStrikeCheat(socket, 3); return; }
        const w = armaDoJogador(p);
        if (Math.hypot(p.x - res.x, p.y - res.y) > (res.origR || res.r || 40) + (w.range || 30) + 120) { registrarStrikeCheat(socket, 2); return; }
        if (res.type !== "stick" && (res.hp || 0) > (w.damage || 3) + 5) { registrarStrikeCheat(socket, 3); return; }
        room.sim.destroyResource(idx, res.type, Date.now(), socket.id);
        socket.to(room.id).emit("resource-destroyed", { mapIdx: idx });
    });

    socket.on("pick-bush", ({ bushIdx } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const idx = Number(bushIdx);
        const bush = Number.isInteger(idx) ? room?.sim.arbustos[idx] : null;
        if (!room || !p || p.dead || !bush || bush.dead || bush.burning || room.sim.pickedBushes[idx]) return;
        if (!checkRate(socket, "bush", 8, 2000)) return;
        if (Math.hypot(p.x - bush.x, p.y - bush.y) > 220) return;
        room.sim.pickBush(idx, Date.now());
        socket.to(room.id).emit("bush-picked", { bushIdx: idx });
    });

    // 🧟 DANO EM ENTIDADES
    socket.on("entity-hit", ({ kind, id, damage, burn } = {}) => {
        const room = rooms[socket.data.roomId];
        const p = room?.players[socket.id];
        const dmg = Number(damage);
        if (!room || !p || p.dead || !idSeguro(id) || typeof kind !== "string" || !Number.isFinite(dmg) || dmg <= 0) return;
        if (!checkRate(socket, "hit", 16, 1000)) return;

        const agora = Date.now();
        const ent = acharEntidadeSim(room.sim, kind, id);
        if (!ent) return;
        const dist = distanciaEntidadeSim(room.sim, kind, id, p, agora);
        const tiroRecente = p.weapon === 8 || (agora - (p._lastShotAt || 0) <= 2500);
        if (kind === "bird" && !tiroRecente && !ent.resting && !ent.hovering && !ent.isBaby && ent.diveFase !== "dive") {
            return;
        }
        const maxDist = alcanceMaxPorArma(p, tiroRecente, 90);
        if (dist > maxDist) {
            registrarStrikeCheat(socket, 2);
            return;
        }
        if (tiroRecente && dist > 165 && !arcoTemVisaoLivre(room.sim, p.x, p.y, ent.x, ent.y)) {
            registrarStrikeCheat(socket, 2);
            return;
        }

        if (!validarCooldownMelee(p, `${kind}:${id}`, agora)) return;
        const danoSeguro = limitarDanoPorArma(p, dmg, kind === "zombie", tiroRecente && dist > 100);
        const podeFogo = p.weapon === 6;
        if (danoSeguro > 0) room.sim.hitEntity(kind, id, danoSeguro, socket.id, agora, Boolean(burn) && podeFogo);
    });

    // 🎮 Eventos do jogador que a simulação compartilhada entende (plantar, colher, cama, debater, pesca, fogo)
    for (const ev of ["plant-seed", "harvest-plantation", "respawn-bed", "struggle", "fish-caught", "fish-released", "ignite-bush", "ignite-tree", "ignite-plantation", "create-gravestone", "drop-item", "collect-drop"]) {
        socket.on(ev, (data) => {
            const room = rooms[socket.data.roomId];
            if (!room || !room.players[socket.id]) return;
            if (!checkRate(socket, "ev", 20, 1000)) return;
            const pEv = room.players[socket.id];
            const agoraEv = Date.now();
            if (ev === "drop-item" && !checkRate(socket, "drop", 20, 2000)) {
                const safeDrop = sanitizarClientEvent("drop-item", data);
                if (safeDrop?.item) socket.emit("drop-rejected", { targetId: socket.id, item: safeDrop.item });
                return;
            }
            if (ev === "collect-drop" && !checkRate(socket, "collect", 10, 1000)) return;
            if (ev === "plant-seed" && !checkRate(socket, "plant", 5, 2000)) return;
            if (ev === "create-gravestone" && !pEv.dead && (pEv.hp || 100) > 45 && agoraEv - (pEv._lastDmgAt || 0) > 3500) {
                registrarStrikeCheat(socket, 2);
                return;
            }
            const safeData = sanitizarClientEvent(ev, data);
            if (safeData === null) { registrarStrikeCheat(socket, 2); return; }
            if (ev === "respawn-bed") {
                pEv._allowTeleportUntil = agoraEv + 2500;
                pEv._allowHealUntil = agoraEv + 2500;
            }
            room.sim.clientEvent(socket.id, ev, safeData, agoraEv);
        });
    }

    socket.on("disconnect", () => {
        removerEspectador(socket);
        console.log("JOGADOR SAIU:", socket.id);
        const room = rooms[socket.data.roomId];
        if (room) {
            limparEstadoJogadorNaSala(room, socket.id);

            const p = room.players[socket.id];
            const token = socket.data.sessionToken;
            if (p && !p.dead && token) {
                const clan = p.clanId ? room.clans[p.clanId] : null;
                capSessoesDesconectadas(room.disconnectedSessions, 100);
                room.disconnectedSessions[token] = {
                    oldId: socket.id,
                    ip: socket.data._clientIp || null,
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

function montarSnapshotJogadores(players, temEspectador = false) {
    let total = 0;
    for (const _ in players) {
        if (++total > 1) break;
    }
    if (total === 0 || (total <= 1 && !temEspectador)) return null;

    const snap = {};
    for (const pid in players) {
        const p = players[pid];
        snap[pid] = {
            x: Math.round(p.x),
            y: Math.round(p.y),
            angle: r2d(p.angle || 0),
            weapon: p.weapon,
            heldItem: p.heldItem || null,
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
    const secIdx = Math.floor(agora / 1000);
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
                if (sim.worldTime > 0 || sim.zombies.length > 0 || !sim.isDay || sim.dayCount > 1 || sim.isBloodMoon || sim.weather !== "clear") {
                    sim.resetCycle();
                }
                continue; // sala vazia já resetada: economiza CPU na Raspberry Pi 3
            }
        }
        sim.tickSecond(agora);

        // Medicao de RTT real no servidor (a cada 3s por jogador conectado, escalonado)
        for (const pid in room.players) {
            const p = room.players[pid];
            if (!p || ((secIdx + (p.playerNum || 0)) % 3) !== 0) continue;
            const sock = io.sockets.sockets.get(pid);
            if (!sock || !sock.connected) continue;
            const tIni = performance.now();
            sock.timeout(2500).emit("srv-ping", (err) => {
                if (err || !room.players[pid]) return;
                const rtt = Math.min(800, Math.max(0, performance.now() - tIni));
                p._rttMs = p._rttMs === undefined ? rtt : (p._rttMs * 0.7 + rtt * 0.3);
            });
        }
    }
}, 1000);

const TARGET_TICK_MS = 50;
function executarTickSalas() {
    const tLoopIni = performance.now();
    const agora = Date.now();
    for (const roomId in rooms) {
        const room = rooms[roomId];
        room.lastTick = agora;
        let temJogador = false;
        for (const _ in room.players) { temJogador = true; break; }
        let temEspectador = false;
        for (const _ in room.spectators) { temEspectador = true; break; }
        if (!temJogador && !temEspectador) {
            room._prevStepAt = agora;
            continue;
        }

        const tStepIni = performance.now();
        let dt = room._prevStepAt ? (agora - room._prevStepAt) / 16.67 : 3.0;
        if (dt < 0.1) dt = 0.1;
        else if (dt > 6.5) dt = 6.5;
        room._prevStepAt = agora;

        room.sim.tickStep(dt, agora, temEspectador);
        const stepMs = performance.now() - tStepIni;
        room._avgStepMs = room._avgStepMs === undefined ? stepMs : (room._avgStepMs * 0.92 + stepMs * 0.08);

        const playersSnap = montarSnapshotJogadores(room.players, temEspectador);
        if (playersSnap) io.to(room.id).volatile.emit("players-update", playersSnap);

        // Entidades enviadas de forma confiavel por regiao (evita que .volatile apos players-update torne zumbis invisiveis)
        const snap = room.sim.getEntitiesSnapshot();
        const chefes = idsDeChefes(room.sim);
        if (temJogador) {
            for (const g of agruparPorCelula(room.players)) {
                const pkt = filtrarSnapshot(snap, g.cx, g.cy, chefes);
                for (let ii = 0; ii < g.ids.length; ii++) {
                    const sock = io.sockets.sockets.get(g.ids[ii]);
                    if (!sock) continue;
                    const wb = sock.conn && sock.conn.writeBuffer ? sock.conn.writeBuffer.length : 0;
                    if (wb <= 5) sock.emit("entities-update", pkt);
                }
            }
        }
        if (temEspectador) {
            for (const g of agruparPorCelula(room.spectators)) {
                io.to(g.ids).volatile.emit("entities-update", filtrarSnapshot(snap, g.cx, g.cy, chefes));
            }
        }

        // Fauna: 10 Hz quando calma; sobe para 20 Hz se houver abelha defendendo ou falcao em rasante
        let faunaEmCombate = false;
        const sBees = room.sim.bees;
        for (let bi = 0; bi < sBees.length; bi++) {
            if (sBees[bi].active && sBees[bi].state === "defend") { faunaEmCombate = true; break; }
        }
        if (!faunaEmCombate) {
            const sBirds = room.sim.birds;
            for (let bi = 0; bi < sBirds.length; bi++) {
                if (sBirds[bi].active && sBirds[bi].diveFase === "dive") { faunaEmCombate = true; break; }
            }
        }
        room.wildTick = (room.wildTick || 0) + 1;
        const grupo = room.wildTick & 1;
        let idx = 0;
        for (const pid in room.players) {
            const turno = (idx++ & 1) === grupo;
            if (!faunaEmCombate && !turno) continue;
            const sock = io.sockets.sockets.get(pid);
            if (sock) sock.emit("wildlife-update", room.sim.getWildlifeFor(room.players[pid]));
        }
        if (temEspectador) {
            for (const sid in room.spectators) {
                if ((idx++ & 1) !== grupo) continue;
                const sock = io.sockets.sockets.get(sid);
                if (sock) sock.volatile.emit("wildlife-update", room.sim.getWildlifeFor(room.spectators[sid]));
            }
        }
    }
    const gastoMs = performance.now() - tLoopIni;
    if (gastoMs > 30 && (!executarTickSalas._logAt || agora - executarTickSalas._logAt >= 10000)) {
        executarTickSalas._logAt = agora;
        const br = rooms.brasil;
        console.log(`[PERF] loop=${gastoMs.toFixed(1)}ms stepAvg=${(br?._avgStepMs || 0).toFixed(1)}ms`);
    }
    setTimeout(executarTickSalas, Math.max(12, Math.round(TARGET_TICK_MS - gastoMs)));
}
setTimeout(executarTickSalas, TARGET_TICK_MS);

app.get("/", (req, res) => {
    res.status(200).json({ ok: true, service: "zumi-server" });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, "0.0.0.0", () => {
    console.log("=================================");
    console.log(" ZUMI.IO MULTIPLAYER ONLINE");
    console.log(" Porta:", PORT);
    console.log("=================================");
});