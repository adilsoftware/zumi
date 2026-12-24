// 🎨 HUD de recursos, barras de vida/energia/fome e chip do dia
import { DAY_DURATION, NIGHT_DURATION } from '../constants.js';
import { ajustarCor, clamp01, criarCanvas } from './utils.js';
import { ctx, state } from '../state.js';
import { player } from '../../entities/player.js';
import { t, getLanguage } from '../../lang/i18n.js';

// --- HUD PROFISSIONAL (cards, ícones e barras cacheados) ---
function criarIcone(tam, fn) {
  const cv = criarCanvas(tam * 2, tam * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);
  fn(g, tam);
  return cv;
}

const ICONES_RECURSO = {
  MADEIRA: criarIcone(24, (g) => {
    const tora = (x, y) => {
      g.fillStyle = "#7a4a22";
      g.beginPath(); g.roundRect(x, y, 15, 7, 3.5); g.fill();
      g.fillStyle = "#9a6330";
      g.beginPath(); g.roundRect(x, y, 15, 3.5, 3.5); g.fill();
      g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x + 5, y + 1); g.lineTo(x + 5, y + 6); g.moveTo(x + 9, y + 1); g.lineTo(x + 9, y + 6); g.stroke();
      g.fillStyle = "#e0b987";
      g.beginPath(); g.ellipse(x + 12.2, y + 3.5, 2.8, 3.5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#a9743a"; g.lineWidth = 0.8;
      g.beginPath(); g.ellipse(x + 12.2, y + 3.5, 1.5, 2, 0, 0, Math.PI * 2); g.stroke();
    };
    tora(3, 13);
    tora(6, 6);
  }),
  GRAVETO: criarIcone(24, (g) => {
    g.lineCap = "round";
    g.strokeStyle = "#7a5424"; g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(5, 19); g.lineTo(19, 5); g.stroke();
    g.strokeStyle = "#b98a4b"; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(5.8, 18); g.lineTo(18, 5.8); g.stroke();
    g.strokeStyle = "#7a5424"; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(12, 12); g.lineTo(17.5, 15.5); g.stroke();
    g.beginPath(); g.moveTo(9, 15); g.lineTo(7, 10); g.stroke();
  }),
  PEDRA: criarIcone(24, (g) => {
    const grad = g.createLinearGradient(4, 5, 20, 19);
    grad.addColorStop(0, "#c3cdd0"); grad.addColorStop(1, "#6b7779");
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(3.5, 16); g.lineTo(6.5, 8); g.lineTo(13, 4.5); g.lineTo(19.5, 8.5); g.lineTo(20.5, 16); g.lineTo(12, 19.5); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,0.28)";
    g.beginPath(); g.moveTo(6.5, 8); g.lineTo(13, 4.5); g.lineTo(13, 11); g.closePath(); g.fill();
    g.fillStyle = "rgba(0,0,0,0.2)";
    g.beginPath(); g.moveTo(13, 11); g.lineTo(20.5, 16); g.lineTo(12, 19.5); g.closePath(); g.fill();
    g.strokeStyle = "#47525a"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(3.5, 16); g.lineTo(6.5, 8); g.lineTo(13, 4.5); g.lineTo(19.5, 8.5); g.lineTo(20.5, 16); g.lineTo(12, 19.5); g.closePath(); g.stroke();
  }),
  FERRO: criarIcone(24, (g) => {
    g.fillStyle = "#e3eaee";
    g.beginPath(); g.moveTo(7, 8); g.lineTo(21, 8); g.lineTo(17, 12); g.lineTo(4, 12); g.closePath(); g.fill();
    const grad = g.createLinearGradient(0, 12, 0, 19);
    grad.addColorStop(0, "#9fb0b9"); grad.addColorStop(1, "#5e7380");
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(4, 12); g.lineTo(17, 12); g.lineTo(18.5, 18); g.lineTo(2.5, 18); g.closePath(); g.fill();
    g.fillStyle = "#6f8591";
    g.beginPath(); g.moveTo(17, 12); g.lineTo(21, 8); g.lineTo(22.5, 14); g.lineTo(18.5, 18); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(5.5, 14); g.lineTo(11, 14); g.stroke();
    g.strokeStyle = "#3f4f58"; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(4, 12); g.lineTo(17, 12); g.lineTo(18.5, 18); g.lineTo(2.5, 18); g.closePath(); g.stroke();
  }),
  OURO: criarIcone(24, (g) => {
    g.fillStyle = "#fff1a8";
    g.beginPath(); g.moveTo(7, 8); g.lineTo(21, 8); g.lineTo(17, 12); g.lineTo(4, 12); g.closePath(); g.fill();
    const grad = g.createLinearGradient(0, 12, 0, 19);
    grad.addColorStop(0, "#ffd54a"); grad.addColorStop(1, "#d9a300");
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(4, 12); g.lineTo(17, 12); g.lineTo(18.5, 18); g.lineTo(2.5, 18); g.closePath(); g.fill();
    g.fillStyle = "#c28f00";
    g.beginPath(); g.moveTo(17, 12); g.lineTo(21, 8); g.lineTo(22.5, 14); g.lineTo(18.5, 18); g.closePath(); g.fill();
    g.strokeStyle = "#8a6400"; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(4, 12); g.lineTo(17, 12); g.lineTo(18.5, 18); g.lineTo(2.5, 18); g.closePath(); g.stroke();
    g.fillStyle = "#fffbe0";
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (Math.PI / 2) * k;
      g.lineTo(19 + Math.cos(a) * 3, 5 + Math.sin(a) * 3);
      g.lineTo(19 + Math.cos(a + Math.PI / 4) * 0.9, 5 + Math.sin(a + Math.PI / 4) * 0.9);
    }
    g.closePath(); g.fill();
  }),
  CARVAO: criarIcone(24, (g) => {
    const grad = g.createLinearGradient(4, 5, 20, 19);
    grad.addColorStop(0, "#4c535c"); grad.addColorStop(1, "#16191d");
    g.fillStyle = grad; g.strokeStyle = "#090b0d"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(4, 15); g.lineTo(7, 7); g.lineTo(14, 5); g.lineTo(20, 9); g.lineTo(19, 17); g.lineTo(10, 19); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.18)";
    g.beginPath(); g.moveTo(7, 7); g.lineTo(14, 5); g.lineTo(13, 11); g.closePath(); g.fill();
  }),
  DIAMANTE: criarIcone(24, (g) => {
    const grad = g.createLinearGradient(4, 5, 20, 20);
    grad.addColorStop(0, "#d4fcff"); grad.addColorStop(0.5, "#00e5ff"); grad.addColorStop(1, "#0083a8");
    g.fillStyle = grad; g.strokeStyle = "#00465e"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(7, 6); g.lineTo(17, 6); g.lineTo(21, 11); g.lineTo(12, 20); g.lineTo(3, 11); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.65)"; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(3, 11); g.lineTo(21, 11); g.moveTo(7, 6); g.lineTo(9, 11); g.lineTo(12, 20); g.moveTo(17, 6); g.lineTo(15, 11); g.lineTo(12, 20); g.stroke();
  })
};

