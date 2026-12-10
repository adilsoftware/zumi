import { io } from "https://cdn.socket.io/4.8.4/socket.io.esm.min.js";
import { ESTRUTURAS_BASE, adicionarAoInventario, colocarEstruturaBase, drawPlayer, fecharAtaques, marcadoresBase, player } from '../entities/player.js';
import { EVENTOS_DO_SIM, aplicarEstadoMundo, aplicarExtrasMundo, ingerirFauna, interpolarFauna, tratarEventoSim } from './simEvents.js';
import { arrows, canvas, isMobile, jaguars, state } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { SONS, tocarSom } from '../audio/sounds.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { hintSystem } from '../ui/hud.js';
import { limparTextoChat } from './nameFilter.js';

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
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
let jaEntrouNoMundo = false;
let estavaDesconectado = false;
let ultimoEnvioPosAt = 0;
let ultimoAttackingEnviado = false;

function getSessionToken() {
    try {
        let tok = sessionStorage.getItem("zumi_session_token");
        if (!tok) {
            tok = "s_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
            sessionStorage.setItem("zumi_session_token", tok);
        }
        return tok;
    } catch (e) {
        return "s_" + Math.random().toString(36).slice(2);
    }
}

export function estaOfflineMultiplayer() {
    return Boolean(state.isMultiplayer && (!socket || !socket.connected));
}

export { aplicarEstadoMundo, aplicarExtrasMundo };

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
            🛡️ <span style="color:#f1c40f;">${escHtml(req.requesterName)}</span> quer entrar no seu clã!
        </div>
        <div style="display:flex; gap:8px; justify-content:center;">
            <button onclick="responderPedidoCla('${escHtml(req.clanId)}','${escHtml(req.requesterId)}',true)" style="background:#2ecc71; border:none; color:#fff; padding:5px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">Aceitar</button>
            <button onclick="responderPedidoCla('${escHtml(req.clanId)}','${escHtml(req.requesterId)}',false)" style="background:#e74c3c; border:none; color:#fff; padding:5px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">Recusar</button>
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
                    <span>${escHtml(m.name)}</span>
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
                            <span style="font-size:13px;">${escHtml(r.name)}</span>
                            <div style="display:flex; gap:5px;">
                                <button onclick="responderPedidoCla('${escHtml(meuCla.id)}','${escHtml(r.id)}',true)" style="background:#2ecc71; border:none; color:#fff; padding:4px 9px; border-radius:6px; font-weight:bold; cursor:pointer; font-size:12px;">✓</button>
                                <button onclick="responderPedidoCla('${escHtml(meuCla.id)}','${escHtml(r.id)}',false)" style="background:#e74c3c; border:none; color:#fff; padding:4px 9px; border-radius:6px; font-weight:bold; cursor:pointer; font-size:12px;">✕</button>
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
                            <strong style="color:#2ecc71;">[${escHtml(c.tag)}]</strong> ${escHtml(c.name)}
                            <span style="color:#95a5a6; font-size:12px;">(${c.members.length})</span>
                        </div>
                        <button ${jaPediu ? "disabled" : `onclick="entrarNoCla('${escHtml(c.id)}')"`} style="background:${jaPediu ? "#555" : "#3498db"}; border:none; color:#fff; padding:5px 12px; border-radius:8px; font-weight:bold; cursor:${jaPediu ? "not-allowed" : "pointer"};">${jaPediu ? "Pedido enviado" : "Pedir entrada"}</button>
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
    if (state.activeChest) {
        enviarFecharBau(state.activeChest.id);
        state.activeChest = null;
    }
    state.craftingOpen = false;
    state.inventoryOpen = false;
    fecharAtaques();
    atualizarUICla();
    p.style.display = "flex";
}

