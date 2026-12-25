// 🧍 JOGADOR: dados, inventário, uso de itens, pesca, construções de base e desenho

import { SONS, tocarInventarioCheio, tocarSom, tocarSomFlechaAcerto, tocarSomMolinete } from '../audio/sounds.js';
import { getCamX, getCamY, getWorldZoom } from '../core/camera.js';
import { MAP } from '../core/constants.js';
import { getLimiteItem } from '../data/recipes.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { drawItemPreview, desenharMachado, desenharPicareta, desenharMartelo, desenharLanca, desenharFaca, desenharEnxada, desenharTocha, desenharVaraPesca, desenharArco } from '../ui/drawings.js';
import { isInRiver, mountains } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { arrows, canvas, isMobile, state } from '../core/state.js';
import { createParticles } from './particles.js';
import { hintSystem } from '../ui/hud.js';
import { mouse } from '../ui/input.js';
import { criarSacolaDeItens } from '../ui/menus.js';
import { ehMeuOuDoCla, enviarDanoEstrutura, enviarEvento, enviarEstrutura, enviarEstruturaDestruida, enviarTiroFlecha, estaOfflineMultiplayer, gerarIdEstrutura, getMeuSocketId } from '../net/multiplayer.js';
import { t } from '../lang/i18n.js';
export const player = {
  x: MAP / 2, 
  y: MAP / 2 - 2500, 
  temp: 100,      // <--- Coloque aqui dentro
  coldSlow: 1.0,  // <--- Adicione isso também para evitar erros
  r: 20,
  speed: 4, 
  hp: 100, 
  maxHp: 100,
  angle: 0, 
  hidden: false,
  attacking: false, 
  atkTimer: 0,
  burnTimer: 0,
  radTimer: 0,
  radTickTimer: 0,
  weapon: 0, // 0 é a "Mão" na sua lista de weapons
  accessory: null,
  hitTimer: 0,
  attackProgress: 0,
  stamina: 100, 
  maxStamina: 100, 
  exhausted: false,
  food: 100, 
  maxFood: 100,
  maxFoodExtra: 150,
  foodCooldown: 0,
  wood: 0, 
  feather: 0,
  arrows: 0,
  stone: 0,
  coal: 0,
  iron: 0,
  gold: 0,
  diamond: 0,
  jaguar_pelt: 0,
  sticks: 0,
  coat: null,
  dead: false,
  speedBuffTimer: 0,
  speedMultiplier: 1.0,
  bowCharge: 0,
  name: "",
  clanId: null,
  clanTag: "",
  daysSurvived: 1,
  kills: 0,
  chatText: "",
  chatTimer: 0
};
player.slots = new Array(27).fill(null); 
// Variáveis para o sistema de "Arrastar" itens:
player.draggingItem = null;
player.draggingFromChest = null;        // baú de onde o item arrastado saiu (se veio de um baú)
player.draggingSourceChestIndex = null; // slot do baú de origem
player.draggingSourceIndex = null;
// 🎣 MINIGAME DE PESCA COM TENSÃO
// A tensão (0..1) cai sozinha e o peixe puxa a linha. Clicar/tocar no ritmo sobe a tensão.
// Mantenha o marcador dentro da zona verde por ~1,7s para fisgar. Linha estourou, folgou ou demorou = peixe foge!
export const pescaGame = {
    ativa: false,
    t: 0,            // tempo do minigame (em frames)
    tensao: 0.5,     // posição do marcador (0 = frouxo, 1 = estoura)
    alvo: 0.5,       // centro da zona verde
    largura: 0.24,   // largura da zona verde
    prog: 0,         // progresso da fisgada (0..1)
    fase: 0,         // variação aleatória do movimento do peixe
    jerk: 0,         // contagem para o próximo tranco do peixe
    folga: 0,        // tempo com a linha frouxa
    limite: 540,     // tempo máximo (9s)
    gpPrev: false,   // controle (gamepad): detecta o aperto do botão
    avisou: false
};
export function iniciarMinigamePesca() {
    const g = pescaGame;
    g.ativa = true;
    g.t = 0;
    g.prog = 0;
    g.folga = 0;
    g.fase = Math.random() * 6.28;
    const iqP = state.hookedFishIQ ?? 0.5;
    g.largura = Math.max(0.14, Math.min(0.28, 0.26 - iqP * 0.11));
    g.alvo = 0.5;
    g.tensao = 0.5;
    g.jerk = 90 + Math.random() * 60;
    g.gpPrev = true; // evita que o botão já pressionado conte como puxada
    player.atkTimer = Math.max(player.atkTimer, 700); // garante que a linha não suma durante o minigame
    if (player.anzolDestX != null && player.anzolDestY != null) {
        createParticles(player.anzolDestX, player.anzolDestY, "#ffffff", 10, 1.4);
    }
    tocarSom(SONS.agua_anzol);
    if (!g.avisou) {
        g.avisou = true;
        hintSystem.show(t(isMobile ? "ui.alerts.fishBiteMobile" : "ui.alerts.fishBiteDesktop"), "alert");
    }
}
// Cada clique/toque dá um puxão que sobe a tensão
export function pescaPuxar() {
    const g = pescaGame;
    if (!g.ativa) return;
    g.tensao = Math.min(1.1, g.tensao + 0.12);
    tocarSomMolinete(g.tensao, true);
    if (player.anzolDestX != null) createParticles(player.anzolDestX, player.anzolDestY, "rgba(255,255,255,0.8)", 2, 0.6);
}
function finalizarPesca(sucesso, mensagem) {
    pescaGame.ativa = false;
    if (sucesso) {
        const fishItem = state.hookedFishItem || "fish";
        const nomePeixe = t("items." + fishItem);
        const guardou = adicionarAoInventario(fishItem, 1);
        if (guardou) {
            enviarEvento("fish-caught", {}); // o mundo decide qual peixe saiu da água
            createParticles(player.x, player.y, "#ffffff", 14, 1.2, null, false, true);
            tocarSom(SONS.agua_anzol);
            tocarSom(SONS.pesca_sucesso);
            hintSystem.show(t("ui.alerts.fishCaught", { fish: nomePeixe }), "tip");
        } else {
            tocarSom(SONS.pesca_falha);
            hintSystem.show(t("ui.alerts.fishFull"), "alert");
        }
        resetPesca(false);
    } else {
        resetPesca(true);
        tocarSom(SONS.pesca_falha);
        state.screenShake = Math.max(state.screenShake, 4);
        hintSystem.show(mensagem, "alert");
    }
}
export function atualizarMinigamePesca(dt) {
    const g = pescaGame;
    if (!g.ativa) return;
    if (!state.isFishing || !state.fishBite) { g.ativa = false; return; }

    // Gamepad: cada aperto do botão de ataque = um puxão
    const gpAperto = (typeof state.gpState !== "undefined" && state.gpState && state.gpState.atacar) ? true : false;
    if (gpAperto && !g.gpPrev) pescaPuxar();
    g.gpPrev = gpAperto;

    g.t += dt;

    // A zona verde se move conforme o peixe se debate
    g.alvo = 0.5 + 0.28 * Math.sin(g.t * 0.025 + g.fase) + 0.08 * Math.sin(g.t * 0.07 + g.fase * 2);

    // Tensão cai sozinha + o peixe puxa
    const puxao = 0.0035 * Math.sin(g.t * 0.09 + g.fase) + 0.0025 * Math.sin(g.t * 0.23 + g.fase * 2);
    g.tensao += (puxao - 0.0065) * dt;

    // Trancos repentinos do peixe (sobem a tensão de uma vez)
    g.jerk -= dt;
    if (g.jerk <= 0 && g.t > 90) {
        g.tensao += 0.07;
        g.jerk = 70 + Math.random() * 80;
        if (player.anzolDestX != null) createParticles(player.anzolDestX, player.anzolDestY, "#ffffff", 4, 1.2);
    }
    if (g.tensao < -0.05) g.tensao = -0.05;

    // Dentro da zona verde o progresso sobe; fora dela, desce
    const dentro = Math.abs(g.tensao - g.alvo) <= g.largura / 2;
    if (dentro) {
        g.prog += dt / 100;
        tocarSomMolinete(g.tensao, false);
    } else {
        g.prog = Math.max(0, g.prog - 0.6 * dt / 100);
    }
    if (g.prog >= 1) { finalizarPesca(true); return; }

    // Falhas (com 40 frames de tolerância no começo)
    if (g.t > 40) {
        if (g.tensao >= 1) { finalizarPesca(false, t("ui.alerts.fishLineSnap")); return; }
        if (g.tensao <= 0.02) g.folga += dt; else g.folga = Math.max(0, g.folga - dt);
        if (g.folga > 45) { finalizarPesca(false, t("ui.alerts.fishLineSlack")); return; }
    }
    if (g.t > g.limite) { finalizarPesca(false, t("ui.alerts.fishTimeout")); return; }
}
// 🏹 Flecha batendo em obstáculo sólido (pedra, ouro, árvore, palmeira, cerca)
export function flechaBateuEmObstaculo(a) {
    const dx = a.vx * state.dt;
    const dy = a.vy * state.dt;
    const passos = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
    const sx = a.x - dx, sy = a.y - dy;
    for (let p = 1; p <= passos; p++) {
        const px = sx + dx * p / passos;
        const py = sy + dy * p / passos;
        const perto = SpatialGrid.getNearby(px, py);
        for (let i = 0; i < perto.length; i++) {
            const res = perto[i];
            if (!res.alive) continue;
            const tipo = res.type;
            let raio;
            if (tipo === "tree" || tipo === "palm") raio = (res.r || 30) * 0.55;       // só o tronco
            else if (tipo === "stone" || tipo === "coal" || tipo === "gold" || tipo === "iron" || tipo === "diamond") raio = (res.r || 25) * 0.9;
            else if (tipo === "wall_wood" || tipo === "gate_wood") raio = (res.r || 24);
            else continue;
            const fdx = px - res.x, fdy = py - res.y;
            if (fdx * fdx + fdy * fdy < raio * raio) {
                a.active = false;
                a.x = px; a.y = py;
                if (tipo === "stone" || tipo === "coal" || tipo === "gold" || tipo === "iron" || tipo === "diamond") {
                    createParticles(px, py, "#cfd8dc", 6, 1.4);
                    createParticles(px, py, "#ffeb3b", 4, 1.8); // faíscas
                    tocarSomFlechaAcerto("pedra", px, py);
                } else if (tipo === "wall_wood" || tipo === "gate_wood") {
                    if (!a.isRemote && !ehMeuOuDoCla(res)) {
                        res.hp -= a.damage || 15;
                        if (res.hp <= 0) destruirEstrutura(res);
                        else if (res.id) enviarDanoEstrutura(res.id, res.hp);
                    }
                    createParticles(px, py, "#8d6e63", 6, 1.3);
                    createParticles(px, py, "#ffeb3b", 3, 1.6);
                    tocarSomFlechaAcerto("arvore", px, py);
                } else {
                    createParticles(px, py, tipo === "palm" ? "#27ae60" : "#6d4c41", 6, 1.2);
                    createParticles(px, py, "#8d6e63", 3, 1.0);
                    tocarSomFlechaAcerto("arvore", px, py);
                }
                return true;
            }
        }
    }
    return false;
}
export function fecharAtaques() {
    mouse.down = false;
    state.touchAttack = false;
    player.attacking = false;
    player.attackProgress = 0;
}
export function adicionarAoInventario(itemId, quantidade = 1, silencioso = false) {
    const maxStack = getLimiteItem(itemId);
    let adicionouAlgo = false;

    // 1. TENTA SOMAR EM SLOTS EXISTENTES ATÉ O LIMITE DO SLOT (ex.: 50 por slot)
    if (maxStack > 1) {
        for (let i = 0; i < player.slots.length; i++) {
            let s = player.slots[i];
            if (s && s.id === itemId && s.count < maxStack) {
                let espaco = maxStack - s.count;
                let somar = Math.min(espaco, quantidade);
                s.count += somar;
                quantidade -= somar;
                adicionouAlgo = true;
                if (quantidade <= 0) {
                    sincronizarRecursosDaMochila();
                    return true;
                }
            }
        }
    }

    // 2. PROCURA SLOT VAZIO
    while (quantidade > 0) {
        let slotVazio = player.slots.indexOf(null);
        if (slotVazio !== -1) {
            let colocar = Math.min(maxStack, quantidade);
            player.slots[slotVazio] = { id: itemId, count: colocar };
            quantidade -= colocar;
            adicionouAlgo = true;
        } else {
            if (adicionouAlgo) sincronizarRecursosDaMochila();
            if (!silencioso) { hintSystem.show(t("ui.alerts.bagFull"), "alert"); tocarInventarioCheio(); }
            return false;
        }
    }
    sincronizarRecursosDaMochila();
    return true;
}
export function sincronizarRecursosDaMochila() {
    let wood = 0, stone = 0, coal = 0, iron = 0, gold = 0, diamond = 0, jaguar_pelt = 0, sticks = 0, feather = 0, temCasaco = false, temTocha = false;
    for (let i = 0; i < player.slots.length; i++) {
        const s = player.slots[i];
        if (!s) continue;
        if (s.id === "wood") wood += s.count;
        else if (s.id === "stone") stone += s.count;
        else if (s.id === "coal") coal += s.count;
        else if (s.id === "iron") iron += s.count;
        else if (s.id === "gold") gold += s.count;
        else if (s.id === "diamond") diamond += s.count;
        else if (s.id === "jaguar_pelt") jaguar_pelt += s.count;
        else if (s.id === "sticks") sticks += s.count;
        else if (s.id === "feather") feather += s.count;
        else if (s.id === "winter_coat") temCasaco = true;
        else if (s.id === "torch") temTocha = true;
    }
    player.wood = wood;
    player.stone = stone;
    player.coal = coal;
    player.iron = iron;
    player.gold = gold;
    player.diamond = diamond;
    player.jaguar_pelt = jaguar_pelt;
    player.sticks = sticks;
    player.feather = feather;
    if (player.coat === "winter_coat" && !temCasaco) player.coat = null;
    if (player.accessory === "torch" && !temTocha) player.accessory = null;
}

