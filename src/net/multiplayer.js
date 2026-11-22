import { io } from "https://cdn.socket.io/4.8.4/socket.io.esm.min.js";
import { ESTRUTURAS_BASE, adicionarAoInventario, colocarEstruturaBase, destruirEstrutura, drawPlayer, marcadoresBase, player } from '../entities/player.js';
import { LIMITES } from '../data/recipes.js';
import { LUAS } from '../data/moons.js';
import { arrows, canvas, isMobile, jaguars, state, zombieSpits } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { SONS, tocarSom, tocarSomExplosao, tocarSomLua, tocarSomTrovao } from '../audio/sounds.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { hintSystem } from '../ui/hud.js';
import { limparTextoChat } from './nameFilter.js';
import { criarZonaFogoRaio, weatherState } from '../world/weather.js';

export const SERVERS = {
    brasil:    { name: "🇧🇷 Brasil", room: "brasil", url: null },
    argentina: { name: "🇦🇷 Argentina", room: "argentina", url: null },
    eua:       { name: "🇺🇸 Estados Unidos", room: "eua", url: null },
    europa:    { name: "🇪🇺 Europa", room: "europa", url: null },
    japao:     { name: "🇯🇵 Japão", room: "japao", url: null }
};

let socket = null;
let onWorldInitCallback = null;
let pendingJoin = null;
let onServerFullCallback = null;

export const otherPlayers = {};
let localBridge = null;
export function setLocalSimBridge(bridge) {
    localBridge = bridge;
}
const pendingClanRequests = new Set();
let clanToastQueue = [];

function renderizarToastCla() {
    const box = document.getElementById("clanRequestToast");
    if (!box) return;
    if (clanToastQueue.length === 0 || !state.isGameStarted || player.dead) {
        box.style.display = "none";
        box.innerHTML = "";
        return;
    }
    const req = clanToastQueue[0];
    box.style.display = "flex";
    box.innerHTML = `
        <div style="font-size:13px; font-weight:bold; text-align:center;">
            🛡️ <span style="color:#f1c40f;">${req.requesterName}</span> quer entrar no seu clã!
        </div>
        <div style="display:flex; gap:8px; justify-content:center;">
            <button onclick="responderPedidoCla('${req.clanId}','${req.requesterId}',true)" style="background:#2ecc71; border:none; color:#fff; padding:5px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">Aceitar</button>
            <button onclick="responderPedidoCla('${req.clanId}','${req.requesterId}',false)" style="background:#e74c3c; border:none; color:#fff; padding:5px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">Recusar</button>
        </div>
    `;
}
export function getMeuSocketId() {
    return socket?.id || "local";
}

export function gerarIdEstrutura() {
    return `${getMeuSocketId()}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

function getServerUrl(serverId = "brasil") {
    const srv = SERVERS[serverId];
    if (srv && srv.url) return srv.url;
    if (window.location.protocol === "https:") return window.location.origin;
    const host = window.location.hostname || "localhost";
    return `http://${host}:3001`;
}
export function getServerBaseUrl(serverId = "brasil") {
    return getServerUrl(serverId);
}
export function nomeComTag(nome, clanTag) {
    const base = nome || "Zumi.io";
    return clanTag ? `[${clanTag}] ${base}` : base;
}

export function podeAtravessarPortao(res) {
    if (!res || res.type !== "gate_wood") return false;
    if (!res.ownerId || res.ownerId === getMeuSocketId()) return true;
    if (player.clanId && res.clanId && player.clanId === res.clanId) return true;
    if (player.clanId) {
        const meuCla = (state.clans || []).find(c => c.id === player.clanId);
        if (meuCla && meuCla.members.some(m => m.id === res.ownerId)) return true;
    }
    return false;
}

