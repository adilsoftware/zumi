// src/net/multiplayer.js
import { io } from "https://cdn.socket.io/4.8.4/socket.io.esm.min.js";
import { ESTRUTURAS_BASE, colocarEstruturaBase, destruirEstrutura, drawPlayer, marcadoresBase, player } from '../entities/player.js';
import { canvas, state } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { SONS, tocarSom } from '../audio/sounds.js';
import { SpatialGrid } from '../world/spatialGrid.js';

export const SERVERS = {
    brasil: { name: "🇧🇷 Brasil", room: "brasil", url: null }
};

let socket = null;
let onWorldInitCallback = null;
let pendingJoin = null;
export const otherPlayers = {};

export function getMeuSocketId() {
    return socket?.id || "local";
}

export function gerarIdEstrutura() {
    return `${getMeuSocketId()}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

function getServerUrl(serverId = "brasil") {
    const srv = SERVERS[serverId];
    if (srv && srv.url) return srv.url;
    const host = window.location.hostname || "localhost";
    return `http://${host}:3001`;
}

export function conectarMultiplayer(joinInfo = {}, onWorldInit = null) {
    const serverId = joinInfo.serverId || state.currentServer || "brasil";
    const playerName = joinInfo.playerName || player.name || "Zumi.io";

    onWorldInitCallback = onWorldInit;
    pendingJoin = { serverId, name: playerName };

    if (socket && socket.connected) {
        socket.emit("join-server", pendingJoin);
        return;
    }

    if (socket) {
        socket.disconnect();
        socket = null;
    }

    socket = io(getServerUrl(serverId), {
        transports: ["websocket", "polling"]
    });

    socket.on("connect", () => {
        console.log("🟢 CONECTADO AO MULTIPLAYER! ID:", socket.id);
        if (pendingJoin) socket.emit("join-server", pendingJoin);
    });

    socket.on("world-init", (data) => {
        if (onWorldInitCallback) {
            const cb = onWorldInitCallback;
            onWorldInitCallback = null;
            cb(data);
        }
        enviarPosicao();
    });

    socket.on("players-update", (serverPlayers) => {
        const ids = Object.keys(serverPlayers);

        ids.forEach((id) => {
            if (id !== socket.id) {
                const sP = serverPlayers[id];
                if (sP.dead) {
                    delete otherPlayers[id];
                    return;
                }
                if (!otherPlayers[id]) {
                    otherPlayers[id] = { ...sP };
                } else {
                    otherPlayers[id].x += (sP.x - otherPlayers[id].x) * 0.4;
                    otherPlayers[id].y += (sP.y - otherPlayers[id].y) * 0.4;
                    otherPlayers[id].angle = sP.angle;
                    otherPlayers[id].weapon = sP.weapon;
                    otherPlayers[id].accessory = sP.accessory;
                    otherPlayers[id].attacking = sP.attacking;
                    otherPlayers[id].attackProgress = sP.attackProgress || 0;
                    otherPlayers[id].hp = sP.hp;
                    otherPlayers[id].maxHp = sP.maxHp || 100;
                    otherPlayers[id].dead = sP.dead || false;
                    otherPlayers[id].hidden = sP.hidden || false;
                    otherPlayers[id].name = sP.name || "Zumi.io";
                }
            }
        });

        Object.keys(otherPlayers).forEach((id) => {
            if (!serverPlayers[id] || serverPlayers[id].dead) {
                delete otherPlayers[id];
            }
        });
    });

    // 🩸 TOMAR DANO PVP (SEM KNOCKBACK)
    socket.on("take-damage", (data) => {
        if (player.dead) return;
        player.hp -= data.damage;
        createParticles(player.x, player.y, "#ff4d4d", 8, 1.2, null, true);
        state.screenShake = Math.max(state.screenShake, 5);
        tocarSom(SONS.erro);
        enviarPosicao();
    });

    socket.on("player-eliminated", (id) => {
        if (otherPlayers[id]) {
            createParticles(otherPlayers[id].x, otherPlayers[id].y, "#ff4d4d", 16, 1.5, null, true);
            delete otherPlayers[id];
        }
    });

    socket.on("player-disconnected", (id) => {
        delete otherPlayers[id];
    });

    // 🧱 ESTRUTURAS RECEBIDAS DA REDE
    socket.on("structure-placed", (obj) => {
        aplicarEstruturaRede(obj);
    });

    socket.on("structure-updated", ({ id, color }) => {
        const r = state.resources.find(item => item.id === id && item.alive);
        if (r && color) r.color = color;
    });

    socket.on("chest-updated", ({ id, slots }) => {
        const r = state.resources.find(item => item.id === id && item.alive);
        if (r && r.type === "chest" && Array.isArray(slots)) {
            r.slots = slots.map(s => (s ? { ...s } : null));
        }
    });

    socket.on("structure-destroyed", ({ id }) => {
        const r = state.resources.find(item => item.id === id && item.alive);
        if (r) destruirEstrutura(r, true);
    });

    // 🌲 RECURSOS E ARBUSTOS RECEBIDOS DA REDE
    socket.on("resource-damaged", ({ mapIdx, hp }) => {
        const res = state.mapResourcesByIdx[mapIdx];
        if (res && res.alive) res.hp = hp;
    });

    socket.on("resource-destroyed", ({ mapIdx }) => {
        const res = state.mapResourcesByIdx[mapIdx];
        if (res && res.alive) {
            res.alive = false;
            res.respawnTimer = 0;
            if (res.ref) res.ref.active = false;
        }
    });

    socket.on("resource-respawned", ({ mapIdx }) => {
        const res = state.mapResourcesByIdx[mapIdx];
        if (res && !res.alive) {
            res.alive = true;
            res.respawnTimer = 0;
            res.hp = res.maxHp || 100;
            if (res.ref) res.ref.active = true;
        }
    });

    socket.on("bush-picked", ({ bushIdx }) => {
        const b = state.bushesByIdx[bushIdx];
        if (b && b.isBerryBush) {
            b.hasFruit = false;
            b.respawnTimer = 0;
        }
    });

    socket.on("bush-respawned", ({ bushIdx }) => {
        const b = state.bushesByIdx[bushIdx];
        if (b && b.isBerryBush) {
            b.hasFruit = true;
            b.respawnTimer = 0;
        }
    });
}