export function alternarCasaco() {
    const temCasaco = player.slots.some(s => s && s.id === "winter_coat");
    if (!temCasaco) {
        hintSystem.show(t("ui.alerts.noCoatInBag"), "alert");
        tocarSom(SONS.erro);
        return false;
    }
    if (player.coat === "winter_coat") {
        player.coat = null;
        hintSystem.show(t("ui.alerts.coatUnequipped"), "tip");
        tocarSom(SONS.selecionar);
    } else {
        player.coat = "winter_coat";
        hintSystem.show(t("ui.alerts.coatEquipped"), "tip");
        tocarSom(SONS.casaco_vestir);
    }
    return true;
}
// ===================== 🏕️ TRIO DE BASE: LOCALIZADOR + CABANA + CAMA =====================
export const ESTRUTURAS_BASE = ["base_marker", "cabin", "bed", "chest"];
export const ESTRUTURAS_ATRAVESSAVEIS = ["base_marker", "cabin", "bed", "loot_bag", "gravestone", "dropped_item"]; // jogador e bichos passam por cima
export const marcadoresBase = [];          // referências aos localizadores colocados (para o minimapa)
export const CORES_MARCADOR = [
    { key: "red",    nome: "Vermelho", cor: "#e74c3c" },
    { key: "blue",   nome: "Azul",     cor: "#3498db" },
    { key: "yellow", nome: "Amarelo",  cor: "#f1c40f" },
    { key: "green",  nome: "Verde",    cor: "#2ecc71" },
    { key: "purple", nome: "Roxo",     cor: "#9b59b6" }
];
export const corPicker = { ativo: false, marker: null };

