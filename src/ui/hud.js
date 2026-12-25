// 🖥️ HUD: hotbar, temperatura, dicas, minigame de pesca, HUD mobile e ajuste de tela

import { GAME_HEIGHT, HOTBAR_SIZE } from '../core/constants.js';
import { drawItemPreview } from './drawings.js';
import { CONSUMIVEIS, camX, camY, pescaGame, player } from '../entities/player.js';
import { joystick, touchAim, touchMove } from './input.js';
import { breuCanvas, canvas, ctx, isLowPerf, isMobile, isTV, lightCanvas, state } from '../core/state.js';
import { getWorldZoom } from '../core/camera.js';
import { recipes } from '../data/recipes.js';
import { desenharRetanguloArredondado } from '../core/render/utils.js';
import { ICONES_BARRA, desenharBarraHUDCustom, desenharHUDRecursosMobile } from '../core/render/hudStatus.js';
import { desenharMinimapa } from '../core/render/minimapa.js';
import { corDoTier } from './menus.js';
import { t, getLanguage, getRandomHint, onLanguageChange } from '../lang/i18n.js';

const _mobGhost = { VIDA: 1, ENERGIA: 1, FOME: 1 };
const _mobTxtCache = {};

let _resizeTimers = [];
function _agendarResize(delays) {
  for (let i = 0; i < _resizeTimers.length; i++) clearTimeout(_resizeTimers[i]);
  _resizeTimers = delays.map(ms => setTimeout(resize, ms));
}

function resize() {
  const vv = window.visualViewport;
  const screenW = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
  const screenH = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));

  let targetW, targetH;
  if (!isMobile && !isTV) {
    if (!isLowPerf) {
      targetW = screenW;
      targetH = screenH;
    } else {
      targetH = Math.min(GAME_HEIGHT, screenH);
      targetW = Math.max(1, Math.round(targetH * (screenW / screenH)));
    }
  } else {
    const aspect = Math.max(0.45, Math.min(2.6, screenW / screenH));
    if (screenW >= screenH) {
      targetH = GAME_HEIGHT;
      targetW = Math.max(960, Math.round(GAME_HEIGHT * aspect));
    } else {
      targetW = Math.max(760, Math.round(GAME_HEIGHT * 1.05));
      targetH = Math.round(targetW / aspect);
    }
  }

  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;

  canvas.style.width = "100vw";
  canvas.style.height = "100dvh";
  canvas.style.position = "fixed";
  canvas.style.left = "0";
  canvas.style.top = "0";
  canvas.style.transform = "none";

  const lightW = Math.max(1, Math.ceil(targetW * 0.5));
  const lightH = Math.max(1, Math.ceil(targetH * 0.5));
  if (lightCanvas.width !== lightW) lightCanvas.width = lightW;
  if (lightCanvas.height !== lightH) lightCanvas.height = lightH;
  if (breuCanvas.width !== lightW) breuCanvas.width = lightW;
  if (breuCanvas.height !== lightH) breuCanvas.height = lightH;
  document.body.style.background = "#0b1220";
  window.dispatchEvent(new Event("zumi_canvas_resized"));
}
window.addEventListener("resize", () => { resize(); _agendarResize([120, 350]); });
window.addEventListener("orientationchange", () => _agendarResize([60, 180, 420, 750]));
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => { resize(); _agendarResize([120, 320]); });
}
if (screen.orientation && screen.orientation.addEventListener) {
  screen.orientation.addEventListener("change", () => _agendarResize([60, 180, 420, 750]));
}
document.addEventListener("fullscreenchange", () => _agendarResize([60, 200, 500]));
document.addEventListener("webkitfullscreenchange", () => _agendarResize([60, 200, 500]));
function reajustarAoVoltar() {
  state.lastTime = performance.now();
  _agendarResize([50, 200]);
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
  } catch (e) {
    console.log("Modo tela cheia não suportado neste navegador");
  }
}
resize();

export function getHotbarLayout() {
  if (isMobile) {
    const maxRowW = Math.max(480, canvas.width - 230);
    const gap = canvas.width >= 1000 ? 12 : 9;
    const slotSize = Math.min(90, Math.max(66, Math.floor((maxRowW - (HOTBAR_SIZE - 1) * gap) / HOTBAR_SIZE)));
    const totalW = (HOTBAR_SIZE * slotSize) + ((HOTBAR_SIZE - 1) * gap);
    const startX = (canvas.width - totalW) / 2;
    const y = canvas.height - (slotSize + 20);
    return { count: HOTBAR_SIZE, slotSize, gap, totalW, startX, y };
  }
  const slotSize = 75;
  const gap = 12;
  const totalW = (HOTBAR_SIZE * slotSize) + ((HOTBAR_SIZE - 1) * gap);
  const startX = (canvas.width - totalW) / 2;
  const y = canvas.height - 95;
  return { count: HOTBAR_SIZE, slotSize, gap, totalW, startX, y };
}

let _mobHudCache = null;
let _mobHudW = 0;
let _mobHudH = 0;

