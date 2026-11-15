// 🖥️ HUD: hotbar, temperatura, dicas, minigame de pesca, HUD mobile e ajuste de tela

import { GAME_HEIGHT, GAME_WIDTH, MAP, MOUNTAIN_COLOR, SAND_COLOR, SAND_WIDTH } from '../core/constants.js';
import { drawItemPreview } from './drawings.js';
import { circularRiver, mountains, rivers } from '../world/map.js';
import { breuCanvas, canvas, ctx, isMobile, lightCanvas, state } from '../core/state.js';
import { camX, camY, marcadoresBase, pescaGame, player } from '../entities/player.js';
import { joystick, touchAim, touchMove } from './input.js';

function resize(){
  const screenW = window.innerWidth;
  const screenH = window.innerHeight;

  if (!isMobile) {
    canvas.width = screenW;
    canvas.height = screenH;
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";
    canvas.style.position = "fixed";
    canvas.style.left = "0";
    canvas.style.top = "0";
    canvas.style.transform = "none";
  } else {
    // 📱 ADAPTAÇÃO DINÂMICA:
    // Em pé: aplica barras pretas em cima e embaixo mantendo a proporção 16:9.
    // Deitado: expande e preenche a tela proporcionalmente.
    const scale = Math.min(screenW / GAME_WIDTH, screenH / GAME_HEIGHT);

    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;

    canvas.style.width = Math.round(GAME_WIDTH * scale) + "px";
    canvas.style.height = Math.round(GAME_HEIGHT * scale) + "px";
    canvas.style.position = "absolute";
    canvas.style.left = "50%";
    canvas.style.top = "50%";
    canvas.style.transform = "translate(-50%, -50%)";
  }
// Ajusta os buffers de luz junto com a tela
  lightCanvas.width = canvas.width;
  lightCanvas.height = canvas.height;
  breuCanvas.width = canvas.width;
  breuCanvas.height = canvas.height;
  
  document.body.style.background = "#000";
}
// Ouvintes para virar a tela na mesma hora que você girar o celular ou voltar da aba:
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => {
    setTimeout(resize, 100);
    setTimeout(resize, 300);
});
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        state.lastTime = performance.now();
        setTimeout(resize, 100);
    }
});
// 🔥 RECALIBRA AUTOMATICAMENTE AO VOLTAR PARA A ABA DO JOGO:
function reajustarAoVoltar() {
    state.lastTime = performance.now(); // Reseta o relógio para o tempo não pular
    setTimeout(resize, 50);
    setTimeout(resize, 200); // Garante a proporção assim que o navegador reestabiliza
}
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) reajustarAoVoltar();
});
window.addEventListener("focus", reajustarAoVoltar);
export function entrarFullscreen() {
    try {
        const elem = document.documentElement;
        if (elem.requestFullscreen) {
            elem.requestFullscreen().catch(() => {});
        } else if (elem.webkitRequestFullscreen) {
            elem.webkitRequestFullscreen();
        }
        
        if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
        }
    } catch(e) {
        console.log("Modo tela cheia não suportado neste navegador");
    }
}
// Executa o ajuste de tela cheia ao abrir o jogo:
resize();
export function drawMinigamePesca() {
    const g = pescaGame;
    if (!g.ativa || !state.isFishing || player.anzolDestX == null || player.dead) return;

    const sx = player.anzolDestX - camX();
    const sy = player.anzolDestY - camY();
    const bw = 22, bh = 140;
    let bx = sx + 40;
    let by = sy - bh / 2 - 10;
    bx = Math.max(16, Math.min(canvas.width - bw - 60, bx));
    by = Math.max(40, Math.min(canvas.height - bh - 120, by));

    const T = Math.max(0, Math.min(1, g.tensao));
    const dentro = Math.abs(g.tensao - g.alvo) <= g.largura / 2;

    ctx.save();

    // Anel de progresso ao redor da boia
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#7CFC9A";
    ctx.beginPath(); ctx.arc(sx, sy, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g.prog); ctx.stroke();

    // Fundo da barra
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(bx - 4, by - 4, bw + 8 + 14, bh + 8);

    // Zonas de perigo (topo = estoura, base = frouxo)
    ctx.fillStyle = "rgba(255,60,60,0.40)";
    ctx.fillRect(bx, by, bw, bh * 0.08);
    ctx.fillRect(bx, by + bh * 0.95, bw, bh * 0.05);

    // Zona verde alvo
    const topoAlvo = Math.max(0, Math.min(1, 1 - (g.alvo + g.largura / 2)));
    const altAlvo = Math.min(g.largura, 1 - topoAlvo);
    ctx.fillStyle = dentro ? "rgba(90,255,150,0.75)" : "rgba(90,255,150,0.45)";
    ctx.fillRect(bx, by + topoAlvo * bh, bw, altAlvo * bh);

    // Marcador de tensão
    const my = by + (1 - T) * bh;
    ctx.fillStyle = dentro ? "#ffffff" : "#ffd54f";
    ctx.fillRect(bx - 5, my - 3, bw + 10, 6);

    // Barra de progresso lateral
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + bw + 5, by, 6, bh);
    ctx.fillStyle = "#7CFC9A";
    ctx.fillRect(bx + bw + 5, by + bh * (1 - g.prog), 6, bh * g.prog);

    // Texto pulsante
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px 'Segoe UI', Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const pulsa = Math.floor(Date.now() / 250) % 2 === 0;
    ctx.fillText(pulsa ? (isMobile ? "TOQUE!" : "CLIQUE!") : "NO RITMO!", bx + bw / 2 + 6, by - 8);

    ctx.restore();
}
// Localize onde você definiu o hintSystem e adicione/atualize estes pontos:
export const hintSystem = {
    currentText: "",
    displayText: "",
    type: "tip", 
    opacity: 0,
    charIndex: 0,
    
    // --- CONTADORES DE TEMPO CONECTADOS AO JOGO ---
    timerCount: 0,   // Segundos restantes (em frames)
    typeTimer: 0,    // Velocidade de escrita (em frames)
    cycleCount: 300, // Intervalo para nova dica (~5 segundos iniciais)
    activeAlert: false,

    randomTips: [
        "DICA: Pegue gravetos no chão e depois fabrique ferramentas.",
        "DICA: Colete madeira para manter sua fogueira acesa.",
        "DICA: A noite é perigosa, não fique sem luz!",
        "DICA: As rochas nas montanhas são essenciais para ferramentas melhores.",
        "DICA: Frutas, peixes e animais recuperam sua fome.",
        "DICA: Use a vara de pesca perto de rios para conseguir alimento.",
        "DICA: A chuva e a noite faz sua temperatura cair mais rápido.",
        "DICA: Em noites de Lua de Sangue, os zumbis são muito mais agressivos.",
        "DICA: Correr consome muita stamina, use o Shift com sabedoria.",
        "DICA: Ficar perto de uma fogueira recupera sua temperatura rapidamente.",
        "DICA: Se ficar exausto, você andará mais devagar até recuperar fôlego.",
        "DICA: Onças são agressivas; evite se aproximar se estiver fraco.",
        "DICA: O ouro é raro e necessário para as melhores ferramentas no jogo.",
        "DICA: Comer frutas ajuda na fome, mas não recupera tanta fome quanto carne.",
        "DICA: Não ataque a onça se caso estiver sem ferramentas fortes.",
        "DICA: Durante o dia, o sol ajuda a manter sua temperatura estável.",
        "DICA: Nadar em rios reduz drasticamente sua velocidade de movimento.",
        "DICA: Arbustos de frutas levam 2 minutos para crescer novamente.",
        "DICA: Estar bem alimentado ajuda seu HP a regenerar sozinho.",
        "DICA: Se estiver com muito frio, sua velocidade de movimento será reduzida.",
        "DICA: Use a tocha para explorar e se manter aquecido durante a noite.",
        "DICA: Clique na tocha duas vezes para equipar ela e conseguir equipar outra ferramenta.",
        "DICA: Zumbis param de nascer e fogem assim que o sol nasce.",
        "DICA: Cada noite tem uma fase da lua diferente; algumas ajudam e outras deixam tudo mais perigoso.",
        "DICA: Zumbis Explosivos piscam antes de estourar. Mate-os de longe ou corra!",
        "DICA: Brutamontes são lentos, mas aguentam muito dano. Use a distância a seu favor.",
        "DICA: Construir uma base perto de recursos facilita sua sobrevivência.",
        "DICA: Se esconder em arbustos pode te ajudar a evitar a onça.",
        "DICA: Creia em Jesus como único e suficiente salvador! se quiser sobreviver."
    ],
    show: function(txt, type = "tip") {
        if (this.currentText === txt && this.opacity > 0) return; 
        this.currentText = txt;
        this.displayText = "";
        this.charIndex = 0;
        this.type = type;
        this.opacity = 1;
        this.typeTimer = 0;
        
        // 9 segundos convertidos em tempo de jogo (~540 frames)
        this.timerCount = 540; 
        if (type === "alert") this.activeAlert = true;
    },

    update: function() {
        // 1. Escrita letra por letra (Utiliza o tempo de frames 'dt')
        if (this.charIndex < this.currentText.length) {
            this.typeTimer += 1 * state.dt;
            if (this.typeTimer >= 2.4) { 
                this.displayText += this.currentText[this.charIndex];
                this.charIndex++;
                this.typeTimer = 0;
            }
        }

        // 2. Contagem para sumir (Utiliza o tempo de frames 'dt')
        if (this.timerCount > 0) {
            this.timerCount -= 1 * state.dt;
        } else if (this.opacity > 0) {
            this.opacity -= 0.02 * state.dt;
            if (this.opacity <= 0) {
                this.opacity = 0;
                this.activeAlert = false;
            }
        }

        // 3. Contagem para nova dica aleatória (Utiliza o tempo de frames 'dt')
        if (this.opacity <= 0) {
            if (this.cycleCount > 0) {
                this.cycleCount -= 1 * state.dt;
            } else {
                let dicaAleatoria = this.randomTips[Math.floor(Math.random() * this.randomTips.length)];
                this.show(dicaAleatoria, "tip");
                // Define novo intervalo entre 25 a 45 segundos de jogo
                this.cycleCount = 1500 + Math.random() * 1200;
            }
        }
    }
};
export function drawLuaIndicador() {
    if (state.isDay || !state.currentMoon || !state.isGameStarted || player.dead) return;
    ctx.save();
    const txt = `${state.currentMoon.emoji} ${state.currentMoon.nome} · ${state.currentMoon.dificuldade}`;
    ctx.font = "bold 18px 'Segoe UI', Arial";
    const w = ctx.measureText(txt).width + 30;
    const x = canvas.width / 2 - w / 2, y = 10;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, 28, 14); else ctx.rect(x, y, w, 28);
    ctx.fill();
    ctx.fillStyle = state.currentMoon.cor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(txt, canvas.width / 2, y + 15);
    ctx.restore();
}
export function drawLuaBanner() {
    if (state.moonBannerTimer <= 0 || !state.currentMoon || !state.isGameStarted) return;
    const total = 300;
    const a = Math.max(0, Math.min(1, state.moonBannerTimer / 40, (total - state.moonBannerTimer) / 30));
    const esc = Math.min(1, canvas.width / 900);
    const cx = canvas.width / 2, cy = canvas.height * 0.25;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${Math.round(64 * esc)}px Arial`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(state.currentMoon.emoji, cx, cy);
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 8;
    ctx.font = `bold ${Math.round(40 * esc)}px 'Segoe UI', Arial`;
    ctx.fillStyle = state.currentMoon.cor;
    ctx.fillText(state.currentMoon.nome.toUpperCase(), cx, cy + 55 * esc);
    ctx.font = `${Math.round(20 * esc)}px 'Segoe UI', Arial`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Dificuldade: " + state.currentMoon.dificuldade, cx, cy + 90 * esc);
    ctx.font = `${Math.round(18 * esc)}px 'Segoe UI', Arial`;
    ctx.fillStyle = "#e0e0e0";
    ctx.fillText(state.currentMoon.desc, cx, cy + 120 * esc);
    ctx.restore();
    state.moonBannerTimer--;
}
export function drawBloodMoonText(){
    if(state.showBloodMoonText > 0){
        ctx.save();
        ctx.font = "64px Arial Black";
        ctx.fillStyle = "red";
        ctx.textAlign = "center";
        ctx.fillText("LUA DE SANGUE", canvas.width/2, canvas.height/2);
        ctx.restore();
        state.showBloodMoonText--;
    }
}
export function drawJoystick(){
  // 🔥 CORREÇÃO: Adicione "|| !isGameStarted" para sumir com o joystick do menu
  if(!isMobile || !touchMove.active || !state.isGameStarted) return;

  const baseX = touchMove.startX;
  const baseY = touchMove.startY;
  let dx = touchMove.dx;
  let dy = touchMove.dy;

  // limite do knob
  const dist = Math.hypot(dx, dy);
  if(dist > joystick.radius){
    dx = dx / dist * joystick.radius;
    dy = dy / dist * joystick.radius;
  }

  // base do joystick
  ctx.beginPath();
  ctx.arc(baseX, baseY, joystick.radius, 0, Math.PI*2);
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fill();

  // knob
  ctx.beginPath();
  ctx.arc(baseX + dx, baseY + dy, joystick.knobRadius, 0, Math.PI*2);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fill();
}
export function drawAimJoystick(){
  if(!isMobile || !touchAim.active || !state.isGameStarted) return;

  const baseX = touchAim.startX;
  const baseY = touchAim.startY;
  let dx = touchAim.dx;
  let dy = touchAim.dy;

  // Usa os mesmos limites exatos do analógico de movimento (55px e 22px)
  const dist = Math.hypot(dx, dy);
  if(dist > joystick.radius){
    dx = dx / dist * joystick.radius;
    dy = dy / dist * joystick.radius;
  }

  // Base do analógico (Mesmo tamanho: 55)
  ctx.beginPath();
  ctx.arc(baseX, baseY, joystick.radius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
  ctx.fill();

  // Botão central do analógico (Mesmo tamanho: 22)
  ctx.beginPath();
  ctx.arc(baseX + dx, baseY + dy, joystick.knobRadius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.fill();
}
export function drawMobileHUD() {
    if (!isMobile || !state.isGameStarted) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); // Trava o HUD na tela do celular

    // Coordenadas do player projetadas na tela
    const sPX = player.x - camX();
    const sPY = player.y - camY();

    // --- 📊 BARRAS (MAIS PARA A ESQUERDA) ---
    ctx.save();
    if (sPX < 250 && sPY < 120) {
        ctx.globalAlpha = 0.25; 
    }
    let barY = 85;
    const barW = 180;
    const sx = 20;
    
    const bars = [
        { name: "HP", color: "#e74c3c", val: player.hp, max: player.maxHp, icon: "❤️" },
        { name: "STAMINA", color: player.exhausted ? "#95a5a6" : "#f1c40f", val: player.stamina, max: player.maxStamina, icon: "⚡" },
        { name: "FOOD", color: "#ff9800", val: player.food, max: player.maxFood, icon: "🍗" }
    ];

    bars.forEach(bar => {
        ctx.fillStyle = "#fff"; ctx.font = "bold 14px Arial";
        ctx.textAlign = "left";
        ctx.fillText(`${bar.icon} ${bar.name}`, sx, barY + 12);
        ctx.fillStyle = "rgba(0,0,0,0.5)"; 
        ctx.fillRect(sx + 90, barY, barW, 14);
        ctx.fillStyle = bar.color; 
        ctx.fillRect(sx + 90, barY, barW * (bar.val / bar.max), 14);
        barY += 28;
    });
    ctx.restore();

    // --- 🟢 BOTÕES DE MENU LADO A LADO ---
    ctx.save();
    // Transparência se o player estiver passando por trás dos botões do topo
    if (sPX > canvas.width / 2 - 180 && sPX < canvas.width / 2 + 180 && sPY < 110) {
        ctx.globalAlpha = 0.25;
    }

    // Botão Verde (CRAFTING)
    const bw = 150, bh = 70, bx = (canvas.width / 2) - 155, by = 15;
    ctx.fillStyle = "#2ecc71"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
    ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center";
    ctx.fillText("CRAFTING", bx + bw/2, by + bh/2 + 7);

    // Botão Azul (ITENS)
    const btnW = 150, btnH = 70, btnX = (canvas.width / 2) + 5, btnY = 15;
    ctx.fillStyle = "#3498db"; ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(btnX, btnY, btnW, btnH);
    ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center";
    ctx.fillText("ITENS", btnX + btnW / 2, btnY + btnH / 2 + 7);
    ctx.restore();

const configBtnX = canvas.width - 240; 
const configBtnY = 15;
const configBtnW = 60;
const configBtnH = 60;

ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
ctx.strokeStyle = "#2ecc71";
ctx.lineWidth = 2;
ctx.beginPath();
ctx.roundRect(configBtnX, configBtnY, configBtnW, configBtnH, 10);
ctx.fill();
ctx.stroke();

ctx.fillStyle = "#fff";
ctx.font = "30px Arial";
ctx.textAlign = "center";
ctx.fillText("⚙️", configBtnX + configBtnW/2, configBtnY + configBtnH/2 + 10);
const chatBtnX = canvas.width - 310;
const chatBtnY = 15;
const chatBtnW = 60;
const chatBtnH = 60;

ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
ctx.strokeStyle = "#3498db";
ctx.lineWidth = 2;
ctx.beginPath();
ctx.roundRect(chatBtnX, chatBtnY, chatBtnW, chatBtnH, 10);
ctx.fill();
ctx.stroke();

ctx.fillStyle = "#fff";
ctx.font = "28px Arial";
ctx.textAlign = "center";
ctx.fillText("💬", chatBtnX + chatBtnW / 2, chatBtnY + chatBtnH / 2 + 10);

const itemAtivoM = player.slots[state.activeSlot];
const consumiveisM = ["apple", "grape", "pepper", "meat", "fish", "coconut"];

if (itemAtivoM && consumiveisM.includes(itemAtivoM.id) && !state.inventoryOpen && !state.craftingOpen) {
    // Botão maior (95px), mais afastado e posicionado mais no alto:
    const eatBtnSize = 95;
    const eatBtnX = canvas.width - 150;
    const eatBtnY = canvas.height - 310;

    const iconesAlimentos = {
        apple: "🍏", grape: "🍇", pepper: "🌶️",
        meat: "🍖", fish: "🐟", coconut: "🥥"
    };
    const iconeAtual = iconesAlimentos[itemAtivoM.id] || "🍏";

    ctx.save();
    ctx.fillStyle = "rgba(46, 204, 113, 0.45)";
    ctx.strokeStyle = "#2ecc71";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(eatBtnX + eatBtnSize/2, eatBtnY + eatBtnSize/2, eatBtnSize/2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.fillText("COMER", eatBtnX + eatBtnSize/2, eatBtnY + eatBtnSize/2 - 6);
    ctx.font = "30px Arial";
    ctx.fillText(iconeAtual, eatBtnX + eatBtnSize/2, eatBtnY + eatBtnSize/2 + 26);
    ctx.restore();
}
// Botão de Rotacionar Cerca no Mobile
if (state.placingStructure === "wall_wood") {
    const rotBtnX = canvas.width - 240;
    const rotBtnY = canvas.height - 310;
    const rotBtnSize = 75;

    ctx.save();
    ctx.fillStyle = "rgba(52, 152, 219, 0.5)";
    ctx.strokeStyle = "#3498db";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rotBtnX + rotBtnSize/2, rotBtnY + rotBtnSize/2, rotBtnSize/2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText("GIRAR", rotBtnX + rotBtnSize/2, rotBtnY + rotBtnSize/2 - 4);
    ctx.font = "24px Arial";
    ctx.fillText("🔄", rotBtnX + rotBtnSize/2, rotBtnY + rotBtnSize/2 + 22);
    ctx.restore();
}
    // --- 🗺️ MINIMAPA MOBILE ---
    ctx.save();
    if (sPX > canvas.width - 180 && sPY < 180) {
        ctx.globalAlpha = 0.25; // 🔥 Transparência se o player estiver embaixo do minimapa
    }
    const sz = 150, p = 15;
    const mx = canvas.width - sz - p, my = p;
    const sc = sz / MAP; 
    ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(mx, my, sz, sz);
    ctx.fillStyle = SAND_COLOR;
    ctx.fillRect(mx + rivers[0].x*sc, my + (rivers[0].y-SAND_WIDTH)*sc, rivers[0].w*sc, (rivers[0].h+SAND_WIDTH*2)*sc);
    ctx.beginPath(); ctx.arc(mx + circularRiver.x*sc, my + circularRiver.y*sc, (circularRiver.r+SAND_WIDTH)*sc, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#3498db";
    ctx.fillRect(mx + rivers[0].x*sc, my + rivers[0].y*sc, rivers[0].w*sc, rivers[0].h*sc);
    ctx.beginPath(); ctx.arc(mx + circularRiver.x*sc, my + circularRiver.y*sc, circularRiver.r*sc, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = MOUNTAIN_COLOR;
    mountains.forEach(m => { ctx.beginPath(); ctx.arc(mx + m.x*sc, my + m.y*sc, m.r*sc, 0, Math.PI*2); ctx.fill(); });
    marcadoresBase.forEach(m => {
        if (!m.alive || !m.color) return;
        ctx.fillStyle = m.color;
        ctx.beginPath(); ctx.arc(mx + m.x*sc, my + m.y*sc, 4.5, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    });
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(mx + player.x*sc, my + player.y*sc, 4, 0, Math.PI*2); ctx.fill();
    ctx.restore();

    ctx.restore();
}
export function drawHints() {
    if (!state.isGameStarted) return;
    
    if (hintSystem.opacity <= 0) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); // Garante que ignore o scroll da câmera
    ctx.globalAlpha = hintSystem.opacity;
    
    if (hintSystem.type === "alert") {
        // --- ALERTA: SEMPRE NO MEIO DA TELA ---
        ctx.font = "bold 28px Arial";
        ctx.textAlign = "center";
        
        ctx.fillStyle = "black";
        ctx.fillText(hintSystem.displayText, canvas.width / 2 + 2, 152);
        
        ctx.fillStyle = (Date.now() % 500 < 250) ? "#ff4444" : "#ffffff";
        ctx.fillText(hintSystem.displayText, canvas.width / 2, 150);

    } else {
        // --- DICA: LADO ESQUERDO ---
        ctx.font = "bold 14px Arial"; 
        ctx.textAlign = "left";
        ctx.textBaseline = "top"; 

        let tipX = 20; 
        let tipY = isMobile ? 275 : 355;
        let maxWidth = 220; 
        let lineHeight = 17; // Altura da linha levemente aumentada para acompanhar a fonte

        // Divide o texto longo em linhas dinâmicas
        let lines = wrapText(ctx, hintSystem.displayText, tipX, tipY, maxWidth, lineHeight);

        // Desenha o fundo preto transparente proporcional à quantidade de linhas
        let bgHeight = lines.length * lineHeight + 10;
        ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
        ctx.beginPath();
        ctx.roundRect(tipX - 8, tipY - 5, maxWidth + 16, bgHeight, 6);
        ctx.fill();

        // Desenha as linhas de texto quebradas
        ctx.fillStyle = "#f1c40f"; 
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], tipX, tipY + (i * lineHeight));
        }
    }
    
    ctx.restore();
}
// Função auxiliar para quebrar textos longos em várias linhas de forma automática
export function wrapText(context, text, x, y, maxWidth, lineHeight) {
    let words = text.split(' ');
    let line = '';
    let lines = [];

    for (let n = 0; n < words.length; n++) {
        let testLine = line + words[n] + ' ';
        let metrics = context.measureText(testLine);
        let testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
            lines.push(line);
            line = words[n] + ' ';
        } else {
            line = testLine;
        }
    }
    lines.push(line);
    return lines;
}
export function drawHotbar() {
    if (!state.isGameStarted || player.dead) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const slotSize = 75;
    const gap = 12;
    const totalW = (7 * slotSize) + (6 * gap);
    const startX = (canvas.width - totalW) / 2;
    const y = canvas.height - 95; 

    for (let i = 0; i < 7; i++) {
        const sx = startX + i * (slotSize + gap);
        let item = player.slots[i]; 
        
        // Aplica o fantasma também na Hotbar!
        const isSelected = (player.draggingSourceIndex === i);
        if (isSelected && !item && player.draggingItem) {
            item = player.draggingItem;
        }

        ctx.fillStyle = (state.activeSlot === i) ? "rgba(46, 204, 113, 0.3)" : "rgba(0, 0, 0, 0.6)";
        // Removido o amarelo (agora é verde se for ativo, ou translúcido)
        ctx.strokeStyle = (state.activeSlot === i) ? "#2ecc71" : "rgba(255, 255, 255, 0.2)";
        ctx.lineWidth = (state.activeSlot === i) ? 4 : 2;
        
        ctx.beginPath();
        ctx.roundRect(sx, y, slotSize, slotSize, 12);
        ctx.fill();
        ctx.stroke();

        if (item) {
            if (isSelected) ctx.globalAlpha = 0.35; // Fantasma translúcido
            drawItemPreview(ctx, sx + slotSize/2, y + slotSize/2, item.id, 1.2);
            ctx.globalAlpha = 1.0;
            
            if (item.count > 1) {
                ctx.fillStyle = isSelected ? "rgba(255, 255, 255, 0.4)" : "white";
                ctx.font = "bold 14px Arial";
                ctx.textAlign = "right";
                ctx.fillText(item.count, sx + slotSize - 8, y + slotSize - 8);
            }
        }
    }
    ctx.restore();
}
export function drawTemperatureUI() {
    if (!state.isGameStarted) return; 

    let x = 20;
    let y = isMobile ? 205 : 325; // Define o Y correto para PC ou Mobile
    const w = 200, h = 18;

    ctx.save();
    
    const sPX = player.x - camX();
    const sPY = player.y - camY();
    
    // --- DETECÇÃO DINÂMICA DE TRANSPARÊNCIA (Funciona em PC e Celular) ---
    if (sPX < (x + w + 30) && sPY > y - 30 && sPY < y + h + 20) {
        ctx.globalAlpha = 0.25; // Aplica o efeito fantasma
    }

    // Título ajustado com mais espaçamento (y - 12) e fonte limpa
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "left";
    ctx.fillText("🌡️ MEDIDOR DE TEMPERATURA", x, y - 7);
    
    // Fundo da barra
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x, y, w, h);

    // Preenchimento de cor dinâmica
    const red = Math.floor((player.temp / 100) * 255);
    const blue = Math.floor(((100 - player.temp) / 100) * 255);
    ctx.fillStyle = `rgb(${red}, 100, ${blue})`;
    
    ctx.fillRect(x, y, (player.temp / 100) * w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.strokeRect(x, y, w, h);

    // Efeito de vinheta de gelo na tela
    if (player.temp < 50) {
        const opacidade = (50 - player.temp) / 50 * 0.5;
        const grad = ctx.createRadialGradient(
            canvas.width/2, canvas.height/2, canvas.width * 0.2, 
            canvas.width/2, canvas.height/2, canvas.width * 0.7
        );
        grad.addColorStop(0, "transparent");
        grad.addColorStop(1, `rgba(100, 200, 255, ${opacidade})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.restore();
}
