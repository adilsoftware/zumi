// 🎨 Barra do boss de fogo e selo da Lua de Sangue
import { canvas, ctx, isMobile, state } from '../state.js';
import { getWorldZoom } from '../camera.js';
import { marcadoresBase, player } from '../../entities/player.js';
import { ehMeuOuDoCla } from '../../net/multiplayer.js';
import { t } from '../../lang/i18n.js';
import { drawItemPreview } from '../../ui/drawings.js';
import { criarCanvas } from './utils.js';

// ✨ Pool fixo de textos flutuantes com sprites reais cacheados (zero alocação por frame na Pi 3)
const _floatIconCache = new Map();
function getFloatIcon(itemId) {
  if (!itemId) return null;
  let cv = _floatIconCache.get(itemId);
  if (!cv) {
    cv = criarCanvas(32, 32);
    const g = cv.getContext('2d');
    drawItemPreview(g, 16, 16, itemId, 0.56);
    _floatIconCache.set(itemId, cv);
  }
  return cv;
}

// Textos flutuantes: cada slot tem um canvas pré-alocado, pintado uma vez no spawn
const FL_W = 300, FL_H = 30, FL_ESC = 2, FL_ICO = 22;
const FL_FONT = "bold 13px 'Segoe UI', Arial";
const _floatPool = Array.from({ length: 24 }, () => {
  const cv = criarCanvas(FL_W * FL_ESC, FL_H * FL_ESC);
  const g = cv.getContext('2d');
  g.scale(FL_ESC, FL_ESC);
  return { ativo: false, x: 0, y: 0, t0: 0, dur: 900, x0: 0, sw: 0, cv, g };
});
let _floatCursor = 0;