export function fecharPainelCla() {
    const p = document.getElementById("clanPanel");
    if (p) p.style.display = "none";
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
                item.hp = s.hp; item.maxHp = s.maxHp; item.r = s.r;
                if (s.type !== undefined) item.type = s.type;
                if (s.clothesVariant !== undefined) item.clothesVariant = s.clothesVariant;
                if (s.attackProgress !== undefined) item.attackProgress = s.attackProgress;
                if (s.fuse !== undefined) item.fuse = s.fuse;
                if (s.estado !== undefined) item.estado = s.estado;
                if (s.isDashing !== undefined) item.isDashing = s.isDashing;
                item.burning = s.burning !== undefined ? Boolean(s.burning) : Boolean(s.bn);
                if (s.mutation !== undefined) item.mutation = s.mutation;
                if (s.ld !== undefined) item.isLeader = Boolean(s.ld);
                if (s.dashState !== undefined) item.dashState = s.dashState;
                if (s.hd !== undefined) item.hasDart = Boolean(s.hd);
                if (s.bt !== undefined) item.bloodTint = Boolean(s.bt);
                if (s.isMad !== undefined) item.isMad = s.isMad;
                if (s.fleeing !== undefined) item.fleeing = s.fleeing;
                item.inBush = Boolean(s.ib);
                item.carryingRabbit = Boolean(s.cr);
                if (s.mode !== undefined) item.mode = s.mode;
                if (s.atk !== undefined) item.atk = s.atk;
                if (s.paw !== undefined) item.paw = s.paw;
                if (s.lp !== undefined) item.lp = s.lp;
                if (s.h !== undefined) item.isInHole = Boolean(s.h);
                if (s.cr !== undefined) item.crippled = Boolean(s.cr);
                if (s.run !== undefined) item.run = Boolean(s.run);
                if (s.cp !== undefined) item.cp = s.cp;
                if (s.dig !== undefined) item.digging = Boolean(s.dig);
                if (s.gn !== undefined) item.genes = s.gn;
                if (s.bb !== undefined) item.isBaby = Boolean(s.bb);
                if (s.lv !== undefined) item.love = Boolean(s.lv);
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
        return { ...s, active: true, atkCooldown: 0, isLeader: Boolean(s.ld), hasDart: Boolean(s.hd), bloodTint: Boolean(s.bt) };
    });
if (Array.isArray(ent.wolves)) {
  atualizarLista(state.wolves, ent.wolves, (s) => ({
    ...s,
    alive: true,
    isAlpha: Boolean(s.al)
  }));
}
if (Array.isArray(ent.jaguars)) {
  atualizarLista(jaguars, ent.jaguars, (s) => ({
    ...s,
    alive: true,
    cp: s.cp ?? null,
    isBaby: Boolean(s.bb),
    love: Boolean(s.lv)
  }));
}
if (Array.isArray(ent.animals)) {
  atualizarLista(state.animals, ent.animals, (s) => ({
    ...s,
    alive: true,
    color: "#8d6e63",
    isInHole: Boolean(s.h),
    crippled: Boolean(s.cr),
    run: Boolean(s.run),
    digging: Boolean(s.dig),
    isBaby: Boolean(s.bb),
    love: Boolean(s.lv),
    genes: s.gn ?? null
  }));
}
}

export function interpolarEntidadesRede(dt) {
    if (!state.isMultiplayer) return;
    interpolarFauna(dt);
    const f = Math.min(0.85, 0.22 * dt);
    const lerpLista = (lista) => {
        for (let i = 0; i < lista.length; i++) {
            const e = lista[i];
            if (e.targetX !== undefined) {
                const dx = e.targetX - e.x;
                const dy = e.targetY - e.y;
                if (dx * dx + dy * dy > 90000) {
                    e.x = e.targetX;
                    e.y = e.targetY;
                } else {
                    e.x += dx * f;
                    e.y += dy * f;
                }
                e.angle = e.targetAngle ?? e.angle;
            }
        }
    };
    lerpLista(state.zombies);
    lerpLista(state.wolves);
    lerpLista(jaguars);
    lerpLista(state.animals);

    const fp = Math.min(0.95, 0.36 * dt);
    const opVals = Object.values(otherPlayers);
    for (let i = 0; i < opVals.length; i++) {
        const op = opVals[i];
        if (op.targetX !== undefined) {
            const dx = op.targetX - op.x;
            const dy = op.targetY - op.y;
            if (dx * dx + dy * dy > 90000) {
                op.x = op.targetX;
                op.y = op.targetY;
            } else {
                op.x += dx * fp;
                op.y += dy * fp;
            }
            if (op.targetAngle !== undefined) {
                let diff = op.targetAngle - (op.angle || 0);
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                op.angle = (op.angle || 0) + diff * fp;
            }
        }
    }
}

