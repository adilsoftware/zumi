// 📋 MENUS: manual, configurações, crafting, mochila, baú, sacola, seletor de cor e tela de morte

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
import { hintSystem, wrapText } from './hud.js';
import { enviarBauAtualizado, enviarCorEstrutura } from '../net/multiplayer.js';
import { canvas, ctx, isLowPerf, isMobile, jaguars, state } from '../core/state.js';
import { gpCursorPos, mouse } from './input.js';

const startBtn = document.getElementById("startBtn"); // você já deve ter esse
const manualBtn = document.getElementById("manualBtn");
const manualPanel = document.getElementById("manualPanel");
const closeManualBtn = document.getElementById("closeManualBtn");

function mostrarManual() {
    const guia = document.getElementById("guiaConteudo");
    
    if (isMobile) {
        guia.innerHTML = `
            <div style="background:rgba(255,255,255,0.08); padding:18px; border-radius:15px;">
                <h3 style="color:#3498db;">📱 CONTROLES TOUCH</h3>
                <p>• <b>Andar:</b> Analógico no lado esquerdo da tela.</p>
                <p>• <b>Mirar e Atacar:</b> Analógico no lado direito. Para pescar, toque na água com a Vara.</p>
                <p>• <b>Botões do Topo:</b> <b>CRAFTING</b> (criar), <b>ITENS</b> (mochila), 🛡️ (clãs), 💬 (chat) e ⚙️ (ajustes).</p>
                <p>• <b>Construir:</b> Selecione a estrutura na barra inferior e dê um toque rápido. Use 🔄 para girar cercas e portões.</p>
                <hr>
                <h3 style="color:#e67e22;">🌳 SOBREVIVÊNCIA & MULTIPLAYER</h3>
                <p>• <b>Clãs (🛡️):</b> Crie um grupo ou peça entrada. Aliados não se acertam, aparecem no minimapa e passam pelos portões!</p>
                <p>• <b>Base:</b> Use Cabana (abrigo contra frio e zumbis), Cama (renascer), Baú (guardar itens) e Localizador.</p>
                <p>• <b>Esconder:</b> Entre em arbustos ou na Cabana para fugir de Onças e Zumbis.</p>
            </div>
        `;
    } else {
        guia.innerHTML = `
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:20px;">
                <div style="background:rgba(255,255,255,0.08); padding:20px; border-radius:15px;">
                    <h3 style="color:#3498db;">⌨️ TECLADO & MOUSE</h3>
                    <p>• <b>WASD / Setas:</b> Movimentação &nbsp;|&nbsp; <b>Shift:</b> Correr</p>
                    <p>• <b>C:</b> Abrir Crafting (2 abas) &nbsp;|&nbsp; <b>E:</b> Abrir Mochila</p>
                    <p>• <b>1 a 7:</b> Trocar item da barra &nbsp;|&nbsp; <b>Botão Direito:</b> Comer item na mão</p>
                    <p>• <b>R:</b> Girar Cerca/Portão &nbsp;|&nbsp; <b>F:</b> Equipar Tocha no corpo</p>
                    <p>• <b>K:</b> Abrir Clãs/Equipes &nbsp;|&nbsp; <b>Enter:</b> Chat rápido</p>
                </div>
                <div style="background:rgba(255,255,255,0.08); padding:20px; border-radius:15px;">
                    <h3 style="color:#e67e22;">💡 DICAS DE SOBREVIVÊNCIA</h3>
                    <p>• <b>Clãs & Portões:</b> Aliados do clã aparecem em azul no minimapa, não sofrem fogo amigo e abrem seus <b>Portões de Madeira</b>.</p>
                    <p>• <b>Base Segura:</b> Crie uma <b>Cabana</b> (protege do frio e dos zumbis), <b>Cama</b> (ponto de respawn) e <b>Baú</b>.</p>
                    <p>• <b>Furtividade:</b> Entre em arbustos para despistar Onças e ocultar seu nome.</p>
                    <p>• <b>Plantio & Pesca:</b> Use a <b>Enxada</b> com frutas na mochila para plantar, e a <b>Vara</b> nos rios para pescar!</p>
                </div>
            </div>
        `;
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
    state.inventoryOpen = false;
    state.placingCampfire = false;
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

export function getCraftTotalPages() {
    return isMobile ? 4 : 3;
}
export function getDisplayRecipes() {
    if (isMobile) {
        if (state.craftPage === 0) {
            return ["axe_wood", "pickaxe_wood", "spear", "campfire", "torch", "wood_convert", "wall_wood", "fishing_rod"];
        } else if (state.craftPage === 1) {
            return ["bow", "arrow", "axe_stone", "pickaxe_stone", "spear_stone", "axe_iron", "pickaxe_iron", "spear_iron"];
        } else if (state.craftPage === 2) {
            return ["axe_gold", "pickaxe_gold", "spear_gold", "knife_gold", "hoe_wood", "base_marker", "cabin", "bed"];
        } else {
            return ["chest", "gate_wood"];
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
        } else {
            return ["chest", "gate_wood"];
        }
    }
}
const itemsPerPage = 5;
export const MENU_TOGGLE_COOLDOWN = 50; // Cooldown de 0.5 segundos para re-clicar nas telas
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
            if (corPicker.marker && corPicker.marker.id) {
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
    drawCursorGamepad();
    ctx.restore();
}
// ---------- Morte com cama: tela diferenciada + renascer ----------
export function prepararTelaDeMorte() {
    const titulo = document.getElementById("gameOverTitle");
    const btnCama = document.getElementById("bedRespawnBtn");
    const btnNormal = document.getElementById("restartBtn");
    const msg = document.getElementById("deathMsg");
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

    // Proteção de nascimento: zumbis e onças por perto são afastados
    state.zombies.forEach(z => {
        if (z.active && Math.hypot(z.x - cama.x, z.y - cama.y) < 350) { z.active = false; z.noExplode = true; }
    });
    jaguars.forEach(j => {
        if (j.alive) {
            const dj = Math.hypot(j.x - cama.x, j.y - cama.y);
            if (dj < 350) {
                const ang = Math.atan2(j.y - cama.y, j.x - cama.x);
                j.x = Math.max(60, Math.min(MAP - 60, cama.x + Math.cos(ang) * 600));
                j.y = Math.max(60, Math.min(MAP - 60, cama.y + Math.sin(ang) * 600));
                j.estado = "vadiando";
            }
        }
    });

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
        return { chestOn: false, S: 85, g: isMobile ? 10 : 15, backY: isMobile ? 85 : (isWindowed ? 115 : 155) };
    }
    // Com baú aberto: baú (2x5) em cima, mochila (4x5) embaixo, tudo cabendo acima da hotbar
    const topo = 12;
    const rotulos = 68; // título do baú + rótulo da mochila + espaços
    const disponivel = canvas.height - 100 - topo;
    let S = Math.floor((disponivel - rotulos) / 6.5);
    S = Math.max(46, Math.min(85, S));
    const g = Math.max(6, Math.round(S * 0.12));
    const chestY = topo + 32;
    const chestH = 2 * S + g;
    return { chestOn: true, S, g, chestY, chestH, backLabelY: chestY + chestH + 22, backY: chestY + chestH + 36 };
}
function acharBauNoPonto(wx, wy) {
    const perto = SpatialGrid.getNearby(wx, wy);
    for (let i = 0; i < perto.length; i++) {
        const r = perto[i];
        if ((r.type === "chest" || r.type === "loot_bag") && r.alive && Math.hypot(wx - r.x, wy - r.y) <= r.r + 16) return r;
    }
    return null;
}
// Clique/toque no baú: abre se o jogador estiver a menos de 80px (e sem estrutura na mão para colocar)
export function tentarAbrirBau(wx, wy) {
    if (state.placingStructure || state.craftingOpen || state.inventoryOpen || player.dead) return false;
    const bau = acharBauNoPonto(wx, wy);
    if (!bau) return false;
    if (Math.hypot(player.x - bau.x, player.y - bau.y) >= 80) {
        hintSystem.show("CHEGUE MAIS PERTO DO BAÚ!", "alert");
        tocarSom(SONS.erro);
        return true;
    }
    state.activeChest = bau;
    state.inventoryOpen = true;
    state.craftingOpen = false;
    fecharAtaques();
    tocarSom(bau.type === "loot_bag" ? SONS.sacola_abrir : SONS.bau_abrir);
    return true;
}
// Mesmo sistema de arrastar/soltar da mochila (player.draggingItem), agora nos slots 0..9 do baú
export function handleChestSlotClick(slotIndex) {
    const bau = state.activeChest;
    if (!bau || !bau.alive) return;

    // 1. MÃO VAZIA: pega o item do baú
    if (player.draggingItem === null) {
        if (bau.slots[slotIndex] !== null) {
            player.draggingItem = bau.slots[slotIndex];
            player.draggingSourceIndex = null;
            player.draggingFromChest = bau;
            player.draggingSourceChestIndex = slotIndex;
            bau.slots[slotIndex] = null;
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
    if (bau.type === "chest" && bau.id) enviarBauAtualizado(bau.id, bau.slots);
    sincronizarRecursosDaMochila();
}
function desenharCaixaSlotBau(x, y, size, i) {
    const bau = state.activeChest;
    let item = bau.slots[i];
    const isSelected = (player.draggingFromChest === bau && player.draggingSourceChestIndex === i);
    if (isSelected && !item && player.draggingItem) item = player.draggingItem;

    const hover = mouse.x > x && mouse.x < x + size && mouse.y > y && mouse.y < y + size;

    ctx.save();
    ctx.fillStyle = hover ? "rgba(255, 220, 160, 0.20)" : "rgba(255, 220, 160, 0.09)";
    ctx.strokeStyle = "rgba(224, 184, 114, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 12);
    ctx.fill();
    ctx.stroke();

    if (item) {
        if (isSelected) ctx.globalAlpha = 0.35;
        drawItemPreview(ctx, x + size / 2, y + size / 2, item.id, 1.1);
        ctx.globalAlpha = 1.0;
        if (item.count > 1) {
            ctx.fillStyle = isSelected ? "rgba(255,255,255,0.4)" : "white";
            ctx.font = "bold 14px Arial";
            ctx.textAlign = "right";
            ctx.fillText(item.count, x + size - 10, y + size - 10);
        }
    }
    ctx.restore();
}
// Parte do desenho da mochila: o painel do baú (título + 10 slots em 2 linhas de 5)
function desenharPainelBau(L, startX_M, centerX) {
    const S = L.S, g = L.g;
    const larguraGrade = 5 * (S + g) - g;
    const px = centerX - (5 * (S + g)) / 2 - 14;
    const pw = larguraGrade + 28;

    ctx.save();
    ctx.fillStyle = "rgba(70, 45, 20, 0.45)";
    ctx.strokeStyle = "#c8a165";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(px, L.chestY - 34, pw, L.chestH + 46, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#e0b872";
    ctx.font = "bold 22px 'Arial Black', Arial";
    ctx.fillText(state.activeChest.type === "loot_bag" ? "ITENS CAÍDOS" : "BAÚ DE MADEIRA", centerX, L.chestY - 10);

    for (let i = 0; i < 10; i++) {
        const x = startX_M + (i % 5) * (S + g);
        const y = L.chestY + Math.floor(i / 5) * (S + g);
        desenharCaixaSlotBau(x, y, S, i);
    }

    ctx.fillStyle = "#2ecc71";
    ctx.font = "bold 18px 'Arial Black', Arial";
    ctx.fillText("MOCHILA", centerX, L.backLabelY);
    ctx.restore();
}
// ===========================================================================

// ===================== 🎒 SACOLA DE ITENS CAÍDOS + 🎮 CURSOR DO CONTROLE =====================
// Quando um baú com itens é destruído, o conteúdo cai numa sacola no chão.
// A sacola abre com o mesmo painel do baú (clique/toque a menos de 80px) e some quando esvazia.
export function criarSacolaDeItens(x, y, slots) {
    const id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
    const copia = new Array(10).fill(null);
    for (let i = 0; i < 10; i++) copia[i] = (slots && slots[i]) ? { id: slots[i].id, count: slots[i].count } : null;
    const bag = { type: "loot_bag", x, y, r: 18, hp: 1, maxHp: 1, alive: true, id, slots: copia };
    state.resources.push(bag);
    SpatialGrid.insertStatic(bag);
    return bag;
}
export function removerSacola(bag) {
    if (!bag || !bag.alive) return;
    bag.alive = false;
    bag.destroyedFx = true;
    SpatialGrid.removeStatic(bag);
    createParticles(bag.x, bag.y, "#bcaaa4", 6, 0.9);
}
// Baú/sacola mais próximo (para o controle abrir sem mouse)
export function bauMaisProximo() {
    const perto = SpatialGrid.getNearby(player.x, player.y);
    let melhor = null, menor = 80;
    for (let i = 0; i < perto.length; i++) {
        const r = perto[i];
        if ((r.type === "chest" || r.type === "loot_bag") && r.alive) {
            const dd = Math.hypot(player.x - r.x, player.y - r.y);
            if (dd < menor) { menor = dd; melhor = r; }
        }
    }
    return melhor;
}
// 🎮 Navegação da mochila/baú com o controle: D-Pad move, X pega/solta, Círculo fecha
const gpCursor = { row: 0, col: 0, pronto: false };
function gpLinhasInventario() {
    const rows = [];
    if (state.activeChest) { rows.push({ reg: "chest", base: 0, n: 5 }); rows.push({ reg: "chest", base: 5, n: 5 }); }
    for (let r = 0; r < 4; r++) rows.push({ reg: "back", base: 7 + r * 5, n: 5 });
    rows.push({ reg: "hot", base: 0, n: 7 });
    return rows;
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
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Analógico Dir.: mover   X: selecionar/comprar   O: fechar", canvas.width / 2, canvas.height - 108);
    ctx.restore();
}
export function drawFullscreenInventory() {
    if (!state.inventoryOpen) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Fundo uniforme escuro
    ctx.fillStyle = "rgba(11, 18, 32, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const centerX = canvas.width / 2;
    
    // --- LÓGICA DE TAMANHO DINÂMICO (PC vs MOBILE) ---
    const isWindowed = canvas.height < 750;
    const L = getInvLayout(); // com baú aberto o layout muda (baú em cima, mochila embaixo)
    const slotSize = L.S;
    const gap = L.g;
    const gridStartY = L.backY;

    // TÍTULO
    if (!L.chestOn) {
        ctx.textAlign = "center";
        ctx.fillStyle = "#2ecc71";
        ctx.font = isMobile ? "bold 40px 'Arial Black'" : "bold 56px 'Arial Black'";
        if (!isLowPerf) {
            ctx.shadowBlur = 15;
            ctx.shadowColor = "#2ecc71";
        }
        ctx.fillText("MOCHILA", centerX, isMobile ? 55 : (isWindowed ? 68 : 85));
        ctx.shadowBlur = 0;
    }

    // Grade da Mochila (4x5 - Slots 7 ao 26)
    const startX_M = centerX - (5 * (slotSize + gap)) / 2;
    for (let i = 0; i < 20; i++) {
        let idx = i + 7;
        let x = startX_M + (i % 5) * (slotSize + gap);
        let y = gridStartY + Math.floor(i / 5) * (slotSize + gap);
        desenharCaixaSlot(x, y, slotSize, idx);
    }

    // 📦 Painel do baú (10 slots em 2 linhas de 5)
    if (L.chestOn) desenharPainelBau(L, startX_M, centerX);

    // Item sendo arrastado flutuando no mouse (SÓ APARECE NO PC)
    if (player.draggingItem && !isMobile) {
        ctx.globalAlpha = 0.8;
        const dragX = gpCursorPos.ativo ? gpCursorPos.x : mouse.x;
        const dragY = gpCursorPos.ativo ? gpCursorPos.y : mouse.y;
        drawItemPreview(ctx, dragX, dragY, player.draggingItem.id, 1.2);
        ctx.globalAlpha = 1.0;
    }

    // Botão Fechar Mobile
    if (isMobile) {
        ctx.fillStyle = "#e74c3c";
        ctx.beginPath();
        ctx.roundRect(20, 20, 100, 45, 10);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 16px Arial";
        ctx.textAlign = "center";
        ctx.fillText("FECHAR", 70, 48);
    }

    // --- TOOLTIP DE DESCRIÇÃO (SÓ NO PC) ---
    if (!isMobile) {
        const descricoes = {
            wood: "Madeira bruta coletada de árvores. Usada em construções e ferramentas.",
            stone: "Pedra mineral. Usada para ferramentas reforçadas e forjas.",
            gold: "Ouro raro das montanhas. Usado para fabricar equipamentos de elite.",
            sticks: "Gravetos recolhidos do chão. Base essencial de todas as receitas.",
            campfire: "Fogueira. Aquece o corpo no frio e afasta a escuridão da noite.",
            wall_wood: "Cerca de Madeira (400 HP). Bloqueia a passagem de monstros e predadores. [R para girar]",
            gate_wood: "Portão de Madeira (450 HP). Abre automaticamente para você e seu clã, mas bloqueia zumbis e inimigos. [R para girar]",
            base_marker: "Localizador de Terreno. Marca sua base no minimapa com a cor que você escolher.",
            cabin: "Cabana de Abrigo (600 HP). Dentro dela você se esconde dos zumbis e da onça e se aquece do frio e da chuva.",
            bed: "Cama de Madeira. Se você morrer, poderá renascer nela com 50% de vida e fome.",
            chest: "Baú de Madeira (400 HP). Guarda até 10 slots de itens. Chegue perto e clique/toque nele para abrir.",
            torch: "Tocha de fogo. Ilumina e aquece. Aperte 'F' para equipar no corpo e liberar as mãos.",
            spear: "Lança pontiaguda. Alcance longo excelente para manter distância dos zumbis.",
            spear_stone: "Lança de Pedra reforçada. Mais dano e resistência contra feras.",
            spear_gold: "Lança de Ouro nobre. Altíssimo dano de perfuração.",
            axe_wood: "Machado de Madeira. Ideal para cortar árvores e coletar madeira.",
            axe_stone: "Machado de Pedra. Derruba árvores grandes muito mais rápido.",
            axe_gold: "Machado de Ouro. O cortador de madeira mais veloz da floresta.",
            pickaxe_wood: "Picareta de Madeira. Minera pedras normais.",
            pickaxe_stone: "Picareta de Pedra. Capaz de quebrar pedras e extrair veios de ouro.",
            pickaxe_gold: "Picareta de Ouro. Mineração instantânea de minérios.",
            knife_gold: "Faca de Caça Dourada. Garante o dobro de penas e carnes ao abater presas.",
            hoe_wood: "Enxada. Use uma fruta (semente) na mochila pra plantar; volte depois pra colher 3x.",
            bow: "Arco de Caça. Segure para tensionar a corda e atirar flechas à distância.",
            arrow: "Flecha pontiaguda. Munição para o arco (máx 30 por slot).",
            feather: "Penas de pássaro. Material leve usado na fabricação de flechas.",
            apple: "Maçã suculenta (+6 Comida / +2 Vida). Recupere energia no inventário ou botão direito.",
            grape: "Cacho de Uva (+8 Comida / +3 Vida). Fruta doce e nutritiva.",
            pepper: "Pimenta ardente (+4 Comida / +15 Aquecimento). Concede +25% de velocidade por 5s!",
            coconut: "Coco da praia (+20 Comida / +5 Vida). Excelente refeição tropical.",
            meat: "Carne de Caça (+50 Comida / +10 Vida). Sustenta metade da sua fome.",
            fish: "Peixe do Rio (+40 Comida / +10 Vida). Pescado fresco e nutritivo.",
            iron: "Ferro mineral das montanhas. Usado em ferramentas resistentes e no Relógio.",
            axe_iron: "Machado de Ferro. Corta árvores mais rápido que o de pedra.",
            pickaxe_iron: "Picareta de Ferro. Minera pedra, ferro e ouro com agilidade.",
            spear_iron: "Lança de Ferro. Ótimo alcance e dano alto contra monstros."
        };

        let itemHover = null;
        for (let i = 0; i < 27; i++) {
            let sx, sy;
            if (i < 7) {
                const hs = 70, hg = 12, tw = (7 * hs) + (6 * hg);
                sx = ((canvas.width - tw) / 2) + i * (hs + hg);
                sy = canvas.height - 95;
                if (mouse.x >= sx && mouse.x <= sx + hs && mouse.y >= sy && mouse.y <= sy + hs) itemHover = player.slots[i];
            } else {
                const idx = i - 7;
                sx = startX_M + (idx % 5) * (slotSize + gap);
                sy = gridStartY + Math.floor(idx / 5) * (slotSize + gap);
                if (mouse.x >= sx && mouse.x <= sx + slotSize && mouse.y >= sy && mouse.y <= sy + slotSize) itemHover = player.slots[i];
            }
        }

        if (L.chestOn) {
            for (let ci = 0; ci < 10; ci++) {
                const cx = startX_M + (ci % 5) * (slotSize + gap);
                const cy = L.chestY + Math.floor(ci / 5) * (slotSize + gap);
                if (mouse.x >= cx && mouse.x <= cx + slotSize && mouse.y >= cy && mouse.y <= cy + slotSize) itemHover = state.activeChest.slots[ci];
            }
        }

        if (itemHover && descricoes[itemHover.id]) {
            const txt = descricoes[itemHover.id];
            ctx.font = "bold 13px Arial";
            const tw = Math.min(280, ctx.measureText(txt).width + 20);
            const boxX = Math.min(canvas.width - 300, mouse.x + 15);
            const boxY = Math.min(canvas.height - 90, mouse.y + 15);

            ctx.fillStyle = "rgba(10, 20, 15, 0.95)";
            ctx.strokeStyle = "#2ecc71";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(boxX, boxY, 290, 60, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#f1c40f";
            ctx.font = "bold 13px Arial";
            ctx.textAlign = "left";
            ctx.fillText(itemHover.id.toUpperCase().replace("_", " "), boxX + 12, boxY + 20);

            ctx.fillStyle = "#fff";
            ctx.font = "11px Arial";
            wrapText(ctx, txt, boxX + 12, boxY + 36, 265, 14);
        }
    }
    drawCursorGamepad();
    ctx.restore();
}
function desenharCaixaSlot(x, y, size, index) {
    let item = player.slots[index];
    const isSelected = (player.draggingSourceIndex === index);
    
    if (isSelected && !item && player.draggingItem) item = player.draggingItem;

    const hover = mouse.x > x && mouse.x < x + size && mouse.y > y && mouse.y < y + size;
    const active = (index === state.activeSlot && index < 7);

    ctx.save();
    ctx.fillStyle = hover ? "rgba(255, 255, 255, 0.12)" : "rgba(255, 255, 255, 0.05)";
    // Amarelo removido da mochila também
    ctx.strokeStyle = active ? "#2ecc71" : "rgba(255,255,255,0.2)";
    ctx.lineWidth = active ? 4 : 2;

    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 12);
    ctx.fill();
    ctx.stroke();

    if (item) {
        if (isSelected) ctx.globalAlpha = 0.35;
        drawItemPreview(ctx, x + size/2, y + size/2, item.id, 1.1);
        ctx.globalAlpha = 1.0;

        if (item.count > 1) {
            ctx.fillStyle = isSelected ? "rgba(255,255,255,0.4)" : "white";
            ctx.font = "bold 14px Arial";
            ctx.textAlign = "right";
            ctx.fillText(item.count, x + size - 10, y + size - 10);
        }
    }
    ctx.restore();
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
    const arrowX = canvas.width - (isMobile ? 40 : 80);
    const arrowY = canvas.height / 2;
    const arrowRadius = isMobile ? 25 : 45;
    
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
    if ((r.sticks || 0) > player.sticks) return false;
    if ((r.feather || 0) > player.feather) return false;
    if ((r.iron || 0) > player.iron) return false;
    if ((r.gold || 0) > player.gold) return false; // --- ADICIONADO VERIFICAÇÃO DE OURO ---
    return true;
}
export function tryCraft(id) {
  const r = recipes[id];
  if (!r) return;

  // Verificação de Recursos
  const canCraft = (player.wood >= (r.wood || 0)) &&
                   (player.stone >= (r.stone || 0)) &&
                   (player.sticks >= (r.sticks || 0)) &&
                   (player.feather >= (r.feather || 0)) &&
                   (player.gold >= (r.gold || 0)) &&
                   (player.iron >= (r.iron || 0));
  if (canCraft) {
    // SE FOR REFINAR MADEIRA: o item adicionado é "wood", e não "wood_convert"!
    const itemAdicionado = (id === "wood_convert") ? "wood" : id;
    const qtdAdicionada = r.yield || 1;

    const sucesso = adicionarAoInventario(itemAdicionado, qtdAdicionada);

    if (sucesso) {
      tocarSom(SONS.compra); 
      // Subtrai os recursos gastos
      player.wood -= (r.wood || 0);
      player.stone -= (r.stone || 0);
      player.sticks -= (r.sticks || 0);
      player.feather -= (r.feather || 0);
      player.gold -= (r.gold || 0);
      if (r.wood) gastarDoInventario("wood", r.wood);
      if (r.stone) gastarDoInventario("stone", r.stone);
      if (r.sticks) gastarDoInventario("sticks", r.sticks);
      if (r.feather) gastarDoInventario("feather", r.feather);
      if (r.iron) gastarDoInventario("iron", r.iron);
      if (r.gold) gastarDoInventario("gold", r.gold);
      
      // SE FOR REFINAR MADEIRA: Soma a madeira no contador para poder comprar o machado!
      if (id === "wood_convert") {
          player.wood = Math.min(LIMITES.recursos, player.wood + qtdAdicionada);
      }

      // Se fabricou algo que vai para a hotbar, atualiza a arma visual
      const itemNaMao = player.slots[state.activeSlot];
      player.weapon = getWeaponIndexFromKey(itemNaMao ? itemNaMao.id : "hand");
    } else {
      tocarSom(SONS.erro); // Inventário cheio
    }
  } else {
    tocarSom(SONS.erro); // Falta recurso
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
            if (bauOrigem.type === "chest" && bauOrigem.id) enviarBauAtualizado(bauOrigem.id, bauOrigem.slots);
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
    // 1. MÃO ESTÁ VAZIA: pega o item do slot
    if (player.draggingItem === null) {
        if (player.slots[index] !== null) {
            player.draggingItem = player.slots[index];
            player.draggingSourceIndex = index;
            player.slots[index] = null; // Retira do slot para a mão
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
}
export function fecharInventario() {
    const tinhaBau = Boolean(state.activeChest && state.activeChest.type === "chest");
    if (state.inventoryOpen) {
        devolverItemArrastado();
        state.inventoryOpen = false;
    }
    state.activeChest = null;
    if (tinhaBau) tocarSom(SONS.bau_fechar);
}
export function drawCraftingMenu() {
    if (!state.craftingOpen) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ctx.fillStyle = "rgba(11, 18, 32, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.fillStyle = "#2ecc71";
    ctx.font = isMobile ? "bold 36px 'Arial Black'" : "bold 56px 'Arial Black'";
    ctx.fillText("BANCADA DE CRIAÇÃO", canvas.width / 2, isMobile ? 55 : 85);

    const displayKeys = getDisplayRecipes();

    displayKeys.forEach((key, i) => {
        const item = recipes[key];
        const pos = getCraftItemPos(i); 
        const canAfford = checkResources(key);

        ctx.fillStyle = canAfford ? "rgba(46, 204, 113, 0.12)" : "rgba(231, 76, 60, 0.06)";
        ctx.strokeStyle = canAfford ? "#2ecc71" : "#e74c3c";
        ctx.lineWidth = 3 * pos.s;
        ctx.beginPath();
        ctx.roundRect(pos.x, pos.y, pos.w, pos.h, 12 * pos.s);
        ctx.fill();
        ctx.stroke();

        drawItemPreview(ctx, pos.x + pos.w / 2, pos.y + pos.h / 2 - (12 * pos.s), key, 1.25 * pos.s);

        ctx.fillStyle = "#fff";
        ctx.font = `bold ${Math.round(15 * pos.s)}px Arial`;
        ctx.fillText(item.name.toUpperCase(), pos.x + pos.w / 2, pos.y + (24 * pos.s));

        let costX = pos.x + (16 * pos.s);
        let costY = pos.y + pos.h - (26 * pos.s);
        const iconS = 13 * pos.s;
        
        const regs = [
            { val: item.wood, color: "#8d6e63", pV: player.wood },
            { val: item.stone, color: "#757575", pV: player.stone },
            { val: item.sticks, color: "#d2b48c", pV: player.sticks },
            { val: item.gold, color: "#f1c40f", pV: player.gold },
            { val: item.feather, color: "#eceff1", pV: player.feather },
            { val: item.iron, color: "#b0bec5", pV: player.iron }
        ];

        regs.forEach(r => {
            if (r.val > 0) {
                ctx.fillStyle = r.color;
                ctx.fillRect(costX, costY, iconS, iconS);
                ctx.fillStyle = (r.pV >= r.val) ? "#fff" : "#ff4d4d";
                ctx.font = `bold ${Math.round(11 * pos.s)}px Arial`;
                ctx.textAlign = "left";
                ctx.fillText(`${r.pV}/${r.val}`, costX + iconS + (4 * pos.s), costY + iconS - (2 * pos.s));
                costX += (50 * pos.s);
            }
        });
        ctx.textAlign = "center";
    });

    if (isMobile) {
        ctx.fillStyle = "#e74c3c";
        ctx.beginPath(); ctx.roundRect(20, 20, 100, 45, 10); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "bold 16px Arial"; ctx.textAlign = "center";
        ctx.fillText("FECHAR", 70, 48);
    }

    const arrowX = canvas.width - (isMobile ? 40 : 80);
    const arrowY = canvas.height / 2;
    ctx.fillStyle = "#2ecc71";
    ctx.beginPath(); ctx.arc(arrowX, arrowY, isMobile ? 25 : 36, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `bold ${isMobile ? 20 : 28}px Arial`; ctx.textAlign = "center";
    const lastPage = getCraftTotalPages() - 1;
    ctx.fillText(state.craftPage === lastPage ? "←" : "→", arrowX, arrowY + (isMobile ? 7 : 10));
    
    drawCursorGamepad();
    ctx.restore();
}
window.renascerNaCama = renascerNaCama;