export function moverRecursoMapa(res, nx, ny) {
    if (!res || !Number.isFinite(nx) || !Number.isFinite(ny)) return;
    if (res.x !== nx || res.y !== ny) {
        SpatialGrid.removeStatic(res);
        if (state.mapResGrid) {
            const oldKey = `${Math.floor(res.x / 500)},${Math.floor(res.y / 500)}`;
            const oldCell = state.mapResGrid.get(oldKey);
            if (oldCell) {
                const idx = oldCell.indexOf(res);
                if (idx !== -1) { oldCell[idx] = oldCell[oldCell.length - 1]; oldCell.pop(); }
            }
        }
        if (res.ref && mountains.length > 0) {
            const oldM = mountains.reduce((a, b) => Math.hypot(res.x - a.x, res.y - a.y) <= Math.hypot(res.x - b.x, res.y - b.y) ? a : b);
            const newM = mountains.reduce((a, b) => Math.hypot(nx - a.x, ny - a.y) <= Math.hypot(nx - b.x, ny - b.y) ? a : b);
            if (oldM && newM && oldM !== newM) {
                const prop = res.type === "gold" ? "goldRocks"
                    : (res.type === "iron" ? "ironRocks"
                    : (res.type === "coal" ? "coalRocks"
                    : (res.type === "diamond" ? "diamondRocks" : "stoneRocks")));
                if (Array.isArray(oldM[prop])) {
                    const idxM = oldM[prop].indexOf(res.ref);
                    if (idxM !== -1) oldM[prop].splice(idxM, 1);
                }
                if (!Array.isArray(newM[prop])) newM[prop] = [];
                newM[prop].push(res.ref);
            }
            res.ref.x = nx;
            res.ref.y = ny;
        }
        res.x = nx;
        res.y = ny;
        SpatialGrid.insertStatic(res);
        if (state.mapResGrid) {
            const newKey = `${Math.floor(nx / 500)},${Math.floor(ny / 500)}`;
            if (!state.mapResGrid.has(newKey)) state.mapResGrid.set(newKey, []);
            state.mapResGrid.get(newKey).push(res);
        }
    }
}