export function conectarMultiplayer(joinInfo = {}, onWorldInit = null, onServerFull = null) {
    const serverId = joinInfo.serverId || state.currentServer || "brasil";
    const playerName = joinInfo.playerName || player.name || "Zumi.io";

    onWorldInitCallback = onWorldInit;
    onServerFullCallback = onServerFull;
    jaEntrouNoMundo = false;
    estavaDesconectado = false;
    pendingJoin = { serverId, name: playerName, sessionToken: getSessionToken() };

    if (socket && socket.connected) {
        socket.emit("join-server", pendingJoin);
        return;
    }

    if (socket) {
        socket.disconnect();
        socket = null;
    }

    socket = io(getServerUrl(serverId), { transports: ["websocket", "polling"] });

    // 🌍 Tudo o que a simulação do mundo avisa passa pelo MESMO tratador usado no singleplayer
    EVENTOS_DO_SIM.forEach((ev) => {
        socket.on(ev, (data) => {
            tratarEventoSim(ev, data, { meuId: socket.id, ehRede: true });
            if (ev === "take-damage") enviarPosicao(true);
        });
    });
    socket.on("wildlife-update", (w) => ingerirFauna(w));

    socket.on("connect", () => {
        console.log("🟢 CONECTADO AO MULTIPLAYER! ID:", socket.id);
        if (pendingJoin) socket.emit("join-server", pendingJoin);
    });

    socket.on("disconnect", () => {
        if (state.isMultiplayer && state.isGameStarted && !player.dead) {
            estavaDesconectado = true;
            if (player.draggingItem) {
                const it = player.draggingItem;
                player.draggingItem = null;
                player.draggingSourceIndex = null;
                player.draggingFromChest = null;
                player.draggingSourceChestIndex = null;
                adicionarAoInventario(it.id, it.count, true);
            }
            state.activeChest = null;
            state.inventoryOpen = false;
            hintSystem.show("⚠️ Conexão perdida! Tentando reconectar...", "alert");
        }
    });

    socket.on("structure-owner-rebound", ({ oldOwnerId, newOwnerId } = {}) => {
        if (!oldOwnerId || !newOwnerId) return;
        for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
            const r = state.resources[i];
            if (r.ownerId === oldOwnerId) r.ownerId = newOwnerId;
        }
    });

    socket.on("world-init", (data) => {
        if (Array.isArray(data.clans)) {
            state.clans = data.clans;
            atualizarUICla();
        }
        const ehReconexao = jaEntrouNoMundo;
        jaEntrouNoMundo = true;
        if (onWorldInitCallback) {
            onWorldInitCallback({ ...data, isReconnect: ehReconexao });
        }
        if (estavaDesconectado || ehReconexao) {
            estavaDesconectado = false;
            hintSystem.show("🟢 Reconectado! Mundo sincronizado.", "tip");
        }
        enviarPosicao(true);
    });
      socket.on("server-full", (msg) => {
        const cb = onServerFullCallback;
        desconectarMultiplayer();
        if (cb) cb(msg);
    });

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


    socket.on("entities-update", (ent) => {
        if (state.isMultiplayer) sincronizarEntidadesRede(ent);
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
                    otherPlayers[id] = {
                        ...sP,
                        targetX: sP.x,
                        targetY: sP.y,
                        targetAngle: sP.angle || 0,
                        chatText: "",
                        chatTimer: 0
                    };
                } else {
                    otherPlayers[id].targetX = sP.x;
                    otherPlayers[id].targetY = sP.y;
                    otherPlayers[id].targetAngle = sP.angle || 0;
                    otherPlayers[id].weapon = sP.weapon;
                    otherPlayers[id].accessory = sP.accessory;
                    otherPlayers[id].coat = sP.coat || null;
                    otherPlayers[id].attacking = sP.attacking;
                    otherPlayers[id].attackProgress = sP.attackProgress || 0;
                    otherPlayers[id].hp = sP.hp;
                    otherPlayers[id].maxHp = sP.maxHp || 100;
                    otherPlayers[id].dead = sP.dead || false;
                    otherPlayers[id].hidden = sP.hidden || false;
                    otherPlayers[id].inCabin = Boolean(sP.inCabin);
                    otherPlayers[id].isMoving = Boolean(sP.moving);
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

    const acharEstrutura = (id) => {
        for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
            const item = state.resources[i];
            if (item.id === id && item.alive) return item;
        }
        return null;
    };

    socket.on("structure-updated", ({ id, color }) => {
        const r = acharEstrutura(id);
        if (r && color) r.color = color;
    });

    socket.on("chest-open-granted", ({ id, slots }) => {
        const bau = acharEstrutura(id);
        if (!bau || (bau.type !== "chest" && bau.type !== "loot_bag" && bau.type !== "gravestone")) return;
        if (Array.isArray(slots)) bau.slots = slots.map(s => (s ? { ...s } : null));
        state.activeChest = bau;
        state.inventoryOpen = true;
        state.craftingOpen = false;
        fecharAtaques();
        tocarSom(
            bau.type === "gravestone" ? SONS.lapide_abrir : (bau.type === "loot_bag" ? SONS.sacola_abrir : SONS.bau_abrir),
            { x: bau.x, y: bau.y }
        );
    });

    socket.on("chest-open-denied", (msg) => {
        tocarSom(SONS.erro);
        hintSystem.show(msg || "OUTRO JOGADOR ESTÁ USANDO ESTE BAÚ!", "alert");
    });

    socket.on("chest-updated", ({ id, slots }) => {
        const r = acharEstrutura(id);
        if (r && (r.type === "chest" || r.type === "loot_bag" || r.type === "gravestone") && Array.isArray(slots)) {
            r.slots = slots.map(s => (s ? { ...s } : null));
        }
    });
}

