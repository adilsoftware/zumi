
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

const players = {};

io.on("connection", (socket) => {
    console.log("NOVO JOGADOR:", socket.id);

    players[socket.id] = {
        x: 13000,
        y: 10500,
        angle: 0,
        weapon: 0,
        accessory: null,
        attacking: false,
        attackProgress: 0,
        hp: 100,
        maxHp: 100,
        dead: false
    };

    socket.on("player-movement", (data) => {
        if (!players[socket.id] || !data) return;

        players[socket.id].x = data.x;
        players[socket.id].y = data.y;
        players[socket.id].angle = data.angle;
        players[socket.id].weapon = data.weapon || 0;
        players[socket.id].accessory = data.accessory || null;
        players[socket.id].attacking = data.attacking || false;
        players[socket.id].attackProgress = data.attackProgress || 0;
        players[socket.id].hp = data.hp ?? players[socket.id].hp;
        players[socket.id].dead = data.dead || false;
    });

    socket.on("pvp-hit", (data) => {
        if (!data?.targetId) return;

        const target = io.sockets.sockets.get(data.targetId);

        if (target && players[data.targetId]) {
            target.emit("take-damage", {
                damage: data.damage,
                attackerId: socket.id
            });
        }
    });

    socket.on("player-died", () => {
        if (players[socket.id]) {
            players[socket.id].dead = true;
            players[socket.id].hp = 0;
            io.emit("player-eliminated", socket.id);
        }
    });

    socket.on("disconnect", () => {
        console.log("JOGADOR SAIU:", socket.id);

        delete players[socket.id];

        io.emit("player-disconnected", socket.id);
    });
});

setInterval(() => {
    if (Object.keys(players).length > 0) {
        io.emit("players-update", players);
    }
}, 30);

const PORT = process.env.PORT || 3001;

server.listen(PORT, "0.0.0.0", () => {
    console.log("=================================");
    console.log(" ZUMI.IO MULTIPLAYER ONLINE");
    console.log(" Porta:", PORT);
    console.log("=================================");
});
