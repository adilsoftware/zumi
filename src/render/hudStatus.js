// 🎨 HUD de recursos, barras de vida/energia/fome e chip do dia
import { DAY_DURATION, NIGHT_DURATION } from '../constants.js';
import { ajustarCor, clamp01, criarCanvas } from './utils.js';
import { ctx, state } from '../state.js';
import { player } from '../../entities/player.js';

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

const ICONES_BARRA = {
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
const hudBarraGhost = { VIDA: 1, ENERGIA: 1, FOME: 1 };

export function desenharHUDRecursos(now) {
  const base = ctx.globalAlpha;
  const lista = [
    { label: "MADEIRA", v: player.wood, cor: "#c68642" },
    { label: "GRAVETO", v: player.sticks, cor: "#d2b48c" },
    { label: "PEDRA", v: player.stone, cor: "#9aa7ab" },
    { label: "CARVAO", nome: "CARVÃO", v: player.coal, cor: "#6c757d" },
    { label: "FERRO", v: player.iron, cor: "#90a4ae" },
    { label: "OURO", v: player.gold, cor: "#ffd54a" },
    { label: "DIAMANTE", v: player.diamond, cor: "#00e5ff" }
  ];
  ctx.textBaseline = "middle";
  for (let i = 0; i < lista.length; i++) {
    const it = lista[i];
    const x = 20, y = 72 + i * 24;
    const v = it.v || 0;
    let an = hudRecursoAnim[it.label];
    if (!an) an = hudRecursoAnim[it.label] = { ult: v, t: -9999, perda: -9999 };
    if (v > an.ult) an.t = now;
    else if (v < an.ult) an.perda = now;
    an.ult = v;
    const flash = now - an.t < 500 ? 1 - (now - an.t) / 500 : 0;
    const perda = now - an.perda < 400 ? 1 - (now - an.perda) / 400 : 0;

    ctx.drawImage(CARTAO_RECURSO[it.label], x, y, 160, 22);
    if (flash > 0 || perda > 0) {
      ctx.globalAlpha = base * (flash > 0 ? flash : perda) * 0.85;
      ctx.strokeStyle = flash > 0 ? it.cor : "#ff5252";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x + 1, y + 1, 158, 20, 7); ctx.stroke();
      ctx.globalAlpha = base;
    }
    ctx.drawImage(ICONES_RECURSO[it.label], x + 8, y, 22, 22);

    ctx.textAlign = "left";
    ctx.font = "bold 10px Arial";
    ctx.fillStyle = "#aeb7c2";
    ctx.fillText(it.nome || it.label, x + 35, y + 11.5);

    ctx.save();
    ctx.translate(x + 152, y + 11.5);
    const esc = 1 + flash * 0.28;
    ctx.scale(esc, esc);
    ctx.textAlign = "right";
    ctx.font = "bold 14px Arial";
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillText(String(v), 1, 1.5);
    ctx.fillStyle = flash > 0 ? "#ffffff" : "#f4f6f8";
    ctx.fillText(String(v), 0, 0);
    ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

function desenharBarraHUD(x, y, frac, ghost, cor, pulso, extraFrac = 0) {
  const base = ctx.globalAlpha;
  const r = BARRA_H / 2;
  ctx.drawImage(barraTrilhoCanvas, x, y, BARRA_W, BARRA_H);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, BARRA_W, BARRA_H, r); ctx.clip();
  if (ghost > frac) {
    ctx.globalAlpha = base * 0.55;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, BARRA_W * ghost, BARRA_H);
    ctx.globalAlpha = base;
  }
  if (frac > 0) {
    const fill = obterPreenchimentoBarra(cor);
    const fw = BARRA_W * frac;
    ctx.drawImage(fill, 0, 0, Math.max(1, fill.width * frac), fill.height, x, y, fw, BARRA_H);
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillRect(x + fw - 2, y, 2, BARRA_H);
  }
  if (extraFrac > 0) {
    const ew = Math.max(4, (BARRA_W - 8) * Math.min(1, extraFrac));
    const eh = Math.max(4, BARRA_H - 6);
    ctx.fillStyle = "#ffe066";
    ctx.beginPath(); ctx.roundRect(x + 4, y + 3, ew, eh, eh / 2); ctx.fill();
    ctx.strokeStyle = "rgba(120,70,0,0.65)"; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
  ctx.drawImage(barraMolduraCanvas, x, y, BARRA_W, BARRA_H);
  if (pulso > 0) {
    ctx.globalAlpha = base * pulso;
    ctx.strokeStyle = "#ff3b30";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x - 1, y - 1, BARRA_W + 2, BARRA_H + 2, r + 1); ctx.stroke();
    ctx.globalAlpha = base;
  }
}