export function calcularPosicaoEstrutura(tipo, rawX, rawY, angle = 0) {
    let x = rawX;
    let y = rawY;
    let encaixada = false;

    if (tipo === "wall_wood" || tipo === "gate_wood") {
        let cercaPerto = null;
        let menorDist = 72; // raio de encaixe aumentado (antes era 48)
        const perto = SpatialGrid.getNearby(rawX, rawY);
        for (let i = 0; i < perto.length; i++) {
            const r = perto[i];
            if (!r.alive || (r.type !== "wall_wood" && r.type !== "gate_wood")) continue;
            const d = Math.hypot(rawX - r.x, rawY - r.y);
            if (d < menorDist) {
                menorDist = d;
                cercaPerto = r;
            }
        }
        if (cercaPerto) {
            encaixada = true;
            const horizAlvo = Math.abs(Math.sin(cercaPerto.angle || 0)) < 0.1;
            const horizAtual = Math.abs(Math.sin(angle || 0)) < 0.1;
            if (horizAtual === horizAlvo) {
                if (horizAlvo) {
                    x = cercaPerto.x + (rawX >= cercaPerto.x ? 44 : -44);
                    y = cercaPerto.y;
                } else {
                    x = cercaPerto.x;
                    y = cercaPerto.y + (rawY >= cercaPerto.y ? 44 : -44);
                }
            } else {
                x = cercaPerto.x + (rawX >= cercaPerto.x ? 22 : -22);
                y = cercaPerto.y + (rawY >= cercaPerto.y ? 22 : -22);
            }
        }
    }

    const naAgua = isInRiver(x, y);
    let bloqueado = false;
    const pertoObs = SpatialGrid.getNearby(x, y);
    for (let i = 0; i < pertoObs.length; i++) {
        const r = pertoObs[i];
        if (!r.alive || r.type === "stick" || r.type === "feather" || ESTRUTURAS_ATRAVESSAVEIS.includes(r.type)) continue;
        const d = Math.hypot(x - r.x, y - r.y);
        if ((tipo === "wall_wood" || tipo === "gate_wood") && (r.type === "wall_wood" || r.type === "gate_wood")) {
            const horizR = Math.abs(Math.sin(r.angle || 0)) < 0.1;
            const horizAtual = Math.abs(Math.sin(angle || 0)) < 0.1;
            if (d < (horizR === horizAtual ? 38 : 20)) { bloqueado = true; break; }
        } else if (d < ((r.r || 20) + 15)) {
            bloqueado = true;
            break;
        }
    }

    return { x, y, encaixada, naAgua, bloqueado, valido: !naAgua && !bloqueado };
}
// ---------- Criação das estruturas ----------
export function camaAtiva() {
    if (!player.respawnPoint) return null;
    const bedId = player.respawnPoint.bedId;
    for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
        const r = state.resources[i];
        if (r.alive && r.type === "bed" && r.id === bedId) return r;
    }
    return null;
}
export function colocarEstruturaBase(tipo, x, y, fromNetwork = false, netObj = null) {
    if (!fromNetwork && estaOfflineMultiplayer()) {
        tocarSom(SONS.erro);
        hintSystem.show(t("ui.msg.noConnectionBuild"), "alert");
        return null;
    }
    const id = netObj ? netObj.id : gerarIdEstrutura();
    const ownerId = netObj ? netObj.ownerId : getMeuSocketId();
    const clanId = netObj ? (netObj.clanId || null) : (player.clanId || null);
    let obj;
    if (tipo === "base_marker") {
        obj = { type: "base_marker", x, y, r: 14, hp: netObj?.hp ?? 100, maxHp: 100, alive: true, color: netObj?.color ?? null, id, ownerId, clanId };
    } else if (tipo === "cabin") {
        obj = { type: "cabin", x, y, r: 55, hp: netObj?.hp ?? 600, maxHp: 600, alive: true, id, ownerId, clanId };
    } else if (tipo === "chest") {
        const slots = netObj?.slots ? netObj.slots.map(s => s ? { ...s } : null) : new Array(10).fill(null);
        obj = { type: "chest", x, y, r: 24, hp: netObj?.hp ?? 400, maxHp: 400, alive: true, id, ownerId, clanId, slots };
    } else {
        obj = { type: "bed", x, y, r: 26, hp: netObj?.hp ?? 250, maxHp: 250, alive: true, id, ownerId, clanId };
    }
    state.resources.push(obj);
    SpatialGrid.insertStatic(obj);

    if (tipo === "base_marker") {
        marcadoresBase.push(obj);
        if (!fromNetwork) {
            corPicker.ativo = true;
            corPicker.marker = obj;
        }
    } else if (tipo === "bed") {
        state.resources.forEach(r => {
            if (r !== obj && r.alive && r.type === "bed" && (!r.ownerId || r.ownerId === ownerId)) {
                r.alive = false;
                r.destroyedFx = true;
                SpatialGrid.removeStatic(r);
                if (!fromNetwork && r.id !== undefined) enviarEstruturaDestruida(r.id);
                createParticles(r.x, r.y, "#8d6e63", 8, 1.0);
            }
        });
        if (!fromNetwork) {
            player.respawnPoint = { x: obj.x, y: obj.y, bedId: obj.id };
            hintSystem.show(t("ui.alerts.bedPlaced"), "tip");
        }
    } else if (!fromNetwork) {
        if (tipo === "cabin") {
            hintSystem.show(t("ui.alerts.cabinPlaced"), "tip");
        } else if (tipo === "chest") {
            hintSystem.show(t(isMobile ? "ui.alerts.chestPlacedMobile" : "ui.alerts.chestPlacedDesktop"), "tip");
        }
    }

    if (!fromNetwork) {
        createParticles(x, y, "#8d6e63", 8, 1.0);
        if (SONS.construir_madeira) tocarSom(SONS.construir_madeira, { x, y });
        enviarEstrutura(obj);
    }
    return obj;
}
export function destruirEstrutura(res, fromNetwork = false) {
  if (!res || res.destroyedFx) return;
  res.destroyedFx = true;
  res.alive = false;
  SpatialGrid.removeStatic(res);
  if (!fromNetwork && res.id !== undefined) enviarEstruturaDestruida(res.id);
  if (res.type === "dropped_item" || res.type === "gravestone" || res.type === "loot_bag") return;
  if (!fromNetwork && !state.isMultiplayer && res.type === "chest" && res.slots && res.slots.some(s => s)) {
    criarSacolaDeItens(res.x, res.y, res.slots);
  }
   // 🎒 itens caem no chão
  const ehFog = res.type === "campfire" || res.type === "campfire_coal";
  createParticles(res.x, res.y, ehFog ? "#e67e22" : "#8d6e63", 14, 1.6);
  createParticles(res.x, res.y, "#5d4037", 10, 1.2);
  if (ehFog) createParticles(res.x, res.y, "#9e9e9e", 8, 0.8); // cinzas
  if (player && !player.dead) {
    const dp = Math.hypot(player.x - res.x, player.y - res.y);
    if (dp < 900) {
      state.screenShake = Math.max(state.screenShake, dp < 400 ? 7 : 3);
      tocarSom(SONS.quebra_estrutura);
    }
    if (dp < 500) {
      const kDestr = ({
        campfire: "ui.alerts.destroyedCampfire",
        campfire_coal: "ui.alerts.destroyedCampfireCoal",
        gate_wood: "ui.alerts.destroyedGate",
        cabin: "ui.alerts.destroyedCabin",
        bed: "ui.alerts.destroyedBed",
        chest: (res.slots && res.slots.some(s => s)) ? "ui.alerts.destroyedChestDrop" : "ui.alerts.destroyedChest"
      })[res.type] || "ui.alerts.destroyedFence";
      hintSystem.show(t(kDestr), "alert");
    }
  }
}
export function feedbackFerramentaFraca(x, y, mensagem, corFaísca = "#cfd8dc") {
  const agoraF = Date.now();
  if (agoraF - state.ultimoFeedbackFraca < 350) return;
  state.ultimoFeedbackFraca = agoraF;
  createParticles(x, y, corFaísca, 6, 1.4);
  createParticles(x, y, "#ffffff", 3, 1.2);
  state.screenShake = Math.max(state.screenShake, 4);
  tocarSom(SONS.ferramenta_fraca);
  hintSystem.show(mensagem, "tip");
}
export function shootArrowCharged(charge) {
    if (contarFlechas() <= 0) return;

    const arrowSpeed = 6 + charge * 16;
    const vx = Math.cos(player.angle) * arrowSpeed;
    const vy = Math.sin(player.angle) * arrowSpeed;
    const maxDist = 400 + charge * 400;
    const damage = Math.round(15 + charge * 25);

    arrows.push({
        x: player.x,
        y: player.y,
        angle: player.angle,
        vx, vy,
        dist: 0,
        maxDist,
        active: true,
        damage
    });
    enviarTiroFlecha({
        x: player.x, y: player.y, angle: player.angle,
        vx, vy, maxDist, damage
    });
    if (!state.isMultiplayer) {
        enviarEvento("arrow-dodge", { x: player.x, y: player.y, vx, vy });
    }
    gastarDoInventario("arrow", 1); // Gasta a flecha real da mochila!
    contarFlechas();
    tocarSom(SONS.arco);
}
export function contarFlechas() {
    let total = 0;
    for (let i = 0; i < player.slots.length; i++) {
        const s = player.slots[i];
        if (s && s.id === "arrow") total += s.count;
    }
    player.arrows = total;
    return total;
}
// --- CAMERA INTELIGENTE (area de visao justa entre telas) ---
export function camX() {
    const z = getWorldZoom(canvas.width, canvas.height);
    return getCamX(player.x, canvas.width / z, state.isGameStarted, state.menuCamX);
}
export function camY() {
    const z = getWorldZoom(canvas.width, canvas.height);
    return getCamY(player.y, canvas.height / z, state.isGameStarted, state.menuCamY);
}
const COMIDAS = {
    apple:      { f: 8,   h: 7,           cd: 150 }, // fruta de árvore: cura bem mais vida que frutas de arbusto
    grape:      { f: 8,   h: 3,           cd: 120 },
    blueberry:  { f: 2.5, h: 0.9,         cd: 40  }, // 3x menor que uva (3 juntas somam um pouco menos que 1 uva)
    pepper:     { f: 4,   h: 2, s: 300, t: 8, cd: 120 }, // +25% velocidade por 5s e +8 temperatura
    coconut:    { f: 20, h: 5,           cd: 180 }, // 3 segundos de pausa
    honeycomb:  { f: 6,  h: 45,          cd: 420 }, // +45 vida, +6 comida e 7s sem cair fome
    small_meat: { f: 20, h: 5,           cd: 180 }, // carne de pássaro/filhote
    fish_small: { f: 22, h: 5,           cd: 150 }, // peixe pequeno/fácil
    fish:       { f: 40, h: 10,          cd: 240 }, // peixe médio (4s de pausa)
    fish_big:   { f: 65, h: 18,          cd: 300 }, // peixe nobre/predador (5s de pausa)
    meat:       { f: 50, h: 10,          cd: 270 }  // 50 de comida (1/2 da barra) e 4.5s de pausa
};
export const CONSUMIVEIS = Object.keys(COMIDAS);