export function atualizarUICla() {
    const errEl = document.getElementById("clanErrorMsg");
    const memberView = document.getElementById("clanMemberView");
    const guestView = document.getElementById("clanGuestView");
    const myTitle = document.getElementById("myClanTitle");
    const myMembers = document.getElementById("myClanMembers");
    const listBox = document.getElementById("clanListBox");
    const reqBox = document.getElementById("clanRequestsBox");
    if (!memberView || !guestView) return;

    const meuId = getMeuSocketId();
    const meuCla = (state.clans || []).find(c => c.members.some(m => m.id === meuId));

    if (meuCla) {
        player.clanId = meuCla.id;
        player.clanTag = meuCla.tag;
        pendingClanRequests.clear();
        memberView.style.display = "flex";
        guestView.style.display = "none";
        if (myTitle) myTitle.textContent = `[${meuCla.tag}] ${meuCla.name}`;
        if (myMembers) {
            myMembers.innerHTML = meuCla.members.map(m =>
                `<div style="background:rgba(255,255,255,0.06); padding:7px 10px; border-radius:8px; font-size:14px; display:flex; justify-content:space-between;">
                    <span>${m.name}</span>
                    <span style="color:#2ecc71; font-size:12px;">${m.id === meuCla.ownerId ? "👑 Líder" : "Membro"}</span>
                </div>`
            ).join("");
        }
        if (reqBox) {
            const pedidos = meuCla.requests || [];
            if (meuCla.ownerId === meuId && pedidos.length > 0) {
                reqBox.style.display = "flex";
                reqBox.innerHTML = `<div style="font-size:12px; font-weight:bold; color:#f1c40f;">Pedidos pendentes (${pedidos.length}):</div>` +
                    pedidos.map(r =>
                        `<div style="background:rgba(241,196,15,0.12); padding:6px 10px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; gap:6px;">
                            <span style="font-size:13px;">${r.name}</span>
                            <div style="display:flex; gap:5px;">
                                <button onclick="responderPedidoCla('${meuCla.id}','${r.id}',true)" style="background:#2ecc71; border:none; color:#fff; padding:4px 9px; border-radius:6px; font-weight:bold; cursor:pointer; font-size:12px;">✓</button>
                                <button onclick="responderPedidoCla('${meuCla.id}','${r.id}',false)" style="background:#e74c3c; border:none; color:#fff; padding:4px 9px; border-radius:6px; font-weight:bold; cursor:pointer; font-size:12px;">✕</button>
                            </div>
                        </div>`
                    ).join("");
            } else {
                reqBox.style.display = "none";
                reqBox.innerHTML = "";
            }
        }
    } else {
        player.clanId = null;
        player.clanTag = "";
        clanToastQueue = [];
        renderizarToastCla();
        if (reqBox) reqBox.style.display = "none";
        memberView.style.display = "none";
        guestView.style.display = "flex";
        if (listBox) {
            if (!state.clans || state.clans.length === 0) {
                listBox.innerHTML = `<div style="color:#7f8c8d; font-size:13px; text-align:center; padding:12px;">Nenhum clã criado nesta sala ainda.</div>`;
            } else {
                listBox.innerHTML = state.clans.map(c => {
                    const jaPediu = pendingClanRequests.has(c.id) || (c.requests || []).some(r => r.id === meuId);
                    return `<div style="background:rgba(255,255,255,0.06); padding:8px 10px; border-radius:10px; display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <strong style="color:#2ecc71;">[${c.tag}]</strong> ${c.name}
                            <span style="color:#95a5a6; font-size:12px;">(${c.members.length})</span>
                        </div>
                        <button ${jaPediu ? "disabled" : `onclick="entrarNoCla('${c.id}')"`} style="background:${jaPediu ? "#555" : "#3498db"}; border:none; color:#fff; padding:5px 12px; border-radius:8px; font-weight:bold; cursor:${jaPediu ? "not-allowed" : "pointer"};">${jaPediu ? "Pedido enviado" : "Pedir entrada"}</button>
                    </div>`;
                }).join("");
            }
        }
    }
    if (errEl) errEl.style.display = "none";
}

export function criarCla(tag, name) {
    if (!socket || !socket.connected) {
        const errEl = document.getElementById("clanErrorMsg");
        if (errEl) { errEl.textContent = "Conecte a um servidor para criar um clã!"; errEl.style.display = "block"; }
        return;
    }
    socket.emit("create-clan", { tag, name });
}

