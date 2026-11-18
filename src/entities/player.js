// 🧍 JOGADOR: dados, inventário, uso de itens, pesca, construções de base e desenho

import { SONS, tocarSom } from '../audio/sounds.js';
import { getCamX, getCamY } from '../core/camera.js';
import { HOTBAR_SIZE, MAP } from '../core/constants.js';
import { getLimiteItem } from '../data/recipes.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { drawItemPreview } from '../ui/drawings.js';
import { rivers } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { arrows, canvas, fishes, isMobile, state } from '../core/state.js';
import { createParticles } from './particles.js';
import { hintSystem } from '../ui/hud.js';
import { mouse } from '../ui/input.js';
import { criarSacolaDeItens } from '../ui/menus.js';
import { enviarDanoEstrutura, enviarEstrutura, enviarEstruturaDestruida, enviarTiroFlecha, gerarIdEstrutura, getMeuSocketId } from '../net/multiplayer.js';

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
  weapon: 0, // 0 é a "Mão" na sua lista de weapons
  accessory: null,
  hitTimer: 0,
  attackProgress: 0,
  stamina: 100, 
  maxStamina: 100, 
  exhausted: false,
  food: 100, 
  maxFood: 100,
  foodCooldown: 0,
  wood: 0, 
  feather: 0,