function usarItem(index) {
    let item = player.slots[index];
    if (!item) return;

    const c = COMIDAS[item.id];
    if (c) {
        // Recupera comida (até 150 na 2ª barra) e vida respeitando o limite máximo
        player.food = Math.min(player.maxFoodExtra || 150, player.food + c.f);
        player.hp = Math.min(player.maxHp, player.hp + c.h);

        // O cooldown não acumula: apenas reseta para o valor da última comida
        player.foodCooldown = c.cd;

        // Buff de velocidade e leve aquecimento da pimenta
        if (c.s) player.speedBuffTimer = c.s;
        if (c.t) player.temp = Math.min(100, (player.temp || 0) + c.t);

        // Desconta 1 unidade do inventário
        item.count--;
        if (item.count <= 0) {
            player.slots[index] = null;
            if (index === state.activeSlot) player.weapon = 0; // Volta para a mão livre
        }
    }
}

export function tentarComerFruta() {
    const item = player.slots[state.activeSlot];
    if (item && COMIDAS[item.id]) {
        const idComida = item.id;
        player.eatingItem = idComida;
        player.isLastFruit = (item.count <= 1);
        player.eatAnim = 40;
        usarItem(state.activeSlot);
        const somComer = (idComida === "blueberry" || idComida === "grape")
            ? SONS.comer_mirtilo
            : (idComida === "honeycomb"
                ? SONS.comer_mel
                : ((idComida === "apple" || idComida === "pepper" || idComida === "coconut") ? SONS.comer_crocante : SONS.comer));
        tocarSom(somComer);
    }
}
export function gastarDoInventario(itemId, quantidade) {
    let restante = quantidade;

    // 1) Prioridade: o item que está na mão (slot ativo), para não desequipar à toa
    const ativo = player.slots[state.activeSlot];
    if (ativo && ativo.id === itemId && restante > 0) {
        const tirar = Math.min(ativo.count, restante);
        ativo.count -= tirar;
        restante -= tirar;
        if (ativo.count <= 0) player.slots[state.activeSlot] = null;
    }

    // 2) O que faltar sai dos outros slots da mochila
    for (let i = 0; i < player.slots.length && restante > 0; i++) {
        let s = player.slots[i];
        if (s && s.id === itemId) {
            if (s.count <= restante) {
                restante -= s.count;
                player.slots[i] = null;
            } else {
                s.count -= restante;
                restante = 0;
            }
        }
    }
    sincronizarRecursosDaMochila();
}
export function espacoDisponivelPara(itemId) {
    const maxStack = getLimiteItem(itemId);
    let espaco = 0;
    for (let i = 0; i < player.slots.length; i++) {
        const s = player.slots[i];
        if (!s) espaco += maxStack;
        else if (s.id === itemId && s.count < maxStack) espaco += (maxStack - s.count);
    }
    return espaco;
}

function emitirDropNoChao(itemDrop) {
    const ativo = player.slots[state.activeSlot];
    player.weapon = getWeaponIndexFromKey(ativo ? ativo.id : "hand");
    sincronizarRecursosDaMochila();
    const dx = player.x + Math.cos(player.angle || 0) * 42;
    const dy = player.y + Math.sin(player.angle || 0) * 42;
    enviarEvento("drop-item", { x: dx, y: dy, item: itemDrop });
    tocarSom(SONS.item_dropar);
}

export function droparItemDaMao(slotIndex = state.activeSlot, tudo = false) {
    if (!state.isGameStarted || player.dead || estaOfflineMultiplayer()) return false;
    const s = player.slots[slotIndex];
    if (!s || s.count <= 0) return false;
    const qtd = tudo ? s.count : 1;
    const itemDrop = { id: s.id, count: qtd };
    s.count -= qtd;
    if (s.count <= 0) player.slots[slotIndex] = null;
    emitirDropNoChao(itemDrop);
    return true;
}

export function droparItemArrastado() {
    if (!player.draggingItem || !state.isGameStarted || player.dead || estaOfflineMultiplayer()) return false;
    const itemDrop = { id: player.draggingItem.id, count: player.draggingItem.count };
    player.draggingItem = null;
    player.draggingSourceIndex = null;
    player.draggingFromChest = null;
    player.draggingSourceChestIndex = null;
    emitirDropNoChao(itemDrop);
    return true;
}

export function criarLapideAoMorrer() {
    const items = [];
    if (player.draggingItem && player.draggingItem.id && player.draggingItem.count > 0) {
        items.push({ id: player.draggingItem.id, count: player.draggingItem.count });
    }
    for (let i = 0; i < player.slots.length; i++) {
        const s = player.slots[i];
        if (s && s.id && s.count > 0) items.push({ id: s.id, count: s.count });
        player.slots[i] = null;
    }
    player.draggingItem = null;
    player.draggingSourceIndex = null;
    player.draggingFromChest = null;
    player.draggingSourceChestIndex = null;
    player.weapon = 0;
    player.accessory = null;
    player.coat = null;
    state.inventoryOpen = false;
    state.craftingOpen = false;
    state.activeChest = null;
    state.placingStructure = null;
    sincronizarRecursosDaMochila();
    enviarEvento("create-gravestone", { x: player.x, y: player.y, items, ownerName: player.name });
}