export function aplicarEstruturaRede(obj) {
    if (!obj || !obj.id) return;
    for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
        if (state.resources[i].id === obj.id) return;
    }

    if (ESTRUTURAS_BASE.includes(obj.type)) {
        colocarEstruturaBase(obj.type, obj.x, obj.y, true, obj);
    } else {
        const nova = { ...obj, alive: true };
        if (nova.type === "dropped_item" && nova.ownerId === getMeuSocketId()) {
            nova.pickupWaitUntil = Date.now() + 1800;
        }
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

export function pedirAbrirBau(id) {
    if (!socket || !socket.connected || !id) return;
    socket.emit("open-chest", { id });
}

export function enviarFecharBau(id) {
    if (!socket || !socket.connected || !id) return;
    socket.emit("close-chest", { id });
}

export function enviarBauAtualizado(id, slots) {
    if (!socket || !socket.connected) return;
    socket.emit("chest-update", { id, slots });
}

export function enviarRecursoDanificado(mapIdx, hp) {
    if (!state.isMultiplayer) { localBridge?.damageResource(mapIdx, hp); return; }
    if (!socket || !socket.connected || mapIdx === undefined) return;
    socket.emit("damage-resource", { mapIdx, hp });
}

export function enviarTiroFlecha(arrow) {
    if (!socket || !socket.connected) return;
    socket.emit("shoot-arrow", arrow);
}

// Eventos do jogador que o MUNDO decide (plantar, colher, cama, debater, pesca): mesmo contrato nos dois modos
export function enviarEvento(ev, data = {}) {
    if (!state.isMultiplayer) { localBridge?.clientEvent(ev, data); return; }
    if (!socket || !socket.connected) return;
    socket.emit(ev, data);
}

export function enviarDanoEntidade(kind, id, damage, burn = false) {
    if (!socket || !socket.connected || !id) return;
    socket.emit("entity-hit", { kind, id, damage, burn });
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
    Object.keys(otherPlayers).forEach(id => delete otherPlayers[id]);
    clanToastQueue = [];
    pendingClanRequests.clear();
    renderizarToastCla();
    player.clanId = null;
    player.clanTag = "";
    onWorldInitCallback = null;
    onServerFullCallback = null;
    pendingJoin = null;
    jaEntrouNoMundo = false;
    estavaDesconectado = false;
}
export function causarDanoPvP(targetId, damage, isFireHit = false) {
    if (!socket || !socket.connected) return;
    const op = otherPlayers[targetId];
    if (op && op.clanId && player.clanId && op.clanId === player.clanId) return; // 🛡️ Sem fogo amigo!
    socket.emit("pvp-hit", { targetId, damage, isFireHit });
}

// posição do anzol (só enquanto a vara está lançada na água): o servidor decide qual peixe morde
export function dadosDoAnzol() {
    if (!state.isFishing || !player.attacking || player.anzolDestX == null || isNaN(player.anzolDestX)) return null;
    return { x: player.anzolDestX, y: player.anzolDestY };
}

export function enviarPosicao(forcar = false) {
    if (!socket || !socket.connected || !state.isGameStarted) return;
    if (player.dead && !forcar) return;
    const agora = performance.now();
    const atkAtual = Boolean(player.attacking);
    if (!forcar && atkAtual === ultimoAttackingEnviado && agora - ultimoEnvioPosAt < 50) return;
    ultimoEnvioPosAt = agora;
    ultimoAttackingEnviado = atkAtual;
    socket.emit("player-movement", {
        x: player.x,
        y: player.y,
        angle: player.angle,
        weapon: player.weapon,
        accessory: player.accessory,
        coat: player.coat || null,
        attacking: player.attacking,
        attackProgress: player.attackProgress || 0,
        hp: player.hp,
        maxHp: player.maxHp,
        dead: player.dead,
        hidden: player.hidden,
        inCabin: player.inCabin,
        stamina: player.stamina,
        maxStamina: player.maxStamina,
        exhausted: player.exhausted,
        moving: Boolean(player.isMoving),
        hook: dadosDoAnzol(),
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
    const boxW = 224;
    const boxX = canvas.width - boxW - (isMobile ? 15 : 6);
    const boxY = isMobile ? 172 : 165;
    const rowH = 22;
    const headerH = 28;
    const extraH = temCodigoPrivado ? 22 : 0;
    const boxH = headerH + extraH + ranking.length * rowH + 8;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (state.craftingOpen || state.inventoryOpen) ctx.globalAlpha = 0.25;

    // Fundo em degradê escuro + brilho sutil no topo (cacheado por posição/altura)
    if (!desenharOutrosJogadores._grad || desenharOutrosJogadores._y !== boxY || desenharOutrosJogadores._h !== boxH) {
        const g = ctx.createLinearGradient(0, boxY, 0, boxY + boxH);
        g.addColorStop(0, "rgba(28, 34, 46, 0.88)");
        g.addColorStop(1, "rgba(12, 15, 22, 0.92)");
        desenharOutrosJogadores._grad = g;
        desenharOutrosJogadores._y = boxY;
        desenharOutrosJogadores._h = boxH;
    }
    ctx.fillStyle = desenharOutrosJogadores._grad;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 10);
    ctx.fill();

    ctx.strokeStyle = temCodigoPrivado ? "rgba(243, 156, 18, 0.65)" : "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Faixa superior do cabeçalho
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 10);
    ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(boxX, boxY, boxW, headerH);
    ctx.fillStyle = temCodigoPrivado ? "#f39c12" : "#2ecc71";
    ctx.fillRect(boxX, boxY, boxW, 2.5);
    ctx.restore();

    // Título e pílula de "online"
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f4f6f8";
    ctx.font = "bold 11px Arial";
    ctx.textAlign = "left";
    ctx.fillText("PLACAR DE DIAS", boxX + 10, boxY + headerH / 2 + 1);

    const onlineTxt = `${ids.length + 1} online`;
    ctx.font = "bold 10px Arial";
    const pillW = ctx.measureText(onlineTxt).width + 20;
    const pillX = boxX + boxW - pillW - 8;
    const pillY = boxY + 6;
    ctx.fillStyle = "rgba(46, 204, 113, 0.16)";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, 16, 8);
    ctx.fill();
    ctx.fillStyle = "#2ecc71";
    ctx.beginPath();
    ctx.arc(pillX + 8, pillY + 8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "right";
    ctx.fillText(onlineTxt, pillX + pillW - 6, pillY + 8.5);

    if (temCodigoPrivado) {
        const codeY = boxY + headerH + 2;
        ctx.fillStyle = "rgba(243, 156, 18, 0.14)";
        ctx.beginPath();
        ctx.roundRect(boxX + 8, codeY, boxW - 16, 18, 5);
        ctx.fill();
        ctx.fillStyle = "#f5b041";
        ctx.font = "bold 10.5px Arial";
        ctx.textAlign = "center";
        ctx.fillText(`SALA PRIVADA: ${state.roomCode}`, boxX + boxW / 2, codeY + 9.5);
    }

    const medalColors = ["#ffd54a", "#cfd8dc", "#d98a4e"];
    ranking.forEach((entry, i) => {
        const ry = boxY + headerH + 4 + extraH + i * rowH;
        const midY = ry + rowH / 2;

        // Destaque da linha (você em dourado suave; demais alternados)
        if (entry.me) {
            ctx.fillStyle = "rgba(241, 196, 15, 0.16)";
            ctx.strokeStyle = "rgba(241, 196, 15, 0.45)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(boxX + 6, ry + 1, boxW - 12, rowH - 2, 6);
            ctx.fill();
            ctx.stroke();
        } else if (i % 2 === 0) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
            ctx.beginPath();
            ctx.roundRect(boxX + 6, ry + 1, boxW - 12, rowH - 2, 6);
            ctx.fill();
        }

        // Medalha de posição (#1 ouro, #2 prata, #3 bronze)
        const bx = boxX + 17;
        ctx.fillStyle = i < 3 ? medalColors[i] : "rgba(255,255,255,0.14)";
        ctx.beginPath();
        ctx.arc(bx, midY, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i < 3 ? "#1a1d24" : "#b0bac5";
        ctx.font = "bold 10px Arial";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), bx, midY + 0.5);

        // Nome do jogador
        ctx.fillStyle = entry.me ? "#ffe066" : "#e6ebf0";
        ctx.font = entry.me ? "bold 11.5px Arial" : "11.5px Arial";
        ctx.textAlign = "left";
        ctx.fillText(entry.name, boxX + 29, midY + 0.5, boxW - 92);

        // Badge de dias sobrevividos
        const diaTxt = `Dia ${entry.days}`;
        ctx.font = "bold 10.5px Arial";
        const dw = Math.max(40, ctx.measureText(diaTxt).width + 12);
        const dx = boxX + boxW - dw - 10;
        ctx.fillStyle = entry.me ? "rgba(241, 196, 15, 0.22)" : "rgba(255, 255, 255, 0.08)";
        ctx.beginPath();
        ctx.roundRect(dx, ry + 3, dw, rowH - 6, 5);
        ctx.fill();
        ctx.fillStyle = entry.me ? "#ffd54a" : "#9be7b5";
        ctx.textAlign = "center";
        ctx.fillText(diaTxt, dx + dw / 2, midY + 0.5);
    });
    ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = 1;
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