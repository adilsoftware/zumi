// 🎨 RENDERIZAÇÃO (um frame)
import { DAY_DURATION, MAP, MOUNTAIN_COLOR, NIGHT_DURATION, SAND_COLOR, SAND_WIDTH } from './constants.js';
import { desenharBau, desenharCabana, desenharCama, desenharLapide, desenharMarcadorBase, desenharSacola, desenharFogueiraTroncos, desenharCercaCorpo, desenharPortaoCorpo, desenharFlecha, drawItemPreview } from '../ui/drawings.js';
import { circularRiver, isInRiver, mapLayout, mountains, rivers } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { drawAtmosphereEffects, drawWeather } from '../world/weather.js';
import { arrows, bCtx, birdNests, birds, breuCanvas, bushes, canvas, ctx, fireflies, fishes, flowers, groundDetails, isLowPerf, isMobile, jaguars, lCtx, lightCanvas, rabbitHoles, state, bees, zombieSpits } from './state.js';
import { luaMult } from '../entities/enemies.js';
import { drawExplosoes, drawGroundEffects, drawParticles } from '../entities/particles.js';
import { ESTRUTURAS_BASE, calcularPosicaoEstrutura, camX, camY, drawPlayer, marcadoresBase, player } from '../entities/player.js';
import { drawAlgae, drawWaterDecor, drawRock } from '../entities/wildlife.js';
import { drawAimJoystick, drawBloodMoonText, drawHints, drawHotbar, drawJoystick, drawLuaBanner, drawLuaIndicador, drawMinigamePesca, drawMobileHUD, drawTemperatureUI } from '../ui/hud.js';
import { mouse } from '../ui/input.js';
import { drawCraftingMenu, drawFullscreenInventory, drawSeletorCorMarker } from '../ui/menus.js';
import { desenharBalaoFala, desenharOutroJogador, desenharOutrosJogadores,
getMeuSocketId, nomeComTag, otherPlayers, podeAtravessarPortao } from '../net/multiplayer.js';

// Estrelas normalizadas (0..1) para adaptar a qualquer tamanho de tela e sem bug de módulo negativo
const stars = [];
for (let i = 0; i < 400; i++) {
  stars.push({
    nx: Math.random(),
    ny: Math.random(),
    s: Math.random() * 2,
    a: Math.random() * 0.8
  });
}

const depthSortList = [];
const visibleCampfires = [];

// --- CACHES DE GRADIENTE PRÉ-RENDERIZADOS (ZERO ALOCAÇÃO POR FRAME) ---
const fireflyGlowCanvas = document.createElement('canvas');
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

const campfireHeatCanvas = document.createElement('canvas');
campfireHeatCanvas.width = 300;
campfireHeatCanvas.height = 300;
{
  const hCtx = campfireHeatCanvas.getContext('2d');
  const grad = hCtx.createRadialGradient(150, 150, 0, 150, 150, 150);
  grad.addColorStop(0, "rgba(255, 150, 50, 0.15)");
  grad.addColorStop(1, "transparent");
  hCtx.fillStyle = grad;
  hCtx.fillRect(0, 0, 300, 300);
}

const campfireLightCanvas = document.createElement('canvas');
campfireLightCanvas.width = 840;
campfireLightCanvas.height = 840;
{
  const clCtx = campfireLightCanvas.getContext('2d');
  const grad = clCtx.createRadialGradient(420, 420, 200, 420, 420, 420);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.4, "rgba(255, 255, 255, 0.6)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  clCtx.fillStyle = grad;
  clCtx.fillRect(0, 0, 840, 840);
}

// --- TEXTURA DO SOLO VERDE + MINI PEDRINHAS ---
const GROUND_TILE = 384;
const groundPatternCanvas = document.createElement('canvas');
groundPatternCanvas.width = GROUND_TILE;
groundPatternCanvas.height = GROUND_TILE;
{
  const gCtx = groundPatternCanvas.getContext('2d');
  gCtx.fillStyle = "#3f8f4d";
  gCtx.fillRect(0, 0, GROUND_TILE, GROUND_TILE);

  // Função determinística simples para o tile ficar sempre igual e sem emendas
  const rand = (seed) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // Manchas sutis de solo/grama (embrulhadas nos 9 quadrantes para emenda perfeita)
  for (let i = 0; i < 24; i++) {
    const px = rand(i * 3 + 1) * GROUND_TILE;
    const py = rand(i * 3 + 2) * GROUND_TILE;
    const pr = 18 + rand(i * 3 + 3) * 28;
    gCtx.fillStyle = (i % 2 === 0) ? "rgba(74, 160, 86, 0.22)" : "rgba(44, 114, 58, 0.18)";
    for (let ox = -GROUND_TILE; ox <= GROUND_TILE; ox += GROUND_TILE) {
      for (let oy = -GROUND_TILE; oy <= GROUND_TILE; oy += GROUND_TILE) {
        gCtx.beginPath();
        gCtx.arc(px + ox, py + oy, pr, 0, Math.PI * 2);
        gCtx.fill();
      }
    }
  }

  // Mini pedrinhas sutis no chão verde
  for (let i = 0; i < 28; i++) {
    const px = rand(i * 5 + 40) * GROUND_TILE;
    const py = rand(i * 5 + 41) * GROUND_TILE;
    const s = 1.6 + rand(i * 5 + 42) * 2.1;
    gCtx.fillStyle = (i % 3 === 0) ? "rgba(149, 165, 166, 0.45)" : "rgba(85, 98, 102, 0.35)";
    gCtx.beginPath();
    gCtx.moveTo(px - s, py);
    gCtx.lineTo(px - s * 0.3, py - s * 0.8);
    gCtx.lineTo(px + s, py - s * 0.2);
    gCtx.lineTo(px + s * 0.5, py + s * 0.7);
    gCtx.lineTo(px - s * 0.6, py + s * 0.6);
    gCtx.closePath();
    gCtx.fill();
  }
}
const groundPattern = ctx.createPattern(groundPatternCanvas, 'repeat');

// --- TEXTURA DA AREIA ---
const SAND_TILE = 192;
const sandPatternCanvas = document.createElement('canvas');
sandPatternCanvas.width = SAND_TILE;
sandPatternCanvas.height = SAND_TILE;
{
  const sCtx = sandPatternCanvas.getContext('2d');
  sCtx.fillStyle = SAND_COLOR;
  sCtx.fillRect(0, 0, SAND_TILE, SAND_TILE);

  const rand = (seed) => {
    const x = Math.sin(seed * 91.7 + 143.3) * 29431.213;
    return x - Math.floor(x);
  };

  for (let i = 0; i < 90; i++) {
    const px = rand(i * 2 + 1) * SAND_TILE;
    const py = rand(i * 2 + 2) * SAND_TILE;
    const r = 0.8 + rand(i * 2 + 3) * 1.4;
    sCtx.fillStyle = (i % 2 === 0) ? "rgba(255, 255, 255, 0.16)" : "rgba(160, 120, 60, 0.14)";
    sCtx.fillRect(px, py, r, r);
  }
}
const sandPattern = ctx.createPattern(sandPatternCanvas, 'repeat');

// --- TEXTURA ANIMADA DA ÁGUA ---
const WATER_TILE = 192;
const waterPatternCanvas = document.createElement('canvas');
waterPatternCanvas.width = WATER_TILE;
waterPatternCanvas.height = WATER_TILE;
{
  const wCtx = waterPatternCanvas.getContext('2d');
  wCtx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  wCtx.lineWidth = 2;
  wCtx.lineCap = "round";
  const ondas = [
    { x: 24, y: 32, w: 22 }, { x: 110, y: 58, w: 26 },
    { x: 52, y: 120, w: 20 }, { x: 140, y: 150, w: 24 },
    { x: 16, y: 168, w: 18 }, { x: 96, y: 12, w: 18 }
  ];
  ondas.forEach(o => {
    wCtx.beginPath();
    wCtx.moveTo(o.x, o.y);
    wCtx.quadraticCurveTo(o.x + o.w * 0.5, o.y - 5, o.x + o.w, o.y);
    wCtx.stroke();
  });
}
const waterPattern = ctx.createPattern(waterPatternCanvas, 'repeat');