export function entrarNoCla(clanId) {
    if (!socket || !socket.connected) return;
    if (pendingClanRequests.has(clanId)) return;
    pendingClanRequests.add(clanId);
    atualizarUICla();
    socket.emit("join-clan", { clanId });
}

export function responderPedidoCla(clanId, requesterId, accept) {
    if (!socket || !socket.connected) return;
    clanToastQueue = clanToastQueue.filter(r => !(r.clanId === clanId && r.requesterId === requesterId));
    renderizarToastCla();
    socket.emit("respond-clan-request", { clanId, requesterId, accept });
}

window.responderPedidoCla = responderPedidoCla;

export function sairDoCla() {
    if (!socket || !socket.connected) return;
    socket.emit("leave-clan");
}

window.entrarNoCla = entrarNoCla;

export function abrirPainelCla() {
    const p = document.getElementById("clanPanel");
    if (!p) return;
    state.craftingOpen = false;
    state.inventoryOpen = false;
    atualizarUICla();
    p.style.display = "flex";
}

export function fecharPainelCla() {
    const p = document.getElementById("clanPanel");
    if (p) p.style.display = "none";
}

export function aplicarEstadoMundo(data) {
    if (!data) return;
    const eraDia = state.isDay;
    const climaAnterior = weatherState.current;

    if (data.worldTime !== undefined) state.worldTime = data.worldTime;
    if (data.isDay !== undefined) state.isDay = data.isDay;
    if (data.dayCount !== undefined) state.dayCount = data.dayCount;
    if (data.isBloodMoon !== undefined) state.isBloodMoon = data.isBloodMoon;

    if (data.currentMoonId !== undefined) {
        state.currentMoon = data.currentMoonId ? (LUAS.find(l => l.id === data.currentMoonId) || null) : null;
    }

    if (eraDia && !state.isDay) {
    state.avisouAnoitecer = false;
    if (state.isBloodMoon) {
        state.showBloodMoonText = 180;
        tocarSomLua(null, true);
    } else if (state.currentMoon) {
        state.moonBannerTimer = 300;
        tocarSomLua(state.currentMoon.id, false);
    }
}
    if (data.weather && data.weather !== climaAnterior) {
        weatherState.current = data.weather;
        weatherState.isRaining = (data.weather === "rain" || data.weather === "storm");
        state.isRaining = weatherState.isRaining;
        state.currentWeather = data.weather;

        if (state.isGameStarted && !player.dead) {
            if (data.weather === "cloudy") hintSystem.show("O céu está ficando nublado...", "tip");
            else if (data.weather === "rain") hintSystem.show("Começou a chover!", "tip");
            else if (data.weather === "storm") {
                hintSystem.show("TEMPESTADE SE APROXIMANDO! Cuidado com os raios!", "alert");
                weatherState.rainTextTimer = 240;
            }
        }
    }
}

export function sincronizarEntidadesRede(ent) {
    if (!ent) return;

    const atualizarLista = (listaLocal, listaSrv, criarFn) => {
        const porId = new Map(listaLocal.map(item => [item.id, item]));
        const novaLista = [];
        listaSrv.forEach(s => {
            let item = porId.get(s.id);
            if (!item) {
                item = criarFn(s);
                item.targetX = s.x; item.targetY = s.y; item.targetAngle = s.angle || 0;
            } else {
                item.targetX = s.x; item.targetY = s.y; item.targetAngle = s.angle || 0;
                Object.assign(item, {
                    hp: s.hp, maxHp: s.maxHp, r: s.r,
                    type: s.type ?? item.type,
                    clothesVariant: s.clothesVariant ?? item.clothesVariant,
                    attackProgress: s.attackProgress ?? item.attackProgress,
                    fuse: s.fuse ?? item.fuse,
                    estado: s.estado ?? item.estado,
                    isDashing: s.isDashing ?? item.isDashing,
                    burning: Boolean(s.burning),
                    mutation: s.mutation ?? item.mutation ?? null,
                    dashState: s.dashState ?? item.dashState ?? "idle"
                });
            }
            novaLista.push(item);
        });
        listaLocal.length = 0;
        novaLista.forEach(n => listaLocal.push(n));
    };

    if (Array.isArray(ent.zombies)) atualizarLista(state.zombies, ent.zombies, (s) => {
        if (s.type === "bomber" && !state.avisouBomber) {
            state.avisouBomber = true;
            hintSystem.show("AVISO: Zumbi Explosivo! Mate-o de longe ou fuja antes que ele exploda.", "alert");
        }
        if (s.type === "brute" && !state.avisouBrute) {
            state.avisouBrute = true;
            hintSystem.show("AVISO: Brutamontes! Lento, mas aguenta muito dano e bate forte.", "alert");
        }
        return { ...s, active: true, atkCooldown: 0 };
    });
    if (Array.isArray(ent.jaguars)) atualizarLista(jaguars, ent.jaguars, (s) => ({ ...s, alive: true }));
    if (Array.isArray(ent.animals)) atualizarLista(state.animals, ent.animals, (s) => ({ ...s, alive: true, color: "#8d6e63" }));
}