export function desenharHUDBarras(now) {
  const defs = [
    { nome: "VIDA", cor: "#e74c3c", v: player.hp, m: player.maxHp, baixo: 0.25 },
    { nome: "ENERGIA", cor: player.exhausted ? "#95a5a6" : "#f1c40f", v: player.stamina, m: player.maxStamina, baixo: 0 },
    { nome: "FOME", cor: "#ff9800", v: player.food, m: player.maxFood, baixo: 0.2 }
  ];
  let by = 248;
  ctx.textBaseline = "middle";
  for (let i = 0; i < defs.length; i++) {
    const d = defs[i];
    const maxV = d.m || 1;
    const frac = clamp01((d.v || 0) / maxV);
    let gh = hudBarraGhost[d.nome];
    if (gh === undefined || gh < frac) gh = frac;
    else gh = Math.max(frac, gh - 0.004 * (state.dt || 1));
    hudBarraGhost[d.nome] = gh;

    let pulso = 0;
    if (d.baixo && frac < d.baixo) pulso = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(now * 0.012));
    else if (d.nome === "ENERGIA" && player.exhausted) pulso = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(now * 0.006));

    ctx.drawImage(ICONES_BARRA[d.nome], 20, by - 1, 16, 16);
    ctx.textAlign = "left";
    ctx.font = "bold 11px Arial";
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillText(d.nome, 41, by + 8.5);
    ctx.fillStyle = "#f2f4f7";
    ctx.fillText(d.nome, 40, by + 7.5);
    const extraFrac = (d.nome === "FOME" && (d.v || 0) > maxV)
      ? clamp01(((d.v || 0) - maxV) / 50)
      : 0;

    ctx.textAlign = "right";
    ctx.font = "bold 10px Arial";
    ctx.fillStyle = extraFrac > 0 ? "#ffe066" : "#c8cfd8";
    ctx.fillText(`${Math.ceil(d.v || 0)}/${Math.round(maxV)}`, 220, by + 7.5);

    desenharBarraHUD(20, by + 14, frac, gh, d.cor, pulso, extraFrac);
    by += 31;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

// Chip "DIA N" com sol/lua e progresso do ciclo, ao lado do minimapa
export function desenharChipDia(x, y, w, h) {
  const base = ctx.globalAlpha;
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
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(ix + Math.cos(a) * 7, iy + Math.sin(a) * 7); ctx.lineTo(ix + Math.cos(a) * 9.5, iy + Math.sin(a) * 9.5); ctx.stroke();
    }
  } else {
    ctx.fillStyle = sangue ? "#ff3b3b" : "#dfe8ff";
    ctx.beginPath(); ctx.arc(ix, iy, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#11151d";
    ctx.beginPath(); ctx.arc(ix + 3.8, iy - 2.5, 5.5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = "bold 12px Arial";
  ctx.fillStyle = "#f2f4f7";
  ctx.fillText(`DIA ${state.dayCount || 1}`, x + 30, y + h / 2 - 2);
  ctx.textBaseline = "top";

  // progresso
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x + 30, y + h - 8, w - 40, 3, 1.5); ctx.fill();
  ctx.fillStyle = sangue ? "#ff3b3b" : dia ? "#ffd54a" : "#8fb0ff";
  ctx.beginPath(); ctx.roundRect(x + 30, y + h - 8, (w - 40) * frac, 3, 1.5); ctx.fill();
  ctx.globalAlpha = base;
}