export function getMobileHudLayout() {
  const w = canvas.width;
  const h = canvas.height;
  if (_mobHudCache && _mobHudW === w && _mobHudH === h) return _mobHudCache;
  const hb = getHotbarLayout();
  const sz = 184;
  const p = 14;
  const minimap = { x: w - sz - p, y: p, size: sz };

  const btnTopW = 176, btnTopH = 80;
  const craft = { x: Math.round((w / 2) - btnTopW - 6), y: 14, w: btnTopW, h: btnTopH };
  const inv = { x: Math.round((w / 2) + 6), y: 14, w: btnTopW, h: btnTopH };

  let topBtns;
  if (w >= 1240) {
    const btnS = 68, btnGap = 10, rx0 = minimap.x - 12;
    topBtns = {
      config: { x: rx0 - btnS, y: 14, w: btnS, h: btnS },
      chat: { x: rx0 - (btnS * 2 + btnGap), y: 14, w: btnS, h: btnS },
      clan: { x: rx0 - (btnS * 3 + btnGap * 2), y: 14, w: btnS, h: btnS },
      radio: { x: rx0 - (btnS * 4 + btnGap * 3), y: 14, w: btnS, h: btnS }
    };
  } else {
    const btnS = 60, btnGap = 10, by = minimap.y + minimap.size + 12;
    topBtns = {
      config: { x: w - p - btnS, y: by, w: btnS, h: btnS },
      chat: { x: w - p - (btnS * 2 + btnGap), y: by, w: btnS, h: btnS },
      clan: { x: w - p - (btnS * 3 + btnGap * 2), y: by, w: btnS, h: btnS },
      radio: { x: w - p - (btnS * 4 + btnGap * 3), y: by, w: btnS, h: btnS }
    };
  }

  const drop = w >= 1140
    ? { x: craft.x - 114, y: 18, w: 102, h: 72 }
    : { x: 20, y: 14, w: 104, h: 60 };

  const sprintSize = Math.round(hb.slotSize * 1.06);
  const sprint = {
    x: Math.round(hb.startX + hb.totalW + 18),
    y: Math.round(hb.y + (hb.slotSize - sprintSize) / 2),
    size: sprintSize
  };
  sprint.cx = sprint.x + sprintSize / 2;
  sprint.cy = sprint.y + sprintSize / 2;
  sprint.r = sprintSize / 2;

  const sideS = hb.slotSize;
  const leftColX = Math.round(hb.startX - sideS - 18);
  const torch = { x: leftColX, y: hb.y, size: sideS, cx: leftColX + sideS / 2, cy: hb.y + sideS / 2, r: sideS / 2 };
  const coatY = hb.y - sideS - 14;
  const coat = { x: leftColX, y: coatY, size: sideS, cx: leftColX + sideS / 2, cy: coatY + sideS / 2, r: sideS / 2 };

  const eatSize = 95;
  const eatY = Math.min(h - 310, sprint.y - eatSize - 26);
  const eat = { x: w - 150, y: eatY, size: eatSize, cx: w - 150 + eatSize / 2, cy: eatY + eatSize / 2, r: eatSize / 2 };
  const rotSize = 75;
  const rotY = Math.min(h - 310, sprint.y - rotSize - 36);
  const rotate = { x: w - 245, y: rotY, size: rotSize, cx: w - 245 + rotSize / 2, cy: rotY + rotSize / 2, r: rotSize / 2 };

  _mobHudW = w;
  _mobHudH = h;
  _mobHudCache = { minimap, craft, inv, topBtns, drop, eat, rotate, sprint, torch, coat, hotbar: hb };
  return _mobHudCache;
}

export function drawMinigamePesca() {
    const g = pescaGame;
    if (!g.ativa || !state.isFishing || player.anzolDestX == null || player.dead) return;

    const zoom = getWorldZoom(canvas.width, canvas.height);
    const sx = (player.anzolDestX - camX()) * zoom;
    const sy = (player.anzolDestY - camY()) * zoom;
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
    const txtPesca = pulsa ? (isMobile ? t("ui.fishing.tap") : t("ui.fishing.click")) : t("ui.fishing.rhythm");
    ctx.fillText(txtPesca, bx + bw / 2 + 6, by - 8);
    ctx.restore();
}

onLanguageChange(() => {
    if (hintSystem.opacity > 0 && hintSystem.type === "tip") {
        const novaDica = getRandomHint();
        if (novaDica) hintSystem.show(novaDica, "tip");
    }
});

export const hintSystem = {
    currentText: "", displayText: "", type: "tip", opacity: 0, charIndex: 0,
    timerCount: 0, typeTimer: 0, cycleCount: 300, activeAlert: false,

    show: function(txt, type = "tip") {
        const safeTxt = String(txt || "");
        if (this.currentText === safeTxt && this.opacity > 0) return; 
        this.currentText = safeTxt; this.displayText = ""; this.charIndex = 0;
        this.type = type; this.opacity = 1; this.typeTimer = 0;
        this.timerCount = 540;
        if (type === "alert") this.activeAlert = true;
    },
    update: function() {
        if (!state.isGameStarted || player.dead) return;
        const dtSafe = Math.min(Math.max(state.dt || 1, 0), 4);
        const txt = this.currentText || "";
        if (this.charIndex < txt.length) {
            this.typeTimer += dtSafe;
            while (this.typeTimer >= 2.4 && this.charIndex < txt.length) {
                this.displayText += txt[this.charIndex];
                this.charIndex++;
                this.typeTimer -= 2.4;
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
                let dicaAleatoria = getRandomHint();
                if (dicaAleatoria) this.show(dicaAleatoria, "tip");
                this.cycleCount = 1500 + Math.random() * 1200;
            }
        }
    }
};

function textoLua(moon) {
    const id = moon.id;
    const kn = `moons.${id}.name`, kd = `moons.${id}.diff`, ks = `moons.${id}.desc`;
    const tn = t(kn), td = t(kd), ts = t(ks);
    return {
        nome: tn !== kn ? tn : moon.nome,
        diff: td !== kd ? td : moon.dificuldade,
        desc: ts !== ks ? ts : moon.desc
    };
}