export function interpolarEntidadesRede(dt) {
    if (!state.isMultiplayer) return;
    const f = Math.min(0.85, 0.22 * dt);
    const lerpLista = (lista) => {
        for (let i = 0; i < lista.length; i++) {
            const e = lista[i];
            if (e.targetX !== undefined) {
                e.x += (e.targetX - e.x) * f;
                e.y += (e.targetY - e.y) * f;
                e.angle = e.targetAngle ?? e.angle;
            }
        }
    };
    lerpLista(state.zombies);
    lerpLista(jaguars);
    lerpLista(state.animals);
}

export function conectarMultiplayer(joinInfo = {}, onWorldInit = null, onServerFull = null) {
    const serverId = joinInfo.serverId || state.currentServer || "brasil";
    const playerName = joinInfo.playerName || player.name || "Zumi.io";

    onWorldInitCallback = onWorldInit;
    onServerFullCallback = onServerFull;
    pendingJoin = { serverId, name: playerName };

    if (socket && socket.connected) {
        socket.emit("join-server", pendingJoin);
        return;
    }

    if (socket) {
        socket.disconnect();
        socket = null;
    }

    socket = io(getServerUrl(serverId), { transports: ["websocket", "polling"] });

    socket.on("connect", () => {
        console.log("🟢 CONECTADO AO MULTIPLAYER! ID:", socket.id);
        if (pendingJoin) socket.emit("join-server", pendingJoin);
    });

    socket.on("world-init", (data) => {
        if (Array.isArray(data.clans)) {
            state.clans = data.clans;
            atualizarUICla();
        }
        if (onWorldInitCallback) {
            const cb = onWorldInitCallback;
            onWorldInitCallback = null;
            cb(data);
        }
        enviarPosicao();
    });
      socket.on("server-full", (msg) => {
    if (onServerFullCallback) {
        const cb = onServerFullCallback;
        onServerFullCallback = null;
        cb(msg);
    }
    });
    socket.on("world-state", (data) => aplicarEstadoMundo(data));

   socket.on("clans-update", (clans) => {
        state.clans = clans || [];
        const meuId = getMeuSocketId();
        const meuCla = state.clans.find(c => c.members.some(m => m.id === meuId));
        if (meuCla && meuCla.ownerId === meuId) {
            const idsAtivos = new Set((meuCla.requests || []).map(r => r.id));
            clanToastQueue = clanToastQueue.filter(q => q.clanId === meuCla.id && idsAtivos.has(q.requesterId));
        } else {
            clanToastQueue = [];
        }
        renderizarToastCla();
        atualizarUICla();
    });

    socket.on("clan-join-request", (req) => {
        if (!req || !req.requesterId) return;
        if (!clanToastQueue.some(q => q.clanId === req.clanId && q.requesterId === req.requesterId)) {
            clanToastQueue.push(req);
            renderizarToastCla();
            tocarSom(SONS.cla_pedido);
        }
    });

    socket.on("clan-request-result", ({ clanId, accepted, clanName }) => {
        if (clanId) pendingClanRequests.delete(clanId);
        atualizarUICla();
        tocarSom(accepted ? SONS.cla_aceito : SONS.erro);
        hintSystem.show(
            accepted ? `Você foi aceito no clã ${clanName}!` : `Seu pedido para ${clanName} foi recusado.`,
            accepted ? "tip" : "alert"
        );
    });

    socket.on("clan-error", (msg) => {
        const errEl = document.getElementById("clanErrorMsg");
        if (errEl) { errEl.textContent = msg; errEl.style.display = "block"; }
    });

    socket.on("weather-lightning", ({ x, y }) => {
        if (!state.isGameStarted || player.dead) return;
        weatherState.lightningFlash = 1.0;
        state.screenShake = Math.max(state.screenShake, 16);
        try { tocarSomTrovao(state.musicEnabled); } catch (e) {}

        const segmentos = [];
        let currX = x + (Math.random() - 0.5) * 180;
        let currY = y - 800;
        for (let s = 0; s < 12; s++) {
            const nextX = (s === 11) ? x : (currX + (x - currX) * 0.35 + (Math.random() - 0.5) * 45);
            const nextY = currY + 800 / 12;
            segmentos.push({ x1: currX, y1: currY, x2: nextX, y2: nextY });
            currX = nextX; currY = nextY;
        }
        weatherState.activeLightnings.push({ x, y, segmentos, life: 9 });
        createParticles(x, y, "#ffffff", 14, 2.0);
        createParticles(x, y, "#ff9800", 10, 1.6);

        if (Math.hypot(player.x - x, player.y - y) < player.r + 32) {
            player.hp -= 20;
            player.burnTimer = 180;
            state.screenShake = Math.max(state.screenShake, 24);
            hintSystem.show("VOCÊ FOI ATINGIDO POR UM RAIO! ENTRE NA ÁGUA!", "alert");
        }
        criarZonaFogoRaio(x, y);
    });

    socket.on("entities-update", (ent) => {
        if (state.isMultiplayer) sincronizarEntidadesRede(ent);
    });

    socket.on("entity-killed", ({ kind, id, killerId, x, y }) => {
        if (kind === "zombie") {
            const idx = state.zombies.findIndex(z => z.id === id);
            if (idx !== -1) state.zombies.splice(idx, 1);
            createParticles(x, y, "#6aff6a", 8, 1.0, null, true);
        } else if (kind === "jaguar") {
            const idx = jaguars.findIndex(j => j.id === id);
            if (idx !== -1) jaguars.splice(idx, 1);
            createParticles(x, y, "#d3a625", 10, 1.0, null, true);
            if (killerId === socket.id) adicionarAoInventario("meat", 2);
        } else if (kind === "animal") {
            const idx = state.animals.findIndex(a => a.id === id);
            if (idx !== -1) state.animals.splice(idx, 1);
            createParticles(x, y, "#fce4ec", 8, 1.0, null, true);
            if (killerId === socket.id) adicionarAoInventario("meat", 1);
        }
        if (killerId === socket.id && kind === "zombie") {
            player.kills = (player.kills || 0) + 1;
        }
    });

        socket.on("zombie-spit", (spit) => {
        if (Math.hypot(spit.x - player.x, spit.y - player.y) < 900) {
            tocarSom(SONS.cuspe_disparo);
        }
        zombieSpits.push({
            x: spit.x, y: spit.y, vx: spit.vx, vy: spit.vy,
            dist: 0, maxDist: 450, active: true,
            damage: spit.damage || 12,
            isFire: Boolean(spit.isFire),
            isRadioactive: Boolean(spit.isRadioactive)
        });
    });

        socket.on("zombie-exploded", ({ id, x, y, r, toxic }) => {
        const idx = state.zombies.findIndex(z => z.id === id);
        if (idx !== -1) state.zombies.splice(idx, 1);
        state.explosions.push({ x, y, life: 26, max: 26, r: r || 140 });
        createParticles(x, y, "#ff9800", 18, 2.2);
        createParticles(x, y, "#ffeb3b", 12, 1.8);
        createParticles(x, y, "#424242", 10, 1.4);
        state.screenShake = Math.max(state.screenShake, 18);
        try { tocarSomExplosao(Boolean(toxic)); } catch (e) {}
        if (toxic) {
            state.toxicClouds.push({ x, y, r: r || 140, life: 300, max: 300 });
            createParticles(x, y, "#76ff03", 18, 2.0);
        }
    });

    socket.on("arrow-shot", (a) => {
        arrows.push({
            x: a.x, y: a.y, angle: a.angle,
            vx: a.vx, vy: a.vy, dist: 0, maxDist: a.maxDist || 600,
            active: true, damage: a.damage || 25, isRemote: true
        });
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
                    otherPlayers[id] = { ...sP, chatText: "", chatTimer: 0 };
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
                    otherPlayers[id].daysSurvived = sP.daysSurvived || 1;
                    otherPlayers[id].kills = sP.kills || 0;
                    otherPlayers[id].clanId = sP.clanId || null;
                    otherPlayers[id].clanTag = sP.clanTag || "";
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

    socket.on("take-damage", (data) => {
        if (player.dead) return;
        player.hp -= data.damage;
        if (data.knockAngle !== undefined) {
            player.knockVX = Math.cos(data.knockAngle) * 9;
            player.knockVY = Math.sin(data.knockAngle) * 9;
            state.screenShake = Math.max(state.screenShake, 9);
        } else {
            state.screenShake = Math.max(state.screenShake, 5);
        }
        createParticles(player.x, player.y, "#ff4d4d", 8, 1.2, null, true);
        tocarSom(SONS.dano_jogador);
        state._playedHitSfxThisFrame = true;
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

    socket.on("chat-message", ({ id, name, text }) => {
        const msg = limparTextoChat(text);
        if (!msg) return;
        if (id !== socket.id) tocarSom(SONS.chat_msg);

        if (id === socket.id) {
            player.chatText = msg;
            player.chatTimer = 240;
        } else if (otherPlayers[id]) {
            otherPlayers[id].chatText = msg;
            otherPlayers[id].chatTimer = 240;
        }

        state.chatMessages.push({ name: name || "Zumi.io", text: msg, timer: 480 });
        if (state.chatMessages.length > 5) state.chatMessages.shift();
    });

    socket.on("structure-placed", (obj) => aplicarEstruturaRede(obj));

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

    socket.on("structure-damaged", ({ id, hp }) => {
        const r = state.resources.find(item => item.id === id && item.alive);
        if (r) r.hp = hp;
    });

    socket.on("structure-destroyed", ({ id }) => {
        const r = state.resources.find(item => item.id === id && item.alive);
        if (r) destruirEstrutura(r, true);
    });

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
    if (!state.isMultiplayer) { localBridge?.placeStructure(obj); return; }
    if (!socket || !socket.connected || !obj) return;
    socket.emit("place-structure", obj);
}

export function enviarDanoEstrutura(id, hp) {
    if (!state.isMultiplayer) { localBridge?.damageStructure(id, hp); return; }
    if (!socket || !socket.connected || !id) return;
    socket.emit("damage-structure", { id, hp });
}

export function enviarEstruturaDestruida(id) {
    if (!state.isMultiplayer) { localBridge?.destroyStructure(id); return; }
    if (!socket || !socket.connected || !id) return;
    socket.emit("destroy-structure", { id });
}

export function enviarRecursoDestruido(mapIdx, type) {
    if (!state.isMultiplayer) { localBridge?.destroyResource(mapIdx, type); return; }
    if (!socket || !socket.connected || mapIdx === undefined) return;
    socket.emit("destroy-resource", { mapIdx, type });
}

export function enviarArbustoColhido(bushIdx) {
    if (!state.isMultiplayer) { localBridge?.pickBush(bushIdx); return; }
    if (!socket || !socket.connected || bushIdx === undefined) return;
    socket.emit("pick-bush", { bushIdx });
}

export function enviarCorEstrutura(id, color) {
    if (!socket || !socket.connected) return;
    socket.emit("update-structure-color", { id, color });
}

export function enviarBauAtualizado(id, slots) {
    if (!socket || !socket.connected) return;
    socket.emit("chest-update", { id, slots });
}

export function enviarRecursoDanificado(mapIdx, hp) {
    if (!socket || !socket.connected || mapIdx === undefined) return;
    socket.emit("damage-resource", { mapIdx, hp });
}

export function enviarTiroFlecha(arrow) {
    if (!socket || !socket.connected) return;
    socket.emit("shoot-arrow", arrow);
}

export function enviarDanoEntidade(kind, id, damage) {
    if (!socket || !socket.connected || !id) return;
    socket.emit("entity-hit", { kind, id, damage });
}

export function enviarChat(texto) {
    const limpo = limparTextoChat(texto);
    if (!limpo) return;
    if (socket && socket.connected) {
        socket.emit("chat-message", { text: limpo });
    } else {
        player.chatText = limpo;
        player.chatTimer = 240;
        state.chatMessages.push({ name: nomeComTag(player.name, player.clanTag), text: limpo, timer: 480 });
        if (state.chatMessages.length > 5) state.chatMessages.shift();
    }
}

export function abrirChat(keysObj = null, mouseObj = null) {
    const box = document.getElementById("chatContainer");
    const inp = document.getElementById("chatInput");
    if (!box || !inp) return;

    if (keysObj) Object.keys(keysObj).forEach(k => keysObj[k] = false);
    if (mouseObj) mouseObj.down = false;
    state.touchAttack = false;

    if (isMobile) {
        box.style.bottom = "auto";
        box.style.top = "95px";
    } else {
        box.style.top = "auto";
        box.style.bottom = "110px";
    }

    state.chatOpen = true;
    box.style.display = "flex";
    inp.value = "";
    setTimeout(() => inp.focus(), 10);
}

export function fecharChat() {
    const box = document.getElementById("chatContainer");
    const inp = document.getElementById("chatInput");
    if (box) box.style.display = "none";
    if (inp) inp.blur();
    state.chatOpen = false;
}

export function avisarMorteServidor() {
    if (!socket || !socket.connected) return;
    socket.emit("player-died");
}
export function desconectarMultiplayer() {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
    onWorldInitCallback = null;
    onServerFullCallback = null;
    pendingJoin = null;
}
export function causarDanoPvP(targetId, damage) {
    if (!socket || !socket.connected) return;
    const op = otherPlayers[targetId];
    if (op && op.clanId && player.clanId && op.clanId === player.clanId) return; // 🛡️ Sem fogo amigo!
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
        inCabin: player.inCabin,
        daysSurvived: player.daysSurvived || 1,
        kills: player.kills || 0,
        name: player.name || "Zumi.io"
    });
}

export function desenharBalaoFala(ctxRef, x, y, texto) {
    if (!texto) return;
    ctxRef.save();
    ctxRef.font = "bold 12px Arial";
    const pad = 8;
    const w = Math.min(200, ctxRef.measureText(texto).width + pad * 2);
    const h = 22;
    ctxRef.fillStyle = "rgba(15, 25, 38, 0.85)";
    ctxRef.strokeStyle = "#2ecc71";
    ctxRef.lineWidth = 1.5;
    ctxRef.beginPath();
    ctxRef.roundRect(x - w / 2, y - h, w, h, 8);
    ctxRef.fill();
    ctxRef.stroke();
    ctxRef.fillStyle = "#ffffff";
    ctxRef.textAlign = "center";
    ctxRef.textBaseline = "middle";
    ctxRef.fillText(texto, x, y - h / 2 + 1, 184);
    ctxRef.restore();
}
export function desenharOutroJogador(ctx, camX, camY, p) {
    if (!p || p.dead || p.hidden) return;

    const screenX = p.x - camX;
    const screenY = p.y - camY;

    drawPlayer(ctx, screenX, screenY, p.angle, false, p);

    if (p.chatTimer > 0) p.chatTimer -= state.dt;

    const barW = 38;
    const barH = 5;
    const hpPct = Math.max(0, Math.min(1, (p.hp !== undefined ? p.hp : 100) / (p.maxHp || 100)));
    const mesmoCla = !!(p.clanId && player.clanId && p.clanId === player.clanId);

    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(screenX - barW / 2, screenY - 32, barW, barH);
    ctx.fillStyle = hpPct > 0.3 ? "#2ecc71" : "#e74c3c";
    ctx.fillRect(screenX - barW / 2, screenY - 32, barW * hpPct, barH);
    ctx.strokeStyle = "#202020";
    ctx.lineWidth = 1;
    ctx.strokeRect(screenX - barW / 2, screenY - 32, barW, barH);

    ctx.fillStyle = mesmoCla ? "#00e5ff" : "#ffffff";
    ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
    ctx.lineWidth = 3;
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    const nome = nomeComTag(p.name, p.clanTag);
    ctx.strokeText(nome, screenX, screenY - 39);
    ctx.fillText(nome, screenX, screenY - 39);
    ctx.restore();

    if (p.chatText && p.chatTimer > 0) {
        desenharBalaoFala(ctx, screenX, screenY - 54, p.chatText);
    }
}
export function desenharOutrosJogadores(ctx, camX, camY) {
    const ids = Object.keys(otherPlayers);

    if (!canvas || !state.isGameStarted || player.dead) return;

    const ranking = [
        { name: nomeComTag(player.name, player.clanTag), days: player.daysSurvived || 1, me: true },
        ...ids.map(id => ({
            name: nomeComTag(otherPlayers[id].name, otherPlayers[id].clanTag),
            days: otherPlayers[id].daysSurvived || 1,
            me: false
        }))
    ].sort((a, b) => b.days - a.days).slice(0, 5);

    const temCodigoPrivado = Boolean(state.roomCode);
    const boxW = 210;
    const boxX = canvas.width - boxW - (isMobile ? 15 : 6);
    const boxY = isMobile ? 172 : 165;
    const extraH = temCodigoPrivado ? 18 : 0;
    const boxH = 34 + extraH + ranking.length * 18;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
    ctx.strokeStyle = temCodigoPrivado ? "rgba(230, 126, 34, 0.8)" : "rgba(46, 204, 113, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2ecc71";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "left";
    ctx.fillText(`🏆 PLACAR · ${ids.length + 1} online`, boxX + 10, boxY + 18);

    if (temCodigoPrivado) {
        ctx.fillStyle = "#f39c12";
        ctx.font = "bold 12px Arial";
        ctx.fillText(`🔒 Código da Sala: ${state.roomCode}`, boxX + 10, boxY + 36);
    }

    ranking.forEach((entry, i) => {
        const ry = boxY + 38 + extraH + i * 18;
        ctx.fillStyle = entry.me ? "#f1c40f" : "#ecf0f1";
        ctx.font = entry.me ? "bold 12px Arial" : "12px Arial";
        ctx.textAlign = "left";
        ctx.fillText(`${i + 1}. ${entry.name}`, boxX + 10, ry, 135);
        ctx.textAlign = "right";
        ctx.fillText(`Dia ${entry.days}`, boxX + boxW - 10, ry);
    });

    for (let i = state.chatMessages.length - 1; i >= 0; i--) {
        state.chatMessages[i].timer -= state.dt;
        if (state.chatMessages[i].timer <= 0) state.chatMessages.splice(i, 1);
    }

    if (state.chatMessages.length > 0) {
        const startY = canvas.height - 115;
        state.chatMessages.forEach((m, idx) => {
            const y = startY - (state.chatMessages.length - 1 - idx) * 20;
            const alpha = Math.min(1, m.timer / 60);
            ctx.globalAlpha = alpha;
            ctx.font = "bold 13px Arial";
            ctx.textAlign = "left";
            const texto = `${m.name}: ${m.text}`;
            const w = Math.min(340, ctx.measureText(texto).width + 14);
            ctx.fillStyle = "rgba(0,0,0,0.55)";
            ctx.fillRect(16, y - 14, w, 18);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(texto, 22, y - 1, 328);
        });
        ctx.globalAlpha = 1;
    }

    if (!isMobile) {
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.font = "11px Arial";
        ctx.textAlign = "left";
        ctx.fillText("[ENTER] Chat · [K] Clãs", 18, canvas.height - 14);
    }
    ctx.restore();
}