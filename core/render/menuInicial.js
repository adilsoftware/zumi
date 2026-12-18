// 🎨 Atmosfera da tela inicial
import { criarCanvas, rndSeed } from './utils.js';
import { ctx, state } from '../state.js';
import { emberSprite, fireflyGlowCanvas } from './sprites.js';

// --- ATMOSFERA DA TELA INICIAL (por cima do mapa que passeia ao fundo) ---
const menuMotes = [];
for (let i = 0; i < 46; i++) {
  menuMotes.push({ x: rndSeed(i * 3 + 1), y: rndSeed(i * 3 + 2), s: 0.4 + rndSeed(i * 3 + 3) * 0.9, ph: rndSeed(i * 7) * 6.28, k: i % 4 });
}
const menuFolhas = [];
for (let i = 0; i < 12; i++) {
  menuFolhas.push({ x: rndSeed(i * 5 + 11), y: rndSeed(i * 5 + 12), s: 0.7 + rndSeed(i * 5 + 13), ph: rndSeed(i * 5 + 14) * 6.28, c: i % 3 });
}
const COR_FOLHAS = ["#6fbf73", "#c9a227", "#d9822b"];

const feixeLuzCanvas = criarCanvas(128, 256);
{
  const g = feixeLuzCanvas.getContext('2d');
  const h = g.createLinearGradient(0, 0, 128, 0);
  h.addColorStop(0, "rgba(255,235,180,0)");
  h.addColorStop(0.5, "rgba(255,235,180,0.55)");
  h.addColorStop(1, "rgba(255,235,180,0)");
  g.fillStyle = h;
  g.fillRect(0, 0, 128, 256);
  g.globalCompositeOperation = "destination-in";
  const v = g.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, "rgba(0,0,0,1)");
  v.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = v;
  g.fillRect(0, 0, 128, 256);
}

let menuGradeCanvas = null, menuGradeW = 0, menuGradeH = 0;

export function desenharAtmosferaMenu(now, cW, cH) {
  if (!menuGradeCanvas || menuGradeW !== cW || menuGradeH !== cH) {
    menuGradeW = cW; menuGradeH = cH;
    menuGradeCanvas = criarCanvas(cW, cH);
    const g = menuGradeCanvas.getContext('2d');
    const grade = g.createLinearGradient(0, 0, 0, cH);
    grade.addColorStop(0, "rgba(255,190,100,0.20)");
    grade.addColorStop(0.5, "rgba(255,190,100,0.03)");
    grade.addColorStop(1, "rgba(8,22,40,0.34)");
    g.fillStyle = grade;
    g.fillRect(0, 0, cW, cH);
    const vig = g.createRadialGradient(cW / 2, cH / 2, Math.min(cW, cH) * 0.3, cW / 2, cH / 2, Math.max(cW, cH) * 0.75);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.6)");
    g.fillStyle = vig;
    g.fillRect(0, 0, cW, cH);
  }
  const climaEscuroLive = state.isSpectatingMenu && (!state.isDay || state.isRaining || state.isBloodMoon);
  if (!climaEscuroLive) {
    ctx.drawImage(menuGradeCanvas, 0, 0);

    // feixes de luz atravessando a copa das árvores (só de dia e sem tempestade no modo ao vivo)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      const bx = cW * (0.12 + 0.24 * i) + Math.sin(now * 0.0002 + i * 1.7) * 40;
      ctx.save();
      ctx.translate(bx, -40);
      ctx.rotate(-0.38);
      ctx.globalAlpha = 0.07 + 0.035 * Math.sin(now * 0.0007 + i * 2.1);
      ctx.drawImage(feixeLuzCanvas, 0, 0, 120 + i * 34, cH * 1.5);
      ctx.restore();
    }
    ctx.restore();
  }

  // poeira de pólen / vagalumes à deriva
  for (let i = 0; i < menuMotes.length; i++) {
    const m = menuMotes[i];
    const x = (((m.x * cW + now * 0.012 * m.s + Math.sin(now * 0.0007 + m.ph) * 18) % cW) + cW) % cW;
    const y = (((m.y * cH - now * 0.006 * m.s + Math.cos(now * 0.0009 + m.ph) * 10) % cH) + cH) % cH;
    const tw = 0.35 + 0.35 * Math.sin(now * 0.002 * m.s + m.ph);
    const sz = (m.k === 0 ? 20 : 10) * m.s;
    ctx.globalAlpha = tw;
    ctx.drawImage(m.k === 0 ? fireflyGlowCanvas : emberSprite, x - sz / 2, y - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;

  // folhas caindo
  for (let i = 0; i < menuFolhas.length; i++) {
    const f = menuFolhas[i];
    const t = now * 0.00004 * f.s;
    const x = (((f.x * cW + Math.sin(now * 0.0008 + f.ph) * 60 + now * 0.01 * f.s) % cW) + cW) % cW;
    const y = (((f.y * cH + now * 0.022 * f.s) % (cH + 40)) + cH + 40) % (cH + 40) - 20;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(now * 0.0012 * f.s + f.ph + t);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = COR_FOLHAS[f.c];
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 * f.s, 2.8 * f.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