export const ICONES_BARRA = {
  VIDA: criarIcone(16, (g) => {
    g.fillStyle = "#ff4d5a";
    g.beginPath();
    g.moveTo(8, 14);
    g.bezierCurveTo(-3, 6, 2, -1, 8, 4);
    g.bezierCurveTo(14, -1, 19, 6, 8, 14);
    g.fill();
    g.strokeStyle = "#8e1b26"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.beginPath(); g.ellipse(4.6, 5, 1.8, 1.1, -0.6, 0, Math.PI * 2); g.fill();
  }),
  ENERGIA: criarIcone(16, (g) => {
    g.fillStyle = "#ffd60a";
    g.beginPath(); g.moveTo(9.5, 1); g.lineTo(3.5, 9); g.lineTo(7.5, 9); g.lineTo(6.5, 15); g.lineTo(12.5, 6.5); g.lineTo(8.5, 6.5); g.closePath(); g.fill();
    g.strokeStyle = "#8a6a00"; g.lineWidth = 1; g.lineJoin = "round"; g.stroke();
  }),
  FOME: criarIcone(16, (g) => {
    g.fillStyle = "#e8e0d0";
    g.beginPath(); g.arc(13, 3, 1.6, 0, Math.PI * 2); g.arc(14, 5.5, 1.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#e8e0d0"; g.lineWidth = 2; g.lineCap = "round";
    g.beginPath(); g.moveTo(10, 7); g.lineTo(13.4, 4); g.stroke();
    const grad = g.createRadialGradient(5, 8, 1, 6, 9, 6);
    grad.addColorStop(0, "#e08a3c"); grad.addColorStop(1, "#8f4a14");
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(6, 9, 5.5, 4.6, -0.7, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#5e300c"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.beginPath(); g.ellipse(4.5, 7.5, 1.8, 1, -0.7, 0, Math.PI * 2); g.fill();
  })
};

function criarCartaoHUD(w, h, acento) {
  const cv = criarCanvas(w * 2, h * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(44,50,60,0.86)");
  grad.addColorStop(1, "rgba(16,18,24,0.88)");
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, 7); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.14)"; g.lineWidth = 1; g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.08)";
  g.beginPath(); g.moveTo(8, 1.5); g.lineTo(w - 8, 1.5); g.stroke();
  if (acento) {
    g.fillStyle = acento;
    g.beginPath(); g.roundRect(2.5, 4, 3, h - 8, 1.5); g.fill();
  }
  return cv;
}

const CARTAO_RECURSO = {
  MADEIRA: criarCartaoHUD(160, 22, "#c68642"),
  GRAVETO: criarCartaoHUD(160, 22, "#d2b48c"),
  PEDRA: criarCartaoHUD(160, 22, "#9aa7ab"),
  CARVAO: criarCartaoHUD(160, 22, "#495057"),
  FERRO: criarCartaoHUD(160, 22, "#90a4ae"),
  OURO: criarCartaoHUD(160, 22, "#ffd54a"),
  DIAMANTE: criarCartaoHUD(160, 22, "#00e5ff")
};

const BARRA_W = 200, BARRA_H = 13;
const barraTrilhoCanvas = criarCanvas(BARRA_W * 2, BARRA_H * 2);
{
  const g = barraTrilhoCanvas.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = "rgba(8,10,14,0.66)";
  g.beginPath(); g.roundRect(0, 0, BARRA_W, BARRA_H, BARRA_H / 2); g.fill();
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.save(); g.beginPath(); g.roundRect(0, 0, BARRA_W, BARRA_H, BARRA_H / 2); g.clip();
  g.fillRect(0, 0, BARRA_W, 3);
  g.restore();
}
const barraMolduraCanvas = criarCanvas(BARRA_W * 2, BARRA_H * 2);
{
  const g = barraMolduraCanvas.getContext('2d');
  g.scale(2, 2);
  g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 1;
  [0.25, 0.5, 0.75].forEach(f => {
    g.beginPath(); g.moveTo(Math.round(BARRA_W * f) + 0.5, 3); g.lineTo(Math.round(BARRA_W * f) + 0.5, BARRA_H - 3); g.stroke();
  });
  g.strokeStyle = "rgba(255,255,255,0.28)"; g.lineWidth = 1;
  g.beginPath(); g.roundRect(0.5, 0.5, BARRA_W - 1, BARRA_H - 1, BARRA_H / 2); g.stroke();
}
const barraPreenchimentoCache = new Map();
function obterPreenchimentoBarra(cor) {
  let c = barraPreenchimentoCache.get(cor);
  if (c) return c;
  c = criarCanvas(BARRA_W * 2, BARRA_H * 2);
  const g = c.getContext('2d');
  g.scale(2, 2);
  const grad = g.createLinearGradient(0, 0, 0, BARRA_H);
  grad.addColorStop(0, ajustarCor(cor, 0.4));
  grad.addColorStop(0.45, cor);
  grad.addColorStop(1, ajustarCor(cor, -0.3));
  g.fillStyle = grad;
  g.fillRect(0, 0, BARRA_W, BARRA_H);
  g.fillStyle = "rgba(255,255,255,0.07)";
  for (let x = -BARRA_H; x < BARRA_W; x += 10) {
    g.beginPath(); g.moveTo(x, BARRA_H); g.lineTo(x + 4, BARRA_H); g.lineTo(x + 4 + BARRA_H, 0); g.lineTo(x + BARRA_H, 0); g.closePath(); g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.22)";
  g.fillRect(0, 1, BARRA_W, 4);
  barraPreenchimentoCache.set(cor, c);
  return c;
}

const hudRecursoAnim = {};
const hudBarraGhost = { VIDA: -1, ENERGIA: -1, FOME: -1 };
const SOL_RAIO_COS = Array.from({ length: 8 }, (_, k) => Math.cos(k * Math.PI / 4));
const SOL_RAIO_SIN = Array.from({ length: 8 }, (_, k) => Math.sin(k * Math.PI / 4));
const LISTA_RECURSOS_HUD = [
  { label: "MADEIRA", prop: "wood", cor: "#c68642" },
  { label: "GRAVETO", prop: "sticks", cor: "#d2b48c" },
  { label: "PEDRA", prop: "stone", cor: "#9aa7ab" },
  { label: "CARVAO", nome: "CARVÃO", prop: "coal", cor: "#6c757d" },
  { label: "FERRO", prop: "iron", cor: "#90a4ae" },
  { label: "OURO", prop: "gold", cor: "#ffd54a" },
  { label: "DIAMANTE", prop: "diamond", cor: "#00e5ff" }
];
for (let i = 0; i < LISTA_RECURSOS_HUD.length; i++) {
  LISTA_RECURSOS_HUD[i].key = "items." + LISTA_RECURSOS_HUD[i].prop;
}

// Linha estática (cartão + ícone + nome) cacheada por idioma
const LINHA_W = 160, LINHA_H = 22;
const _linhaCache = {};
let _linhaLang = null;

function montarLinhaRecurso(it) {
  const cv = criarCanvas(LINHA_W * 2, LINHA_H * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.drawImage(CARTAO_RECURSO[it.label], 0, 0, LINHA_W, LINHA_H);
  g.drawImage(ICONES_RECURSO[it.label], 8, 0, 22, 22);
  const trad = t(it.key);
  g.textAlign = "left"; g.textBaseline = "middle";
  g.font = "bold 10px Arial";
  g.fillStyle = "#aeb7c2";
  g.fillText(trad !== it.key ? trad.toUpperCase() : (it.nome || it.label), 35, 11.5);
  return cv;
}

function obterLinhasRecurso() {
  const lang = getLanguage();
  if (_linhaLang === lang) return;
  _linhaLang = lang;
  for (let i = 0; i < LISTA_RECURSOS_HUD.length; i++) {
    const it = LISTA_RECURSOS_HUD[i];
    _linhaCache[it.label] = montarLinhaRecurso(it);
  }
}

export function desenharHUDRecursos(now, startX = 20, startY = 72, cols = 1) {
  obterLinhasRecurso();
  const base = ctx.globalAlpha;
  const colW = cols > 1 ? 132 : LINHA_W;
  const rowH = cols > 1 ? 20 : LINHA_H;
  const stepY = cols > 1 ? 22 : 24;
  const gapX = 6;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.font = cols > 1 ? "bold 12px Arial" : "bold 14px Arial";
  for (let i = 0; i < LISTA_RECURSOS_HUD.length; i++) {
    const it = LISTA_RECURSOS_HUD[i];
    const col = cols > 1 ? (i % cols) : 0;
    const row = cols > 1 ? Math.floor(i / cols) : i;
    const x = startX + col * (colW + gapX);
    const y = startY + row * stepY;
    const v = player[it.prop] || 0;
    let an = hudRecursoAnim[it.label];
    if (!an) an = hudRecursoAnim[it.label] = { ult: v, txt: String(v), t: -9999, perda: -9999 };
    if (v !== an.ult) {
      if (v > an.ult) an.t = now;
      else an.perda = now;
      an.ult = v;
      an.txt = String(v);
    }
    const flash = now - an.t < 500 ? 1 - (now - an.t) / 500 : 0;
    const perda = now - an.perda < 400 ? 1 - (now - an.perda) / 400 : 0;

    ctx.drawImage(_linhaCache[it.label], x, y, colW, rowH);
    if (flash > 0 || perda > 0) {
      ctx.globalAlpha = base * (flash > 0 ? flash : perda) * 0.85;
      ctx.strokeStyle = flash > 0 ? it.cor : "#ff5252";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x + 1, y + 1, colW - 2, rowH - 2, 7); ctx.stroke();
      ctx.globalAlpha = base;
    }

    const tx = x + colW - 7, ty = y + rowH * 0.5 + 0.5;
    if (flash > 0) {
      ctx.save();
      ctx.translate(tx, ty);
      const esc = 1 + flash * 0.28;
      ctx.scale(esc, esc);
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillText(an.txt, 1, 1.5);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(an.txt, 0, 0);
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillText(an.txt, tx + 1, ty + 1.5);
      ctx.fillStyle = "#f4f6f8";
      ctx.fillText(an.txt, tx, ty);
    }
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

const _mobPillBg = {};
function obterPillRecursoMobile(label, cor) {
  if (_mobPillBg[label]) return _mobPillBg[label];
  const pw = 48, ph = 28;
  const cv = criarCanvas(pw * 2, ph * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);
  const grad = g.createLinearGradient(0, 0, 0, ph);
  grad.addColorStop(0, "rgba(38,45,58,0.88)");
  grad.addColorStop(1, "rgba(14,17,24,0.90)");
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(0.5, 0.5, pw - 1, ph - 1, 8); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 1; g.stroke();
  g.fillStyle = cor;
  g.beginPath(); g.roundRect(0.5, 5, 2.5, ph - 10, 1.5); g.fill();
  g.drawImage(ICONES_RECURSO[label], 5, 4, 20, 20);
  _mobPillBg[label] = cv;
  return cv;
}

export function desenharHUDRecursosMobile(now, startX = 12, startY = 264) {
  const base = ctx.globalAlpha;
  const pw = 48, ph = 28, gap = 4;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.font = "bold 13px Arial";

  for (let i = 0; i < LISTA_RECURSOS_HUD.length; i++) {
    const it = LISTA_RECURSOS_HUD[i];
    const x = startX + i * (pw + gap);
    const y = startY;
    const v = player[it.prop] || 0;
    let an = hudRecursoAnim[it.label];
    if (!an) an = hudRecursoAnim[it.label] = { ult: v, txt: String(v), t: -9999, perda: -9999 };
    if (v !== an.ult) {
      if (v > an.ult) an.t = now;
      else an.perda = now;
      an.ult = v;
      an.txt = String(v);
    }
    const flash = now - an.t < 500 ? 1 - (now - an.t) / 500 : 0;
    const perda = now - an.perda < 400 ? 1 - (now - an.perda) / 400 : 0;

    ctx.drawImage(obterPillRecursoMobile(it.label, it.cor), x, y, pw, ph);
    if (flash > 0 || perda > 0) {
      ctx.globalAlpha = base * (flash > 0 ? flash : perda) * 0.85;
      ctx.strokeStyle = flash > 0 ? it.cor : "#ff5252";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x + 1, y + 1, pw - 2, ph - 2, 8); ctx.stroke();
      ctx.globalAlpha = base;
    }

    const tx = x + pw - 5, ty = y + ph * 0.5 + 0.5;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillText(an.txt, tx + 1, ty + 1);
    ctx.fillStyle = flash > 0 ? "#ffffff" : (v > 0 ? "#f4f6f8" : "#8f9aa6");
    ctx.fillText(an.txt, tx, ty);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

function pintarBarraBase(g, x, y, w, h, frac, ghost, cor, extraFrac) {
  const base = g.globalAlpha;
  const r = h / 2;
  g.drawImage(barraTrilhoCanvas, x, y, w, h);
  g.save();
  g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  if (ghost > frac) {
    g.globalAlpha = base * 0.55;
    g.fillStyle = "#ffffff";
    g.fillRect(x, y, w * ghost, h);
    g.globalAlpha = base;
  }
  if (frac > 0) {
    const fill = obterPreenchimentoBarra(cor);
    const fw = w * frac;
    g.drawImage(fill, 0, 0, Math.max(1, fill.width * frac), fill.height, x, y, fw, h);
    g.fillStyle = "rgba(255,255,255,0.4)";
    g.fillRect(x + fw - 2, y, 2, h);
  }
  if (extraFrac > 0) {
    const ew = Math.max(4, (w - 8) * Math.min(1, extraFrac));
    const eh = Math.max(4, h - 6);
    g.fillStyle = "#ffe066";
    g.beginPath(); g.roundRect(x + 4, y + 3, ew, eh, eh / 2); g.fill();
    g.strokeStyle = "rgba(120,70,0,0.65)"; g.lineWidth = 1; g.stroke();
  }
  g.restore();
  g.drawImage(barraMolduraCanvas, x, y, w, h);
}

function pintarPulsoBarra(x, y, w, h, pulso) {
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * pulso;
  ctx.strokeStyle = "#ff3b30";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - 1, y - 1, w + 2, h + 2, h / 2 + 1); ctx.stroke();
  ctx.globalAlpha = base;
}

// API pública mantida (usada por outros HUDs)
export function desenharBarraHUDCustom(x, y, w, h, frac, ghost, cor, pulso, extraFrac = 0) {
  pintarBarraBase(ctx, x, y, w, h, frac, ghost, cor, extraFrac);
  if (pulso > 0) pintarPulsoBarra(x, y, w, h, pulso);
}

// Barras de status: canvas cacheado, só repinta quando algo visível muda
const _barraCache = {};
function desenharBarraHUD(nome, x, y, frac, ghost, cor, pulso, extraFrac) {
  let b = _barraCache[nome];
  if (!b) {
    const cv = criarCanvas(BARRA_W * 2, BARRA_H * 2);
    const g = cv.getContext('2d');
    g.scale(2, 2);
    b = _barraCache[nome] = { cv, g, kf: -1, kg: -1, ke: -1, cor: "" };
  }
  const kf = Math.round(frac * BARRA_W * 2);
  const kg = ghost > frac ? Math.round(ghost * BARRA_W * 2) : 0;
  const ke = Math.round(extraFrac * BARRA_W);
  if (b.kf !== kf || b.kg !== kg || b.ke !== ke || b.cor !== cor) {
    b.kf = kf; b.kg = kg; b.ke = ke; b.cor = cor;
    b.g.clearRect(0, 0, BARRA_W, BARRA_H);
    pintarBarraBase(b.g, 0, 0, BARRA_W, BARRA_H, frac, ghost, cor, extraFrac);
  }
  ctx.drawImage(b.cv, x, y, BARRA_W, BARRA_H);
  if (pulso > 0) pintarPulsoBarra(x, y, BARRA_W, BARRA_H, pulso);
}

// Linha de cima da barra (ícone + rótulo + valor), repintada só quando muda
const _rotuloCache = {};
function desenharRotuloBarra(nome, by, rotulo, vCeil, mRound, extra) {
  let c = _rotuloCache[nome];
  if (!c) {
    const cv = criarCanvas(204 * 2, 16 * 2);
    const g = cv.getContext('2d');
    g.scale(2, 2);
    c = _rotuloCache[nome] = { cv, g, rot: null, v: -1, m: -1, ex: false };
  }
  const ex = extra > 0;
  if (c.rot !== rotulo || c.v !== vCeil || c.m !== mRound || c.ex !== ex) {
    c.rot = rotulo; c.v = vCeil; c.m = mRound; c.ex = ex;
    const g = c.g;
    g.clearRect(0, 0, 204, 16);
    g.drawImage(ICONES_BARRA[nome], 0, 0, 16, 16);
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.font = "bold 11px Arial";
    g.fillStyle = "rgba(0,0,0,0.55)";
    g.fillText(rotulo, 21, 9.5);
    g.fillStyle = "#f2f4f7";
    g.fillText(rotulo, 20, 8.5);
    g.textAlign = "right";
    g.font = "bold 10px Arial";
    g.fillStyle = ex ? "#ffe066" : "#c8cfd8";
    g.fillText(`${vCeil}/${mRound}`, 200, 8.5);
  }
  ctx.drawImage(c.cv, 20, by - 1, 204, 16);
}

function desenharUmaBarraStatus(nome, cor, v, m, baixo, by, now, dtSafe, rotuloExibido) {
  const maxV = m || 1;
  const frac = clamp01((v || 0) / maxV);
  let gh = hudBarraGhost[nome];
  if (gh === undefined || gh < frac) gh = frac;
  else gh = Math.max(frac, gh - 0.004 * dtSafe);
  hudBarraGhost[nome] = gh;

  let pulso = 0;
  if (baixo && frac < baixo) pulso = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(now * 0.012));
  else if (nome === "ENERGIA" && player.exhausted) pulso = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(now * 0.006));

  const extraFrac = (nome === "FOME" && (v || 0) > maxV)
    ? clamp01(((v || 0) - maxV) / 50)
    : 0;

  desenharRotuloBarra(nome, by, rotuloExibido || nome, Math.ceil(v || 0), Math.round(maxV), extraFrac);
  desenharBarraHUD(nome, 20, by + 14, frac, gh, cor, pulso, extraFrac);
}

export function desenharHUDBarras(now) {
  const dtSafe = Math.min(Math.max(state.dt || 1, 0), 4);
  ctx.textBaseline = "middle";
  desenharUmaBarraStatus("VIDA", "#e74c3c", player.hp, player.maxHp, 0.25, 248, now, dtSafe, t("ui.hud.health"));
  desenharUmaBarraStatus("ENERGIA", player.exhausted ? "#95a5a6" : "#f1c40f", player.stamina, player.maxStamina, 0, 279, now, dtSafe, t("ui.hud.stamina"));
  desenharUmaBarraStatus("FOME", "#ff9800", player.food, player.maxFood, 0.2, 310, now, dtSafe, t("ui.hud.hunger"));
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

// Chip "DIA N" com sol/lua e progresso do ciclo, ao lado do minimapa
export function desenharChipDia(x, y, w, h) {
  ctx.save();
  const sangue = state.isBloodMoon;
  const dia = state.isDay;
  const total = dia ? DAY_DURATION : NIGHT_DURATION;
  const frac = clamp01((state.worldTime || 0) / (total || 1));

  ctx.fillStyle = "rgba(14,16,22,0.78)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = sangue ? "rgba(255,60,60,0.7)" : dia ? "rgba(255,206,84,0.55)" : "rgba(140,170,255,0.5)";
  ctx.lineWidth = 1.5; ctx.stroke();

  // ícone
  const ix = x + 15, iy = y + h / 2 - 1;
  if (dia) {
    ctx.fillStyle = "#ffd54a";
    ctx.beginPath(); ctx.arc(ix, iy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffd54a"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      ctx.moveTo(ix + SOL_RAIO_COS[k] * 7, iy + SOL_RAIO_SIN[k] * 7);
      ctx.lineTo(ix + SOL_RAIO_COS[k] * 9.5, iy + SOL_RAIO_SIN[k] * 9.5);
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = sangue ? "#ff3b3b" : "#dfe8ff";
    ctx.beginPath(); ctx.arc(ix, iy, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#11151d";
    ctx.beginPath(); ctx.arc(ix + 3.8, iy - 2.5, 5.5, 0, Math.PI * 2); ctx.fill();
  }

  const diaNum = state.dayCount || 1;
  const langDia = getLanguage();
  if (desenharChipDia._diaNum !== diaNum || desenharChipDia._lang !== langDia) {
    desenharChipDia._diaNum = diaNum;
    desenharChipDia._lang = langDia;
    desenharChipDia._diaTxt = `${t("ui.hud.day").toUpperCase()} ${diaNum}`;
  }
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = "bold 12px Arial";
  ctx.fillStyle = "#f2f4f7";
  ctx.fillText(desenharChipDia._diaTxt, x + 30, y + h / 2 - 2);
  ctx.textBaseline = "top";

  // progresso
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x + 30, y + h - 8, w - 40, 3, 1.5); ctx.fill();
  ctx.fillStyle = sangue ? "#ff3b3b" : dia ? "#ffd54a" : "#8fb0ff";
  ctx.beginPath(); ctx.roundRect(x + 30, y + h - 8, (w - 40) * frac, 3, 1.5); ctx.fill();
  ctx.restore();
}
