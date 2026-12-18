import { io } from "https://cdn.socket.io/4.8.4/socket.io.esm.min.js";
import { ESTRUTURAS_BASE, adicionarAoInventario, colocarEstruturaBase, drawPlayer, fecharAtaques, marcadoresBase, player } from '../entities/player.js';
import { EVENTOS_DO_SIM, aplicarEstadoMundo, aplicarExtrasMundo, ingerirFauna, interpolarFauna, tratarEventoSim } from './simEvents.js';
import { arrows, canvas, isMobile, jaguars, state } from '../core/state.js';
import { createParticles } from '../entities/particles.js';
import { SONS, tocarSom } from '../audio/sounds.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { hintSystem } from '../ui/hud.js';
import { limparTextoChat } from './nameFilter.js';
import { t, tPlural, formatNum, getLanguage, onLanguageChange } from '../lang/i18n.js';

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
let ultimoEnvioEspecAt = 0;
let ultimoAttackingEnviado = false;
let onSpectateInitCallback = null;
let ultimoSocketId = null;       // mantém "o que é meu" reconhecido durante uma queda
let urlAtual = null;
let quedasPeloServidor = 0;
let tokenReserva = null;         // usado só se o sessionStorage estiver bloqueado
const _navEntry = (typeof performance !== "undefined" && performance.getEntriesByType)
    ? performance.getEntriesByType("navigation")[0] : null;
const _ehReloadPagina = Boolean(_navEntry && _navEntry.type === "reload");
let _consumiuReloadPagina = false;

function online() {
    return Boolean(socket && socket.connected);
}

function emitir(ev, data) {
    if (online()) socket.emit(ev, data);
}

function getSessionToken() {
    try {
        let tok = sessionStorage.getItem("zumi_session_token");
        if (!tok) {
            tok = "s_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
            sessionStorage.setItem("zumi_session_token", tok);
        }
        return tok;
    } catch (e) {
        tokenReserva ||= "s_" + Math.random().toString(36).slice(2);
        return tokenReserva;
    }
}

export function estaOfflineMultiplayer() {
    return Boolean(state.isMultiplayer && !online());
}

export { aplicarEstadoMundo, aplicarExtrasMundo };

export const otherPlayers = {};
let localBridge = null;
export function setLocalSimBridge(bridge) {
    localBridge = bridge;
}
const pendingClanRequests = new Set();
let clanToastQueue = [];

function acharEstrutura(id, apenasVivas = true) {
    for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
        const item = state.resources[i];
        if (item.id === id && (!apenasVivas || item.alive)) return item;
    }
    return null;
}

const CORES_CHAT_NUM = ["#ffd54a", "#74b9ff", "#55efc4", "#ff7675", "#a29bfe", "#fd79a8", "#81ecec", "#fab1a0"];
function formatarNomeChat(name, rawName, num, dupName) {
    const base = name || "Zumi.io";
    if (!num) return base;
    if (dupName) return `${base} #${num}`;
    // Se já houver outra mensagem recente de remetente diferente com o mesmo nome base, também diferencia
    const alvo = String(rawName || base).trim().toLowerCase();
    for (let i = 0; i < state.chatMessages.length; i++) {
        const m = state.chatMessages[i];
        if (m.num && m.num !== num && String(m.rawName || "").trim().toLowerCase() === alvo) {
            return `${base} #${num}`;
        }
    }
    return base;
}

function quebrarLinhasChat(texto, maxW) {
    const words = String(texto || "").split(" ");
    const lines = [];
    const c2d = canvas.getContext("2d");
    let cur = "";
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const test = cur ? (cur + " " + w) : w;
        if (c2d.measureText(test).width > maxW && cur) {
            lines.push(cur);
            cur = w;
        } else {
            cur = test;
        }
    }
    if (cur) lines.push(cur);
    return lines;
}

function adicionarMensagemChat(name, text, radioCode = null, clanOnly = false, extra = null) {
    const num = extra?.num || null;
    const rawName = extra?.rawName || name || "Zumi.io";
    const dupName = Boolean(extra?.dupName);
    const nomeFinal = formatarNomeChat(name, rawName, num, dupName);

    state.chatMessages.push({
        name: nomeFinal,
        rawName,
        num,
        dupName,
        corNome: num ? CORES_CHAT_NUM[(num - 1) % CORES_CHAT_NUM.length] : null,
        text: text || "",
        radioCode: radioCode || null,
        clanOnly: Boolean(clanOnly),
        timer: 540
    });
    if (state.chatMessages.length > 10) state.chatMessages.shift();
}

