
// src/net/multiplayer.js
import { io } from "https://cdn.socket.io/4.8.4/socket.io.esm.min.js";
import { player, drawPlayer } from '../entities/player.js';
import { canvas, state } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { SONS, tocarSom } from '../audio/sounds.js';

let socket = null;
export const otherPlayers = {};

function getServerUrl() {
    // Se a página foi aberta pelo IP externo, local ou localhost, ele pega o IP e usa a porta 3001 do seu pai!
    const host = window.location.hostname || "localhost";
    return `http://${host}:3001`;
}

export function conectarMultiplayer() {
    if (socket && socket.connected) return;

    socket = io(getServerUrl(), {
        transports: ["websocket", "polling"]
    });

    socket.on("connect", () => {
        console.log("🟢 CONECTADO AO MULTIPLAYER! ID:", socket.id);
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

    // 💀 Outro jogador morreu: efeito visual de eliminação
    socket.on("player-eliminated", (id) => {
        if (otherPlayers[id]) {
            createParticles(otherPlayers[id].x, otherPlayers[id].y, "#ff4d4d", 16, 1.5, null, true);
            delete otherPlayers[id];
        }
    });

    socket.on("player-disconnected", (id) => {
        delete otherPlayers[id];
    });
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
    if (!socket || !socket.connected) return;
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
        dead: player.dead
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

        drawPlayer(ctx, screenX, screenY, p.angle, false, p);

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
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Sobrevivente", screenX, screenY - 38);
        ctx.restore();
    });
}