export function cancelarPescaria() {
    resetPesca(true);
}
// --- FUNÇÃO AUXILIAR DE PESCA CORRIGIDA (DESTRAVA O ATAQUE IMEDIATAMENTE) ---
export function resetPesca(avisarSoltura = true) {
    const estavaPescando = state.isFishing || pescaGame.ativa;
    pescaGame.ativa = false;
    if (estavaPescando && avisarSoltura) enviarEvento("fish-released", {});

    state.isFishing = false;
    state.fishBite = false;
    state.hookedFishItem = null;
    player.attacking = false;
    player.attackProgress = 0;
    player.atkTimer = 0;
    player.anzolDestX = null;
    player.anzolDestY = null;
}
export const ITENS_VISIVEIS_MAO = new Set([
    "apple", "grape", "blueberry", "pepper", "honeycomb", "sticks", "stone", "coal", "iron", "gold",
    "diamond", "wood", "meat", "small_meat", "fish", "fish_small", "fish_big",
    "coconut", "arrow", "feather", "jaguar_pelt", "winter_coat"
]);
const MATERIAL_POR_TIER = ["wood", "wood", "stone", "gold", "iron", "diamond"];
const PELE_ONCA_PTS = [
    [2, -21], [-6, -24], [-13, -20], [-20, -23], [-23, -14],
    [-27, -7], [-24, 0], [-27, 7], [-23, 14], [-20, 23],
    [-13, 20], [-6, 24], [2, 21], [-3, 13], [-7, 0], [-3, -13]
];
const ROSETAS_CASACO = [[-14, -9], [-18, 0], [-14, 9], [-8, -15], [-8, 15], [-21, -13], [-21, 13]];
const LAMA_GOTAS = [[-8, 9, 2.2], [-11, -4, 1.8], [7, 11, 1.6], [10, -8, 1.5], [-3, -12, 1.9]];
const COS_ANG_VARAL = Math.cos(-0.08);
const SIN_ANG_VARAL = Math.sin(-0.08);

function desenharMao(ctxRef, hx, hy) {
    ctxRef.save();
    ctxRef.translate(hx, hy);
    ctxRef.fillStyle = "#d9bd94";
    ctxRef.beginPath(); ctxRef.arc(0, 0, 7, 0, Math.PI * 2); ctxRef.fill();
    ctxRef.strokeStyle = "#3a3a3a"; ctxRef.lineWidth = 1.8; ctxRef.stroke();
    ctxRef.fillStyle = "rgba(255,255,255,0.22)";
    ctxRef.beginPath(); ctxRef.arc(-2, -2, 3, 0, Math.PI * 2); ctxRef.fill();
    ctxRef.restore();
}

function desenharDedosAperto(ctxRef, posX, hy) {
    ctxRef.beginPath();
    ctxRef.moveTo(posX + 6.5, hy - 3); ctxRef.lineTo(posX + 8.5, hy - 3);
    ctxRef.moveTo(posX + 6.8, hy);     ctxRef.lineTo(posX + 9, hy);
    ctxRef.moveTo(posX + 6.5, hy + 3); ctxRef.lineTo(posX + 8.5, hy + 3);
    ctxRef.stroke();
}