function limparToastsCla() {
    clanToastQueue = [];
    renderizarToastCla();
}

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
            🛡️ <span style="color:#f1c40f;">${escHtml(req.requesterName)}</span> ${escHtml(t("ui.clan.wantsToJoin"))}
        </div>
        <div style="display:flex; gap:8px; justify-content:center;">
            <button onclick="responderPedidoCla('${escHtml(req.clanId)}','${escHtml(req.requesterId)}',true)" style="background:#2ecc71; border:none; color:#fff; padding:5px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">${escHtml(t("ui.clan.accept"))}</button>
            <button onclick="responderPedidoCla('${escHtml(req.clanId)}','${escHtml(req.requesterId)}',false)" style="background:#e74c3c; border:none; color:#fff; padding:5px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">${escHtml(t("ui.clan.decline"))}</button>
        </div>
    `;
}
export function getMeuSocketId() {
    return socket?.id || ultimoSocketId || "local";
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

function acharMeuCla(meuId = getMeuSocketId()) {
    const clans = state.clans || [];
    for (let i = 0; i < clans.length; i++) {
        const members = clans[i].members;
        for (let j = 0; j < members.length; j++) {
            if (members[j].id === meuId) return clans[i];
        }
    }
    return null;
}

export function ehMeuOuDoCla(res) {
    if (!res) return false;
    if (!res.ownerId || res.ownerId === getMeuSocketId()) return true;
    if (player.clanId && res.clanId && player.clanId === res.clanId) return true;
    if (player.clanId) {
        const meuCla = acharMeuCla();
        if (meuCla && meuCla.members.some(m => m.id === res.ownerId)) return true;
    }
    return false;
}

export function podeAtravessarPortao(res) {
    return Boolean(res && res.type === "gate_wood" && ehMeuOuDoCla(res));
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
    const meuCla = acharMeuCla(meuId);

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
                    <span style="color:#2ecc71; font-size:12px;">${m.id === meuCla.ownerId ? ("👑 " + escHtml(t("ui.clan.leader"))) : escHtml(t("ui.clan.member"))}</span>
                </div>`
            ).join("");
        }
        if (reqBox) {
            const pedidos = meuCla.requests || [];
            if (meuCla.ownerId === meuId && pedidos.length > 0) {
                reqBox.style.display = "flex";
                reqBox.innerHTML = `<div style="font-size:12px; font-weight:bold; color:#f1c40f;">${escHtml(tPlural("ui.clan.pendingRequests", pedidos.length))}</div>` +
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
        limparToastsCla();
        if (reqBox) reqBox.style.display = "none";
        memberView.style.display = "none";
        guestView.style.display = "flex";
        if (listBox) {
            if (!state.clans || state.clans.length === 0) {
                listBox.innerHTML = `<div style="color:#7f8c8d; font-size:13px; text-align:center; padding:12px;">${escHtml(t("ui.clan.noClans"))}</div>`;
            } else {
                listBox.innerHTML = state.clans.map(c => {
                    const jaPediu = pendingClanRequests.has(c.id) || (c.requests || []).some(r => r.id === meuId);
                    const btnTxt = escHtml(jaPediu ? t("ui.clan.requestSent") : t("ui.clan.requestJoin"));
                    return `<div style="background:rgba(255,255,255,0.06); padding:8px 10px; border-radius:10px; display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <strong style="color:#2ecc71;">[${escHtml(c.tag)}]</strong> ${escHtml(c.name)}
                            <span style="color:#95a5a6; font-size:12px;">(${c.members.length})</span>
                        </div>
                        <button ${jaPediu ? "disabled" : `onclick="entrarNoCla('${escHtml(c.id)}')"`} style="background:${jaPediu ? "#555" : "#3498db"}; border:none; color:#fff; padding:5px 12px; border-radius:8px; font-weight:bold; cursor:${jaPediu ? "not-allowed" : "pointer"};">${btnTxt}</button>
                    </div>`;
                }).join("");
            }
        }
    }
    if (errEl) errEl.style.display = "none";
}

onLanguageChange(() => {
    atualizarUICla();
    renderizarToastCla();
});

export function criarCla(tag, name) {
    if (!online()) {
        const errEl = document.getElementById("clanErrorMsg");
        if (errEl) { errEl.textContent = t("ui.clan.connectFirst"); errEl.style.display = "block"; }
        return;
    }
    socket.emit("create-clan", { tag, name });
}

export function entrarNoCla(clanId) {
    if (!online()) return;
    if (pendingClanRequests.has(clanId)) return;
    pendingClanRequests.add(clanId);
    atualizarUICla();
    socket.emit("join-clan", { clanId });
}

export function responderPedidoCla(clanId, requesterId, accept) {
    if (!online()) return;
    clanToastQueue = clanToastQueue.filter(r => !(r.clanId === clanId && r.requesterId === requesterId));
    renderizarToastCla();
    socket.emit("respond-clan-request", { clanId, requesterId, accept });
}

window.responderPedidoCla = responderPedidoCla;