arrows: 0,
  stone: 0, 
  gold: 0, 
  sticks: 0,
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
    g.largura = 0.20 + Math.random() * 0.06;
    g.alvo = 0.5;
    g.tensao = 0.5;
    g.jerk = 90 + Math.random() * 60;
    g.gpPrev = true; // evita que o botão já pressionado conte como puxada
    player.atkTimer = Math.max(player.atkTimer, 700); // garante que a linha não suma durante o minigame
    createParticles(player.anzolDestX, player.anzolDestY, "#ffffff", 10, 1.4);
    tocarSom(SONS.agua_anzol);
    if (!g.avisou) {
        g.avisou = true;
        hintSystem.show(isMobile ? "O PEIXE MORDEU! Toque no ritmo para manter a barra na zona verde!"
                                 : "O PEIXE MORDEU! Clique no ritmo para manter a barra na zona verde!", "alert");
    }
}
// Cada clique/toque dá um puxão que sobe a tensão
export function pescaPuxar() {
    const g = pescaGame;
    if (!g.ativa) return;
    g.tensao = Math.min(1.1, g.tensao + 0.12);
    if (player.anzolDestX != null) createParticles(player.anzolDestX, player.anzolDestY, "rgba(255,255,255,0.8)", 2, 0.6);
}
function finalizarPesca(sucesso, mensagem) {
    pescaGame.ativa = false;
    if (sucesso) {
        let preso = false;
        fishes.forEach(f => {
            if (f.presoNoAnzol && f.alive) {
                f.alive = false;
                f.presoNoAnzol = false;
                preso = true;
            }
        });
        const guardou = adicionarAoInventario("fish", 1);
        if (guardou) {
            createParticles(player.x, player.y, "#ffffff", 14, 1.2, null, false, true);
            tocarSom(SONS.agua_anzol);
            hintSystem.show("FISGOU! +1 Peixe", "tip");
        } else {
            tocarSom(SONS.erro);
            hintSystem.show("INVENTÁRIO CHEIO! O peixe escapou.", "alert");
        }
        resetPesca(false);
    } else {
        resetPesca(true); // peixe assustado foge
        tocarSom(SONS.erro);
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
    if (dentro) g.prog += dt / 100;
    else g.prog = Math.max(0, g.prog - 0.6 * dt / 100);

    if (g.prog >= 1) { finalizarPesca(true); return; }

    // Falhas (com 40 frames de tolerância no começo)
    if (g.t > 40) {
        if (g.tensao >= 1) { finalizarPesca(false, "A linha arrebentou! O peixe fugiu."); return; }
        if (g.tensao <= 0.02) g.folga += dt; else g.folga = Math.max(0, g.folga - dt);
        if (g.folga > 45) { finalizarPesca(false, "A linha ficou frouxa! O peixe se soltou."); return; }
    }
    if (g.t > g.limite) { finalizarPesca(false, "Demorou demais! O peixe fugiu."); return; }
}
// 🏹 Flecha batendo em obstáculo sólido (pedra, ouro, árvore, palmeira, cerca)
export function flechaBateuEmObstaculo(a) {
    const passos = Math.max(1, Math.ceil(Math.hypot(a.vx, a.vy) / 8));
    const sx = a.x - a.vx, sy = a.y - a.vy;
    for (let p = 1; p <= passos; p++) {
        const px = sx + a.vx * p / passos;
        const py = sy + a.vy * p / passos;
        const perto = SpatialGrid.getNearby(px, py);
        for (let i = 0; i < perto.length; i++) {
            const res = perto[i];
            if (!res.alive) continue;
            const tipo = res.type;
            let raio;
            if (tipo === "tree" || tipo === "palm") raio = (res.r || 30) * 0.55;       // só o tronco
            else if (tipo === "stone" || tipo === "gold") raio = (res.r || 25) * 0.9;
            else if (tipo === "wall_wood" || tipo === "gate_wood") raio = (res.r || 24);
            else continue;
            if (Math.hypot(px - res.x, py - res.y) < raio) {
                a.active = false;
                a.x = px; a.y = py;
                if (tipo === "stone" || tipo === "gold") {
                    createParticles(px, py, "#cfd8dc", 6, 1.4);
                    createParticles(px, py, "#ffeb3b", 4, 1.8); // faíscas
                    tocarSom(SONS.ferramenta_fraca);
                } else if (tipo === "wall_wood" || tipo === "gate_wood") {
                    if (!a.isRemote) {
                        res.hp -= a.damage || 15;
                        if (res.hp <= 0) destruirEstrutura(res);
                        else if (res.id) enviarDanoEstrutura(res.id, res.hp);
                    }
                    createParticles(px, py, "#8d6e63", 6, 1.3);
                    createParticles(px, py, "#ffeb3b", 3, 1.6);
                    tocarSom(SONS.ferramenta_fraca);
                }
                 else {
                    createParticles(px, py, tipo === "palm" ? "#27ae60" : "#6d4c41", 6, 1.2);
                    createParticles(px, py, "#8d6e63", 3, 1.0);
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
export function adicionarAoInventario(itemId, quantidade = 1) {
    const maxStack = getLimiteItem(itemId);

    // 1. TENTA SOMAR SE O ITEM PUDER AGRUPAR (Ferramentas com limite 1 não entram aqui)
    if (maxStack > 1) {
        for (let i = 0; i < player.slots.length; i++) {
            let s = player.slots[i];
            if (s && s.id === itemId && s.count < maxStack) {
                let espaco = maxStack - s.count;
                let somar = Math.min(espaco, quantidade);
                s.count += somar;
                quantidade -= somar;
                if (quantidade <= 0) return true;
            }
        }
    }

    // 2. PROCURA SLOT VAZIO (Ignora slot 0 da Mão)
    while (quantidade > 0) {
        let slotVazio = player.slots.findIndex(s => s === null);
        if (slotVazio !== -1) {
            let colocar = Math.min(maxStack, quantidade);
            player.slots[slotVazio] = { id: itemId, count: colocar };
            quantidade -= colocar;
        } else {
            hintSystem.show("MOCHILA CHEIA!", "alert");
            return false;
        }
    }
    return true;
}
// ===================== 🏕️ TRIO DE BASE: LOCALIZADOR + CABANA + CAMA =====================
export const ESTRUTURAS_BASE = ["base_marker", "cabin", "bed", "chest"];
export const ESTRUTURAS_ATRAVESSAVEIS = ["base_marker", "cabin", "bed", "loot_bag"]; // o jogador e os bichos passam por cima (entrar na cabana!)
export const marcadoresBase = [];          // referências aos localizadores colocados (para o minimapa)
export const CORES_MARCADOR = [
    { nome: "Vermelho", cor: "#e74c3c" },
    { nome: "Azul",     cor: "#3498db" },
    { nome: "Amarelo",  cor: "#f1c40f" },
    { nome: "Verde",    cor: "#2ecc71" },
    { nome: "Roxo",     cor: "#9b59b6" }
];
export const corPicker = { ativo: false, marker: null };
// ---------- Criação das estruturas ----------
export function camaAtiva() {
    if (!player.respawnPoint) return null;
    return state.resources.find(r => r.alive && r.type === "bed" && r.id === player.respawnPoint.bedId) || null;
}
export function colocarEstruturaBase(tipo, x, y, fromNetwork = false, netObj = null) {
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
                createParticles(r.x, r.y, "#8d6e63", 8, 1.0);
            }
        });
        if (!fromNetwork) {
            player.respawnPoint = { x: obj.x, y: obj.y, bedId: obj.id };
            hintSystem.show("CAMA POSICIONADA! Se você morrer, poderá renascer aqui.", "tip");
        }
    } else if (!fromNetwork) {
        if (tipo === "cabin") {
            hintSystem.show("CABANA PRONTA! Dentro dela você se esconde dos zumbis e se aquece.", "tip");
        } else if (tipo === "chest") {
            hintSystem.show(isMobile ? "BAÚ PRONTO! Chegue perto e toque nele para abrir." : "BAÚ PRONTO! Chegue perto e clique nele para abrir.", "tip");
        }
    }

    if (!fromNetwork) {
        createParticles(x, y, "#8d6e63", 8, 1.0);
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
  if (res.type === "chest" && res.slots && res.slots.some(s => s)) criarSacolaDeItens(res.x, res.y, res.slots); // 🎒 itens caem no chão
  createParticles(res.x, res.y, res.type === "campfire" ? "#e67e22" : "#8d6e63", 14, 1.6);
  createParticles(res.x, res.y, "#5d4037", 10, 1.2);
  if (res.type === "campfire") createParticles(res.x, res.y, "#9e9e9e", 8, 0.8); // cinzas
  if (player && !player.dead) {
    const dp = Math.hypot(player.x - res.x, player.y - res.y);
    if (dp < 900) {
      state.screenShake = Math.max(state.screenShake, dp < 400 ? 7 : 3);
      tocarSom(SONS.quebra_estrutura);
    }
    if (dp < 500) {
      hintSystem.show(({ campfire: "Sua fogueira foi destruída!", gate_wood: "Um portão foi destruído!", cabin: "Sua cabana foi destruída!", bed: "Sua cama foi destruída!", chest: (res.slots && res.slots.some(s => s)) ? "Seu baú foi destruído! Os itens caíram no chão." : "Seu baú foi destruído!" })[res.type] || "Uma cerca foi destruída!", "alert");
    }
  }
}
export function feedbackFerramentaFraca(x, y, mensagem) {
  const agoraF = Date.now();
  if (agoraF - state.ultimoFeedbackFraca < 350) return;
  state.ultimoFeedbackFraca = agoraF;
  createParticles(x, y, "#cfd8dc", 6, 1.4);
  createParticles(x, y, "#ffeb3b", 4, 1.8);
  state.screenShake = Math.max(state.screenShake, 4);
  tocarSom(SONS.ferramenta_fraca);
  hintSystem.show(mensagem, "tip");
}
export function shootArrowCharged(charge) {
    if (contarFlechas() <= 0) return;

    const arrowSpeed = 6 + charge * 16;
    arrows.push({
        x: player.x,
        y: player.y,
        angle: player.angle,
        vx: Math.cos(player.angle) * arrowSpeed,
        vy: Math.sin(player.angle) * arrowSpeed,
        dist: 0,
        maxDist: 400 + charge * 400,
        active: true,
        damage: Math.round(15 + charge * 25)
    });
        enviarTiroFlecha({
        x: player.x, y: player.y, angle: player.angle,
        vx: Math.cos(player.angle) * arrowSpeed,
        vy: Math.sin(player.angle) * arrowSpeed,
        maxDist: 400 + charge * 400,
        damage: Math.round(15 + charge * 25)
    });
    gastarDoInventario("arrow", 1); // Gasta a flecha real da mochila!
    contarFlechas();
    tocarSom(SONS.selecionar); 
}
export function contarFlechas() {
    let total = 0;
    for (let s of player.slots) {
        if (s && s.id === "arrow") total += s.count;
    }
    player.arrows = total;
    return total;
}
// --- CÂMERA INTELIGENTE ---
export function camX() {
    return getCamX(player.x, canvas.width, state.isGameStarted, state.menuCamX);
}
export function camY() {
    return getCamY(player.y, canvas.height, state.isGameStarted, state.menuCamY);
}
function usarItem(index) {
    let item = player.slots[index];
    if (!item) return;

    // TABELA OFICIAL ZUMI.IO
    const comidas = { 
        "apple":   { f: 6,  h: 2.5,           cd: 120 }, 
        "grape":   { f: 8,  h: 3,           cd: 120 }, 
        "pepper":  { f: 4,  h: 2, s: 300,   cd: 120 }, // +25% velocidade por 5s
        "coconut": { f: 20, h: 5,           cd: 180 }, // 3 segundos de pausa
        "fish":    { f: 40, h: 10,          cd: 240 }, // 4 segundos de pausa
        "meat":    { f: 50, h: 10,          cd: 270 }  // 50 de comida (1/2 da barra) e 4.5s de pausa
    };

    if (comidas[item.id]) {
        const c = comidas[item.id];
        
        // Recupera comida e vida respeitando o limite máximo
        player.food = Math.min(player.maxFood, player.food + c.f);
        player.hp = Math.min(player.maxHp, player.hp + c.h);

        // O cooldown não acumula: apenas reseta para o valor da última comida
        player.foodCooldown = c.cd; 

        // Buff de velocidade da pimenta
        if (c.s) player.speedBuffTimer = c.s;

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
    const consumiveis = ["apple", "grape", "pepper", "meat", "fish", "coconut"];
    if (item && consumiveis.includes(item.id)) {
        player.eatingItem = item.id;
        player.isLastFruit = (item.count <= 1);
        player.eatAnim = 40;
        usarItem(state.activeSlot);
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
}
function equiparItemPorIndice(index) {
    fecharAtaques();

    // Mapa: posição na grade do inventário -> ID do item
    const indexToId = {
        4: "campfire", 5: "spear", 6: "axe_wood", 7: "pickaxe_wood",
        8: "axe_stone", 9: "pickaxe_stone", 11: "torch", 12: "fishing_rod",
        15: "bow", 16: "spear_stone", 17: "axe_gold", 18: "pickaxe_gold",
        19: "spear_gold", 20: "knife_gold"
    };

    const itemId = indexToId[index];
    if (!itemId) return;

    // Procura o item primeiro na hotbar (slots 0..6) e depois na mochila, sempre em player.slots
    let achado = -1;
    for (let i = 0; i < HOTBAR_SIZE; i++) {
        if (player.slots[i] && player.slots[i].id === itemId) { achado = i; break; }
    }
    if (achado === -1) {
        for (let i = HOTBAR_SIZE; i < player.slots.length; i++) {
            if (player.slots[i] && player.slots[i].id === itemId) { achado = i; break; }
        }
    }

    if (achado === -1) {
        tocarSom(SONS.erro); // O jogador realmente não tem o item
        return;
    }

    // Se estiver na mochila, traz para a hotbar (slot vazio, ou troca com o slot ativo)
    if (achado >= HOTBAR_SIZE) {
        let destino = -1;
        for (let i = 0; i < HOTBAR_SIZE; i++) {
            if (!player.slots[i]) { destino = i; break; }
        }
        if (destino === -1) destino = state.activeSlot;
        const temp = player.slots[destino];
        player.slots[destino] = player.slots[achado];
        player.slots[achado] = temp;
        achado = destino;
    }

    state.activeSlot = achado;
    player.weapon = getWeaponIndexFromKey(itemId);
    tocarSom(SONS.selecionar);
}
export function cancelarPescaria() {
    pescaGame.ativa = false;
    state.isFishing = false;
    state.fishBite = false;
    player.attacking = false;
    player.attackProgress = 0;
    // Solta todos os peixes que estavam presos
    fishes.forEach(f => {
        if (f.presoNoAnzol) {
            f.presoNoAnzol = false;
            f.assustado = true; // Eles fogem ao cancelar
        }
    });
}
// --- FUNÇÃO AUXILIAR DE PESCA CORRIGIDA (DESTRAVA O ATAQUE IMEDIATAMENTE) ---
export function resetPesca(assustarPeixes) {
    pescaGame.ativa = false;
    fishes.forEach(f => {
        if (f.presoNoAnzol) {
            f.presoNoAnzol = false;
            f.assustado = true;
            if (isNaN(f.x) || f.x === null) f.x = player.x;
            if (isNaN(f.y) || f.y === null) f.y = (rivers[0] ? rivers[0].y + 100 : player.y);
        }
    });

    state.isFishing = false;
    state.fishBite = false;
    player.attacking = false;
    player.attackProgress = 0;
    player.atkTimer = 0; // 🔥 ZERA NA MESMA HORA: Destrava qualquer arma na sua mão!
    player.anzolDestX = null;
    player.anzolDestY = null;
}
export function drawPlayer(ctxRef, x, y, angle, hidden, target = player){
  if (!state.isGameStarted) return;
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
  const targetAccessory = target.accessory;
  if (targetAccessory === "torch" && targetWeapon !== 6) {
     ctxRef.save();
     const torchX = targetRadius - 15;
     const torchY = 0; 

     ctxRef.fillStyle = "#5d4037";
     ctxRef.fillRect(torchX, torchY - 3, 15, 6);
      
     const flicker = Math.sin(Date.now() * 0.02) * 4;
     ctxRef.fillStyle = "#ff7043";
     ctxRef.beginPath();
     ctxRef.arc(torchX + 15, torchY, 8 + flicker/2, 0, Math.PI * 2);
     ctxRef.fill();
      
     ctxRef.fillStyle = "#fff176";
     ctxRef.beginPath();
     ctxRef.arc(torchX + 15, torchY, 4, 0, Math.PI * 2);
     ctxRef.fill();
     ctxRef.restore();
  }

  // --- 2. ANIMAÇÃO DE COMER / ITENS VISÍVEIS NA MÃO (Apenas quando for o seu player local) ---
  if (target === player) {
      if (player.eatAnim > 0) {
          player.eatAnim -= 1 * state.dt;
          if (player.eatAnim <= 0) {
              player.eatingItem = null;
              player.isLastFruit = false;
          }
      }

      const itemNoSlot = player.slots[state.activeSlot];
      const key = (player.eatAnim > 0 && player.eatingItem) ? player.eatingItem : (itemNoSlot ? itemNoSlot.id : null);

      if (key) {
          const offSoco = player.attackProgress * 15;
          const visiveis = ["apple", "grape", "pepper", "sticks", "stone", "gold", "wood", "meat", "fish", "coconut", "arrow"];

          if (visiveis.includes(key)) {
              ctxRef.save();

              let progresso = player.eatAnim > 0 ? (player.eatAnim / 40) : 0;
              let distComer = 0;

              if (player.isLastFruit) {
                  let avancoBoca = 1 - progresso; 
                  distComer = avancoBoca * 22;
                  if (progresso < 0.15) ctxRef.globalAlpha = 0; 
              } else {
                  distComer = Math.sin(progresso * Math.PI) * 18;
              }

              ctxRef.translate(targetRadius + 15 + offSoco - distComer, 0);

              if (key === "wood") {
                  drawItemPreview(ctxRef, 0, 0, key, 0.6);
              } else if (key === "sticks" || key === "pepper" || key === "grape") {
                  ctxRef.rotate(Math.PI / 4);
                  drawItemPreview(ctxRef, 0, 0, key, 0.8);
              } else if (key === "arrow") {
                  ctxRef.rotate(Math.PI / 4);
                  drawItemPreview(ctxRef, 0, 0, key, 0.9);
              } else {
                  drawItemPreview(ctxRef, 0, 0, key, 0.8);
              }

              ctxRef.restore();
          }
      }
  }

  // --- 3. DEFINIÇÃO DE CORES DAS FERRAMENTAS ---
  const isStone = (targetWeapon === 3 || targetWeapon === 4 || targetWeapon === 9);
  const isGold = (targetWeapon === 10 || targetWeapon === 11 || targetWeapon === 12 || targetWeapon === 13);
  const headColor = isGold ? "#f1c40f" : (isStone ? "#7f8c8d" : "#8d6e63"); 
  const woodColor = "#5d4037";

  const isTwoHanded = (w.style === "axe" || w.style === "pickaxe");

  // =========================================================================
  // 🪓 MACHADO E ⛏️ PICARETA (MÃOS AFASTADAS + RESPIRO + GOLPE 90°)
  // =========================================================================
  if (isTwoHanded) {
      ctxRef.save();

      let swingAngle = 0.06;
      let forwardImpulse = 0;

      if (targetProgress > 0) {
          let p = 1 - targetProgress; 
          let swingCurve = Math.sin(p * Math.PI); 
          swingAngle = 0.06 - 0.35 + (swingCurve * (Math.PI / 2 + 0.35)); 
          forwardImpulse = swingCurve * 10; 
      }

      ctxRef.translate(targetRadius + 2.5 + forwardImpulse, 0);
      ctxRef.rotate(swingAngle);

      const posX = 0;

      // A) AS DUAS MÃOS (Com borda cinza escura suave estilo Zombs.io)
      ctxRef.fillStyle = "#d2b48c";
      ctxRef.strokeStyle = "#3a3a3a"; // Borda cinza suave estilo Zombs
      ctxRef.lineWidth = 2;

      // Mão Direita
      ctxRef.beginPath();
      ctxRef.arc(posX + 3, 14, 6.5, 0, Math.PI * 2);
      ctxRef.fill();
      ctxRef.stroke();

      // Mão Esquerda
      ctxRef.beginPath();
      ctxRef.arc(posX + 3, -14, 6.5, 0, Math.PI * 2);
      ctxRef.fill();
      ctxRef.stroke();

      // B) O GRAVETO/CABO DEITADO PARA A ESQUERDA
      ctxRef.fillStyle = woodColor;
      ctxRef.fillRect(posX, -40, 6, 58);

      // C) LÂMINA DO MACHADO OU CABEÇA DA PICARETA
      if (w.style === "axe") {
          // --- MACHADO 100% INTACTO ---
          ctxRef.fillStyle = headColor;
          ctxRef.beginPath();
          ctxRef.moveTo(posX, -40);
          ctxRef.lineTo(posX + 6, -40);
          ctxRef.lineTo(posX + 21, -43); 
          ctxRef.lineTo(posX + 21, -24); 
          ctxRef.lineTo(posX + 6, -27);  
          ctxRef.closePath();
          ctxRef.fill();

          ctxRef.strokeStyle = "rgba(255, 255, 255, 0.85)";
          ctxRef.lineWidth = 2.2;
          ctxRef.beginPath();
          ctxRef.moveTo(posX + 21, -43);
          ctxRef.lineTo(posX + 21, -24);
          ctxRef.stroke();
      } 
      else if (w.style === "pickaxe") {
          // --- CABEÇA DA PICARETA ---
          ctxRef.fillStyle = headColor;
          ctxRef.beginPath();
          ctxRef.moveTo(posX - 24, -24);
          ctxRef.quadraticCurveTo(posX + 3, -58, posX + 30, -24);
          ctxRef.lineTo(posX + 26, -28);
          ctxRef.quadraticCurveTo(posX + 3, -42, posX - 20, -28);
          ctxRef.closePath();
          ctxRef.fill();
      }

      ctxRef.restore();
  }
  else if (w.style !== "hand") {
      // (Outras ferramentas de 1 mão: faca, enxada, lança, tocha, vara, arco)
      if(w.style === "knife") {
          ctxRef.fillStyle = woodColor;
          ctxRef.fillRect(targetRadius + off, -1.5, 15, 3); 
          ctxRef.fillStyle = "#2d2d2d";
          ctxRef.fillRect(targetRadius + off + 14, -5, 2.5, 10); 
          ctxRef.fillStyle = headColor;
          ctxRef.beginPath();
          ctxRef.moveTo(targetRadius + off + 16, -2);
          ctxRef.lineTo(targetRadius + off + 31, -2); 
          ctxRef.quadraticCurveTo(targetRadius + off + 37, 0, targetRadius + off + 31, 2);
          ctxRef.lineTo(targetRadius + off + 16, 2);
          ctxRef.closePath();
          ctxRef.fill();
      }
      else if(w.style === "hoe") {
          ctxRef.fillStyle = woodColor;
          ctxRef.fillRect(targetRadius + off, -2, 38, 4);
          ctxRef.fillStyle = headColor;
          ctxRef.fillRect(targetRadius + off + 34, -10, 8, 20);
      }
      else if(w.style === "spear") {
          ctxRef.fillStyle = woodColor;
          ctxRef.fillRect(targetRadius + off, -2, 60, 4); 
          ctxRef.fillStyle = headColor;
          ctxRef.beginPath();
          ctxRef.moveTo(targetRadius + 60 + off, -6);
          ctxRef.lineTo(targetRadius + 75 + off, 0);
          ctxRef.lineTo(targetRadius + 60 + off, 6);
          ctxRef.fill();
      }
      else if(w.style === "torch") {
          const offT = targetProgress * 15;
          ctxRef.fillStyle = "#5d4037";
          ctxRef.fillRect(targetRadius + offT, -3, 25, 6);
          const flicker = Math.sin(Date.now() * 0.02) * 4;
          ctxRef.fillStyle = "#ff7043";
          ctxRef.beginPath();
          ctxRef.arc(targetRadius + 25 + offT, 0, 8 + flicker/2, 0, Math.PI * 2);
          ctxRef.fill();
          ctxRef.fillStyle = "#fff176";
          ctxRef.beginPath();
          ctxRef.arc(targetRadius + 25 + offT, 0, 4, 0, Math.PI * 2);
          ctxRef.fill();
      }
      else if(w.style === "fishing_rod") {
          const offF = targetProgress * 20;
          ctxRef.fillStyle = "#8b4513";
          ctxRef.fillRect(targetRadius + offF, -2, 70, 4); 
          ctxRef.fillStyle = "#5d4037";
          ctxRef.fillRect(targetRadius + 70 + offF, -1, 15, 2);

          const isLocalPesca = (target === player && state.isFishing);
          if (isLocalPesca) {
              const pontaX = targetRadius + 85 + offF;
              const pontaY = 0;
              const dx = player.anzolDestX - player.x;
              const dy = player.anzolDestY - player.y;
              const localAnzolX = dx * Math.cos(-player.angle) - dy * Math.sin(-player.angle);
              const localAnzolY = dx * Math.sin(-player.angle) + dy * Math.cos(-player.angle);

              ctxRef.save();
              ctxRef.strokeStyle = "rgba(255, 255, 255, 0.5)";
              ctxRef.lineWidth = 1;
              ctxRef.beginPath();
              ctxRef.moveTo(pontaX, pontaY); 
              ctxRef.lineTo(localAnzolX, localAnzolY);
              ctxRef.stroke();

              ctxRef.fillStyle = (state.fishBite && Math.floor(Date.now()/200)%2) ? "#fff" : "#ff4d4d";
              ctxRef.beginPath();
              ctxRef.arc(localAnzolX, localAnzolY, 4, 0, Math.PI * 2);
              ctxRef.fill();
              ctxRef.restore();
          }
      }
      else if(w.style === "bow") {
          ctxRef.strokeStyle = "#8b4513";
          ctxRef.lineWidth = 4;
          ctxRef.beginPath();
          ctxRef.arc(targetRadius + 5, 0, 25, -Math.PI/2, Math.PI/2);
          ctxRef.stroke();
          const tension = (target === player ? (player.bowCharge || 0) : 0) * 18;
          ctxRef.strokeStyle = "#eee";
          ctxRef.lineWidth = 1;
          ctxRef.beginPath();
          ctxRef.moveTo(targetRadius + 5, -25);
          ctxRef.lineTo(targetRadius + 5 - tension, 0);
          ctxRef.lineTo(targetRadius + 5, 25);
          ctxRef.stroke();
      }
  }

  // --- 4. CORPO DO PLAYER COM BORDA ESTILO ZOMBS.IO ---
  ctxRef.fillStyle = "#d2b48c"; 
  ctxRef.beginPath(); 
  ctxRef.arc(0, 0, targetRadius, 0, Math.PI*2); 
  ctxRef.fill();
  // Borda cinza escura suave (2px)
  ctxRef.strokeStyle = "#3a3a3a";
  ctxRef.lineWidth = 2.2;
  ctxRef.stroke();
  
  // --- 5. MÃOS PADRÃO (SÓ SÃO DESENHADAS SE NÃO ESTIVER USANDO MACHADO/PICARETA) ---
  if (!isTwoHanded) {
      const hands = [{x: targetRadius, y: -14}, {x: targetRadius, y: 14}];
      hands.forEach(h => {
          ctxRef.save(); 
          ctxRef.translate(h.x + off, h.y);
          ctxRef.fillStyle = "#d2b48c"; 
          ctxRef.beginPath(); 
          ctxRef.arc(0, 0, 7, 0, Math.PI*2); 
          ctxRef.fill();
          // Borda nas mãos também
          ctxRef.strokeStyle = "#3a3a3a";
          ctxRef.lineWidth = 1.8;
          ctxRef.stroke();
          ctxRef.restore();
      });
  }
  
  ctxRef.restore();
}