// ═══════════════════════════════════════════════════════════════════════════
// ✨ VISUAL++ — tudo abaixo é pré-renderizado em canvas offscreen (cache) para manter o FPS alto
// ═══════════════════════════════════════════════════════════════════════════
const rndSeed = (seed) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function criarCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// --- utilitários de cor ---
function corParaRGB(cor) {
  if (typeof cor !== 'string') return null;
  let m = cor.match(/^#([0-9a-f]{3})$/i);
  if (m) {
    const h = m[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  m = cor.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const h = m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  m = cor.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (m) return [+m[1], +m[2], +m[3]];
  return null;
}

// f > 0 clareia, f < 0 escurece (-1..1)
function ajustarCor(cor, f) {
  const rgb = corParaRGB(cor);
  if (!rgb) return cor;
  const alvo = f >= 0 ? 255 : 0;
  const k = Math.abs(f);
  return `rgb(${Math.round(rgb[0] + (alvo - rgb[0]) * k)},${Math.round(rgb[1] + (alvo - rgb[1]) * k)},${Math.round(rgb[2] + (alvo - rgb[2]) * k)})`;
}

// --- SOMBRA SUAVE (um sprite só, reaproveitado por zumbis, estruturas, pedras e árvores) ---
const softShadowCanvas = criarCanvas(128, 128);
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
function desenharSombraSuave(x, y, w, h, alpha = 1) {
  const sol = state.isDay ? (state.isRaining ? 0.55 : 1) : 0.75;
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * Math.min(1, alpha * sol);
  ctx.drawImage(softShadowCanvas, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = a0;
}

// --- COPAS DAS ÁRVORES (silhueta orgânica / pinheiro), cacheadas por cor+tamanho+variante ---
const fruitIconCache = new Map();
function desenharFrutaCacheada(cx, cy, fruitKey, esc = 0.56) {
  const k = `${fruitKey}|${esc}`;
  let cv = fruitIconCache.get(k);
  if (!cv) {
    const sz = 44;
    cv = criarCanvas(sz, sz);
    const g = cv.getContext('2d');
    drawItemPreview(g, sz / 2, sz / 2, fruitKey, esc);
    fruitIconCache.set(k, cv);
  }
  ctx.drawImage(cv, cx - 22, cy - 22);
}

const copaCache = new Map();
const COPA_ESC = 1.5; // supersampling para a copa balançando não serrilhar

function tracarSilhuetaArbusto(g, cx, cy, r, lobos, rot, jagAmp, sd) {
  g.beginPath();
  for (let l = 0; l < lobos; l++) {
    const a0 = rot + (Math.PI * 2 / lobos) * l;
    const aMid = a0 + Math.PI / lobos;
    const a1 = rot + (Math.PI * 2 / lobos) * (l + 1);
    const j0 = 0.90 + rndSeed(sd + l * 5) * 0.12;
    const j1 = 0.90 + rndSeed(sd + ((l + 1) % lobos) * 5) * 0.12;
    const jM = 1.0 + jagAmp * (0.85 + rndSeed(sd + l * 11 + 3) * 0.3);
    const x0 = cx + Math.cos(a0) * r * j0;
    const y0 = cy + Math.sin(a0) * r * j0 * 0.94;
    const xC = cx + Math.cos(aMid) * r * jM;
    const yC = cy + Math.sin(aMid) * r * jM * 0.94;
    const x1 = cx + Math.cos(a1) * r * j1;
    const y1 = cy + Math.sin(a1) * r * j1 * 0.94;
    if (l === 0) g.moveTo(x0, y0);
    g.quadraticCurveTo(xC, yC, x1, y1);
  }
  g.closePath();
}

function desenharFolhinhas(g, cx, cy, r, qtd, cor, sd) {
  g.fillStyle = cor;
  for (let f = 0; f < qtd; f++) {
    const fa = rndSeed(sd + f * 17 + 1) * Math.PI * 2;
    const fd = r * (0.22 + rndSeed(sd + f * 17 + 2) * 0.56);
    const fx = cx + Math.cos(fa) * fd;
    const fy = cy + Math.sin(fa) * fd * 0.92;
    const tam = r * (0.11 + rndSeed(sd + f * 17 + 3) * 0.06);
    g.save();
    g.translate(fx, fy);
    g.rotate(fa + rndSeed(sd + f * 7) * 0.8);
    g.beginPath();
    g.moveTo(tam, 0);
    g.lineTo(0, -tam * 0.48);
    g.lineTo(-tam * 0.85, 0);
    g.lineTo(0, tam * 0.48);
    g.closePath();
    g.fill();
    g.restore();
  }
}

function gerarCopaOrganica(cor, r, v) {
  const S = Math.ceil(r * 2.8);
  const cv = criarCanvas(S * COPA_ESC, S * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  g.translate(S / 2, S / 2);

  const sd = v * 97 + 19;
  const rot = rndSeed(sd) * Math.PI * 2;

  // Copa única bem recortada no estilo do arbusto (sem cópias internas!)
  tracarSilhuetaArbusto(g, 0, 0, r * 0.96, 11, rot, 0.24, sd);
  g.fillStyle = cor;
  g.fill();

  g.save();
  tracarSilhuetaArbusto(g, 0, 0, r * 0.96, 11, rot, 0.24, sd);
  g.clip();
  const gr = g.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.12, 0, 0, r * 1.12);
  gr.addColorStop(0, "rgba(255,255,255,0.22)");
  gr.addColorStop(0.55, "rgba(255,255,255,0)");
  gr.addColorStop(1, "rgba(0,0,0,0.30)");
  g.fillStyle = gr;
  g.fillRect(-S / 2, -S / 2, S, S);
  g.restore();

  tracarSilhuetaArbusto(g, 0, 0, r * 0.96, 11, rot, 0.24, sd);
  g.strokeStyle = ajustarCor(cor, -0.58);
  g.lineWidth = 2.6;
  g.stroke();

  // Apenas folhinhas em losango dando textura limpa
  desenharFolhinhas(g, 0, 0, r * 0.78, 6, ajustarCor(cor, 0.24), sd + 120);
  desenharFolhinhas(g, r * 0.08, r * 0.10, r * 0.72, 4, ajustarCor(cor, -0.28), sd + 210);
  return { canvas: cv, S };
}

function tracarEstrelaPinheiro(g, cx, cy, r, pontas, rot, sd) {
  g.beginPath();
  for (let i = 0; i < pontas; i++) {
    const a = rot + (Math.PI * 2 / pontas) * i;
    const aM = a + Math.PI / pontas;
    const rPonta = r * (0.94 + rndSeed(sd + i * 7) * 0.16);
    const rVale = r * (0.56 + rndSeed(sd + i * 11) * 0.10);
    const px = cx + Math.cos(a) * rPonta;
    const py = cy + Math.sin(a) * rPonta * 0.94;
    const vx = cx + Math.cos(aM) * rVale;
    const vy = cy + Math.sin(aM) * rVale * 0.94;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
    g.lineTo(vx, vy);
  }
  g.closePath();
}

function gerarPinheiro(cor, r, v) {
  const S = Math.ceil(r * 2.9);
  const cv = criarCanvas(S * COPA_ESC, S * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  g.translate(S / 2, S / 2);

  const sd = v * 131 + 37;
  const rot = rndSeed(sd) * Math.PI * 2;
  const camadas = [
    { esc: 1.00, ox: 0,         oy: r * 0.02,  pontas: 11, tom: -0.14 },
    { esc: 0.56, ox: -r * 0.05, oy: -r * 0.09, pontas: 8,  tom: 0.14 }
  ];

  camadas.forEach((cam, idx) => {
    const rr = r * cam.esc;
    // Sombra suave da camada superior sobre a inferior
    if (idx > 0) {
      tracarEstrelaPinheiro(g, cam.ox + 3, cam.oy + 5, rr, cam.pontas, rot + idx * 0.35, sd + idx * 31);
      g.fillStyle = "rgba(0,0,0,0.22)";
      g.fill();
    }
    tracarEstrelaPinheiro(g, cam.ox, cam.oy, rr, cam.pontas, rot + idx * 0.35, sd + idx * 31);
    g.fillStyle = ajustarCor(cor, cam.tom);
    g.fill();
    g.strokeStyle = ajustarCor(cor, -0.58);
    g.lineWidth = 2.2 - idx * 0.25;
    g.lineJoin = "round";
    g.stroke();
  });

  // Agulhas finas e topos iluminados
  desenharFolhinhas(g, -r * 0.04, -r * 0.08, r * 0.72, 8, ajustarCor(cor, 0.28), sd + 300);
  return { canvas: cv, S };
}

function obterCopa(cor, r, variante, grande) {
  const chave = `${cor}|${Math.round(r)}|${variante}|${grande ? 1 : 0}`;
  let c = copaCache.get(chave);
  if (!c) {
    c = grande ? gerarPinheiro(cor, r, variante) : gerarCopaOrganica(cor, r, variante);
    copaCache.set(chave, c);
  }
  return c;
}

// --- SOMBRAS DE NUVENS (textura tileável que desliza pelo mapa com o vento) ---
const NUV_TILE = 512;
const nuvensCanvas = criarCanvas(NUV_TILE, NUV_TILE);
{
  const g = nuvensCanvas.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const cx = rndSeed(i * 4 + 1) * NUV_TILE;
    const cy = rndSeed(i * 4 + 2) * NUV_TILE;
    const n = 4 + (i % 3);
    for (let k = 0; k < n; k++) {
      const ang = rndSeed(i * 9 + k) * Math.PI * 2;
      const d = rndSeed(i * 13 + k * 5) * 70;
      const rad = 60 + rndSeed(i * 7 + k * 3) * 70;
      const bx = cx + Math.cos(ang) * d;
      const by = cy + Math.sin(ang) * d * 0.7;
      for (let ox = -NUV_TILE; ox <= NUV_TILE; ox += NUV_TILE) {
        for (let oy = -NUV_TILE; oy <= NUV_TILE; oy += NUV_TILE) {
          const x = bx + ox, y = by + oy;
          if (x + rad < 0 || x - rad > NUV_TILE || y + rad < 0 || y - rad > NUV_TILE) continue;
          const grad = g.createRadialGradient(x, y, 0, x, y, rad);
          grad.addColorStop(0, "rgba(0,0,0,0.9)");
          grad.addColorStop(0.6, "rgba(0,0,0,0.55)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = grad;
          g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
      }
    }
  }
}
let nuvensPattern = null;

function desenharSombrasNuvens(now, cLeft, cTop, cW, cH) {
  if (!state.isDay) return;
  if (!nuvensPattern) nuvensPattern = ctx.createPattern(nuvensCanvas, 'repeat');
  if (!nuvensPattern) return;
  let fade = 1;
  const wt = state.worldTime || 0;
  if (wt >= DAY_DURATION - 20) fade = clamp01((DAY_DURATION - wt) / 20);
  else if (wt < 8) fade = clamp01(wt / 8);
  if (fade <= 0.01) return;

  const alfa = (state.isRaining ? 0.16 : 0.10) * fade;
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.fillStyle = nuvensPattern;
  // camada 1 (grande, devagar)
  let ox = -cLeft + now * 0.018;
  let oy = -cTop + now * 0.007;
  ctx.translate(ox, oy);
  ctx.fillRect(-ox, -oy, cW, cH);
  ctx.translate(-ox, -oy);
  // camada 2 (maior e mais lenta) quebra a repetição
  if (!isLowPerf) {
    ctx.globalAlpha = alfa * 0.7;
    ox = -cLeft * 0.9 + now * 0.011 + 190;
    oy = -cTop * 0.9 + now * 0.005 + 70;
    ctx.translate(ox, oy);
    ctx.scale(1.7, 1.7);
    ctx.fillRect(-ox / 1.7, -oy / 1.7, cW / 1.7, cH / 1.7);
  }
  ctx.restore();
}

// --- LUZ DA TOCHA / FOGUEIRA (sprites cacheados, com pulsação em tempo real) ---
const torchLightCanvas = criarCanvas(320, 320); // máscara branca (mesmo perfil do gradiente antigo)
{
  const g = torchLightCanvas.getContext('2d');
  const grad = g.createRadialGradient(160, 160, 0, 160, 160, 160);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4375, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 320, 320);
}

const warmGlowCanvas = criarCanvas(256, 256); // brilho alaranjado (usado aditivo)
{
  const g = warmGlowCanvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,190,90,0.50)");
  grad.addColorStop(0.35, "rgba(255,140,50,0.22)");
  grad.addColorStop(1, "rgba(255,100,20,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}

const emberSprite = criarCanvas(32, 32); // brasa redonda com halo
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

const smokeSprite = criarCanvas(48, 48);
{
  const g = smokeSprite.getContext('2d');
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, "rgba(60,60,60,0.55)");
  grad.addColorStop(0.6, "rgba(50,50,50,0.25)");
  grad.addColorStop(1, "rgba(40,40,40,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
}

const flickerTocha = (now) => 1 + Math.sin(now * 0.017) * 0.035 + Math.sin(now * 0.043 + 1.3) * 0.02;
const flickerFogo = (now, x, y) => 1 + Math.sin(now * 0.0045 + x * 0.01) * 0.022 + Math.sin(now * 0.019 + y) * 0.012;

// Chama em gota com ondulação
function desenharGotaChama(x, y, w, h, balanco, cor) {
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w, y - h * 0.5, x - w * 0.3 + balanco * 0.6, y - h * 0.72, x + balanco, y - h);
  ctx.bezierCurveTo(x + w * 0.3 + balanco * 0.6, y - h * 0.72, x + w, y - h * 0.5, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.7, x - w, y);
  ctx.closePath();
  ctx.fill();
}

// --- ESTRELA CADENTE (ocasional, só à noite) ---
let estrelaCadente = null;
let proxEstrelaCadente = 0;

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
  MADEIRA: criarCartaoHUD(160, 24, "#c68642"),
  GRAVETO: criarCartaoHUD(160, 24, "#d2b48c"),
  PEDRA: criarCartaoHUD(160, 24, "#9aa7ab"),
  FERRO: criarCartaoHUD(160, 24, "#90a4ae"),
  OURO: criarCartaoHUD(160, 24, "#ffd54a")
};

function criarBotaoHUD(w, h, cor, tipo) {
  const cv = criarCanvas(w * 2, h * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);

  // Fundo escuro translúcido em degradê
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(32,40,54,0.92)");
  grad.addColorStop(1, "rgba(12,15,22,0.94)");
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, 10); g.fill();

  g.save();
  g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, 10); g.clip();
  // Faixa colorida lateral esquerda + brilho suave embaixo
  g.fillStyle = cor;
  g.fillRect(0.5, 6, 3.5, h - 12);
  const brilho = g.createLinearGradient(0, h * 0.45, 0, h);
  brilho.addColorStop(0, "rgba(255,255,255,0)");
  brilho.addColorStop(1, cor.replace("1)", "0.18)"));
  g.fillStyle = brilho; g.fillRect(0, 0, w, h);
  g.restore();

  g.strokeStyle = "rgba(255,255,255,0.16)"; g.lineWidth = 1.2;
  g.beginPath(); g.roundRect(0.6, 0.6, w - 1.2, h - 1.2, 10); g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(10, 1.8); g.lineTo(w - 10, 1.8); g.stroke();

  // Ícone vetorial nítido (sem emoji serrilhado)
  const ix = 18, iy = h / 2;
  g.fillStyle = cor.replace("1)", "0.16)");
  g.beginPath(); g.arc(ix, iy, 10, 0, Math.PI * 2); g.fill();
  if (tipo === "cfg") {
    g.save();
    g.translate(ix, iy);
    g.strokeStyle = "#2ecc71";
    g.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k;
      g.beginPath();
      g.moveTo(Math.cos(a) * 4.2, Math.sin(a) * 4.2);
      g.lineTo(Math.cos(a) * 6.8, Math.sin(a) * 6.8);
      g.stroke();
    }
    g.fillStyle = "#16202e";
    g.beginPath(); g.arc(0, 0, 4.4, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = "#2ecc71";
    g.beginPath(); g.arc(0, 0, 1.7, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (tipo === "cla") {
    g.save();
    g.translate(ix, iy);
    g.fillStyle = "rgba(52,152,219,0.28)";
    g.strokeStyle = "#5dade2";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, -6.5); g.lineTo(5.8, -4.2); g.lineTo(5.8, 0.5);
    g.quadraticCurveTo(5.8, 5.2, 0, 7.2);
    g.quadraticCurveTo(-5.8, 5.2, -5.8, 0.5);
    g.lineTo(-5.8, -4.2); g.closePath();
    g.fill(); g.stroke();
    g.restore();
  }
  return cv;
}
const botaoConfigCanvas = criarBotaoHUD(160, 40, "rgba(46, 204, 113, 1)", "cfg");
const botaoClaCanvas = criarBotaoHUD(95, 40, "rgba(52, 152, 219, 1)", "cla");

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

function desenharHUDRecursos(now) {
  const base = ctx.globalAlpha;
  const lista = [
    { label: "MADEIRA", v: player.wood, cor: "#c68642" },
    { label: "GRAVETO", v: player.sticks, cor: "#d2b48c" },
    { label: "PEDRA", v: player.stone, cor: "#9aa7ab" },
    { label: "FERRO", v: player.iron, cor: "#90a4ae" },
    { label: "OURO", v: player.gold, cor: "#ffd54a" }
  ];
  ctx.textBaseline = "middle";
  for (let i = 0; i < lista.length; i++) {
    const it = lista[i];
    const x = 20, y = 78 + i * 27;
    const v = it.v || 0;
    let an = hudRecursoAnim[it.label];
    if (!an) an = hudRecursoAnim[it.label] = { ult: v, t: -9999, perda: -9999 };
    if (v > an.ult) an.t = now;
    else if (v < an.ult) an.perda = now;
    an.ult = v;
    const flash = now - an.t < 500 ? 1 - (now - an.t) / 500 : 0;
    const perda = now - an.perda < 400 ? 1 - (now - an.perda) / 400 : 0;

    ctx.drawImage(CARTAO_RECURSO[it.label], x, y, 160, 24);
    if (flash > 0 || perda > 0) {
      ctx.globalAlpha = base * (flash > 0 ? flash : perda) * 0.85;
      ctx.strokeStyle = flash > 0 ? it.cor : "#ff5252";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x + 1, y + 1, 158, 22, 7); ctx.stroke();
      ctx.globalAlpha = base;
    }
    ctx.drawImage(ICONES_RECURSO[it.label], x + 8, y, 24, 24);

    ctx.textAlign = "left";
    ctx.font = "bold 10px Arial";
    ctx.fillStyle = "#aeb7c2";
    ctx.fillText(it.label, x + 37, y + 12.5);

    ctx.save();
    ctx.translate(x + 152, y + 12.5);
    const esc = 1 + flash * 0.28;
    ctx.scale(esc, esc);
    ctx.textAlign = "right";
    ctx.font = "bold 15px Arial";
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

function desenharHUDBarras(now) {
  const defs = [
    { nome: "VIDA", cor: "#e74c3c", v: player.hp, m: player.maxHp, baixo: 0.25 },
    { nome: "ENERGIA", cor: player.exhausted ? "#95a5a6" : "#f1c40f", v: player.stamina, m: player.maxStamina, baixo: 0 },
    { nome: "FOME", cor: "#ff9800", v: player.food, m: player.maxFood, baixo: 0.2 }
  ];
  let by = 220;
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
    by += 34;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
}

// Chip "DIA N" com sol/lua e progresso do ciclo, ao lado do minimapa
function desenharChipDia(x, y, w, h) {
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
let nightVigCanvas = null, nightVigW = 0, nightVigH = 0;
let bloodVigCanvas = null, bloodVigW = 0, bloodVigH = 0;

function getNightVignette(w, h) {
  if (!nightVigCanvas || nightVigW !== w || nightVigH !== h) {
    nightVigW = w; nightVigH = h;
    nightVigCanvas = criarCanvas(w, h);
    const g = nightVigCanvas.getContext('2d');
    const vg = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, 700);
    vg.addColorStop(0, "transparent");
    vg.addColorStop(1, "rgba(0, 0, 0, 0.5)");
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
  }
  return nightVigCanvas;
}

function getBloodVignette(w, h) {
  if (!bloodVigCanvas || bloodVigW !== w || bloodVigH !== h) {
    bloodVigW = w; bloodVigH = h;
    bloodVigCanvas = criarCanvas(w, h);
    const g = bloodVigCanvas.getContext('2d');
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, "rgba(160,0,0,0)");
    vg.addColorStop(1, "rgba(160,0,0,1)");
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
  }
  return bloodVigCanvas;
}
function desenharAtmosferaMenu(now, cW, cH) {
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
  ctx.drawImage(menuGradeCanvas, 0, 0);

  // feixes de luz atravessando a copa das árvores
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



// Helper para desenhar qualquer polígono (triângulo, quadrado, pentágono, hexágono, etc.)
function desenharPoligono(ctxRef, x, y, r, lados, rot = 0) {
  ctxRef.beginPath();
  for (let i = 0; i < lados; i++) {
    const a = rot + (Math.PI * 2 / lados) * i;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctxRef.moveTo(px, py);
    else ctxRef.lineTo(px, py);
  }
  ctxRef.closePath();
}
// 🐆 Sprite do corpo da onça (pré-renderizado)
const jaguarBodyCanvas = document.createElement('canvas');
jaguarBodyCanvas.width = 128;
jaguarBodyCanvas.height = 128;
{
  const jCtx = jaguarBodyCanvas.getContext('2d');
  const r = 64;
  const grad = jCtx.createRadialGradient(64 - r * 0.2, 64 - r * 0.2, r * 0.1, 64, 64, r);
  grad.addColorStop(0, "#f1c40f");
  grad.addColorStop(1, "#d3a625");
  jCtx.fillStyle = grad;
  jCtx.beginPath();
  jCtx.arc(64, 64, r, 0, Math.PI * 2);
  jCtx.fill();
}

// Cache do fundo estático do minimapa
const MINIMAP_SIZE = 150;
const minimapBgCanvas = document.createElement('canvas');
minimapBgCanvas.width = MINIMAP_SIZE;
minimapBgCanvas.height = MINIMAP_SIZE;
const minimapBgCtx = minimapBgCanvas.getContext('2d');
let minimapCacheKey = "";
// Seed estável por entidade (impede manchas/listras de piscarem quando o animal anda)
function seedEstavel(ent) {
  if (ent._sd !== undefined) return ent._sd;
  const str = String(ent.id || "");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  ent._sd = Math.abs(h) || Math.floor((ent.r || 12) * 97);
  return ent._sd;
}

// ⛰️ MONTANHAS ENFEITADAS (geometria poligonal + platôs + rachaduras, musgo e pedregulhos em cache leve)
const montanhaGeoCache = new Map();

function gerarAneisMontanha(m, raioFator, lados, offX, offY, seedBase, jag) {
  const pts = [];
  for (let i = 0; i < lados; i++) {
    const a = (Math.PI * 2 / lados) * i;
    const r = m.r * raioFator * (1 + (rndSeed(seedBase + i * 3.7) - 0.5) * jag);
    pts.push([m.x + offX + Math.cos(a) * r, m.y + offY + Math.sin(a) * r]);
  }
  return pts;
}

function obterGeometriaMontanha(m) {
  const key = `${Math.round(m.x)}|${Math.round(m.y)}|${Math.round(m.r)}`;
  let geo = montanhaGeoCache.get(key);
  if (geo) return geo;

  const sd = Math.abs(Math.floor(m.x * 0.013 + m.y * 0.017)) + 11;
  const plat0 = gerarAneisMontanha(m, 1.00, 56, 0, 0, sd + 100, 0.055);
  const plat1 = gerarAneisMontanha(m, 0.78, 42, -m.r * 0.025, -m.r * 0.025, sd + 300, 0.08);
  const plat2 = gerarAneisMontanha(m, 0.54, 30, -m.r * 0.05, -m.r * 0.055, sd + 500, 0.11);
  const plat3 = gerarAneisMontanha(m, 0.28, 20, -m.r * 0.07, -m.r * 0.08, sd + 700, 0.14);

  const props = [];
  for (let i = 0; i < 95; i++) {
    const a = rndSeed(sd + i * 11 + 1) * Math.PI * 2;
    const distNorm = Math.sqrt(rndSeed(sd + i * 11 + 2)); // distribuição uniforme na área
    const d = m.r * (0.12 + distNorm * 0.83);
    const wx = m.x + Math.cos(a) * d;
    const wy = m.y + Math.sin(a) * d;
    const v = rndSeed(sd + i * 11 + 3);
    let kind = "boulder";
    if (d > m.r * 0.62 && v < 0.38) kind = "moss";
    else if (d > m.r * 0.74 && v < 0.52) kind = "shrub";
    else if (v < 0.72) kind = "crack";
    else if (v < 0.84) kind = "ridge";
    props.push({
      x: wx, y: wy, kind,
      ang: rndSeed(sd + i * 11 + 4) * Math.PI * 2,
      sz: 12 + rndSeed(sd + i * 11 + 5) * 24,
      sd: sd + i * 17
    });
  }

  geo = { plat0, plat1, plat2, plat3, props };
  montanhaGeoCache.set(key, geo);
  return geo;
}

function tracarPoligonoPts(pts, cLeft, cTop, offX = 0, offY = 0) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = pts[i][0] - cLeft + offX;
    const py = pts[i][1] - cTop + offY;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function desenharMontanha(m, cLeft, cTop, cWidth, cHeight) {
  if (m.x + m.r + 120 < cLeft || m.x - m.r - 120 > cLeft + cWidth ||
      m.y + m.r + 120 < cTop || m.y - m.r - 120 > cTop + cHeight) return;

  const geo = obterGeometriaMontanha(m);
  const base = m.color || MOUNTAIN_COLOR;

  // Sombra projetada da montanha na grama
  tracarPoligonoPts(geo.plat0, cLeft, cTop, 28, 32);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fill();

  // Camada 0 (base rochosa e penhasco externo)
  tracarPoligonoPts(geo.plat0, cLeft, cTop);
  ctx.fillStyle = ajustarCor(base, -0.14);
  ctx.fill();
  ctx.strokeStyle = ajustarCor(base, -0.35);
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.stroke();

  // 3 platôs de elevação com sombra de degrau
  const camadas = [
    { pts: geo.plat1, cor: base, borda: ajustarCor(base, -0.26), off: 12 },
    { pts: geo.plat2, cor: ajustarCor(base, 0.12), borda: ajustarCor(base, -0.18), off: 10 },
    { pts: geo.plat3, cor: ajustarCor(base, 0.24), borda: ajustarCor(base, -0.08), off: 8 }
  ];
  for (let c = 0; c < camadas.length; c++) {
    const cam = camadas[c];
    tracarPoligonoPts(cam.pts, cLeft, cTop, cam.off, cam.off * 1.15);
    ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
    ctx.fill();

    tracarPoligonoPts(cam.pts, cLeft, cTop);
    ctx.fillStyle = cam.cor;
    ctx.fill();
    ctx.strokeStyle = cam.borda;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // Enfeites na superfície (só os que estão visíveis na tela)
  for (let i = 0; i < geo.props.length; i++) {
    const p = geo.props[i];
    if (p.x < cLeft - 80 || p.x > cLeft + cWidth + 80 ||
        p.y < cTop - 80 || p.y > cTop + cHeight + 80) continue;
    const rx = p.x - cLeft;
    const ry = p.y - cTop;

    if (p.kind === "moss") {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(p.ang);
      ctx.fillStyle = "rgba(74, 118, 68, 0.55)";
      ctx.beginPath();
      ctx.ellipse(0, 0, p.sz * 0.85, p.sz * 0.52, 0, 0, Math.PI * 2);
      ctx.ellipse(p.sz * 0.45, p.sz * 0.2, p.sz * 0.45, p.sz * 0.35, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(116, 158, 92, 0.35)";
      ctx.beginPath();
      ctx.ellipse(-p.sz * 0.2, -p.sz * 0.1, p.sz * 0.4, p.sz * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.kind === "crack") {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(p.ang);
      const l = p.sz * 1.5;
      ctx.strokeStyle = "rgba(20, 22, 26, 0.55)";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-l * 0.5, 0);
      ctx.lineTo(-l * 0.1, -l * 0.18);
      ctx.lineTo(l * 0.22, l * 0.12);
      ctx.lineTo(l * 0.55, -l * 0.06);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-l * 0.5, 1.5);
      ctx.lineTo(-l * 0.1, -l * 0.18 + 1.5);
      ctx.lineTo(l * 0.22, l * 0.12 + 1.5);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === "ridge") {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(p.ang);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.sz, 0);
      ctx.quadraticCurveTo(0, -p.sz * 0.3, p.sz, 0);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === "shrub") {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.beginPath(); ctx.ellipse(2, 4, p.sz * 0.45, p.sz * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3f5f3c";
      ctx.strokeStyle = "#263b24";
      ctx.lineWidth = 1.5;
      desenharPoligono(ctx, 0, 0, p.sz * 0.42, 7, p.ang);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      // Pedregulho decorativo facetado (não minerável, bem distinto das pedras de minério)
      const rr = p.sz * 0.42;
      desenharSombraSuave(rx + 3, ry + 5, rr * 2.5, rr * 1.2, 0.65);
      ctx.fillStyle = ajustarCor(base, -0.04);
      ctx.strokeStyle = ajustarCor(base, -0.32);
      ctx.lineWidth = 1.6;
      desenharPoligono(ctx, rx, ry, rr, 6, p.ang);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.13)";
      desenharPoligono(ctx, rx - rr * 0.18, ry - rr * 0.18, rr * 0.55, 4, p.ang);
      ctx.fill();
    }
  }
}
function desenharCoracao(ctxRef, x, y, now = Date.now()) {
  const pulse = 1 + Math.sin(now * 0.01) * 0.12;
  ctxRef.save();
  ctxRef.translate(x, y + Math.sin(now * 0.005) * 3);
  ctxRef.scale(pulse, pulse);
  ctxRef.fillStyle = "#ff4d88";
  ctxRef.strokeStyle = "#880e4f";
  ctxRef.lineWidth = 1.5;
  ctxRef.beginPath();
  ctxRef.moveTo(0, 5);
  ctxRef.bezierCurveTo(-9, -2, -9, -9, 0, -4);
  ctxRef.bezierCurveTo(9, -9, 9, -2, 0, 5);
  ctxRef.fill();
  ctxRef.stroke();
  ctxRef.restore();
}

function desenharPalmeira(rx, ry, res, now) {
  const fase = res.stage ?? 2;
  const esc = fase === 0 ? 0.56 : (fase === 1 ? 0.78 : 1);
  if (esc !== 1) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(esc, esc);
    ctx.translate(-rx, -ry);
  }
  const baseTrunkX = rx;
  const baseTrunkY = ry + 35;
  const topTrunkX = rx;
  const topTrunkY = ry - 15;

  // 0. Sombra suave da palmeira (copa projetada + base do tronco)
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  ctx.beginPath();
  ctx.ellipse(baseTrunkX + 14, baseTrunkY + 6, 28, 12, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(baseTrunkX + 2, baseTrunkY + 2, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  
  // 1. Tronco com textura de gomos/anéis de coqueiro
  ctx.fillStyle = "#5d4037";
  ctx.beginPath();
  ctx.ellipse(baseTrunkX, baseTrunkY, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#795548";
  ctx.beginPath();
  ctx.moveTo(topTrunkX - 6, topTrunkY);
  ctx.lineTo(topTrunkX + 6, topTrunkY);
  ctx.lineTo(baseTrunkX + 9, baseTrunkY);
  ctx.lineTo(baseTrunkX - 9, baseTrunkY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#4e342e";
  ctx.lineWidth = 1.8;
  for (let g = 1; g <= 4; g++) {
    const gy = topTrunkY + (baseTrunkY - topTrunkY) * (g / 5);
    const gw = 6 + g * 0.7;
    ctx.beginPath();
    ctx.moveTo(baseTrunkX - gw, gy);
    ctx.lineTo(baseTrunkX + gw, gy);
    ctx.stroke();
  }

  // 2. Copa de folhas pinadas detalhadas
  const numFronds = 5;
  for (let i = 0; i < numFronds; i++) {
    ctx.save();
    ctx.translate(topTrunkX, topTrunkY);
    const angle = (Math.PI * 2 / numFronds) * i + Math.sin(now / 600 + i) * 0.08;
    ctx.rotate(angle);

    ctx.strokeStyle = "#1b5e20";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(20, -5, 45, 0);
    ctx.stroke();

    ctx.strokeStyle = "#2ecc71";
    ctx.lineWidth = 2.5;
    for (let j = 6; j < 45; j += 4) {
      const leafLength = 6 + Math.sin((j / 45) * Math.PI) * 11;
      ctx.beginPath();
      ctx.moveTo(j, -1);
      ctx.lineTo(j - 2, -leafLength);
      ctx.moveTo(j, 1);
      ctx.lineTo(j - 2, leafLength);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Cacho de cocos no miolo central (só aparece depois de crescer)
  if (fase >= 1) {
    ctx.fillStyle = "#a1887f";
    ctx.strokeStyle = "#5d4037";
    ctx.lineWidth = 1.5;
    const cocos = [{ x: -5, y: -2 }, { x: 4, y: -4 }, { x: 0, y: 5 }];
    for (let i = 0; i < cocos.length; i++) {
      const c = cocos[i];
      ctx.beginPath();
      ctx.arc(topTrunkX + c.x, topTrunkY + c.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  if (esc !== 1) ctx.restore();

  // Barra de vida se sofrer dano
  const hpPct = res.hp / res.maxHp;
  if (hpPct < 1) {
    const barW = 35;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(rx - barW / 2, ry - 80 * esc, barW, 5);
    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(rx - barW / 2, ry - 80 * esc, barW * hpPct, 5);
  }
}

function desenharFogueira(rx, ry, res, now) {
  desenharSombraSuave(rx + 4, ry + 8, 74, 28, 0.7);

  ctx.save();
  ctx.translate(rx, ry);
  desenharFogueiraTroncos(ctx);
  ctx.restore();

  // Chama fluida: três gotas sobrepostas balançando em ondas senoidais
  const pulo = 3.5 + Math.sin(now * 0.018 + res.x) * 2.2 + Math.cos(now * 0.031 + res.y) * 1.3;
  const bal = Math.sin(now * 0.006 + res.x) * 3 + Math.sin(now * 0.013 + res.y) * 1.5;

  // halo quente no chão
  const aHalo = ctx.globalAlpha;
  ctx.globalAlpha = aHalo * (state.isDay ? 0.35 : 0.6) * flickerFogo(now, res.x, res.y);
  ctx.drawImage(warmGlowCanvas, rx - 46, ry - 46, 92, 92);
  ctx.globalAlpha = aHalo;

  desenharGotaChama(rx, ry + 2, 15 + pulo * 0.5, 30 + pulo * 2.4, bal, "#e65100");
  desenharGotaChama(rx + bal * 0.2, ry + 2, 11 + pulo * 0.4, 24 + pulo * 1.9, bal * 0.8, "#ff9800");
  desenharGotaChama(rx + bal * 0.3, ry + 2, 6.5 + pulo * 0.25, 15 + pulo * 1.2, bal * 0.6, "#ffe082");

  if (!state.isDay) {
    // Brasas redondas subindo e sumindo (fade), cada uma com seu ciclo
    const n = isLowPerf ? 4 : 8;
    const aOld = ctx.globalAlpha;
    for (let j = 0; j < n; j++) {
      const ciclo = 1400 + (j % 3) * 350;
      const t = ((now + j * 437 + res.x * 3) % ciclo) / ciclo;
      const sd = rndSeed(res.x * 0.01 + j * 7.1);
      const bx = rx + (sd - 0.5) * 20 + Math.sin(t * 6 + j) * (6 + t * 10);
      const by = ry - 10 - t * (46 + sd * 30);
      const sz = (3.4 - 2.4 * t) * (0.7 + sd * 0.6) * 2.4;
      ctx.globalAlpha = aOld * Math.pow(1 - t, 1.4);
      ctx.drawImage(emberSprite, bx - sz, by - sz, sz * 2, sz * 2);
    }
    ctx.globalAlpha = aOld;
  } else if (!isLowPerf) {
    // De dia: fios de fumaça cinza subindo devagar
    const aOld = ctx.globalAlpha;
    for (let k = 0; k < 3; k++) {
      const t = ((now * 0.00028 + k / 3 + res.x * 0.001) % 1);
      const sz = 12 + t * 26;
      ctx.globalAlpha = aOld * (1 - t) * 0.5;
      ctx.drawImage(smokeSprite, rx + Math.sin(t * 5 + k) * 8 + t * 6 - sz / 2, ry - 30 - t * 58 - sz / 2, sz, sz);
    }
    ctx.globalAlpha = aOld;
  }

  const maxHp = res.maxHp || 420;
  if (res.hp < maxHp) {
    const barW = 34, barH = 5;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(rx - barW / 2, ry - 32, barW, barH);
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(rx - barW / 2, ry - 32, (res.hp / maxHp) * barW, barH);
  }
}

function desenharCerca(rx, ry, res) {
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(res.angle || 0);

  desenharCercaCorpo(ctx, res.maxHp ? Math.max(0, 1 - res.hp / res.maxHp) : 0);

  if (res.hp < res.maxHp) {
    ctx.rotate(-(res.angle || 0));
    const barW = 34, barH = 5;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(-barW / 2, -35, barW, barH);
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-barW / 2, -35, (res.hp / res.maxHp) * barW, barH);
  }
  ctx.restore();
}

function desenharPortao(rx, ry, res) {
  const aberto = podeAtravessarPortao(res) && Math.hypot(player.x - res.x, player.y - res.y) < 80;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(res.angle || 0);

  desenharPortaoCorpo(ctx, aberto);

  if (res.hp < res.maxHp) {
    ctx.rotate(-(res.angle || 0));
    const barW = 34, barH = 5;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(-barW / 2, -30, barW, barH);
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-barW / 2, -30, (res.hp / res.maxHp) * barW, barH);
  }
  ctx.restore();
}

function desenharArvore(rx, ry, obj, now = Date.now()) {
  const grande = Boolean(obj.grande || obj.color === "#1b5e20"); // árvore grande = pinheiro/estrela
  const seed = Math.abs(Math.floor(obj.x * 3 + obj.y * 7));
  const fase = obj.stage ?? 2;
  const esc = fase === 0 ? 0.56 : (fase === 1 ? 0.78 : 1);
  if (esc !== 1) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(esc, esc);
    ctx.translate(-rx, -ry);
  }

  // Sombra suave projetada (tronco + copa), levemente deslocada pelo sol
  desenharSombraSuave(rx + obj.r * 0.3, ry + 32, obj.r * 2.1, obj.r * 0.8, 0.95);

  // Tronco com contorno e textura de casca
  ctx.fillStyle = "#8b5a2b";
  ctx.strokeStyle = "#5d4037";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rx - 8, ry + 10, 16, 30, 4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#6d4c41";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rx - 2, ry + 16);
  ctx.lineTo(rx - 2, ry + 36);
  ctx.moveTo(rx + 3, ry + 20);
  ctx.lineTo(rx + 3, ry + 34);
  ctx.stroke();

  // Copa: silhueta orgânica recortada (sem círculo) balançando com o vento
  const copa = obterCopa(obj.color, obj.r, seed % 4, grande);
  const piv = obj.r * 0.9;
  const balanco = (Math.sin(now * 0.0014 + obj.x * 0.013) * 0.022 + Math.sin(now * 0.0037 + obj.y * 0.01) * 0.010) * (grande ? 0.6 : 1);
  ctx.save();
  ctx.translate(rx, ry + piv);
  ctx.rotate(balanco);
  ctx.drawImage(copa.canvas, -copa.S / 2, -copa.S / 2 - piv, copa.S, copa.S);
  if (obj.hasFlowers) {
    const coresF = ["#ff7eb6", "#ffd54f", "#ffffff", "#ff5252"];
    for (let f = 0; f < 7; f++) {
      const a = rndSeed(seed + f * 9) * Math.PI * 2;
      const d = obj.r * (0.25 + rndSeed(seed + f * 13) * 0.55);
      const fx = Math.cos(a) * d, fy = Math.sin(a) * d * 0.9 - piv;
      ctx.fillStyle = coresF[(seed + f) % coresF.length];
      ctx.beginPath(); ctx.arc(fx, fy, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f1c40f";
      ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (obj.hasHive) {
    const hx = obj.r * 0.48, hy = obj.r * 0.18 - piv;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = "#5d4037"; ctx.fillRect(-1.5, -14, 3, 7);
    ctx.fillStyle = "#f39c12"; ctx.strokeStyle = "#8e5100"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 12.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#b9770e"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(8, -4); ctx.moveTo(-9, 1); ctx.lineTo(9, 1); ctx.moveTo(-7, 6); ctx.lineTo(7, 6); ctx.stroke();
    ctx.fillStyle = "#3e2723";
    ctx.beginPath(); ctx.arc(0, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  if (obj.burning && obj.alive && now - (obj.burnStart || now) >= (obj.burnDuration || 10000)) {
    obj.burning = false;
  }
  if (obj.burning && obj.alive) {
    const bp = clamp01((now - (obj.burnStart || now)) / (obj.burnDuration || 10000));
    const f = Math.max(0.15, 1 - bp * 0.7);
    const bal = Math.sin(now * 0.008 + obj.x) * 4 * f;
    const aOld = ctx.globalAlpha;
    ctx.globalAlpha = aOld * 0.5 * f;
    ctx.drawImage(warmGlowCanvas, rx - 75 * f, ry - 75 * f, 150 * f, 150 * f);
    ctx.globalAlpha = aOld;
    desenharGotaChama(rx - 14 * f, ry + 12, 13 * f, 36 * f, bal, "#e65100");
    desenharGotaChama(rx + 14 * f, ry + 8, 12 * f, 32 * f, -bal, "#e65100");
    desenharGotaChama(rx, ry + 10, 16 * f, 44 * f, bal * 0.8, "#ff9800");
    desenharGotaChama(rx, ry + 10, 8 * f, 26 * f, bal * 0.5, "#ffe082");
  }
  if (esc !== 1) ctx.restore();

  // ❤️ VIDA DA ÁRVORE
  if (obj.hp < obj.maxHp) {
    const hpPct = obj.hp / obj.maxHp;
    const barW = 34;
    const barH = 5;
    const bx = rx - barW / 2;
    const by = ry - obj.r * esc - 14;

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(bx, by, barW, barH);

    ctx.fillStyle = obj.color;
    ctx.fillRect(bx, by, barW * hpPct, barH);
  }
}

function desenharZumbi(rx, ry, z, now) {
  ctx.save();
  ctx.translate(rx, ry);
  desenharSombraSuave(z.r * 0.18, z.r * 0.55, z.r * 2.5, z.r * 1.15, 0.85);

  if (z.hp < (z.maxHp || 150)) {
    const maxHpVal = z.maxHp || 150;
    const barW = z.r * 1.8;
    const barH = 5;
    const yBarra = -z.r - 12;

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-barW / 2, yBarra, barW, barH);

    const preenchimento = (z.hp / maxHpVal) * barW;
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-barW / 2, yBarra, preenchimento, barH);
  }

  ctx.rotate(z.angle || 0);
  
  if (z.type === "fire_boss" || z.mutation === "fire") {
    const aOld = ctx.globalAlpha;
    ctx.globalAlpha = aOld * (z.type === "fire_boss" ? 0.65 : 0.42);
    const szB = z.r * (z.type === "fire_boss" ? 4.4 : 3.2);
    ctx.drawImage(warmGlowCanvas, -szB / 2, -szB / 2, szB, szB);
    ctx.globalAlpha = aOld;
  }
  let bodyColor, armColor, handColor, eyeColor;
  if (z.type === "blood") {
    bodyColor = "#800000";
    armColor = "#a12222";
    handColor = "#5c1010";
    eyeColor = "#f1c40f";
  } else {
    bodyColor = state.isBloodMoon ? "#27ae60" : "#218c4d";
    armColor = "#2ecc71";
    handColor = "#1e824c";
    eyeColor = "#ffffff";
  }

  if (z.type === "bomber") {
    bodyColor = "#c0661a"; armColor = "#e67e22"; handColor = "#8a3b0b"; eyeColor = "#ffeb3b";
    if (z.fuse !== undefined && z.fuse >= 0 && Math.floor(now / 90) % 2 === 0) {
      bodyColor = "#ffffff"; armColor = "#ffe0b2";
    }
  } else if (z.type === "brute") {
    bodyColor = "#3f5b4a"; armColor = "#5f7f6b"; handColor = "#2b3f33"; eyeColor = "#ff5252";
  } else if (z.type === "runner") {
    bodyColor = "#8bab3a"; armColor = "#b5d44a"; handColor = "#6b8a24"; eyeColor = "#ffffff";
  }

  if (z.type === "runner" && z.mutation === "blue_dash") {
    bodyColor = "#3d85a8"; armColor = "#5ca8c9"; handColor = "#265c78"; eyeColor = "#e0f7fa";
  }
  if (z.type === "normal" && z.mutation === "radioactive") {
    bodyColor = "#388e3c"; armColor = "#76ff03"; handColor = "#2e7d32"; eyeColor = "#ccff90";
  }
  if (z.mutation === "fire") {
    bodyColor = "#e65100"; armColor = "#ff9100"; handColor = "#bf360c"; eyeColor = "#fff176";
  }
  if (z.type === "fire_boss") {
    bodyColor = "#4a1206"; armColor = "#ff6d00"; handColor = "#bf360c"; eyeColor = "#fff59d";
  }
  if (z.type === "brute" && z.mutation === "purple_titan") {
    bodyColor = "#6a1b9a"; armColor = "#8e24aa"; handColor = "#4a148c"; eyeColor = "#ea80fc";
  }
  if (z.bloodTint && z.type !== "blood") {
    const tingir = (hex, f) => {
      const rgb = corParaRGB(hex);
      if (!rgb) return hex;
      return `rgb(${Math.round(rgb[0] + (190 - rgb[0]) * f)},${Math.round(rgb[1] * (1 - f * 0.55))},${Math.round(rgb[2] * (1 - f * 0.55))})`;
    };
    bodyColor = tingir(bodyColor, 0.45);
    armColor = tingir(armColor, 0.40);
    handColor = tingir(handColor, 0.45);
    if (!z.mutation) eyeColor = "#ff5252";
  }
  if (z.isLeader) {
    eyeColor = "#ff1744";
  }
  if (z.isMad) {
    eyeColor = "#00ff66";
  }

  const sd = seedEstavel(z);
  if (!z.mutation && (z.type === "normal" || z.type === "runner")) {
    const tomVerde = ((sd % 5) - 2) * 0.045; // leve variação natural de verde (-9%..+9%)
    if (tomVerde !== 0) bodyColor = ajustarCor(bodyColor, tomVerde);
  }
  let clothesColor = null;
  if (z.clothesVariant > 0) {
    const coresRoupas = [
      null,
      "#4b3b8c", // jaqueta roxa
      "#962d2d", // camisa vermelha
      "#2d2d2d", // casaco escuro
      "#e67e22", // colete laranja
      "#d35400", // jaqueta ferrugem
      "#1abc9c", // camisa turquesa
      "#eceff1"  // jaleco branco
    ];
    clothesColor = coresRoupas[z.clothesVariant];
  }

  const semAcessorios = !clothesColor; // 50% dos zumbis vêm limpos, sem roupa nem acessório
  const temMochila = !semAcessorios && (sd % 5 === 0) && z.type !== "bomber" && z.type !== "brute";
  const chapVariant = semAcessorios ? -1 : (sd % 10);


  // Mochila nas costas (desenhada atrás do corpo)
  if (temMochila) {
    const corMochila = (sd % 2 === 0) ? "#5d4037" : "#455a64";
    ctx.fillStyle = corMochila;
    ctx.strokeStyle = "#212121";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-z.r - 5, -10, 10, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ajustarCor(corMochila, 0.18);
    ctx.fillRect(-z.r - 4, -7, 4, 14);
  }

  const swing = (z.attackProgress || 0) * 14;

  // Mãos gigantes + manga da roupa quando estiver vestido
  [1, -1].forEach(lado => {
    ctx.save();
    ctx.translate(z.r - 5 + swing, 13 * lado);
    if (clothesColor) {
      ctx.fillStyle = ajustarCor(clothesColor, -0.15);
      ctx.beginPath();
      ctx.arc(-4, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = armColor;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = handColor;
    ctx.beginPath();
    ctx.arc(3, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Corpo central
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = "#144d24";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, z.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (z.type === "spitter" || (z.type === "normal" && z.mutation === "radioactive")) {
    ctx.fillStyle = z.mutation === "radioactive" ? "rgba(118, 255, 3, 0.72)" : "rgba(46, 204, 113, 0.4)";
    ctx.beginPath();
    ctx.arc(0, 0, z.r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mutação radioativa bem visível atrás do corpo (principalmente no Cuspidor com dardo)
  if (z.mutation === "radioactive") {
    const aOld = ctx.globalAlpha;
    ctx.globalAlpha = aOld * (0.28 + 0.14 * Math.sin(now * 0.008 + sd));
    ctx.fillStyle = "#76ff03";
    ctx.beginPath(); ctx.arc(0, 0, z.r * (z.hasDart ? 1.55 : 1.35), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = aOld;
  }

  if (clothesColor) {
    ctx.fillStyle = clothesColor;
    ctx.beginPath();
    ctx.arc(-z.r * 0.28, 0, z.r * 0.85, -Math.PI * 0.52, Math.PI * 0.52, true);
    ctx.fill();
  }

  if (z.type === "bomber") {
    ctx.save();
    if (z.mutation === "toxic") {
      [-1, 1].forEach(lado => {
        ctx.fillStyle = "#388e3c";
        ctx.fillRect(-7, lado * 9 - 5, 14, 10);
        ctx.fillStyle = "#76ff03";
        ctx.fillRect(-4, lado * 9 - 2, 8, 4);
      });
    } else {
      [-1, 0, 1].forEach(i => {
        ctx.fillStyle = "#c0392b";
        ctx.fillRect(-6, i * 9 - 4, 12, 8);
        ctx.fillStyle = "#f1c40f";
        ctx.fillRect(-6, i * 9 - 1, 12, 2);
      });
    }
    ctx.restore();
    ctx.strokeStyle = "#8d6e63";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-z.r * 0.2, 0); ctx.lineTo(-z.r * 0.2, -z.r - 6); ctx.stroke();
    ctx.fillStyle = (Math.floor(now / 100) % 2 === 0)
      ? (z.mutation === "toxic" ? "#76ff03" : "#ffeb3b")
      : "#ff5722";
    ctx.beginPath(); ctx.arc(-z.r * 0.2, -z.r - 7, 3 + (z.fuse >= 0 ? 2 : 0), 0, Math.PI * 2); ctx.fill();
  } else if (z.type === "brute") {
    const isTitan = z.mutation === "purple_titan";
    [1, -1].forEach(lado => {
      ctx.fillStyle = isTitan ? "#4a148c" : "#78909c";
      ctx.beginPath(); ctx.arc(2, lado * z.r * 0.85, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isTitan ? "#ce93d8" : "#cfd8dc";
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(2 + k * 6, lado * (z.r * 0.85 + 8));
        ctx.lineTo(2 + k * 6 - 3, lado * (z.r * 0.85 + 2));
        ctx.lineTo(2 + k * 6 + 3, lado * (z.r * 0.85 + 2));
        ctx.fill();
      }
    });
    ctx.strokeStyle = isTitan ? "#ba68c8" : "#90a4ae";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, z.r * 0.6, -1.0, 1.0); ctx.stroke();
  } else if (z.type === "runner") {
    if (z.mutation === "blue_dash" && z.dashState === "charging") {
      ctx.strokeStyle = "rgba(0, 229, 255, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, z.r + 5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = (z.mutation === "blue_dash")
      ? (z.dashState === "dashing" ? "rgba(0, 229, 255, 0.85)" : "rgba(100, 210, 255, 0.5)")
      : "rgba(220,255,120,0.45)";
    ctx.lineWidth = (z.mutation === "blue_dash" && z.dashState === "dashing") ? 3.5 : 2;
    [-8, 0, 8].forEach(oy => {
      ctx.beginPath(); ctx.moveTo(-z.r - 4, oy); ctx.lineTo(-z.r - 16, oy); ctx.stroke();
    });
  }

  // Marcas e arranhões sutis únicos de cada zumbi
  const tipoMarca = sd % 4;
  ctx.strokeStyle = "rgba(10, 30, 15, 0.38)";
  ctx.lineCap = "round";
  if (tipoMarca === 0) {
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-z.r * 0.35, -z.r * 0.3); ctx.lineTo(-z.r * 0.08, -z.r * 0.5); ctx.stroke();
  } else if (tipoMarca === 1) {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-z.r * 0.42, 2); ctx.lineTo(-z.r * 0.12, 6);
    ctx.moveTo(-z.r * 0.45, -2); ctx.lineTo(-z.r * 0.15, 2);
    ctx.stroke();
  } else if (tipoMarca === 2) {
    ctx.fillStyle = "rgba(15, 45, 22, 0.25)";
    ctx.beginPath(); ctx.arc(-z.r * 0.25, z.r * 0.22, 4.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-z.r * 0.32, -5); ctx.lineTo(-z.r * 0.12, 1);
    ctx.moveTo(-z.r * 0.12, -5); ctx.lineTo(-z.r * 0.32, 1);
    ctx.stroke();
  }

  if (z.isLeader) {
    ctx.fillStyle = "#f1c40f";
    ctx.strokeStyle = "#7f0000";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -9); ctx.lineTo(-10, -5); ctx.lineTo(-4, 0); ctx.lineTo(-10, 5); ctx.lineTo(-4, 9);
    ctx.lineTo(3, 6); ctx.lineTo(3, -6); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Acessórios na nuca/topo (desenhados ANTES dos olhos para nunca tampá-los!)
  if (!z.isLeader && z.type !== "bomber" && z.type !== "fire_boss") {
    if (chapVariant === 0) {
      // Capacete de obra amarelo recuado
      ctx.fillStyle = "#f1c40f"; ctx.strokeStyle = "#9a7d0a"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(-5, 0, z.r * 0.55, z.r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(-8, -2.5, 8, 5);
    } else if (chapVariant === 1) {
      // Boné (aba curta atrás dos olhos)
      const corBone = ["#2c3e50", "#c0392b", "#2980b9", "#27ae60"][sd % 4];
      ctx.fillStyle = corBone; ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-6, 0, z.r * 0.50, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (chapVariant === 2) {
      // Bandana atrás
      const corBand = (sd % 2 === 0) ? "#e74c3c" : "#2c3e50";
      ctx.fillStyle = corBand; ctx.strokeStyle = "#111"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(-2, 0, z.r * 0.78, Math.PI * 0.65, Math.PI * 1.35); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-z.r * 0.85, -2); ctx.lineTo(-z.r - 7, -6); ctx.lineTo(-z.r - 4, 0); ctx.lineTo(-z.r - 7, 6); ctx.lineTo(-z.r * 0.85, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (chapVariant === 3) {
      // Gorro
      const corGorro = (sd % 2 === 0) ? "#8e44ad" : "#16a085";
      ctx.fillStyle = corGorro; ctx.strokeStyle = "#1b1b1b"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-6, 0, z.r * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ajustarCor(corGorro, 0.35);
      ctx.beginPath(); ctx.arc(-z.r * 0.72, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  // Rosto e pupilas (SEMPRE visíveis por cima de tudo, com variação sutil nos olhos)
  const eyeR = z.isLeader ? 3.6 : (2.7 + (sd % 3) * 0.25);
  const eyeBg = (!z.mutation && !z.isLeader && !z.isMad && z.type === "normal" && sd % 7 === 0) ? "#e8f5e9" : eyeColor;
  const pupilaNatural = ["#ff0000", "#e65100", "#d50000", "#ff8f00", "#b71c1c"][sd % 5];
  if (z.mutation === "purple_titan" || z.isMad || z.mutation === "radioactive") {
    ctx.fillStyle = z.mutation === "purple_titan" ? "rgba(234, 128, 252, 0.36)" : "rgba(118, 255, 3, 0.36)";
    ctx.beginPath();
    ctx.arc(z.r * 0.4, -6, eyeR * 2.1, 0, Math.PI * 2);
    ctx.arc(z.r * 0.4, 6, eyeR * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = eyeBg;
  ctx.beginPath();
  ctx.arc(z.r * 0.4, -6, eyeR, 0, Math.PI * 2);
  ctx.arc(z.r * 0.4, 6, eyeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = z.isMad ? "#006622" : (z.isLeader ? "#3d0000" : pupilaNatural);
  ctx.beginPath();
  ctx.arc(z.r * 0.4 + 1, -6, 1.2, 0, Math.PI * 2);
  ctx.arc(z.r * 0.4 + 1, 6, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Zarabatana só nos Cuspidores que atiram dardo (com brilho bem forte se for mutante!)
  if (z.type === "spitter" && z.hasDart) {
    ctx.fillStyle = z.mutation === "radioactive" ? "#2e5c1b" : "#4e342e";
    ctx.strokeStyle = z.mutation === "radioactive" ? "#76ff03" : "#1b120e";
    ctx.lineWidth = z.mutation === "radioactive" ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.roundRect(z.r * 0.55, -2.5, 16, 5, 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = z.mutation === "radioactive" ? "#ccff90" : "#2ecc71";
    ctx.beginPath();
    ctx.arc(z.r * 0.55 + 15.5, 0, z.mutation === "radioactive" ? 3.1 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (z.type === "fire_boss") {
    for (let k = 0; k < 5; k++) {
      const ang = (Math.PI * 2 / 5) * k + now * 0.004;
      const fx = Math.cos(ang) * (z.r * 0.65);
      const fy = Math.sin(ang) * (z.r * 0.65);
      ctx.fillStyle = k % 2 === 0 ? "#ff6d00" : "#ffd54f";
      ctx.beginPath(); ctx.arc(fx, fy, 6.5 + Math.sin(now * 0.02 + k) * 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();
}

function desenharCoelho(rx, ry, a, now) {
  const g = a.genes || { b: "#9c7a65", s: "#dfc8b4", pt: 0, f1: 0, f2: 0, ey: "#1c1c1c", sz: 1 };
  const sd = seedEstavel(a);
  ctx.save();
  ctx.translate(rx, ry);

  if (a.hp < a.maxHp) {
    const barW = 30, barH = 5;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-barW / 2, -a.r - 17, barW, barH);
    ctx.fillStyle = "#90ee90";
    ctx.fillRect(-barW / 2, -a.r - 17, (a.hp / a.maxHp) * barW, barH);
  }
  const emNamoro = Boolean(a.love) || (a.loveUntil > now);
  if (emNamoro) desenharCoracao(ctx, 0, -24, now);

  const esc = (a.isBaby ? 0.62 : 1) * (g.sz || 1);
  if (esc !== 1) ctx.scale(esc, esc);

  const t = now * 0.001 + (sd % 13);
  const aleijado = Boolean(a.crippled);
  const cavando = Boolean(a.digging);

  // Sombra suave no chão
  desenharSombraSuave(-1, 3.5, 34, 24, 0.72);

  ctx.rotate(a.angle);

  const salto = aleijado ? Math.sin(t * 5) * 0.5 : (a.run ? Math.abs(Math.sin(t * 13)) * 2.5 : 0);
  ctx.translate(salto * 0.35, 0);

  const pelo = aleijado ? ajustarCor(g.b, -0.18) : g.b;
  const peloSec = aleijado ? ajustarCor(g.s, -0.15) : g.s;
  const peloClaro = ajustarCor(pelo, 0.18);
  const contorno = ajustarCor(pelo, -0.52);

  // Patinhas dianteiras e traseiras
  const digL = cavando ? Math.sin(t * 22) * 3.8 : 0;
  const digR = cavando ? -Math.sin(t * 22) * 3.8 : 0;
  const step = a.run && !aleijado ? Math.sin(t * 13) * 2.1 : 0;
  ctx.fillStyle = g.pt === 1 ? peloSec : peloClaro;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.6;
  [
    { x: 11.5 + step + digL, y: -6.8, r: 3.3 },
    { x: 11.5 - step + digR, y: 6.8, r: 3.3 },
    { x: -8.5 - step * 0.7, y: -11.5, r: 2.9 },
    { x: -8.5 + step * 0.7, y: 11.5, r: 2.9 }
  ].forEach(pt => {
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, pt.r * 1.15, pt.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  });

  // Rabo (3 estilos genéticos: 0 pompom clássico, 1 pompom fofo grande, 2 bicolor)
  if (g.f2 === 1) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-15.5, 0, 5.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = peloSec;
    ctx.beginPath(); ctx.arc(-14.5, -2.2, 2.6, 0, Math.PI * 2); ctx.arc(-14.5, 2.2, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (g.f2 === 2) {
    ctx.fillStyle = peloSec;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-15.5, 0, 5.2, 3.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fafafa";
    ctx.beginPath(); ctx.arc(-18.2, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = "#fafafa";
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-15, 0, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Corpo gordinho com recorte para padrões híbridos
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-2, 0, 14.8, 12.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = pelo;
  ctx.fill();
  ctx.clip();

  // Sombra suave inferior e brilho de dorso
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.beginPath(); ctx.ellipse(-2, 4, 15, 11, 0, 0, Math.PI * 2); ctx.fill();

  if (g.pt === 0) {
    ctx.fillStyle = peloClaro;
    ctx.beginPath(); ctx.ellipse(-3, -1, 9.2, 7.6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 1) {
    // Himalaia / Siamês: sela suave e pontas contrastantes
    ctx.fillStyle = peloClaro;
    ctx.beginPath(); ctx.ellipse(-2.5, 0, 9.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 2) {
    // Malhado: manchas orgânicas usando seedEstavel
    ctx.fillStyle = peloSec;
    for (let m = 0; m < 3; m++) {
      const mx = -9 + rndSeed(sd + m * 5 + 1) * 14;
      const my = -8 + rndSeed(sd + m * 5 + 2) * 16;
      const mr = 4.2 + rndSeed(sd + m * 5 + 3) * 4.2;
      ctx.beginPath(); ctx.ellipse(mx, my, mr, mr * 0.78, rndSeed(sd + m) * 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (g.pt === 3) {
    // Faixa dorsal + colarinho estilo Holandês
    ctx.fillStyle = peloSec;
    ctx.fillRect(3, -13, 7, 26);
    ctx.beginPath(); ctx.ellipse(-4, 0, 12, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Salpicado / pintadinho
    ctx.fillStyle = peloSec;
    for (let m = 0; m < 7; m++) {
      const mx = -12 + rndSeed(sd + m * 3 + 1) * 18;
      const my = -9 + rndSeed(sd + m * 3 + 2) * 18;
      ctx.beginPath(); ctx.arc(mx, my, 1.8 + rndSeed(sd + m) * 1.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  ctx.strokeStyle = contorno;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(-2, 0, 14.8, 12.8, 0, 0, Math.PI * 2); ctx.stroke();

  // Cabeça arredondada com bochechas fofas
  ctx.fillStyle = pelo;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 2.1;
  ctx.beginPath(); ctx.arc(8.5, 0, 8.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Bochechas fofas / focinho claro
  ctx.fillStyle = g.pt === 1 ? peloSec : peloClaro;
  ctx.beginPath(); ctx.ellipse(12.2, 0, 4.4, 5.8, 0, 0, Math.PI * 2); ctx.fill();
  if (g.pt === 2 || g.pt === 3) {
    ctx.fillStyle = peloSec;
    ctx.beginPath(); ctx.arc(7.5, -5.2, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  // Olhos expressivos (herda cor do olho ou fica rosado no namoro)
  ctx.fillStyle = emNamoro ? "#ff66a3" : (g.ey || "#1c1c1c");
  ctx.beginPath(); ctx.arc(11.6, -4.3, 2.1, 0, Math.PI * 2); ctx.arc(11.6, 4.3, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(12.3, -4.8, 0.8, 0, Math.PI * 2); ctx.arc(12.3, 3.8, 0.8, 0, Math.PI * 2); ctx.fill();

  // Narizinho + bigodinhos discretos
  ctx.fillStyle = g.pt === 1 ? ajustarCor(peloSec, -0.25) : "#f48fb1";
  ctx.beginPath(); ctx.ellipse(16.7, 0, 2.0, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(15.2, -2.5); ctx.lineTo(17.8, -6.2);
  ctx.moveTo(15.2, 2.5); ctx.lineTo(17.8, 6.2);
  ctx.stroke();

  // 4 estilos genéticos de orelha (f1: 0 média, 1 longa, 2 caída Lop, 3 curtinha)
  const earTilt = (a.run || aleijado) ? 0.16 : 0.40;
  const earLen = g.f1 === 1 ? 10.2 : g.f1 === 3 ? 6.0 : 8.2;
  const earW = g.f1 === 3 ? 3.8 : 3.2;
  [-1, 1].forEach(lado => {
    ctx.save();
    if (g.f1 === 2) {
      // Orelha caída (Lop) pendente para os lados
      ctx.translate(6.2, lado * 6.5);
      ctx.rotate(lado * (1.28 + Math.sin(t * 4) * 0.05));
      ctx.fillStyle = g.pt === 3 ? peloSec : pelo;
      ctx.strokeStyle = contorno;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(3.5, 0, 6.5, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f4b6c2";
      ctx.beginPath(); ctx.ellipse(3.2, 0, 4.0, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.translate(5.5, lado * 3.8);
      ctx.rotate(-lado * earTilt);
      ctx.fillStyle = pelo;
      ctx.strokeStyle = contorno;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(-earLen * 0.78, 0, earLen, earW, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (g.pt === 1 || g.pt === 3) {
        ctx.fillStyle = peloSec;
        ctx.beginPath(); ctx.ellipse(-earLen * 1.32, 0, earLen * 0.42, earW * 0.78, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#f4b6c2";
      ctx.beginPath(); ctx.ellipse(-earLen * 0.75, 0, earLen * 0.62, earW * 0.48, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  });

  if (aleijado) {
    ctx.fillStyle = "#b71c1c";
    ctx.beginPath(); ctx.ellipse(-4, 6.5, 3.8, 2.4, 0.35, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
function desenharPassaro(rx, ry, b, now) {
  const g = b.genes || { b: b.color || "#ffd54f", s: b.wingColor || "#f5a623", pt: 0, f1: 0, f2: 0, ey: "#111111", sz: 1 };
  const sd = seedEstavel(b);
  const velAsa = g.f1 === 3 ? 0.16 : (b.speed > b.maxSpeed * 1.5 ? 0.042 : 0.022);
  const flap = b.resting ? 0.55 : Math.sin(now * velAsa + (sd % 7));
  const shadowDist = b.resting ? 2.5 : 7;

  ctx.save();
  ctx.translate(rx, ry);

  if (b.hp < b.maxHp) {
    const bw = 24, bh = 4;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(-bw / 2, -b.r - 15, bw, bh);
    ctx.fillStyle = "#2ecc71"; ctx.fillRect(-bw / 2, -b.r - 15, (b.hp / b.maxHp) * bw, bh);
  }
  const emNamoroB = Boolean(b.love) || (b.loveUntil > now);
  if (emNamoroB) desenharCoracao(ctx, 0, -18, now);

  ctx.rotate(b.angle);
  const esc = (b.isBaby ? 0.68 : 1) * (g.sz || 1);
  if (esc !== 1) ctx.scale(esc, esc);

  const r = b.r;
  const corB = b.isBaby ? ajustarCor(g.b, 0.25) : g.b;
  const corS = b.isBaby ? ajustarCor(g.s, 0.2) : g.s;
  const contorno = ajustarCor(corB, -0.55);

  // Sombra suave abaixo do pássaro
  desenharSombraSuave(0, shadowDist, r * 2.7, r * 2.0, b.resting ? 0.55 : 0.35);

  // Cauda (f2: 0 curta, 1 leque, 2 longa bifurcada)
  ctx.fillStyle = corS;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.4;
  if (g.f2 === 2) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 0);
    ctx.lineTo(-r * 2.3, -6);
    ctx.lineTo(-r * 1.5, 0);
    ctx.lineTo(-r * 2.3, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (g.f2 === 1) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, 0);
    ctx.lineTo(-r * 1.75, -6.5);
    ctx.quadraticCurveTo(-r * 1.9, 0, -r * 1.75, 6.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -2.5);
    ctx.lineTo(-r * 1.45, -3.8);
    ctx.lineTo(-r * 1.2, 0);
    ctx.lineTo(-r * 1.45, 3.8);
    ctx.lineTo(-r * 0.7, 2.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Asas articuladas com penas sobrepostas
  [1, -1].forEach(lado => {
    ctx.save();
    ctx.translate(-1, (r - 2) * lado);
    ctx.rotate((Math.PI / 6) * lado + flap * 0.52 * lado);
    ctx.fillStyle = corS;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, lado * 1.5, r * (b.isBaby ? 0.85 : 1.32), r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = ajustarCor(corS, -0.2);
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, lado * 2, r * 0.72, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Corpo com recorte para padrão de plumagem
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.08, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = corB;
  ctx.fill();
  ctx.clip();

  if (g.pt === 1) {
    ctx.fillStyle = corS;
    ctx.beginPath(); ctx.ellipse(r * 0.45, 0, r * 0.65, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 2) {
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath(); ctx.ellipse(r * 0.65, 0, r * 0.45, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 3) {
    ctx.fillStyle = corS;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(-r * 0.35 + (k % 2) * 4, (k < 2 ? -3 : 3), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.2, r * 0.6, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.08, r * 0.92, 0, 0, Math.PI * 2); ctx.stroke();

  // Topete (f1 === 1)
  if (g.f1 === 1) {
    ctx.fillStyle = corB;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(r * 0.35, 0);
    ctx.lineTo(-r * 0.45, -3.5);
    ctx.lineTo(-r * 0.15, 0);
    ctx.lineTo(-r * 0.45, 3.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Bico (f1: 0/1 curto, 2 tucano grande colorido, 3 beija-flor fino longo)
  ctx.strokeStyle = "#3e2723";
  ctx.lineWidth = 1.2;
  if (g.f1 === 2) {
    ctx.fillStyle = "#ffb300";
    ctx.beginPath();
    ctx.moveTo(r * 0.85, -3.4);
    ctx.quadraticCurveTo(r + 10, -2.5, r + 10.5, 0);
    ctx.quadraticCurveTo(r + 10, 2.5, r * 0.85, 3.4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e65100";
    ctx.beginPath(); ctx.arc(r + 8.5, 0, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (g.f1 === 3) {
    ctx.strokeStyle = "#263238";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r * 0.9, 0); ctx.lineTo(r + 10, 0); ctx.stroke();
  } else {
    ctx.fillStyle = "#e67e22";
    ctx.beginPath();
    ctx.moveTo(r * 0.9, -2.6);
    ctx.lineTo(r + 5.8, 0);
    ctx.lineTo(r * 0.9, 2.6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Olhos com brilho
  ctx.fillStyle = emNamoroB ? "#ff4d94" : (g.ey || "#111111");
  ctx.beginPath(); ctx.arc(r * 0.58, -3.2, 2.1, 0, Math.PI * 2); ctx.arc(r * 0.58, 3.2, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(r * 0.64, -3.7, 0.75, 0, Math.PI * 2); ctx.arc(r * 0.64, 2.7, 0.75, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function fallbackGenesPeixe(f) {
  let c = f.color || "#3b78b5";
  if (f.pele === 1) c = "#FF8C00";
  if (f.pele === 2) c = "#f1c40f";
  return { b: c, s: f.pele === 2 ? "#263238" : "#ffffff", pt: f.pele ? 1 : 0, f1: f.forma || 0, f2: 0, ey: "#000000", sz: 1 };
}

function desenharPeixe(rx, ry, f, now) {
  const g = f.genes || fallbackGenesPeixe(f);
  const sd = seedEstavel(f);
  ctx.save();
  ctx.translate(rx, ry);

  if (f.hp !== undefined && f.maxHp && f.hp < f.maxHp) {
    const bw = 28, bh = 4;
    const yb = -(f.r || 13) - 14;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-bw / 2, yb, bw, bh);
    ctx.fillStyle = f.aggro ? "#e74c3c" : "#2ecc71";
    ctx.fillRect(-bw / 2, yb, Math.max(0, (f.hp / f.maxHp) * bw), bh);
  }
  const emNamoroF = Boolean(f.love) || (f.loveUntil > now);
  if (emNamoroF) desenharCoracao(ctx, 0, -20, now);
  ctx.rotate(f.angle);

  const esc = (f.isBaby ? 0.58 : 1) * (g.sz || 1);
  if (esc !== 1) ctx.scale(esc, esc);

  const forma = g.f1 ?? (f.forma || 0); // 0 normal, 1 enguia, 2 carpa, 3 grande, 4 alevino
  const cauda = g.f2 ?? 0;               // 0 clássica, 1 bifurcada, 2 véu, 3 leque
  const swim = Math.sin(now * (f.isBoosting ? 0.022 : 0.011) + (sd % 10)) * (f.isBoosting ? 4.2 : 2.3);

  if (f.isBoosting) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(-f.r - 6, -3, 3, 0, Math.PI * 2);
    ctx.arc(-f.r - 10, 2, 2.5, 0, Math.PI * 2);
    ctx.arc(-f.r - 15, -1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const corB = g.b || "#3b78b5";
  const corS = g.s || "#ffffff";
  const corEscura = "#102027";
  ctx.strokeStyle = corEscura;
  ctx.lineWidth = 2.0;
  ctx.lineJoin = "round";

  const lenX = forma === 1 ? 20 : forma === 3 ? 22 : forma === 4 ? 10 : forma === 2 ? 15.5 : 14;
  const lenY = forma === 1 ? 6.2 : forma === 3 ? 13.5 : forma === 4 ? 5.8 : forma === 2 ? 13.8 : 10;

  // Nadadeiras peitorais
  ctx.fillStyle = cauda === 2 ? corS : ajustarCor(corB, 0.15);
  [1, -1].forEach(lado => {
    ctx.beginPath();
    if (cauda === 2) {
      ctx.moveTo(2, lado * (lenY * 0.72));
      ctx.quadraticCurveTo(-8, lado * (lenY + 9), -13, lado * (lenY * 0.65));
      ctx.closePath();
    } else {
      ctx.ellipse(-lenX * 0.12, lado * (lenY + 1.2), lenX * 0.36, 3.2, lado * 0.42, 0, Math.PI * 2);
    }
    ctx.fill(); ctx.stroke();
  });

  // Cauda (com 4 estilos combináveis com qualquer corpo)
  ctx.fillStyle = (cauda === 2 || g.pt === 3) ? corS : corB;
  ctx.beginPath();
  if (cauda === 2) {
    ctx.moveTo(-lenX + 2, 0);
    ctx.quadraticCurveTo(-lenX - 10, -14 + swim, -lenX - 20, -9 + swim);
    ctx.quadraticCurveTo(-lenX - 12, swim * 0.4, -lenX - 20, 9 + swim);
    ctx.quadraticCurveTo(-lenX - 10, 14 + swim, -lenX + 2, 0);
  } else if (cauda === 3) {
    ctx.moveTo(-lenX + 2, 0);
    ctx.quadraticCurveTo(-lenX - 12, -10 + swim * 0.7, -lenX - 13, swim * 0.5);
    ctx.quadraticCurveTo(-lenX - 12, 10 + swim * 0.7, -lenX + 2, 0);
  } else if (cauda === 1 || forma === 4) {
    ctx.moveTo(-lenX + 2, 0);
    ctx.lineTo(-lenX - 11, -8 + swim);
    ctx.lineTo(-lenX - 5, swim * 0.4);
    ctx.lineTo(-lenX - 11, 8 + swim);
    ctx.closePath();
  } else {
    ctx.moveTo(-lenX + 2, 0);
    ctx.lineTo(-lenX - 10, -7.5 + swim);
    ctx.quadraticCurveTo(-lenX - 6, swim * 0.5, -lenX - 10, 7.5 + swim);
    ctx.closePath();
  }
  ctx.fill(); ctx.stroke();

  // Corpo recortado para os padrões híbridos
  const tracarCorpo = () => {
    ctx.beginPath();
    if (forma === 1) {
      ctx.moveTo(lenX, 0);
      ctx.quadraticCurveTo(6, -lenY, -lenX + 1, -2.4);
      ctx.lineTo(-lenX + 1, 2.4);
      ctx.quadraticCurveTo(6, lenY, lenX, 0);
      ctx.closePath();
    } else if (forma === 3) {
      ctx.moveTo(lenX, 0);
      ctx.lineTo(lenX - 5, -lenY * 0.52);
      ctx.quadraticCurveTo(0, -lenY, -lenX + 2, -4.5);
      ctx.lineTo(-lenX + 2, 4.5);
      ctx.quadraticCurveTo(0, lenY, lenX - 5, lenY * 0.52);
      ctx.closePath();
    } else {
      ctx.ellipse(0, 0, lenX, lenY, 0, 0, Math.PI * 2);
    }
  };

  ctx.save();
  tracarCorpo();
  ctx.fillStyle = corB;
  ctx.fill();
  ctx.clip();

  // Padrões de escama (pt 0..4)
  if (g.pt === 1) {
    // Listras verticais (Palhaço / Tucunaré / Peixe-Anjo)
    ctx.fillStyle = corS;
    ctx.fillRect(-lenX * 0.42, -lenY, 3.2, lenY * 2);
    ctx.fillRect(lenX * 0.08, -lenY, 3.4, lenY * 2);
    if (forma === 3) ctx.fillRect(-lenX * 0.18, -lenY, 2.5, lenY * 2);
  } else if (g.pt === 2) {
    // Manchas assimétricas estilo Carpa Koi
    ctx.fillStyle = corS;
    for (let m = 0; m < 3; m++) {
      const mx = -lenX * 0.5 + rndSeed(sd + m * 7) * lenX;
      const my = (rndSeed(sd + m * 7 + 1) - 0.5) * lenY * 1.1;
      const mr = 3.5 + rndSeed(sd + m * 7 + 2) * 3.5;
      ctx.beginPath(); ctx.ellipse(mx, my, mr * 1.2, mr * 0.85, rndSeed(sd + m) * 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (g.pt === 3) {
    // Faixa neon lateral brilhante
    ctx.fillStyle = corS;
    ctx.fillRect(-lenX, -2.1, lenX * 1.8, 4.2);
  } else if (g.pt === 4) {
    // Pintas/escamas brilhantes
    ctx.fillStyle = corS;
    for (let m = 0; m < 6; m++) {
      const mx = -lenX * 0.55 + (m % 3) * (lenX * 0.35);
      const my = (m < 3 ? -1 : 1) * (lenY * 0.35);
      ctx.beginPath(); ctx.arc(mx, my, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Brilho suave de água no dorso
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath(); ctx.ellipse(1, -lenY * 0.28, lenX * 0.65, lenY * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  tracarCorpo();
  ctx.stroke();

  // Barbatana dorsal de cima
  ctx.fillStyle = ajustarCor(corB, -0.14);
  ctx.beginPath();
  ctx.ellipse(-lenX * 0.15, 0, lenX * 0.42, lenY * 0.25, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Bigodinhos se for Carpa (forma 2 + padrão Koi 2)
  if (forma === 2 && g.pt === 2) {
    ctx.strokeStyle = corS;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(lenX - 1, -2); ctx.quadraticCurveTo(lenX + 4, -5, lenX + 5, -6);
    ctx.moveTo(lenX - 1, 2); ctx.quadraticCurveTo(lenX + 4, 5, lenX + 5, 6);
    ctx.stroke();
  }
  // Dentinhos afiados se for peixe predador (Piranha / Traíra)
  if (f.aggro || g.ag) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#102027";
    ctx.lineWidth = 0.8;
    for (let t = -1; t <= 1; t += 2) {
      ctx.beginPath();
      ctx.moveTo(lenX - 3, t * 2.5);
      ctx.lineTo(lenX + 3.2, t * 1.4);
      ctx.lineTo(lenX - 1.5, t * 0.4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }
  // Olhos
  const ex = lenX * 0.56;
  const ey = Math.max(2.4, lenY * 0.42);
  const er = forma === 1 ? 2.4 : forma === 4 ? 2.5 : 3.5;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(ex, -ey, er, 0, Math.PI * 2); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = emNamoroF ? "#ff4d94" : (g.ey || "#000000");
  ctx.beginPath(); ctx.arc(ex + 1, -ey, er * 0.52, 0, Math.PI * 2); ctx.arc(ex + 1, ey, er * 0.52, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}
function desenharOnca(rx, ry, j, now) {
  ctx.save();
  ctx.translate(rx, ry);
  if (j.inBush) ctx.globalAlpha *= 0.45;

  if (j.hp < j.maxHp) {
    const larguraBarra = 50;
    const alturaBarra = 7;
    const yBarra = -j.r - 20;

    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(-larguraBarra / 2, yBarra, larguraBarra, alturaBarra);

    const preenchimento = (j.hp / j.maxHp) * larguraBarra;
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-larguraBarra / 2, yBarra, preenchimento, alturaBarra);
  }
  const emNamoroJ = Boolean(j.love) || (j.loveUntil > now);
  if (emNamoroJ) desenharCoracao(ctx, 0, -j.r - 18, now);
  if (j.isBaby) ctx.scale(0.64, 0.64);

  const breath = Math.sin(now * 0.004) * 1.0;
  const currentR = (j.isBaby ? 25 : j.r) + breath;

  if (j._prevX === undefined) { j._prevX = j.x; j._prevY = j.y; j._walkDist = 0; j._crouchPull = 0; }
  const moved = Math.hypot(j.x - j._prevX, j.y - j._prevY);
  j._prevX = j.x;
  j._prevY = j.y;
  if (moved > 0.25 && j.mode !== "crouch" && j.mode !== "pounce") {
    j._walkDist += Math.min(moved, 12) * 0.11;
  }

  const modo = j.mode || "wander";
  const agachada = modo === "crouch" || modo === "alert" || modo === "pin" || modo === "finish" || modo === "feed";
  const pulando = modo === "pounce";
  const seria = modo === "serious";
  const manca = Boolean(j.fleeing) || (j.hp < j.maxHp * 0.3);

  const targetPull = (modo === "crouch") ? 1 : 0;
  j._crouchPull += (targetPull - j._crouchPull) * Math.min(1, 0.16 * state.dt);

  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, currentR * 0.2, currentR * 1.25, currentR * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pulando) {
    const alt = Math.sin(Math.min(1, j.lp || 0) * Math.PI) * 11;
    ctx.translate(0, -alt * 0.55);
  }
  ctx.rotate(j.angle);

  if (manca && moved > 0.2) {
    ctx.rotate(Math.sin(j._walkDist * 1.2) * 0.04);
  }

  // Rabo
  ctx.save();
  ctx.translate(-currentR * 0.9, 0);
  const tailSwing = Math.sin(now * (agachada ? 0.008 : seria ? 0.006 : 0.003)) * (agachada ? 0.22 : 0.14);
  ctx.rotate(Math.PI / 2 + tailSwing + 0.15);
  ctx.strokeStyle = "#91711a";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(currentR * 0.6, currentR * 0.9, 0, currentR * 1.7);
  ctx.stroke();
  ctx.strokeStyle = "#d3a625";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Orelhas
  [1, -1].forEach(side => {
    ctx.save();
    ctx.scale(1, side);
    const py = currentR * 0.95;
    const px = currentR * 0.35;
    ctx.translate(-px, py);
    ctx.rotate(seria || pulando ? -1.05 : agachada ? -0.9 : -0.5);

    ctx.fillStyle = "#d3a625";
    ctx.strokeStyle = "#91711a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.lineTo(0, -16);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#5d4037";
    ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(0, -9); ctx.lineTo(5, 4); ctx.fill();
    ctx.restore();
  });

  // Patas
  const drawMaoAtaque = (side) => {
    let ext = Math.sin(j._walkDist + (side > 0 ? 0 : Math.PI)) * (moved > 0.2 ? 4.2 : 0);
    ext -= j._crouchPull * 8.5;
    if (pulando) ext += Math.sin(Math.min(1, j.lp || 0) * Math.PI) * 11;
    if (j.atk > 0 && side === (j.paw || 1)) ext += j.atk * 14;
    if (modo === "pin") ext += 5;
    if (manca && side > 0) ext -= 4;

    const px = currentR * 0.82 + ext;
    const py = side * (currentR * 0.62);

    ctx.fillStyle = "#111";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 8, py + (i * 4));
      ctx.lineTo(px + 23, py + (i * 2.5));
      ctx.lineTo(px + 8, py + (i * 4) + 1);
      ctx.fill();
    }
    ctx.fillStyle = "#d3a625";
    ctx.strokeStyle = "#91711a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  drawMaoAtaque(1);
  drawMaoAtaque(-1);

  // Corpo principal (gradiente pré-renderizado + contorno vetorial nítido)
  ctx.drawImage(jaguarBodyCanvas, -currentR, -currentR, currentR * 2, currentR * 2);
  ctx.strokeStyle = "#91711a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, currentR, 0, Math.PI * 2);
  ctx.stroke();

  // Coelho na boca quando está levando alimento para a família
  if (j.carryingRabbit) {
    ctx.save();
    ctx.translate(currentR + 4, 0);
    ctx.rotate(Math.PI / 2 + Math.sin(now * 0.012) * 0.08);
    ctx.fillStyle = "#9c7a65";
    ctx.strokeStyle = "#5d4037";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(7, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fafafa";
    ctx.beginPath(); ctx.arc(-9.5, 0, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d9b8a6";
    ctx.beginPath(); ctx.ellipse(5, -5.5, 4.5, 1.8, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(5, 5.5, 4.5, 1.8, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Rosto e olhos
  ctx.fillStyle = "#4e342e";
  ctx.beginPath();
  ctx.arc(currentR - 5, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  const drawFuryEye = (ey) => {
    ctx.save();
    ctx.translate(currentR * 0.4, ey);
    ctx.rotate(ey > 0 ? -0.5 : 0.5);

    ctx.fillStyle = seria ? "#ffe0b2" : (emNamoroJ ? "#ffd6e7" : "#fff");
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, agachada ? 4.2 : 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = seria ? "#d50000" : (emNamoroJ ? "#ff4081" : "#000");
    ctx.beginPath();
    ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(5, -1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawFuryEye(-12);
  drawFuryEye(12);

  ctx.restore();
}

export function draw() {
  const now = Date.now();
  const cLeft = camX();
  const cTop = camY();
  const cWidth = canvas.width;
  const cHeight = canvas.height;

  ctx.save(); // Salva o estado da tela antes de tremer

  // Se houver tremor ativo, desloca a renderização do Canvas de forma caótica
  if (state.screenShake > 0) {
    const dx = (Math.random() - 0.5) * state.screenShake;
    const dy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(dx, dy);
  }

 ctx.clearRect(0, 0, cWidth, cHeight);

  // Solo verde texturizado + manchas suaves dos sub-biomas da floresta
  const gx0 = Math.max(0, cLeft);
  const gy0 = Math.max(0, cTop);
  const gx1 = Math.min(MAP, cLeft + cWidth);
  const gy1 = Math.min(MAP, cTop + cHeight);
  if (gx1 > gx0 && gy1 > gy0) {
    ctx.save();
    ctx.translate(-cLeft, -cTop);
    ctx.fillStyle = groundPattern || "#3f8f4d";
    ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);

    const fls = mapLayout.florestas || [];
    for (let i = 0; i < fls.length; i++) {
      const f = fls[i];
      if (f.tipo === "classic") continue;
      if (f.x + f.r < cLeft || f.x - f.r > cLeft + cWidth || f.y + f.r < cTop || f.y - f.r > cTop + cHeight) continue;
      ctx.fillStyle = f.tipo === "autumn" ? "rgba(185, 145, 55, 0.14)" : "rgba(10, 48, 28, 0.18)";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 1. DETALHES DO CHÃO (Flores Poligonais, Pedrinhas e Grama Curvada)
  const wind = Math.sin(now * 0.0025) * 0.25;
  const cosW = Math.cos(wind);
  const sinW = Math.sin(wind);

  const renderDecorItem = (item) => {
    if (item.x < cLeft - 50 || item.x > cLeft + cWidth + 50 ||
        item.y < cTop - 50 || item.y > cTop + cHeight + 50) return;
    const rx = item.x - cLeft;
    const ry = item.y - cTop;

    if (item._dk === "f" || (!item._dk && item.size !== undefined && item.type === undefined)) {
      // 7 variantes de flores (clássica + triângulo + quadrada + vários polígonos)
      const seed = Math.abs(Math.floor(item.x * 3 + item.y * 7));
      const variant = (item.variant !== undefined) ? item.variant : (seed % 7);
      const baseRot = (seed % 360) * (Math.PI / 180) + wind * 0.35;
      const s = item.size;

      // Sombra suave da flor
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.arc(rx + 1, ry + 1.5, s * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = item.color;
      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.lineWidth = 1;

      if (variant === 0) {
        // Clássica (4 pétalas redondas)
        const petalaR = s * 0.85;
        const distPetala = s * 1.05;
        for (let p = 0; p < 4; p++) {
          const ang = (Math.PI / 2) * p + wind * 0.25;
          ctx.beginPath();
          ctx.arc(rx + Math.cos(ang) * distPetala, ry + Math.sin(ang) * distPetala, petalaR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#f1c40f";
        ctx.beginPath();
        ctx.arc(rx, ry, s * 0.7, 0, Math.PI * 2);
        ctx.fill();

      } else if (variant === 1) {
        // Flor Triângulo (3 pétalas triangulares + miolo triângulo)
        for (let p = 0; p < 3; p++) {
          const ang = baseRot + (Math.PI * 2 / 3) * p;
          desenharPoligono(ctx, rx + Math.cos(ang) * (s * 1.15), ry + Math.sin(ang) * (s * 1.15), s * 0.95, 3, ang);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.72, 3, baseRot + Math.PI);
        ctx.fill();

      } else if (variant === 2) {
        // Flor Quadrada (4 pétalas quadradas + miolo quadrado)
        for (let p = 0; p < 4; p++) {
          const ang = baseRot + (Math.PI / 2) * p;
          desenharPoligono(ctx, rx + Math.cos(ang) * (s * 1.12), ry + Math.sin(ang) * (s * 1.12), s * 0.85, 4, ang + Math.PI / 4);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.72, 4, baseRot);
        ctx.fill();

      } else if (variant === 3) {
        // Flor Pentagonal (5 pétalas poligonais + miolo pentágono)
        for (let p = 0; p < 5; p++) {
          const ang = baseRot + (Math.PI * 2 / 5) * p;
          desenharPoligono(ctx, rx + Math.cos(ang) * (s * 1.15), ry + Math.sin(ang) * (s * 1.15), s * 0.78, 5, ang);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.68, 5, baseRot);
        ctx.fill();

      } else if (variant === 4) {
        // Flor Hexagonal (6 pétalas hexagonais + miolo hexágono)
        for (let p = 0; p < 6; p++) {
          const ang = baseRot + (Math.PI / 3) * p;
          desenharPoligono(ctx, rx + Math.cos(ang) * (s * 1.18), ry + Math.sin(ang) * (s * 1.18), s * 0.68, 6, ang);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.66, 6, baseRot);
        ctx.fill();

      } else if (variant === 5) {
        // Flor Estrela Octogonal (8 pétalas em losango)
        for (let p = 0; p < 8; p++) {
          const ang = baseRot + (Math.PI / 4) * p;
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(s * 0.4, 0);
          ctx.lineTo(s * 1.1, -s * 0.42);
          ctx.lineTo(s * 1.9, 0);
          ctx.lineTo(s * 1.1, s * 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.65, 8, baseRot);
        ctx.fill();

      } else {
        // Flor Heptagonal / Diamante (7 pétalas em pipa)
        for (let p = 0; p < 7; p++) {
          const ang = baseRot + (Math.PI * 2 / 7) * p;
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(s * 0.35, 0);
          ctx.lineTo(s * 1.25, -s * 0.48);
          ctx.lineTo(s * 1.85, 0);
          ctx.lineTo(s * 1.25, s * 0.48);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.66, 7, baseRot);
        ctx.fill();
      }

    } else if (item.type === "pebble") {
      // Grupinho de mini pedrinhas poligonais no chão
      const s = item.size * 0.72;
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.beginPath();
      ctx.ellipse(rx + 1, ry + 2, s * 1.4, s * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#7f8c8d";
      ctx.strokeStyle = "#4f5b5c";
      ctx.lineWidth = 1.2;
      desenharPoligono(ctx, rx - s * 0.3, ry, s, 5, item.x % 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#95a5a6";
      desenharPoligono(ctx, rx + s * 0.85, ry + s * 0.35, s * 0.58, 4, item.y % 3);
      ctx.fill();
      ctx.stroke();

    } else {
      // Grama com folhas curvadas e sombra na base
      const sz = item.size;
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.ellipse(rx, ry + 1, sz * 0.55, sz * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1.9;
      ctx.lineCap = "round";
      ctx.beginPath();

      // Lâmina central curvada
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx - sinW * sz * 0.3, ry - sz * 0.55, rx - sinW * sz * 1.1, ry - cosW * sz * 1.05);

      // Lâmina esquerda curvada
      ctx.moveTo(rx - 1, ry);
      ctx.quadraticCurveTo(rx - sz * 0.35, ry - sz * 0.45, rx + (-0.65 * cosW + 0.75 * sinW) * sz, ry + (-0.55 * sinW - 0.8 * cosW) * sz);

      // Lâmina direita curvada
      ctx.moveTo(rx + 1, ry);
      ctx.quadraticCurveTo(rx + sz * 0.35, ry - sz * 0.45, rx + (0.65 * cosW + 0.75 * sinW) * sz, ry + (0.55 * sinW - 0.8 * cosW) * sz);
      ctx.stroke();
    }
  };

  if (state.decorGrid && state.decorGrid.size > 0) {
    const cx0 = Math.floor((cLeft - 50) / 500);
    const cx1 = Math.floor((cLeft + cWidth + 50) / 500);
    const cy0 = Math.floor((cTop - 50) / 500);
    const cy1 = Math.floor((cTop + cHeight + 50) / 500);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const cell = state.decorGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) renderDecorItem(cell[k]);
      }
    }
  } else {
    groundDetails.forEach(renderDecorItem);
    flowers.forEach(renderDecorItem);
  }

  // 2. RIOS GRANDES, MINI-RIOS, AREIA DECORADA, LAGOS ANIMADOS, ALGAS E PEIXES
  const r0 = rivers[0];
  const wavePulse = Math.sin(now * 0.003) * 3;
  const todasAguas = (mapLayout.aguas && mapLayout.aguas.length > 0)
    ? mapLayout.aguas
    : [
        { kind: "cap", x1: r0.x, y1: r0.y + r0.h / 2, x2: r0.x + r0.w, y2: r0.y + r0.h / 2, r: r0.h / 2, sand: SAND_WIDTH },
        { kind: "circle", x: circularRiver.x, y: circularRiver.y, r: circularRiver.r, sand: SAND_WIDTH }
      ];

  const aVisiveis = [];
  for (let i = 0; i < todasAguas.length; i++) {
    const a = todasAguas[i];
    const pad = a.r + (a.sand || 0) + 80;
    if (a.kind === "circle") {
      if (a.x + pad < cLeft || a.x - pad > cLeft + cWidth || a.y + pad < cTop || a.y - pad > cTop + cHeight) continue;
    } else {
      const minAx = Math.min(a.x1, a.x2) - pad, maxAx = Math.max(a.x1, a.x2) + pad;
      const minAy = Math.min(a.y1, a.y2) - pad, maxAy = Math.max(a.y1, a.y2) + pad;
      if (maxAx < cLeft || minAx > cLeft + cWidth || maxAy < cTop || minAy > cTop + cHeight) continue;
    }
    aVisiveis.push(a);
  }

  const tracarFormaAgua = (c, a, extraR = 0) => {
    const rr = a.r + extraR;
    if (a.kind === "circle") {
      c.moveTo(a.x + rr, a.y);
      c.arc(a.x, a.y, rr, 0, Math.PI * 2);
      return;
    }
    const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
    c.moveTo(a.x1 + Math.cos(ang + Math.PI / 2) * rr, a.y1 + Math.sin(ang + Math.PI / 2) * rr);
    c.arc(a.x1, a.y1, rr, ang + Math.PI / 2, ang - Math.PI / 2, false);
    c.arc(a.x2, a.y2, rr, ang - Math.PI / 2, ang + Math.PI / 2, false);
    c.closePath();
  };

  // A) Areia com textura granulada (apenas nos trechos com sand > 0)
  ctx.save();
  ctx.translate(-cLeft, -cTop);
  ctx.fillStyle = sandPattern || SAND_COLOR;
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (aVisiveis[i].sand > 0) tracarFormaAgua(ctx, aVisiveis[i], aVisiveis[i].sand);
  }
  ctx.fill();

  // B) Enfeites na areia seca (conchas, estrelas-do-mar, pedrinhas de praia)
  const desenharItemPraia = (wx, wy, seed) => {
    if (wx < cLeft - 30 || wx > cLeft + cWidth + 30 || wy < cTop - 30 || wy > cTop + cHeight + 30) return;
    if (isInRiver(wx, wy)) return;

    const tipo = Math.abs(seed) % 3;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate((seed % 62) * 0.1);

    if (tipo === 0) {
      ctx.fillStyle = (seed % 2 === 0) ? "#fff3e0" : "#ffd6c9";
      ctx.strokeStyle = "#a1887f";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.arc(0, 4, 7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (tipo === 1) {
      ctx.fillStyle = "#ff7043";
      ctx.strokeStyle = "#bf360c";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI / 5) * k;
        const rad = (k % 2 === 0) ? 7 : 3;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = "#b0bec5";
      ctx.strokeStyle = "#607d8b";
      ctx.lineWidth = 1.1;
      desenharPoligono(ctx, 0, 0, 4.5, 5, seed);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  for (let i = 0; i < aVisiveis.length; i++) {
    const a = aVisiveis[i];
    if (!(a.sand > 0)) continue;
    if (a.kind === "circle") {
      const circStep = 105 / (a.r + a.sand * 0.5);
      let idxC = 0;
      for (let ang = 0; ang < Math.PI * 2; ang += circStep) {
        idxC++;
        const randR = a.r + 12 + ((idxC * 37) % Math.max(10, a.sand - 20));
        desenharItemPraia(a.x + Math.cos(ang) * randR, a.y + Math.sin(ang) * randR, idxC * 17);
      }
    } else {
      const comp = Math.hypot(a.x2 - a.x1, a.y2 - a.y1) || 1;
      const ux = (a.x2 - a.x1) / comp, uy = (a.y2 - a.y1) / comp;
      const nx = -uy, ny = ux;
      const passos = Math.max(2, Math.floor(comp / 120));
      for (let p = 0; p <= passos; p++) {
        const bx = a.x1 + ux * (p * 120), by = a.y1 + uy * (p * 120);
        const h = Math.abs(Math.floor((bx + by) * 0.53)) + p * 7;
        const offA = a.r + 12 + (h % Math.max(10, a.sand - 20));
        const offB = a.r + 12 + ((h * 3) % Math.max(10, a.sand - 20));
        desenharItemPraia(bx + nx * offA, by + ny * offA, h);
        desenharItemPraia(bx - nx * offB, by - ny * offB, h + 11);
      }
    }
  }

  // C) Espuma animada nas margens (todos os rios, lagos e mini-rios)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
  ctx.lineWidth = 7 + wavePulse;
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) tracarFormaAgua(ctx, aVisiveis[i], 0);
  ctx.stroke();

  // D) Água principal + ondas animadas recortadas na união de todos os rios
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) tracarFormaAgua(ctx, aVisiveis[i], 0);
  ctx.fillStyle = r0 ? r0.color : "#3498db";
  ctx.fill();

  ctx.clip();
  const flowX = (now * 0.018) % WATER_TILE;
  const flowY = Math.sin(now * 0.0012) * 8;
  ctx.translate(flowX, flowY);
  ctx.fillStyle = waterPattern;
  ctx.fillRect(cLeft - flowX - WATER_TILE, cTop - flowY - WATER_TILE, cWidth + WATER_TILE * 2, cHeight + WATER_TILE * 2);
  ctx.restore();

  drawAlgae(cLeft, cTop);
  drawWaterDecor(cLeft, cTop);

  for (let i = 0; i < fishes.length; i++) {
  const f = fishes[i];
  if (!f.alive) continue;
  if (f.x > cLeft - 50 && f.x < cLeft + cWidth + 50 &&
      f.y > cTop - 50 && f.y < cTop + cHeight + 50) {
    desenharPeixe(f.x - cLeft, f.y - cTop, f, now);
  }
}

  // 3. MONTANHAS E MINÉRIOS (desenhadas antes das estruturas para nunca cobrir fogueiras/bases/cercas)
  mountains.forEach(m => {
  if (m.x + m.r + 120 < cLeft || m.x - m.r - 120 > cLeft + cWidth ||
      m.y + m.r + 120 < cTop || m.y - m.r - 120 > cTop + cHeight) return;
  desenharMontanha(m, cLeft, cTop, cWidth, cHeight);

    // sombras suaves primeiro (nenhuma pedra fica coberta pela sombra da vizinha)
    const sombraPedra = (rk) => {
      const escR = rk.stage === 0 ? 0.58 : (rk.stage === 1 ? 0.80 : 1);
      const rr = (rk.r || 20) * escR;
      if (rk.x < cLeft - 90 || rk.x > cLeft + cWidth + 90 || rk.y < cTop - 90 || rk.y > cTop + cHeight + 90) return;
      desenharSombraSuave(rk.x - cLeft + rr * 0.25, rk.y - cTop + rr * 0.55, rr * 2.5, rr * 1.05, 0.85);
    };
    m.goldRocks.forEach(sombraPedra);
    m.stoneRocks.forEach(sombraPedra);
    m.ironRocks.forEach(sombraPedra);

    m.goldRocks.forEach(gr => drawRock(gr, cLeft, cTop));
    m.stoneRocks.forEach(sr => drawRock(sr, cLeft, cTop));
    m.ironRocks.forEach(ir => drawRock(ir, cLeft, cTop));
  });

  // Barra de vida de pedras/ferro/ouro danificados
  const visiveisMinerios = SpatialGrid.getNearby(player.x, player.y);
  visiveisMinerios.forEach(res => {
    if (!res.alive || (res.type !== "stone" && res.type !== "iron" && res.type !== "gold")) return;
    const hpPct = res.hp / res.maxHp;
    if (hpPct >= 1) return;

    const barW = 26;
    const barH = 4;
    const x = res.x - barW / 2 - cLeft;
    const y = res.y - res.r - 12 - cTop;

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x, y, barW, barH);

    ctx.fillStyle = res.type === "gold" ? "#FFD700" : (res.type === "iron" ? "#cfd8dc" : "#bdc3c7");
    ctx.fillRect(x, y, barW * hpPct, barH);
  });

  // 4. TOCAS E NINHOS NA CAMADA DO CHÃO (abaixo de jogador/árvores/animais)
  for (let i = 0; i < rabbitHoles.length; i++) {
    const h = rabbitHoles[i];
    if (h.x > cLeft - 100 && h.x < cLeft + cWidth + 100 &&
        h.y > cTop - 100 && h.y < cTop + cHeight + 100) {
      const hx = h.x - cLeft, hy = h.y - cTop;
      const r = h.r || 18;

      ctx.fillStyle = "#6d4c41";
      ctx.beginPath(); ctx.ellipse(hx, hy + 4, r * 1.35, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = h.occupied ? "#4e342e" : "#2b1d18";
      ctx.beginPath(); ctx.ellipse(hx, hy + 4, r * 0.92, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#3e2723"; ctx.lineWidth = 2; ctx.stroke();

      if (h.occupied) {
        ctx.fillStyle = "#8d6e63";
        ctx.beginPath(); ctx.ellipse(hx, hy + 5, r * 0.68, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#5d4037";
        ctx.beginPath(); ctx.ellipse(hx - 4, hy + 3, 4.5, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(hx + 4, hy + 3, 4.5, 2.5, 0.4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#1a110e";
        ctx.beginPath(); ctx.ellipse(hx, hy + 5, r * 0.6, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
      }

      ctx.fillStyle = "#8d6e63";
      for (let k = 0; k < 5; k++) {
        const ang = k * 1.3 + (h.x % 7);
        ctx.beginPath();
        ctx.arc(hx + Math.cos(ang) * r * 1.12, hy + 4 + Math.sin(ang) * r * 0.72, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const maxHp = h.maxHp || 800;
      const batida = Boolean(h._hitUntil && now < h._hitUntil);
      if (h.hp !== undefined && (batida || h.hp < maxHp * 0.40)) {
        const bw = 34, bh = 4;
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(hx - bw / 2, hy - r - 10, bw, bh);
        ctx.fillStyle = h.hp < maxHp * 0.25 ? "#e67e22" : "#a1887f";
        ctx.fillRect(hx - bw / 2, hy - r - 10, Math.max(0, (h.hp / maxHp) * bw), bh);
      }
    }
  }

  const desenharNinho = (n) => {
    if (n.x < cLeft - 80 || n.x > cLeft + cWidth + 80 ||
        n.y < cTop - 80 || n.y > cTop + cHeight + 80) return;
    const nx = n.x - cLeft, ny = n.y - cTop;
    const r = n.r || 16;

    ctx.save();
    ctx.translate(nx, ny);

    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath(); ctx.ellipse(0, 3, r + 2, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "#6d4c41";
    ctx.strokeStyle = "#4e342e";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = "#8d6e63";
    ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + (n.x % 5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r * 0.65), Math.sin(a) * (r * 0.55));
      ctx.lineTo(Math.cos(a + 0.9) * (r * 1.05), Math.sin(a + 0.9) * (r * 0.88));
      ctx.stroke();
    }

    ctx.fillStyle = "#d7ccc8";
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.64, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();

    if (!n.hatched && n.eggs > 0) {
      const posOvos = n.eggs >= 2 ? [{ x: -4.2, y: -1 }, { x: 4.2, y: 1.5 }] : [{ x: 0, y: 0 }];
      posOvos.forEach(ov => {
        ctx.fillStyle = "#fff8e7";
        ctx.strokeStyle = "#bcaaa4";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(ov.x, ov.y, 4.2, 5.4, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#a1887f";
        ctx.beginPath(); ctx.arc(ov.x - 1, ov.y - 1.5, 0.9, 0, Math.PI * 2); ctx.arc(ov.x + 1.2, ov.y + 1, 0.8, 0, Math.PI * 2); ctx.fill();
      });
    }
    ctx.restore();
  };

  for (let i = 0; i < birdNests.length; i++) {
    if (!birdNests[i].onTree) desenharNinho(birdNests[i]);
  }

  drawGroundEffects();

  // 5. PASSADA ÚNICA EM state.resources:
depthSortList.length = 0;
  visibleCampfires.length = 0;

  const viewMargin = 120;
  const minX = cLeft - viewMargin;
  const maxX = cLeft + cWidth + viewMargin;
  const minY = cTop - viewMargin;
  const maxY = cTop + cHeight + viewMargin;
  const isNight = !state.isDay;

  const processarRecurso = (res) => {
    if (!res.alive) return;
    const rType = res.type;

    if (isNight && rType === "campfire" &&
        res.x > cLeft - 660 && res.x < cLeft + cWidth + 660 &&
        res.y > cTop - 660 && res.y < cTop + cHeight + 660) {
      visibleCampfires.push(res);
    }

    const margem = (rType === "campfire") ? 250 : viewMargin;
    if (res.x < cLeft - margem || res.x > cLeft + cWidth + margem ||
        res.y < cTop - margem || res.y > cTop + cHeight + margem) return;

    if (rType === "stick") {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = "#8b5a2b";
      ctx.strokeStyle = "#4e342e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-12, -3, 24, 6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (rType === "base_marker") {
      ctx.save();
      ctx.translate(res.x - cLeft, res.y - cTop);
      desenharMarcadorBase(ctx, res.color);
      ctx.restore();
    } else if (rType === "dropped_item" && res.item) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      const bob = Math.sin(now * 0.005 + res.x) * 2.5;
      desenharSombraSuave(rx, ry + 11, 24, 10, 0.55);
      drawItemPreview(ctx, rx, ry + bob, res.item.id, 0.82);
      if (res.item.count > 1) {
        ctx.save();
        ctx.font = "bold 11px Arial";
        const txt = `x${res.item.count}`;
        const w = ctx.measureText(txt).width + 8;
        ctx.fillStyle = "rgba(0,0,0,0.68)";
        ctx.beginPath(); ctx.roundRect(rx + 4, ry + 2, w, 15, 5); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, rx + 4 + w / 2, ry + 9.5);
        ctx.restore();
      }
    } else if (rType === "loot_bag") {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      ctx.save();
      ctx.translate(rx, ry);
      desenharSacola(ctx);
      if (!state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - res.x, player.y - res.y) < 80) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";
        ctx.fillText(isMobile ? "TOQUE" : "CLIQUE", 0, -24);
      }
      ctx.restore();
    } else if (rType === "plantacao") {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      const progresso = res.ready ? 1 : Math.min(1, (res.growTimer || 0) / (res.growTime || 55));
      const burnP = res.burning ? clamp01((now - (res.burnStart || now)) / (res.burnDuration || 10000)) : 0;
      const rArb = (12 + progresso * 14) * (res.burning ? (1 - burnP * 0.3) : 1);
      ctx.save();
      ctx.translate(rx, ry);

      ctx.fillStyle = res.fertile ? "#3e2723" : "#5d4037";
      ctx.strokeStyle = res.fertile ? "#26a69a" : "#3e2723";
      ctx.lineWidth = res.fertile ? 1.6 : 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 5, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = res.burning ? (burnP < 0.5 ? "#7a5c28" : "#4a3322") : "#218c44";
      ctx.strokeStyle = res.burning ? "#2d1d12" : "#134d24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let l = 0; l < 8; l++) {
        const a0 = (Math.PI * 2 / 8) * l;
        const aMid = a0 + Math.PI / 8;
        const a1 = (Math.PI * 2 / 8) * (l + 1);
        const x0 = Math.cos(a0) * rArb * 0.9;
        const y0 = Math.sin(a0) * rArb * 0.85;
        const xc = Math.cos(aMid) * rArb * 1.16;
        const yc = Math.sin(aMid) * rArb * 1.1;
        const x1 = Math.cos(a1) * rArb * 0.9;
        const y1 = Math.sin(a1) * rArb * 0.85;
        if (l === 0) ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(xc, yc, x1, y1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (res.burning) {
        const fogoF = Math.max(0.1, 1 - burnP);
        const balP = Math.sin(now * 0.008 + res.x) * 3 * fogoF;
        desenharGotaChama(0, 4, 11 * fogoF, 26 * fogoF, balP, "#e65100");
        desenharGotaChama(0, 4, 6 * fogoF, 16 * fogoF, balP * 0.6, "#ff9800");
      } else if (res.ready) {
        desenharFrutaCacheada(0, -1, res.fruitId || "apple", 0.58);
      } else {
        const barW2 = 28, barH2 = 4;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(-barW2 / 2, 18, barW2, barH2);
        ctx.fillStyle = res.fertile ? "#4dd0e1" : "#8bc34a";
        ctx.fillRect(-barW2 / 2, 18, barW2 * progresso, barH2);
      }
      ctx.restore();
    } else if (
      rType === "tree" ||
      rType === "palm" ||
      rType === "campfire" ||
      rType === "wall_wood" ||
      rType === "gate_wood" ||
      rType === "cabin" ||
      rType === "bed" ||
      rType === "chest" ||
      rType === "gravestone"
    ) {
      res._ds = 'res';
      depthSortList.push(res);
    }
  };

  if (state.mapResGrid && state.mapResGrid.size > 0 && state._staticResCount !== undefined) {
    const rx0 = Math.floor(minX / 500), rx1 = Math.floor(maxX / 500);
    const ry0 = Math.floor(minY / 500), ry1 = Math.floor(maxY / 500);
    for (let cx = rx0; cx <= rx1; cx++) {
      for (let cy = ry0; cy <= ry1; cy++) {
        const cell = state.mapResGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) processarRecurso(cell[k]);
      }
    }
    for (let i = state._staticResCount; i < state.resources.length; i++) {
      processarRecurso(state.resources[i]);
    }
  } else {
    for (let i = 0; i < state.resources.length; i++) processarRecurso(state.resources[i]);
  }

  // 6. POPULA E ORDENA O depthSortList POR Y (Árvores, Arbustos, Estruturas, Jogadores, Zumbis, Coelhos, Onças)
  if (state.bushGrid && state.bushGrid.size > 0) {
    const bx0 = Math.floor(minX / 500), bx1 = Math.floor(maxX / 500);
    const by0 = Math.floor(minY / 500), by1 = Math.floor(maxY / 500);
    for (let cx = bx0; cx <= bx1; cx++) {
      for (let cy = by0; cy <= by1; cy++) {
        const cell = state.bushGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) {
          const b = cell[k];
          if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
            b._ds = 'b'; depthSortList.push(b);
          }
        }
      }
    }
  } else {
    for (let i = 0; i < bushes.length; i++) {
      const b = bushes[i];
      if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
        b._ds = 'b'; depthSortList.push(b);
      }
    }
  }
  player._ds = 'p';
  depthSortList.push(player);

  const otherList = Object.values(otherPlayers);
  for (let i = 0; i < otherList.length; i++) {
    const op = otherList[i];
    if (op.dead || op.hidden) continue;
    if (op.x > minX && op.x < maxX && op.y > minY && op.y < maxY) {
      op._ds = 'op';
      depthSortList.push(op);
    }
  }

  for (let i = 0; i < state.zombies.length; i++) {
    const z = state.zombies[i];
    if (!z.active) continue;
    if (z.x > cLeft - 100 && z.x < cLeft + cWidth + 100 &&
        z.y > cTop - 100 && z.y < cTop + cHeight + 100) {
      z._ds = 'z';
      depthSortList.push(z);
    }
  }

  for (let i = 0; i < state.animals.length; i++) {
    const a = state.animals[i];
    if (!a.alive || a.isInHole) continue;
    if (a.x > cLeft - 100 && a.x < cLeft + cWidth + 100 &&
        a.y > cTop - 100 && a.y < cTop + cHeight + 100) {
      a._ds = 'a';
      depthSortList.push(a);
    }
  }

  for (let i = 0; i < jaguars.length; i++) {
    const j = jaguars[i];
    if (!j.alive) continue;
    if (j.x > cLeft - 150 && j.x < cLeft + cWidth + 150 &&
        j.y > cTop - 150 && j.y < cTop + cHeight + 150) {
      j._ds = 'j';
      depthSortList.push(j);
    }
  }

  depthSortList.sort((a, b) => a.y - b.y);

  for (let i = 0; i < depthSortList.length; i++) {
    const obj = depthSortList[i];
    const ds = obj._ds;

    if (ds === 'b') {
      const bx = obj.x - cLeft;
      const by = obj.y - cTop;
      const rot = ((obj.x * 0.13 + obj.y * 0.07) % (Math.PI * 2));

      // Arbusto já morto pelo fogo: restinho seco e cinzas no chão
      if (obj.dead) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = "rgba(28, 22, 18, 0.45)";
        ctx.beginPath(); ctx.ellipse(0, 4, obj.r * 0.65, obj.r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#3e2723"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-10, 4); ctx.lineTo(8, -6);
        ctx.moveTo(9, 5); ctx.lineTo(-6, -7);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const burnProg = obj.burning ? clamp01((now - (obj.burnStart || now)) / (obj.burnDuration || 14000)) : 0;
      const r = obj.r * (obj.burning ? (1 - burnProg * 0.30) : 1);

      // Sombra suave no chão
      ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
      ctx.beginPath();
      ctx.ellipse(bx, by + r * 0.25, r * 1.06, r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();

      // Silhueta única com borda folhuda (vai secando e escurecendo conforme queima)
      const lobes = 10;
      ctx.fillStyle = obj.burning
        ? (burnProg < 0.35 ? "#5a7a2b" : (burnProg < 0.7 ? "#7a5c28" : "#4a3322"))
        : "#1f7a3a";
      ctx.strokeStyle = obj.burning ? "#2d1d12" : "#134d24";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let l = 0; l < lobes; l++) {
        const a0 = rot + (Math.PI * 2 / lobes) * l;
        const aMid = a0 + (Math.PI / lobes);
        const a1 = rot + (Math.PI * 2 / lobes) * (l + 1);
        const x0 = bx + Math.cos(a0) * (r * 0.92);
        const y0 = by + Math.sin(a0) * (r * 0.92);
        const xCtrl = bx + Math.cos(aMid) * (r * 1.14);
        const yCtrl = by + Math.sin(aMid) * (r * 1.14);
        const x1 = bx + Math.cos(a1) * (r * 0.92);
        const y1 = by + Math.sin(a1) * (r * 0.92);
        if (l === 0) ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(xCtrl, yCtrl, x1, y1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      
      if (obj.variant === "flowered") {
        const coresAF = ["#ff7eb6", "#ffd54f", "#ffffff", "#a29bfe", "#ff5252"];
        for (let k = 0; k < 7; k++) {
          const fa = rot + k * 0.9;
          const fd = r * (0.28 + (k % 3) * 0.2);
          const fx = bx + Math.cos(fa) * fd, fy = by + Math.sin(fa) * fd;
          ctx.fillStyle = coresAF[(Math.abs(Math.floor(obj.x)) + k) % coresAF.length];
          ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(fx, fy, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#f1c40f";
          ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      } else if (obj.variant === "mossy") {
        ctx.fillStyle = "#33a354";
        for (let k = 0; k < 4; k++) {
          const fa = rot + k * 1.57;
          ctx.beginPath(); ctx.ellipse(bx + Math.cos(fa) * (r * 0.38), by + Math.sin(fa) * (r * 0.38), 7, 4.5, fa, 0, Math.PI * 2); ctx.fill();
        }
      } else if (obj.variant === "leafy") {
        ctx.fillStyle = "#145a32";
        for (let k = 0; k < 5; k++) {
          const fa = rot + k * 1.25;
          ctx.beginPath();
          ctx.moveTo(bx + Math.cos(fa) * (r * 0.65), by + Math.sin(fa) * (r * 0.65));
          ctx.lineTo(bx + Math.cos(fa + 0.3) * (r * 0.25), by + Math.sin(fa + 0.3) * (r * 0.25));
          ctx.lineTo(bx + Math.cos(fa - 0.3) * (r * 0.25), by + Math.sin(fa - 0.3) * (r * 0.25));
          ctx.closePath(); ctx.fill();
        }
      }
      // Folhinhas em losango/V para dar textura sem usar círculos
      ctx.fillStyle = "#2d994c";
      for (let f = 0; f < 3; f++) {
        const fa = rot + f * 2.1 + 0.4;
        const fx = bx + Math.cos(fa) * (r * 0.42);
        const fy = by + Math.sin(fa) * (r * 0.42);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(fa);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(0, -3);
        ctx.lineTo(-5, 0);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (obj.hasFruit) {
        const fruitKey = obj.variant === "grape" ? "grape" : (obj.variant === "pepper" ? "pepper" : "apple");
        for (let k = 0; k < 3; k++) {
          const fx = bx + Math.cos(k * 2.1 + rot) * 18;
          const fy = by + Math.sin(k * 2.1 + rot) * 18;
          desenharFrutaCacheada(fx, fy, fruitKey, 0.58);
        }
      }
    if (obj.burning) {
        const fogoForca = Math.max(0.05, 1 - burnProg);
        const bal = Math.sin(now * 0.008 + obj.x) * 3 * fogoForca;
        const pulo = (2.5 + Math.sin(now * 0.022 + obj.y) * 1.8) * fogoForca;
        const aOld = ctx.globalAlpha;
        ctx.globalAlpha = aOld * 0.55 * fogoForca;
        const szGlow = 120 * fogoForca;
        ctx.drawImage(warmGlowCanvas, bx - szGlow / 2, by - szGlow / 2, szGlow, szGlow);
        ctx.globalAlpha = aOld;

        desenharGotaChama(bx - 10 * fogoForca, by + 4, 11 * fogoForca, (26 + pulo) * fogoForca, bal, "#e65100");
        desenharGotaChama(bx + 10 * fogoForca, by + 2, 10 * fogoForca, (24 + pulo) * fogoForca, -bal, "#e65100");
        desenharGotaChama(bx, by + 6, 14 * fogoForca, (34 + pulo * 1.3) * fogoForca, bal * 0.8, "#ff9800");
        desenharGotaChama(bx, by + 6, 7 * fogoForca, (20 + pulo) * fogoForca, bal * 0.5, "#ffe082");
      }
    } else if (ds === 'res') {
      const rx = obj.x - cLeft;
      const ry = obj.y - cTop;
      const rType = obj.type;

      // sombras suaves das estruturas (árvore, palmeira e fogueira cuidam das próprias)
      if (rType === "wall_wood") {
        const horiz = Math.abs(Math.sin(obj.angle || 0)) < 0.1;
        if (horiz) desenharSombraSuave(rx + 4, ry + 14, 58, 16, 0.75);
        else desenharSombraSuave(rx + 6, ry + 4, 22, 56, 0.75);
      }
      else if (rType === "gate_wood") desenharSombraSuave(rx + 6, ry + 12, 62, 16, 0.75);
      else if (rType === "cabin") desenharSombraSuave(rx + 10, ry + 30, 132, 46, 0.85);
      else if (rType === "bed") desenharSombraSuave(rx + 4, ry + 16, 72, 26, 0.8);
      else if (rType === "chest") desenharSombraSuave(rx + 3, ry + 13, 48, 17, 0.8);

      if (rType === "tree") {
        desenharArvore(rx, ry, obj, now);
      } else if (rType === "palm") {
        desenharPalmeira(rx, ry, obj, now);
      } else if (rType === "campfire") {
        desenharFogueira(rx, ry, obj, now);
      } else if (rType === "wall_wood") {
        desenharCerca(rx, ry, obj);
      } else if (rType === "gate_wood") {
        desenharPortao(rx, ry, obj);
      } else if (rType === "cabin" || rType === "bed") {
        ctx.save();
        ctx.translate(rx, ry);
        if (rType === "cabin") desenharCabana(ctx);
        else desenharCama(ctx);

        if (obj.hp < obj.maxHp) {
          const barW = 44, barH = 5, barY = (rType === "cabin") ? -78 : -40;
          ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
          ctx.fillRect(-barW / 2, barY, barW, barH);
          ctx.fillStyle = "#2ecc71";
          ctx.fillRect(-barW / 2, barY, (obj.hp / obj.maxHp) * barW, barH);
        }
        ctx.restore();
      } else if (rType === "chest") {
        ctx.save();
        ctx.translate(rx, ry);
        desenharBau(ctx);

        if (obj.hp < obj.maxHp) {
          const barW = 44, barH = 5, barY = -34;
          ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
          ctx.fillRect(-barW / 2, barY, barW, barH);
          ctx.fillStyle = "#2ecc71";
          ctx.fillRect(-barW / 2, barY, (obj.hp / obj.maxHp) * barW, barH);
        }

        if (!state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - obj.x, player.y - obj.y) < 80) {
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 12px Arial";
          ctx.textAlign = "center";
          ctx.fillText(isMobile ? "TOQUE" : "CLIQUE", 0, -40);
        }
        ctx.restore();
      } else if (rType === "gravestone") {
        ctx.save();
        ctx.translate(rx, ry);
        desenharSombraSuave(2, 13, 38, 14, 0.7);
        desenharLapide(ctx);
        if (obj.ownerName) {
          ctx.fillStyle = "#ecf0f1";
          ctx.strokeStyle = "rgba(0,0,0,0.8)";
          ctx.lineWidth = 3;
          ctx.font = "bold 11px Arial";
          ctx.textAlign = "center";
          ctx.strokeText(obj.ownerName, 0, -28);
          ctx.fillText(obj.ownerName, 0, -28);
        }
        if (obj.hasLoot && !state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - obj.x, player.y - obj.y) < 80) {
          ctx.fillStyle = "#f1c40f";
          ctx.font = "bold 11px Arial";
          ctx.textAlign = "center";
          ctx.fillText(isMobile ? "TOQUE" : "CLIQUE", 0, -42);
        }
        ctx.restore();
      }
    } else if (ds === 'p') {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      if (!player.dead) {
        drawPlayer(ctx, px, py, player.angle, player.hidden);
      }
      if (player.chatTimer > 0) player.chatTimer -= state.dt;
      if (state.isGameStarted && !player.dead && !player.hidden) {
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
        ctx.lineWidth = 3;
        ctx.font = "bold 13px Arial";
        ctx.textAlign = "center";
        const nomeLocal = nomeComTag(player.name, player.clanTag);
        ctx.strokeText(nomeLocal, px, py - 34);
        ctx.fillText(nomeLocal, px, py - 34);
        ctx.restore();
        if (player.chatText && player.chatTimer > 0) {
          desenharBalaoFala(ctx, px, py - 50, player.chatText);
        }
      }
    } else if (ds === 'op') {
      desenharOutroJogador(ctx, cLeft, cTop, obj);
    } else if (ds === 'z') {
      desenharZumbi(obj.x - cLeft, obj.y - cTop, obj, now);
    } else if (ds === 'a') {
      desenharCoelho(obj.x - cLeft, obj.y - cTop, obj, now);
    } else if (ds === 'j') {
      desenharOnca(obj.x - cLeft, obj.y - cTop, obj, now);
    }
  }

  for (let i = 0; i < birdNests.length; i++) {
    if (birdNests[i].onTree) desenharNinho(birdNests[i]);
  }

  // ☁️ Sombras de nuvens deslizando pelo mapa durante o dia
  desenharSombrasNuvens(now, cLeft, cTop, cWidth, cHeight);

 for (let i = 0; i < birds.length; i++) {
  const b = birds[i];
  if (!b.active) continue;
  if (b.x > cLeft - 60 && b.x < cLeft + cWidth + 60 &&
      b.y > cTop - 60 && b.y < cTop + cHeight + 60) {
    desenharPassaro(b.x - cLeft, b.y - cTop, b, now);
  }
}
 // 🐝 DESENHO DAS ABELHAS
  for (let i = 0; i < bees.length; i++) {
    const bee = bees[i];
    if (bee.x < cLeft - 40 || bee.x > cLeft + cWidth + 40 ||
        bee.y < cTop - 40 || bee.y > cTop + cHeight + 40) continue;
    const bx = bee.x - cLeft, by = bee.y - cTop;
    const flap = Math.sin(now * 0.18 + i) * 0.35;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(bee.angle || 0);
    // Asas
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath(); ctx.ellipse(-1, -4.5 + flap * 2, 4.2, 2.4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-1, 4.5 - flap * 2, 4.2, 2.4, 0.4, 0, Math.PI * 2); ctx.fill();
    // Ferrão e corpo listrado
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-9, -1.3); ctx.lineTo(-9, 1.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd54f"; ctx.strokeStyle = "#212121"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 5.8, 3.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#212121"; ctx.fillRect(-2.5, -3.4, 1.8, 6.8); ctx.fillRect(0.8, -3.4, 1.6, 6.8);
    if (bee.pollen) {
      ctx.fillStyle = "#ffeb3b";
      ctx.beginPath(); ctx.arc(1, -3.2, 1.7, 0, Math.PI * 2); ctx.arc(1, 3.2, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // 8. PROJÉTEIS (Dardos tóxicos do Cuspidor) E PARTÍCULAS
  for (let i = 0; i < zombieSpits.length; i++) {
    const s = zombieSpits[i];
    const sx = s.x - cLeft, sy = s.y - cTop;
    if (sx < -40 || sx > cWidth + 40 || sy < -40 || sy > cHeight + 40) continue;

    const ang = Math.atan2(s.vy, s.vx);
    const corPonta = s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71");
    const corBrilho = s.isFire ? "rgba(255, 87, 34, 0.30)" : (s.isRadioactive ? "rgba(118, 255, 3, 0.32)" : "rgba(46, 204, 113, 0.28)");
    
    if (!s.isDart) {
      const corBola = (s.isFire && s.isRadioactive) ? "#76ff03" : (s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71"));
      const rad = (s.isFire || s.isRadioactive) ? 7.5 : 6;
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = s.isFire ? "#ff5722" : corBola;
      ctx.beginPath(); ctx.arc(sx, sy, rad * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = corBola;
      ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
      if (s.isFire && s.isRadioactive) { ctx.strokeStyle = "#ff5722"; ctx.lineWidth = 2.5; ctx.stroke(); }
      ctx.restore();
      continue;
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);

    // Aura atrás do dardo + rastro de vento
    ctx.fillStyle = corBrilho;
    ctx.beginPath(); ctx.ellipse(2, 0, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = corBrilho;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-10, 0); ctx.stroke();

    // Penas traseiras do dardo
    ctx.fillStyle = s.isRadioactive ? "#ccff90" : (s.isFire ? "#ffcc80" : "#a5d6a7");
    ctx.beginPath();
    ctx.moveTo(-8, 0); ctx.lineTo(-14, -4.5); ctx.lineTo(-10, 0); ctx.lineTo(-14, 4.5);
    ctx.closePath(); ctx.fill();

    // Haste do dardo
    ctx.fillStyle = "#3e2723";
    ctx.fillRect(-10, -1.6, 15, 3.2);

    // Ponta afiada banhada em veneno/fogo
    ctx.fillStyle = corPonta;
    ctx.strokeStyle = (s.isFire && s.isRadioactive) ? "#ff5722" : "#1b5e20";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(3, -4.2); ctx.lineTo(5, 0); ctx.lineTo(3, 4.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.restore();
  }

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    ctx.save();
    ctx.translate(a.x - cLeft, a.y - cTop);
    ctx.rotate(a.angle);

    // rastro de vento atrás da flecha (sem alocar gradiente todo frame)
    {
      ctx.strokeStyle = "rgba(255,255,255,0.26)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(-18, 0); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-46, -4); ctx.lineTo(-20, -3); ctx.moveTo(-46, 4); ctx.lineTo(-20, 3); ctx.stroke();
    }
    desenharFlecha(ctx);

    ctx.restore();
  }

  drawParticles();

  // 🟢 SELETOR TRANSPARENTE (FANTASMA DA ESTRUTURA NO CURSOR OU FRENTE DO JOGADOR)
  if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
    ctx.save();
    let rawScreenX, rawScreenY;
    if (isMobile) {
      rawScreenX = (player.x + Math.cos(player.angle) * 55) - cLeft;
      rawScreenY = (player.y + Math.sin(player.angle) * 55) - cTop;
    } else {
      const rect = canvas.getBoundingClientRect();
      const scaleX = cWidth / rect.width;
      const scaleY = cHeight / rect.height;
      rawScreenX = (mouse.x - rect.left) * scaleX;
      rawScreenY = (mouse.y - rect.top) * scaleY;
    }

    const posEst = calcularPosicaoEstrutura(
      state.placingStructure,
      rawScreenX + cLeft,
      rawScreenY + cTop,
      state.currentStructureAngle
    );
    const ghostX = posEst.x - cLeft;
    const ghostY = posEst.y - cTop;
    const foraAlcance = !isMobile && Math.hypot(posEst.x - player.x, posEst.y - player.y) > 220;
    const podeConstruir = posEst.valido && !foraAlcance;

    if (posEst.encaixada && podeConstruir) {
      ctx.strokeStyle = "rgba(46, 204, 113, 0.85)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(ghostX, ghostY, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.globalAlpha = podeConstruir ? 0.50 : 0.35;

    if (state.placingStructure === "campfire") {
      ctx.save();
      ctx.translate(ghostX, ghostY);
      ctx.fillStyle = "#5d4037";
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i * 45) * Math.PI / 180);
        ctx.fillRect(-22.5, -4.5, 45, 9);
        ctx.restore();
      }
      ctx.fillStyle = "#e67e22";
      ctx.beginPath();
      ctx.arc(0, -8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (state.placingStructure === "wall_wood") {
      ctx.save();
      ctx.translate(ghostX, ghostY);
      ctx.rotate(state.currentStructureAngle);

      desenharCercaCorpo(ctx, 0);

      ctx.restore();
    } else if (state.placingStructure === "gate_wood") {
      // Fantasma próprio do portão (2 postes laterais, folha central, maçaneta e arco de abertura)
      ctx.save();
      ctx.translate(ghostX, ghostY);
      ctx.rotate(state.currentStructureAngle);

      desenharPortaoCorpo(ctx, false);

      ctx.strokeStyle = "#2ecc71";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(-16, 0, 32, -1.3, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    } else if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
      ctx.save();
      ctx.translate(ghostX, ghostY);
      if (state.placingStructure === "base_marker") desenharMarcadorBase(ctx, "#bdc3c7");
      else if (state.placingStructure === "cabin") desenharCabana(ctx);
      else if (state.placingStructure === "chest") desenharBau(ctx);
      else desenharCama(ctx);
      ctx.restore();
    }

    if (!podeConstruir) {
      const rAviso = state.placingStructure === "cabin" ? 56 : 30;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "rgba(231, 76, 60, 0.35)";
      ctx.strokeStyle = "#e74c3c";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ghostX, ghostY, rAviso, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.lineCap = "round";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ghostX - 9, ghostY - 9); ctx.lineTo(ghostX + 9, ghostY + 9);
      ctx.moveTo(ghostX + 9, ghostY - 9); ctx.lineTo(ghostX - 9, ghostY + 9);
      ctx.stroke();
    }

    ctx.restore();
  }

  // 9. 🌙 NOITE COM MÁSCARA DE LUZ E ESTRELAS CORRIGIDAS
  if (isNight) {
    let opacidadeNoite = 0.85;
    if (typeof state.dayCount !== 'undefined') {
      if (state.dayCount === 1) opacidadeNoite = 0.75;
      else if (state.dayCount === 2) opacidadeNoite = 0.80;
    }

    if (state.worldTime <= 20) {
      const progress = state.worldTime / 20;
      const factor = 0.53 + 0.47 * progress;
      opacidadeNoite *= factor;
    } else if (state.worldTime >= NIGHT_DURATION - 20) {
      const progress = (NIGHT_DURATION - state.worldTime) / 20;
      const factor = 0.53 + 0.47 * progress;
      opacidadeNoite *= factor;
    }

    if (state.currentMoon) opacidadeNoite = Math.max(0.12, Math.min(0.95, opacidadeNoite * state.currentMoon.dark));

    // ESTRELAS (com módulo positivo e coordenadas normalizadas)
    const starPx = cLeft * 0.1;
    const starPy = cTop * 0.1;
    const starMult = luaMult("stars");
    ctx.save();
    ctx.fillStyle = "white";
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      ctx.globalAlpha = Math.min(1, s.a * starMult * (0.78 + 0.22 * Math.sin(now * 0.002 * (1 + s.s) + i)));
      const sx = (((s.nx * cWidth - starPx) % cWidth) + cWidth) % cWidth;
      const sy = (((s.ny * cHeight - starPy) % cHeight) + cHeight) % cHeight;
      ctx.fillRect(sx, sy, s.s, s.s);
    }
    ctx.restore();

    // ✨ Estrela cadente ocasional
    if (!isLowPerf) {
      if (!estrelaCadente && now > proxEstrelaCadente) {
        estrelaCadente = { t0: now, x: cWidth * (0.2 + Math.random() * 0.6), y: cHeight * (0.05 + Math.random() * 0.3), ang: 0.45 + Math.random() * 0.35, len: 140 + Math.random() * 100 };
        proxEstrelaCadente = now + 9000 + Math.random() * 14000;
      }
      if (estrelaCadente) {
        const t = (now - estrelaCadente.t0) / 900;
        if (t >= 1) {
          estrelaCadente = null;
        } else {
          const e = estrelaCadente;
          const hx = e.x + Math.cos(e.ang) * e.len * 2.2 * t;
          const hy = e.y + Math.sin(e.ang) * e.len * 2.2 * t;
          const tx = hx - Math.cos(e.ang) * e.len;
          const ty = hy - Math.sin(e.ang) * e.len;
          const gr = ctx.createLinearGradient(tx, ty, hx, hy);
          gr.addColorStop(0, "rgba(255,255,255,0)");
          gr.addColorStop(1, "rgba(255,255,255,0.9)");
          ctx.save();
          ctx.globalAlpha = Math.sin(t * Math.PI);
          ctx.strokeStyle = gr;
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
          ctx.restore();
        }
      }
    }

   // ETAPA B: MÁSCARA DE LUZ UNIFICADA EM MEIA RESOLUÇÃO (sem escurecer luzes sobrepostas!)
    const lw = lightCanvas.width, lh = lightCanvas.height;
    lCtx.clearRect(0, 0, lw, lh);
    bCtx.clearRect(0, 0, lw, lh);

    lCtx.save();
    lCtx.scale(lw / cWidth, lh / cHeight);
    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      const szLuz = 920 * flickerFogo(now, res.x, res.y);
      lCtx.drawImage(campfireLightCanvas, (res.x - cLeft) - szLuz / 2, (res.y - cTop) - szLuz / 2, szLuz, szLuz);
    }

    if (player.weapon === 6 || player.accessory === "torch") {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      const torchMult = luaMult("torch");
      const rOuter = (state.isRaining ? 165 : 185) * torchMult;
      const rLuz = rOuter * flickerTocha(now);
      lCtx.drawImage(torchLightCanvas, px - rLuz, py - rLuz, rLuz * 2, rLuz * 2);
    }
    lCtx.restore();

    bCtx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.95, opacidadeNoite + 0.08)})`;
    bCtx.fillRect(0, 0, lw, lh);
    bCtx.globalCompositeOperation = 'destination-out';
    bCtx.drawImage(lightCanvas, 0, 0);
    bCtx.globalCompositeOperation = 'source-over';

    ctx.drawImage(breuCanvas, 0, 0, cWidth, cHeight);

    // ETAPA C: CALOR, FUMAÇA E VINHETA
    ctx.save();
    ctx.drawImage(getNightVignette(cWidth, cHeight), 0, 0);

    // 🔦 brilho quente da tocha do jogador (igual ao da fogueira)
    if (player.weapon === 6 || player.accessory === "torch") {
      const tpx = player.x - cLeft + Math.cos(player.angle || 0) * 16;
      const tpy = player.y - cTop + Math.sin(player.angle || 0) * 16;
      const fT = flickerTocha(now);
      const szT = 260 * fT * luaMult("torch");
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = state.isRaining ? 0.5 : 0.7;
      ctx.drawImage(warmGlowCanvas, tpx - szT / 2, tpy - szT / 2, szT, szT);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      const fx = res.x - cLeft;
      const fy = res.y - cTop;

      const pulso = flickerFogo(now, res.x, res.y);
      const szCalor = 300 * pulso;
      ctx.drawImage(campfireHeatCanvas, fx - szCalor / 2, fy - szCalor / 2, szCalor, szCalor);

      // brilho alaranjado aditivo que respira junto com a chama
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.55 * pulso;
      const szBrilho = 330 * pulso;
      ctx.drawImage(warmGlowCanvas, fx - szBrilho / 2, fy - 8 - szBrilho / 2, szBrilho, szBrilho);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // fumaça: bolinhas macias que sobem, abrem e somem
      for (let k = 0; k < 5; k++) {
        const t = ((now * 0.00032 + k / 5) % 1);
        const sz = 14 + t * 34;
        ctx.globalAlpha = (1 - t) * 0.42;
        ctx.drawImage(smokeSprite, fx + Math.sin(now * 0.002 + k * 1.7) * (6 + t * 12) - sz / 2, (fy - 24) - t * 96 - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // 10. VAGA-LUMES (sprite de brilho pré-renderizado)
  for (let i = 0; i < fireflies.length; i++) {
    const f = fireflies[i];
    const size = f.r * 8;
    ctx.globalAlpha = f.alpha;
    ctx.drawImage(fireflyGlowCanvas, (f.x - cLeft) - size / 2, (f.y - cTop) - size / 2, size, size);
  }
  ctx.globalAlpha = 1.0;

  drawExplosoes();
  drawMinigamePesca();
  drawLuaIndicador();
  drawLuaBanner();
  drawBloodMoonText();
  // 🔥 Barra de vida laranja do Zumbi de Fogo (Boss) no topo da tela
  if (state.isGameStarted && !player.dead) {
    const fireBoss = state.zombies.find(z => z.active && z.type === "fire_boss");
    if (fireBoss) {
      const bw = Math.min(420, cWidth - 60), bh = 18;
      const bx = (cWidth - bw) / 2;
      const by = state.isBloodMoon ? 114 : 46;
      const frac = Math.max(0, Math.min(1, fireBoss.hp / (fireBoss.maxHp || 3500)));

      ctx.save();
      ctx.fillStyle = "rgba(15, 10, 8, 0.82)";
      ctx.strokeStyle = "#ff6d00";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(bx - 8, by - 22, bw + 16, bh + 30, 10); ctx.fill(); ctx.stroke();

      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffb74d"; ctx.font = "bold 12px 'Segoe UI', Arial";
      ctx.fillText(`ZUMBI DE FOGO · ${Math.ceil(fireBoss.hp)} / ${fireBoss.maxHp}`, cWidth / 2, by - 10);

      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
      if (frac > 0) {
        const gf = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gf.addColorStop(0, "#e65100"); gf.addColorStop(0.5, "#ff6d00"); gf.addColorStop(1, "#ffab00");
        ctx.fillStyle = gf;
        ctx.beginPath(); ctx.roundRect(bx, by, Math.max(12, bw * frac), bh, 8); ctx.fill();
      }
      ctx.restore();
    }
  }
  if (state.isBloodMoon && !state.isDay && state.isGameStarted && !player.dead) {
    ctx.save();
    const txt = "🩸 LUA DE SANGUE";
    ctx.font = "bold 16px 'Segoe UI', Arial";
    const w = ctx.measureText(txt).width + 26;
    ctx.fillStyle = "rgba(30, 0, 0, 0.72)";
    ctx.beginPath(); ctx.roundRect(cWidth / 2 - w / 2, 10, w, 28, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255, 50, 50, 0.65)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#ff4d4d"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(txt, cWidth / 2, 24.5);
    ctx.restore();
  }
  drawWeather(ctx, canvas, cLeft, cTop);
  drawAtmosphereEffects(ctx, canvas, state.dt, state.isGameStarted, player, state.isBloodMoon, state.isDay, state.worldTime, state.dayCount, state.currentMoon);

  // 🩸 Vinheta vermelha pulsando no ritmo do coração quando a vida está baixa
  if (state.isGameStarted && !player.dead && player.maxHp > 0 && player.hp <= player.maxHp * 0.3) {
    const gravidade = clamp01((player.maxHp * 0.3 - player.hp) / (player.maxHp * 0.3));
    const batida = Math.max(0, 1 - (now - (state.ultimoBatimento || 0)) / 450);
    const forca = (0.18 + 0.22 * gravidade) + 0.16 * batida;
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, forca);
    ctx.drawImage(getBloodVignette(cWidth, cHeight), 0, 0);
    ctx.restore();
  }

  // 11. HUD PC
  if (state.isGameStarted && !player.dead && !isMobile) {
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    if (!state.craftingOpen && !state.inventoryOpen) {
      ctx.save();
      const hoverCfg = mouse.x >= 20 && mouse.x <= 180 && mouse.y >= 25 && mouse.y <= 65;
      const hoverCla = mouse.x >= 190 && mouse.x <= 285 && mouse.y >= 25 && mouse.y <= 65;

      // Botão Configuração
      ctx.drawImage(botaoConfigCanvas, 20, 25, 160, 40);
      if (hoverCfg) {
        ctx.strokeStyle = "rgba(46, 204, 113, 0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(20.8, 25.8, 158.4, 38.4, 10); ctx.stroke();
      }
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#eef3f7"; ctx.font = "bold 11px 'Segoe UI', Arial";
      ctx.fillText("CONFIGURAÇÃO", 56, 45.5);

      // Botão Clã + pílula [K]
      ctx.drawImage(botaoClaCanvas, 190, 25, 95, 40);
      if (hoverCla) {
        ctx.strokeStyle = "rgba(93, 173, 226, 0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(190.8, 25.8, 93.4, 38.4, 10); ctx.stroke();
      }
      ctx.fillStyle = "#eef3f7"; ctx.font = "bold 11.5px 'Segoe UI', Arial";
      ctx.fillText("CLÃ", 223, 45.5);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(256, 36, 21, 18, 5); ctx.fill(); ctx.stroke();
      ctx.textAlign = "center"; ctx.fillStyle = "#9fd6ff"; ctx.font = "bold 10px 'Segoe UI', Arial";
      ctx.fillText("K", 266.5, 45.5);

      ctx.restore();
    }

    const sPX = player.x - cLeft;
    const sPY = player.y - cTop;
    ctx.save();
    if (sPX < 240 && sPY < 270) {
      ctx.globalAlpha = 0.25;
    }

    desenharHUDRecursos(now);
    desenharHUDBarras(now);
    ctx.restore();

    // MINIMAPA (fundo estático cacheado + marcadores dinâmicos)
    const sz = MINIMAP_SIZE, p = 6, mx = cWidth - sz - p, my = p, sc = sz / MAP;
    ctx.save();

    if (sPX > cWidth - 180 && sPY < 180) {
      ctx.globalAlpha = 0.25;
    }

    const cacheKey = `${state.worldSeed || 0}|${mountains.length}|${mapLayout.aguas.length}`;
    if (cacheKey !== minimapCacheKey) {
      minimapCacheKey = cacheKey;
      minimapBgCtx.clearRect(0, 0, sz, sz);
      minimapBgCtx.fillStyle = "rgba(0,0,0,0.6)";
      minimapBgCtx.fillRect(0, 0, sz, sz);
      const aguasM = mapLayout.aguas || [];
      minimapBgCtx.lineCap = "round";
      for (let i = 0; i < aguasM.length; i++) {
        const a = aguasM[i];
        if (!(a.sand > 0)) continue;
        if (a.kind === "circle") {
          minimapBgCtx.fillStyle = SAND_COLOR;
          minimapBgCtx.beginPath();
          minimapBgCtx.arc(a.x * sc, a.y * sc, (a.r + a.sand) * sc, 0, Math.PI * 2);
          minimapBgCtx.fill();
        } else {
          minimapBgCtx.strokeStyle = SAND_COLOR;
          minimapBgCtx.lineWidth = (a.r + a.sand) * 2 * sc;
          minimapBgCtx.beginPath();
          minimapBgCtx.moveTo(a.x1 * sc, a.y1 * sc);
          minimapBgCtx.lineTo(a.x2 * sc, a.y2 * sc);
          minimapBgCtx.stroke();
        }
      }
      for (let i = 0; i < aguasM.length; i++) {
        const a = aguasM[i];
        if (a.kind === "circle") {
          minimapBgCtx.fillStyle = "#3498db";
          minimapBgCtx.beginPath();
          minimapBgCtx.arc(a.x * sc, a.y * sc, a.r * sc, 0, Math.PI * 2);
          minimapBgCtx.fill();
        } else {
          minimapBgCtx.strokeStyle = "#3498db";
          minimapBgCtx.lineWidth = Math.max(1.5, a.r * 2 * sc);
          minimapBgCtx.beginPath();
          minimapBgCtx.moveTo(a.x1 * sc, a.y1 * sc);
          minimapBgCtx.lineTo(a.x2 * sc, a.y2 * sc);
          minimapBgCtx.stroke();
        }
      }
      minimapBgCtx.fillStyle = MOUNTAIN_COLOR;
      for (let i = 0; i < mountains.length; i++) {
        const m = mountains[i];
        minimapBgCtx.beginPath();
        minimapBgCtx.arc(m.x * sc, m.y * sc, m.r * sc, 0, Math.PI * 2);
        minimapBgCtx.fill();
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mx, my, sz, sz, 10);
    ctx.clip();
    ctx.drawImage(minimapBgCanvas, mx, my);
    ctx.restore();

    marcadoresBase.forEach(m => {
      if (!m.alive || !m.color) return;
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.arc(mx + m.x * sc, my + m.y * sc, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    });
    const meuIdMapa = getMeuSocketId();
    for (let gi = state._staticResCount || 0; gi < state.resources.length; gi++) {
      const g = state.resources[gi];
      if (!g.alive || g.type !== "gravestone" || !g.hasLoot || g.ownerId !== meuIdMapa) continue;
      ctx.fillStyle = "#ecf0f1";
      ctx.strokeStyle = "#2c3e50"; ctx.lineWidth = 1.5;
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
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
      }
    });
    // seta do jogador apontando para onde ele olha
    ctx.save();
    ctx.translate(mx + player.x * sc, my + player.y * sc);
    ctx.rotate(player.angle || 0);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(0,0,0,0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // moldura do minimapa
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(mx, my, sz, sz, 10); ctx.stroke();

    // chip "DIA N" ao lado do minimapa (só se couber sem encostar no banner central)
    if (mx - 130 > cWidth / 2 + 190) desenharChipDia(mx - 128, my, 120, 28);

    ctx.restore();
    ctx.restore();
  }

  const isConfigAberto = state.configPanel && state.configPanel.style.display === "flex";

  if (!player.dead) {
    drawHints();
    drawTemperatureUI();

    if (isMobile) {
      drawMobileHUD();
      drawJoystick();
      drawAimJoystick();

      if (!isConfigAberto) {
        if (state.craftingOpen) {
          drawCraftingMenu();
        } else if (state.inventoryOpen) {
          drawFullscreenInventory();
        }
      }
    } else {
      if (!isConfigAberto) {
        if (state.craftingOpen) {
          drawCraftingMenu();
        } else if (state.inventoryOpen) {
          drawFullscreenInventory();
        }
      }
    }
  }
  drawHotbar();
  drawSeletorCorMarker();
  desenharOutrosJogadores(ctx, cLeft, cTop);
  
  // 🌄 Tela inicial: clima de pôr do sol, feixes de luz, pólen e folhas por cima do mapa
  if (!state.isGameStarted) desenharAtmosferaMenu(now, cWidth, cHeight);
  ctx.restore();
}