function desenharIconeLuaVetorial(cx, cy, r, moon) {
    const id = moon?.id || "full";
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = id === "blue" ? "#64b5f6"
        : (id === "harvest" ? "#ffd54f"
        : (id === "hunter" ? "#ff8a65"
        : (id === "cold" ? "#b3e5fc"
        : (id === "black" ? "#1c1f26" : "#f5f6fa"))));
    ctx.strokeStyle = id === "black" ? "#ff5252" : "rgba(255,255,255,0.45)";
    ctx.lineWidth = Math.max(1.2, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    if (id === "black" || id === "new") ctx.stroke();

    if (id === "crescent" || id === "waning") {
        ctx.fillStyle = "#0b1220";
        ctx.beginPath();
        ctx.arc(id === "crescent" ? -r * 0.38 : r * 0.38, -r * 0.08, r * 0.88, 0, Math.PI * 2);
        ctx.fill();
    } else if (id === "new") {
        ctx.fillStyle = "#0b1220";
        ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.fill();
    } else {
        // crateras discretas para luas cheias/especiais
        ctx.fillStyle = "rgba(0,0,0,0.14)";
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.25, r * 0.2, 0, Math.PI * 2);
        ctx.arc(r * 0.28, r * 0.2, r * 0.16, 0, Math.PI * 2);
        ctx.arc(r * 0.1, -r * 0.42, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

export function drawLuaIndicador() {
    if (state.isDay || !state.currentMoon || !state.isGameStarted || player.dead) return;
    if (state.craftingOpen || state.inventoryOpen) return;
    ctx.save();
    const l = textoLua(state.currentMoon);
    const txt = `${l.nome} · ${l.diff}`;
    ctx.font = isMobile ? "bold 13px 'Segoe UI', Arial" : "bold 17px 'Segoe UI', Arial";
    const w = ctx.measureText(txt).width + 44;
    const x = canvas.width / 2 - w / 2;
    const y = isMobile ? ((!state.starterMissionDone) ? 190 : 94) : 10;
    ctx.fillStyle = "rgba(0,0,0,0.58)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, 28, 14); else ctx.rect(x, y, w, 28);
    ctx.fill();
    desenharIconeLuaVetorial(x + 17, y + 14, 8, state.currentMoon);
    ctx.fillStyle = state.currentMoon.cor;
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(txt, x + 31, y + 15);
    ctx.restore();
}

export function drawLuaBanner() {
    if (state.moonBannerTimer <= 0 || !state.currentMoon || !state.isGameStarted) return;
    const total = 300;
    const a = Math.max(0, Math.min(1, state.moonBannerTimer / 40, (total - state.moonBannerTimer) / 30));
    const esc = Math.min(1, canvas.width / 900);
    const cx = canvas.width / 2, cy = canvas.height * 0.25;
    const l = textoLua(state.currentMoon);
    ctx.save();
    ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    desenharIconeLuaVetorial(cx, cy - 6 * esc, 26 * esc, state.currentMoon);
    ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 8;
    ctx.font = `bold ${Math.round(40 * esc)}px 'Segoe UI', Arial`; ctx.fillStyle = state.currentMoon.cor;
    ctx.fillText(String(l.nome || "").toUpperCase(), cx, cy + 55 * esc);
    ctx.font = `${Math.round(20 * esc)}px 'Segoe UI', Arial`; ctx.fillStyle = "#ffffff";
    ctx.fillText(t("ui.moon.difficulty") + ": " + l.diff, cx, cy + 90 * esc);
    ctx.font = `${Math.round(18 * esc)}px 'Segoe UI', Arial`; ctx.fillStyle = "#e0e0e0";
    ctx.fillText(l.desc, cx, cy + 120 * esc);
    ctx.restore();
    state.moonBannerTimer = Math.max(0, state.moonBannerTimer - Math.min(Math.max(state.dt || 1, 0), 4));
}

export function drawBloodMoonText(){
    if(state.showBloodMoonText > 0){
        ctx.save();
        ctx.font = "64px Arial Black"; ctx.fillStyle = "red"; ctx.textAlign = "center";
        ctx.fillText(t("ui.moon.bloodMoon"), canvas.width/2, canvas.height/2);
        ctx.restore();
        state.showBloodMoonText = Math.max(0, state.showBloodMoonText - Math.min(Math.max(state.dt || 1, 0), 4));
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

const _btnMobileGrad = new Map();
function _temItemNosSlots(id) {
    for (let i = 0; i < player.slots.length; i++) {
        const s = player.slots[i];
        if (s && s.id === id) return true;
    }
    return false;
}

function _botaoMobile(x, y, w, h, c1, c2) {
    ctx.save();
    const key = `${y}|${h}|${c1}|${c2}`;
    let g = _btnMobileGrad.get(key);
    if (!g) {
        g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        if (_btnMobileGrad.size >= 16) _btnMobileGrad.clear();
        _btnMobileGrad.set(key, g);
    }
    ctx.fillStyle = g; _rr(x, y, w, h, 14); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)"; _rr(x + 4, y + 3, w - 8, h * 0.35, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2.5; _rr(x, y, w, h, 14); ctx.stroke();
    ctx.restore();
}
export function drawMobileHUD() {
    if (!isMobile || !state.isGameStarted) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const zoomMob = getWorldZoom(canvas.width, canvas.height);
    const sPX = (player.x - camX()) * zoomMob, sPY = (player.y - camY()) * zoomMob;

    const mobLayout = getMobileHudLayout();
    ctx.save();
    if (sPX < 340 && sPY < 200) ctx.globalAlpha = 0.25;
    const barW = 216, barH = 18, sx = 20, bxBar = sx + 96, dtSafe = Math.min(Math.max(state.dt || 1, 0), 4), nowMob = Date.now();
    const desenharBarraMobile = (key, name, color, val, max, baixo, barY) => {
        const m = max || 1;
        const frac = Math.max(0, Math.min(1, (val || 0) / m));
        let gh = _mobGhost[key];
        if (gh === undefined || gh < frac) gh = frac;
        else gh = Math.max(frac, gh - 0.004 * dtSafe);
        _mobGhost[key] = gh;

        let pulso = 0;
        if (baixo && frac < baixo) pulso = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(nowMob * 0.012));
        else if (key === "ENERGIA" && player.exhausted) pulso = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(nowMob * 0.006));

        const extraFrac = (key === "FOME" && (val || 0) > m) ? Math.max(0, Math.min(1, ((val || 0) - m) / 50)) : 0;

        ctx.drawImage(ICONES_BARRA[key], sx, barY, 19, 19);
        ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.font = "bold 12.5px Arial";
        ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillText(name, sx + 24, barY + 10.5);
        ctx.fillStyle = "#f2f4f7"; ctx.fillText(name, sx + 23, barY + 9.5);

        desenharBarraHUDCustom(bxBar, barY + 1, barW, barH, frac, gh, color, pulso, extraFrac);

        const vCeil = Math.ceil(val || 0), mRound = Math.round(m);
        let tc = _mobTxtCache[key];
        if (!tc || tc.v !== vCeil || tc.m !== mRound) {
            if (!tc) tc = _mobTxtCache[key] = {};
            tc.v = vCeil; tc.m = mRound; tc.txt = `${vCeil}/${mRound}`;
        }
        ctx.font = "bold 11.5px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = extraFrac > 0 ? "#2c1e00" : "#ffffff";
        ctx.fillText(tc.txt, bxBar + barW / 2, barY + 10);
        ctx.textBaseline = "alphabetic";
    };
    desenharBarraMobile("VIDA", t("ui.hud.health"), "#e74c3c", player.hp, player.maxHp, 0.25, 84);
    desenharBarraMobile("ENERGIA", t("ui.hud.stamina"), player.exhausted ? "#95a5a6" : "#f1c40f", player.stamina, player.maxStamina, 0, 116);
    desenharBarraMobile("FOME", t("ui.hud.hunger"), "#ff9800", player.food, player.maxFood, 0.2, 148);
    ctx.restore();

    ctx.save();
    if (sPX > canvas.width / 2 - 200 && sPX < canvas.width / 2 + 200 && sPY < 115) ctx.globalAlpha = 0.25;
    const mc = mobLayout.craft, mi = mobLayout.inv;
    _botaoMobile(mc.x, mc.y, mc.w, mc.h, "#3ddc84", "#1fa85a");
    ctx.fillStyle = "#fff"; ctx.font = "bold 20px Arial"; ctx.textAlign = "center";
    ctx.fillText(t("ui.mobile.craft"), mc.x + mc.w / 2, mc.y + mc.h / 2 + 7);

    _botaoMobile(mi.x, mi.y, mi.w, mi.h, "#4aa8e8", "#2b82c0");
    ctx.fillStyle = "#fff"; ctx.font = "bold 19px Arial"; ctx.textAlign = "center";
    ctx.fillText(t("ui.mobile.inventory"), mi.x + mi.w / 2, mi.y + mi.h / 2 + 7);
    ctx.restore();

    const tb = mobLayout.topBtns;
    const desenharTopBtn = (b, cor, tipo) => {
        ctx.fillStyle = "rgba(0, 0, 0, 0.5)"; ctx.strokeStyle = cor; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill(); ctx.stroke();
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2, sc = b.w / 54;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        if (tipo === "cfg") {
            ctx.strokeStyle = cor; ctx.lineWidth = 2.6;
            for (let k = 0; k < 6; k++) {
                const a = (Math.PI / 3) * k;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
                ctx.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 10.5);
                ctx.stroke();
            }
            ctx.fillStyle = "#16202e";
            ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = cor;
            ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
        } else if (tipo === "chat") {
            ctx.fillStyle = "rgba(52,152,219,0.28)"; ctx.strokeStyle = cor; ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.roundRect(-10, -8, 20, 14, 4);
            ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(-7, 11); ctx.lineTo(1, 6); ctx.fill(); ctx.stroke();
        } else if (tipo === "clan") {
            ctx.fillStyle = "rgba(241,196,15,0.26)"; ctx.strokeStyle = cor; ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(0, -10); ctx.lineTo(9, -6.5); ctx.lineTo(9, 1);
            ctx.quadraticCurveTo(9, 8, 0, 11); ctx.quadraticCurveTo(-9, 8, -9, 1);
            ctx.lineTo(-9, -6.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (tipo === "radio") {
            ctx.strokeStyle = cor; ctx.lineWidth = 2.2; ctx.lineCap = "round";
            ctx.fillStyle = cor;
            ctx.beginPath(); ctx.arc(0, 3, 2.6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(0, 3, 7, -2.4, -0.75); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 3, 11.5, -2.45, -0.7); ctx.stroke();
        }
        ctx.restore();
    };
    desenharTopBtn(tb.config, "#2ecc71", "cfg");
    desenharTopBtn(tb.chat, "#3498db", "chat");
    desenharTopBtn(tb.clan, "#f1c40f", "clan");
    desenharTopBtn(tb.radio, "#00e5ff", "radio");

    const itemAtivoM = player.slots[state.activeSlot];
    if (itemAtivoM && !state.inventoryOpen && !state.craftingOpen) {
        const dr = mobLayout.drop;
        _botaoMobile(dr.x, dr.y, dr.w, dr.h, "#e67e22", "#d35400");
        ctx.fillStyle = "#fff"; ctx.font = "bold 16px Arial"; ctx.textAlign = "center";
        ctx.fillText(t("ui.mobile.drop"), dr.x + dr.w / 2, dr.y + dr.h / 2 + 6);
    }
    if (itemAtivoM && CONSUMIVEIS.includes(itemAtivoM.id) && !state.inventoryOpen && !state.craftingOpen) {
        const eb = mobLayout.eat;
        ctx.save();
        ctx.fillStyle = "rgba(46, 204, 113, 0.45)"; ctx.strokeStyle = "#2ecc71"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(eb.cx, eb.cy, eb.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 14px Arial"; ctx.textAlign = "center";
        ctx.fillText(t("ui.mobile.eat"), eb.cx, eb.cy - 14);
        drawItemPreview(ctx, eb.cx, eb.cy + 14, itemAtivoM.id, 0.85);
        ctx.restore();
    }

    if (state.placingStructure === "wall_wood" || state.placingStructure === "gate_wood") {
        const rb = mobLayout.rotate;
        ctx.save();
        ctx.fillStyle = "rgba(52, 152, 219, 0.5)"; ctx.strokeStyle = "#3498db"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(rb.cx, rb.cy, rb.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center";
        ctx.fillText(t("ui.mobile.rotate"), rb.cx, rb.cy - 6);
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(rb.cx, rb.cy + 14, 9, -2.5, 1.3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rb.cx + 2, rb.cy + 23); ctx.lineTo(rb.cx + 7, rb.cy + 21); ctx.lineTo(rb.cx + 5, rb.cy + 26); ctx.stroke();
        ctx.restore();
    }

    if (!state.inventoryOpen && !state.craftingOpen) {
        const sp = mobLayout.sprint;
        const spOn = Boolean(state.mobileSprint);
        const spScale = sp.size / 75;
        ctx.save();
        ctx.fillStyle = player.exhausted
            ? "rgba(127, 140, 141, 0.45)"
            : (spOn ? "rgba(241, 196, 15, 0.52)" : "rgba(20, 28, 40, 0.65)");
        ctx.strokeStyle = player.exhausted ? "#95a5a6" : (spOn ? "#f1c40f" : "rgba(255,255,255,0.45)");
        ctx.lineWidth = spOn ? 3.5 : 2;
        ctx.beginPath(); ctx.arc(sp.cx, sp.cy, sp.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(12 * spScale)}px Arial`; ctx.textAlign = "center";
        ctx.fillText(spOn ? t("ui.mobile.run") : t("ui.mobile.walk"), sp.cx, sp.cy - 6 * spScale);
        ctx.fillStyle = spOn ? "#f1c40f" : "#dfe9f3";
        ctx.beginPath();
        ctx.moveTo(sp.cx + 2 * spScale, sp.cy + 3 * spScale);
        ctx.lineTo(sp.cx - 5 * spScale, sp.cy + 14 * spScale);
        ctx.lineTo(sp.cx, sp.cy + 14 * spScale);
        ctx.lineTo(sp.cx - 2 * spScale, sp.cy + 26 * spScale);
        ctx.lineTo(sp.cx + 6 * spScale, sp.cy + 12 * spScale);
        ctx.lineTo(sp.cx + 1 * spScale, sp.cy + 12 * spScale);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (_temItemNosSlots("torch")) {
            const tbTorch = mobLayout.torch;
            const trOn = player.accessory === "torch";
            ctx.save();
            ctx.fillStyle = trOn ? "rgba(230, 126, 34, 0.55)" : "rgba(20, 28, 40, 0.65)";
            ctx.strokeStyle = trOn ? "#ff9800" : "rgba(255,255,255,0.45)";
            ctx.lineWidth = trOn ? 3.5 : 2;
            ctx.beginPath(); ctx.arc(tbTorch.cx, tbTorch.cy, tbTorch.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.textAlign = "center";
            ctx.fillText(t("ui.mobile.torch"), tbTorch.cx, tbTorch.cy - 14);
            drawItemPreview(ctx, tbTorch.cx, tbTorch.cy + 14, "torch", 0.74 * (tbTorch.size / 75));
            ctx.restore();
        }
        if (_temItemNosSlots("winter_coat")) {
            const tbCoat = mobLayout.coat;
            const ctOn = player.coat === "winter_coat";
            ctx.save();
            ctx.fillStyle = ctOn ? "rgba(211, 166, 37, 0.55)" : "rgba(20, 28, 40, 0.65)";
            ctx.strokeStyle = ctOn ? "#f1c40f" : "rgba(255,255,255,0.45)";
            ctx.lineWidth = ctOn ? 3.5 : 2;
            ctx.beginPath(); ctx.arc(tbCoat.cx, tbCoat.cy, tbCoat.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.textAlign = "center";
            ctx.fillText(t("ui.mobile.coat"), tbCoat.cx, tbCoat.cy - 14);
            drawItemPreview(ctx, tbCoat.cx, tbCoat.cy + 14, "winter_coat", 0.76 * (tbCoat.size / 75));
            ctx.restore();
        }
    }

    ctx.save();
    if (sPX < 385 && sPY > 250 && sPY < 308) ctx.globalAlpha = 0.25;
    desenharHUDRecursosMobile(nowMob, 12, 264);
    ctx.restore();

    desenharMinimapa(sPX, sPY, canvas.width, 14, false, mobLayout.minimap.size);

    ctx.restore();
}

const _missionCache = { lang: null, step: -1, mode: null, choice: null, layout: null, title: "", text: "", lines: null, survive: "" };
const _MISSION_KEYS = ["walk", "sprint", "gather", "craft", "invMove", "makeLight", "placeCampfire", "foodOrGear"];

export function drawStarterMissions() {
    if (!state.isGameStarted || player.dead || state.starterMissionDone) return;
    if (state.craftingOpen || state.inventoryOpen) return;

    const step = Math.max(0, Math.min(8, state.starterMissionStep || 0));
    const lang = getLanguage();
    const mode = state.gpState ? "gp" : (isMobile ? "mob" : "pc");
    const choice = state._starterLightChoice || "campfire";
    const kbdLayout = state.keyboardLayout || "QWERTY";
    const w = 290;

    if (_missionCache.lang !== lang || _missionCache.step !== step || _missionCache.mode !== mode || _missionCache.choice !== choice || _missionCache.layout !== kbdLayout) {
        _missionCache.lang = lang;
        _missionCache.step = step;
        _missionCache.mode = mode;
        _missionCache.choice = choice;
        _missionCache.layout = kbdLayout;
        _missionCache.title = t("ui.missions.title");
        _missionCache.survive = t("ui.missions.survive");

        if (step < 8) {
            let k = _MISSION_KEYS[step];
            if (step === 0) {
                if (mode === "mob") k = "walkMobile";
                else if (mode === "gp") k = "walkGamepad";
                else if (kbdLayout === "AZERTY") k = "walkAzerty";
            } else if (step === 1) {
                if (mode === "mob") k = "sprintMobile";
                else if (mode === "gp") k = "sprintGamepad";
            } else if (step === 2) {
                if (mode === "mob") k = "gatherMobile";
                else if (mode === "gp") k = "gatherGamepad";
            } else if (step === 3) {
                if (mode === "mob") k = "craftMobile";
                else if (mode === "gp") k = "craftGamepad";
            } else if (step === 4) {
                if (mode === "mob") k = "invMoveMobile";
                else if (mode === "gp") k = "invMoveGamepad";
            } else if (step === 6) {
                if (choice === "torch") {
                    k = mode === "mob" ? "equipTorchMobile" : (mode === "gp" ? "equipTorchGamepad" : "equipTorch");
                } else {
                    k = mode === "mob" ? "placeCampfireMobile" : (mode === "gp" ? "placeCampfireGamepad" : "placeCampfire");
                }
            } else if (step === 7) {
                if (mode === "mob") k = "foodOrGearMobile";
                else if (mode === "gp") k = "foodOrGearGamepad";
            }
            const txt = t("ui.missions.steps." + k);
            _missionCache.text = txt;
            ctx.font = "bold 12px 'Segoe UI', Arial";
            _missionCache.lines = wrapText(ctx, txt, 0, 0, w - 24, 15);
        } else {
            _missionCache.lines = null;
        }
    }

    const agora = Date.now();
    const lines = _missionCache.lines;
    const h = step === 8 ? 48 : (44 + (lines ? lines.length * 15 : 15));
    const x = isMobile ? Math.round(canvas.width / 2 - w / 2) : canvas.width - w - 18;
    const y = isMobile ? 104 : canvas.height - h - 18;

    if (!state._missionIntroStart) state._missionIntroStart = agora;
    const emIntro = (agora - state._missionIntroStart) < 10000 && step < 8;
    const introPulso = emIntro ? (0.5 + 0.5 * Math.sin(agora * 0.012)) : 0;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (step === 8) {
        const rest = Math.max(0, (state._surviveBannerUntil || 0) - agora);
        if (rest < 900) ctx.globalAlpha *= (rest / 900);
    }
    const zoomMis = getWorldZoom(canvas.width, canvas.height);
    const sPX = (player.x - camX()) * zoomMis, sPY = (player.y - camY()) * zoomMis;
    if (sPX > x - 24 && sPX < x + w + 24 && sPY > y - 24 && sPY < y + h + 24) {
        ctx.globalAlpha *= 0.25;
    }

    const flash = state._missionFlashAt ? Math.max(0, 1 - (agora - state._missionFlashAt) / 700) : 0;
    ctx.fillStyle = emIntro && introPulso > 0.55 ? "rgba(22, 42, 30, 0.86)" : "rgba(8, 14, 24, 0.70)";
    _rr(x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = step === 8 ? "#f1c40f"
        : (emIntro ? (introPulso > 0.5 ? "#f1c40f" : "#2ecc71") : (flash > 0 ? "#2ecc71" : "rgba(46, 204, 113, 0.42)"));
    ctx.lineWidth = (step === 8 || flash > 0 || emIntro) ? (1.8 + introPulso * 1.4) : 1.2;
    ctx.stroke();

    if (step === 8) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 19px 'Arial Black', Arial";
        ctx.fillStyle = "#f1c40f";
        ctx.fillText(_missionCache.survive, x + w / 2, y + h / 2 + 1);
        ctx.restore();
        return;
    }

    // Barra lateral verde discreta
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(x, y + 8, 3, h - 16);

    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = "bold 10px 'Segoe UI', Arial";
    ctx.fillStyle = "#2ecc71";
    ctx.fillText(_missionCache.title, x + 12, y + 16);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.fillText(`${step + 1}/8`, x + w - 10, y + 16);

    ctx.textAlign = "left";
    ctx.fillStyle = "#eef3f7";
    ctx.font = "bold 12px 'Segoe UI', Arial";
    if (lines) {
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], x + 12, y + 33 + i * 15);
        }
    }

    // 8 pontinhos de progresso no rodapé do cartão
    const py = y + h - 9;
    for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i < step ? "#2ecc71" : (i === step ? "#f1c40f" : "rgba(255,255,255,0.22)");
        ctx.beginPath();
        ctx.arc(x + 15 + i * 11, py, i === step ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

export function desenharAlertaStatusMenus(now = Date.now()) {
    if (!state.isGameStarted || player.dead) return;
    const dano = player.hitTimer > 0 || state.flashSangue > 0.05 || player.burnTimer > 0 || (player.bleedUntil || 0) > now || player.radTimer > 0;
    const frio = (player.temp ?? 100) < 25;
    const fome = (player.food ?? 100) < 18;
    if (!dano && !frio && !fome) return;

    const w = canvas.width, h = canvas.height;
    const pulso = 0.45 + 0.55 * Math.abs(Math.sin(now * 0.008));
    let cor = "#ff3b30";
    let msg = t("ui.hud.health");
    if (dano) {
        cor = "#ff3b30";
        msg = "HP " + Math.ceil(player.hp || 0) + "/" + Math.round(player.maxHp || 100);
    } else if (frio) {
        cor = "#74b9ff";
        msg = t("ui.alerts.coldWarning");
    } else if (fome) {
        cor = "#ff9800";
        msg = t("ui.alerts.hungryWarning");
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.35 + 0.45 * pulso;
    ctx.strokeStyle = cor;
    ctx.lineWidth = isMobile ? 12 : 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);

    ctx.globalAlpha = 0.85 + 0.15 * pulso;
    ctx.font = isMobile ? "bold 12px 'Segoe UI', Arial" : "bold 13px 'Segoe UI', Arial";
    const tw = Math.min(w - 40, ctx.measureText(msg).width + 26);
    const bx = (w - tw) * 0.5, by = 8;
    ctx.fillStyle = "rgba(12, 16, 24, 0.90)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, tw, 24, 12); else ctx.rect(bx, by, tw, 24);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = cor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(msg, w * 0.5, by + 12.5, tw - 16);
    ctx.restore();
}

export function drawHints() {
    drawStarterMissions();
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
        if (state.craftingOpen || state.inventoryOpen) ctx.globalAlpha *= 0.25;
        ctx.font = "bold 13px Arial"; ctx.textAlign = "left"; ctx.textBaseline = "top";
        const sb = state._scoreboardRect;
        const cardW = sb ? sb.w : 224;
        const maxWidth = cardW - 16;
        const tipX = (sb ? sb.x : (canvas.width - cardW - (isMobile ? 15 : 6))) + 8;
        let tipY = sb ? (sb.y + sb.h + 12) : (isMobile ? 290 : 250);
        const lineHeight = 16;
        if (hintSystem._lastWrapTxt !== hintSystem.displayText || hintSystem._lastWrapW !== maxWidth) {
            hintSystem._lastWrapTxt = hintSystem.displayText;
            hintSystem._lastWrapW = maxWidth;
            hintSystem._wrappedLines = wrapText(ctx, hintSystem.displayText, tipX, tipY, maxWidth, lineHeight);
        }
        const lines = hintSystem._wrappedLines;
        const bgHeight = lines.length * lineHeight + 10;
        const maxBottom = isMobile ? (canvas.height - 325) : (canvas.height - 105);
        if (tipY + bgHeight > maxBottom) tipY = Math.max(8, maxBottom - bgHeight);

        ctx.fillStyle = "rgba(8, 14, 24, 0.74)";
        ctx.beginPath(); ctx.roundRect(tipX - 8, tipY - 5, maxWidth + 16, bgHeight, 8); ctx.fill();
        ctx.strokeStyle = "rgba(241, 196, 15, 0.38)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "#f1c40f";
        ctx.fillRect(tipX - 8, tipY - 3, 3, bgHeight - 4);
        ctx.fillStyle = "#f1c40f";
        for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], tipX, tipY + (i * lineHeight));
    }
    ctx.restore();
}

export function wrapText(context, text, x, y, maxWidth, lineHeight) {
    let words = String(text || '').split(' '), line = '', lines = [];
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

const _hotbarIconCache = new Map();
const _HOTBAR_ANIM_ITEMS = new Set(["campfire", "campfire_coal", "torch"]);
function drawHotbarItemCached(id, cx, cy, slotSize = 75) {
    const fator = slotSize / 75;
    if (_HOTBAR_ANIM_ITEMS.has(id)) {
        drawItemPreview(ctx, cx, cy, id, 1.2 * fator);
        return;
    }
    const esc = isLowPerf ? 1 : 2;
    const key = `${id}|${esc}`;
    let cv = _hotbarIconCache.get(key);
    if (!cv) {
        cv = document.createElement("canvas");
        cv.width = 84 * esc;
        cv.height = 84 * esc;
        const g = cv.getContext("2d");
        g.scale(esc, esc);
        drawItemPreview(g, 42, 42, id, 1.2);
        if (_hotbarIconCache.size >= 64) _hotbarIconCache.delete(_hotbarIconCache.keys().next().value);
        _hotbarIconCache.set(key, cv);
    }
    const box = Math.round(84 * fator);
    ctx.drawImage(cv, cx - box / 2, cy - box / 2, box, box);
}

export function drawHotbar() {
    if (!state.isGameStarted || player.dead) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);

    const hb = getHotbarLayout();
    const slotSize = hb.slotSize, gap = hb.gap;
    const startX = hb.startX, y = hb.y;
    if (drawHotbar._gradY !== y || drawHotbar._gradS !== slotSize) {
        drawHotbar._gradY = y;
        drawHotbar._gradS = slotSize;
        const ga = ctx.createLinearGradient(0, y, 0, y + slotSize);
        ga.addColorStop(0, "rgba(46, 204, 113, 0.38)");
        ga.addColorStop(1, "rgba(46, 204, 113, 0.14)");
        drawHotbar._gradAtivo = ga;
        const gi = ctx.createLinearGradient(0, y, 0, y + slotSize);
        gi.addColorStop(0, "rgba(30, 40, 56, 0.78)");
        gi.addColorStop(1, "rgba(0, 0, 0, 0.62)");
        drawHotbar._gradInativo = gi;
    }

    for (let i = 0; i < 7; i++) {
        const sx = startX + i * (slotSize + gap);
        let item = player.slots[i];
        const isSelected = (player.draggingSourceIndex === i);
        if (isSelected && !item && player.draggingItem) item = player.draggingItem;
        const ativo = state.activeSlot === i;
        const tier = item ? corDoTier(item.id) : null;

        ctx.save();
        ctx.fillStyle = ativo ? drawHotbar._gradAtivo : drawHotbar._gradInativo;
        ctx.strokeStyle = ativo ? "#2ecc71" : (tier || "rgba(255, 255, 255, 0.22)");
        ctx.lineWidth = ativo ? 4 : (tier ? 2.5 : 2);
        ctx.beginPath(); ctx.roundRect(sx, y, slotSize, slotSize, 12); ctx.fill(); ctx.stroke();
        ctx.restore();

        // numero da tecla (1-7) no canto
        ctx.save();
        ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.font = "bold 12px 'Segoe UI', Arial";
        ctx.fillStyle = ativo ? "#2ecc71" : "rgba(255,255,255,0.55)";
        ctx.fillText(String(i + 1), sx + 7, y + 5);
        ctx.restore();

        if (item) {
            if (isSelected) ctx.globalAlpha = 0.35;
            drawHotbarItemCached(item.id, sx + slotSize / 2, y + slotSize / 2, slotSize);
            ctx.globalAlpha = 1.0;
            if (item.count > 1) {
                ctx.save();
                ctx.font = "bold 13px Arial";
                if (item._cntVal !== item.count) {
                    item._cntVal = item.count;
                    item._cntTxt = String(item.count);
                    item._cntW = ctx.measureText(item._cntTxt).width + 10;
                }
                const txt = item._cntTxt, w = item._cntW, h = 18;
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

    // nome do item selecionado acima da barra (atualiza na hora se o idioma mudar)
    const ativoItem = player.slots[state.activeSlot];
    if (ativoItem && !state.inventoryOpen && !state.craftingOpen) {
        const langAtual = getLanguage();
        if (drawHotbar._lastId !== ativoItem.id || drawHotbar._lastLang !== langAtual) {
            drawHotbar._lastId = ativoItem.id;
            drawHotbar._lastLang = langAtual;
            const nomeKey = "items." + ativoItem.id;
            const trad = t(nomeKey);
            drawHotbar._lastNome = (trad !== nomeKey ? trad : ((recipes[ativoItem.id] && recipes[ativoItem.id].name) || String(ativoItem.id).replace(/_/g, " "))).toUpperCase();
        }
        const nome = drawHotbar._lastNome;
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
function _rr(x, y, w, h, r) { desenharRetanguloArredondado(ctx, x, y, w, h, r); }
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
    const x = 20, y = isMobile ? 216 : 378, w = isMobile ? 248 : 200, h = isMobile ? 20 : 16;
    const tempVal = Math.max(0, Math.min(100, player.temp));
    const agora = Date.now();

    let estado, cor;
    if (tempVal < 20)      { estado = t("ui.temperature.freezing"); cor = "#74b9ff"; }
    else if (tempVal < 40) { estado = t("ui.temperature.cold");     cor = "#81ecec"; }
    else if (tempVal < 70) { estado = t("ui.temperature.comfortable"); cor = "#55efc4"; }
    else if (tempVal < 88) { estado = t("ui.temperature.warm");     cor = "#fdcb6e"; }
    else                   { estado = t("ui.temperature.hot");      cor = "#ff7675"; }

    ctx.save();
    const zoomTemp = getWorldZoom(canvas.width, canvas.height);
    const sPX = (player.x - camX()) * zoomTemp, sPY = (player.y - camY()) * zoomTemp;
    if (sPX < (x + w + 30) && sPY > y - 34 && sPY < y + h + 20) ctx.globalAlpha = 0.25;

    // cartão de fundo
    ctx.fillStyle = "rgba(8, 14, 24, 0.62)";
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1;
    _rr(x - 10, y - 30, w + 20, h + 42, 12); ctx.fill(); ctx.stroke();

    // ícone + rótulo + estado
    const alertaPulso = tempVal < 25 ? 0.65 + 0.35 * Math.sin(agora / 160) : 1;
    ctx.globalAlpha *= alertaPulso;
    _desenharTermometro(x + 5, y - 15, cor);
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = isMobile ? "bold 12px 'Segoe UI', Arial" : "bold 11px 'Segoe UI', Arial"; ctx.textAlign = "left";
    ctx.fillText(t("ui.temperature.title"), x + 18, y - 14);
    ctx.fillStyle = cor; ctx.textAlign = "right";
    ctx.fillText(estado, x + w, y - 14);
    ctx.globalAlpha /= alertaPulso;

    // trilho
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    _rr(x, y, w, h, h / 2); ctx.fill();

    // gradiente frio → quente (cacheado uma vez)
    if (!drawTemperatureUI._grad) {
        const g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0.0, "#3b7bff"); g.addColorStop(0.3, "#00cec9");
        g.addColorStop(0.55, "#55efc4"); g.addColorStop(0.78, "#fdcb6e"); g.addColorStop(1.0, "#ff4d4d");
        drawTemperatureUI._grad = g;
    }

    const fw = Math.max(h, (tempVal / 100) * w);
    ctx.save();
    _rr(x, y, w, h, h / 2); ctx.clip();
    ctx.fillStyle = drawTemperatureUI._grad;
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
    const mx = x + (tempVal / 100) * w;
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(Math.max(x + h / 2, Math.min(x + w - h / 2, mx)), y + h / 2, h / 2 + 1, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    ctx.restore();

    // vinheta de frio (gradiente cacheado por tamanho de tela)
    if (tempVal < 50) {
        const cw = canvas.width, ch = canvas.height;
        if (!drawTemperatureUI._coldVig || drawTemperatureUI._coldW !== cw || drawTemperatureUI._coldH !== ch) {
            drawTemperatureUI._coldW = cw;
            drawTemperatureUI._coldH = ch;
            const grad = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.2, cw / 2, ch / 2, cw * 0.7);
            grad.addColorStop(0, "rgba(100,200,255,0)");
            grad.addColorStop(1, "rgba(100,200,255,1)");
            drawTemperatureUI._coldVig = grad;
        }
        ctx.save();
        ctx.globalAlpha = ((50 - tempVal) / 50) * 0.5;
        ctx.fillStyle = drawTemperatureUI._coldVig;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
    }
}