export function spawnTextoFlutuante(x, y, txt, cor = "#ffffff", itemId = null, txt2 = "", itemId2 = null, dur = 900) {
  if (!state.isGameStarted || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const slot = _floatPool[_floatCursor];
  _floatCursor = (_floatCursor + 1) % _floatPool.length;

  const s1 = String(txt || ""), s2 = String(txt2 || "");
  const g = slot.g;
  g.clearRect(0, 0, FL_W, FL_H);
  g.font = FL_FONT;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.lineWidth = 3;
  g.lineJoin = "round";
  g.strokeStyle = "rgba(0, 0, 0, 0.82)";
  g.fillStyle = cor;

  const w1 = g.measureText(s1).width;
  const w2 = s2 ? g.measureText(s2).width : 0;
  const totalW = w1 + (itemId ? FL_ICO + 2 : 0) + (s2 ? 8 + w2 + (itemId2 ? FL_ICO + 2 : 0) : 0);
  const cy = FL_H * 0.5;
  let cx = Math.max(4, (FL_W - totalW) * 0.5);
  slot.x0 = Math.max(0, cx - 4);
  slot.sw = Math.min(FL_W - slot.x0, totalW + 8);

  g.strokeText(s1, cx, cy);
  g.fillText(s1, cx, cy);
  cx += w1 + 2;
  if (itemId) {
    const ic1 = getFloatIcon(itemId);
    if (ic1) g.drawImage(ic1, cx - 2, cy - FL_ICO * 0.5, FL_ICO, FL_ICO);
    cx += FL_ICO;
  }
  if (s2) {
    cx += 6;
    g.strokeText(s2, cx, cy);
    g.fillText(s2, cx, cy);
    cx += w2 + 2;
    if (itemId2) {
      const ic2 = getFloatIcon(itemId2);
      if (ic2) g.drawImage(ic2, cx - 2, cy - FL_ICO * 0.5, FL_ICO, FL_ICO);
    }
  }

  slot.x = x;
  slot.y = y;
  slot.t0 = Date.now();
  slot.dur = dur;
  slot.ativo = true;
}

export function desenharTextosFlutuantes(now, cLeft, cTop, cWidth, cHeight) {
  let temAtivo = false;
  for (let i = 0; i < _floatPool.length; i++) {
    if (_floatPool[i].ativo) { temAtivo = true; break; }
  }
  if (!temAtivo) return;

  const a0 = ctx.globalAlpha;
  for (let i = 0; i < _floatPool.length; i++) {
    const f = _floatPool[i];
    if (!f.ativo) continue;
    const elapsed = now - f.t0;
    if (elapsed >= f.dur) { f.ativo = false; continue; }

    const p = Math.max(0, elapsed / f.dur);
    const sx = f.x - cLeft;
    const sy = f.y - cTop - p * 30;
    if (sx < -FL_W * 0.5 || sx > cWidth + FL_W * 0.5 || sy < -FL_H || sy > cHeight + FL_H) continue;

    ctx.globalAlpha = a0 * (p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35);
    ctx.drawImage(f.cv, f.x0 * FL_ESC, 0, f.sw * FL_ESC, FL_H * FL_ESC,
      sx - FL_W * 0.5 + f.x0, sy - FL_H * 0.5, f.sw, FL_H);
  }
  ctx.globalAlpha = a0;
}

export function desenharIndicadorDanoDirecional(now, cLeft, cTop) {
  if (!state.isGameStarted || player.dead) return;
  if (!state._hitDirUntil || now >= state._hitDirUntil || state._hitDirAngle === undefined) return;
  const frac = Math.max(0, Math.min(1, (state._hitDirUntil - now) / 650));
  const px = player.x - cLeft;
  const py = player.y - cTop;
  const ang = state._hitDirAngle;
  const r = 54;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.globalAlpha = frac * 0.85;
  ctx.strokeStyle = "#ff3b30";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, r, -0.45, 0.45);
  ctx.stroke();

  ctx.fillStyle = "#ff5252";
  ctx.beginPath();
  ctx.moveTo(r + 12, 0);
  ctx.lineTo(r + 1, -7);
  ctx.lineTo(r + 3, 0);
  ctx.lineTo(r + 1, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
let _fireBossRef = null, _fireBossScanAt = -1e9;
const BM_CW = 360, BM_CH = 32, BM_ESC = 2;
const _bm = { cv: criarCanvas(BM_CW * BM_ESC, BM_CH * BM_ESC), txt: null, w: 0 };
{ _bm.g = _bm.cv.getContext('2d'); _bm.g.scale(BM_ESC, BM_ESC); }

function pintarGotaSangue(g, x, y, s) {
  const r = s * 0.62, cy = y + s * 0.3;
  g.beginPath();
  g.moveTo(x, y - s);
  g.bezierCurveTo(x + r * 0.25, y - s * 0.35, x + r, cy - r * 0.7, x + r, cy);
  g.arc(x, cy, r, 0, Math.PI, false);
  g.bezierCurveTo(x - r, cy - r * 0.7, x - r * 0.25, y - s * 0.35, x, y - s);
  g.closePath();
  g.fillStyle = "#d62222";
  g.fill();
  g.strokeStyle = "#5c0a0a";
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = "rgba(255,255,255,0.45)";
  g.beginPath(); g.ellipse(x - r * 0.35, cy - r * 0.2, r * 0.18, r * 0.36, 0.4, 0, Math.PI * 2); g.fill();
}

function prepararSeloLuaSangue(txt) {
  if (_bm.txt === txt) return;
  _bm.txt = txt;
  const g = _bm.g;
  g.clearRect(0, 0, BM_CW, BM_CH);
  g.font = "bold 16px 'Segoe UI', Arial";
  const tw = g.measureText(txt).width;
  const w = Math.min(BM_CW - 2, tw + 26 + 22);
  _bm.w = w;
  g.fillStyle = "rgba(30, 0, 0, 0.72)";
  g.beginPath(); g.roundRect(1, 1, w, 28, 14); g.fill();
  g.strokeStyle = "rgba(255, 50, 50, 0.65)"; g.lineWidth = 1.5; g.stroke();
  const ini = 1 + (w - (14 + 8 + tw)) * 0.5;
  pintarGotaSangue(g, ini + 6, 15, 8.5);
  g.fillStyle = "#ff4d4d";
  g.textAlign = "left"; g.textBaseline = "middle";
  g.fillText(txt, ini + 22, 15.5);
}
export function desenharAvisosTopo(cWidth) {
  if (!state.isGameStarted || player.dead) return;
  if (state.craftingOpen || state.inventoryOpen) return;
  const luaSangueVisivel = state.isBloodMoon && !state.isDay;
  const missaoVisivelMob = isMobile && !state.starterMissionDone;

  // 🔥 Barra de vida laranja do Zumbi de Fogo (Boss) no topo da tela
  let fireBoss = _fireBossRef;
  if (fireBoss && (!fireBoss.active || fireBoss.type !== "fire_boss")) fireBoss = _fireBossRef = null;
  if (!fireBoss) {
    const agora = performance.now();
    if (agora - _fireBossScanAt > 200) {
      _fireBossScanAt = agora;
      for (let i = 0; i < state.zombies.length; i++) {
        const z = state.zombies[i];
        if (z.active && z.type === "fire_boss") { fireBoss = _fireBossRef = z; break; }
      }
    }
  }
  if (fireBoss) {
    const bw = Math.min(isMobile ? 340 : 420, cWidth - 60), bh = 18;
    const bx = (cWidth - bw) / 2;
    const temLuaNoTopo = !state.isDay && (luaSangueVisivel || state.currentMoon);
    const by = isMobile
      ? ((missaoVisivelMob ? 210 : 128) + (temLuaNoTopo ? 36 : 0))
      : (luaSangueVisivel ? 114 : (state.currentMoon && !state.isDay ? 72 : 46));
    const maxHp = fireBoss.maxHp || 3500;
    const hpCeil = Math.ceil(fireBoss.hp);
    const frac = Math.max(0, Math.min(1, fireBoss.hp / maxHp));

    ctx.save();
    ctx.fillStyle = "rgba(15, 10, 8, 0.82)";
    ctx.strokeStyle = "#ff6d00";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx - 8, by - 22, bw + 16, bh + 30, 10); ctx.fill(); ctx.stroke();

    const nomeBoss = t("ui.boss.fireZombie") || "ZUMBI DE FOGO";
    if (desenharAvisosTopo._bossHp !== hpCeil || desenharAvisosTopo._bossMax !== maxHp || desenharAvisosTopo._bossName !== nomeBoss) {
      desenharAvisosTopo._bossHp = hpCeil;
      desenharAvisosTopo._bossMax = maxHp;
      desenharAvisosTopo._bossName = nomeBoss;
      desenharAvisosTopo._bossTxt = `${nomeBoss} · ${hpCeil} / ${maxHp}`;
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffb74d"; ctx.font = "bold 12px 'Segoe UI', Arial";
    ctx.fillText(desenharAvisosTopo._bossTxt, cWidth / 2, by - 10);

    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
    if (frac > 0) {
      if (!desenharAvisosTopo._gf || desenharAvisosTopo._gfX !== bx || desenharAvisosTopo._gfW !== bw) {
        const gf = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gf.addColorStop(0, "#e65100"); gf.addColorStop(0.5, "#ff6d00"); gf.addColorStop(1, "#ffab00");
        desenharAvisosTopo._gf = gf;
        desenharAvisosTopo._gfX = bx;
        desenharAvisosTopo._gfW = bw;
      }
      ctx.fillStyle = desenharAvisosTopo._gf;
      ctx.beginPath(); ctx.roundRect(bx, by, Math.max(12, bw * frac), bh, 8); ctx.fill();
    }
    ctx.restore();
  }

  if (luaSangueVisivel) {
    prepararSeloLuaSangue(t("ui.moon.bloodMoon"));
    const w = _bm.w;
    const bmY = isMobile ? (missaoVisivelMob ? 172 : 102) : 9;
    ctx.drawImage(_bm.cv, 0, 0, (w + 2) * BM_ESC, BM_CH * BM_ESC,
      cWidth / 2 - w / 2 - 1, bmY, w + 2, BM_CH);
  }
}

// 🧭 Setas na borda da tela apontando para os Localizadores de Base (seus e do clã) fora da câmera
export function desenharSetasMarcadoresBase(cLeft, cTop, cWidth, cHeight) {
  if (!state.isGameStarted || player.dead || !marcadoresBase.length) return;
  const cx = cWidth * 0.5, cy = cHeight * 0.5;
  const padX = isMobile ? 46 : 36;
  const padTop = isMobile ? 96 : 56;
  const padBot = 112;
  const halfW = Math.max(40, cx - padX);
  const halfHTop = Math.max(40, cy - padTop);
  const halfHBot = Math.max(40, (cHeight - padBot) - cy);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 11px 'Segoe UI', Arial";

  const zoom = getWorldZoom(canvas.width, canvas.height);
  for (let i = 0; i < marcadoresBase.length; i++) {
    const m = marcadoresBase[i];
    if (!m || !m.alive || !m.color || !ehMeuOuDoCla(m)) continue;

    const sx = (m.x - cLeft) * zoom;
    const sy = (m.y - cTop) * zoom;
    if (sx >= 24 && sx <= cWidth - 24 && sy >= 24 && sy <= cHeight - 24) continue;

    const dx = sx - cx, dy = sy - cy;
    const tx = dx !== 0 ? (dx > 0 ? halfW / dx : -halfW / dx) : Infinity;
    const ty = dy !== 0 ? (dy > 0 ? halfHBot / dy : -halfHTop / dy) : Infinity;
    const sc = Math.min(tx, ty);
    const ax = cx + dx * sc;
    const ay = cy + dy * sc;
    const ang = Math.atan2(dy, dx);

    const ddx = m.x - player.x, ddy = m.y - player.y;
    const distPx = Math.sqrt(ddx * ddx + ddy * ddy);
    const distM = Math.max(1, Math.round(distPx / 32));
    if (m._distM !== distM) {
      m._distM = distM;
      m._distTxt = `${distM}m`;
    }

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = m.color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const lx = ax - Math.cos(ang) * 20;
    const ly = ay - Math.sin(ang) * 20;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.strokeText(m._distTxt, lx, ly);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(m._distTxt, lx, ly);
  }
  ctx.restore();
}
