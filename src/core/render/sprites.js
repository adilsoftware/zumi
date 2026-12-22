// 🎨 Sprites pré-renderizados compartilhados: brilhos, sombra, brasas, fumaça e chamas
import { criarCanvas } from './utils.js';
import { ctx, state } from '../state.js';

// --- CACHES DE GRADIENTE PRÉ-RENDERIZADOS (ZERO ALOCAÇÃO POR FRAME) ---
export const fireflyGlowCanvas = document.createElement('canvas');
fireflyGlowCanvas.width = 64;
fireflyGlowCanvas.height = 64;
{
  const fCtx = fireflyGlowCanvas.getContext('2d');
  const grad = fCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(196, 255, 40, 1)");
  grad.addColorStop(0.3, "rgba(196, 255, 40, 0.4)");
  grad.addColorStop(1, "rgba(196, 255, 40, 0)");
  fCtx.fillStyle = grad;
  fCtx.fillRect(0, 0, 64, 64);
}

// --- SOMBRA SUAVE (um sprite só, reaproveitado por zumbis, estruturas, pedras e árvores) ---
export const softShadowCanvas = criarCanvas(128, 128);
{
  const g = softShadowCanvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.30)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}

// Desenha na transformação atual do ctx; x,y = centro da sombra, w,h = tamanho
export function desenharSombraSuave(x, y, w, h, alpha = 1) {
  const sol = state.isDay ? (state.isRaining ? 0.55 : 1) : 0.75;
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * Math.min(1, alpha * sol);
  ctx.drawImage(softShadowCanvas, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = a0;
}

export const warmGlowCanvas = criarCanvas(256, 256); // brilho alaranjado (usado aditivo)
{
  const g = warmGlowCanvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,190,90,0.50)");
  grad.addColorStop(0.35, "rgba(255,140,50,0.22)");
  grad.addColorStop(1, "rgba(255,100,20,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}

export const emberSprite = criarCanvas(32, 32); // brasa redonda com halo
{
  const g = emberSprite.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,240,170,1)");
  grad.addColorStop(0.3, "rgba(255,170,60,0.9)");
  grad.addColorStop(0.7, "rgba(255,90,20,0.30)");
  grad.addColorStop(1, "rgba(255,60,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
}

export const smokeSprite = criarCanvas(48, 48);
{
  const g = smokeSprite.getContext('2d');
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, "rgba(60,60,60,0.55)");
  grad.addColorStop(0.6, "rgba(50,50,50,0.25)");
  grad.addColorStop(1, "rgba(40,40,40,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
}

export const flickerTocha = (now) => 1 + Math.sin(now * 0.017) * 0.035 + Math.sin(now * 0.043 + 1.3) * 0.02;
export const flickerFogo = (now, x, y) => 1 + Math.sin(now * 0.0045 + x * 0.01) * 0.022 + Math.sin(now * 0.019 + y) * 0.012;

// Chama em gota com ondulação
export function desenharGotaChama(x, y, w, h, balanco, cor) {
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w, y - h * 0.5, x - w * 0.3 + balanco * 0.6, y - h * 0.72, x + balanco, y - h);
  ctx.bezierCurveTo(x + w * 0.3 + balanco * 0.6, y - h * 0.72, x + w, y - h * 0.5, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.7, x - w, y);
  ctx.closePath();
  ctx.fill();
}

export function desenharChamaFogueira(rx, ry, pulo, bal, escF = 1, ehCarvao = false) {
  desenharGotaChama(rx, ry + 2, (15 + pulo * 0.5) * escF, (30 + pulo * 2.4) * escF, bal, "#e65100");
  desenharGotaChama(rx + bal * 0.2, ry + 2, (11 + pulo * 0.4) * escF, (24 + pulo * 1.9) * escF, bal * 0.8, "#ff9800");
  desenharGotaChama(rx + bal * 0.3, ry + 2, (6.5 + pulo * 0.25) * escF, (15 + pulo * 1.2) * escF, bal * 0.6, ehCarvao ? "#fff9c4" : "#ffe082");
}