export function sairDoCla() {
    emitir("leave-clan");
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

const _syncPorId = new Map();

function aplicarCamposRede(item, s, lista) {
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
    if (s.fase !== undefined) item.fase = s.fase;
    if (s.cast !== undefined) item.cast = s.cast;
    if (s.isMad !== undefined) item.isMad = s.isMad;
    if (s.fleeing !== undefined) item.fleeing = s.fleeing;
    item.inBush = Boolean(s.ib);
    if (s.mode !== undefined) item.mode = s.mode;
    if (s.atk !== undefined) item.atk = s.atk;
    if (s.paw !== undefined) item.paw = s.paw;
    if (s.lp !== undefined) item.lp = s.lp;
    if (s.h !== undefined) item.isInHole = Boolean(s.h);
    if (lista === jaguars) item.carryingRabbit = Boolean(s.cr);
    if (lista === state.animals && s.cr !== undefined) item.crippled = Boolean(s.cr);
    if (s.run !== undefined) item.run = Boolean(s.run);
    if (s.cp !== undefined) item.cp = s.cp;
    if (s.dig !== undefined) item.digging = Boolean(s.dig);
    if (s.gn !== undefined) item.genes = s.gn;
    if (s.bb !== undefined) item.isBaby = Boolean(s.bb);
    if (s.pu !== undefined) item.isPup = Boolean(s.pu);
    if (s.lv !== undefined) item.love = Boolean(s.lv);
    if (s.st !== undefined) item.isSabertooth = Boolean(s.st);
    if (s.mb !== undefined) item.isBlackMiniBoss = Boolean(s.mb);
    if (s.fr !== undefined) item.furious = Boolean(s.fr);
    if (s.bv !== undefined) item.biomeVariant = s.bv;
    if (s.em !== undefined) item.em = s.em;
}

function atualizarLista(listaLocal, listaSrv, criarFn) {
    _syncPorId.clear();
    for (let i = 0; i < listaLocal.length; i++) {
        _syncPorId.set(listaLocal[i].id, listaLocal[i]);
    }
    listaLocal.length = 0;
    for (let i = 0; i < listaSrv.length; i++) {
        const s = listaSrv[i];
        const item = _syncPorId.get(s.id) || criarFn(s);
        aplicarCamposRede(item, s, listaLocal);
        listaLocal.push(item);
    }
    _syncPorId.clear();
}

const criarZumbi = (s) => {
    if (s.type === "bomber" && !state.avisouBomber) {
        state.avisouBomber = true;
        hintSystem.show(t("ui.alerts.bomberNear"), "alert");
    }
    if (s.type === "brute" && !state.avisouBrute) {
        state.avisouBrute = true;
        hintSystem.show(t("ui.alerts.bruteNear"), "alert");
    }
    return { ...s, active: true, atkCooldown: 0, isLeader: Boolean(s.ld), hasDart: Boolean(s.hd), bloodTint: Boolean(s.bt), biomeVariant: s.bv || null, em: s.em || 0 };
};
const criarLobo = (s) => ({ ...s, alive: true, isAlpha: Boolean(s.al), isPup: Boolean(s.pu), love: Boolean(s.lv), genes: s.gn ?? null });
const criarOnca = (s) => ({
    ...s,
    alive: true,
    cp: s.cp ?? null,
    carryingRabbit: Boolean(s.cr),
    isBaby: Boolean(s.bb),
    love: Boolean(s.lv),
    isSabertooth: Boolean(s.st),
    isBlackMiniBoss: Boolean(s.mb),
    furious: Boolean(s.fr),
    genes: s.gn ?? null
});
const criarAnimal = (s) => ({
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
});

export function sincronizarEntidadesRede(ent) {
    if (!ent) return;

    if (Array.isArray(ent.zombies)) atualizarLista(state.zombies, ent.zombies, criarZumbi);
    if (Array.isArray(ent.wolves)) atualizarLista(state.wolves, ent.wolves, criarLobo);
    if (Array.isArray(ent.jaguars)) atualizarLista(jaguars, ent.jaguars, criarOnca);
    if (Array.isArray(ent.animals)) atualizarLista(state.animals, ent.animals, criarAnimal);
    if (Array.isArray(ent.pocoes)) {
        if (!state.pocoes) state.pocoes = [];
        _syncPorId.clear();
        for (let i = 0; i < state.pocoes.length; i++) {
            _syncPorId.set(state.pocoes[i].id, state.pocoes[i]);
        }
        state.pocoes.length = 0;
        for (let i = 0; i < ent.pocoes.length; i++) {
            const s = ent.pocoes[i];
            let pc = _syncPorId.get(s.id);
            if (!pc) {
                pc = { id: s.id, x: s.x, y: s.y, targetX: s.x, targetY: s.y, fase: s.fase, h: s.h || 0, targetH: s.h || 0, r: s.r || 75, k: s.k || 0, targetK: s.k || 0 };
            } else {
                const mudouFase = pc.fase !== s.fase;
                pc.fase = s.fase;
                pc.r = s.r || 75;
                pc.targetX = s.x; pc.targetY = s.y;
                pc.targetH = s.h || 0;
                pc.targetK = s.k || 0;
                if (mudouFase) {
                    pc.x = s.x; pc.y = s.y;
                    pc.h = pc.targetH; pc.k = pc.targetK;
                }
            }
            state.pocoes.push(pc);
        }
        _syncPorId.clear();
    }
}

function lerpPos(e, fator) {
    if (e.targetX === undefined) return;
    const dx = e.targetX - e.x;
    const dy = e.targetY - e.y;
    if (dx * dx + dy * dy > 90000) {
        e.x = e.targetX;
        e.y = e.targetY;
    } else {
        e.x += dx * fator;
        e.y += dy * fator;
    }
}

function lerpLista(lista, fator) {
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        lerpPos(e, fator);
        if (e.targetAngle !== undefined) {
            let diff = e.targetAngle - (e.angle || 0);
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            e.angle = (e.angle || 0) + diff * Math.min(0.9, fator * 1.35);
        }
    }
}

export function interpolarEntidadesRede(dt) {
    if (!state.isMultiplayer && !state.isSpectatingMenu) return;
    interpolarFauna(dt);

    const f = Math.min(0.88, 0.28 * dt);
    lerpLista(state.zombies, f);
    lerpLista(state.wolves, f);
    lerpLista(jaguars, f);
    lerpLista(state.animals, f);
    if (state.pocoes) {
        for (let i = 0; i < state.pocoes.length; i++) {
            const pc = state.pocoes[i];
            if (pc.fase === "voo") {
                lerpPos(pc, f);
                if (pc.targetH !== undefined) pc.h += (pc.targetH - (pc.h || 0)) * f;
            } else if (pc.targetK !== undefined) {
                pc.k += (pc.targetK - (pc.k || 0)) * f;
            }
        }
    }

    const fp = Math.min(0.95, 0.36 * dt);
    for (const id in otherPlayers) {
        const op = otherPlayers[id];
        if (op.chatTimer > 0) op.chatTimer -= dt;
        if (op.hitTimer > 0) op.hitTimer = Math.max(0, op.hitTimer - dt);
        lerpPos(op, fp);
        if (op.targetAngle !== undefined) {
            let diff = op.targetAngle - (op.angle || 0);
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            op.angle = (op.angle || 0) + diff * fp;
        }
    }
}