export function drawPlayer(ctxRef, x, y, angle, hidden, target = player) {
    if (!state.isGameStarted && target === player) return;
    ctxRef.save();
    ctxRef.translate(x, y);
    ctxRef.rotate(angle);
    ctxRef.globalAlpha = hidden ? 0.3 : 1;

    // Usa os dados do jogador alvo (você ou o outro sobrevivente)
    const targetWeapon = target.weapon !== undefined ? target.weapon : 0;
    const targetProgress = target.attackProgress !== undefined ? target.attackProgress : 0;
    const targetRadius = target.r || 20;
    const w = weapons[targetWeapon] || weapons[0];
    const off = targetProgress * 25;

    // --- 1. ACESSÓRIO (Tocha no ombro/corpo) ---
    if (target.accessory === "torch" && w.style !== "torch") {
        ctxRef.save();
        ctxRef.translate(targetRadius - 15, 0);
        desenharTocha(ctxRef, 15);
        ctxRef.restore();
    }

    // --- 2. ANIMAÇÃO DE COMER / ITENS VISÍVEIS NA MÃO (local e outros jogadores) ---
    {
        let key = null;
        let progresso = 0;
        let ultimaFruta = false;

        if (target === player) {
            if (player.eatAnim > 0) {
                player.eatAnim -= Math.min(state.dt, 4);
                if (player.eatAnim <= 0) {
                    player.eatingItem = null;
                    player.isLastFruit = false;
                }
            }
            const itemNoSlot = player.slots[state.activeSlot];
            key = (player.eatAnim > 0 && player.eatingItem) ? player.eatingItem : (itemNoSlot ? itemNoSlot.id : null);
            progresso = player.eatAnim > 0 ? (player.eatAnim / 40) : 0;
            ultimaFruta = Boolean(player.isLastFruit);
        } else {
            key = target.heldItem || null;
        }

        if (key && ITENS_VISIVEIS_MAO.has(key)) {
            const offSoco = targetProgress * 15;
            ctxRef.save();

            let distComer = 0;
            if (ultimaFruta) {
                distComer = (1 - progresso) * 22;
                if (progresso < 0.15) ctxRef.globalAlpha = 0;
            } else if (progresso > 0) {
                distComer = Math.sin(progresso * Math.PI) * 18;
            }

            ctxRef.translate(targetRadius + 15 + offSoco - distComer, 0);

            if (key === "wood") {
                drawItemPreview(ctxRef, 0, 0, key, 0.6);
            } else if (key === "sticks" || key === "pepper" || key === "grape" || key === "blueberry") {
                ctxRef.rotate(Math.PI / 4);
                drawItemPreview(ctxRef, 0, 0, key, 0.8);
            } else if (key === "feather") {
                ctxRef.rotate(Math.PI / 4);
                drawItemPreview(ctxRef, 0, 0, key, 0.78);
            } else if (key === "jaguar_pelt") {
                drawItemPreview(ctxRef, 0, 0, key, 0.68);
            } else if (key === "winter_coat") {
                drawItemPreview(ctxRef, 0, 0, key, 0.72);
            } else if (key === "arrow") {
                ctxRef.rotate(Math.PI / 4);
                drawItemPreview(ctxRef, 0, 0, key, 0.9);
            } else {
                drawItemPreview(ctxRef, 0, 0, key, 0.8);
            }

            ctxRef.restore();
        }
    }

    // --- 2.5 RASTRO DO GOLPE (arco de ar cortado / estocada da lança) ---
    if (targetProgress > 0.02 && w.style !== "hand") {
        const pr = targetProgress;
        const corRastro = (w.style === "torch") ? "255,160,60" : "255,255,255";
        ctxRef.save();
        ctxRef.lineCap = "round";
        if (w.style === "axe" || w.style === "pickaxe" || w.style === "hammer" || w.style === "knife" || w.style === "hoe" || w.style === "torch") {
            const raio = targetRadius + (w.style === "knife" ? 28 : 34);
            const fim = 1.25 * (1 - pr) + 0.1;
            for (let k = 0; k < 3; k++) {
                ctxRef.strokeStyle = `rgba(${corRastro},${(0.32 - k * 0.09) * pr})`;
                ctxRef.lineWidth = 7 - k * 2.4;
                ctxRef.beginPath();
                ctxRef.arc(0, 0, raio + k * 2, -0.35, fim, false);
                ctxRef.stroke();
            }
        } else if (w.style === "spear") {
            const ini = targetRadius + 24 + off;
            for (let k = 0; k < 3; k++) {
                ctxRef.strokeStyle = `rgba(255,255,255,${(0.3 - k * 0.08) * pr})`;
                ctxRef.lineWidth = 2.4 - k * 0.6;
                ctxRef.beginPath();
                ctxRef.moveTo(ini - 20 - k * 10, 8 + (k - 1) * 4);
                ctxRef.lineTo(ini + 36, 6 + (k - 1) * 1.2);
                ctxRef.stroke();
            }
        }
        ctxRef.restore();
    }

    // --- 3. FERRAMENTAS (desenhos detalhados vindos de drawings.js) ---
    const material = MATERIAL_POR_TIER[w.tier || 1] || "wood";
    const isTwoHanded = (w.style === "axe" || w.style === "pickaxe" || w.style === "hammer");

    if (isTwoHanded) {
        ctxRef.save();

        let swingAngle = 0.06;
        let forwardImpulse = 0;

        if (targetProgress > 0) {
            const swingCurve = Math.sin((1 - targetProgress) * Math.PI);
            swingAngle = 0.06 - 0.35 + (swingCurve * (Math.PI / 2 + 0.35));
            forwardImpulse = swingCurve * 10;
        }

        ctxRef.translate(targetRadius + 2.5 + forwardImpulse, 0);
        ctxRef.rotate(swingAngle);

        if (w.style === "axe") desenharMachado(ctxRef, material);
        else if (w.style === "hammer") desenharMartelo(ctxRef, material);
        else desenharPicareta(ctxRef, material);

        ctxRef.fillStyle = "#d2b48c";
        ctxRef.strokeStyle = "#3a3a3a";
        ctxRef.lineWidth = 2;

        ctxRef.beginPath(); ctxRef.arc(3, 14, 6.5, 0, Math.PI * 2); ctxRef.fill(); ctxRef.stroke();
        ctxRef.beginPath(); ctxRef.arc(3, -14, 6.5, 0, Math.PI * 2); ctxRef.fill(); ctxRef.stroke();

        ctxRef.strokeStyle = "rgba(58,58,58,0.55)";
        ctxRef.lineWidth = 1;
        desenharDedosAperto(ctxRef, 0, 14);
        desenharDedosAperto(ctxRef, 0, -14);

        ctxRef.restore();
    }

    let temMaosTool = false;
    let mao1X = 0, mao1Y = 0, mao2X = 0, mao2Y = 0;

    if (!isTwoHanded && w.style !== "hand") {
        if (w.style === "knife") {
            const swing = targetProgress > 0 ? Math.sin((1 - targetProgress) * Math.PI) : 0;
            const kx = targetRadius - 4 + swing * 12;
            const ky = 14;
            ctxRef.save();
            ctxRef.translate(kx, ky);
            ctxRef.rotate(-0.24 + swing * 0.45);
            desenharFaca(ctxRef, material);
            ctxRef.restore();
            temMaosTool = true;
            mao1X = targetRadius - 1; mao1Y = -13;
            mao2X = kx + 4; mao2Y = ky;
        } else if (w.style === "hoe") {
            const swing = targetProgress > 0 ? Math.sin((1 - targetProgress) * Math.PI) : 0;
            const ang = -0.22 + swing * 0.95;
            const hx = targetRadius - 6 + swing * 10;
            const hy = 12;
            const cosA = Math.cos(ang), sinA = Math.sin(ang);
            ctxRef.save();
            ctxRef.translate(hx, hy);
            ctxRef.rotate(ang);
            desenharEnxada(ctxRef, material);
            ctxRef.restore();
            temMaosTool = true;
            mao1X = hx + cosA * 9;  mao1Y = hy + sinA * 9;
            mao2X = hx + cosA * 26; mao2Y = hy + sinA * 26;
        } else if (w.style === "spear") {
            const thrust = targetProgress > 0 ? Math.sin((1 - targetProgress) * Math.PI) * 26 : 0;
            const sx = targetRadius - 24 + thrust;
            const sy = 13;
            ctxRef.save();
            ctxRef.translate(sx, sy);
            ctxRef.rotate(-0.08);
            desenharLanca(ctxRef, material, 60);
            ctxRef.restore();
            temMaosTool = true;
            mao1X = sx + COS_ANG_VARAL * 14; mao1Y = sy + SIN_ANG_VARAL * 14;
            mao2X = sx + COS_ANG_VARAL * 36; mao2Y = sy + SIN_ANG_VARAL * 36;
        } else if (w.style === "torch") {
            const tx = targetRadius - 10 + targetProgress * 15;
            const ty = 14;
            ctxRef.save();
            ctxRef.translate(tx, ty);
            ctxRef.rotate(-0.08);
            desenharTocha(ctxRef, 25);
            ctxRef.restore();
            temMaosTool = true;
            mao1X = targetRadius; mao1Y = -14;
            mao2X = tx + 11; mao2Y = ty - 1;
        } else if (w.style === "fishing_rod") {
            const fx = targetRadius - 6 + targetProgress * 18;
            const fy = 13;
            ctxRef.save();
            ctxRef.translate(fx, fy);
            ctxRef.rotate(-0.08);
            desenharVaraPesca(ctxRef);
            ctxRef.restore();
            temMaosTool = true;
            mao1X = fx + COS_ANG_VARAL * 7;  mao1Y = fy + SIN_ANG_VARAL * 7;
            mao2X = fx + COS_ANG_VARAL * 20; mao2Y = fy + SIN_ANG_VARAL * 20;

            if (target === player && state.isFishing && player.anzolDestX != null && player.anzolDestY != null) {
                const pontaX = fx + COS_ANG_VARAL * 85;
                const pontaY = fy + SIN_ANG_VARAL * 85;
                const dx = player.anzolDestX - player.x;
                const dy = player.anzolDestY - player.y;
                const cosP = Math.cos(player.angle), sinP = Math.sin(player.angle);
                const localAnzolX = dx * cosP + dy * sinP;
                const localAnzolY = -dx * sinP + dy * cosP;

                ctxRef.save();
                ctxRef.strokeStyle = "rgba(255, 255, 255, 0.5)";
                ctxRef.lineWidth = 1;
                ctxRef.beginPath();
                ctxRef.moveTo(pontaX, pontaY);
                ctxRef.lineTo(localAnzolX, localAnzolY);
                ctxRef.stroke();

                const piscando = (state.fishBite && Math.floor(Date.now() / 200) % 2);
                ctxRef.fillStyle = piscando ? "#fff" : "#ff4d4d";
                ctxRef.beginPath(); ctxRef.arc(localAnzolX, localAnzolY, 4, 0, Math.PI * 2); ctxRef.fill();
                ctxRef.fillStyle = piscando ? "#ff4d4d" : "#ffffff";
                ctxRef.beginPath(); ctxRef.arc(localAnzolX, localAnzolY, 4, 0, Math.PI); ctxRef.fill();
                ctxRef.strokeStyle = "rgba(0,0,0,0.5)";
                ctxRef.lineWidth = 1;
                ctxRef.beginPath(); ctxRef.arc(localAnzolX, localAnzolY, 4, 0, Math.PI * 2); ctxRef.stroke();
                ctxRef.restore();
            }
        } else if (w.style === "bow") {
            const carga = (target === player ? (player.bowCharge || 0) : 0);
            const tension = carga * 18;
            const bx = targetRadius - 4;
            ctxRef.save();
            ctxRef.translate(bx, 0);
            desenharArco(ctxRef, tension, carga > 0.02);
            ctxRef.restore();
            temMaosTool = true;
            mao1X = bx + 25; mao1Y = 0;
            if (carga > 0.02) { mao2X = bx - tension; mao2Y = 3; }
            else { mao2X = targetRadius; mao2Y = 14; }
        }
    }

    // --- 4. CORPO DO PLAYER COM BORDA ESTILO ZOMBS.IO (sprite cacheado) ---
    if (!drawPlayer._bodySprite) {
        const cBody = document.createElement("canvas");
        cBody.width = 64;
        cBody.height = 64;
        const gB = cBody.getContext("2d");
        const gr = gB.createRadialGradient(21, 21, 3, 32, 32, 32);
        gr.addColorStop(0, "#e8d0aa");
        gr.addColorStop(1, "#c9a878");
        gB.fillStyle = gr;
        gB.beginPath();
        gB.arc(32, 32, 32, 0, Math.PI * 2);
        gB.fill();
        drawPlayer._bodySprite = cBody;
    }
    ctxRef.drawImage(drawPlayer._bodySprite, -targetRadius, -targetRadius, targetRadius * 2, targetRadius * 2);
    ctxRef.fillStyle = "rgba(255,255,255,0.16)";
    ctxRef.beginPath();
    ctxRef.arc(-targetRadius * 0.28, -targetRadius * 0.3, targetRadius * 0.42, 0, Math.PI * 2);
    ctxRef.fill();
    if (target.hitTimer > 0) {
        ctxRef.fillStyle = "rgba(255,50,50,0.38)";
        ctxRef.beginPath(); ctxRef.arc(0, 0, targetRadius, 0, Math.PI * 2); ctxRef.fill();
    }

    // Manto rustico de pele de onca (estilo homem das cavernas, com rosetas, tira de couro e presas)
    if (target.coat === "winter_coat") {
        ctxRef.save();
        ctxRef.beginPath();
        for (let i = 0; i < PELE_ONCA_PTS.length; i++) {
            const pt = PELE_ONCA_PTS[i];
            if (i === 0) ctxRef.moveTo(pt[0], pt[1]);
            else ctxRef.lineTo(pt[0], pt[1]);
        }
        ctxRef.closePath();
        ctxRef.fillStyle = "#c99224";
        ctxRef.fill();
        ctxRef.lineJoin = "round";
        ctxRef.strokeStyle = "#4e2f0a";
        ctxRef.lineWidth = 2.2;
        ctxRef.stroke();

        // Rosetas de onca (anel escuro + miolo ocre)
        ctxRef.strokeStyle = "#3e2206";
        ctxRef.lineWidth = 1.6;
        for (let i = 0; i < ROSETAS_CASACO.length; i++) {
            const rP = ROSETAS_CASACO[i];
            ctxRef.beginPath();
            ctxRef.arc(rP[0], rP[1], 2.5, 0, Math.PI * 2);
            ctxRef.stroke();
        }

        // Tira de couro cru cruzando o ombro + presas de osso prendendo a pele
        ctxRef.strokeStyle = "#5c3818";
        ctxRef.lineWidth = 3.2;
        ctxRef.lineCap = "round";
        ctxRef.beginPath();
        ctxRef.moveTo(-4, -17);
        ctxRef.quadraticCurveTo(3, -3, -2, 16);
        ctxRef.stroke();

        ctxRef.fillStyle = "#f5ecd8";
        ctxRef.strokeStyle = "#5d4037";
        ctxRef.lineWidth = 1.1;
        for (let lado = -1; lado <= 1; lado += 2) {
            ctxRef.beginPath();
            ctxRef.moveTo(-2, lado * 16);
            ctxRef.lineTo(5, lado * 11.5);
            ctxRef.lineTo(-4.5, lado * 11);
            ctxRef.closePath();
            ctxRef.fill();
            ctxRef.stroke();
        }
        ctxRef.restore();
    }

    if (target === player && (target.muddyUntil || 0) > Date.now()) {
        ctxRef.save();
        ctxRef.fillStyle = "rgba(68, 46, 20, 0.72)";
        ctxRef.beginPath();
        ctxRef.ellipse(-6, 7, 5.2, 2.6, 0.45, 0, Math.PI * 2);
        ctxRef.ellipse(5, -7, 4.4, 2.2, -0.55, 0, Math.PI * 2);
        ctxRef.ellipse(-9, -4, 3.8, 2.0, -0.25, 0, Math.PI * 2);
        ctxRef.fill();

        ctxRef.fillStyle = "rgba(42, 28, 12, 0.75)";
        ctxRef.beginPath();
        for (let i = 0; i < LAMA_GOTAS.length; i++) {
            const g = LAMA_GOTAS[i];
            ctxRef.moveTo(g[0] + g[2], g[1]);
            ctxRef.arc(g[0], g[1], g[2], 0, Math.PI * 2);
        }
        ctxRef.fill();
        ctxRef.restore();
    }

    ctxRef.strokeStyle = "#3a3a3a";
    ctxRef.lineWidth = 2.2;
    ctxRef.beginPath(); ctxRef.arc(0, 0, targetRadius, 0, Math.PI * 2);
    ctxRef.stroke();

    // --- 5. MÃOS SEGURANDO A FERRAMENTA (ou uma mão de cada vez no soco) ---
    if (temMaosTool) {
        desenharMao(ctxRef, mao1X, mao1Y);
        desenharMao(ctxRef, mao2X, mao2Y);
    } else if (!isTwoHanded) {
        const ladoSoco = target._handSide || 1;
        const offEsq = ladoSoco < 0 ? off : -off * 0.12;
        const offDir = ladoSoco > 0 ? off : -off * 0.12;
        desenharMao(ctxRef, targetRadius + offEsq, -14);
        desenharMao(ctxRef, targetRadius + offDir, 14);
    }

    ctxRef.restore();
}