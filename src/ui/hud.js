// 🖥️ HUD: hotbar, temperatura, dicas, minigame de pesca, HUD mobile e ajuste de tela

import { GAME_HEIGHT, GAME_WIDTH, MAP, MOUNTAIN_COLOR, SAND_COLOR, SAND_WIDTH } from '../core/constants.js';
import { drawItemPreview } from './drawings.js';
import { circularRiver, getSnowBorderY, mapLayout, mountains, rivers } from '../world/map.js';
import { CONSUMIVEIS, camX, camY, marcadoresBase, pescaGame, player } from '../entities/player.js';
import { joystick, touchAim, touchMove } from './input.js';

const mobileMinimapCanvas = document.createElement("canvas");
mobileMinimapCanvas.width = 150;
mobileMinimapCanvas.height = 150;
const mobileMinimapCtx = mobileMinimapCanvas.getContext("2d");
let mobileMinimapKey = "";
import { otherPlayers } from '../net/multiplayer.js';
import { breuCanvas, canvas, ctx, isLowPerf, isMobile, isTV, lightCanvas, state } from '../core/state.js';
import { recipes } from '../data/recipes.js';

function resize(){
  const vv = window.visualViewport;
  const screenW = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
  const screenH = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));

  if (!isMobile && !isTV) {
    canvas.width = screenW;
    canvas.height = screenH;
  } else {
    const aspect = Math.max(0.45, Math.min(2.6, screenW / screenH));
    if (screenW >= screenH) {
      canvas.height = GAME_HEIGHT;
      canvas.width = Math.max(960, Math.round(GAME_HEIGHT * aspect));
    } else {
      canvas.width = Math.max(760, Math.round(GAME_HEIGHT * 1.05));
      canvas.height = Math.round(canvas.width / aspect);
    }
  }
  canvas.style.width = "100vw";
  canvas.style.height = "100dvh";
  canvas.style.position = "fixed";
  canvas.style.left = "0";
  canvas.style.top = "0";
  canvas.style.transform = "none";

  lightCanvas.width = Math.max(1, Math.ceil(canvas.width * 0.5));
  lightCanvas.height = Math.max(1, Math.ceil(canvas.height * 0.5));
  breuCanvas.width = lightCanvas.width;
  breuCanvas.height = lightCanvas.height;
  document.body.style.background = "#0b1220";
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => {
    setTimeout(resize, 100);
    setTimeout(resize, 300);
});
function reajustarAoVoltar() {
    state.lastTime = performance.now();
    setTimeout(resize, 50);
    setTimeout(resize, 200);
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
resize();

export function drawMinigamePesca() {
    const g = pescaGame;
    if (!g.ativa || !state.isFishing || player.anzolDestX == null || player.dead) return;

    const sx = player.anzolDestX - camX();
    const sy = player.anzolDestY - camY();
    const bw = 22, bh = 140;
    let bx = sx + 40, by = sy - bh / 2 - 10;
    bx = Math.max(16, Math.min(canvas.width - bw - 60, bx));
    by = Math.max(40, Math.min(canvas.height - bh - 120, by));

    const T = Math.max(0, Math.min(1, g.tensao));
    const dentro = Math.abs(g.tensao - g.alvo) <= g.largura / 2;

    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath(); ctx.arc(sx, sy, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#7CFC9A";
    ctx.beginPath(); ctx.arc(sx, sy, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g.prog); ctx.stroke();

    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(bx - 4, by - 4, bw + 8 + 14, bh + 8);
    ctx.fillStyle = "rgba(255,60,60,0.40)";
    ctx.fillRect(bx, by, bw, bh * 0.08);
    ctx.fillRect(bx, by + bh * 0.95, bw, bh * 0.05);

    const topoAlvo = Math.max(0, Math.min(1, 1 - (g.alvo + g.largura / 2)));
    const altAlvo = Math.min(g.largura, 1 - topoAlvo);
    ctx.fillStyle = dentro ? "rgba(90,255,150,0.75)" : "rgba(90,255,150,0.45)";
    ctx.fillRect(bx, by + topoAlvo * bh, bw, altAlvo * bh);

    const my = by + (1 - T) * bh;
    ctx.fillStyle = dentro ? "#ffffff" : "#ffd54f";
    ctx.fillRect(bx - 5, my - 3, bw + 10, 6);

    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + bw + 5, by, 6, bh);
    ctx.fillStyle = "#7CFC9A";
    ctx.fillRect(bx + bw + 5, by + bh * (1 - g.prog), 6, bh * g.prog);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px 'Segoe UI', Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const pulsa = Math.floor(Date.now() / 250) % 2 === 0;
    ctx.fillText(pulsa ? (isMobile ? "TOQUE!" : "CLIQUE!") : "NO RITMO!", bx + bw / 2 + 6, by - 8);
    ctx.restore();
}

export const hintSystem = {
    currentText: "", displayText: "", type: "tip", opacity: 0, charIndex: 0,
    timerCount: 0, typeTimer: 0, cycleCount: 300, activeAlert: false,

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
        "DICA: Crie um Clã [K] para não dar dano em amigos e compartilhar portões!",
        "DICA: Creia em Jesus como único e suficiente salvador! se quiser sobreviver."
    ],
    show: function(txt, type = "tip") {
        if (this.currentText === txt && this.opacity > 0) return; 
        this.currentText = txt; this.displayText = ""; this.charIndex = 0;
        this.type = type; this.opacity = 1; this.typeTimer = 0;
        this.timerCount = 540;
        if (type === "alert") this.activeAlert = true;
    },
    update: function() {
        if (this.charIndex < this.currentText.length) {
            this.typeTimer += 1 * state.dt;
            if (this.typeTimer >= 2.4) {
                this.displayText += this.currentText[this.charIndex];
                this.charIndex++;
                this.typeTimer = 0;
            }
        }
        if (this.timerCount > 0) {
            this.timerCount -= 1 * state.dt;
        } else if (this.opacity > 0) {
            this.opacity -= 0.02 * state.dt;
            if (this.opacity <= 0) { this.opacity = 0; this.activeAlert = false; }
        }
        if (this.opacity <= 0) {
            if (this.cycleCount > 0) {
                this.cycleCount -= 1 * state.dt;
            } else {
                let dicaAleatoria = this.randomTips[Math.floor(Math.random() * this.randomTips.length)];
                this.show(dicaAleatoria, "tip");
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
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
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
    ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `${Math.round(64 * esc)}px Arial`; ctx.fillStyle = "#ffffff";
    ctx.fillText(state.currentMoon.emoji, cx, cy);
    ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 8;
    ctx.font = `bold ${Math.round(40 * esc)}px 'Segoe UI', Arial`; ctx.fillStyle = state.currentMoon.cor;
    ctx.fillText(state.currentMoon.nome.toUpperCase(), cx, cy + 55 * esc);
    ctx.font = `${Math.round(20 * esc)}px 'Segoe UI', Arial`; ctx.fillStyle = "#ffffff";
    ctx.fillText("Dificuldade: " + state.currentMoon.dificuldade, cx, cy + 90 * esc);
    ctx.font = `${Math.round(18 * esc)}px 'Segoe UI', Arial`; ctx.fillStyle = "#e0e0e0";
    ctx.fillText(state.currentMoon.desc, cx, cy + 120 * esc);
    ctx.restore();
    state.moonBannerTimer--;
}

export function drawBloodMoonText(){
    if(state.showBloodMoonText > 0){
        ctx.save();
        ctx.font = "64px Arial Black"; ctx.fillStyle = "red"; ctx.textAlign = "center";
        ctx.fillText("LUA DE SANGUE", canvas.width/2, canvas.height/2);
        ctx.restore();
        state.showBloodMoonText--;
    }
}

export function drawJoystick(){
  if(!isMobile || !touchMove.active || !state.isGameStarted) return;
  const baseX = touchMove.startX, baseY = touchMove.startY;
  let dx = touchMove.dx, dy = touchMove.dy;
  const dist = Math.hypot(dx, dy);
  if(dist > joystick.radius){ dx = dx / dist * joystick.radius; dy = dy / dist * joystick.radius; }
  ctx.beginPath(); ctx.arc(baseX, baseY, joystick.radius, 0, Math.PI*2);
  ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.fill();
  ctx.beginPath(); ctx.arc(baseX + dx, baseY + dy, joystick.knobRadius, 0, Math.PI*2);
  ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fill();
}

export function drawAimJoystick(){
  if(!isMobile || !touchAim.active || !state.isGameStarted) return;
  const baseX = touchAim.startX, baseY = touchAim.startY;
  let dx = touchAim.dx, dy = touchAim.dy;
  const dist = Math.hypot(dx, dy);
  if(dist > joystick.radius){ dx = dx / dist * joystick.radius; dy = dy / dist * joystick.radius; }
  ctx.beginPath(); ctx.arc(baseX, baseY, joystick.radius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.15)"; ctx.fill();
  ctx.beginPath(); ctx.arc(baseX + dx, baseY + dy, joystick.knobRadius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)"; ctx.fill();
}

function _botaoMobile(x, y, w, h, c1, c2) {
    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; _rr(x, y, w, h, 14); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)"; _rr(x + 4, y + 3, w - 8, h * 0.35, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2.5; _rr(x, y, w, h, 14); ctx.stroke();
    ctx.restore();
}
export function drawMobileHUD() {
    if (!isMobile || !state.isGameStarted) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const sPX = player.x - camX(), sPY = player.y - camY();

    ctx.save();
    if (sPX < 250 && sPY < 120) ctx.globalAlpha = 0.25;
    let barY = 85;
    const barW = 180, sx = 20;
    const bars = [
        { name: "HP", color: "#e74c3c", val: player.hp, max: player.maxHp, icon: "❤️" },
        { name: "STAMINA", color: player.exhausted ? "#95a5a6" : "#f1c40f", val: player.stamina, max: player.maxStamina, icon: "⚡" },
        { name: "FOOD", color: "#ff9800", val: player.food, max: player.maxFood, icon: "🍗" }
    ];
    bars.forEach(bar => {
        ctx.fillStyle = "#fff"; ctx.font = "bold 14px Arial"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
        ctx.fillText(`${bar.icon} ${bar.name}`, sx, barY + 12);
        const frac = Math.max(0, Math.min(1, bar.val / bar.max));
        const extraFrac = (bar.name === "FOOD" && bar.val > bar.max) ? Math.max(0, Math.min(1, (bar.val - bar.max) / 50)) : 0;
        ctx.fillStyle = "rgba(0,0,0,0.55)"; _rr(sx + 90, barY, barW, 16, 8); ctx.fill();
        if (frac > 0) {
            ctx.save(); _rr(sx + 90, barY, barW, 16, 8); ctx.clip();
            ctx.fillStyle = bar.color; ctx.fillRect(sx + 90, barY, Math.max(16, barW * frac), 16);
            ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(sx + 90, barY + 1, Math.max(16, barW * frac), 6);
            if (extraFrac > 0) {
                ctx.fillStyle = "#ffe066";
                _rr(sx + 94, barY + 4, Math.max(6, (barW - 8) * extraFrac), 8, 4); ctx.fill();
            }
            ctx.restore();
        }
        ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 1; _rr(sx + 90, barY, barW, 16, 8); ctx.stroke();
        ctx.fillStyle = extraFrac > 0 ? "#2c1e00" : "#fff"; ctx.font = "bold 10px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(Math.round(bar.val) + "/" + Math.round(bar.max), sx + 90 + barW / 2, barY + 9);
        ctx.textBaseline = "alphabetic";
        barY += 28;
    });
    ctx.restore();

    ctx.save();
    if (sPX > canvas.width / 2 - 180 && sPX < canvas.width / 2 + 180 && sPY < 110) ctx.globalAlpha = 0.25;
    const bw = 150, bh = 70, bx = (canvas.width / 2) - 155, by = 15;
    _botaoMobile(bx, by, bw, bh, "#3ddc84", "#1fa85a");
    ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center";
    ctx.fillText("CRAFTING", bx + bw/2, by + bh/2 + 7);

    const btnW = 150, btnH = 70, btnX = (canvas.width / 2) + 5, btnY = 15;
    _botaoMobile(btnX, btnY, btnW, btnH, "#4aa8e8", "#2b82c0");
    ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center";
    ctx.font = "bold 16px Arial";
    ctx.fillText("INVENTÁRIO", btnX + btnW / 2, btnY + btnH / 2 + 6);
    ctx.restore();

    // Botão Ajustes ⚙️
    const configBtnX = canvas.width - 240, configBtnY = 15, configBtnW = 60, configBtnH = 60;
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)"; ctx.strokeStyle = "#2ecc71"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(configBtnX, configBtnY, configBtnW, configBtnH, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "30px Arial"; ctx.textAlign = "center";
    ctx.fillText("⚙️", configBtnX + configBtnW/2, configBtnY + configBtnH/2 + 10);

    // Botão Chat 💬
    const chatBtnX = canvas.width - 310, chatBtnY = 15, chatBtnW = 60, chatBtnH = 60;
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)"; ctx.strokeStyle = "#3498db"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(chatBtnX, chatBtnY, chatBtnW, chatBtnH, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "28px Arial"; ctx.textAlign = "center";
    ctx.fillText("💬", chatBtnX + chatBtnW / 2, chatBtnY + chatBtnH / 2 + 10);

    // Botão Clãs 🛡️
    const clanBtnX = canvas.width - 380, clanBtnY = 15, clanBtnW = 60, clanBtnH = 60;
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)"; ctx.strokeStyle = "#f1c40f"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(clanBtnX, clanBtnY, clanBtnW, clanBtnH, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "28px Arial"; ctx.textAlign = "center";
    ctx.fillText("🛡️", clanBtnX + clanBtnW / 2, clanBtnY + clanBtnH / 2 + 10);

    const itemAtivoM = player.slots[state.activeSlot];
    if (itemAtivoM && !state.inventoryOpen && !state.craftingOpen) {
        const dropX = canvas.width >= 1140 ? Math.round((canvas.width / 2) - 265) : 20;
        const dropY = canvas.width >= 1140 ? 18 : 172;
        _botaoMobile(dropX, dropY, 96, 64, "#e67e22", "#d35400");
        ctx.fillStyle = "#fff"; ctx.font = "bold 15px Arial"; ctx.textAlign = "center";
        ctx.fillText("SOLTAR", dropX + 48, dropY + 38);
    }
    if (itemAtivoM && CONSUMIVEIS.includes(itemAtivoM.id) && !state.inventoryOpen && !state.craftingOpen) {
        const eatBtnSize = 95, eatBtnX = canvas.width - 150, eatBtnY = canvas.height - 310;
        const iconesAlimentos = { apple: "🍏", grape: "🍇", pepper: "🌶️", meat: "🍖", small_meat: "🍗", fish: "🐟", fish_small: "🐟", fish_big: "🐠", coconut: "🥥" };
        const iconeAtual = iconesAlimentos[itemAtivoM.id] || "🍏";

        ctx.save();
        ctx.fillStyle = "rgba(46, 204, 113, 0.45)"; ctx.strokeStyle = "#2ecc71"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(eatBtnX + eatBtnSize/2, eatBtnY + eatBtnSize/2, eatBtnSize/2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 15px Arial"; ctx.textAlign = "center";
        ctx.fillText("COMER", eatBtnX + eatBtnSize/2, eatBtnY + eatBtnSize/2 - 6);
        ctx.font = "30px Arial";
        ctx.fillText(iconeAtual, eatBtnX + eatBtnSize/2, eatBtnY + eatBtnSize/2 + 26);
        ctx.restore();
    }

    if (state.placingStructure === "wall_wood" || state.placingStructure === "gate_wood") {
        const rotBtnX = canvas.width - 240, rotBtnY = canvas.height - 310, rotBtnSize = 75;
        ctx.save();
        ctx.fillStyle = "rgba(52, 152, 219, 0.5)"; ctx.strokeStyle = "#3498db"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rotBtnX + rotBtnSize/2, rotBtnY + rotBtnSize/2, rotBtnSize/2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center";
        ctx.fillText("GIRAR", rotBtnX + rotBtnSize/2, rotBtnY + rotBtnSize/2 - 4);
        ctx.font = "24px Arial";
        ctx.fillText("🔄", rotBtnX + rotBtnSize/2, rotBtnY + rotBtnSize/2 + 22);
        ctx.restore();
    }

    if (!state.inventoryOpen && !state.craftingOpen) {
        const hotbarTotalW = 7 * 75 + 6 * 12;
        const hotbarStartX = (canvas.width - hotbarTotalW) / 2;
        // Botão manual de Correr (ao lado direito da hotbar)
        const spX = Math.round(hotbarStartX + hotbarTotalW + 22), spY = canvas.height - 95, spS = 75;
        const spOn = Boolean(state.mobileSprint);
        ctx.save();
        ctx.fillStyle = player.exhausted
            ? "rgba(127, 140, 141, 0.45)"
            : (spOn ? "rgba(241, 196, 15, 0.52)" : "rgba(20, 28, 40, 0.65)");
        ctx.strokeStyle = player.exhausted ? "#95a5a6" : (spOn ? "#f1c40f" : "rgba(255,255,255,0.45)");
        ctx.lineWidth = spOn ? 3.5 : 2;
        ctx.beginPath(); ctx.arc(spX + spS / 2, spY + spS / 2, spS / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.textAlign = "center";
        ctx.fillText(spOn ? "CORRER" : "ANDAR", spX + spS / 2, spY + spS / 2 - 4);
        ctx.font = "22px Arial";
        ctx.fillText("⚡", spX + spS / 2, spY + spS / 2 + 21);
        ctx.restore();

        const trX = Math.round(hotbarStartX - 96), trS = 75;
        // Botão de equipar Tocha no corpo (equivalente à tecla F no PC, ao lado esquerdo da hotbar)
        if (player.slots.some(s => s && s.id === "torch")) {
            const trY = canvas.height - 95;
            const trOn = player.accessory === "torch";
            ctx.save();
            ctx.fillStyle = trOn ? "rgba(230, 126, 34, 0.55)" : "rgba(20, 28, 40, 0.65)";
            ctx.strokeStyle = trOn ? "#ff9800" : "rgba(255,255,255,0.45)";
            ctx.lineWidth = trOn ? 3.5 : 2;
            ctx.beginPath(); ctx.arc(trX + trS / 2, trY + trS / 2, trS / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.textAlign = "center";
            ctx.fillText("TOCHA", trX + trS / 2, trY + trS / 2 - 4);
            ctx.font = "22px Arial";
            ctx.fillText("🔥", trX + trS / 2, trY + trS / 2 + 21);
            ctx.restore();
        }
        // Botão de vestir o Casaco de Onça (equivalente à tecla V no PC)
        if (player.slots.some(s => s && s.id === "winter_coat")) {
            const ctY = canvas.height - 185;
            const ctOn = player.coat === "winter_coat";
            ctx.save();
            ctx.fillStyle = ctOn ? "rgba(211, 166, 37, 0.55)" : "rgba(20, 28, 40, 0.65)";
            ctx.strokeStyle = ctOn ? "#f1c40f" : "rgba(255,255,255,0.45)";
            ctx.lineWidth = ctOn ? 3.5 : 2;
            ctx.beginPath(); ctx.arc(trX + trS / 2, ctY + trS / 2, trS / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center";
            ctx.fillText("CASACO", trX + trS / 2, ctY + trS / 2 - 4);
            ctx.font = "22px Arial";
            ctx.fillText("🧥", trX + trS / 2, ctY + trS / 2 + 21);
            ctx.restore();
        }
    }

    ctx.save();
    if (sPX > canvas.width - 180 && sPY < 180) ctx.globalAlpha = 0.25;
    const sz = 150, p = 15, mx = canvas.width - sz - p, my = p, sc = sz / MAP;
    const mKey = `${state.worldSeed || 0}|${mountains.length}|${mapLayout.aguas.length}`;
    if (mKey !== mobileMinimapKey) {
        mobileMinimapKey = mKey;
        mobileMinimapCtx.clearRect(0, 0, sz, sz);
        mobileMinimapCtx.fillStyle = "rgba(0,0,0,0.7)";
        mobileMinimapCtx.fillRect(0, 0, sz, sz);
        mobileMinimapCtx.fillStyle = "rgba(222, 240, 255, 0.90)";
        mobileMinimapCtx.beginPath();
        mobileMinimapCtx.moveTo(0, 0);
        mobileMinimapCtx.lineTo(sz, 0);
        for (let mx2 = sz; mx2 >= 0; mx2 -= 10) {
            mobileMinimapCtx.lineTo(mx2, getSnowBorderY((mx2 / sz) * MAP) * sc);
        }
        mobileMinimapCtx.closePath();
        mobileMinimapCtx.fill();
        const aguas = mapLayout.aguas || [];
        mobileMinimapCtx.lineCap = "round";
        for (let i = 0; i < aguas.length; i++) {
            const a = aguas[i];
            if (!(a.sand > 0)) continue;
            if (a.kind === "circle") {
                mobileMinimapCtx.fillStyle = SAND_COLOR;
                mobileMinimapCtx.beginPath(); mobileMinimapCtx.arc(a.x * sc, a.y * sc, (a.r + a.sand) * sc, 0, Math.PI * 2); mobileMinimapCtx.fill();
            } else {
                mobileMinimapCtx.strokeStyle = SAND_COLOR;
                mobileMinimapCtx.lineWidth = (a.r + a.sand) * 2 * sc;
                mobileMinimapCtx.beginPath(); mobileMinimapCtx.moveTo(a.x1 * sc, a.y1 * sc); mobileMinimapCtx.lineTo(a.x2 * sc, a.y2 * sc); mobileMinimapCtx.stroke();
            }
        }
        for (let i = 0; i < aguas.length; i++) {
            const a = aguas[i];
            if (a.kind === "circle") {
                mobileMinimapCtx.fillStyle = "#3498db";
                mobileMinimapCtx.beginPath(); mobileMinimapCtx.arc(a.x * sc, a.y * sc, a.r * sc, 0, Math.PI * 2); mobileMinimapCtx.fill();
            } else {
                mobileMinimapCtx.strokeStyle = "#3498db";
                mobileMinimapCtx.lineWidth = Math.max(1.5, a.r * 2 * sc);
                mobileMinimapCtx.beginPath(); mobileMinimapCtx.moveTo(a.x1 * sc, a.y1 * sc); mobileMinimapCtx.lineTo(a.x2 * sc, a.y2 * sc); mobileMinimapCtx.stroke();
            }
        }
        mobileMinimapCtx.fillStyle = MOUNTAIN_COLOR;
        mountains.forEach(m => { mobileMinimapCtx.beginPath(); mobileMinimapCtx.arc(m.x*sc, m.y*sc, m.r*sc, 0, Math.PI*2); mobileMinimapCtx.fill(); });
    }
    ctx.drawImage(mobileMinimapCanvas, mx, my);
    marcadoresBase.forEach(m => {
        if (!m.alive || !m.color) return;
        ctx.fillStyle = m.color;
        ctx.beginPath(); ctx.arc(mx + m.x*sc, my + m.y*sc, 4.5, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    });
    for (let gi = state._staticResCount || 0; gi < state.resources.length; gi++) {
        const g = state.resources[gi];
        if (!g.alive || g.type !== "gravestone" || !g.hasLoot) continue;
        ctx.fillStyle = "#ecf0f1"; ctx.strokeStyle = "#2c3e50"; ctx.lineWidth = 1;
        ctx.fillRect(mx + g.x * sc - 3.5, my + g.y * sc - 4.5, 7, 9);
        ctx.strokeRect(mx + g.x * sc - 3.5, my + g.y * sc - 4.5, 7, 9);
    }
    state.zombies.forEach(z => {
      if (!z.active || z.type !== "fire_boss") return;
      ctx.fillStyle = "#ff6d00";
      ctx.beginPath(); ctx.arc(mx + z.x * sc, my + z.y * sc, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff59d"; ctx.lineWidth = 1.5; ctx.stroke();
    });
    Object.values(otherPlayers).forEach(op => {
        if (!op.dead && op.clanId && player.clanId && op.clanId === player.clanId) {
            ctx.fillStyle = "#00e5ff";
            ctx.beginPath(); ctx.arc(mx + op.x * sc, my + op.y * sc, 3.8, 0, Math.PI * 2); ctx.fill();
        }
    });
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(mx + player.x*sc, my + player.y*sc, 4, 0, Math.PI*2); ctx.fill();
    ctx.restore();

    ctx.restore();
}

export function drawHints() {
    if (!state.isGameStarted || hintSystem.opacity <= 0) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = hintSystem.opacity;
    
    if (hintSystem.type === "alert") {
        ctx.font = "bold 28px Arial"; ctx.textAlign = "center";
        ctx.fillStyle = "black"; ctx.fillText(hintSystem.displayText, canvas.width / 2 + 2, 152);
        ctx.fillStyle = (Date.now() % 500 < 250) ? "#ff4444" : "#ffffff";
        ctx.fillText(hintSystem.displayText, canvas.width / 2, 150);
    } else {
        ctx.font = "bold 14px Arial"; ctx.textAlign = "left"; ctx.textBaseline = "top";
        let tipX = 20, tipY = isMobile ? 275 : 430, maxWidth = 220, lineHeight = 17;
        let lines = wrapText(ctx, hintSystem.displayText, tipX, tipY, maxWidth, lineHeight);
        let bgHeight = lines.length * lineHeight + 10;
        ctx.fillStyle = "rgba(8, 14, 24, 0.72)";
        ctx.beginPath(); ctx.roundRect(tipX - 8, tipY - 5, maxWidth + 16, bgHeight, 8); ctx.fill();
        ctx.strokeStyle = "rgba(241, 196, 15, 0.35)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "#f1c40f";
        ctx.fillRect(tipX - 8, tipY - 3, 3, bgHeight - 4);
        ctx.fillStyle = "#f1c40f";
        for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], tipX, tipY + (i * lineHeight));
    }
    ctx.restore();
}

export function wrapText(context, text, x, y, maxWidth, lineHeight) {
    let words = text.split(' '), line = '', lines = [];
    for (let n = 0; n < words.length; n++) {
        let testLine = line + words[n] + ' ';
        if (context.measureText(testLine).width > maxWidth && n > 0) {
            lines.push(line); line = words[n] + ' ';
        } else {
            line = testLine;
        }
    }
    lines.push(line);
    return lines;
}

export function drawHotbar() {
    if (!state.isGameStarted || player.dead) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);

    const slotSize = 75, gap = 12, totalW = (7 * slotSize) + (6 * gap);
    const startX = (canvas.width - totalW) / 2, y = canvas.height - 95;
    const tierCor = (id) => !id ? null : id.endsWith("_diamond") ? "#00e5ff" : id.endsWith("_gold") ? "#f1c40f" : id.endsWith("_iron") ? "#cfd8dc" : (id.endsWith("_stone") || id === "repair_hammer") ? "#9e9e9e" : null;

    for (let i = 0; i < 7; i++) {
        const sx = startX + i * (slotSize + gap);
        let item = player.slots[i];
        const isSelected = (player.draggingSourceIndex === i);
        if (isSelected && !item && player.draggingItem) item = player.draggingItem;
        const ativo = state.activeSlot === i;
        const tier = item ? tierCor(item.id) : null;

        ctx.save();
        const g = ctx.createLinearGradient(0, y, 0, y + slotSize);
        g.addColorStop(0, ativo ? "rgba(46, 204, 113, 0.38)" : "rgba(30, 40, 56, 0.78)");
        g.addColorStop(1, ativo ? "rgba(46, 204, 113, 0.14)" : "rgba(0, 0, 0, 0.62)");
        ctx.fillStyle = g;
        ctx.strokeStyle = ativo ? "#2ecc71" : (tier || "rgba(255, 255, 255, 0.22)");
        ctx.lineWidth = ativo ? 4 : (tier ? 2.5 : 2);
        ctx.beginPath(); ctx.roundRect(sx, y, slotSize, slotSize, 12); ctx.fill(); ctx.stroke();
        ctx.restore();

        // número da tecla (1-7) no canto
        ctx.save();
        ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.font = "bold 12px 'Segoe UI', Arial";
        ctx.fillStyle = ativo ? "#2ecc71" : "rgba(255,255,255,0.55)";
        ctx.fillText(String(i + 1), sx + 7, y + 5);
        ctx.restore();

        if (item) {
            if (isSelected) ctx.globalAlpha = 0.35;
            drawItemPreview(ctx, sx + slotSize/2, y + slotSize/2, item.id, 1.2);
            ctx.globalAlpha = 1.0;
            if (item.count > 1) {
                ctx.save();
                ctx.font = "bold 13px Arial";
                const txt = String(item.count);
                const w = ctx.measureText(txt).width + 10, h = 18;
                const px = sx + slotSize - w - 4, py = y + slotSize - h - 4;
                ctx.fillStyle = isSelected ? "rgba(0,0,0,0.3)" : "rgba(0,0,0,0.62)";
                ctx.beginPath(); ctx.roundRect(px, py, w, h, 8); ctx.fill();
                ctx.fillStyle = isSelected ? "rgba(255, 255, 255, 0.4)" : "white";
                ctx.textAlign = "center"; ctx.textBaseline = "middle";
                ctx.fillText(txt, px + w / 2, py + h / 2 + 1);
                ctx.restore();
            }
        }
    }

    // nome do item selecionado acima da barra
    const ativoItem = player.slots[state.activeSlot];
    if (ativoItem && !state.inventoryOpen && !state.craftingOpen) {
        const nome = ((recipes[ativoItem.id] && recipes[ativoItem.id].name) || String(ativoItem.id).replace(/_/g, " ")).toUpperCase();
        ctx.save();
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.font = "bold 14px 'Segoe UI', Arial";
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.strokeText(nome, canvas.width / 2, y - 10);
        ctx.fillStyle = "#ffffff"; ctx.fillText(nome, canvas.width / 2, y - 10);
        ctx.restore();
    }
    ctx.restore();
}

// 🌡️ Medidor de temperatura: barra de vidro com gradiente frio→quente, termômetro desenhado e estado em texto
function _rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function _desenharTermometro(cx, cy, cor) {
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.strokeStyle = cor; ctx.lineWidth = 1.6;
    _rr(cx - 3, cy - 9, 6, 14, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + 6, 5, 0, Math.PI * 2);
    ctx.fillStyle = cor; ctx.fill(); ctx.stroke();
    ctx.fillRect(cx - 1, cy - 3, 2, 9);
    ctx.restore();
}
export function drawTemperatureUI() {
    if (!state.isGameStarted) return;
    const x = 20, y = isMobile ? 205 : 378, w = 200, h = 16;
    const t = Math.max(0, Math.min(100, player.temp));
    const agora = Date.now();

    let estado, cor;
    if (t < 20)      { estado = "CONGELANDO"; cor = "#74b9ff"; }
    else if (t < 40) { estado = "COM FRIO";   cor = "#81ecec"; }
    else if (t < 70) { estado = "CONFORTÁVEL"; cor = "#55efc4"; }
    else if (t < 88) { estado = "AQUECIDO";   cor = "#fdcb6e"; }
    else             { estado = "QUENTE";     cor = "#ff7675"; }

    ctx.save();
    const sPX = player.x - camX(), sPY = player.y - camY();
    if (sPX < (x + w + 30) && sPY > y - 34 && sPY < y + h + 20) ctx.globalAlpha = 0.25;

    // cartão de fundo
    ctx.fillStyle = "rgba(8, 14, 24, 0.62)";
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1;
    _rr(x - 10, y - 30, w + 20, h + 42, 12); ctx.fill(); ctx.stroke();

    // ícone + rótulo + estado
    const alertaPulso = t < 25 ? 0.65 + 0.35 * Math.sin(agora / 160) : 1;
    ctx.globalAlpha *= alertaPulso;
    _desenharTermometro(x + 5, y - 15, cor);
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "bold 11px 'Segoe UI', Arial"; ctx.textAlign = "left";
    ctx.fillText("TEMPERATURA", x + 18, y - 14);
    ctx.fillStyle = cor; ctx.textAlign = "right";
    ctx.fillText(estado, x + w, y - 14);
    ctx.globalAlpha /= alertaPulso;

    // trilho
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    _rr(x, y, w, h, h / 2); ctx.fill();

    // gradiente frio → quente
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0.0, "#3b7bff"); g.addColorStop(0.3, "#00cec9");
    g.addColorStop(0.55, "#55efc4"); g.addColorStop(0.78, "#fdcb6e"); g.addColorStop(1.0, "#ff4d4d");

    const fw = Math.max(h, (t / 100) * w);
    ctx.save();
    _rr(x, y, w, h, h / 2); ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(x, y, fw, h);
    // brilho superior (efeito vidro)
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(x, y + 1, fw, h * 0.38);
    // marcas de divisão
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    for (let i = 1; i < 5; i++) ctx.fillRect(x + (w / 5) * i - 0.5, y, 1, h);
    ctx.restore();

    // contorno + marcador
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.2;
    _rr(x, y, w, h, h / 2); ctx.stroke();
    const mx = x + (t / 100) * w;
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(Math.max(x + h / 2, Math.min(x + w - h / 2, mx)), y + h / 2, h / 2 + 1, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    ctx.restore();

    // vinheta de frio (fora do save com alpha reduzido, para não sumir quando o jogador passa perto do medidor)
    if (t < 50) {
        ctx.save();
        const opacidade = (50 - t) / 50 * 0.5;
        const grad = ctx.createRadialGradient(
            canvas.width / 2, canvas.height / 2, canvas.width * 0.2,
            canvas.width / 2, canvas.height / 2, canvas.width * 0.7
        );
        grad.addColorStop(0, "rgba(100,200,255,0)");
        grad.addColorStop(1, `rgba(100, 200, 255, ${opacidade})`);
        ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
    }
}