export function aplicarEstruturaRede(obj) {
    if (!obj || !obj.id) return;
    if (state.resources.some(r => r.id === obj.id)) return;

    if (ESTRUTURAS_BASE.includes(obj.type)) {
        colocarEstruturaBase(obj.type, obj.x, obj.y, true, obj);
    } else {
        const nova = { ...obj, alive: true };
        state.resources.push(nova);
        SpatialGrid.insertStatic(nova);
        if (nova.type === "base_marker") marcadoresBase.push(nova);
    }
}

export function enviarEstrutura(obj) {
    if (!socket || !socket.connected || !obj) return;
    socket.emit("place-structure", obj);
}

export function enviarCorEstrutura(id, color) {
    if (!socket || !socket.connected) return;
    socket.emit("update-structure-color", { id, color });
}

export function enviarBauAtualizado(id, slots) {
    if (!socket || !socket.connected) return;
    socket.emit("chest-update", { id, slots });
}

export function enviarEstruturaDestruida(id) {
    if (!socket || !socket.connected) return;
    socket.emit("destroy-structure", { id });
}

export function enviarRecursoDanificado(mapIdx, hp) {
    if (!socket || !socket.connected || mapIdx === undefined) return;
    socket.emit("damage-resource", { mapIdx, hp });
}

export function enviarRecursoDestruido(mapIdx, type) {
    if (!socket || !socket.connected || mapIdx === undefined) return;
    socket.emit("destroy-resource", { mapIdx, type });
}

export function enviarArbustoColhido(bushIdx) {
    if (!socket || !socket.connected || bushIdx === undefined) return;
    socket.emit("pick-bush", { bushIdx });
}

export function avisarMorteServidor() {
    if (!socket || !socket.connected) return;
    socket.emit("player-died");
}

export function causarDanoPvP(targetId, damage) {
    if (!socket || !socket.connected) return;
    socket.emit("pvp-hit", { targetId, damage });
}

export function enviarPosicao() {
    if (!socket || !socket.connected || !state.isGameStarted) return;
    socket.emit("player-movement", {
        x: player.x,
        y: player.y,
        angle: player.angle,
        weapon: player.weapon,
        accessory: player.accessory,
        attacking: player.attacking,
        attackProgress: player.attackProgress || 0,
        hp: player.hp,
        maxHp: player.maxHp,
        dead: player.dead,
        hidden: player.hidden,
        name: player.name || "Zumi.io"
    });
}

// 🎨 Desenha os outros sobreviventes
export function desenharOutrosJogadores(ctx, camX, camY) {
    const ids = Object.keys(otherPlayers);

    // 📡 RADAR VISUAL
    if (canvas) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
        ctx.fillRect(canvas.width - 260, 80, 250, 52);
        ctx.strokeStyle = "#2ecc71";
        ctx.lineWidth = 2;
        ctx.strokeRect(canvas.width - 260, 80, 250, 52);

        ctx.fillStyle = "#2ecc71";
        ctx.font = "bold 13px Arial";
        ctx.textAlign = "left";
        ctx.fillText(`👥 Jogadores na sala: ${ids.length + 1}`, canvas.width - 250, 100);

        if (ids.length === 0) {
            ctx.fillStyle = "#ff4d4d";
            ctx.fillText(`Aguardando outro jogador...`, canvas.width - 250, 120);
        } else {
            const first = otherPlayers[ids[0]];
            const dist = Math.round(Math.hypot(player.x - first.x, player.y - first.y));
            ctx.fillStyle = "#f1c40f";
            ctx.fillText(`Amigo a: ${dist}px de você`, canvas.width - 250, 120);
        }
        ctx.restore();
    }

    // 🧍 Renderiza os outros jogadores
    ids.forEach(id => {
        const p = otherPlayers[id];
        if (p.dead) return;

        const screenX = p.x - camX;
        const screenY = p.y - camY;

        drawPlayer(ctx, screenX, screenY, p.angle, p.hidden, p);

        if (p.hidden) return; // Escondido no arbusto/cabana não entrega a barra e o nome

        // Barra de Vida e Nome
        const barW = 38;
        const barH = 5;
        const hpPct = Math.max(0, Math.min(1, (p.hp !== undefined ? p.hp : 100) / (p.maxHp || 100)));

        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
        ctx.fillRect(screenX - barW / 2, screenY - 32, barW, barH);
        ctx.fillStyle = hpPct > 0.3 ? "#2ecc71" : "#e74c3c";
        ctx.fillRect(screenX - barW / 2, screenY - 32, barW * hpPct, barH);
        ctx.strokeStyle = "#202020";
        ctx.lineWidth = 1;
        ctx.strokeRect(screenX - barW / 2, screenY - 32, barW, barH);

        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
        ctx.lineWidth = 3;
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";
        const nome = p.name || "Zumi.io";
        ctx.strokeText(nome, screenX, screenY - 39);
        ctx.fillText(nome, screenX, screenY - 39);
        ctx.restore();
    });
}