// 📋 MENUS: manual, configurações, crafting, inventário, baú, sacola, seletor de cor e tela de morte

import { SONS, atualizarVolumesAudio, getAudioContext, tocarSom } from '../audio/sounds.js';
import { MAP } from '../core/constants.js';
import { LIMITES, getLimiteItem, recipes } from '../data/recipes.js';
import { getWeaponIndexFromKey } from '../data/weapons.js';
import { drawItemPreview } from './drawings.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { iniciarMusicaProcedural, pararMusicaProcedural } from '../audio/music.js';
import { createParticles } from '../entities/particles.js';
import { CORES_MARCADOR, adicionarAoInventario, camaAtiva, corPicker, fecharAtaques, gastarDoInventario, 
player, resetPesca, sincronizarRecursosDaMochila } from '../entities/player.js';
import { hintSystem } from './hud.js';
import { enviarBauAtualizado, enviarCorEstrutura, enviarEstrutura, enviarEstruturaDestruida, enviarEvento, enviarFecharBau, estaOfflineMultiplayer, gerarIdEstrutura, pedirAbrirBau } from '../net/multiplayer.js';
import { canvas, ctx, isLowPerf, isMobile, jaguars, state } from '../core/state.js';
import { gpCursorPos, mouse } from './input.js';

const manualBtn = document.getElementById("manualBtn");
const manualPanel = document.getElementById("manualPanel");
const closeManualBtn = document.getElementById("closeManualBtn");

