// 📋 MENUS: manual, configurações, crafting, inventário, baú, sacola, seletor de cor e tela de morte

import { SONS, atualizarVolumesAudio, getAudioContext, tocarInventarioCheio, tocarSom } from '../audio/sounds.js';
import { MAP } from '../core/constants.js';
import { LIMITES, getLimiteItem, recipes } from '../data/recipes.js';
import { getWeaponIndexFromKey } from '../data/weapons.js';
import { desenharBau, desenharLapide, desenharSacola, drawItemPreview } from './drawings.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { iniciarMusicaProcedural, pararMusicaProcedural } from '../audio/music.js';
import { createParticles } from '../entities/particles.js';
import { CORES_MARCADOR, adicionarAoInventario, camaAtiva, corPicker, espacoDisponivelPara, fecharAtaques, gastarDoInventario, 
player, resetPesca, sincronizarRecursosDaMochila } from '../entities/player.js';
import { getHotbarLayout, hintSystem } from './hud.js';
import { enviarBauAtualizado, enviarCorEstrutura, enviarEstrutura, enviarEstruturaDestruida, enviarEvento, enviarFecharBau, estaOfflineMultiplayer, gerarIdEstrutura, pedirAbrirBau } from '../net/multiplayer.js';
import { canvas, ctx, isLowPerf, isMobile, jaguars, setLowPerf, state } from '../core/state.js';
import { getCachedCanvasRect, gpCursorPos, gpFocus, mouse } from './input.js';
import { t, getLanguage, getRandomHint, triggerFirstTimeTip } from '../lang/i18n.js';
import { portalGameplayStart } from '../net/portals.js';

const manualBtn = document.getElementById("manualBtn");
const manualPanel = document.getElementById("manualPanel");
const closeManualBtn = document.getElementById("closeManualBtn");

function mostrarManual() {
    const guia = document.getElementById("guiaConteudo");
    const k = (texto) => `<kbd class="zm-k">${texto}</kbd>`;
    const linha = (teclas, txt) => `<div class="zm-row"><span class="zm-keys">${teclas}</span><span>${txt}</span></div>`;

    if (isMobile) {
        const mobCtrl = t("ui.manual.mobileControls");
        const mobCtrlHtml = Array.isArray(mobCtrl) ? mobCtrl.map(p => `<p>• ${p}</p>`).join("") : "";
        const mobSurv = t("ui.manual.mobileSurvival");
        const mobSurvHtml = Array.isArray(mobSurv) ? mobSurv.map(p => `<p>• ${p}</p>`).join("") : "";
        guia.innerHTML = `
            <div class="zm-grid">
                <div class="zm-card" style="--c:#3498db;">
                    <h3>${t("ui.manual.mobileControlsTitle")}</h3>
                    ${mobCtrlHtml}
                </div>
                <div class="zm-card" style="--c:#e67e22;">
                    <h3>${t("ui.manual.mobileSurvivalTitle")}</h3>
                    ${mobSurvHtml}
                </div>
            </div>`;
    } else {
        const tips = t("ui.manual.tips");
        const tipsHtml = Array.isArray(tips) ? tips.map(p => `<p>• ${p}</p>`).join("") : "";
        const tools = t("ui.manual.tools");
        const toolsHtml = Array.isArray(tools) ? tools.map(p => `<p>${p}</p>`).join("") : "";
        const dangers = t("ui.manual.dangers");
        const dangersHtml = Array.isArray(dangers) ? dangers.map(p => `<p>• ${p}</p>`).join("") : "";
        guia.innerHTML = `
            <div class="zm-grid">
                <div class="zm-card" style="--c:#3498db;">
                    <h3>${t("ui.manual.keyboardTitle")}</h3>
                    ${linha(k("WASD") + k(t("ui.manual.keys.arrows")), t("ui.manual.keys.move"))}
                    ${linha(k("Shift"), t("ui.manual.keys.run"))}
                    ${linha(k("C") + k("E"), t("ui.manual.keys.craftInv"))}
                    ${linha(k("1") + "–" + k("7"), t("ui.manual.keys.hotbar"))}
                    ${linha(k(t("ui.manual.keys.rightClick")), t("ui.manual.keys.use"))}
                    ${linha(k("G") + k("Shift+G"), t("ui.manual.keys.drop"))}
                    ${linha(k("F") + k("V"), t("ui.manual.keys.equip"))}
                    ${linha(k("R"), t("ui.manual.keys.rotate"))}
                    ${linha(k("K") + k("Enter"), t("ui.manual.keys.clanChat"))}
                </div>
                <div class="zm-card" style="--c:#e67e22;">
                    <h3>${t("ui.manual.tipsTitle")}</h3>
                    ${tipsHtml}
                </div>
                <div class="zm-card" style="--c:#2ecc71;">
                    <h3>${t("ui.manual.toolsTitle")}</h3>
                    ${toolsHtml}
                </div>
                <div class="zm-card" style="--c:#9b59b6;">
                    <h3>${t("ui.manual.dangersTitle")}</h3>
                    ${dangersHtml}
                </div>
            </div>`;
    }
    document.getElementById("manualPanel").style.display = "flex";
}
// Substitua o listener do manualBtn por este:
if (manualBtn) manualBtn.addEventListener("click", mostrarManual);
// Quando clicar em "Entendi!", esconde o painel
if (closeManualBtn) {
    closeManualBtn.addEventListener("click", () => {
        manualPanel.style.display = "none";
    });
}
// --- INICIALIZAÇÃO DOS AJUSTES DO JOGO ---
state.configPanel = document.getElementById("configPanel");
state.closeConfigBtn = document.getElementById("closeConfigBtn");
state.layoutSelect = document.getElementById("layoutSelect");

const languageSelectEl = document.getElementById("languageSelect");
const musicToggleEl = document.getElementById("musicToggle");
const musicVolumeEl = document.getElementById("musicVolume");
const sfxToggleEl = document.getElementById("sfxToggle");
const sfxVolumeEl = document.getElementById("sfxVolume");
const lowPerfToggleEl = document.getElementById("lowPerfToggle");

export function abrirPainelConfig() {
    state.craftingOpen = false;
    fecharInventario();
    if (languageSelectEl) languageSelectEl.value = getLanguage();
    if (state.layoutSelect) state.layoutSelect.value = state.keyboardLayout;
    if (musicToggleEl) musicToggleEl.checked = state.musicEnabled;
    if (musicVolumeEl) musicVolumeEl.value = Math.round((state.musicVolume ?? 0.8) * 100);
    if (sfxToggleEl) sfxToggleEl.checked = state.sfxEnabled;
    if (sfxVolumeEl) sfxVolumeEl.value = Math.round((state.sfxVolume ?? 0.85) * 100);
    if (lowPerfToggleEl) lowPerfToggleEl.checked = isLowPerf;
    if (state.configPanel) state.configPanel.style.display = "flex";
}

if (state.layoutSelect) {
    state.layoutSelect.addEventListener("change", () => {
        state.keyboardLayout = state.layoutSelect.value;
        try { localStorage.setItem("zumi_keyboard_layout", state.keyboardLayout); } catch (e) {}
        tocarSom(SONS.selecionar);
    });
}

if (lowPerfToggleEl) {
    lowPerfToggleEl.addEventListener("change", () => {
        setLowPerf(lowPerfToggleEl.checked);
        window.dispatchEvent(new Event("resize"));
        tocarSom(SONS.selecionar);
    });
}


function aplicarAudioDaUI() {
    if (musicToggleEl) state.musicEnabled = musicToggleEl.checked;
    if (musicVolumeEl) state.musicVolume = Number(musicVolumeEl.value) / 100;
    if (sfxToggleEl) state.sfxEnabled = sfxToggleEl.checked;
    if (sfxVolumeEl) state.sfxVolume = Number(sfxVolumeEl.value) / 100;

    try {
        localStorage.setItem("zumi_music_enabled", state.musicEnabled);
        localStorage.setItem("zumi_music_volume", state.musicVolume);
        localStorage.setItem("zumi_sfx_enabled", state.sfxEnabled);
        localStorage.setItem("zumi_sfx_volume", state.sfxVolume);
    } catch (e) {}

    atualizarVolumesAudio();
    if (!state.musicEnabled) {
        pararMusicaProcedural();
    } else if (state.isGameStarted && !player.dead && !state.melodiaInterval) {
        iniciarMusicaProcedural();
    }
}

[musicToggleEl, musicVolumeEl, sfxToggleEl, sfxVolumeEl].forEach(el => {
    if (el) el.addEventListener("input", aplicarAudioDaUI);
});
const menuConfigBtn = document.getElementById("menuConfigBtn");
if (menuConfigBtn) {
    menuConfigBtn.addEventListener("click", () => {
        tocarSom(SONS.selecionar);
        abrirPainelConfig();
    });
}
function fecharPainelConfig() {
    if (state.layoutSelect) {
        state.keyboardLayout = state.layoutSelect.value;
        try { localStorage.setItem("zumi_keyboard_layout", state.keyboardLayout); } catch (e) {}
    }
    aplicarAudioDaUI();
    if (state.configPanel) state.configPanel.style.display = "none";
}
if (state.closeConfigBtn) {
    state.closeConfigBtn.addEventListener("click", fecharPainelConfig);
}
if (state.configPanel) {
    state.configPanel.addEventListener("click", (e) => {
        if (e.target === state.configPanel) fecharPainelConfig();
    });
}
const UI_CRAFT = {
    cols: 4,
    cardW: 220,
    cardH: isMobile ? 122 : 110,
    gap: isMobile ? 13 : 15,
    colorNeon: "#2ecc71",
    colorBg: "rgba(10, 20, 15, 0.98)",
    startX: 0,
    startY: 120
};

const CRAFT_PAGE_RECIPES = Object.freeze([
    Object.freeze([
        "axe_wood", "pickaxe_wood", "spear", "campfire",
        "torch", "wood_convert", "wall_wood", "fishing_rod",
        "bow", "arrow", "axe_stone", "pickaxe_stone"
    ]),
    Object.freeze([
        "spear_stone", "axe_iron", "pickaxe_iron", "spear_iron",
        "axe_gold", "pickaxe_gold", "spear_gold", "knife_gold",
        "hoe_wood", "base_marker", "cabin", "bed"
    ]),
    Object.freeze([
        "chest", "gate_wood", "campfire_coal", "repair_hammer_wood",
        "repair_hammer", "repair_hammer_iron", "repair_hammer_gold", "axe_diamond",
        "pickaxe_diamond", "spear_diamond", "knife_diamond", "repair_hammer_diamond"
    ]),
    Object.freeze(["winter_coat"])
]);

export function getCraftTotalPages() {
    return CRAFT_PAGE_RECIPES.length;
}
export function getDisplayRecipes() {
    return CRAFT_PAGE_RECIPES[state.craftPage] || CRAFT_PAGE_RECIPES[0];
}

const _craftItemIconCache = new Map();
const _CRAFT_ANIM_ITEMS = new Set(["campfire", "campfire_coal", "torch"]);
function drawCraftItemCached(id, cx, cy, scale) {
    if (_CRAFT_ANIM_ITEMS.has(id)) {
        drawItemPreview(ctx, cx, cy, id, 1.1 * scale);
        return;
    }
    const esc = isLowPerf ? 1 : 2;
    const key = id + "|" + esc;
    let cv = _craftItemIconCache.get(key);
    if (!cv) {
        cv = document.createElement("canvas");
        cv.width = 84 * esc;
        cv.height = 84 * esc;
        const g = cv.getContext("2d");
        g.scale(esc, esc);
        drawItemPreview(g, 42, 42, id, 1.1);
        if (_craftItemIconCache.size >= 64) _craftItemIconCache.delete(_craftItemIconCache.keys().next().value);
        _craftItemIconCache.set(key, cv);
    }
    const box = 84 * scale;
    ctx.drawImage(cv, cx - box * 0.5, cy - box * 0.5, box, box);
}

const _resIconCache = new Map();
function getResIconCanvas(id) {
    const esc = isLowPerf ? 1 : 2;
    const key = id + "|" + esc;
    let cv = _resIconCache.get(key);
    if (!cv) {
        cv = document.createElement("canvas");
        cv.width = 44 * esc;
        cv.height = 44 * esc;
        const g = cv.getContext("2d");
        g.scale(esc, esc);
        drawItemPreview(g, 22, 22, id, 1.05);
        _resIconCache.set(key, cv);
    }
    return cv;
}
function drawResIconCached(id, x, y, size) {
    ctx.drawImage(getResIconCanvas(id), x, y, size, size);
}
export const MENU_TOGGLE_COOLDOWN = 50; // Cooldown de 0.5 segundos para re-clicar nas telas
// ===================== 🎨 VISUAL COMPARTILHADO (Crafting + Inventário) =====================
const DESCRICOES = {
    wood: "Madeira bruta coletada de árvores. Usada em construções e ferramentas.",
    stone: "Pedra mineral. Usada para ferramentas reforçadas e forjas.",
    gold: "Ouro raro das montanhas. Usado para fabricar equipamentos de elite.",
    sticks: "Gravetos recolhidos do chão. Base essencial de todas as receitas.",
    campfire: "Fogueira de Madeira. Aquece perto dela e afasta a escuridão da noite.",
    campfire_coal: "Fogueira de Carvão. Aquece muito mais longe e protege até no Bioma da Neve!",
    wall_wood: "Cerca de Madeira (400 HP). Bloqueia a passagem de monstros e predadores. [R para girar]",
    gate_wood: "Portão de Madeira (450 HP). Abre automaticamente para você e seu clã, mas bloqueia zumbis e inimigos. [R para girar]",
    base_marker: "Localizador de Terreno. Marca sua base no minimapa com a cor que você escolher.",
    cabin: "Cabana de Abrigo (600 HP). Dentro dela você se esconde dos zumbis e da onça e se aquece do frio e da chuva.",
    bed: "Cama de Madeira. Se você morrer, poderá renascer nela com 50% de vida e fome.",
    chest: "Baú de Madeira (400 HP). Guarda até 10 slots de itens. Chegue perto e clique/toque nele para abrir.",
    torch: "Tocha de fogo. Ilumina e aquece. Aperte 'F' para equipar no corpo e liberar as mãos.",
    spear: "Lança pontiaguda. Alcance longo excelente para manter distância dos zumbis.",
    spear_stone: "Lança de Pedra reforçada. Mais dano e resistência contra feras.",
    spear_gold: "Lança de Ouro. Ataques muito mais rápidos e ótima precisão.",
    axe_wood: "Machado de Madeira. Ideal para cortar árvores e coletar madeira.",
    axe_stone: "Machado de Pedra. Derruba árvores grandes muito mais rápido.",
    axe_gold: "Machado de Ouro. O mais veloz para cortar madeira.",
    pickaxe_wood: "Picareta de Madeira. Minera pedras normais.",
    pickaxe_stone: "Picareta de Pedra. Capaz de quebrar pedras e extrair ferro e ouro.",
    pickaxe_gold: "Picareta de Ouro. Golpes rápidos para extrair minérios com agilidade.",
    knife_gold: "Faca de Caça Dourada. Garante o dobro de penas e carnes ao abater presas.",
    hoe_wood: "Enxada. Use uma fruta (semente) no inventário pra plantar; volte depois pra colher 3x.",
    repair_hammer_wood: "Martelo de Madeira. Repara estruturas danificadas (+25 HP por golpe).",
    repair_hammer: "Martelo de Pedra. Repara estruturas danificadas mais rápido (+45 HP por golpe).",
    repair_hammer_iron: "Martelo de Ferro. O martelo mais potente para reconstruir sua base (+115 HP por golpe).",
    repair_hammer_gold: "Martelo de Ouro. Marteladas muito mais rápidas que os outros (+75 HP por golpe).",
    coal: "Carvão mineral extraído das montanhas. Essencial para Tochas e Fogueiras de Carvão.",
    diamond: "Diamante raro encontrado principalmente nas montanhas nevadas. Forja os equipamentos supremos!",
    axe_diamond: "Machado de Diamante. O mais poderoso contra árvores e inimigos, quase tão rápido quanto o de Ouro!",
    pickaxe_diamond: "Picareta de Diamante. Minera qualquer minério (inclusive Diamante) com força e velocidade incríveis!",
    spear_diamond: "Lança de Diamante. Alcance e dano supremos para enfrentar qualquer fera ou chefe!",
    knife_diamond: "Faca de Diamante. Bônus dobrado de carne e penas com golpe mortal!",
    repair_hammer_diamond: "Martelo de Diamante. Reconstrói sua base num instante (+160 HP por golpe).",
    bow: "Arco de Caça. Segure para tensionar a corda e atirar flechas à distância.",
    arrow: "Flecha pontiaguda. Munição para o arco (máx 30 por slot).",
    feather: "Penas de pássaro. Material leve usado na fabricação de flechas.",
    apple: "Maçã suculenta (+8 Comida / +7 Vida). Fruta de árvore que recupera bastante energia!",
    blueberry: "Mirtilo doce (+2.5 Comida / +0.9 Vida). Cresce em arbustos e rende 3 frutinhas por colheita!",
    grape: "Cacho de Uva (+8 Comida / +3 Vida). Fruta doce e nutritiva.",
    pepper: "Pimenta ardente (+4 Comida / +8 Aquecimento). Concede +25% de velocidade por 5s!",
    coconut: "Coco da praia (+20 Comida / +5 Vida). Excelente refeição tropical.",
    meat: "Carne de Caça (+50 Comida / +10 Vida). Sustenta metade da sua fome.",
    small_meat: "Carne Pequena (+20 Comida / +5 Vida). Obtida de pássaros e filhotes.",
    fish_small: "Peixe Pequeno (+22 Comida / +5 Vida). Peixe leve e fácil de capturar.",
    fish: "Peixe do Rio (+40 Comida / +10 Vida). Pescado fresco e nutritivo.",
    fish_big: "Peixe Nobre (+65 Comida / +18 Vida). Peixe grande ou predador difícil de capturar!",
    iron: "Ferro mineral das montanhas. Usado em ferramentas resistentes e no Relógio.",
    axe_iron: "Machado de Ferro. O mais forte da floresta para derrubar árvores e combater.",
    pickaxe_iron: "Picareta de Ferro. A picareta mais poderosa contra minérios.",
    spear_iron: "Lança de Ferro. A arma corpo a corpo com maior alcance e dano.",
    fishing_rod: "Vara de Pesca. Use perto de rios e acerte o ritmo para fisgar peixes.",
    wood_convert: "Refina materiais em Madeira, usada em ferramentas e construções.",
    jaguar_pelt: "Pele resistente de Onça. Combine com Penas para fazer o Casaco de Onça.",
    winter_coat: "Casaco de Onça forrado com penas. Reduz em 78% a perda de calor no frio! [Aperte V ou Botão Dir.]"
};