// Fecha o que depende do servidor (item arrastado, baú e inventário)
function soltarInterfaceDeRede() {
    if (player.draggingItem) {
        const it = player.draggingItem;
        const srcIdx = player.draggingSourceIndex;
        const srcChest = player.draggingFromChest;
        const srcChestIdx = player.draggingSourceChestIndex;
        player.draggingItem = null;
        player.draggingSourceIndex = null;
        player.draggingFromChest = null;
        player.draggingSourceChestIndex = null;

        if (srcChest && srcChestIdx != null && srcChest.slots && srcChest.slots[srcChestIdx] === null) {
            srcChest.slots[srcChestIdx] = it;
        } else if (!srcChest && srcIdx != null && player.slots[srcIdx] === null) {
            player.slots[srcIdx] = it;
        } else {
            adicionarAoInventario(it.id, it.count, true);
        }
    }
    state.activeChest = null;
    state.inventoryOpen = false;
}

// Desliga os ouvintes ANTES de desconectar: saída proposital não é "conexão perdida"
function encerrarSocket() {
    if (!socket) return;
    socket.off();
    socket.disconnect();
    socket = null;
    ultimoSocketId = null;
}

function anexarOuvintesSocket(sock) {
    // 🌍 Tudo o que a simulação do mundo avisa passa pelo MESMO tratador usado no singleplayer
    EVENTOS_DO_SIM.forEach((ev) => {
        sock.on(ev, (data) => {
            tratarEventoSim(ev, data, { meuId: sock.id, ehRede: true });
            if (ev === "take-damage" && state.isGameStarted) enviarPosicao(true);
        });
    });
    sock.on("wildlife-update", (w) => ingerirFauna(w));

    sock.on("spectate-init", (data) => {
        if (!state.isGameStarted && onSpectateInitCallback) {
            onSpectateInitCallback(data);
        }
    });

    sock.on("connect", () => {
        ultimoSocketId = sock.id;
        console.log("🟢 CONECTADO AO MULTIPLAYER! ID:", sock.id);
        if (pendingJoin) {
            pendingJoin.sessionToken = getSessionToken(); // não reaproveita a sessão de quem já morreu
            sock.emit("join-server", pendingJoin);
        } else if (!state.isGameStarted && state.spectateServerId) {
            sock.emit("spectate-server", { serverId: state.spectateServerId });
        }
    });

    sock.on("disconnect", (reason) => {
        // Sem isso os outros jogadores ficam congelados e os pedidos de clã travam em "Pedido enviado"
        for (const id in otherPlayers) delete otherPlayers[id];
        pendingClanRequests.clear();
        limparToastsCla();

        if (state.isMultiplayer && state.isGameStarted && !player.dead) {
            estavaDesconectado = true;
            soltarInterfaceDeRede();
            hintSystem.show(t("ui.alerts.connectionLostReconnecting"), "alert");
        }

        // Quando é o SERVIDOR que derruba, o socket.io não reconecta sozinho
        if (reason === "io server disconnect" && quedasPeloServidor < 3) {
            quedasPeloServidor++;
            const caido = sock;
            setTimeout(() => { if (socket === caido) caido.connect(); }, 1000 * quedasPeloServidor);
        }
    });

    sock.on("structure-owner-rebound", ({ oldOwnerId, newOwnerId } = {}) => {
        if (!oldOwnerId || !newOwnerId) return;
        for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
            const r = state.resources[i];
            if (r.ownerId === oldOwnerId) r.ownerId = newOwnerId;
        }
    });

    sock.on("world-init", (data) => {
        if (Array.isArray(data.clans)) {
            state.clans = data.clans;
            atualizarUICla();
        }
        const ehReconexao = jaEntrouNoMundo || Boolean(data.restoredPlayer);
        if (!jaEntrouNoMundo && data.restoredPlayer) {
            const rp = data.restoredPlayer;
            if (Number.isFinite(rp.x) && Number.isFinite(rp.y)) {
                player.x = rp.x;
                player.y = rp.y;
            }
            if (Number.isFinite(rp.hp)) player.hp = rp.hp;
            if (Number.isFinite(rp.maxHp)) player.maxHp = rp.maxHp;
            if (Number.isFinite(rp.daysSurvived)) player.daysSurvived = rp.daysSurvived;
            if (Number.isFinite(rp.kills)) player.kills = rp.kills;
        }
        jaEntrouNoMundo = true;
        _consumiuReloadPagina = true;
        quedasPeloServidor = 0;
        if (onWorldInitCallback) {
            onWorldInitCallback({ ...data, isReconnect: ehReconexao });
        }
        if (estavaDesconectado || ehReconexao) {
            estavaDesconectado = false;
            hintSystem.show(t("ui.alerts.reconnectedSynced"), "tip");
        }
        enviarPosicao(true);
    });

    sock.on("server-full", (msg) => {
        const cb = onServerFullCallback;
        desconectarMultiplayer();
        if (cb) cb(msg);
    });

    sock.on("clans-update", (clans) => {
        state.clans = clans || [];
        const meuId = getMeuSocketId();
        const meuCla = acharMeuCla(meuId);
        if (meuCla && meuCla.ownerId === meuId) {
            const idsAtivos = new Set((meuCla.requests || []).map(r => r.id));
            clanToastQueue = clanToastQueue.filter(q => q.clanId === meuCla.id && idsAtivos.has(q.requesterId));
            renderizarToastCla();
        } else {
            limparToastsCla();
        }
        atualizarUICla();
    });

    sock.on("clan-join-request", (req) => {
        if (!req || !req.requesterId) return;
        if (!clanToastQueue.some(q => q.clanId === req.clanId && q.requesterId === req.requesterId)) {
            clanToastQueue.push(req);
            renderizarToastCla();
            tocarSom(SONS.cla_pedido);
        }
    });

    sock.on("clan-request-result", ({ clanId, accepted, clanName } = {}) => {
        if (clanId) pendingClanRequests.delete(clanId);
        atualizarUICla();
        tocarSom(accepted ? SONS.cla_aceito : SONS.erro);
        hintSystem.show(
            accepted ? t("ui.alerts.clanAccepted", { name: clanName }) : t("ui.alerts.clanRejected", { name: clanName }),
            accepted ? "tip" : "alert"
        );
    });

    sock.on("clan-error", (msg) => {
        const errEl = document.getElementById("clanErrorMsg");
        if (errEl) { errEl.textContent = msg; errEl.style.display = "block"; }
    });

    sock.on("entities-update", (ent) => {
        if (state.isMultiplayer || state.isSpectatingMenu) sincronizarEntidadesRede(ent);
    });

    sock.on("arrow-shot", (a) => {
        arrows.push({
            x: a.x, y: a.y, angle: a.angle,
            vx: a.vx, vy: a.vy, dist: 0, maxDist: a.maxDist || 600,
            active: true, damage: a.damage || 25, isRemote: true
        });
    });

    sock.on("players-update", (serverPlayers) => {
        if (!serverPlayers) return;
        for (const id in serverPlayers) {
            if (id === sock.id) continue;
            const sP = serverPlayers[id];
            if (sP.dead) {
                delete otherPlayers[id];
                continue;
            }
            let op = otherPlayers[id];
            if (!op) {
                op = otherPlayers[id] = { ...sP, chatText: "", chatTimer: 0 };
            }
            op.targetX = sP.x;
            op.targetY = sP.y;
            op.targetAngle = sP.angle || 0;
            op.weapon = sP.weapon;
            op.accessory = sP.accessory;
            op.coat = sP.coat || null;
            if (!op._prevAtk && sP.attacking) op._handSide = op._handSide === 1 ? -1 : 1;
            op._prevAtk = Boolean(sP.attacking);
            op.attacking = sP.attacking;
            op.attackProgress = sP.attackProgress || 0;
            op.hp = sP.hp;
            op.maxHp = sP.maxHp || 100;
            op.dead = false;
            op.hidden = sP.hidden || false;
            op.inCabin = Boolean(sP.inCabin);
            op.isMoving = Boolean(sP.moving);
            op.daysSurvived = sP.daysSurvived || 1;
            op.kills = sP.kills || 0;
            op.clanId = sP.clanId || null;
            op.clanTag = sP.clanTag || "";
            op.name = sP.name || "Zumi.io";
        }

        for (const id in otherPlayers) {
            if (!serverPlayers[id] || serverPlayers[id].dead) {
                delete otherPlayers[id];
            }
        }
    });

    sock.on("player-eliminated", (id) => {
        if (otherPlayers[id]) {
            createParticles(otherPlayers[id].x, otherPlayers[id].y, "#ff4d4d", 16, 1.5, null, true);
            delete otherPlayers[id];
        }
    });

    sock.on("player-disconnected", (id) => {
        delete otherPlayers[id];
    });

    sock.on("chat-message", ({ id, name, rawName, num, dupName, clanOnly, text } = {}) => {
        const msg = limparTextoChat(text);
        if (!msg) return;
        if (id !== sock.id) tocarSom(SONS.chat_msg);

        if (id === sock.id) {
            player.chatText = msg;
            player.chatRadioCode = null;
            player.chatTimer = 240;
        } else if (otherPlayers[id]) {
            otherPlayers[id].chatText = msg;
            otherPlayers[id].chatRadioCode = null;
            otherPlayers[id].chatTimer = 240;
        }

        adicionarMensagemChat(name, msg, null, Boolean(clanOnly), { num, rawName, dupName });
    });

    sock.on("tactical-ping", ({ id, name, rawName, num, dupName, code, clanOnly } = {}) => {
        if (!code) return;
        const key = "ui.radio.actions." + code;
        const txt = t(key);
        if (txt === key) return;

        if (id !== sock.id) tocarSom(SONS.chat_msg);
        if (id === sock.id) {
            player.chatText = txt;
            player.chatRadioCode = code;
            player.chatTimer = 260;
        } else if (otherPlayers[id]) {
            otherPlayers[id].chatText = txt;
            otherPlayers[id].chatRadioCode = code;
            otherPlayers[id].chatTimer = 260;
        }
        adicionarMensagemChat(name || "Zumi.io", txt, code, Boolean(clanOnly), { num, rawName, dupName });
    });

    sock.on("structure-updated", ({ id, color } = {}) => {
        const r = acharEstrutura(id);
        if (r && color) r.color = color;
    });

    sock.on("chest-open-granted", ({ id, slots } = {}) => {
        const bau = acharEstrutura(id);
        if (!bau || (bau.type !== "chest" && bau.type !== "loot_bag" && bau.type !== "gravestone")) return;
        if (player.dead || !state.isGameStarted || Math.hypot(player.x - bau.x, player.y - bau.y) > 130) {
            enviarFecharBau(id);
            return;
        }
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

    sock.on("chest-open-denied", (msg) => {
        tocarSom(SONS.erro);
        hintSystem.show(msg || t("ui.alerts.chestInUse"), "alert");
    });

    sock.on("chest-updated", ({ id, slots } = {}) => {
        const r = acharEstrutura(id);
        if (r && (r.type === "chest" || r.type === "loot_bag" || r.type === "gravestone") && Array.isArray(slots)) {
            r.slots = slots.map(s => (s ? { ...s } : null));
        }
    });

    sock.on("chest-state", ({ id, open } = {}) => {
        const r = acharEstrutura(id);
        if (r && r.type === "chest") r.aberto = Boolean(open);
    });
}

export function conectarMultiplayer(joinInfo = {}, onWorldInit = null, onServerFull = null) {
    const serverId = joinInfo.serverId || state.currentServer || "brasil";
    const playerName = joinInfo.playerName || player.name || "Zumi.io";
    const sessionToken = getSessionToken();
    // Chamada feita no meio de uma queda, na mesma sala e sessão: continua sendo reconexão
    const retomando = estavaDesconectado
        && pendingJoin?.serverId === serverId
        && pendingJoin?.sessionToken === sessionToken;

    onWorldInitCallback = onWorldInit;
    onServerFullCallback = onServerFull;
    if (!retomando) {
        jaEntrouNoMundo = false;
        estavaDesconectado = false;
        for (const id in otherPlayers) delete otherPlayers[id];
    }
    quedasPeloServidor = 0;
    pendingJoin = {
        serverId,
        name: playerName,
        sessionToken,
        isPageReload: _ehReloadPagina && !_consumiuReloadPagina
    };

    const url = getServerUrl(serverId);
    if (online() && url === urlAtual) {
        socket.emit("join-server", pendingJoin);
        return;
    }

    encerrarSocket();
    urlAtual = url;
    socket = io(url, {
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionDelay: 500,
        reconnectionDelayMax: 3000,
        timeout: 20000
    });
    anexarOuvintesSocket(socket);
}

export function aplicarEstruturaRede(obj) {
    if (!obj || !obj.id) return;
    if (acharEstrutura(obj.id, false)) return;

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
    if (obj) emitir("place-structure", obj);
}

export function enviarDanoEstrutura(id, hp) {
    if (!state.isMultiplayer) { localBridge?.damageStructure(id, hp); return; }
    if (id) emitir("damage-structure", { id, hp });
}

export function enviarEstruturaDestruida(id) {
    if (!state.isMultiplayer) { localBridge?.destroyStructure(id); return; }
    if (id) emitir("destroy-structure", { id });
}

export function enviarRecursoDestruido(mapIdx, type) {
    if (!state.isMultiplayer) { localBridge?.destroyResource(mapIdx, type); return; }
    if (mapIdx !== undefined) emitir("destroy-resource", { mapIdx, type });
}

export function enviarArbustoColhido(bushIdx) {
    if (!state.isMultiplayer) { localBridge?.pickBush(bushIdx); return; }
    if (bushIdx !== undefined) emitir("pick-bush", { bushIdx });
}

export function enviarCorEstrutura(id, color) {
    emitir("update-structure-color", { id, color });
}

export function pedirAbrirBau(id) {
    if (id) emitir("open-chest", { id });
}

export function enviarFecharBau(id) {
    if (id) emitir("close-chest", { id });
}

export function enviarBauAtualizado(id, slots) {
    emitir("chest-update", { id, slots });
}

export function enviarRecursoDanificado(mapIdx, hp) {
    if (!state.isMultiplayer) { localBridge?.damageResource(mapIdx, hp); return; }
    if (mapIdx !== undefined) emitir("damage-resource", { mapIdx, hp });
}

export function enviarTiroFlecha(arrow) {
    emitir("shoot-arrow", arrow);
}

// Eventos do jogador que o MUNDO decide (plantar, colher, cama, debater, pesca): mesmo contrato nos dois modos
export function enviarEvento(ev, data = {}) {
    if (!state.isMultiplayer) { localBridge?.clientEvent(ev, data); return; }
    if (!online()) return;
    socket.emit(ev, data);
}

export function enviarDanoEntidade(kind, id, damage, burn = false) {
    if (id) emitir("entity-hit", { kind, id, damage, burn });
}

export function enviarChat(texto) {
    const limpo = limparTextoChat(texto);
    if (!limpo) return;
    if (online()) {
        socket.emit("chat-message", { text: limpo });
    } else {
        player.chatText = limpo;
        player.chatRadioCode = null;
        player.chatTimer = 240;
        adicionarMensagemChat(nomeComTag(player.name, player.clanTag), limpo, null, Boolean(player.clanId));
    }
}

export function enviarPingTatico(code) {
    if (!code) return;
    const key = "ui.radio.actions." + code;
    const txt = t(key);
    if (txt === key) return;

    if (online()) {
        socket.emit("tactical-ping", { code });
    } else {
        tocarSom(SONS.selecionar);
        player.chatText = txt;
        player.chatRadioCode = code;
        player.chatTimer = 260;
        adicionarMensagemChat(nomeComTag(player.name, player.clanTag), txt, code, Boolean(player.clanId));
    }
}

export function abrirChat(keysObj = null, mouseObj = null) {
    const box = document.getElementById("chatContainer");
    const inp = document.getElementById("chatInput");
    if (!box || !inp) return;

    if (keysObj) Object.keys(keysObj).forEach(k => keysObj[k] = false);
    if (mouseObj) mouseObj.down = false;
    state.touchAttack = false;

    box.classList.toggle("is-mobile-chat", isMobile);
    if (isMobile) {
        box.style.bottom = "auto";
        box.style.top = "78px";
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
    try { sessionStorage.removeItem("zumi_session_token"); } catch (e) {}
    emitir("player-died");
}

export function limparSessaoSalva() {
    try { sessionStorage.removeItem("zumi_session_token"); } catch (e) {}
}

export function desconectarMultiplayer() {
    if (socket && state.isMultiplayer && state.isGameStarted && !player.dead) soltarInterfaceDeRede();
    encerrarSocket();
    for (const id in otherPlayers) delete otherPlayers[id];
    state.pocoes = [];
    pendingClanRequests.clear();
    limparToastsCla();
    state.clans = [];
    player.clanId = null;
    player.clanTag = "";
    onWorldInitCallback = null;
    onServerFullCallback = null;
    onSpectateInitCallback = null;
    pendingJoin = null;
    state.isSpectatingMenu = false;
    jaEntrouNoMundo = false;
    estavaDesconectado = false;
    ultimoEnvioPosAt = 0;
    ultimoAttackingEnviado = false;
}
export function causarDanoPvP(targetId, damage, isFireHit = false) {
    if (!online()) return;
    const op = otherPlayers[targetId];
    if (op && op.clanId && player.clanId && op.clanId === player.clanId) return; // 🛡️ Sem fogo amigo!
    socket.emit("pvp-hit", { targetId, damage, isFireHit });
}

// posição do anzol (só enquanto a vara está lançada na água): o servidor decide qual peixe morde
export function dadosDoAnzol() {
    if (!state.isFishing || !player.attacking || player.anzolDestX == null || isNaN(player.anzolDestX)) return null;
    return { x: player.anzolDestX, y: player.anzolDestY };
}

export function conectarEspectadorMenu(serverId = "brasil", onSpectateInit = null, camXPos = 19000, camYPos = 20000) {
    if (state.isGameStarted) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    onSpectateInitCallback = onSpectateInit;
    state.spectateServerId = serverId;
    for (const id in otherPlayers) delete otherPlayers[id];

    const url = getServerUrl(serverId);
    if (online() && url === urlAtual) {
        socket.emit("spectate-server", { serverId, x: camXPos, y: camYPos });
        return;
    }
    pendingJoin = null;
    jaEntrouNoMundo = false;
    estavaDesconectado = false;
    encerrarSocket();
    urlAtual = url;
    socket = io(url, {
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 12000
    });
    anexarOuvintesSocket(socket);
}

export function enviarPosicaoEspectador(x, y) {
    if (!online() || state.isGameStarted || !state.isSpectatingMenu) return;
    const agora = performance.now();
    if (agora - ultimoEnvioEspecAt < 250) return;
    ultimoEnvioEspecAt = agora;
    socket.emit("spectator-move", { x, y });
}

export function enviarPosicao(forcar = false) {
    if (!online() || !state.isGameStarted) return;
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
    if (p._ntName !== p.name || p._ntTag !== p.clanTag) {
        p._ntName = p.name;
        p._ntTag = p.clanTag;
        p._nomeTag = nomeComTag(p.name, p.clanTag);
    }
    ctx.strokeText(p._nomeTag, screenX, screenY - 39);
    ctx.fillText(p._nomeTag, screenX, screenY - 39);
    ctx.restore();

    if (p.chatTimer > 0 && (p.chatRadioCode || p.chatText)) {
        const balaoTxt = p.chatRadioCode ? t("ui.radio.actions." + p.chatRadioCode) : p.chatText;
        desenharBalaoFala(ctx, screenX, screenY - 54, balaoTxt);
    }
}
export function desenharOutrosJogadores(ctx, camX, camY) {
    if (!canvas || !state.isGameStarted || player.dead) return;

    const agoraMs = performance.now();
    let totalOutros = 0;
    for (const id in otherPlayers) totalOutros++;

    if (!desenharOutrosJogadores._ranking || agoraMs - desenharOutrosJogadores._rankAt > 200 || desenharOutrosJogadores._rankCount !== totalOutros) {
        const listaRank = [{ name: nomeComTag(player.name, player.clanTag), days: player.daysSurvived || 1, me: true }];
        for (const id in otherPlayers) {
            listaRank.push({
                name: nomeComTag(otherPlayers[id].name, otherPlayers[id].clanTag),
                days: otherPlayers[id].daysSurvived || 1,
                me: false
            });
        }
        listaRank.sort((a, b) => b.days - a.days);
        if (listaRank.length > 5) listaRank.length = 5;
        desenharOutrosJogadores._ranking = listaRank;
        desenharOutrosJogadores._rankAt = agoraMs;
        desenharOutrosJogadores._rankCount = totalOutros;
    }
    const ranking = desenharOutrosJogadores._ranking;

    const maxLinhas = canvas.height < 640 ? 4 : 5;
    if (ranking.length > maxLinhas) ranking.length = maxLinhas;

    const temCodigoPrivado = Boolean(state.roomCode);
    const boxW = 224;
    const boxX = canvas.width - boxW - (isMobile ? 15 : 6);
    const boxY = isMobile ? (canvas.width < 1240 ? 236 : 172) : 165;
    const rowH = 22;
    const headerH = 28;
    const extraH = temCodigoPrivado ? 22 : 0;
    const boxH = headerH + extraH + ranking.length * rowH + 8;

    if (!state._scoreboardRect) state._scoreboardRect = { x: 0, y: 0, w: 0, h: 0 };
    state._scoreboardRect.x = boxX;
    state._scoreboardRect.y = boxY;
    state._scoreboardRect.w = boxW;
    state._scoreboardRect.h = boxH;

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
    const langAtual = getLanguage();
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f4f6f8";
    ctx.font = "bold 11px Arial";
    ctx.textAlign = "left";
    ctx.fillText(t("ui.scoreboard.title"), boxX + 10, boxY + headerH / 2 + 1);

    ctx.font = "bold 10px Arial";
    if (desenharOutrosJogadores._lastOnline !== totalOutros || desenharOutrosJogadores._lastLang !== langAtual) {
        const onlineTxt = tPlural("ui.scoreboard.online", totalOutros + 1);
        desenharOutrosJogadores._lastOnline = totalOutros;
        desenharOutrosJogadores._lastLang = langAtual;
        desenharOutrosJogadores._pillTxt = onlineTxt;
        desenharOutrosJogadores._pillW = ctx.measureText(onlineTxt).width + 20;
    }
    const pillW = desenharOutrosJogadores._pillW;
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
    ctx.fillText(desenharOutrosJogadores._pillTxt, pillX + pillW - 6, pillY + 8.5);

    if (temCodigoPrivado) {
        const codeY = boxY + headerH + 2;
        ctx.fillStyle = "rgba(243, 156, 18, 0.14)";
        ctx.beginPath();
        ctx.roundRect(boxX + 8, codeY, boxW - 16, 18, 5);
        ctx.fill();
        ctx.fillStyle = "#f5b041";
        ctx.font = "bold 10.5px Arial";
        ctx.textAlign = "center";
        if (desenharOutrosJogadores._lastRoom !== state.roomCode || desenharOutrosJogadores._lastRoomLang !== langAtual) {
            desenharOutrosJogadores._lastRoom = state.roomCode;
            desenharOutrosJogadores._lastRoomLang = langAtual;
            desenharOutrosJogadores._roomTxt = t("ui.scoreboard.privateRoom", { code: state.roomCode });
        }
        ctx.fillText(desenharOutrosJogadores._roomTxt, boxX + boxW / 2, codeY + 9.5);
    }

    if (!desenharOutrosJogadores._medals) desenharOutrosJogadores._medals = ["#ffd54a", "#cfd8dc", "#d98a4e"];
    const medalColors = desenharOutrosJogadores._medals;
    for (let i = 0; i < ranking.length; i++) {
        const entry = ranking[i];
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
        ctx.font = "bold 10.5px Arial";
        if (entry._lastDays !== entry.days || entry._lastLang !== langAtual) {
            entry._lastDays = entry.days;
            entry._lastLang = langAtual;
            entry._diaTxt = t("ui.scoreboard.dayBadge", { days: formatNum(entry.days) });
            entry._dw = Math.max(40, ctx.measureText(entry._diaTxt).width + 12);
        }
        const dw = entry._dw;
        const dx = boxX + boxW - dw - 10;
        ctx.fillStyle = entry.me ? "rgba(241, 196, 15, 0.22)" : "rgba(255, 255, 255, 0.08)";
        ctx.beginPath();
        ctx.roundRect(dx, ry + 3, dw, rowH - 6, 5);
        ctx.fill();
        ctx.fillStyle = entry.me ? "#ffd54a" : "#9be7b5";
        ctx.textAlign = "center";
        ctx.fillText(entry._diaTxt, dx + dw / 2, midY + 0.5);
    }
    ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = 1;
    for (let i = state.chatMessages.length - 1; i >= 0; i--) {
        state.chatMessages[i].timer -= state.dt;
        if (state.chatMessages[i].timer <= 0) state.chatMessages.splice(i, 1);
    }

    const totalMsgs = state.chatMessages.length;
    if (totalMsgs > 0) {
        // Área mais baixa (perto do rodapé) e teto mais curto (abaixo da Temperatura, sem invadir a hotbar)
        const hotbarLeft = (canvas.width - (7 * 75 + 6 * 12)) * 0.5;
        const maxChatW = isMobile ? Math.min(300, canvas.width - 40) : Math.max(220, Math.min(320, hotbarLeft - 36));
        const bottomY = canvas.height - (isMobile ? 105 : 36);
        const topLimitY = isMobile ? 242 : 422;
        const lineH = 18;

        ctx.font = "bold 12.5px Arial";
        ctx.textAlign = "left";
        let curY = bottomY;

        for (let idx = totalMsgs - 1; idx >= 0; idx--) {
            const m = state.chatMessages[idx];
            if (!m._textoFmt || m._wrapW !== maxChatW || (m.radioCode && m._lastLang !== langAtual)) {
                m._lastLang = langAtual;
                m._wrapW = maxChatW;
                if (m.radioCode) {
                    const badge = m.clanOnly ? t("ui.radio.clanBadge") : t("ui.radio.openBadge");
                    m._textoFmt = `${badge} ${m.name}: ${t("ui.radio.actions." + m.radioCode)}`;
                } else {
                    const prefix = m.clanOnly ? `${t("ui.radio.clanBadge")} ` : "";
                    m._textoFmt = `${prefix}${m.name}: ${m.text}`;
                }
                m._lines = quebrarLinhasChat(m._textoFmt, maxChatW - 18);
                let mw = 0;
                for (let li = 0; li < m._lines.length; li++) {
                    const lw = ctx.measureText(m._lines[li]).width;
                    if (lw > mw) mw = lw;
                }
                m._w = Math.min(maxChatW, mw + 18);
            }

            const boxMsgH = m._lines.length * lineH + 4;
            if (curY - boxMsgH < topLimitY) break;

            ctx.globalAlpha = Math.min(1, m.timer / 60);
            const topBox = curY - boxMsgH;
            ctx.fillStyle = m.clanOnly ? "rgba(0, 38, 52, 0.76)" : (m.radioCode ? "rgba(38, 30, 8, 0.76)" : "rgba(0, 0, 0, 0.56)");
            ctx.fillRect(16, topBox, m._w, boxMsgH);
            if (m.clanOnly || m.radioCode) {
                ctx.fillStyle = m.clanOnly ? "#00e5ff" : "#f1c40f";
                ctx.fillRect(16, topBox, 3, boxMsgH);
            }
            ctx.fillStyle = m.clanOnly ? "#b8f7ff" : (m.radioCode ? "#fff1b8" : (m.corNome && m.dupName ? m.corNome : "#ffffff"));
            for (let li = 0; li < m._lines.length; li++) {
                ctx.fillText(m._lines[li], 24, topBox + 14 + li * lineH, maxChatW - 18);
            }
            curY -= (boxMsgH + 4);
        }
        ctx.globalAlpha = 1;
    }

    if (!isMobile) {
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.font = "11px Arial";
        ctx.textAlign = "left";
        ctx.fillText(t("ui.scoreboard.shortcuts"), 18, canvas.height - 14);
    }
    ctx.restore();
}