function mostrarManual() {
    const guia = document.getElementById("guiaConteudo");
    const k = (t) => `<kbd class="zm-k">${t}</kbd>`;
    const linha = (teclas, txt) => `<div class="zm-row"><span class="zm-keys">${teclas}</span><span>${txt}</span></div>`;

    if (isMobile) {
        guia.innerHTML = `
            <div class="zm-grid">
                <div class="zm-card" style="--c:#3498db;">
                    <h3>📱 CONTROLES TOUCH</h3>
                    <p>• <b>Andar:</b> Analógico no lado esquerdo da tela.</p>
                    <p>• <b>Mirar e Atacar:</b> Analógico no lado direito. Para pescar, toque na água com a Vara.</p>
                    <p>• <b>Botões do Topo:</b> <b>CRAFTING</b> (criar), <b>INVENTÁRIO</b> (itens), 🛡️ (clãs), 💬 (chat) e ⚙️ (ajustes).</p>
                    <p>• <b>Construir:</b> Selecione a estrutura na barra inferior e dê um toque rápido. Use 🔄 para girar cercas e portões.</p>
                </div>
                <div class="zm-card" style="--c:#e67e22;">
                    <h3>🌳 SOBREVIVÊNCIA & MULTIPLAYER</h3>
                    <p>• <b>Clãs (🛡️):</b> Crie um grupo ou peça entrada. Aliados não se acertam, aparecem no minimapa e passam pelos portões!</p>
                    <p>• <b>Base:</b> Use Cabana (abrigo contra frio e zumbis), Cama (renascer), Baú (guardar itens) e Localizador.</p>
                    <p>• <b>Esconder:</b> Entre em arbustos ou na Cabana para fugir de Onças e Zumbis.</p>
                </div>
            </div>`;
    } else {
        guia.innerHTML = `
            <div class="zm-grid">
                <div class="zm-card" style="--c:#3498db;">
                    <h3>⌨️ TECLADO & MOUSE</h3>
                    ${linha(k("WASD") + k("Setas"), "Movimentação")}
                    ${linha(k("Shift"), "Correr (gasta stamina)")}
                    ${linha(k("C"), "Abrir o Crafting (várias páginas)")}
                    ${linha(k("E"), "Abrir o Inventário")}
                    ${linha(k("1") + "–" + k("7"), "Trocar item da barra rápida")}
                    ${linha(k("Botão Dir."), "Comer o item na mão")}
                    ${linha(k("R"), "Girar Cerca / Portão")}
                    ${linha(k("F"), "Equipar a Tocha no corpo")}
                    ${linha(k("K"), "Abrir Clãs / Equipes")}
                    ${linha(k("Enter"), "Chat rápido")}
                </div>
                <div class="zm-card" style="--c:#e67e22;">
                    <h3>💡 DICAS DE SOBREVIVÊNCIA</h3>
                    <p>• <b>Clãs & Portões:</b> Aliados do clã aparecem em azul no minimapa, não sofrem fogo amigo e abrem seus <b>Portões de Madeira</b>.</p>
                    <p>• <b>Base Segura:</b> Crie uma <b>Cabana</b> (protege do frio e dos zumbis), <b>Cama</b> (ponto de respawn) e <b>Baú</b>.</p>
                    <p>• <b>Furtividade:</b> Entre em arbustos para despistar Onças e ocultar seu nome.</p>
                    <p>• <b>Plantio & Pesca:</b> Use a <b>Enxada</b> com frutas no inventário para plantar, e a <b>Vara</b> nos rios para pescar!</p>
                </div>
                <div class="zm-card" style="--c:#2ecc71;">
                    <h3>🛠️ EVOLUÇÃO DAS FERRAMENTAS</h3>
                    <p>Madeira → <b style="color:#9e9e9e">Pedra</b> → <b style="color:#cfd8dc">Ferro</b> → <b style="color:#f1c40f">Ouro</b>.</p>
                    <p>No Crafting, passe o mouse sobre uma receita para ver a descrição e o custo. Verde = pronto para fabricar; vermelho = falta recurso.</p>
                    <p>No Inventário, a borda do slot mostra o material da ferramenta.</p>
                </div>
                <div class="zm-card" style="--c:#9b59b6;">
                    <h3>🌙 NOITE & PERIGOS</h3>
                    <p>• A noite é fria e cheia de zumbis; acenda uma <b>Fogueira</b> ou use a <b>Tocha</b>.</p>
                    <p>• Cada noite tem uma <b>fase da lua</b>; a Lua de Sangue deixa tudo mais agressivo.</p>
                    <p>• <b>Zumbis Explosivos</b> piscam antes de estourar; <b>Brutamontes</b> são lentos, mas aguentam muito dano.</p>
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

const musicToggleEl = document.getElementById("musicToggle");
const musicVolumeEl = document.getElementById("musicVolume");
const sfxToggleEl = document.getElementById("sfxToggle");
const sfxVolumeEl = document.getElementById("sfxVolume");

export function abrirPainelConfig() {
    state.craftingOpen = false;
    fecharInventario();
    if (state.layoutSelect) state.layoutSelect.value = state.keyboardLayout;
    if (musicToggleEl) musicToggleEl.checked = state.musicEnabled;
    if (musicVolumeEl) musicVolumeEl.value = Math.round((state.musicVolume ?? 0.8) * 100);
    if (sfxToggleEl) sfxToggleEl.checked = state.sfxEnabled;
    if (sfxVolumeEl) sfxVolumeEl.value = Math.round((state.sfxVolume ?? 0.85) * 100);
    if (state.configPanel) state.configPanel.style.display = "flex";
}

function aplicarAudioDaUI() {
    if (musicToggleEl) state.musicEnabled = musicToggleEl.checked;
    if (musicVolumeEl) state.musicVolume = Number(musicVolumeEl.value) / 100;
    if (sfxToggleEl) state.sfxEnabled = sfxToggleEl.checked;
    if (sfxVolumeEl) state.sfxVolume = Number(sfxVolumeEl.value) / 100;

    localStorage.setItem("zumi_music_enabled", state.musicEnabled);
    localStorage.setItem("zumi_music_volume", state.musicVolume);
    localStorage.setItem("zumi_sfx_enabled", state.sfxEnabled);
    localStorage.setItem("zumi_sfx_volume", state.sfxVolume);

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
if (state.closeConfigBtn) {
    state.closeConfigBtn.addEventListener("click", () => {
        if (state.layoutSelect) {
            state.keyboardLayout = state.layoutSelect.value;
            localStorage.setItem("zumi_keyboard_layout", state.keyboardLayout);
        }
        aplicarAudioDaUI();
        state.configPanel.style.display = "none";
    });
}
const UI_CRAFT = {
    cols: isMobile ? 2 : 4, // Restaurei as 2 colunas no celular!
    cardW: isMobile ? 180 : 220, // Tamanho gigante restaurado!
    cardH: isMobile ? 140 : 110,
    gap: 15,
    colorNeon: "#2ecc71",
    colorBg: "rgba(10, 20, 15, 0.98)",
    startX: 0,
    startY: 120
};

function nomeDaPagina() {
    const p = state.craftPage;
    const nomes = isMobile
        ? ["BÁSICO", "CAÇA, PEDRA & FERRO", "OURO & BASE", "ESTRUTURAS & INVERNO", "DIAMANTE"]
        : ["BÁSICO & CAÇA", "METAIS & ABRIGO", "ESTRUTURAS & DIAMANTE", "VESTIMENTA DE INVERNO"];
    return nomes[p] || "";
}
export function getCraftTotalPages() {
    return isMobile ? 5 : 4;
}
export function getDisplayRecipes() {
    if (isMobile) {
        if (state.craftPage === 0) {
            return ["axe_wood", "pickaxe_wood", "spear", "campfire", "torch", "wood_convert", "wall_wood", "fishing_rod"];
        } else if (state.craftPage === 1) {
            return ["bow", "arrow", "axe_stone", "pickaxe_stone", "spear_stone", "axe_iron", "pickaxe_iron", "spear_iron"];
        } else if (state.craftPage === 2) {
            return ["axe_gold", "pickaxe_gold", "spear_gold", "knife_gold", "hoe_wood", "base_marker", "cabin", "bed"];
        } else if (state.craftPage === 3) {
            return ["chest", "gate_wood", "campfire_coal", "repair_hammer_wood", "repair_hammer", "repair_hammer_iron", "repair_hammer_gold", "winter_coat"];
        } else {
            return ["axe_diamond", "pickaxe_diamond", "spear_diamond", "knife_diamond", "repair_hammer_diamond"];
        }
    } else {
        if (state.craftPage === 0) {
            return [
                "axe_wood", "pickaxe_wood", "spear", "campfire",
                "torch", "wood_convert", "wall_wood", "fishing_rod",
                "bow", "arrow", "axe_stone", "pickaxe_stone"
            ];
        } else if (state.craftPage === 1) {
            return [
                "spear_stone", "axe_iron", "pickaxe_iron", "spear_iron",
                "axe_gold", "pickaxe_gold", "spear_gold", "knife_gold",
                "hoe_wood", "base_marker", "cabin", "bed"
            ];
        } else if (state.craftPage === 2) {
            return [
                "chest", "gate_wood", "campfire_coal", "repair_hammer_wood",
                "repair_hammer", "repair_hammer_iron", "repair_hammer_gold", "axe_diamond",
                "pickaxe_diamond", "spear_diamond", "knife_diamond", "repair_hammer_diamond"
            ];
        } else {
            return ["winter_coat"];
        }
    }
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
    apple: "Maçã suculenta (+6 Comida / +2 Vida). Recupere energia no inventário ou botão direito.",
    grape: "Cacho de Uva (+8 Comida / +3 Vida). Fruta doce e nutritiva.",
    pepper: "Pimenta ardente (+4 Comida / +15 Aquecimento). Concede +25% de velocidade por 5s!",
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
function corDoTier(id) {
    if (!id) return null;
    if (id.endsWith("_diamond")) return "#00e5ff";
    if (id.endsWith("_gold")) return "#f1c40f";
    if (id.endsWith("_iron")) return "#cfd8dc";
    if (id.endsWith("_stone") || id === "repair_hammer") return "#9e9e9e";
    return null;
}
const NOMES_ITENS = {
    apple: "Maçã", grape: "Uva", pepper: "Pimenta", coconut: "Coco",
    meat: "Carne", small_meat: "Carne Pequena",
    fish_small: "Peixe Pequeno", fish: "Peixe", fish_big: "Peixe Nobre",
    jaguar_pelt: "Pele de Onça", winter_coat: "Casaco de Onça"
};
function nomeDoItem(id) {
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
function ponteiro() {
    if (gpCursorPos && gpCursorPos.ativo) return { x: gpCursorPos.x, y: gpCursorPos.y };
    return { x: typeof mouse.x === "number" ? mouse.x : -9999, y: typeof mouse.y === "number" ? mouse.y : -9999 };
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
function fundoDeMenu() {
    ctx.fillStyle = "rgba(11, 18, 32, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const vg = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.25,
        canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.75);
    vg.addColorStop(0, "rgba(46, 204, 113, 0.06)");
    vg.addColorStop(1, "rgba(0, 0, 0, 0.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}
function tituloDeMenu(texto, sub, isWindowed) {
    const cx = canvas.width / 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#2ecc71";
    ctx.font = isMobile ? "bold 36px 'Arial Black'" : `bold ${isWindowed ? 44 : 56}px 'Arial Black'`;
    if (!isLowPerf) { ctx.shadowBlur = 15; ctx.shadowColor = "#2ecc71"; }
    ctx.fillText(texto, cx, isMobile ? 55 : (isWindowed ? 66 : 85));
    ctx.shadowBlur = 0;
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
    ctx.fillText("✕ FECHAR", 98, 47);
    ctx.restore();
}
// Caixa de dica flutuante (nome, categoria, descrição e linhas extras)
function desenharCaixaDica(ptr, titulo, tag, tagCor, descricao, linhasExtra) {
    const W = 300, pad = 12;
    ctx.font = "12px 'Segoe UI', Arial";
    const desc = descricao ? quebrarTexto(descricao, W - pad * 2) : [];
    const extra = linhasExtra || [];
    const H = pad + 18 + (desc.length ? desc.length * 15 + 6 : 0) + (extra.length ? 10 + extra.length * 17 : 0) + pad - 2;
    const bx = Math.max(8, Math.min(canvas.width - W - 8, ptr.x + 18));
    const by = Math.max(8, Math.min(canvas.height - H - 8, ptr.y + 18));
    ctx.save();
    if (!isLowPerf) { ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 16; }
    ctx.fillStyle = "rgba(10, 18, 28, 0.97)";
    rrect(bx, by, W, H, 10); ctx.fill();
    ctx.shadowBlur = 0;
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
    if (desc.length) {
        ctx.fillStyle = "#dfe9f3"; ctx.font = "12px 'Segoe UI', Arial";
        ty += 6;
        for (const ln of desc) { ctx.fillText(ln, bx + pad, ty + 8); ty += 15; }
    }
    if (extra.length) {
        ty += 4;
        ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx + pad, ty); ctx.lineTo(bx + W - pad, ty); ctx.stroke();
        ty += 6;
        for (const e of extra) {
            if (e.cor) { ctx.fillStyle = e.cor; ctx.fillRect(bx + pad, ty + 2, 10, 10); ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1; ctx.strokeRect(bx + pad, ty + 2, 10, 10); }
            ctx.textAlign = "left"; ctx.fillStyle = "#c8d6e5"; ctx.font = "12px 'Segoe UI', Arial";
            ctx.fillText(e.esq, bx + pad + (e.cor ? 16 : 0), ty + 11);
            ctx.textAlign = "right"; ctx.fillStyle = e.corDir || "#fff"; ctx.font = "bold 12px 'Segoe UI', Arial";
            ctx.fillText(e.dir || "", bx + W - pad, ty + 11);
            ty += 17;
        }
    }
    ctx.restore();
}
// Slot genérico (mochila/hotbar e baú compartilham o mesmo desenho)
function desenharSlotGenerico(x, y, size, item, op) {
    const r = Math.max(8, size * 0.14);
    const bau = op.estilo === "bau";
    const tier = item ? corDoTier(item.id) : null;
    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + size);
    if (bau) {
        g.addColorStop(0, op.hover ? "rgba(255, 225, 170, 0.28)" : "rgba(255, 225, 170, 0.15)");
        g.addColorStop(1, "rgba(90, 60, 25, 0.35)");
    } else {
        g.addColorStop(0, op.hover ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.10)");
        g.addColorStop(1, "rgba(255, 255, 255, 0.03)");
    }
    ctx.fillStyle = g;
    rrect(x, y, size, size, r); ctx.fill();

    let borda = bau ? "rgba(224, 184, 114, 0.55)" : "rgba(255,255,255,0.2)";
    let lw = 2;
    if (tier && !op.selected) { borda = tier; lw = 2.5; }
    if (op.active) { borda = "#2ecc71"; lw = 4; if (!isLowPerf) { ctx.shadowColor = "#2ecc71"; ctx.shadowBlur = 12; } }
    else if (op.hover && !isLowPerf) { ctx.shadowColor = "rgba(255,255,255,0.6)"; ctx.shadowBlur = 8; }
    ctx.strokeStyle = borda; ctx.lineWidth = lw;
    rrect(x, y, size, size, r); ctx.stroke();
    ctx.shadowBlur = 0;

    if (item) {
        if (op.selected) ctx.globalAlpha = 0.35;
        drawItemPreview(ctx, x + size / 2, y + size / 2, item.id, 1.1);
        ctx.globalAlpha = 1.0;
        if (item.count > 1) {
            ctx.font = "bold 13px Arial";
            const txt = String(item.count);
            const w = ctx.measureText(txt).width + 10, h = 18;
            const px = x + size - w - 4, py = y + size - h - 4;
            ctx.fillStyle = op.selected ? "rgba(0,0,0,0.3)" : "rgba(0,0,0,0.62)";
            rrect(px, py, w, h, 8); ctx.fill();
            ctx.fillStyle = op.selected ? "rgba(255,255,255,0.4)" : "#ffffff";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(txt, px + w / 2, py + h / 2 + 1);
        }
    }
    ctx.restore();
}
function custosDa(key) {
    const r = recipes[key];
    if (!r) return [];
    return RES_INFO.filter(i => (r[i.k] || 0) > 0).map(i => ({ ...i, need: r[i.k], have: player[i.k] || 0 }));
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
export function tratarCliqueSeletorCor(mx, my) {
    if (!corPicker.ativo) return false;
    const L = layoutSeletorCor();
    for (let i = 0; i < CORES_MARCADOR.length; i++) {
        const bx = L.cx0 + i * L.passo;
        if (Math.hypot(mx - bx, my - L.cy) <= L.raio + 8) {
            if (corPicker.marker) corPicker.marker.color = CORES_MARCADOR[i].cor;
            if (corPicker.marker && corPicker.marker.id && !estaOfflineMultiplayer()) {
                enviarCorEstrutura(corPicker.marker.id, corPicker.marker.color);
            }
            corPicker.ativo = false;
            corPicker.marker = null;
            tocarSom(SONS.selecionar);
            hintSystem.show("Localizador " + CORES_MARCADOR[i].nome + " marcado no minimapa!", "tip");
            return true;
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
    ctx.fillText("Escolha a cor do Localizador", canvas.width / 2, L.py + 36);
    ctx.font = "14px 'Segoe UI', Arial";
    ctx.fillStyle = "#bdc3c7";
    ctx.fillText(isMobile ? "Toque em uma cor" : "Clique em uma cor", canvas.width / 2, L.py + 62);

    let hover = -1;
    if (!isMobile && typeof mouse !== "undefined") {
        const rect = canvas.getBoundingClientRect();
        const mx = (mouse.x - rect.left) * (canvas.width / rect.width);
        const my = (mouse.y - rect.top) * (canvas.height / rect.height);
        for (let i = 0; i < CORES_MARCADOR.length; i++) {
            if (Math.hypot(mx - (L.cx0 + i * L.passo), my - L.cy) <= L.raio + 8) hover = i;
        }
    }
    CORES_MARCADOR.forEach((c, i) => {
        const bx = L.cx0 + i * L.passo;
        ctx.fillStyle = c.cor;
        ctx.beginPath(); ctx.arc(bx, L.cy, L.raio + (hover === i ? 4 : 0), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = hover === i ? "#ffffff" : "rgba(255,255,255,0.5)";
        ctx.lineWidth = hover === i ? 4 : 2;
        ctx.stroke();
    });
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.font = "bold 11px 'Segoe UI', Arial";
    CORES_MARCADOR.forEach((c, i) => {
        ctx.fillStyle = hover === i ? "#ffffff" : "#9fb3c8";
        ctx.fillText(c.nome, L.cx0 + i * L.passo, L.cy + L.raio + 16);
    });
    drawCursorGamepad();
    ctx.restore();
}
// ---------- Morte com cama: tela diferenciada + renascer ----------
export function prepararTelaDeMorte() {
    const titulo = document.getElementById("gameOverTitle");
    const btnCama = document.getElementById("bedRespawnBtn");
    const btnNormal = document.getElementById("restartBtn");
    const msg = document.getElementById("deathMsg");
    const dicaEl = document.getElementById("deathTip");
    if (dicaEl && hintSystem.randomTips && hintSystem.randomTips.length) {
        const t = hintSystem.randomTips[Math.floor(Math.random() * hintSystem.randomTips.length)];
        dicaEl.textContent = "💡 " + t.replace(/^DICA:\s*/, "");
        dicaEl.style.display = "block";
    }
    if (camaAtiva()) {
        state.bedRespawnDisponivel = true;
        if (titulo) titulo.textContent = "VOCÊ MORREU!";
        if (btnCama) btnCama.style.display = "inline-block";
        if (btnNormal) btnNormal.textContent = "Recomeçar do zero";
        if (msg) msg.innerHTML += "<br><br>🛏️ Sua cama ainda está de pé!<br><span style='font-size:20px;font-weight:normal;'>Volte para ela (Enter / botão X do controle) ou recomece do zero.</span>";
    } else {
        state.bedRespawnDisponivel = false;
        if (titulo) titulo.textContent = "GAME OVER";
        if (btnCama) btnCama.style.display = "none";
        if (btnNormal) btnNormal.textContent = "Tentar Novamente";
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
    player.bowCharge = 0;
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

    state.bedRespawnDisponivel = false;
    document.getElementById("gameOver").style.display = "none";
    createParticles(cama.x, cama.y, "#ffffff", 14, 1.4);
    tocarSom(SONS.compra);
    hintSystem.show("VOCÊ RENASCEU NA SUA CAMA!", "tip");
}
// Layout único da mochila (desenho + clique do PC + toque do mobile usam os mesmos números)
export function getInvLayout() {
    if (!state.activeChest) {
        const isWindowed = canvas.height < 750;
        return { chestOn: false, chestLen: 0, S: 85, g: isMobile ? 10 : 15, backY: isMobile ? 85 : (isWindowed ? 115 : 155) };
    }
    const chestLen = state.activeChest.slots ? state.activeChest.slots.length : 10;
    const chestRows = Math.max(2, Math.ceil(chestLen / 5));
    const topo = 12;
    const rotulos = 68;
    const disponivel = canvas.height - 100 - topo;
    let S = Math.floor((disponivel - rotulos) / (chestRows + 4.4));
    S = Math.max(36, Math.min(85, S));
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
        hintSystem.show("⚠️ Sem conexão! Aguarde reconectar para abrir.", "alert");
        tocarSom(SONS.erro);
        return true;
    }
    if (Math.hypot(player.x - bau.x, player.y - bau.y) >= 80) {
        hintSystem.show("CHEGUE MAIS PERTO DO BAÚ!", "alert");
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
        hintSystem.show("⚠️ Conexão perdida! Aguarde reconectar.", "alert");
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
    const p = ponteiro();
    const hover = p.x > x && p.x < x + size && p.y > y && p.y < y + size;
    desenharSlotGenerico(x, y, size, item, { estilo: "bau", hover, selected: isSelected });
}
// Parte do desenho do inventário: o painel do baú (título + 10 slots em 2 linhas de 5)
function desenharPainelBau(L, startX_M, centerX) {
    const S = L.S, g = L.g;
    const larguraGrade = 5 * (S + g) - g;
    const px = centerX - (5 * (S + g)) / 2 - 14;
    const pw = larguraGrade + 28;

    ctx.save();
    const grad = ctx.createLinearGradient(0, L.chestY - 34, 0, L.chestY + L.chestH + 12);
    grad.addColorStop(0, "rgba(96, 62, 28, 0.60)");
    grad.addColorStop(1, "rgba(52, 33, 14, 0.50)");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#c8a165";
    ctx.lineWidth = 2.5;
    rrect(px, L.chestY - 34, pw, L.chestH + 46, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = state.activeChest.type === "gravestone" ? "#dfe6e9" : "#e0b872";
    ctx.font = "bold 22px 'Arial Black', Arial";
    const tituloContainer = state.activeChest.type === "gravestone"
        ? `LÁPIDE · ${(state.activeChest.ownerName || "R.I.P").toUpperCase()}`
        : (state.activeChest.type === "loot_bag" ? "ITENS CAÍDOS" : "BAÚ DE MADEIRA");
    ctx.fillText(tituloContainer, centerX, L.chestY - 10);

    const totalSlots = L.chestLen || 10;
    for (let i = 0; i < totalSlots; i++) {
        const x = startX_M + (i % 5) * (S + g);
        const y = L.chestY + Math.floor(i / 5) * (S + g);
        desenharCaixaSlotBau(x, y, S, i);
    }

    ctx.fillStyle = "#2ecc71";
    ctx.font = "bold 18px 'Arial Black', Arial";
    ctx.fillText("INVENTÁRIO", centerX, L.backLabelY);
    ctx.restore();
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
    if (!gpCursorPos.ativo) return;
    ctx.save();
    ctx.strokeStyle = "#f1c40f";
    ctx.fillStyle = "rgba(241, 196, 15, 0.25)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gpCursorPos.x, gpCursorPos.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    {
        const txt = "Analógico Dir.: mover   ·   X: selecionar/comprar   ·   O: fechar";
        ctx.font = "bold 13px 'Segoe UI', Arial";
        const w = ctx.measureText(txt).width + 36, h = 28;
        const bx = canvas.width / 2 - w / 2, by = canvas.height - 122;
        ctx.fillStyle = "rgba(10, 18, 28, 0.85)";
        rrect(bx, by, w, h, h / 2); ctx.fill();
        ctx.strokeStyle = "rgba(241, 196, 15, 0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#f1c40f"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, canvas.width / 2, by + h / 2 + 1);
    }
    ctx.restore();
}
// Painel lateral (cartão de vidro com título) usado no Inventário
function painelLateral(x, y, w, h, titulo, cor) {
    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "rgba(18, 30, 46, 0.88)");
    g.addColorStop(1, "rgba(10, 18, 28, 0.88)");
    ctx.fillStyle = g;
    rrect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = cor;
    ctx.fillRect(x + 14, y + 36, w - 28, 2);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = "bold 14px 'Arial Black', Arial";
    ctx.fillText(titulo, x + 14, y + 26);
    ctx.restore();
}
function desenharPaineisLaterais(L, startX_M, gridW, topo) {
    const PW = 220, margem = 14;
    const gridEsq = startX_M - 18, gridDir = startX_M + gridW + 18;
    const xEsq = gridEsq - margem - PW, xDir = gridDir + margem;
    if (xEsq < 8 || xDir + PW > canvas.width - 8) return; // sem espaço: só a grade

    // ---- Esquerda: sobrevivência ----
    const t = Math.max(0, Math.min(100, player.temp || 0));
    const corTemp = t < 40 ? "#74b9ff" : (t < 70 ? "#55efc4" : (t < 88 ? "#fdcb6e" : "#ff7675"));
    const stats = [
        { nome: "VIDA",        cor: "#e74c3c", v: player.hp,      m: player.maxHp || 100 },
        { nome: "FOME",        cor: "#ff9800", v: player.food,    m: player.maxFood || 100 },
        { nome: "STAMINA",     cor: player.exhausted ? "#95a5a6" : "#f1c40f", v: player.stamina, m: player.maxStamina || 100 },
        { nome: "TEMPERATURA", cor: corTemp,   v: t,              m: 100 }
    ];
    const hE = 48 + stats.length * 44;
    painelLateral(xEsq, topo, PW, hE, "SOBREVIVÊNCIA", "#2ecc71");
    stats.forEach((s, i) => {
        const yy = topo + 54 + i * 44;
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left"; ctx.fillStyle = "#c8d6e5"; ctx.font = "bold 11px 'Segoe UI', Arial";
        ctx.fillText(s.nome, xEsq + 14, yy + 8);
        ctx.textAlign = "right"; ctx.fillStyle = "#fff";
        ctx.fillText(Math.round(s.v || 0) + " / " + Math.round(s.m), xEsq + PW - 14, yy + 8);
        const extraS = (s.nome === "FOME" && (s.v || 0) > s.m) ? ((s.v || 0) - s.m) / 50 : 0;
        barraStatus(xEsq + 14, yy + 14, PW - 28, 12, (s.v || 0) / s.m, s.cor, extraS);
    });

    // ---- Direita: recursos ----
    const hD = 48 + RES_INFO.length * 34 + 6;
    painelLateral(xDir, topo, PW, hD, "RECURSOS", "#f1c40f");
    RES_INFO.forEach((r, i) => {
        const yy = topo + 52 + i * 34;
        const n = player[r.k] || 0;
        const porSlot = r.k === "feather" ? (LIMITES.penas || 100) : (LIMITES.recursos || 50);
        const fracaoSlot = n === 0 ? 0 : (((n - 1) % porSlot) + 1) / porSlot;
        ctx.fillStyle = r.cor;
        rrect(xDir + 14, yy + 2, 16, 16, 4); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.textBaseline = "alphabetic";
        ctx.textAlign = "left"; ctx.fillStyle = "#dfe9f3"; ctx.font = "bold 13px 'Segoe UI', Arial";
        ctx.fillText(r.nome, xDir + 38, yy + 15);
        ctx.textAlign = "right"; ctx.fillStyle = n > 0 ? "#fff" : "#7f8c8d";
        ctx.fillText(String(n), xDir + PW - 14, yy + 15);
        barraStatus(xDir + 38, yy + 21, PW - 52, 5, fracaoSlot, r.cor);
    });
}

export function drawFullscreenInventory() {
    if (!state.inventoryOpen) return;
    const ptr = ponteiro();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    fundoDeMenu();

    const centerX = canvas.width / 2;
    const isWindowed = canvas.height < 750;
    const L = getInvLayout(); // com baú aberto o layout muda (baú em cima, inventário embaixo)
    const slotSize = L.S;
    const gap = L.g;
    const gridStartY = L.backY;
    const startX_M = centerX - (5 * (slotSize + gap)) / 2;
    const gridW = 5 * (slotSize + gap) - gap;

    // TÍTULO
    if (!L.chestOn) {
        tituloDeMenu("INVENTÁRIO", isMobile ? null : "Clique para pegar e soltar itens · Botão direito: comer o item da mão", isWindowed);
    }

    // Moldura da grade principal (4x5 - slots 7 ao 26)
    const topoPainel = L.chestOn ? gridStartY - 8 : gridStartY - 14;
    const altPainel = 4 * (slotSize + gap) - gap + (L.chestOn ? 8 : 14) + 12;
    ctx.save();
    ctx.fillStyle = "rgba(10, 18, 30, 0.58)";
    rrect(startX_M - 16, topoPainel, gridW + 32, altPainel, 16); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();

    // Grade (slots 7 ao 26)
    for (let i = 0; i < 20; i++) {
        const idx = i + 7;
        const x = startX_M + (i % 5) * (slotSize + gap);
        const y = gridStartY + Math.floor(i / 5) * (slotSize + gap);
        desenharCaixaSlot(x, y, slotSize, idx);
    }

    // Contador de espaço usado na grade
    {
        let usados = 0;
        for (let i = 7; i < 27; i++) if (player.slots[i]) usados++;
        const yc = topoPainel + altPainel + 16;
        if (yc < canvas.height - 112) {
            ctx.save();
            ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
            ctx.font = "bold 12px 'Segoe UI', Arial";
            ctx.fillStyle = usados >= 20 ? "#ff6b6b" : "#9fb3c8";
            ctx.fillText(`ESPAÇO: ${usados} / 20`, startX_M + gridW + 16, yc);
            ctx.textAlign = "left"; ctx.fillStyle = "#6f8296";
            ctx.fillText("E  ·  fechar", startX_M - 16, yc);
            ctx.restore();
        }
    }

    // 📦 Painel do baú (10 slots em 2 linhas de 5)
    if (L.chestOn) desenharPainelBau(L, startX_M, centerX);

    // Painéis laterais (status do jogador + recursos), quando a tela comporta
    desenharPaineisLaterais(L, startX_M, gridW, L.chestOn ? L.chestY - 34 : topoPainel);

    // Rótulo da barra rápida (hotbar)
    const hotY = canvas.height - 95;
    if (hotY - 8 > topoPainel + altPainel + 6) {
        ctx.save();
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#9fb3c8"; ctx.font = "bold 12px 'Segoe UI', Arial";
        ctx.fillText("BARRA RÁPIDA  ·  teclas 1 a 7", centerX, hotY - 8);
        ctx.restore();
    }

    // Item sendo arrastado flutuando no mouse (SÓ APARECE NO PC)
    if (player.draggingItem && !isMobile) {
        ctx.globalAlpha = 0.85;
        drawItemPreview(ctx, ptr.x, ptr.y, player.draggingItem.id, 1.2);
        ctx.globalAlpha = 1.0;
    }

    if (isMobile) botaoFecharMobile();

    if (player.draggingItem) {
        ctx.save();
        ctx.fillStyle = "#e67e22";
        rrect(canvas.width - 196, 18, 178, 58, 14); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("SOLTAR NO CHÃO", canvas.width - 107, 47);
        ctx.restore();
    }

    // --- DICA DO ITEM (SÓ NO PC) ---
    if (!isMobile) {
        let itemHover = null;
        for (let i = 0; i < 27; i++) {
            let sx, sy, ss;
            if (i < 7) {
                const hs = 75, hg = 12, tw = (7 * hs) + (6 * hg);
                sx = ((canvas.width - tw) / 2) + i * (hs + hg);
                sy = canvas.height - 95; ss = hs;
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
        if (itemHover && !player.draggingItem) {
            const max = getLimiteItem(itemHover.id);
            const tier = corDoTier(itemHover.id);
            const cat = CATEGORIAS[categoriaDe(itemHover.id)];
            const extra = [];
            if (itemHover.count > 1 || max > 1) extra.push({ esq: "Quantidade", dir: itemHover.count + (max > 1 ? " / " + max : "") });
            desenharCaixaDica(ptr, nomeDoItem(itemHover.id), recipes[itemHover.id] ? cat.nome : "", tier || cat.cor, DESCRICOES[itemHover.id] || "", extra);
        }
    }
    drawCursorGamepad();
    ctx.restore();
}
function desenharCaixaSlot(x, y, size, index) {
    let item = player.slots[index];
    const isSelected = (player.draggingSourceIndex === index);
    if (isSelected && !item && player.draggingItem) item = player.draggingItem;
    const p = ponteiro();
    const hover = p.x > x && p.x < x + size && p.y > y && p.y < y + size;
    const active = (index === state.activeSlot && index < 7);
    desenharSlotGenerico(x, y, size, item, { estilo: "mochila", hover, active, selected: isSelected });
}
export function getCraftItemPos(index) {
    const isWindowed = canvas.height < 750;
    const scale = isWindowed && !isMobile ? 0.85 : 1.0; // Nunca encolhe no Mobile!

    const cardW = UI_CRAFT.cardW * scale;
    const cardH = UI_CRAFT.cardH * scale;
    const gap = UI_CRAFT.gap * scale;

    const totalMenuWidth = (UI_CRAFT.cols * (cardW + gap)) - gap;
    const dynamicStartX = (canvas.width - totalMenuWidth) / 2;
    const startY = isMobile ? 85 : (isWindowed ? 100 : 125);

    const col = index % UI_CRAFT.cols;
    const row = Math.floor(index / UI_CRAFT.cols);

    return {
        x: dynamicStartX + col * (cardW + gap),
        y: startY + row * (cardH + gap),
        w: cardW,
        h: cardH,
        s: scale
    };
}
export function checkCraftClick(mx, my) {
    if (!state.craftingOpen) return;
    getAudioContext();

    // Clique na seta de mudar de página ajustado para Mobile e PC
    const arrowX = canvas.width - (isMobile ? 65 : 80);
    const arrowY = canvas.height / 2;
    const arrowRadius = isMobile ? 60 : 45;
    
    const totalPages = getCraftTotalPages();
    if (Math.hypot(mx - arrowX, my - arrowY) <= arrowRadius) {
        state.craftPage = (state.craftPage + 1) % totalPages;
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
      sincronizarRecursosDaMochila();

      const itemNaMao = player.slots[state.activeSlot];
      player.weapon = getWeaponIndexFromKey(itemNaMao ? itemNaMao.id : "hand");
    } else {
      player.slots = backupSlots;
      sincronizarRecursosDaMochila();
      tocarSom(SONS.erro);
      efeitoCraft = { key: id, t: Date.now(), ok: false, motivo: "INVENTÁRIO CHEIO" };
    }
  } else {
    tocarSom(SONS.erro);
    efeitoCraft = { key: id, t: Date.now(), ok: false, motivo: "FALTA RECURSO" };
  }
}
export function devolverItemArrastado() {
    if (player.draggingItem !== null) {
        // 📦 Item que veio de um baú volta para o baú (slot de origem, ou qualquer slot livre dele)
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
            // Se o slot foi ocupado por uma troca, guarda no primeiro slot livre da mochila:
            adicionarAoInventario(player.draggingItem.id, player.draggingItem.count);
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

    // A) O slot clicado está VAZIO: solta o item lá
    if (itemNoSlot === null) {
        player.slots[index] = itemNaMao;
        player.draggingItem = null;
        player.draggingSourceIndex = null;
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
        tocarSom(SONS.selecionar);
    }
    // C) O slot tem um ITEM DIFERENTE: faz a TROCA (Swap) sem apagar nada!
    else {
        player.slots[index] = itemNaMao;    // O item da mão vai para o slot
        player.draggingItem = itemNoSlot;   // O item que estava no slot vai para a mão
        player.draggingSourceIndex = index; // Atualiza a origem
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
    if (state.inventoryOpen) {
        devolverItemArrastado();
        state.inventoryOpen = false;
    }
    state.activeChest = null;
    if (bauFechado && bauFechado.id && state.isMultiplayer) enviarFecharBau(bauFechado.id);
    if (tinhaBau) tocarSom(SONS.bau_fechar);
}
export function drawCraftingMenu() {
    if (!state.craftingOpen) return;
    const agora = Date.now();
    const ptr = ponteiro();
    const isWindowed = canvas.height < 750;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    fundoDeMenu();

    const totalPages = getCraftTotalPages();
    tituloDeMenu("BANCADA DE CRIAÇÃO",
        `${nomeDaPagina()} · Página ${state.craftPage + 1} de ${totalPages} · ${isMobile ? "Toque" : "Clique"} em um item para fabricar`, isWindowed);

    const displayKeys = getDisplayRecipes();
    let hoverKey = null;
    let gridBottom = 0;

    displayKeys.forEach((key, i) => {
        const item = recipes[key];
        if (!item) return;
        const pos = getCraftItemPos(i);
        const s = pos.s;
        const canAfford = checkResources(key);
        const cat = CATEGORIAS[categoriaDe(key)];
        const hover = ptr.x >= pos.x && ptr.x <= pos.x + pos.w && ptr.y >= pos.y && ptr.y <= pos.y + pos.h;
        if (hover) hoverKey = key;
        gridBottom = Math.max(gridBottom, pos.y + pos.h);
        const cx = pos.x + pos.w / 2;
        const rgb = canAfford ? "46, 204, 113" : "231, 76, 60";

        // corpo do cartão
        ctx.save();
        if (hover && !isLowPerf) { ctx.shadowColor = canAfford ? "#2ecc71" : "#e74c3c"; ctx.shadowBlur = 18; }
        const g = ctx.createLinearGradient(0, pos.y, 0, pos.y + pos.h);
        g.addColorStop(0, `rgba(${rgb}, ${hover ? 0.28 : 0.17})`);
        g.addColorStop(1, "rgba(10, 16, 26, 0.88)");
        ctx.fillStyle = g;
        ctx.strokeStyle = canAfford ? "#2ecc71" : "rgba(231, 76, 60, 0.85)";
        ctx.lineWidth = (hover ? 3.5 : 2.5) * s;
        rrect(pos.x, pos.y, pos.w, pos.h, 12 * s);
        ctx.fill(); ctx.stroke();
        ctx.restore();

        // faixa de categoria no topo
        ctx.save();
        rrect(pos.x, pos.y, pos.w, pos.h, 12 * s); ctx.clip();
        ctx.fillStyle = cat.cor;
        ctx.fillRect(pos.x, pos.y, pos.w, 4 * s);
        ctx.restore();

        ctx.textBaseline = "alphabetic";
        // etiqueta de categoria + situação
        ctx.textAlign = "left";
        ctx.fillStyle = cat.cor; ctx.font = `bold ${Math.round(9 * s)}px 'Segoe UI', Arial`;
        ctx.fillText(cat.nome, pos.x + 12 * s, pos.y + 18 * s);
        ctx.textAlign = "right";
        ctx.fillStyle = canAfford ? "#2ecc71" : "#ff6b6b";
        const status = canAfford ? "PRONTO" : "FALTA";
        ctx.fillText(status, pos.x + pos.w - 12 * s, pos.y + 18 * s);
        const sw = ctx.measureText(status).width;
        ctx.beginPath(); ctx.arc(pos.x + pos.w - 12 * s - sw - 7 * s, pos.y + 15.5 * s, 3 * s, 0, Math.PI * 2); ctx.fill();

        // nome (encolhe se não couber)
        let fs = 14 * s;
        ctx.font = `bold ${fs}px Arial`;
        const nome = item.name.toUpperCase();
        while (ctx.measureText(nome).width > pos.w - 16 * s && fs > 8) { fs -= 0.5; ctx.font = `bold ${fs}px Arial`; }
        ctx.textAlign = "center"; ctx.fillStyle = "#fff";
        ctx.fillText(nome, cx, pos.y + 37 * s);

        // ícone do item (flutua quando está sob o cursor)
        const bob = hover ? Math.sin(agora / 180) * 2 * s : 0;
        drawItemPreview(ctx, cx, pos.y + pos.h / 2 + 3 * s + bob, key, 1.1 * s);

        // rendimento (ex.: x5 flechas)
        if ((item.yield || 1) > 1) {
            ctx.textAlign = "right"; ctx.fillStyle = "#f1c40f"; ctx.font = `bold ${Math.round(15 * s)}px Arial`;
            ctx.fillText("x" + item.yield, pos.x + pos.w - 14 * s, pos.y + pos.h / 2 + 8 * s);
        }

        // custos
        const custos = custosDa(key);
        const cy = pos.y + pos.h - 24 * s;
        const iconS = 12 * s;
        if (custos.length === 0) {
            ctx.textAlign = "center"; ctx.fillStyle = "#2ecc71"; ctx.font = `bold ${Math.round(11 * s)}px Arial`;
            ctx.fillText("GRÁTIS", cx, cy + iconS - 2 * s);
        } else {
            const passo = Math.min(58 * s, (pos.w - 20 * s) / custos.length);
            let costX = cx - (passo * custos.length) / 2 + 2 * s;
            custos.forEach(c => {
                ctx.fillStyle = c.cor; ctx.fillRect(costX, cy, iconS, iconS);
                ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1; ctx.strokeRect(costX, cy, iconS, iconS);
                ctx.fillStyle = c.have >= c.need ? "#fff" : "#ff4d4d";
                ctx.font = `bold ${Math.round(11 * s)}px Arial`;
                ctx.textAlign = "left";
                ctx.fillText(`${c.have}/${c.need}`, costX + iconS + 3 * s, cy + iconS - 2 * s);
                costX += passo;
            });
        }

        // brilho de feedback ao fabricar (verde) ou falhar (vermelho)
        if (efeitoCraft.key === key) {
            const dt = agora - efeitoCraft.t;
            if (dt < 800) {
                const a = 1 - dt / 800;
                ctx.save();
                ctx.globalAlpha = a * 0.35;
                ctx.fillStyle = efeitoCraft.ok ? "#ffffff" : "#e74c3c";
                rrect(pos.x, pos.y, pos.w, pos.h, 12 * s); ctx.fill();
                ctx.globalAlpha = Math.min(1, a * 1.6);
                ctx.fillStyle = efeitoCraft.ok ? "#2ecc71" : "#ff6b6b";
                ctx.font = `bold ${Math.round(15 * s)}px 'Arial Black', Arial`;
                ctx.textAlign = "center";
                ctx.shadowColor = "#000"; ctx.shadowBlur = 6;
                ctx.fillText(efeitoCraft.ok ? "+ FABRICADO!" : efeitoCraft.motivo, cx, pos.y + pos.h / 2 - dt * 0.04);
                ctx.restore();
            }
        }
    });

    if (isMobile) botaoFecharMobile();
    else {
        ctx.save();
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#6f8296"; ctx.font = "bold 12px 'Segoe UI', Arial";
        ctx.fillText("C  ·  fechar", canvas.width / 2, canvas.height - 14);
        ctx.restore();
    }

    // seta de próxima página (maior no celular para facilitar o toque) + indicador de páginas
    const arrowX = canvas.width - (isMobile ? 65 : 80);
    const arrowY = canvas.height / 2;
    const arrowR = isMobile ? 44 : 36;
    const hoverSeta = Math.hypot(ptr.x - arrowX, ptr.y - arrowY) <= (isMobile ? 60 : 45);
    ctx.save();
    if (!isLowPerf) { ctx.shadowColor = "#2ecc71"; ctx.shadowBlur = hoverSeta ? 22 : 10; }
    ctx.fillStyle = hoverSeta ? "#3ddc84" : "#2ecc71";
    ctx.beginPath(); ctx.arc(arrowX, arrowY, arrowR, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = isMobile ? 3 : 2.5; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = `bold ${isMobile ? 34 : 28}px Arial`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    const lastPage = totalPages - 1;
    ctx.fillText(state.craftPage === lastPage ? "←" : "→", arrowX, arrowY + (isMobile ? 12 : 10));
    // bolinhas de página
    for (let p = 0; p < totalPages; p++) {
        const dx = arrowX + (p - (totalPages - 1) / 2) * 14;
        ctx.fillStyle = p === state.craftPage ? "#2ecc71" : "rgba(255,255,255,0.3)";
        ctx.beginPath(); ctx.arc(dx, arrowY + arrowR + 18, p === state.craftPage ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // barra de recursos do jogador (PC)
    if (!isMobile && gridBottom) {
        const iw = 82, bh = 34;
        const bw = RES_INFO.length * iw + 20;
        const bx = Math.max(8, (canvas.width - bw) / 2);
        const by = gridBottom + (isWindowed ? 14 : 18);
        ctx.save();
        ctx.fillStyle = "rgba(10, 18, 28, 0.85)";
        rrect(bx, by, bw, bh, bh / 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 1.5; ctx.stroke();
        RES_INFO.forEach((r, i) => {
            const ix = bx + 18 + i * iw;
            ctx.fillStyle = r.cor; rrect(ix, by + bh / 2 - 7, 14, 14, 3); ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1; ctx.stroke();
            ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.font = "bold 13px 'Segoe UI', Arial";
            ctx.fillText(String(player[r.k] || 0), ix + 20, by + bh / 2 + 1);
        });
        ctx.restore();
    }

    // dica detalhada da receita sob o cursor (PC)
    if (!isMobile && hoverKey) {
        const item = recipes[hoverKey];
        const cat = CATEGORIAS[categoriaDe(hoverKey)];
        const extra = custosDa(hoverKey).map(c => ({
            cor: c.cor, esq: c.nome, dir: `${c.have} / ${c.need}`, corDir: c.have >= c.need ? "#2ecc71" : "#ff6b6b"
        }));
        if (!extra.length) extra.push({ esq: "Custo", dir: "Grátis", corDir: "#2ecc71" });
        if ((item.yield || 1) > 1) extra.push({ esq: "Rende", dir: "x" + item.yield, corDir: "#f1c40f" });
        desenharCaixaDica(ptr, item.name, cat.nome, cat.cor, DESCRICOES[hoverKey] || "", extra);
    }

    drawCursorGamepad();
    ctx.restore();
}
window.renascerNaCama = renascerNaCama;