const RES_INFO = [
    { k: "wood",        nome: "Madeira",      cor: "#8d6e63" },
    { k: "stone",       nome: "Pedra",        cor: "#9e9e9e" },
    { k: "coal",        nome: "Carvão",       cor: "#343a40" },
    { k: "sticks",      nome: "Gravetos",     cor: "#d2b48c" },
    { k: "feather",     nome: "Penas",        cor: "#eceff1" },
    { k: "jaguar_pelt", nome: "Pele de Onça", cor: "#d3a625" },
    { k: "iron",        nome: "Ferro",        cor: "#b0bec5" },
    { k: "gold",        nome: "Ouro",         cor: "#f1c40f" },
    { k: "diamond",     nome: "Diamante",     cor: "#00e5ff" }
];

const CATEGORIAS = {
    ferramenta: { nome: "FERRAMENTA", cor: "#3498db" },
    arma:       { nome: "ARMA",       cor: "#e74c3c" },
    construcao: { nome: "CONSTRUÇÃO", cor: "#e67e22" },
    utilidade:  { nome: "UTILIDADE",  cor: "#f1c40f" },
    material:   { nome: "MATERIAL",   cor: "#95a5a6" }
};
function categoriaDe(key) {
    if (/^(axe|pickaxe|hoe|fishing|repair|knife)/.test(key)) return "ferramenta";
    if (/^(spear|bow|arrow)/.test(key)) return "arma";
    if (["campfire", "campfire_coal", "wall_wood", "gate_wood", "cabin", "bed", "chest", "base_marker"].includes(key)) return "construcao";
    if (key === "torch" || key === "winter_coat") return "utilidade";
    return "material";
}
// Cor de "raridade" pelo material da ferramenta (diamante > ouro > ferro > pedra)
export function corDoTier(id) {
    if (!id) return null;
    if (id.endsWith("_diamond")) return "#00e5ff";
    if (id.endsWith("_gold")) return "#f1c40f";
    if (id.endsWith("_iron")) return "#cfd8dc";
    if (id.endsWith("_stone") || id === "repair_hammer") return "#9e9e9e";
    return null;
}
const NOMES_ITENS = {
    apple: "Maçã", blueberry: "Blueberry", grape: "Uva", pepper: "Pimenta", coconut: "Coco",
    meat: "Carne", small_meat: "Carne Pequena",
    fish_small: "Peixe Pequeno", fish: "Peixe", fish_big: "Peixe Nobre",
    jaguar_pelt: "Pele de Onça", winter_coat: "Casaco de Onça"
};
function nomeDoItem(id) {
    const key = "items." + id;
    const trad = t(key);
    if (trad !== key) return trad;
    if (recipes[id] && recipes[id].name) return recipes[id].name;
    if (NOMES_ITENS[id]) return NOMES_ITENS[id];
    const ri = RES_INFO.find(r => r.k === id);
    if (ri) return ri.nome;
    return String(id).replace(/_/g, " ");
}
function rrect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}
const _ptrCache = { x: -9999, y: -9999 };
function ponteiro() {
    if (gpCursorPos && gpCursorPos.ativo) { _ptrCache.x = gpCursorPos.x; _ptrCache.y = gpCursorPos.y; return _ptrCache; }
    if (typeof mouse.x !== "number") { _ptrCache.x = -9999; _ptrCache.y = -9999; return _ptrCache; }
    const r = getCachedCanvasRect();
    _ptrCache.x = (mouse.x - r.left) * r.sx;
    _ptrCache.y = (mouse.y - r.top) * r.sy;
    return _ptrCache;
}
function quebrarTexto(texto, maxW) {
    const palavras = String(texto).split(" ");
    const linhas = [];
    let l = "";
    for (const p of palavras) {
        const t = l ? l + " " + p : p;
        if (ctx.measureText(t).width > maxW && l) { linhas.push(l); l = p; } else l = t;
    }
    if (l) linhas.push(l);
    return linhas;
}
function barraStatus(x, y, w, h, frac, cor, extraFrac = 0) {
    frac = Math.max(0, Math.min(1, frac || 0));
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    rrect(x, y, w, h, h / 2); ctx.fill();
    if (frac > 0) {
        ctx.save();
        rrect(x, y, w, h, h / 2); ctx.clip();
        ctx.fillStyle = cor;
        ctx.fillRect(x, y, Math.max(h, w * frac), h);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(x, y + 1, Math.max(h, w * frac), h * 0.4);
        if (extraFrac > 0) {
            ctx.fillStyle = "#ffe066";
            rrect(x + 3, y + 3, Math.max(4, (w - 6) * Math.min(1, extraFrac)), Math.max(3, h - 6), (h - 6) / 2);
            ctx.fill();
        }
        ctx.restore();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1;
    rrect(x, y, w, h, h / 2); ctx.stroke();
}
const _menuBgCache = { w: 0, h: 0, grad: null };
function fundoDeMenu() {
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "rgba(11, 18, 32, 0.52)";
    ctx.fillRect(0, 0, w, h);
    if (!_menuBgCache.grad || _menuBgCache.w !== w || _menuBgCache.h !== h) {
        const vg = ctx.createRadialGradient(
            w * 0.5, h * 0.5, Math.min(w, h) * 0.25,
            w * 0.5, h * 0.5, Math.max(w, h) * 0.75
        );
        vg.addColorStop(0, "rgba(46, 204, 113, 0.05)");
        vg.addColorStop(1, "rgba(0, 0, 0, 0.36)");
        _menuBgCache.w = w;
        _menuBgCache.h = h;
        _menuBgCache.grad = vg;
    }
    ctx.fillStyle = _menuBgCache.grad;
    ctx.fillRect(0, 0, w, h);
}
function tituloDeMenu(texto, sub, isWindowed) {
    const cx = canvas.width / 2;
    const ty = isMobile ? 55 : (isWindowed ? 66 : 85);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = isMobile ? "bold 36px 'Arial Black'" : `bold ${isWindowed ? 44 : 56}px 'Arial Black'`;
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillText(texto, cx, ty + 2);
    ctx.fillStyle = "#2ecc71";
    ctx.fillText(texto, cx, ty);
    if (sub) {
        ctx.fillStyle = "#9fb3c8";
        ctx.font = `600 ${isMobile ? 12 : 14}px 'Segoe UI', Arial`;
        ctx.fillText(sub, cx, isMobile ? 74 : (isWindowed ? 86 : 108));
    }
}
function botaoFecharMobile() {
    ctx.save();
    ctx.fillStyle = "#e74c3c";
    rrect(18, 18, 160, 58, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "bold 20px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(t("ui.mobile.close"), 98, 47);
    ctx.restore();
}
const _tipWrapCache = { desc: null, maxW: 0, lines: [] };
// Caixa de dica flutuante (nome, categoria, descrição e linhas extras)
function desenharCaixaDica(ptr, titulo, tag, tagCor, descricao, linhasExtra) {
    const W = 300, pad = 12, maxDescW = W - pad * 2;
    ctx.font = "12px 'Segoe UI', Arial";
    let desc;
    if (!descricao) {
        desc = null;
    } else {
        if (_tipWrapCache.desc !== descricao || _tipWrapCache.maxW !== maxDescW) {
            _tipWrapCache.desc = descricao;
            _tipWrapCache.maxW = maxDescW;
            _tipWrapCache.lines = quebrarTexto(descricao, maxDescW);
        }
        desc = _tipWrapCache.lines;
    }
    const extraLen = linhasExtra ? linhasExtra.length : 0;
    const descLen = desc ? desc.length : 0;
    const H = pad + 18 + (descLen ? descLen * 15 + 6 : 0) + (extraLen ? 10 + extraLen * 17 : 0) + pad - 2;
    const bx = Math.max(8, Math.min(canvas.width - W - 8, ptr.x + 18));
    const by = Math.max(8, Math.min(canvas.height - H - 8, ptr.y + 18));
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    rrect(bx + 3, by + 4, W, H, 10); ctx.fill();
    ctx.fillStyle = "rgba(10, 18, 28, 0.97)";
    rrect(bx, by, W, H, 10); ctx.fill();
    ctx.strokeStyle = tagCor || "#2ecc71"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f1c40f"; ctx.font = "bold 14px 'Segoe UI', Arial";
    ctx.fillText(String(titulo).toUpperCase(), bx + pad, by + pad + 11);
    if (tag) {
        ctx.textAlign = "right"; ctx.fillStyle = tagCor || "#95a5a6"; ctx.font = "bold 10px 'Segoe UI', Arial";
        ctx.fillText(tag, bx + W - pad, by + pad + 10);
        ctx.textAlign = "left";
    }
    let ty = by + pad + 18;
    if (descLen) {
        ctx.fillStyle = "#dfe9f3"; ctx.font = "12px 'Segoe UI', Arial";
        ty += 6;
        for (let i = 0; i < descLen; i++) { ctx.fillText(desc[i], bx + pad, ty + 8); ty += 15; }
    }
    if (extraLen) {
        ty += 4;
        ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx + pad, ty); ctx.lineTo(bx + W - pad, ty); ctx.stroke();
        ty += 6;
        for (let i = 0; i < extraLen; i++) {
            const e = linhasExtra[i];
            if (e.resId) {
                drawResIconCached(e.resId, bx + pad - 1, ty, 14);
            } else if (e.cor) {
                ctx.fillStyle = e.cor; ctx.fillRect(bx + pad, ty + 2, 10, 10);
                ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1; ctx.strokeRect(bx + pad, ty + 2, 10, 10);
            }
            ctx.textAlign = "left"; ctx.fillStyle = "#c8d6e5"; ctx.font = "12px 'Segoe UI', Arial";
            ctx.fillText(e.esq, bx + pad + (e.resId || e.cor ? 17 : 0), ty + 11);
            ctx.textAlign = "right"; ctx.fillStyle = e.corDir || "#fff"; ctx.font = "bold 12px 'Segoe UI', Arial";
            ctx.fillText(e.dir || "", bx + W - pad, ty + 11);
            ty += 17;
        }
    }
    ctx.restore();
}
let _splitMode = false;
const _splitBtnRect = { x: 0, y: 0, w: 0, h: 0 };

export function isSplitMode() {
    return _splitMode;
}
export function resetSplitMode() {
    _splitMode = false;
}

export function getSplitBtnRect() {
    if (!state.inventoryOpen) return null;
    const L = getInvLayout();
    const centerX = canvas.width * 0.5;
    const startX_M = centerX - (5 * (L.S + L.g)) * 0.5;
    const gridW = 5 * (L.S + L.g) - L.g;
    const PW = 220, margem = 14;
    const gridEsq = startX_M - 18, gridDir = startX_M + gridW + 18;
    const xEsq = gridEsq - margem - PW, xDir = gridDir + margem;
    const temLaterais = xEsq >= 8 && xDir + PW <= canvas.width - 8;

    if (temLaterais) {
        const topo = L.chestOn ? (L.chestY - 34) : (L.backY - 14);
        _splitBtnRect.x = xEsq;
        _splitBtnRect.y = topo + 238;
        _splitBtnRect.w = PW;
        _splitBtnRect.h = 44;
    } else if (isMobile) {
        if (gridEsq >= 190) {
            _splitBtnRect.x = 18;
            _splitBtnRect.y = 88;
            _splitBtnRect.w = 160;
            _splitBtnRect.h = 52;
        } else {
            _splitBtnRect.x = 188;
            _splitBtnRect.y = 18;
            _splitBtnRect.w = 154;
            _splitBtnRect.h = 58;
        }
    } else {
        _splitBtnRect.x = 18;
        _splitBtnRect.y = 18;
        _splitBtnRect.w = 168;
        _splitBtnRect.h = 44;
    }
    return _splitBtnRect;
}

function guardarMetadeDividida(id, qtd, bauPreferencial) {
    if (bauPreferencial && bauPreferencial.alive) {
        const iOrig = player.draggingSourceChestIndex;
        if (iOrig !== null && bauPreferencial.slots[iOrig] === null) {
            bauPreferencial.slots[iOrig] = { id, count: qtd };
            return true;
        }
        const livreBau = bauPreferencial.slots.indexOf(null);
        if (livreBau !== -1) {
            bauPreferencial.slots[livreBau] = { id, count: qtd };
            return true;
        }
    }
    const iSrc = player.draggingSourceIndex;
    if (iSrc !== null && player.slots[iSrc] === null) {
        player.slots[iSrc] = { id, count: qtd };
        return true;
    }
    for (let i = 7; i < player.slots.length; i++) {
        if (player.slots[i] === null) {
            player.slots[i] = { id, count: qtd };
            return true;
        }
    }
    for (let i = 0; i < 7; i++) {
        if (player.slots[i] === null) {
            player.slots[i] = { id, count: qtd };
            return true;
        }
    }
    return false;
}

export function dividirSlotMetade(zona, idx) {
    _splitMode = false;
    if (player.draggingItem !== null) return false;
    const bau = state.activeChest;

    if (zona === "chest") {
        if (!bau || !bau.alive) return false;
        if (estaOfflineMultiplayer()) {
            hintSystem.show(t("ui.msg.connectionLost"), "alert");
            tocarSom(SONS.erro);
            return false;
        }
        const item = bau.slots[idx];
        if (!item || item.count <= 1) { tocarSom(SONS.erro); return false; }
        const metade = Math.floor(item.count / 2);
        item.count -= metade;
        player.draggingItem = { id: item.id, count: metade };
        player.draggingSourceIndex = null;
        player.draggingFromChest = null;
        player.draggingSourceChestIndex = null;
        if (bau.id) enviarBauAtualizado(bau.id, bau.slots);
        tocarSom(SONS.selecionar);
        return true;
    }

    const item = player.slots[idx];
    if (!item || item.count <= 1) { tocarSom(SONS.erro); return false; }
    const metade = Math.floor(item.count / 2);
    item.count -= metade;
    player.draggingItem = { id: item.id, count: metade };
    player.draggingSourceIndex = null;
    player.draggingFromChest = null;
    player.draggingSourceChestIndex = null;
    if (idx < 7) {
        const itemAtivo = player.slots[state.activeSlot];
        player.weapon = getWeaponIndexFromKey(itemAtivo ? itemAtivo.id : "hand");
    }
    sincronizarRecursosDaMochila();
    tocarSom(SONS.selecionar);
    return true;
}

export function acionarBotaoDividir() {
    if (player.draggingItem !== null) {
        _splitMode = false;
        const hand = player.draggingItem;
        if (hand.count <= 1) {
            tocarSom(SONS.erro);
            return false;
        }
        const bauOrigem = (player.draggingFromChest && player.draggingFromChest.alive) ? player.draggingFromChest : null;
        if (bauOrigem && estaOfflineMultiplayer()) {
            hintSystem.show(t("ui.msg.connectionLost"), "alert");
            tocarSom(SONS.erro);
            return false;
        }
        const metadeSlot = Math.floor(hand.count / 2);
        if (!guardarMetadeDividida(hand.id, metadeSlot, bauOrigem)) {
            tocarInventarioCheio();
            hintSystem.show(t("ui.alerts.bagFull"), "alert");
            return false;
        }
        hand.count -= metadeSlot;
        player.draggingSourceIndex = null;
        player.draggingFromChest = null;
        player.draggingSourceChestIndex = null;
        if (bauOrigem && bauOrigem.id) enviarBauAtualizado(bauOrigem.id, bauOrigem.slots);
        const itemAtivo = player.slots[state.activeSlot];
        player.weapon = getWeaponIndexFromKey(itemAtivo ? itemAtivo.id : "hand");
        sincronizarRecursosDaMochila();
        tocarSom(SONS.selecionar);
        return true;
    }
    _splitMode = !_splitMode;
    tocarSom(SONS.selecionar);
    return true;
}

// Slot genérico (mochila/hotbar e baú compartilham o mesmo desenho sem gradiente/shadowBlur)
function desenharSlotGenerico(x, y, size, item, op) {
    const r = Math.max(8, size * 0.14);
    const bau = op.estilo === "bau";
    const tier = item ? corDoTier(item.id) : null;
    const splitAlvo = _splitMode && item && item.count > 1 && !op.selected;

    ctx.fillStyle = bau
        ? (op.hover ? "rgba(86, 58, 28, 0.92)" : "rgba(48, 32, 16, 0.86)")
        : (op.hover ? "rgba(30, 46, 66, 0.92)" : "rgba(16, 25, 38, 0.86)");
    rrect(x, y, size, size, r);
    ctx.fill();

    // Brilho superior discreto interno sem gradiente
    ctx.fillStyle = bau ? "rgba(255, 224, 170, 0.08)" : "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(x + r * 0.45, y + 2, size - r * 0.9, 3);

    let borda = bau ? "rgba(216, 174, 108, 0.50)" : "rgba(255, 255, 255, 0.18)";
    let lw = 1.8;
    if (tier && !op.selected) { borda = tier; lw = 2.4; }
    if (splitAlvo) { borda = "#00e5ff"; lw = 2.6; }
    else if (op.hover && !op.gpFocus && !op.active) { borda = "rgba(255, 255, 255, 0.62)"; lw = 2.4; }
    if (op.active) { borda = "#2ecc71"; lw = 3.2; }
    if (op.gpFocus) { borda = "#f1c40f"; lw = 3.6; }

    ctx.strokeStyle = borda;
    ctx.lineWidth = lw;
    rrect(x, y, size, size, r);
    ctx.stroke();

    if (item) {
        if (op.selected) ctx.globalAlpha = 0.35;
        drawCraftItemCached(item.id, x + size * 0.5, y + size * 0.5, size / 78);
        ctx.globalAlpha = 1.0;
        if (item.count > 1) {
            ctx.font = "bold 13px Arial";
            if (item._cntVal !== item.count) {
                item._cntVal = item.count;
                item._cntTxt = String(item.count);
                item._cntW = ctx.measureText(item._cntTxt).width + 10;
            }
            const txt = item._cntTxt, w = item._cntW, h = 18;
            const px = x + size - w - 4, py = y + size - h - 4;
            ctx.fillStyle = op.selected ? "rgba(0,0,0,0.3)" : "rgba(8,14,22,0.78)";
            rrect(px, py, w, h, 8); ctx.fill();
            ctx.fillStyle = op.selected ? "rgba(255,255,255,0.4)" : (splitAlvo ? "#7ceeff" : "#ffffff");
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(txt, px + w * 0.5, py + h * 0.5 + 1);
        }
    }
}
const _custosCache = new Map();
function custosDa(key) {
    let lista = _custosCache.get(key);
    if (!lista) {
        const r = recipes[key];
        if (!r) return [];
        lista = [];
        for (let i = 0; i < RES_INFO.length; i++) {
            const info = RES_INFO[i];
            if ((r[info.k] || 0) > 0) {
                lista.push({ k: info.k, nome: info.nome, cor: info.cor, need: r[info.k], have: -1, _txt: "" });
            }
        }
        _custosCache.set(key, lista);
    }
    for (let i = 0; i < lista.length; i++) {
        const c = lista[i];
        const hv = player[c.k] || 0;
        if (c.have !== hv) {
            c.have = hv;
            c._txt = hv + "/" + c.need;
        }
    }
    return lista;
}
// Feedback visual do último clique no Crafting (sucesso/falha)
let efeitoCraft = { key: null, t: 0, ok: true, motivo: "" };

// ---------- Seletor de cor do Localizador (pop-up centralizado) ----------
function layoutSeletorCor() {
    const w = Math.min(430, canvas.width - 30), h = 170;
    const px = canvas.width / 2 - w / 2, py = canvas.height / 2 - h / 2;
    const passo = Math.min(76, (w - 50) / 5);
    const raio = Math.min(24, passo * 0.36);
    return { w, h, px, py, passo, raio, cy: py + h - 55, cx0: canvas.width / 2 - passo * 2 };
}
export function selecionarCorMarker(idx) {
    const c = CORES_MARCADOR[idx];
    if (!c) return false;
    if (corPicker.marker) corPicker.marker.color = c.cor;
    if (corPicker.marker && corPicker.marker.id && !estaOfflineMultiplayer()) {
        enviarCorEstrutura(corPicker.marker.id, corPicker.marker.color);
    }
    corPicker.ativo = false;
    corPicker.marker = null;
    tocarSom(SONS.selecionar);
    const corLabel = c.key ? t("ui.colors." + c.key) : c.nome;
    hintSystem.show(t("ui.marker.marked", { color: corLabel }), "tip");
    return true;
}
export function tratarCliqueSeletorCor(mx, my) {
    if (!corPicker.ativo) return false;
    const L = layoutSeletorCor();
    for (let i = 0; i < CORES_MARCADOR.length; i++) {
        const bx = L.cx0 + i * L.passo;
        if (Math.hypot(mx - bx, my - L.cy) <= L.raio + 8) {
            return selecionarCorMarker(i);
        }
    }
    return true; // clique fora das bolinhas é ignorado (precisa escolher uma cor)
}
export function drawSeletorCorMarker() {
    if (!corPicker.ativo || player.dead) return;
    const L = layoutSeletorCor();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(10, 20, 15, 0.95)";
    ctx.strokeStyle = "#2ecc71";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(L.px, L.py, L.w, L.h, 18); ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 20px 'Segoe UI', Arial";
    ctx.fillText(t("ui.marker.title"), canvas.width / 2, L.py + 36);
    ctx.font = "14px 'Segoe UI', Arial";
    ctx.fillStyle = "#bdc3c7";
    ctx.fillText(isMobile ? t("ui.marker.tap") : t("ui.marker.click"), canvas.width / 2, L.py + 62);

    let hover = gpFocus.ativo ? gpFocus.colorIdx : -1;
    if (hover === -1 && !isMobile && typeof mouse !== "undefined") {
        const r = getCachedCanvasRect();
        const mx = (mouse.x - r.left) * r.sx;
        const my = (mouse.y - r.top) * r.sy;
        for (let i = 0; i < CORES_MARCADOR.length; i++) {
            if (Math.hypot(mx - (L.cx0 + i * L.passo), my - L.cy) <= L.raio + 8) hover = i;
        }
    }
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.font = "bold 11px 'Segoe UI', Arial";
    for (let i = 0; i < CORES_MARCADOR.length; i++) {
        const c = CORES_MARCADOR[i];
        const bx = L.cx0 + i * L.passo;
        ctx.fillStyle = c.cor;
        ctx.beginPath(); ctx.arc(bx, L.cy, L.raio + (hover === i ? 4 : 0), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = hover === i ? "#ffffff" : "rgba(255,255,255,0.5)";
        ctx.lineWidth = hover === i ? 4 : 2;
        ctx.stroke();
        ctx.fillStyle = hover === i ? "#ffffff" : "#9fb3c8";
        ctx.fillText(c.key ? t("ui.colors." + c.key) : c.nome, bx, L.cy + L.raio + 16);
    }
    drawCursorGamepad();
    ctx.restore();
}
// ---------- Morte com cama + telas exclusivas em Canvas 2D puro ----------
const _DEATH_THEMES = new Set([
    "black_miniboss", "fire_boss", "blood_boss", "lightning",
    "sabertooth", "wolf_pack", "lone_wolf", "caiman", "albino_caiman", "venom_swarm", "freezing"
]);
const _wolfEyesPos = [
    [0.18, 0.22], [0.82, 0.24], [0.12, 0.68], [0.88, 0.72], [0.28, 0.86], [0.72, 0.85]
];
const _beeSwarmDots = Array.from({ length: 18 }, (_, i) => ({
    ax: 0.1 + ((i * 53) % 80) / 100,
    ay: 0.12 + ((i * 37) % 76) / 100,
    rx: 28 + (i % 4) * 14,
    ry: 16 + (i % 3) * 10,
    spd: 2.2 + (i % 5) * 0.6,
    ph: i * 0.9
}));
const _deathDrops = Array.from({ length: 24 }, (_, i) => ({
    rx: ((i * 73 + 17) % 94) / 100 + 0.03,
    ry0: ((i * 37) % 45) / 100 + 0.08,
    spd: 0.06 + (i % 5) * 0.025,
    len: 14 + (i % 4) * 9,
    r: 2.2 + (i % 3) * 0.9
}));
const _deathEmbers = Array.from({ length: 28 }, (_, i) => ({
    rx: ((i * 61 + 11) % 96) / 100 + 0.02,
    phase: (i * 0.37) % 1,
    spd: 0.16 + (i % 5) * 0.05,
    sway: (i % 2 ? 1 : -1) * (12 + (i % 4) * 7),
    sz: 2 + (i % 3) * 1.4
}));
let _deathFxRaf = 0;
let _deathFxTheme = null;
let _deathFxIni = 0;

function pararFxMorte() {
    if (_deathFxRaf) { cancelAnimationFrame(_deathFxRaf); _deathFxRaf = 0; }
    _deathFxTheme = null;
    const cv = document.getElementById("deathFxCanvas");
    if (cv) cv.style.display = "none";
    const goEl = document.getElementById("gameOver");
    if (goEl) goEl.classList.remove(
        "theme-black_miniboss", "theme-fire_boss", "theme-blood_boss", "theme-lightning",
        "theme-sabertooth", "theme-wolf_pack", "theme-lone_wolf", "theme-caiman", "theme-albino_caiman",
        "theme-venom_swarm", "theme-freezing"
    );
}

function desenharGarraPantera(g, x0, y0, x1, y1, prog, larg) {
    if (prog <= 0.01) return;
    const p = prog > 1 ? 1 : prog;
    const ex = x0 + (x1 - x0) * p;
    const ey = y0 + (y1 - y0) * p;
    const dx = ex - x0, dy = ey - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const mx = (x0 + ex) * 0.5, my = (y0 + ey) * 0.5;
    const esp = larg * (0.6 + 0.4 * Math.sin(p * Math.PI * 0.5));

    // Brilho carmesim da fenda
    g.fillStyle = "rgba(183, 28, 28, 0.55)";
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(mx + nx * esp * 1.8, my + ny * esp * 1.8, ex, ey);
    g.quadraticCurveTo(mx - nx * esp * 1.8, my - ny * esp * 1.8, x0, y0);
    g.fill();

    // Rasgo escuro central da garra
    g.fillStyle = "#090408";
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(mx + nx * esp, my + ny * esp, ex, ey);
    g.quadraticCurveTo(mx - nx * esp, my - ny * esp, x0, y0);
    g.fill();

    // Ponta branca cortante enquanto está rasgando
    if (p < 0.96) {
        g.strokeStyle = "#fff5f7";
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(ex - dx * 0.14, ey - dy * 0.14);
        g.lineTo(ex, ey);
        g.stroke();
    }
}

function renderFxMorte(now) {
    const goEl = document.getElementById("gameOver");
    const cv = document.getElementById("deathFxCanvas");
    if (!cv || !goEl || goEl.style.display === "none" || !_deathFxTheme) {
        pararFxMorte();
        return;
    }
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d");
    const sec = (now - _deathFxIni) * 0.001;
    g.clearRect(0, 0, w, h);

    if (_deathFxTheme === "black_miniboss") {
        // Vinheta sombria + olhos felinos âmbar ao fundo
        g.fillStyle = "rgba(6, 4, 10, 0.52)";
        g.fillRect(0, 0, w, h);
        const olhoAlpha = Math.min(0.95, Math.max(0, (sec - 0.15) * 1.4));
        if (olhoAlpha > 0) {
            const cyO = Math.max(62, h * 0.13);
            const piscar = (sec % 4.2) > 4.05 ? 0.15 : 1.0;
            g.save();
            g.globalAlpha = olhoAlpha;
            for (let side = -1; side <= 1; side += 2) {
                const ox = w * 0.5 + side * 38;
                g.save();
                g.translate(ox, cyO);
                g.rotate(side * -0.24);
                g.fillStyle = "rgba(255, 160, 0, 0.24)";
                g.beginPath(); g.ellipse(0, 0, 26, 12 * piscar, 0, 0, Math.PI * 2); g.fill();
                g.fillStyle = "#ffb300";
                g.beginPath(); g.ellipse(0, 0, 15, 6.5 * piscar, 0, 0, Math.PI * 2); g.fill();
                if (piscar > 0.4) {
                    g.fillStyle = "#120608";
                    g.beginPath(); g.ellipse(0, 0, 2.8, 5.8 * piscar, 0, 0, Math.PI * 2); g.fill();
                }
                g.restore();
            }
            g.restore();
        }

        // Sequência 1: 3 garras rasgando esquerda->direita
        const p1 = (sec - 0.04) / 0.26;
        for (let i = -1; i <= 1; i++) {
            const off = i * Math.min(w, h) * 0.065;
            desenharGarraPantera(g, w * 0.14 + off, h * 0.12 - off * 0.4, w * 0.84 + off, h * 0.86 - off * 0.4, p1 - (i + 1) * 0.12, 13 - Math.abs(i) * 3);
        }
        // Sequência 2: 3 garras cruzando em X (direita->esquerda)
        const p2 = (sec - 0.34) / 0.26;
        for (let i = -1; i <= 1; i++) {
            const off = i * Math.min(w, h) * 0.065;
            desenharGarraPantera(g, w * 0.86 + off, h * 0.14 + off * 0.4, w * 0.16 + off, h * 0.88 + off * 0.4, p2 - (i + 1) * 0.12, 13 - Math.abs(i) * 3);
        }

        // Gotas de sangue escorrendo lentamente após os cortes
        if (sec > 0.35) {
            const dtBlood = sec - 0.35;
            g.fillStyle = "rgba(175, 16, 28, 0.82)";
            const maxG = isLowPerf ? 12 : _deathDrops.length;
            g.beginPath();
            for (let i = 0; i < maxG; i++) {
                const d = _deathDrops[i];
                const gx = d.rx * w;
                const gy = ((d.ry0 + dtBlood * d.spd) % 1.05) * h;
                g.moveTo(gx, gy - d.len);
                g.lineTo(gx + d.r, gy);
                g.arc(gx, gy, d.r, 0, Math.PI);
                g.closePath();
            }
            g.fill();
        }
    } else if (_deathFxTheme === "fire_boss") {
        const pulse = 0.75 + 0.25 * Math.sin(sec * 5);
        g.fillStyle = `rgba(180, 45, 0, ${(0.22 * pulse).toFixed(3)})`;
        g.fillRect(0, h * 0.76, w, h * 0.24);
        g.fillStyle = "rgba(255, 130, 30, 0.85)";
        const maxE = isLowPerf ? 14 : _deathEmbers.length;
        g.beginPath();
        for (let i = 0; i < maxE; i++) {
            const e = _deathEmbers[i];
            const tE = (e.phase + sec * e.spd) % 1;
            const ex = e.rx * w + Math.sin(sec * 2.5 + i) * e.sway;
            const ey = h * (1.02 - tE * 1.08);
            const rE = e.sz * (1 - tE * 0.5);
            g.moveTo(ex + rE, ey);
            g.arc(ex, ey, rE, 0, Math.PI * 2);
        }
        g.fill();
    } else if (_deathFxTheme === "blood_boss") {
        const pulse = 0.5 + 0.5 * Math.sin(sec * 3.2);
        const mx = w * 0.5, my = Math.max(70, h * 0.14);
        const mr = Math.min(w, h) * 0.085;
        g.fillStyle = `rgba(200, 10, 25, ${(0.18 + 0.1 * pulse).toFixed(3)})`;
        g.beginPath(); g.arc(mx, my, mr * 1.9, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#b71c1c";
        g.strokeStyle = "#4a0007";
        g.lineWidth = 3;
        g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = `rgba(120, 0, 15, ${(0.45 + 0.2 * pulse).toFixed(3)})`;
        g.lineWidth = 2.5;
        g.beginPath();
        for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 / 8) * k + 0.2;
            const sx = w * 0.5 + Math.cos(a) * w * 0.55;
            const sy = h * 0.5 + Math.sin(a) * h * 0.55;
            g.moveTo(sx, sy);
            g.lineTo(sx - Math.cos(a) * 90, sy - Math.sin(a) * 70);
        }
        g.stroke();
    } else if (_deathFxTheme === "lightning") {
        if (sec < 0.22) {
            g.fillStyle = `rgba(210, 245, 255, ${(0.55 * (1 - sec / 0.22)).toFixed(3)})`;
            g.fillRect(0, 0, w, h);
        }
        const ciclo = Math.floor(sec * 7);
        if (ciclo % 3 === 0) {
            g.strokeStyle = "#b3e5fc";
            g.lineWidth = 2.4;
            g.beginPath();
            for (let b = 0; b < 3; b++) {
                let bx = ((ciclo * 97 + b * 231) % 80 + 10) / 100 * w;
                let by = 0;
                g.moveTo(bx, by);
                for (let s = 1; s <= 7; s++) {
                    bx += (((ciclo + s * 13 + b * 7) % 11) - 5) * 14;
                    by = (h * 0.36 / 7) * s;
                    g.lineTo(bx, by);
                }
            }
            g.stroke();
        }
    } else if (_deathFxTheme === "sabertooth") {
        // Nevoa gelada + presas gigantes descendo das quinas + rastro de corte
        g.fillStyle = "rgba(8, 22, 36, 0.45)";
        g.fillRect(0, 0, w, h);
        const snap = Math.min(1, sec / 0.32);
        const dropY = (1 - Math.pow(1 - snap, 3)) * Math.min(h * 0.32, 220);
        for (let side = -1; side <= 1; side += 2) {
            const bx = w * 0.5 + side * Math.min(w * 0.18, 170);
            g.fillStyle = "#fff9e6";
            g.strokeStyle = "#4e342e";
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(bx - side * 24, -10);
            g.quadraticCurveTo(bx - side * 12, dropY * 0.6, bx, dropY);
            g.quadraticCurveTo(bx + side * 16, dropY * 0.55, bx + side * 16, -10);
            g.closePath();
            g.fill(); g.stroke();
        }
        // Gotas na base das presas
        if (sec > 0.25) {
            g.fillStyle = "rgba(183, 28, 28, 0.78)";
            const maxG = isLowPerf ? 10 : 18;
            g.beginPath();
            for (let i = 0; i < maxG; i++) {
                const d = _deathDrops[i];
                const gx = d.rx * w;
                const gy = ((d.ry0 + (sec - 0.25) * d.spd) % 1.05) * h;
                g.moveTo(gx, gy - d.len); g.lineTo(gx + d.r, gy); g.arc(gx, gy, d.r, 0, Math.PI); g.closePath();
            }
            g.fill();
        }
    } else if (_deathFxTheme === "wolf_pack") {
        // Olhos de matilha surgindo na escuridao fria + dois cortes de mordida
        g.fillStyle = "rgba(8, 12, 20, 0.55)";
        g.fillRect(0, 0, w, h);
        const fadeO = Math.min(0.95, sec * 1.1);
        g.save();
        g.globalAlpha = fadeO;
        for (let i = 0; i < _wolfEyesPos.length; i++) {
            const cx = _wolfEyesPos[i][0] * w;
            const cy = _wolfEyesPos[i][1] * h;
            const pulso = 0.75 + 0.25 * Math.sin(sec * 3 + i);
            g.fillStyle = i === 0 ? "#ff3d00" : "#ffd54f";
            g.beginPath();
            g.ellipse(cx - 10, cy, 5.5, 3 * pulso, 0.2, 0, Math.PI * 2);
            g.ellipse(cx + 10, cy, 5.5, 3 * pulso, -0.2, 0, Math.PI * 2);
            g.fill();
        }
        g.restore();
        const pW = (sec - 0.08) / 0.24;
        desenharGarraPantera(g, w * 0.26, h * 0.2, w * 0.72, h * 0.76, pW, 11);
        desenharGarraPantera(g, w * 0.74, h * 0.2, w * 0.28, h * 0.76, pW - 0.14, 11);
    } else if (_deathFxTheme === "caiman") {
        // Agua turva do pantano + mandibula serrilhada fechando em cima e embaixo
        g.fillStyle = "rgba(12, 28, 16, 0.52)";
        g.fillRect(0, 0, w, h);
        const bite = Math.min(1, sec / 0.28);
        const jawH = bite * Math.min(h * 0.14, 90);
        g.fillStyle = "#e8e3d5";
        g.strokeStyle = "#1b3a1a";
        g.lineWidth = 2;
        const teeth = isLowPerf ? 8 : 14;
        const step = w / teeth;
        g.beginPath();
        for (let i = 0; i < teeth; i++) {
            const tx = i * step + step * 0.5;
            g.moveTo(tx - step * 0.25, 0); g.lineTo(tx, jawH); g.lineTo(tx + step * 0.25, 0);
            g.moveTo(tx - step * 0.25, h); g.lineTo(tx, h - jawH); g.lineTo(tx + step * 0.25, h);
        }
        g.fill(); g.stroke();
    } else if (_deathFxTheme === "venom_swarm") {
        // Vinheta toxico-ambar + enxame zumbindo
        const pulso = 0.75 + 0.25 * Math.sin(sec * 4.5);
        g.fillStyle = `rgba(62, 74, 12, ${(0.28 * pulso).toFixed(3)})`;
        g.fillRect(0, 0, w, h);
        const maxB = isLowPerf ? 10 : _beeSwarmDots.length;
        for (let i = 0; i < maxB; i++) {
            const b = _beeSwarmDots[i];
            const bx = b.ax * w + Math.cos(sec * b.spd + b.ph) * b.rx;
            const by = b.ay * h + Math.sin(sec * b.spd * 1.4 + b.ph) * b.ry;
            g.fillStyle = i % 3 === 0 ? "#ff8f00" : "#ffd54f";
            g.beginPath(); g.arc(bx, by, 3.2, 0, Math.PI * 2); g.fill();
            g.fillStyle = "rgba(220, 245, 255, 0.5)";
            g.beginPath(); g.ellipse(bx, by - 4, 4, 2, 0.3, 0, Math.PI * 2); g.fill();
        }
    } else if (_deathFxTheme === "albino_caiman") {
        // Agua profunda do pantano + olhos carmesim submersos + mandibula marfim gigante serrilhada
        g.fillStyle = "rgba(8, 22, 14, 0.56)";
        g.fillRect(0, 0, w, h);
        const pulseA = 0.65 + 0.35 * Math.sin(sec * 3.5);
        g.strokeStyle = "rgba(235, 242, 220, 0.22)";
        g.lineWidth = 2;
        for (let r = 0; r < 3; r++) {
            const pR = (sec * 0.45 + r * 0.33) % 1;
            g.beginPath();
            g.ellipse(w * 0.5, h * 0.5, w * (0.18 + pR * 0.35), h * (0.10 + pR * 0.20), 0, 0, Math.PI * 2);
            g.stroke();
        }
        g.fillStyle = `rgba(255, 23, 68, ${(0.85 * pulseA).toFixed(2)})`;
        g.beginPath();
        g.ellipse(w * 0.5 - 56, h * 0.14, 14, 6, 0.12, 0, Math.PI * 2);
        g.ellipse(w * 0.5 + 56, h * 0.14, 14, 6, -0.12, 0, Math.PI * 2);
        g.fill();
        const biteA = Math.min(1, sec / 0.25);
        const jawH = biteA * Math.min(h * 0.17, 115);
        g.fillStyle = "#f7f5eb";
        g.strokeStyle = "#4a1c1c";
        g.lineWidth = 2.4;
        const teeth = isLowPerf ? 8 : 14;
        const step = w / teeth;
        g.beginPath();
        for (let i = 0; i < teeth; i++) {
            const tx = i * step + step * 0.5;
            g.moveTo(tx - step * 0.26, 0); g.lineTo(tx, jawH); g.lineTo(tx + step * 0.26, 0);
            g.moveTo(tx - step * 0.26, h); g.lineTo(tx, h - jawH); g.lineTo(tx + step * 0.26, h);
        }
        g.fill(); g.stroke();
    } else if (_deathFxTheme === "lone_wolf") {
        // Nevasca solitaria + unico par de olhos ambar + 3 cicatrizes prateadas cruzando a tela
        g.fillStyle = "rgba(8, 12, 22, 0.58)";
        g.fillRect(0, 0, w, h);
        const eyeA = Math.min(0.95, sec * 1.4);
        const cyW = Math.max(66, h * 0.14);
        g.save();
        g.globalAlpha = eyeA;
        g.fillStyle = "#ffb300";
        g.beginPath();
        g.ellipse(w * 0.5 - 32, cyW, 13, 5.5, -0.22, 0, Math.PI * 2);
        g.ellipse(w * 0.5 + 32, cyW, 13, 5.5, 0.22, 0, Math.PI * 2);
        g.fill();
        g.restore();
        const pL = (sec - 0.05) / 0.24;
        for (let i = -1; i <= 1; i++) {
            const off = i * Math.min(w, h) * 0.055;
            desenharGarraPantera(g, w * 0.16 + off, h * 0.18 - off * 0.35, w * 0.84 + off, h * 0.82 - off * 0.35, pL - (i + 1) * 0.1, 10);
        }
        g.fillStyle = "rgba(232, 246, 255, 0.65)";
        const maxSnow = isLowPerf ? 12 : 24;
        g.beginPath();
        for (let i = 0; i < maxSnow; i++) {
            const d = _deathDrops[i];
            const sx = ((d.rx + sec * 0.12) % 1) * w;
            const sy = ((d.ry0 + sec * d.spd * 2) % 1) * h;
            g.moveTo(sx + 2.2, sy); g.arc(sx, sy, 2.2, 0, Math.PI * 2);
        }
        g.fill();
    } else if (_deathFxTheme === "freezing") {
        // Cristais de gelo crescendo das bordas + neblina fria
        const k = Math.min(1, sec / 1.4);
        g.fillStyle = `rgba(116, 185, 255, ${(0.18 * k).toFixed(3)})`;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = `rgba(224, 247, 250, ${(0.55 * k).toFixed(3)})`;
        g.lineWidth = 2;
        const tam = Math.min(w, h) * 0.26 * k;
        g.beginPath();
        // 4 cantos com agulhas de gelo
        for (let c = 0; c < 4; c++) {
            const cx = (c & 1) ? w : 0;
            const cy = (c & 2) ? h : 0;
            const sx = (c & 1) ? -1 : 1;
            const sy = (c & 2) ? -1 : 1;
            for (let r = 0; r < 4; r++) {
                const ang = 0.22 + r * 0.34;
                g.moveTo(cx, cy);
                g.lineTo(cx + sx * Math.cos(ang) * tam, cy + sy * Math.sin(ang) * tam);
            }
        }
        g.stroke();
    }

    _deathFxRaf = requestAnimationFrame(renderFxMorte);
}

function iniciarFxMorte(tema) {
    pararFxMorte();
    if (!tema || !_DEATH_THEMES.has(tema)) return;
    const goEl = document.getElementById("gameOver");
    const cv = document.getElementById("deathFxCanvas");
    if (!goEl || !cv) return;
    _deathFxTheme = tema;
    _deathFxIni = performance.now();
    goEl.classList.add("theme-" + tema);
    cv.style.display = "block";
    _deathFxRaf = requestAnimationFrame(renderFxMorte);
}

export function prepararTelaDeMorte() {
    const titulo = document.getElementById("gameOverTitle");
    const btnCama = document.getElementById("bedRespawnBtn");
    const btnNormal = document.getElementById("restartBtn");
    const msg = document.getElementById("deathMsg");
    const dicaEl = document.getElementById("deathTip");
    if (dicaEl) {
        const dica = getRandomHint();
        if (dica) {
            dicaEl.textContent = dica.replace(/^DICA:\s*/, "");
            dicaEl.style.display = "block";
        }
    }
    iniciarFxMorte(player.lastDeathTheme || null);
    if (player.lastDeathTheme && SONS.morte_rara_stinger) {
        tocarSom(SONS.morte_rara_stinger);
    }
    if (camaAtiva()) {
        state.bedRespawnDisponivel = true;
        if (titulo) titulo.textContent = t("death.title");
        if (btnCama) { btnCama.style.display = "inline-block"; btnCama.textContent = t("ui.menu.respawnBed"); }
        if (btnNormal) btnNormal.textContent = t("ui.menu.restartScratch");
        if (msg) msg.innerHTML += `<br><br>${t("death.bedStanding")}<br><span style='font-size:20px;font-weight:normal;'>${t("death.bedChoice")}</span>`;
    } else {
        state.bedRespawnDisponivel = false;
        if (titulo) titulo.textContent = t("death.gameOver");
        if (btnCama) btnCama.style.display = "none";
        if (btnNormal) btnNormal.textContent = t("ui.menu.restart");
    }
}
export function renascerNaCama() {
    if (!player.dead || !state.bedRespawnDisponivel) return;
    const cama = camaAtiva();
    if (!cama) { prepararTelaDeMorte(); return; } // a cama foi destruída: volta ao Game Over normal

    player.dead = false;
    player.hp = player.maxHp * 0.5;
    player.food = Math.max(player.food, player.maxFood * 0.5);
    player.temp = Math.max(player.temp, 50);
    player.stamina = player.maxStamina;
    player.exhausted = false;
    player.burnTimer = 0;
    player.radTimer = 0;
    player.radTickTimer = 0;
    player.pinnedUntil = 0;
    player.pinnedBy = null;
    player.lastDeathTheme = null;
    player.bleedFromBlack = false;
    player.bowCharge = 0;
    player._bowStage = 0;
    player.eatAnim = 0;
    player.eatingItem = null;
    player.knockVX = 0; player.knockVY = 0;
    player.x = cama.x;
    player.y = cama.y;

    // Estado limpo: nada de menus abertos ou ataques pendurados
    fecharAtaques();
    state.placingStructure = null;
    state.craftingOpen = false;
    state.inventoryOpen = false;
    corPicker.ativo = false;
    resetPesca(false);

    // 🛏️ Proteção de nascimento: quem afasta zumbis e onças é o mundo (worldSim) — igual no single e no multi
    enviarEvento("respawn-bed", { bedId: cama.id });

    pararFxMorte();
    state.bedRespawnDisponivel = false;
    const goEl = document.getElementById("gameOver");
    if (goEl) goEl.style.display = "none";
    portalGameplayStart();
    createParticles(cama.x, cama.y, "#ffffff", 14, 1.4);
    tocarSom(SONS.compra);
    hintSystem.show(t("ui.msg.respawned"), "tip");
}
// Layout único da mochila (desenho + clique do PC + toque do mobile usam os mesmos números)
export function getInvLayout() {
    const hb = getHotbarLayout();
    if (!state.activeChest) {
        const isWindowed = canvas.height < 750;
        if (isMobile) {
            const topY = 82;
            const maxH = Math.max(240, hb.y - 26 - topY);
            const maxW = Math.max(320, canvas.width - 40);
            const g = 12;
            const sH = Math.floor((maxH - 3 * g) / 4);
            const sW = Math.floor((maxW - 4 * g) / 5);
            const S = Math.max(66, Math.min(112, sH, sW));
            const gridH = 4 * S + 3 * g;
            const backY = Math.max(topY, Math.round(topY + (maxH - gridH) * 0.45));
            return { chestOn: false, chestLen: 0, S, g, backY };
        }
        return { chestOn: false, chestLen: 0, S: 85, g: 15, backY: isWindowed ? 115 : 155 };
    }
    const chestLen = state.activeChest.slots ? state.activeChest.slots.length : 10;
    const chestRows = Math.max(2, Math.ceil(chestLen / 5));
    const topo = 12;
    const rotulos = 68;
    const disponivel = hb.y - 12 - topo;
    let S = Math.floor((disponivel - rotulos) / (chestRows + 4.4));
    S = Math.max(36, Math.min(isMobile ? 96 : 85, S));
    const g = Math.max(5, Math.round(S * 0.12));
    const chestY = topo + 32;
    const chestH = chestRows * S + (chestRows - 1) * g;
    return { chestOn: true, chestLen, S, g, chestY, chestH, backLabelY: chestY + chestH + 22, backY: chestY + chestH + 36 };
}
function acharBauNoPonto(wx, wy) {
    const perto = SpatialGrid.getNearby(wx, wy);
    const folga = isMobile ? 34 : 18;
    for (let i = 0; i < perto.length; i++) {
        const r = perto[i];
        const ehContainer = r.type === "chest" || r.type === "loot_bag" || (r.type === "gravestone" && r.hasLoot && Array.isArray(r.slots) && r.slots.length > 0);
        if (ehContainer && r.alive && Math.hypot(wx - r.x, wy - r.y) <= (r.r || 22) + folga) return r;
    }
    return null;
}
export function solicitarAberturaBau(bau) {
    if (!bau || !bau.alive || state.placingStructure || state.craftingOpen || state.inventoryOpen || player.dead) return false;
    if (estaOfflineMultiplayer()) {
        hintSystem.show(t("ui.msg.noConnectionOpen"), "alert");
        tocarSom(SONS.erro);
        return true;
    }
    if (Math.hypot(player.x - bau.x, player.y - bau.y) >= 80) {
        hintSystem.show(t("ui.msg.getCloser"), "alert");
        tocarSom(SONS.erro);
        return true;
    }
    if (state.isMultiplayer && bau.id) {
        pedirAbrirBau(bau.id);
        return true;
    }
    state.activeChest = bau;
    state.inventoryOpen = true;
    state.craftingOpen = false;
    fecharAtaques();
    tocarSom(
        bau.type === "gravestone" ? SONS.lapide_abrir : (bau.type === "loot_bag" ? SONS.sacola_abrir : SONS.bau_abrir),
        { x: bau.x, y: bau.y }
    );
    return true;
}

// Clique/toque no baú: abre se o jogador estiver a menos de 80px (e sem estrutura na mão para colocar)
export function tentarAbrirBau(wx, wy) {
    if (state.placingStructure || state.craftingOpen || state.inventoryOpen || player.dead) return false;
    const bau = acharBauNoPonto(wx, wy);
    if (!bau) return false;
    return solicitarAberturaBau(bau);
}
// Mesmo sistema de arrastar/soltar da mochila (player.draggingItem), agora nos slots 0..9 do baú
export function handleChestSlotClick(slotIndex) {
    const bau = state.activeChest;
    if (!bau || !bau.alive) return;
    if (estaOfflineMultiplayer()) {
        hintSystem.show(t("ui.msg.connectionLost"), "alert");
        tocarSom(SONS.erro);
        return;
    }

    // 1. MÃO VAZIA: pega o item do baú e já sincroniza com o servidor/mundo
    if (player.draggingItem === null) {
        if (bau.slots[slotIndex] !== null) {
            player.draggingItem = bau.slots[slotIndex];
            player.draggingSourceIndex = null;
            player.draggingFromChest = bau;
            player.draggingSourceChestIndex = slotIndex;
            bau.slots[slotIndex] = null;
            if ((bau.type === "chest" || bau.type === "loot_bag" || bau.type === "gravestone") && bau.id) {
                enviarBauAtualizado(bau.id, bau.slots);
            }
            tocarSom(SONS.selecionar);
        }
        return;
    }

    // 2. MÃO COM ITEM: solta, empilha ou troca
    const itemNaMao = player.draggingItem;
    const itemNoSlot = bau.slots[slotIndex];
    const maxStack = getLimiteItem(itemNaMao.id);

    if (itemNoSlot === null) {
        bau.slots[slotIndex] = itemNaMao;
        player.draggingItem = null;
        player.draggingSourceIndex = null;
        player.draggingFromChest = null;
    } else if (itemNoSlot.id === itemNaMao.id && maxStack > 1) {
        const espaco = maxStack - itemNoSlot.count;
        const transferir = Math.min(espaco, itemNaMao.count);
        itemNoSlot.count += transferir;
        itemNaMao.count -= transferir;
        if (itemNaMao.count <= 0) {
            player.draggingItem = null;
            player.draggingSourceIndex = null;
            player.draggingFromChest = null;
        }
    } else {
        // Troca (swap): o item do baú vai para a mão
        bau.slots[slotIndex] = itemNaMao;
        player.draggingItem = itemNoSlot;
        player.draggingSourceIndex = null;
        player.draggingFromChest = bau;
        player.draggingSourceChestIndex = slotIndex;
    }
    tocarSom(SONS.selecionar);

    // Se a mão veio da hotbar, atualiza a arma equipada
    const itemAtivo = player.slots[state.activeSlot];
    player.weapon = getWeaponIndexFromKey(itemAtivo ? itemAtivo.id : "hand");
    if ((bau.type === "chest" || bau.type === "loot_bag" || bau.type === "gravestone") && bau.id) enviarBauAtualizado(bau.id, bau.slots);
    sincronizarRecursosDaMochila();
}
function desenharCaixaSlotBau(x, y, size, i) {
    const bau = state.activeChest;
    let item = bau.slots[i];
    const isSelected = (player.draggingFromChest === bau && player.draggingSourceChestIndex === i);
    if (isSelected && !item && player.draggingItem) item = player.draggingItem;
    const gpFocado = gpFocus.ativo && gpFocus.invZone === "chest" && gpFocus.invIndex === i;
    const p = ponteiro();
    const hover = gpFocado || (!gpFocus.ativo && p.x > x && p.x < x + size && p.y > y && p.y < y + size);
    desenharSlotGenerico(x, y, size, item, { estilo: "bau", hover, gpFocus: gpFocado, selected: isSelected });
}
export function getTakeAllBtnRect() {
    if (!state.inventoryOpen || !state.activeChest) return null;
    const L = getInvLayout();
    const S = L.S, g = L.g;
    const centerX = canvas.width / 2;
    const larguraGrade = 5 * (S + g) - g;
    const px = centerX - (5 * (S + g)) / 2 - 14;
    const pw = larguraGrade + 28;
    const bw = Math.min(108, Math.max(78, Math.round(pw * 0.24)));
    const bh = 24;
    return { x: px + pw - bw - 8, y: L.chestY - 30, w: bw, h: bh, px, pw };
}

export function pegarTudoDoBau() {
    const bau = state.activeChest;
    if (!bau || !bau.alive) return false;
    if (estaOfflineMultiplayer()) {
        hintSystem.show(t("ui.msg.connectionLost"), "alert");
        tocarSom(SONS.erro);
        return false;
    }
    devolverItemArrastado();
    let moveuAlgo = false;
    let sobrou = false;
    for (let i = 0; i < bau.slots.length; i++) {
        const s = bau.slots[i];
        if (!s || s.count <= 0) continue;
        const disp = espacoDisponivelPara(s.id);
        if (disp <= 0) { sobrou = true; continue; }
        const mover = Math.min(s.count, disp);
        adicionarAoInventario(s.id, mover, true);
        s.count -= mover;
        if (s.count <= 0) bau.slots[i] = null;
        else sobrou = true;
        moveuAlgo = true;
    }
    if (moveuAlgo) {
        const itemAtivo = player.slots[state.activeSlot];
        player.weapon = getWeaponIndexFromKey(itemAtivo ? itemAtivo.id : "hand");
        sincronizarRecursosDaMochila();
        if (bau.id) enviarBauAtualizado(bau.id, bau.slots);
        tocarSom(SONS.item_pegar);
    } else if (sobrou) {
        tocarInventarioCheio();
        hintSystem.show(t("ui.alerts.bagFull"), "alert");
    }
    return moveuAlgo;
}

export function transferirSlotRapido(zona, idx) {
    const bau = state.activeChest;
    if (!bau || !bau.alive) return false;
    if (estaOfflineMultiplayer()) {
        hintSystem.show(t("ui.msg.connectionLost"), "alert");
        tocarSom(SONS.erro);
        return false;
    }
    devolverItemArrastado();

    if (zona === "chest") {
        const s = bau.slots[idx];
        if (!s || s.count <= 0) return false;
        const disp = espacoDisponivelPara(s.id);
        if (disp <= 0) {
            tocarInventarioCheio();
            hintSystem.show(t("ui.alerts.bagFull"), "alert");
            return false;
        }
        const mover = Math.min(s.count, disp);
        adicionarAoInventario(s.id, mover, true);
        s.count -= mover;
        if (s.count <= 0) bau.slots[idx] = null;
    } else {
        const s = player.slots[idx];
        if (!s || s.count <= 0) return false;
        const maxStack = getLimiteItem(s.id);
        let moveu = false;
        if (maxStack > 1) {
            for (let i = 0; i < bau.slots.length && s.count > 0; i++) {
                const bs = bau.slots[i];
                if (bs && bs.id === s.id && bs.count < maxStack) {
                    const add = Math.min(maxStack - bs.count, s.count);
                    bs.count += add;
                    s.count -= add;
                    moveu = true;
                }
            }
        }
        for (let i = 0; i < bau.slots.length && s.count > 0; i++) {
            if (bau.slots[i] === null) {
                const put = Math.min(maxStack, s.count);
                bau.slots[i] = { id: s.id, count: put };
                s.count -= put;
                moveu = true;
            }
        }
        if (s.count <= 0) player.slots[idx] = null;
        if (!moveu) { tocarSom(SONS.erro); return false; }
    }

    const itemAtivo = player.slots[state.activeSlot];
    player.weapon = getWeaponIndexFromKey(itemAtivo ? itemAtivo.id : "hand");
    sincronizarRecursosDaMochila();
    if (bau.id) enviarBauAtualizado(bau.id, bau.slots);
    tocarSom(SONS.selecionar);
    return true;
}

// Parte do desenho do inventário: o painel do baú (sem gradiente por frame + suporte a Lápide/Sacola/Baú)
function desenharPainelBau(L, startX_M, centerX) {
    const S = L.S, g = L.g;
    const btnTake = getTakeAllBtnRect();
    const px = btnTake.px;
    const pw = btnTake.pw;
    const tipo = state.activeChest.type;
    const ehLapide = tipo === "gravestone";

    ctx.fillStyle = ehLapide ? "rgba(24, 30, 40, 0.88)" : "rgba(40, 26, 13, 0.86)";
    ctx.strokeStyle = ehLapide ? "#95a5a6" : "#c8a165";
    ctx.lineWidth = 2;
    rrect(px, L.chestY - 34, pw, L.chestH + 46, 14);
    ctx.fill();
    ctx.stroke();

    // Faixa sutil no topo do cabeçalho
    ctx.fillStyle = ehLapide ? "#95a5a6" : "#c8a165";
    ctx.fillRect(px + 14, L.chestY - 32, pw - 28, 2.5);

    const titleX = pw < 440 ? centerX - btnTake.w * 0.32 : centerX + 10;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = ehLapide ? "#dfe6e9" : "#e0b872";
    ctx.font = pw < 440 ? "bold 15px 'Arial Black', Arial" : "bold 19px 'Arial Black', Arial";
    let tituloContainer;
    if (ehLapide) {
        if (state.activeChest._lapTitle !== state.activeChest.ownerName) {
            state.activeChest._lapTitle = state.activeChest.ownerName;
            state.activeChest._lapStr = t("ui.container.gravestone") + " · " + String(state.activeChest.ownerName || "R.I.P").toUpperCase();
        }
        tituloContainer = state.activeChest._lapStr;
    } else {
        tituloContainer = tipo === "loot_bag" ? t("ui.container.lootBag") : t("ui.container.chest");
    }
    const maxTitleW = pw - btnTake.w - 52;
    ctx.fillText(tituloContainer, titleX, L.chestY - 10, maxTitleW);

    // Ícone do container aberto no cabeçalho
    const twCont = Math.min(maxTitleW, ctx.measureText(tituloContainer).width);
    ctx.save();
    ctx.translate(titleX - twCont * 0.5 - 14, L.chestY - 16);
    ctx.scale(0.62, 0.62);
    if (ehLapide) desenharLapide(ctx);
    else if (tipo === "loot_bag") desenharSacola(ctx);
    else desenharBau(ctx, 1);
    ctx.restore();

    // Botão PEGAR TUDO
    const pBtn = ponteiro();
    const hoverTake = !gpFocus.ativo && pBtn.x >= btnTake.x && pBtn.x <= btnTake.x + btnTake.w && pBtn.y >= btnTake.y && pBtn.y <= btnTake.y + btnTake.h;
    ctx.fillStyle = hoverTake ? "#2ecc71" : "rgba(46, 204, 113, 0.24)";
    ctx.strokeStyle = "#2ecc71";
    ctx.lineWidth = 1.6;
    rrect(btnTake.x, btnTake.y, btnTake.w, btnTake.h, 7);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px 'Segoe UI', Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t("ui.container.takeAll"), btnTake.x + btnTake.w * 0.5, btnTake.y + btnTake.h * 0.5 + 0.5);
    if (gpFocus.ativo) {
        ctx.textAlign = "right";
        ctx.fillStyle = "#f1c40f";
        ctx.font = "bold 9px 'Segoe UI', Arial";
        ctx.fillText("R1", btnTake.x - 5, btnTake.y + btnTake.h * 0.5 + 0.5);
    }
    ctx.textBaseline = "alphabetic";

    const totalSlots = L.chestLen || 10;
    for (let i = 0; i < totalSlots; i++) {
        const x = startX_M + (i % 5) * (S + g);
        const y = L.chestY + Math.floor(i / 5) * (S + g);
        desenharCaixaSlotBau(x, y, S, i);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#2ecc71";
    ctx.font = "bold 17px 'Arial Black', Arial";
    ctx.fillText(t("ui.inventory.title"), centerX, L.backLabelY);
}
// ===========================================================================

// ===================== 🎒 SACOLA DE ITENS CAÍDOS + 🎮 CURSOR DO CONTROLE =====================
export function criarSacolaDeItens(x, y, slots) {
    const id = gerarIdEstrutura();
    const copia = new Array(10).fill(null);
    for (let i = 0; i < 10; i++) copia[i] = (slots && slots[i]) ? { id: slots[i].id, count: slots[i].count } : null;
    const bag = { type: "loot_bag", x, y, r: 18, hp: 1, maxHp: 1, alive: true, id, slots: copia };
    state.resources.push(bag);
    SpatialGrid.insertStatic(bag);
    enviarEstrutura(bag);
    return bag;
}
export function removerSacola(bag) {
    if (!bag || !bag.alive) return;
    bag.alive = false;
    bag.destroyedFx = true;
    SpatialGrid.removeStatic(bag);
    if (bag.id) enviarEstruturaDestruida(bag.id);
    createParticles(bag.x, bag.y, "#bcaaa4", 6, 0.9);
}
// Baú/sacola mais próximo (para o controle abrir sem mouse)
export function bauMaisProximo() {
    const perto = SpatialGrid.getNearby(player.x, player.y);
    let melhor = null, menor = 80;
    for (let i = 0; i < perto.length; i++) {
        const r = perto[i];
        const ehContainer = r.type === "chest" || r.type === "loot_bag" || (r.type === "gravestone" && r.hasLoot && Array.isArray(r.slots) && r.slots.length > 0);
        if (ehContainer && r.alive) {
            const dd = Math.hypot(player.x - r.x, player.y - r.y);
            if (dd < menor) { menor = dd; melhor = r; }
        }
    }
    return melhor;
}
export function atualizarCursorGamepad() {}
function drawCursorGamepad() {
    if (!gpFocus.ativo && !gpCursorPos.ativo) return;
    ctx.save();
    const txt = t("ui.gamepad.help");
    ctx.font = "bold 13px 'Segoe UI', Arial";
    const w = ctx.measureText(txt).width + 36, h = 28;
    const bx = canvas.width / 2 - w / 2, by = canvas.height - 122;
    ctx.fillStyle = "rgba(10, 18, 28, 0.85)";
    rrect(bx, by, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = "rgba(241, 196, 15, 0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#f1c40f"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(txt, canvas.width / 2, by + h / 2 + 1);
    ctx.restore();
}
const _invStatV = new Int32Array(4).fill(-1);
const _invStatM = new Int32Array(4).fill(-1);
const _invStatTxt = ["0 / 100", "0 / 100", "0 / 100", "0 / 100"];
const _invResV = new Int32Array(RES_INFO.length).fill(-1);
const _invResTxt = new Array(RES_INFO.length).fill("0");
const _invSpaceCache = { lang: null, usados: -1, txt: "" };
const _invTipExtraPool = [{ resId: null, cor: null, esq: "", dir: "", corDir: "" }];
const _invTipExtraView = [];
const _invTipPtr = { x: 0, y: 0 };

// Painel lateral (cartão limpo sem gradiente por frame) usado no Inventário
function painelLateral(x, y, w, h, titulo, cor) {
    ctx.fillStyle = "rgba(12, 20, 32, 0.86)";
    rrect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = cor; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    ctx.fillRect(x + 2, y + 2, w - 4, 34);
    ctx.fillStyle = cor;
    ctx.fillRect(x + 14, y + 36, w - 28, 2);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = "bold 14px 'Arial Black', Arial";
    ctx.fillText(titulo, x + 14, y + 25);
}

function desenharStatLateral(xEsq, PW, topo, nome, cor, v, m, idx) {
    const yy = topo + 54 + idx * 44;
    const rv = Math.round(v || 0);
    const rm = Math.round(m || 100);
    if (_invStatV[idx] !== rv || _invStatM[idx] !== rm) {
        _invStatV[idx] = rv;
        _invStatM[idx] = rm;
        _invStatTxt[idx] = rv + " / " + rm;
    }
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left"; ctx.fillStyle = "#c8d6e5"; ctx.font = "bold 11px 'Segoe UI', Arial";
    ctx.fillText(nome, xEsq + 14, yy + 8);
    ctx.textAlign = "right"; ctx.fillStyle = "#fff";
    ctx.fillText(_invStatTxt[idx], xEsq + PW - 14, yy + 8);
    const extraS = (idx === 1 && (v || 0) > m) ? ((v || 0) - m) / 50 : 0;
    barraStatus(xEsq + 14, yy + 14, PW - 28, 12, (v || 0) / m, cor, extraS);
}

function desenharPaineisLaterais(L, startX_M, gridW, topo) {
    const PW = 220, margem = 14;
    const gridEsq = startX_M - 18, gridDir = startX_M + gridW + 18;
    const xEsq = gridEsq - margem - PW, xDir = gridDir + margem;
    if (xEsq < 8 || xDir + PW > canvas.width - 8) return false;

    // ---- Esquerda: sobrevivência ----
    const tempVal = Math.max(0, Math.min(100, player.temp || 0));
    const corTemp = tempVal < 40 ? "#74b9ff" : (tempVal < 70 ? "#55efc4" : (tempVal < 88 ? "#fdcb6e" : "#ff7675"));
    painelLateral(xEsq, topo, PW, 224, t("ui.inventory.survival"), "#2ecc71");
    desenharStatLateral(xEsq, PW, topo, t("ui.hud.health"), "#e74c3c", player.hp, player.maxHp || 100, 0);
    desenharStatLateral(xEsq, PW, topo, t("ui.hud.hunger"), "#ff9800", player.food, player.maxFood || 100, 1);
    desenharStatLateral(xEsq, PW, topo, t("ui.hud.stamina"), player.exhausted ? "#95a5a6" : "#f1c40f", player.stamina, player.maxStamina || 100, 2);
    desenharStatLateral(xEsq, PW, topo, t("ui.hud.temperature"), corTemp, tempVal, 100, 3);

    // ---- Direita: recursos com ícones cacheados ----
    const hD = 48 + RES_INFO.length * 34 + 6;
    painelLateral(xDir, topo, PW, hD, t("ui.inventory.resources"), "#f1c40f");
    for (let i = 0; i < RES_INFO.length; i++) {
        const r = RES_INFO[i];
        const yy = topo + 52 + i * 34;
        const n = player[r.k] || 0;
        const porSlot = r.k === "feather" ? (LIMITES.penas || 100) : (LIMITES.recursos || 50);
        const fracaoSlot = n === 0 ? 0 : (((n - 1) % porSlot) + 1) / porSlot;
        drawResIconCached(r.k, xDir + 13, yy, 18);
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left"; ctx.fillStyle = "#dfe9f3"; ctx.font = "bold 13px 'Segoe UI', Arial";
        const nKey = "items." + r.k;
        const nTrad = t(nKey);
        ctx.fillText(nTrad !== nKey ? nTrad : r.nome, xDir + 38, yy + 14);
        if (_invResV[i] !== n) {
            _invResV[i] = n;
            _invResTxt[i] = String(n);
        }
        ctx.textAlign = "right"; ctx.fillStyle = n > 0 ? "#fff" : "#7f8c8d";
        ctx.fillText(_invResTxt[i], xDir + PW - 14, yy + 14);
        barraStatus(xDir + 38, yy + 20, PW - 52, 5, fracaoSlot, r.cor);
    }
    return true;
}

function desenharBotaoDividir(ptr) {
    const sb = getSplitBtnRect();
    if (!sb) return;
    const itemMao = player.draggingItem;
    const podeDividirMao = Boolean(itemMao && itemMao.count > 1);
    const desabilitado = Boolean(itemMao && !podeDividirMao);
    const gpFocado = gpFocus.ativo && gpFocus.invZone === "split";
    const hover = gpFocado || (!gpFocus.ativo && ptr.x >= sb.x && ptr.x <= sb.x + sb.w && ptr.y >= sb.y && ptr.y <= sb.y + sb.h);

    let bg = hover ? "rgba(26, 56, 78, 0.94)" : "rgba(14, 28, 44, 0.88)";
    let borda = hover ? "#00e5ff" : "rgba(0, 229, 255, 0.55)";
    let corTxt = "#dff8ff";

    if (_splitMode) {
        bg = "rgba(0, 128, 152, 0.90)";
        borda = "#7ceeff";
        corTxt = "#ffffff";
    } else if (desabilitado) {
        bg = "rgba(20, 24, 30, 0.72)";
        borda = "rgba(255, 255, 255, 0.16)";
        corTxt = "#6e7c8c";
    }
    if (gpFocado) {
        borda = "#f1c40f";
    }

    ctx.fillStyle = bg;
    rrect(sb.x, sb.y, sb.w, sb.h, 11);
    ctx.fill();
    ctx.strokeStyle = borda;
    ctx.lineWidth = gpFocado ? 3.2 : (_splitMode ? 2.4 : 1.8);
    ctx.stroke();

    // Ícone vetorial de dividir (duas metades com seta/linha divisória)
    const ix = sb.x + 18, iy = sb.y + sb.h * 0.5;
    ctx.fillStyle = desabilitado ? "#6e7c8c" : "#00e5ff";
    ctx.fillRect(ix - 8, iy - 6, 6, 12);
    ctx.fillRect(ix + 2, iy - 6, 6, 12);
    ctx.strokeStyle = desabilitado ? "#4a5562" : "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ix, iy - 9);
    ctx.lineTo(ix, iy + 9);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = corTxt;
    const lbl = _splitMode ? t("ui.inventory.splitPicking") : t("ui.inventory.splitHalf");
    ctx.font = _splitMode ? "bold 11px 'Segoe UI', Arial" : "bold 13px 'Segoe UI', Arial";
    ctx.fillText(lbl, sb.x + sb.w * 0.5 + 10, iy + 0.5, sb.w - 36);

    if (gpFocus.ativo) {
        ctx.textAlign = "right";
        ctx.fillStyle = "#f1c40f";
        ctx.font = "bold 10px 'Segoe UI', Arial";
        ctx.fillText("L1", sb.x + sb.w - 8, iy + 0.5);
    }

    // Cartão compacto do item atualmente segurado (útil em mobile, gamepad e PC)
    if (itemMao) {
        const cx = sb.x, cy = sb.y + sb.h + 10, cw = sb.w, ch = 56;
        if (cy + ch < canvas.height - 108) {
            ctx.fillStyle = "rgba(12, 20, 32, 0.88)";
            rrect(cx, cy, cw, ch, 11); ctx.fill();
            ctx.strokeStyle = "#f1c40f"; ctx.lineWidth = 1.6; ctx.stroke();
            drawCraftItemCached(itemMao.id, cx + 28, cy + ch * 0.5, 0.62);
            ctx.textAlign = "left";
            ctx.textBaseline = "alphabetic";
            ctx.fillStyle = "#f1c40f";
            ctx.font = "bold 10px 'Segoe UI', Arial";
            ctx.fillText(t("ui.inventory.holding"), cx + 52, cy + 19);
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 12px 'Segoe UI', Arial";
            const nomeMao = nomeDoItem(itemMao.id);
            ctx.fillText(nomeMao, cx + 52, cy + 37, cw - 60);
            if (itemMao.count > 1) {
                ctx.textAlign = "right";
                ctx.fillStyle = "#2ecc71";
                ctx.font = "bold 13px Arial";
                ctx.fillText("x" + itemMao.count, cx + cw - 10, cy + 20);
            }
        }
    }
    ctx.textBaseline = "alphabetic";
}

export function drawFullscreenInventory() {
    if (!state.inventoryOpen) return;
    const ptr = ponteiro();
    const langAtual = getLanguage();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    fundoDeMenu();

    const centerX = canvas.width * 0.5;
    const isWindowed = canvas.height < 750;
    const L = getInvLayout();
    const slotSize = L.S;
    const gap = L.g;
    const gridStartY = L.backY;
    const startX_M = centerX - (5 * (slotSize + gap)) * 0.5;
    const gridW = 5 * (slotSize + gap) - gap;

    // TÍTULO
    if (!L.chestOn) {
        tituloDeMenu(t("ui.inventory.title"), isMobile ? null : t("ui.inventory.help"), isWindowed);
    }

    // Moldura da grade principal (4x5 - slots 7 ao 26)
    const topoPainel = L.chestOn ? gridStartY - 8 : gridStartY - 14;
    const altPainel = 4 * (slotSize + gap) - gap + (L.chestOn ? 8 : 14) + 12;
    ctx.fillStyle = "rgba(12, 20, 32, 0.78)";
    rrect(startX_M - 16, topoPainel, gridW + 32, altPainel, 16); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.8; ctx.stroke();

    // Grade (slots 7 ao 26)
    for (let i = 0; i < 20; i++) {
        const idx = i + 7;
        const x = startX_M + (i % 5) * (slotSize + gap);
        const y = gridStartY + Math.floor(i / 5) * (slotSize + gap);
        desenharCaixaSlot(x, y, slotSize, idx);
    }

    // Contador de espaço usado na grade (Zero string por frame)
    {
        let usados = 0;
        for (let i = 7; i < 27; i++) if (player.slots[i]) usados++;
        const yc = topoPainel + altPainel + 16;
        if (yc < canvas.height - 112) {
            if (_invSpaceCache.lang !== langAtual || _invSpaceCache.usados !== usados) {
                _invSpaceCache.lang = langAtual;
                _invSpaceCache.usados = usados;
                _invSpaceCache.txt = t("ui.inventory.space") + ": " + usados + " / 20";
            }
            ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
            ctx.font = "bold 12px 'Segoe UI', Arial";
            ctx.fillStyle = usados >= 20 ? "#ff6b6b" : "#9fb3c8";
            ctx.fillText(_invSpaceCache.txt, startX_M + gridW + 16, yc);
            ctx.textAlign = "left"; ctx.fillStyle = "#6f8296";
            ctx.fillText(t("ui.inventory.closeKey"), startX_M - 16, yc);
        }
    }

    // Painel do baú / sacola / lápide
    if (L.chestOn) desenharPainelBau(L, startX_M, centerX);

    // Painéis laterais (status do jogador + recursos)
    desenharPaineisLaterais(L, startX_M, gridW, L.chestOn ? L.chestY - 34 : topoPainel);

    // Botão DIVIDIR 1/2
    desenharBotaoDividir(ptr);

    const hbInv = getHotbarLayout();
    const hotY = hbInv.y;
    if (hotY - 8 > topoPainel + altPainel + 6) {
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#9fb3c8"; ctx.font = "bold 12px 'Segoe UI', Arial";
        ctx.fillText(t("ui.inventory.hotbar"), centerX, hotY - 8);
    }

    // Centro do slot focado no Gamepad
    let gpFocusPtr = null;
    if (gpFocus.ativo) {
        if (gpFocus.invZone === "drop") {
            gpFocusPtr = { x: canvas.width - 107, y: 47 };
        } else if (gpFocus.invZone === "split") {
            const sb = getSplitBtnRect();
            if (sb) gpFocusPtr = { x: sb.x + sb.w * 0.5, y: sb.y + sb.h * 0.5 };
        } else if (gpFocus.invZone === "chest" && L.chestOn) {
            const ci = gpFocus.invIndex;
            gpFocusPtr = {
                x: startX_M + (ci % 5) * (slotSize + gap) + slotSize * 0.5,
                y: L.chestY + Math.floor(ci / 5) * (slotSize + gap) + slotSize * 0.5
            };
        } else if (gpFocus.invZone === "bag") {
            const bi = gpFocus.invIndex - 7;
            gpFocusPtr = {
                x: startX_M + (bi % 5) * (slotSize + gap) + slotSize * 0.5,
                y: gridStartY + Math.floor(bi / 5) * (slotSize + gap) + slotSize * 0.5
            };
        } else if (gpFocus.invZone === "hotbar") {
            gpFocusPtr = {
                x: hbInv.startX + gpFocus.invIndex * (hbInv.slotSize + hbInv.gap) + hbInv.slotSize * 0.5,
                y: hbInv.y + hbInv.slotSize * 0.5
            };
        }
    }

    // Item sendo arrastado com ícone cacheado
    if (player.draggingItem && (!isMobile || gpFocus.ativo)) {
        const dragP = gpFocusPtr || ptr;
        ctx.globalAlpha = 0.88;
        drawCraftItemCached(player.draggingItem.id, dragP.x, dragP.y - (gpFocusPtr ? 14 : 0), 1.08);
        ctx.globalAlpha = 1.0;
    }

    if (isMobile) botaoFecharMobile();

    if (player.draggingItem) {
        const dropFocado = gpFocus.ativo && gpFocus.invZone === "drop";
        ctx.fillStyle = "#e67e22";
        rrect(canvas.width - 196, 18, 178, 58, 14); ctx.fill();
        ctx.strokeStyle = dropFocado ? "#f1c40f" : "rgba(255,255,255,0.8)";
        ctx.lineWidth = dropFocado ? 4 : 2.2;
        ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(t("ui.mobile.dropGround"), canvas.width - 107, 47);
    }

    // --- DICA DO ITEM (Zero GC) ---
    if (!isMobile || gpFocus.ativo) {
        let itemHover = null;
        if (gpFocus.ativo) {
            if (gpFocus.invZone === "chest" && L.chestOn) itemHover = state.activeChest.slots[gpFocus.invIndex];
            else if (gpFocus.invZone === "bag" || gpFocus.invZone === "hotbar") itemHover = player.slots[gpFocus.invIndex];
            if (gpFocusPtr) {
                _invTipPtr.x = gpFocusPtr.x + 18;
                _invTipPtr.y = gpFocusPtr.y - 12;
            }
        } else {
            for (let i = 0; i < 27; i++) {
                let sx, sy, ss;
                if (i < 7) {
                    sx = hbInv.startX + i * (hbInv.slotSize + hbInv.gap);
                    sy = hbInv.y; ss = hbInv.slotSize;
                } else {
                    const idx = i - 7;
                    sx = startX_M + (idx % 5) * (slotSize + gap);
                    sy = gridStartY + Math.floor(idx / 5) * (slotSize + gap); ss = slotSize;
                }
                if (ptr.x >= sx && ptr.x <= sx + ss && ptr.y >= sy && ptr.y <= sy + ss) itemHover = player.slots[i];
            }
            if (L.chestOn) {
                for (let ci = 0; ci < (L.chestLen || 10); ci++) {
                    const cx = startX_M + (ci % 5) * (slotSize + gap);
                    const cy = L.chestY + Math.floor(ci / 5) * (slotSize + gap);
                    if (ptr.x >= cx && ptr.x <= cx + slotSize && ptr.y >= cy && ptr.y <= cy + slotSize) itemHover = state.activeChest.slots[ci];
                }
            }
        }
        if (itemHover && !player.draggingItem) {
            const max = getLimiteItem(itemHover.id);
            const tier = corDoTier(itemHover.id);
            const catKey = categoriaDe(itemHover.id);
            const cat = CATEGORIAS[catKey];
            const catNome = t("ui.category." + catKey) || cat.nome;
            _invTipExtraView.length = 0;
            if (itemHover.count > 1 || max > 1) {
                const row = _invTipExtraPool[0];
                row.resId = null; row.cor = null;
                row.esq = t("ui.inventory.quantity");
                if (row._cnt !== itemHover.count || row._max !== max) {
                    row._cnt = itemHover.count;
                    row._max = max;
                    row.dir = max > 1 ? (itemHover.count + " / " + max) : String(itemHover.count);
                }
                row.corDir = "#ffffff";
                _invTipExtraView.push(row);
            }
            const descTrad = t("descriptions." + itemHover.id);
            const descFinal = descTrad !== ("descriptions." + itemHover.id) ? descTrad : (DESCRICOES[itemHover.id] || "");
            desenharCaixaDica(gpFocus.ativo ? _invTipPtr : ptr, nomeDoItem(itemHover.id), recipes[itemHover.id] ? catNome : "", tier || cat.cor, descFinal, _invTipExtraView);
        }
    }
    drawCursorGamepad();
    ctx.restore();
}
function desenharCaixaSlot(x, y, size, index) {
    let item = player.slots[index];
    const isSelected = (player.draggingSourceIndex === index);
    if (isSelected && !item && player.draggingItem) item = player.draggingItem;
    const gpFocado = gpFocus.ativo && ((gpFocus.invZone === "bag" && index >= 7) || (gpFocus.invZone === "hotbar" && index < 7)) && gpFocus.invIndex === index;
    const p = ponteiro();
    const hover = gpFocado || (!gpFocus.ativo && p.x > x && p.x < x + size && p.y > y && p.y < y + size);
    const active = (index === state.activeSlot && index < 7);
    desenharSlotGenerico(x, y, size, item, { estilo: "mochila", hover, gpFocus: gpFocado, active, selected: isSelected });
}
const _craftMetrics = { startY: 122, cardW: 220, cardH: 110, gap: 15, s: 1, margemEsq: 0, totalMenuWidth: 925, tabY: 76, tabH: 34, titleY: 60, isWindowed: false };
const _craftPosPool = Array.from({ length: 12 }, () => ({ x: 0, y: 0, w: 0, h: 0, s: 1 }));
const _craftTabRects = Array.from({ length: 4 }, () => ({ x: 0, y: 0, w: 0, h: 0 }));

function getCraftMetrics() {
    const cw = canvas.width, ch = canvas.height;
    const isWindowed = ch < 750;
    const startY = isMobile ? 120 : (isWindowed ? 102 : 124);
    const rows = 3;
    const folgaBaixo = isMobile ? 76 : 152;
    const folgaDir = isMobile ? 132 : 160;
    const alturaDisp = Math.max(240, ch - startY - folgaBaixo);
    const larguraDisp = Math.max(360, cw - folgaDir - 28);
    const alturaBase = rows * UI_CRAFT.cardH + (rows - 1) * UI_CRAFT.gap;
    const larguraBase = UI_CRAFT.cols * UI_CRAFT.cardW + (UI_CRAFT.cols - 1) * UI_CRAFT.gap;
    let scale = Math.min(
        isMobile ? 1.02 : 1.05,
        alturaDisp / Math.max(1, alturaBase),
        larguraDisp / Math.max(1, larguraBase)
    );
    if (isWindowed && !isMobile) scale = Math.min(scale, 0.90);
    scale = Math.max(0.58, scale);

    const cardW = UI_CRAFT.cardW * scale;
    const cardH = UI_CRAFT.cardH * scale;
    const gap = UI_CRAFT.gap * scale;
    const totalMenuWidth = (UI_CRAFT.cols * (cardW + gap)) - gap;
    const margemEsq = isMobile ? Math.max(14, (cw - 116 - totalMenuWidth) / 2) : (cw - totalMenuWidth) / 2;

    _craftMetrics.isWindowed = isWindowed;
    _craftMetrics.startY = startY;
    _craftMetrics.cardW = cardW;
    _craftMetrics.cardH = cardH;
    _craftMetrics.gap = gap;
    _craftMetrics.s = scale;
    _craftMetrics.margemEsq = margemEsq;
    _craftMetrics.totalMenuWidth = totalMenuWidth;
    _craftMetrics.titleY = isMobile ? 46 : (isWindowed ? 44 : 58);
    _craftMetrics.tabH = isMobile ? 30 : (isWindowed ? 31 : 35);
    _craftMetrics.tabY = isMobile ? 82 : (isWindowed ? 59 : 76);

    const totalPages = CRAFT_PAGE_RECIPES.length;
    const tabGap = Math.max(6, Math.round(8 * scale));
    const tabW = (totalMenuWidth - tabGap * (totalPages - 1)) / totalPages;
    for (let p = 0; p < totalPages; p++) {
        const tr = _craftTabRects[p];
        tr.x = margemEsq + p * (tabW + tabGap);
        tr.y = _craftMetrics.tabY;
        tr.w = tabW;
        tr.h = _craftMetrics.tabH;
    }
    return _craftMetrics;
}

export function getCraftItemPos(index) {
    const m = getCraftMetrics();
    const col = index % UI_CRAFT.cols;
    const row = Math.floor(index / UI_CRAFT.cols);
    const out = _craftPosPool[index] || { x: 0, y: 0, w: 0, h: 0, s: 1 };
    out.x = m.margemEsq + col * (m.cardW + m.gap);
    out.y = m.startY + row * (m.cardH + m.gap);
    out.w = m.cardW;
    out.h = m.cardH;
    out.s = m.s;
    return out;
}
export function checkCraftClick(mx, my) {
    if (!state.craftingOpen) return;
    getAudioContext();
    getCraftMetrics();

    const totalPages = getCraftTotalPages();
    for (let p = 0; p < totalPages; p++) {
        const tr = _craftTabRects[p];
        if (mx >= tr.x && mx <= tr.x + tr.w && my >= tr.y && my <= tr.y + tr.h) {
            if (state.craftPage !== p) {
                state.craftPage = p;
                gpFocus.craftIdx = 0;
                tocarSom(SONS.selecionar);
            }
            return;
        }
    }

    // Clique na seta de mudar de pagina ajustado para Mobile e PC
    const arrowX = canvas.width - (isMobile ? 58 : 80);
    const arrowY = canvas.height / 2;
    const arrowRadius = isMobile ? 60 : 45;
    if (Math.hypot(mx - arrowX, my - arrowY) <= arrowRadius) {
        state.craftPage = (state.craftPage + 1) % totalPages;
        gpFocus.craftIdx = 0;
        tocarSom(SONS.selecionar);
        return;
    }

    const displayKeys = getDisplayRecipes();
    for (let i = 0; i < displayKeys.length; i++) {
        const pos = getCraftItemPos(i);
        if (mx >= pos.x && mx <= pos.x + pos.w && my >= pos.y && my <= pos.y + pos.h) {
            tryCraft(displayKeys[i]);
            return;
        }
    }
}
// Auxiliar para saber se pode comprar (usado no visual)
function checkResources(key) {
    const r = recipes[key];
    if ((r.wood || 0) > player.wood) return false;
    if ((r.stone || 0) > player.stone) return false;
    if ((r.coal || 0) > player.coal) return false;
    if ((r.sticks || 0) > player.sticks) return false;
    if ((r.feather || 0) > player.feather) return false;
    if ((r.jaguar_pelt || 0) > player.jaguar_pelt) return false;
    if ((r.iron || 0) > player.iron) return false;
    if ((r.gold || 0) > player.gold) return false;
    if ((r.diamond || 0) > player.diamond) return false;
    return true;
}
export function tryCraft(id) {
  const r = recipes[id];
  if (!r) return;
  devolverItemArrastado();

  // Verificação de Recursos
  const canCraft = checkResources(id);
  if (canCraft) {
    const itemAdicionado = (id === "wood_convert") ? "wood" : id;
    const qtdAdicionada = r.yield || 1;
    const backupSlots = player.slots.map(s => s ? { ...s } : null);

    if (r.wood) gastarDoInventario("wood", r.wood);
    if (r.stone) gastarDoInventario("stone", r.stone);
    if (r.coal) gastarDoInventario("coal", r.coal);
    if (r.sticks) gastarDoInventario("sticks", r.sticks);
    if (r.feather) gastarDoInventario("feather", r.feather);
    if (r.jaguar_pelt) gastarDoInventario("jaguar_pelt", r.jaguar_pelt);
    if (r.iron) gastarDoInventario("iron", r.iron);
    if (r.gold) gastarDoInventario("gold", r.gold);
    if (r.diamond) gastarDoInventario("diamond", r.diamond);

    const sucesso = adicionarAoInventario(itemAdicionado, qtdAdicionada);

    if (sucesso) {
      tocarSom(SONS.compra);
      efeitoCraft = { key: id, t: Date.now(), ok: true, motivo: "" };
      state._craftCount = (state._craftCount || 0) + 1;
      if ((id === "campfire" || id === "campfire_coal") && !state._starterLightChoice) {
        state._starterLightChoice = "campfire";
      } else if (id === "torch" && !state._starterLightChoice) {
        state._starterLightChoice = "torch";
      }
      sincronizarRecursosDaMochila();

      const itemNaMao = player.slots[state.activeSlot];
      player.weapon = getWeaponIndexFromKey(itemNaMao ? itemNaMao.id : "hand");

      if (id.startsWith("repair_hammer")) triggerFirstTimeTip("firstHammer", (m) => hintSystem.show(m, "tip"));
      else if (id === "base_marker") triggerFirstTimeTip("firstMarker", (m) => hintSystem.show(m, "tip"));
      else if (id === "winter_coat") triggerFirstTimeTip("firstCoat", (m) => hintSystem.show(m, "tip"));
      else if (id === "bow") triggerFirstTimeTip("firstBow", (m) => hintSystem.show(m, "tip"));
      else if (id === "cabin") triggerFirstTimeTip("firstCabin", (m) => hintSystem.show(m, "tip"));
      else if (id === "fishing_rod") triggerFirstTimeTip("firstRod", (m) => hintSystem.show(m, "tip"));
    } else {
      player.slots = backupSlots;
      sincronizarRecursosDaMochila();
      tocarInventarioCheio();
      efeitoCraft = { key: id, t: Date.now(), ok: false, motivo: t("ui.craft.inventoryFull") };
    }
  } else {
    tocarSom(SONS.erro);
    efeitoCraft = { key: id, t: Date.now(), ok: false, motivo: t("ui.craft.missingResource") };
  }
}
export function devolverItemArrastado() {
    if (player.draggingItem !== null) {
        // Item que veio de um baú volta para o baú (slot de origem, ou qualquer slot livre dele)
        if (player.draggingFromChest && player.draggingFromChest.alive) {
            const bauOrigem = player.draggingFromChest;
            const iOrigem = player.draggingSourceChestIndex;
            if (iOrigem !== null && bauOrigem.slots[iOrigem] === null) {
                bauOrigem.slots[iOrigem] = player.draggingItem;
            } else {
                const livre = bauOrigem.slots.indexOf(null);
                if (livre !== -1) bauOrigem.slots[livre] = player.draggingItem;
                else adicionarAoInventario(player.draggingItem.id, player.draggingItem.count);
            }
            if ((bauOrigem.type === "chest" || bauOrigem.type === "loot_bag" || bauOrigem.type === "gravestone") && bauOrigem.id) enviarBauAtualizado(bauOrigem.id, bauOrigem.slots);
        }
        // Se o slot de onde saiu estiver livre, devolve para ele:
        else if (player.draggingSourceIndex !== null && player.slots[player.draggingSourceIndex] === null) {
            player.slots[player.draggingSourceIndex] = player.draggingItem;
        } else {
            // Guarda na mochila (ou devolve ao baú aberto caso tenha sido dividido e a mochila esteja lotada):
            const sobrou = !adicionarAoInventario(player.draggingItem.id, player.draggingItem.count);
            if (sobrou && state.activeChest && state.activeChest.alive) {
                const livre = state.activeChest.slots.indexOf(null);
                if (livre !== -1) {
                    state.activeChest.slots[livre] = player.draggingItem;
                    if (state.activeChest.id) enviarBauAtualizado(state.activeChest.id, state.activeChest.slots);
                }
            }
        }
        player.draggingItem = null;
        player.draggingSourceIndex = null;
        player.draggingFromChest = null;
        player.draggingSourceChestIndex = null;
        sincronizarRecursosDaMochila();
    }
}
export function handleSlotMovement(index) {
    player.draggingFromChest = null; // qualquer interação com a mochila/hotbar encerra a "origem baú"
    player.draggingSourceChestIndex = null;
    // 1. MÃO ESTÁ VAZIA: pega o item do slot
    if (player.draggingItem === null) {
        if (player.slots[index] !== null) {
            player.draggingItem = player.slots[index];
            player.draggingSourceIndex = index;
            player._dragMovedFrom = index;
            player.slots[index] = null; // Retira do slot para a mão
            if (index < 7) {
                player.weapon = 0;
            }
            sincronizarRecursosDaMochila();
            tocarSom(SONS.selecionar);
        }
        return;
    }

    // 2. MÃO JÁ TEM UM ITEM: tentando interagir com o slot clicado
    const itemNaMao = player.draggingItem;
    const itemNoSlot = player.slots[index];
    const maxStack = getLimiteItem(itemNaMao.id);
    const moveuParaOutroSlot = player._dragMovedFrom !== undefined && player._dragMovedFrom !== index;

    // A) O slot clicado está VAZIO: solta o item lá
    if (itemNoSlot === null) {
        player.slots[index] = itemNaMao;
        player.draggingItem = null;
        player.draggingSourceIndex = null;
        if (moveuParaOutroSlot) state._movedInvItem = true;
        tocarSom(SONS.selecionar);
    }
    // B) O slot tem o MESMO ITEM: tenta juntar/agrupar as quantidades
    else if (itemNoSlot.id === itemNaMao.id && maxStack > 1) {
        let espaco = maxStack - itemNoSlot.count;
        let transferir = Math.min(espaco, itemNaMao.count);
        itemNoSlot.count += transferir;
        itemNaMao.count -= transferir;

        if (itemNaMao.count <= 0) {
            player.draggingItem = null;
            player.draggingSourceIndex = null;
        }
        if (moveuParaOutroSlot && transferir > 0) state._movedInvItem = true;
        tocarSom(SONS.selecionar);
    }
    // C) O slot tem um ITEM DIFERENTE: faz a TROCA (Swap) sem apagar nada!
    else {
        player.slots[index] = itemNaMao;    // O item da mão vai para o slot
        player.draggingItem = itemNoSlot;   // O item que estava no slot vai para a mão
        player.draggingSourceIndex = index; // Atualiza a origem
        if (moveuParaOutroSlot) state._movedInvItem = true;
        tocarSom(SONS.selecionar);
    }

    // Se a movimentação envolveu a Hotbar (slots de 0 a 6), atualiza a arma na mão
    if (index < 7 || (player.draggingSourceIndex !== null && player.draggingSourceIndex < 7)) {
        const itemAtivo = player.slots[state.activeSlot];
        player.weapon = getWeaponIndexFromKey(itemAtivo ? itemAtivo.id : "hand");
    }
    sincronizarRecursosDaMochila();
}
export function fecharInventario() {
    const bauFechado = state.activeChest;
    const tinhaBau = Boolean(bauFechado && bauFechado.type === "chest");
    _splitMode = false;
    if (state.inventoryOpen) {
        devolverItemArrastado();
        state.inventoryOpen = false;
    }
    state.activeChest = null;
    if (bauFechado && bauFechado.id && state.isMultiplayer) enviarFecharBau(bauFechado.id);
    if (tinhaBau) tocarSom(SONS.bau_fechar);
}
const _craftNomeCache = new Map();
const _craftTabTxtCache = Array.from({ length: 4 }, () => ({ lang: null, mob: null, w: 0, txt: "", fs: 12 }));
const _craftStatusCache = { lang: null, pronta: "", falta: "", gratis: "", wPronta: 0, wFalta: 0 };
const _craftResBarVal = new Int32Array(RES_INFO.length).fill(-1);
const _craftResBarTxt = new Array(RES_INFO.length).fill("0");
const _craftTipExtraPool = Array.from({ length: 12 }, () => ({ resId: null, cor: null, esq: "", dir: "", corDir: "" }));
const _craftTipExtraView = [];
const _craftTipPtr = { x: 0, y: 0 };

export function drawCraftingMenu() {
    if (!state.craftingOpen) return;
    const agora = Date.now();
    const langAtual = getLanguage();
    const ptr = ponteiro();
    const m = getCraftMetrics();
    const isWindowed = m.isWindowed;
    const totalPages = getCraftTotalPages();

    if (_craftStatusCache.lang !== langAtual) {
        _craftStatusCache.lang = langAtual;
        _craftStatusCache.pronta = t("ui.craft.ready");
        _craftStatusCache.falta = t("ui.craft.missing");
        _craftStatusCache.gratis = t("ui.craft.free");
        ctx.font = "bold 9px 'Segoe UI', Arial";
        _craftStatusCache.wPronta = ctx.measureText(_craftStatusCache.pronta).width;
        _craftStatusCache.wFalta = ctx.measureText(_craftStatusCache.falta).width;
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    fundoDeMenu();

    // Título limpo (sem shadowBlur)
    const titleX = (isMobile && canvas.width < 860) ? (184 + (canvas.width - 184) * 0.5) : canvas.width * 0.5;
    const titleFs = isMobile ? 26 : (isWindowed ? 32 : 40);
    const titleStr = t("ui.craft.title");
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `bold ${titleFs}px 'Arial Black', Arial`;
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillText(titleStr, titleX, m.titleY + 2);
    ctx.fillStyle = "#2ecc71";
    ctx.fillText(titleStr, titleX, m.titleY);

    // Abas clicáveis das 4 páginas no topo
    const listaPaginas = t(isMobile ? "ui.craft.pagesMobile" : "ui.craft.pagesDesktop");
    for (let p = 0; p < totalPages; p++) {
        const tr = _craftTabRects[p];
        const ativa = state.craftPage === p;
        const hoverTab = !gpFocus.ativo && ptr.x >= tr.x && ptr.x <= tr.x + tr.w && ptr.y >= tr.y && ptr.y <= tr.y + tr.h;
        ctx.fillStyle = ativa ? "rgba(22, 62, 42, 0.92)" : (hoverTab ? "rgba(22, 36, 52, 0.90)" : "rgba(12, 20, 32, 0.82)");
        rrect(tr.x, tr.y, tr.w, tr.h, 8);
        ctx.fill();
        ctx.strokeStyle = ativa ? "#2ecc71" : (hoverTab ? "rgba(46, 204, 113, 0.65)" : "rgba(255, 255, 255, 0.14)");
        ctx.lineWidth = ativa ? 2 : 1.2;
        ctx.stroke();

        if (ativa) {
            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(tr.x + 10, tr.y + tr.h - 3, tr.w - 20, 3);
        }

        const tc = _craftTabTxtCache[p];
        const trW = Math.round(tr.w);
        if (tc.lang !== langAtual || tc.mob !== isMobile || tc.w !== trW) {
            const nomePag = (Array.isArray(listaPaginas) && listaPaginas[p]) ? listaPaginas[p] : "";
            tc.lang = langAtual;
            tc.mob = isMobile;
            tc.w = trW;
            tc.txt = (p + 1) + " · " + nomePag;
            let fs = isMobile ? 11.5 : 12;
            ctx.font = `bold ${fs}px 'Segoe UI', Arial`;
            const maxTW = tr.w - 14;
            while (ctx.measureText(tc.txt).width > maxTW && fs > 8) {
                fs -= 0.5;
                ctx.font = `bold ${fs}px 'Segoe UI', Arial`;
            }
            tc.fs = fs;
        } else {
            ctx.font = `bold ${tc.fs}px 'Segoe UI', Arial`;
        }
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = ativa ? "#ffffff" : (hoverTab ? "#dfe9f3" : "#8fa4ba");
        ctx.fillText(tc.txt, tr.x + tr.w * 0.5, tr.y + tr.h * 0.5 + (ativa ? -0.5 : 0.5));
    }

    const displayKeys = getDisplayRecipes();
    let hoverKey = null;
    let hoverX = 0, hoverY = 0, hoverW = 0;
    let gridBottom = 0;

    for (let i = 0; i < displayKeys.length; i++) {
        const key = displayKeys[i];
        const item = recipes[key];
        if (!item) continue;
        const pos = getCraftItemPos(i);
        const s = pos.s;
        const canAfford = checkResources(key);
        const catKey = categoriaDe(key);
        const cat = CATEGORIAS[catKey];
        const catNome = t("ui.category." + catKey) || cat.nome;
        const gpFocado = gpFocus.ativo && gpFocus.craftIdx === i;
        const hover = gpFocado || (!gpFocus.ativo && ptr.x >= pos.x && ptr.x <= pos.x + pos.w && ptr.y >= pos.y && ptr.y <= pos.y + pos.h);
        if (hover) {
            hoverKey = key;
            hoverX = pos.x; hoverY = pos.y; hoverW = pos.w;
        }
        if (pos.y + pos.h > gridBottom) gridBottom = pos.y + pos.h;
        const cx = pos.x + pos.w * 0.5;

        // corpo do cartão (sem gradiente e sem shadowBlur)
        ctx.fillStyle = canAfford
            ? (hover ? "rgba(22, 48, 37, 0.94)" : "rgba(14, 30, 26, 0.88)")
            : (hover ? "rgba(42, 22, 26, 0.94)" : "rgba(20, 18, 27, 0.88)");
        ctx.strokeStyle = gpFocado ? "#f1c40f" : (canAfford ? (hover ? "#52f095" : "#2ecc71") : (hover ? "#ff7675" : "rgba(231, 76, 60, 0.72)"));
        ctx.lineWidth = (gpFocado ? 3.8 : (hover ? 3 : 2)) * s;
        rrect(pos.x, pos.y, pos.w, pos.h, 12 * s);
        ctx.fill();
        ctx.stroke();

        // barra de categoria no topo (sem clip)
        ctx.fillStyle = cat.cor;
        ctx.fillRect(pos.x + 12 * s, pos.y + 5 * s, pos.w - 24 * s, 3 * s);

        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left";
        ctx.fillStyle = cat.cor;
        ctx.font = `bold ${Math.round(9 * s)}px 'Segoe UI', Arial`;
        ctx.fillText(catNome, pos.x + 12 * s, pos.y + 20 * s);

        ctx.textAlign = "right";
        ctx.fillStyle = canAfford ? "#2ecc71" : "#ff6b6b";
        const statusTxt = canAfford ? _craftStatusCache.pronta : _craftStatusCache.falta;
        const sw = canAfford ? _craftStatusCache.wPronta : _craftStatusCache.wFalta;
        ctx.fillText(statusTxt, pos.x + pos.w - 12 * s, pos.y + 20 * s);
        ctx.beginPath();
        ctx.arc(pos.x + pos.w - 12 * s - sw * s - 7 * s, pos.y + 17 * s, 3 * s, 0, Math.PI * 2);
        ctx.fill();

        // nome (cacheado para zero measureText por frame)
        const cKey = key + "|" + s.toFixed(2) + "|" + Math.round(pos.w);
        let nc = _craftNomeCache.get(cKey);
        if (!nc || nc.lang !== langAtual) {
            const nomeKey = "items." + key;
            const nomeTrad = t(nomeKey);
            const nome = (nomeTrad !== nomeKey ? nomeTrad : item.name).toUpperCase();
            let fs = 14 * s;
            ctx.font = `bold ${fs}px Arial`;
            while (ctx.measureText(nome).width > pos.w - 16 * s && fs > 8) { fs -= 0.5; ctx.font = `bold ${fs}px Arial`; }
            nc = { lang: langAtual, nome, fs };
            _craftNomeCache.set(cKey, nc);
        } else {
            ctx.font = `bold ${nc.fs}px Arial`;
        }
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff";
        ctx.fillText(nc.nome, cx, pos.y + 38 * s);

        // ícone do item cacheado
        const bob = hover ? Math.sin(agora * 0.006) * 2 * s : 0;
        drawCraftItemCached(key, cx, pos.y + pos.h * 0.5 + 3 * s + bob, s);

        // rendimento (ex.: x3 flechas)
        if ((item.yield || 1) > 1) {
            ctx.textAlign = "right";
            ctx.fillStyle = "#f1c40f";
            ctx.font = `bold ${Math.round(15 * s)}px Arial`;
            ctx.fillText("x" + item.yield, pos.x + pos.w - 14 * s, pos.y + pos.h * 0.5 + 8 * s);
        }

        // custos com ícones cacheados
        const custos = custosDa(key);
        const cy = pos.y + pos.h - 25 * s;
        const iconS = 15 * s;
        if (custos.length === 0) {
            ctx.textAlign = "center";
            ctx.fillStyle = "#2ecc71";
            ctx.font = `bold ${Math.round(11 * s)}px Arial`;
            ctx.fillText(_craftStatusCache.gratis, cx, cy + iconS - 2 * s);
        } else {
            const passo = Math.min(62 * s, (pos.w - 18 * s) / custos.length);
            let costX = cx - (passo * custos.length) * 0.5 + 2 * s;
            ctx.font = `bold ${Math.round(11 * s)}px Arial`;
            ctx.textAlign = "left";
            for (let ci = 0; ci < custos.length; ci++) {
                const c = custos[ci];
                drawResIconCached(c.k, costX, cy - 1 * s, iconS);
                ctx.fillStyle = c.have >= c.need ? "#ffffff" : "#ff5e5e";
                ctx.fillText(c._txt, costX + iconS + 3 * s, cy + iconS - 3 * s);
                costX += passo;
            }
        }

        // feedback visual ao fabricar ou faltar recurso (sem shadowBlur)
        if (efeitoCraft.key === key) {
            const dt = agora - efeitoCraft.t;
            if (dt < 800) {
                const a = 1 - dt / 800;
                ctx.save();
                ctx.globalAlpha = a * 0.28;
                ctx.fillStyle = efeitoCraft.ok ? "#2ecc71" : "#e74c3c";
                rrect(pos.x, pos.y, pos.w, pos.h, 12 * s); ctx.fill();
                ctx.globalAlpha = Math.min(1, a * 1.6);
                ctx.font = `bold ${Math.round(15 * s)}px 'Arial Black', Arial`;
                ctx.textAlign = "center";
                const fTxt = efeitoCraft.ok ? t("ui.craft.crafted") : efeitoCraft.motivo;
                const fy = pos.y + pos.h * 0.5 - dt * 0.04;
                ctx.lineWidth = 3.5;
                ctx.strokeStyle = "rgba(0,0,0,0.85)";
                ctx.strokeText(fTxt, cx, fy);
                ctx.fillStyle = efeitoCraft.ok ? "#2ecc71" : "#ff6b6b";
                ctx.fillText(fTxt, cx, fy);
                ctx.restore();
            }
        }
    }

    if (isMobile) {
        botaoFecharMobile();
    } else {
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#6f8296";
        ctx.font = "bold 12px 'Segoe UI', Arial";
        ctx.fillText(t("ui.craft.closeKey"), canvas.width * 0.5, canvas.height - 14);
    }

    // seta lateral de próxima página (sem shadowBlur)
    const arrowX = canvas.width - (isMobile ? 58 : 80);
    const arrowY = canvas.height * 0.5;
    const arrowR = isMobile ? 44 : 36;
    const hoverSeta = Math.hypot(ptr.x - arrowX, ptr.y - arrowY) <= (isMobile ? 60 : 45);
    ctx.fillStyle = hoverSeta ? "#3ddc84" : "#2ecc71";
    ctx.beginPath(); ctx.arc(arrowX, arrowY, arrowR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = isMobile ? 3 : 2.5; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = `bold ${isMobile ? 34 : 28}px Arial`;
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText(state.craftPage === totalPages - 1 ? "←" : "→", arrowX, arrowY + (isMobile ? 12 : 10));
    for (let p = 0; p < totalPages; p++) {
        const dx = arrowX + (p - (totalPages - 1) * 0.5) * 14;
        ctx.fillStyle = p === state.craftPage ? "#2ecc71" : "rgba(255,255,255,0.3)";
        ctx.beginPath(); ctx.arc(dx, arrowY + arrowR + 18, p === state.craftPage ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    }

    // barra inferior de recursos com ícones cacheados
    if (gridBottom) {
        const maxBarW = Math.max(280, canvas.width - 24);
        const iw = Math.min(84, Math.floor((maxBarW - 20) / RES_INFO.length));
        const bh = isMobile ? 34 : 36;
        const bw = RES_INFO.length * iw + 20;
        const bx = Math.max(8, (canvas.width - bw) * 0.5);
        const by = Math.min(canvas.height - bh - 10, gridBottom + (isMobile ? 14 : (isWindowed ? 14 : 18)));
        const iconS = iw < 64 ? 15 : 18;
        ctx.fillStyle = "rgba(10, 18, 28, 0.86)";
        rrect(bx, by, bw, bh, bh * 0.5); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.font = `bold ${iw < 64 ? 11 : 13}px 'Segoe UI', Arial`;
        for (let i = 0; i < RES_INFO.length; i++) {
            const r = RES_INFO[i];
            const val = player[r.k] || 0;
            if (_craftResBarVal[i] !== val) {
                _craftResBarVal[i] = val;
                _craftResBarTxt[i] = String(val);
            }
            const ix = bx + 12 + i * iw;
            drawResIconCached(r.k, ix, by + bh * 0.5 - iconS * 0.5, iconS);
            ctx.fillStyle = val > 0 ? "#ffffff" : "#7f8c8d";
            ctx.fillText(_craftResBarTxt[i], ix + iconS + 4, by + bh * 0.5 + 1);
        }
    }

    // dica detalhada da receita sob o cursor (Zero GC)
    if ((!isMobile || gpFocus.ativo) && hoverKey) {
        const item = recipes[hoverKey];
        const catKey = categoriaDe(hoverKey);
        const cat = CATEGORIAS[catKey];
        const catNome = t("ui.category." + catKey) || cat.nome;
        const custos = custosDa(hoverKey);
        _craftTipExtraView.length = 0;
        let poolIdx = 0;
        for (let ci = 0; ci < custos.length; ci++) {
            const c = custos[ci];
            const nKey = "items." + c.k;
            const nTrad = t(nKey);
            const row = _craftTipExtraPool[poolIdx++];
            row.resId = c.k;
            row.cor = c.cor;
            row.esq = nTrad !== nKey ? nTrad : c.nome;
            row.dir = c._txt;
            row.corDir = c.have >= c.need ? "#2ecc71" : "#ff6b6b";
            _craftTipExtraView.push(row);
        }
        if (custos.length === 0) {
            const row = _craftTipExtraPool[poolIdx++];
            row.resId = null; row.cor = null;
            row.esq = t("ui.craft.cost");
            row.dir = t("ui.craft.freeCost");
            row.corDir = "#2ecc71";
            _craftTipExtraView.push(row);
        }
        if ((item.yield || 1) > 1) {
            const row = _craftTipExtraPool[poolIdx++];
            row.resId = null; row.cor = null;
            row.esq = t("ui.craft.yields");
            row.dir = "x" + item.yield;
            row.corDir = "#f1c40f";
            _craftTipExtraView.push(row);
        }
        const nItemKey = "items." + hoverKey;
        const nItemTrad = t(nItemKey);
        const nItemFinal = nItemTrad !== nItemKey ? nItemTrad : item.name;
        const descTrad = t("descriptions." + hoverKey);
        const descFinal = descTrad !== ("descriptions." + hoverKey) ? descTrad : (DESCRICOES[hoverKey] || "");
        if (gpFocus.ativo) {
            _craftTipPtr.x = hoverX + hoverW + 8;
            _craftTipPtr.y = hoverY;
            desenharCaixaDica(_craftTipPtr, nItemFinal, catNome, cat.cor, descFinal, _craftTipExtraView);
        } else {
            desenharCaixaDica(ptr, nItemFinal, catNome, cat.cor, descFinal, _craftTipExtraView);
        }
    }

    drawCursorGamepad();
    ctx.restore();
}
window.renascerNaCama = renascerNaCama;
