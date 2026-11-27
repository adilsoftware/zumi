// 🎨 RENDERIZAÇÃO (um frame)
import { MAP, MOUNTAIN_COLOR, NIGHT_DURATION, SAND_COLOR, SAND_WIDTH } from './constants.js';
import { desenharBau, desenharCabana, desenharCama, desenharMarcadorBase, desenharSacola } from '../ui/drawings.js';
import { circularRiver, mountains, rivers } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { drawAtmosphereEffects, drawWeather } from '../world/weather.js';
import { arrows, bCtx, birdNests, birds, breuCanvas, bushes, canvas, ctx, fireflies, fishes, flowers, groundDetails, isLowPerf, isMobile, jaguars, lCtx, lightCanvas, particles, rabbitHoles, state, zombieSpits } from './state.js';
import { luaMult } from '../entities/enemies.js';
import { drawExplosoes } from '../entities/particles.js';
import { ESTRUTURAS_BASE, camX, camY, drawPlayer, marcadoresBase, player } from '../entities/player.js';
import { drawAlgae, drawRock } from '../entities/wildlife.js';
import { drawAimJoystick, drawBloodMoonText, drawHints, drawHotbar, drawJoystick, drawLuaBanner, drawLuaIndicador, drawMinigamePesca, drawMobileHUD, drawTemperatureUI } from '../ui/hud.js';
import { mouse } from '../ui/input.js';
import { drawCraftingMenu, drawFullscreenInventory, drawSeletorCorMarker } from '../ui/menus.js';
import { desenharBalaoFala, desenharOutroJogador, desenharOutrosJogadores,
nomeComTag, otherPlayers, podeAtravessarPortao } from '../net/multiplayer.js';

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

const jaguarBodyCanvas = document.createElement('canvas');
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

  // 3. Cacho de cocos no miolo central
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

  // Barra de vida se sofrer dano
  const hpPct = res.hp / res.maxHp;
  if (hpPct < 1) {
    const barW = 35;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(rx - barW / 2, ry - 80, barW, 5);
    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(rx - barW / 2, ry - 80, barW * hpPct, 5);
  }
}

function desenharFogueira(rx, ry, res, now) {
  ctx.save();
  ctx.translate(rx, ry);
  ctx.fillStyle = "#5d4037";
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * 45) * Math.PI / 180);
    ctx.fillRect(-22.5, -4.5, 45, 9);
    ctx.fillStyle = "#4e342e";
    ctx.fillRect(-22.5, 0, 45, 3);
    ctx.restore();
  }
  ctx.restore();

  // Chama fluida baseada em ondas senoidais
  const pulo = 3.5 + Math.sin(now * 0.018 + res.x) * 2.2 + Math.cos(now * 0.031 + res.y) * 1.3;
  ctx.fillStyle = "#e67e22";
  ctx.beginPath(); ctx.arc(rx, ry - 8, 15 + pulo, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#f1c40f";
  ctx.beginPath(); ctx.arc(rx, ry - 8, 8 + pulo * 0.5, 0, Math.PI * 2); ctx.fill();

  if (!state.isDay) {
    ctx.fillStyle = "#ffcc00";
    ctx.globalAlpha = 0.8;
    for (let j = 0; j < 3; j++) {
      const tempoBrasa = now * 0.003 + j;
      const bx = rx + Math.sin(tempoBrasa) * 20;
      const by = (ry - 15) - (now * 0.08 + j * 30) % 80;
      ctx.fillRect(bx, by, 2.5, 2.5);
    }
    ctx.globalAlpha = 1.0;
  }

  const maxHp = res.maxHp || 300;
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

  [-16, 0, 16].forEach(posX => {
    ctx.fillStyle = "#5d4037";
    ctx.beginPath();
    ctx.moveTo(posX - 4, -18);
    ctx.lineTo(posX, -26);
    ctx.lineTo(posX + 4, -18);
    ctx.lineTo(posX + 4, 10);
    ctx.lineTo(posX - 4, 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(posX - 2, -18, 4, 28);
  });

  [-6, 4].forEach(posY => {
    ctx.fillStyle = "#8d6e63";
    ctx.fillRect(-22, posY - 4, 44, 8);
    ctx.strokeStyle = "#4e342e";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-22, posY - 4, 44, 8);

    ctx.fillStyle = "#bdc3c7";
    [-16, 0, 16].forEach(px => {
      ctx.beginPath();
      ctx.arc(px, posY, 1.5, 0, Math.PI * 2);
      ctx.fill();
    });
  });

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

  // Postes laterais
  ctx.fillStyle = "#5d4037";
  ctx.fillRect(-24, -8, 8, 16);
  ctx.fillRect(16, -8, 8, 16);

  // Folha do portão (gira 75° quando aberto para aliado)
  ctx.save();
  ctx.translate(-16, 0);
  if (aberto) ctx.rotate(-1.3);
  ctx.fillStyle = aberto ? "#a1887f" : "#8d6e63";
  ctx.fillRect(0, -5, 32, 10);
  ctx.strokeStyle = aberto ? "#2ecc71" : "#3e2723";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, -5, 32, 10);
  ctx.fillStyle = "#f1c40f";
  ctx.beginPath(); ctx.arc(26, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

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

function desenharArvore(rx, ry, obj) {
  // Sombra suave no chão
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.beginPath();
  ctx.ellipse(rx, ry + 36, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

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

  // Copa principal + contorno suave
  ctx.fillStyle = obj.color;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.24)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(rx, ry, obj.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ❤️ VIDA DA ÁRVORE
  if (obj.hp < obj.maxHp) {
    const hpPct = obj.hp / obj.maxHp;
    const barW = 34;
    const barH = 5;
    const bx = rx - barW / 2;
    const by = ry - obj.r - 14;

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(bx, by, barW, barH);

    ctx.fillStyle = obj.color;
    ctx.fillRect(bx, by, barW * hpPct, barH);
  }
}

function desenharZumbi(rx, ry, z, now) {
  ctx.save();
  ctx.translate(rx, ry);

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
  if (z.type === "brute" && z.mutation === "purple_titan") {
    bodyColor = "#6a1b9a"; armColor = "#8e24aa"; handColor = "#4a148c"; eyeColor = "#ea80fc";
  }
  if (z.isLeader) {
    eyeColor = "#ff1744";
  }
  if (z.isMad) {
    eyeColor = "#00ff66";
  }

  let clothesColor = null;
  if (z.clothesVariant > 0) {
    const coresRoupas = [
      null,
      "#4b3b8c",
      "#962d2d",
      "#2d2d2d",
      "#e67e22",
      "#d35400",
      "#1abc9c",
      "#eceff1"
    ];
    clothesColor = coresRoupas[z.clothesVariant];
  }

  const swing = (z.attackProgress || 0) * 14;

  // Mãos gigantes
  [1, -1].forEach(lado => {
    ctx.save();
    ctx.translate(z.r - 5 + swing, 13 * lado);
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

  if (clothesColor) {
    ctx.fillStyle = clothesColor;
    ctx.beginPath();
    ctx.arc(-z.r * 0.3, 0, z.r * 0.85, -Math.PI / 2, Math.PI / 2, true);
    ctx.fill();
  }

  if (z.type === "bomber") {
    ctx.save();
    if (z.mutation === "toxic") {
      if (!isLowPerf) {
        ctx.shadowColor = "#76ff03";
        ctx.shadowBlur = 12 + 6 * Math.sin(now / 110);
      }
      [-1, 1].forEach(lado => {
        ctx.fillStyle = "#388e3c";
        ctx.fillRect(-7, lado * 9 - 5, 14, 10);
        ctx.fillStyle = "#76ff03";
        ctx.fillRect(-4, lado * 9 - 2, 8, 4);
      });
    } else {
      if (!isLowPerf) {
        ctx.shadowColor = "#ff9800";
        ctx.shadowBlur = 10 + 6 * Math.sin(now / 120);
      }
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

  // Cicatriz no crânio
  ctx.strokeStyle = "rgba(10, 30, 15, 0.4)";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-z.r * 0.35, -z.r * 0.3);
  ctx.lineTo(-z.r * 0.1, -z.r * 0.5);
  ctx.stroke();

  if (z.isLeader) {
    ctx.fillStyle = "#f1c40f";
    ctx.strokeStyle = "#7f0000";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -9); ctx.lineTo(-10, -5); ctx.lineTo(-4, 0); ctx.lineTo(-10, 5); ctx.lineTo(-4, 9);
    ctx.lineTo(3, 6); ctx.lineTo(3, -6); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Rosto e pupilas
  ctx.save();
  if (z.isLeader && !isLowPerf) {
    ctx.shadowColor = "#ff1744";
    ctx.shadowBlur = 10;
  } else if (z.mutation === "purple_titan" && !isLowPerf) {
    ctx.shadowColor = "#ea80fc";
    ctx.shadowBlur = 9;
  } else if (z.isMad && !isLowPerf) {
    ctx.shadowColor = "#00e676";
    ctx.shadowBlur = 6;
  }
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(z.r * 0.4, -6, z.isLeader ? 3.6 : 3, 0, Math.PI * 2);
  ctx.arc(z.r * 0.4, 6, z.isLeader ? 3.6 : 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = z.isMad ? "#006622" : (z.isLeader ? "#3d0000" : "#ff0000");
  ctx.beginPath();
  ctx.arc(z.r * 0.4 + 1, -6, 1.2, 0, Math.PI * 2);
  ctx.arc(z.r * 0.4 + 1, 6, 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function desenharCoelho(rx, ry, a, now) {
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
  if (a.isBaby) ctx.scale(0.62, 0.62);

  const t = now * 0.001 + (a.x % 13);
  const aleijado = Boolean(a.crippled);
  const cavando = Boolean(a.digging);

  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.ellipse(-1, 3, 16, 13.5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.rotate(a.angle);

  const salto = aleijado ? Math.sin(t * 5) * 0.5 : (a.run ? Math.abs(Math.sin(t * 13)) * 2.2 : 0);
  ctx.translate(salto * 0.35, 0);

  const pelo = aleijado ? "#7a6158" : "#a18272";
  const peloClaro = aleijado ? "#9a8077" : "#bfa191";
  const contorno = "#4a362d";

  const digL = cavando ? Math.sin(t * 22) * 3.5 : 0;
  const digR = cavando ? -Math.sin(t * 22) * 3.5 : 0;
  const step = a.run && !aleijado ? Math.sin(t * 13) * 1.8 : 0;
  ctx.fillStyle = peloClaro;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.6;
  [
    { x: 11 + step + digL, y: -6.5 },
    { x: 11 - step + digR, y: 6.5 }
  ].forEach(pt => {
    ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  });

  ctx.fillStyle = "#fafafa";
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(-15, 0, 4.4, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = pelo;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 2.3;
  ctx.beginPath(); ctx.ellipse(-2, 0, 14.5, 13, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = peloClaro;
  ctx.beginPath(); ctx.ellipse(-2.5, 0, 9.5, 8.2, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = pelo;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(8.5, 0, 8.5, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = emNamoro ? "#ff66a3" : "#1c1c1c";
  ctx.beginPath(); ctx.arc(11.8, -4.1, 1.9, 0, Math.PI * 2); ctx.arc(11.8, 4.1, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(12.4, -4.6, 0.7, 0, Math.PI * 2); ctx.arc(12.4, 3.6, 0.7, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#f48fb1";
  ctx.beginPath(); ctx.arc(16.6, 0, 2.1, 0, Math.PI * 2); ctx.fill();

  const earTilt = (a.run || aleijado) ? 0.18 : 0.42;
  [-1, 1].forEach(lado => {
    ctx.save();
    ctx.translate(5.5, lado * 3.8);
    ctx.rotate(-lado * earTilt);
    ctx.fillStyle = pelo;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(-6.5, 0, 8.0, 3.3, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f4b6c2";
    ctx.beginPath(); ctx.ellipse(-6.5, 0, 5.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  if (aleijado) {
    ctx.fillStyle = "#b71c1c";
    ctx.beginPath(); ctx.ellipse(-4, 6.5, 3.8, 2.4, 0.35, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function desenharOnca(rx, ry, j, now) {
  ctx.save();
  ctx.translate(rx, ry);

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

  // Solo verde texturizado (travado nas coordenadas do mundo)
  const gx0 = Math.max(0, cLeft);
  const gy0 = Math.max(0, cTop);
  const gx1 = Math.min(MAP, cLeft + cWidth);
  const gy1 = Math.min(MAP, cTop + cHeight);
  if (gx1 > gx0 && gy1 > gy0) {
    ctx.save();
    ctx.translate(-cLeft, -cTop);
    ctx.fillStyle = groundPattern || "#3f8f4d";
    ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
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

  // 2. RIOS, AREIA DECORADA, OCEANO ANIMADO, ALGAS E PEIXES
  const r0 = rivers[0];
  const wavePulse = Math.sin(now * 0.003) * 3;

  // A) Areia com textura granulada
  ctx.save();
  ctx.translate(-cLeft, -cTop);
  ctx.fillStyle = sandPattern || SAND_COLOR;
  ctx.beginPath();
  ctx.rect(r0.x, r0.y - SAND_WIDTH, r0.w, r0.h + (SAND_WIDTH * 2));
  ctx.arc(circularRiver.x, circularRiver.y, circularRiver.r + SAND_WIDTH, 0, Math.PI * 2);
  ctx.fill();

  // B) Enfeites na areia seca (conchas, estrelas-do-mar, pedrinhas de praia)
  const desenharItemPraia = (wx, wy, seed) => {
    // Garante que nunca desenhe dentro da água do rio reto nem do lago circular
    if (wx >= r0.x && wx <= r0.x + r0.w && wy >= r0.y - 4 && wy <= r0.y + r0.h + 4) return;
    if (Math.hypot(wx - circularRiver.x, wy - circularRiver.y) < circularRiver.r + 6) return;
    if (wx < cLeft - 30 || wx > cLeft + cWidth + 30 || wy < cTop - 30 || wy > cTop + cHeight + 30) return;

    const tipo = Math.abs(seed) % 3;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate((seed % 62) * 0.1);

    if (tipo === 0) {
      // Concha em leque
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
      // Estrela-do-mar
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
      // Pedrinha de praia polida
      ctx.fillStyle = "#b0bec5";
      ctx.strokeStyle = "#607d8b";
      ctx.lineWidth = 1.1;
      desenharPoligono(ctx, 0, 0, 4.5, 5, seed);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // Enfeites ao redor do oceano circular
  const circStep = 95 / (circularRiver.r + SAND_WIDTH * 0.5);
  let idxC = 0;
  for (let a = 0; a < Math.PI * 2; a += circStep) {
    idxC++;
    const randR = circularRiver.r + 12 + ((idxC * 37) % Math.max(10, SAND_WIDTH - 20));
    desenharItemPraia(circularRiver.x + Math.cos(a) * randR, circularRiver.y + Math.sin(a) * randR, idxC * 17);
  }

  // Enfeites nas margens do rio (só na parte visível da tela)
  const rxStart = Math.max(r0.x + 20, Math.floor((cLeft - 40) / 110) * 110);
  const rxEnd = Math.min(r0.x + r0.w - 20, cLeft + cWidth + 40);
  for (let gx = rxStart; gx <= rxEnd; gx += 110) {
    const h = Math.abs(Math.floor(gx * 0.73));
    const offTop = 10 + (h % Math.max(8, SAND_WIDTH - 18));
    const offBot = 10 + ((h * 3) % Math.max(8, SAND_WIDTH - 18));
    desenharItemPraia(gx + (h % 35) - 17, r0.y - offTop, h);
    desenharItemPraia(gx + ((h * 5) % 35) - 17, r0.y + r0.h + offBot, h + 11);
  }

  // C) Espuma animada nas margens (desenhada antes da água para a união ficar limpa)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
  ctx.lineWidth = 7 + wavePulse;
  ctx.beginPath();
  ctx.rect(r0.x, r0.y, r0.w, r0.h);
  ctx.moveTo(circularRiver.x + circularRiver.r, circularRiver.y);
  ctx.arc(circularRiver.x, circularRiver.y, circularRiver.r, 0, Math.PI * 2);
  ctx.stroke();

  // D) Água principal + ondas animadas recortadas na união do rio e oceano
  ctx.beginPath();
  ctx.rect(r0.x, r0.y, r0.w, r0.h);
  ctx.moveTo(circularRiver.x + circularRiver.r, circularRiver.y);
  ctx.arc(circularRiver.x, circularRiver.y, circularRiver.r, 0, Math.PI * 2);
  ctx.fillStyle = r0.color;
  ctx.fill();

  ctx.clip();
  const flowX = (now * 0.018) % WATER_TILE;
  const flowY = Math.sin(now * 0.0012) * 8;
  ctx.translate(flowX, flowY);
  ctx.fillStyle = waterPattern;
  ctx.fillRect(cLeft - flowX - WATER_TILE, cTop - flowY - WATER_TILE, cWidth + WATER_TILE * 2, cHeight + WATER_TILE * 2);
  ctx.restore();

  drawAlgae(cLeft, cTop);

  // Peixes (5 raças com formatos distintos)
  for (let i = 0; i < fishes.length; i++) {
    const f = fishes[i];
    if (!f.alive) continue;
    if (f.x > cLeft - 50 && f.x < cLeft + cWidth + 50 &&
        f.y > cTop - 50 && f.y < cTop + cHeight + 50) {

      ctx.save();
      ctx.translate(f.x - cLeft, f.y - cTop);
      const emNamoroF = Boolean(f.love) || (f.loveUntil > now);
      if (emNamoroF) desenharCoracao(ctx, 0, -20, now);
      ctx.rotate(f.angle);
      if (f.isBaby) ctx.scale(0.58, 0.58);

      const forma = f.forma || 0;
      if (f.isBoosting) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(-f.r - 6, -3, 3, 0, Math.PI * 2);
        ctx.arc(-f.r - 10, 2, 2.5, 0, Math.PI * 2);
        ctx.arc(-f.r - 15, -1, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      let corFinal = f.color || "#3b78b5";
      if (f.pele === 1) corFinal = "#FF8C00";
      if (f.pele === 2) corFinal = "#f1c40f";
      const corEscura = "#102027";
      ctx.strokeStyle = corEscura;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";

      if (forma === 1) {
        const swim = Math.sin(now * 0.012 + (f.x % 10)) * 2.5;
        ctx.fillStyle = corFinal;
        [1, -1].forEach(lado => {
          ctx.beginPath();
          ctx.moveTo(-8, lado * 4);
          ctx.lineTo(-19, lado * 9 + swim * 0.4);
          ctx.lineTo(-13, lado * 3);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-30, -7 + swim);
        ctx.lineTo(-26, swim * 0.6);
        ctx.lineTo(-30, 7 + swim);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.quadraticCurveTo(8, -6.5, -19, -2.5);
        ctx.lineTo(-19, 2.5);
        ctx.quadraticCurveTo(8, 6.5, 20, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(13, -2.6, 2.4, 0, Math.PI * 2); ctx.arc(13, 2.6, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = emNamoroF ? "#ff4d94" : "#000";
        ctx.beginPath(); ctx.arc(13.8, -2.6, 1.2, 0, Math.PI * 2); ctx.arc(13.8, 2.6, 1.2, 0, Math.PI * 2); ctx.fill();

      } else if (forma === 2) {
        ctx.fillStyle = corFinal;
        [1, -1].forEach(lado => {
          ctx.beginPath();
          ctx.ellipse(0, lado * 15, 6, 4.5, lado * 0.4, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.quadraticCurveTo(-24, -10, -25, 0);
        ctx.quadraticCurveTo(-24, 10, -13, 0);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 15.5, 14, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.beginPath();
        ctx.moveTo(-7, -3);
        ctx.quadraticCurveTo(-1, -11, 5, -2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(8, -5.5, 4.2, 0, Math.PI * 2); ctx.arc(8, 5.5, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = emNamoroF ? "#ff4d94" : "#000";
        ctx.beginPath(); ctx.arc(9.5, -5.5, 2.1, 0, Math.PI * 2); ctx.arc(9.5, 5.5, 2.1, 0, Math.PI * 2); ctx.fill();

      } else if (forma === 3) {
        ctx.fillStyle = corFinal;
        [1, -1].forEach(lado => {
          ctx.beginPath();
          ctx.moveTo(4, lado * 11);
          ctx.lineTo(-6, lado * 19);
          ctx.lineTo(-8, lado * 10);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(-17, 0);
        ctx.lineTo(-29, -12);
        ctx.quadraticCurveTo(-24, 0, -29, 12);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(23, 0);
        ctx.lineTo(17, -7);
        ctx.quadraticCurveTo(0, -15, -18, -5);
        ctx.lineTo(-18, 5);
        ctx.quadraticCurveTo(0, 15, 17, 7);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(-4, -9, 3, 18);
        ctx.fillRect(4, -9, 3, 18);
        ctx.fillStyle = corFinal;
        ctx.beginPath();
        ctx.moveTo(4, -2); ctx.lineTo(-11, -6); ctx.lineTo(-13, 0); ctx.lineTo(-11, 6); ctx.lineTo(4, 2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = corEscura; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(15, 0); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(12, -4.8, 3.8, 0, Math.PI * 2); ctx.arc(12, 4.8, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = emNamoroF ? "#ff4d94" : "#000";
        ctx.beginPath(); ctx.arc(13.4, -4.8, 2, 0, Math.PI * 2); ctx.arc(13.4, 4.8, 2, 0, Math.PI * 2); ctx.fill();

      } else if (forma === 4) {
        ctx.fillStyle = corFinal;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(-18, -7);
        ctx.lineTo(-13, 0);
        ctx.lineTo(-18, 7);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        [1, -1].forEach(lado => {
          ctx.beginPath();
          ctx.moveTo(1, lado * 5.5);
          ctx.lineTo(-4, lado * 9.5);
          ctx.lineTo(-3, lado * 5);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        });
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5.8, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(5.5, -2.2, 2.5, 0, Math.PI * 2); ctx.arc(5.5, 2.2, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = emNamoroF ? "#ff4d94" : "#000";
        ctx.beginPath(); ctx.arc(6.3, -2.2, 1.3, 0, Math.PI * 2); ctx.arc(6.3, 2.2, 1.3, 0, Math.PI * 2); ctx.fill();

      } else {
        ctx.fillStyle = corFinal;
        [1, -1].forEach(lado => {
          ctx.beginPath();
          ctx.ellipse(-1, lado * 10.5, 5, 3.2, lado * 0.35, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.lineTo(-22, -7.5);
        ctx.quadraticCurveTo(-19, 0, -22, 7.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        if (f.pele === 2) {
          ctx.fillStyle = "#2d2d2d";
          ctx.fillRect(-6, -8.5, 2.4, 17);
          ctx.fillRect(0, -9.5, 2.4, 19);
          ctx.fillRect(6, -7.5, 2.4, 15);
        } else {
          ctx.fillStyle = f.pele === 1 ? "#ffffff" : "rgba(255,255,255,0.75)";
          ctx.fillRect(-5, -8.5, 3.5, 17);
          ctx.fillRect(3, -8.5, 3, 17);
        }

        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(8, -4, 3.4, 0, Math.PI * 2); ctx.arc(8, 4, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = emNamoroF ? "#ff4d94" : "#000";
        ctx.beginPath(); ctx.arc(9.2, -4, 1.7, 0, Math.PI * 2); ctx.arc(9.2, 4, 1.7, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore();
    }
  }

  // 3. MONTANHAS E MINÉRIOS (desenhadas antes das estruturas para nunca cobrir fogueiras/bases/cercas)
  mountains.forEach(m => {
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(m.x - cLeft, m.y - cTop, m.r, 0, Math.PI * 2);
    ctx.fill();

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

  for (let i = 0; i < birdNests.length; i++) {
    const n = birdNests[i];
    if (n.x > cLeft - 80 && n.x < cLeft + cWidth + 80 &&
        n.y > cTop - 80 && n.y < cTop + cHeight + 80) {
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
    }
  }

  // 5. PASSADA ÚNICA EM state.resources:
  //    - Desenha itens planos no chão (stick, base_marker, loot_bag, plantacao)
  //    - Coleta fogueiras visíveis para luz noturna (se !state.isDay)
  //    - Envia estruturas/árvores/palmeiras para o depthSortList
  depthSortList.length = 0;
  visibleCampfires.length = 0;

  const viewMargin = 120;
  const minX = cLeft - viewMargin;
  const maxX = cLeft + cWidth + viewMargin;
  const minY = cTop - viewMargin;
  const maxY = cTop + cHeight + viewMargin;
  const isNight = !state.isDay;

  for (let i = 0; i < state.resources.length; i++) {
    const res = state.resources[i];
    if (!res.alive) continue;

    const rType = res.type;

    if (isNight && rType === "campfire" &&
        res.x > cLeft - 660 && res.x < cLeft + cWidth + 660 &&
        res.y > cTop - 660 && res.y < cTop + cHeight + 660) {
      visibleCampfires.push(res);
    }

    const margem = (rType === "campfire") ? 250 : viewMargin;
    if (res.x < cLeft - margem || res.x > cLeft + cWidth + margem ||
        res.y < cTop - margem || res.y > cTop + cHeight + margem) continue;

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
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = "#5d4037";
      ctx.beginPath();
      ctx.ellipse(0, 4, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (res.ready) {
        const cores = { apple: "#ff4d4d", grape: "#7d3c98", pepper: "#ff0000" };
        ctx.fillStyle = cores[res.fruitId] || "#ff4d4d";
        ctx.beginPath();
        ctx.arc(0, -6, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2ecc71";
        ctx.fillRect(-2, -16, 4, 8);
      } else {
        const progresso = Math.min(1, res.growTimer / res.growTime);
        ctx.strokeStyle = "#2ecc71";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(0, 2 - 14 * progresso);
        ctx.stroke();

        const barW2 = 26, barH2 = 4;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(-barW2 / 2, 14, barW2, barH2);
        ctx.fillStyle = "#8bc34a";
        ctx.fillRect(-barW2 / 2, 14, barW2 * progresso, barH2);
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
      rType === "chest"
    ) {
      if (rType === "tree") res.t = 't';
      res._ds = 'res';
      depthSortList.push(res);
    }
  }

  drawBloodMoonText();

  // 6. POPULA E ORDENA O depthSortList POR Y (Árvores, Arbustos, Estruturas, Jogadores, Zumbis, Coelhos, Onças)
  for (let i = 0; i < bushes.length; i++) {
    const b = bushes[i];
    if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
      b.t = 'b';
      b._ds = 'b';
      depthSortList.push(b);
    }
  }

  player.t = 'p';
  player._ds = 'p';
  depthSortList.push(player);

  const otherList = Object.values(otherPlayers);
  for (let i = 0; i < otherList.length; i++) {
    const op = otherList[i];
    if (op.dead || op.hidden) continue;
    if (op.x > minX && op.x < maxX && op.y > minY && op.y < maxY) {
      op.t = 'op';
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
      const r = obj.r;
      const rot = ((obj.x * 0.13 + obj.y * 0.07) % (Math.PI * 2));

      // Sombra suave no chão
      ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
      ctx.beginPath();
      ctx.ellipse(bx, by + r * 0.25, r * 1.06, r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();

      // Silhueta única com borda folhuda (10 lóbulos orgânicos, sem círculo interno)
      const lobes = 10;
      ctx.fillStyle = "#1f7a3a";
      ctx.strokeStyle = "#134d24";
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
        ctx.save();
        for (let k = 0; k < 3; k++) {
          const fx = bx + Math.cos(k * 2.1) * 18;
          const fy = by + Math.sin(k * 2.1) * 18;

          if (obj.variant === "pepper") {
            ctx.save();
            ctx.translate(fx, fy);
            ctx.rotate(k * 2.1 + 0.5);
            ctx.fillStyle = "#ff0000";
            ctx.beginPath();
            ctx.moveTo(-4, -6);
            ctx.bezierCurveTo(6, -8, 8, 8, 0, 12);
            ctx.bezierCurveTo(-8, 8, -6, -8, -4, -6);
            ctx.fill();
            ctx.strokeStyle = "#1b5e20"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-1, -11); ctx.stroke();
            ctx.restore();
          } else if (obj.variant === "grape") {
            ctx.save();
            ctx.translate(fx, fy);
            ctx.fillStyle = "#4a2e18";
            ctx.fillRect(-1, -7, 2, 4);
            ctx.fillStyle = "#6c3483";
            ctx.beginPath();
            ctx.arc(-3, -3, 3.5, 0, Math.PI * 2);
            ctx.arc(3, -3, 3.5, 0, Math.PI * 2);
            ctx.arc(0, 1, 3.5, 0, Math.PI * 2);
            ctx.arc(0, 5, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#8e44ad";
            ctx.beginPath();
            ctx.arc(-3, -3, 2, 0, Math.PI * 2);
            ctx.arc(3, -3, 2, 0, Math.PI * 2);
            ctx.arc(0, 1, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            ctx.fillStyle = "#e74c3c";
            ctx.beginPath();
            ctx.arc(fx, fy, 7, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#5d4037";
            ctx.fillRect(fx - 1, fy - 10, 2, 4);

            ctx.fillStyle = "rgba(255,255,255,0.35)";
            ctx.beginPath();
            ctx.arc(fx - 2, fy - 2, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    } else if (ds === 'res') {
      const rx = obj.x - cLeft;
      const ry = obj.y - cTop;
      const rType = obj.type;

      if (rType === "tree") {
        desenharArvore(rx, ry, obj);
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
      }
    } else if (ds === 'p') {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      if (player.dead) {
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath(); ctx.ellipse(0, 12, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#7f8c8d";
        ctx.strokeStyle = "#2c3e50";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-14, 12); ctx.lineTo(-14, -8);
        ctx.arc(0, -8, 14, Math.PI, 0, false);
        ctx.lineTo(14, 12); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#2c3e50";
        ctx.font = "bold 10px Arial";
        ctx.textAlign = "center";
        ctx.fillText("R.I.P", 0, 2);
        ctx.restore();
      } else {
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

  // Mantido intacto conforme solicitado
  desenharOutrosJogadores(ctx, cLeft, cTop);

  // 7. PÁSSAROS (voando acima das árvores e personagens)
  for (let i = 0; i < birds.length; i++) {
    const b = birds[i];
    if (!b.active) continue;

    if (b.x > cLeft - 50 && b.x < cLeft + cWidth + 50 &&
        b.y > cTop - 50 && b.y < cTop + cHeight + 50) {

      const freqAsa = b.resting ? 0 : (b.speed > b.maxSpeed * 1.5 ? 0.04 : 0.02);
      const flap = b.resting ? 0.5 : Math.sin(now * freqAsa);
      const shadowDist = b.resting ? 2 : 5;

      ctx.save();
      ctx.translate(b.x - cLeft, b.y - cTop);

      if (b.hp < b.maxHp) {
        const bw = 24, bh = 4;
        ctx.fillStyle = "red"; ctx.fillRect(-bw / 2, -b.r - 15, bw, bh);
        ctx.fillStyle = "#00ff00"; ctx.fillRect(-bw / 2, -b.r - 15, (b.hp / b.maxHp) * bw, bh);
      }
      const emNamoroB = Boolean(b.love) || (b.loveUntil > now);
      if (emNamoroB) desenharCoracao(ctx, 0, -18, now);

      ctx.rotate(b.angle);
      if (b.isBaby) ctx.scale(0.68, 0.68);

      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.beginPath();
      ctx.arc(0, shadowDist, b.r * 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = b.isBaby ? "#ffe082" : b.color;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = emNamoroB ? "#ff4d94" : "black";
      ctx.beginPath();
      ctx.arc(b.r * 0.7, -3, 2, 0, Math.PI * 2);
      ctx.arc(b.r * 0.7, 3, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e67e22";
      ctx.beginPath();
      ctx.moveTo(b.r + 2, -2);
      ctx.lineTo(b.r + 6, 0);
      ctx.lineTo(b.r + 2, 2);
      ctx.fill();

      ctx.fillStyle = b.isBaby ? "#ffd54f" : b.wingColor;
      [1, -1].forEach(lado => {
        ctx.save();
        ctx.translate(0, (b.r - 2) * lado);
        ctx.rotate((Math.PI / 6) * lado + flap * 0.5 * lado);
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * (b.isBaby ? 0.85 : 1.3), b.r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.restore();
    }
  }

  // 8. PROJÉTEIS E PARTÍCULAS
  for (let i = 0; i < zombieSpits.length; i++) {
    const s = zombieSpits[i];
    ctx.save();
    const corProjetil = (s.isFire && s.isRadioactive) ? "#76ff03" : (s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71"));
    ctx.fillStyle = corProjetil;
    if (!isLowPerf) {
      ctx.shadowBlur = (s.isFire || s.isRadioactive) ? 14 : 8;
      ctx.shadowColor = s.isFire ? "#ff5722" : corProjetil;
    }
    ctx.beginPath();
    ctx.arc(s.x - cLeft, s.y - cTop, (s.isFire || s.isRadioactive) ? 7.5 : 6, 0, Math.PI * 2);
    ctx.fill();
    if (s.isFire && s.isRadioactive) {
      ctx.strokeStyle = "#ff5722";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    ctx.save();
    ctx.translate(a.x - cLeft, a.y - cTop);
    ctx.rotate(a.angle);

    ctx.strokeStyle = "#5d4037";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();

    ctx.fillStyle = "#90a4ae";
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(12, -7);
    ctx.lineTo(12, 7);
    ctx.fill();

    ctx.fillStyle = "#eceff1";
    ctx.fillRect(-20, -4, 6, 8);

    ctx.restore();
  }

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    ctx.save();
    ctx.translate(p.x - cLeft, p.y - cTop);
    ctx.rotate(p.angle || 0);
    ctx.fillStyle = p.color;

    if (p.life < 10) {
      ctx.globalAlpha = p.life / 10;
    }

    if (p.shape === "diamond") {
      const s = p.r * 1.45;
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.75, 0);
      ctx.closePath(); ctx.fill();
    } else if (p.shape === "star") {
      const s = p.r * 1.6;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (Math.PI / 2) * k;
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * (s * 0.35), Math.sin(a + Math.PI / 4) * (s * 0.35));
      }
      ctx.closePath(); ctx.fill();
    } else if (p.shape === "ring") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 1.35, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.w && p.h) {
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 🟢 SELETOR TRANSPARENTE (FANTASMA DA ESTRUTURA NO CURSOR OU FRENTE DO JOGADOR)
  if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
    ctx.save();
    let ghostX, ghostY;
    if (isMobile) {
      ghostX = (player.x + Math.cos(player.angle) * 55) - cLeft;
      ghostY = (player.y + Math.sin(player.angle) * 55) - cTop;
    } else {
      const rect = canvas.getBoundingClientRect();
      const scaleX = cWidth / rect.width;
      const scaleY = cHeight / rect.height;
      ghostX = (mouse.x - rect.left) * scaleX;
      ghostY = (mouse.y - rect.top) * scaleY;
    }

    ctx.globalAlpha = 0.45;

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

      [-16, 0, 16].forEach(posX => {
        ctx.fillStyle = "#5d4037";
        ctx.beginPath();
        ctx.moveTo(posX - 4, -18);
        ctx.lineTo(posX, -26);
        ctx.lineTo(posX + 4, -18);
        ctx.lineTo(posX + 4, 10);
        ctx.lineTo(posX - 4, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#6d4c41";
        ctx.fillRect(posX - 2, -18, 4, 28);
      });
      [-6, 4].forEach(posY => {
        ctx.fillStyle = "#8d6e63";
        ctx.fillRect(-22, posY - 4, 44, 8);
        ctx.strokeStyle = "#4e342e";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-22, posY - 4, 44, 8);
        ctx.fillStyle = "#bdc3c7";
        [-16, 0, 16].forEach(px => {
          ctx.beginPath(); ctx.arc(px, posY, 1.5, 0, Math.PI * 2); ctx.fill();
        });
      });

      ctx.restore();
    } else if (state.placingStructure === "gate_wood") {
      // Fantasma próprio do portão (2 postes laterais, folha central, maçaneta e arco de abertura)
      ctx.save();
      ctx.translate(ghostX, ghostY);
      ctx.rotate(state.currentStructureAngle);

      ctx.fillStyle = "#5d4037";
      ctx.fillRect(-24, -8, 8, 16);
      ctx.fillRect(16, -8, 8, 16);

      ctx.fillStyle = "#8d6e63";
      ctx.fillRect(-16, -5, 32, 10);
      ctx.strokeStyle = "#3e2723";
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -5, 32, 10);

      ctx.fillStyle = "#f1c40f";
      ctx.beginPath();
      ctx.arc(10, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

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
      ctx.globalAlpha = Math.min(1, s.a * starMult);
      const sx = (((s.nx * cWidth - starPx) % cWidth) + cWidth) % cWidth;
      const sy = (((s.ny * cHeight - starPy) % cHeight) + cHeight) % cHeight;
      ctx.fillRect(sx, sy, s.s, s.s);
    }
    ctx.restore();

    // ETAPA A: PENUMBRA
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, cWidth, cHeight);
    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      const fx = res.x - cLeft;
      const fy = res.y - cTop;
      ctx.moveTo(fx + 650, fy);
      ctx.arc(fx, fy, 650, 0, Math.PI * 2, true);
    }
    if (player.weapon === 6 || player.accessory === "torch") {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      ctx.moveTo(px + 300, py);
      ctx.arc(px, py, 300, 0, Math.PI * 2, true);
    }
    ctx.clip();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.4 * Math.min(1.15, luaMult("dark"))})`;
    ctx.fillRect(0, 0, cWidth, cHeight);
    ctx.restore();

    // ETAPA B: MÁSCARA DE LUZ OTIMIZADA
    lCtx.clearRect(0, 0, cWidth, cHeight);
    bCtx.clearRect(0, 0, cWidth, cHeight);

    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      lCtx.drawImage(campfireLightCanvas, (res.x - cLeft) - 420, (res.y - cTop) - 420);
    }

    if (player.weapon === 6 || player.accessory === "torch") {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      const torchMult = luaMult("torch");
      const rInner = (state.isRaining ? 60 : 70) * torchMult;
      const rOuter = (state.isRaining ? 150 : 160) * torchMult;
      const gradT = lCtx.createRadialGradient(px, py, rInner, px, py, rOuter);
      gradT.addColorStop(0, "rgba(255, 255, 255, 1)");
      gradT.addColorStop(1, "rgba(255, 255, 255, 0)");
      lCtx.fillStyle = gradT;
      lCtx.beginPath();
      lCtx.arc(px, py, rOuter, 0, Math.PI * 2);
      lCtx.fill();
    }

    bCtx.fillStyle = `rgba(0, 0, 0, ${opacidadeNoite})`;
    bCtx.fillRect(0, 0, cWidth, cHeight);
    bCtx.globalCompositeOperation = 'destination-out';
    bCtx.drawImage(lightCanvas, 0, 0);
    bCtx.globalCompositeOperation = 'source-over';

    ctx.drawImage(breuCanvas, 0, 0);

    // ETAPA C: CALOR, FUMAÇA E VINHETA
    ctx.save();
    const viguette = ctx.createRadialGradient(cWidth / 2, cHeight / 2, 100, cWidth / 2, cHeight / 2, 700);
    viguette.addColorStop(0, "transparent");
    viguette.addColorStop(1, "rgba(0, 0, 0, 0.5)");
    ctx.fillStyle = viguette;
    ctx.fillRect(0, 0, cWidth, cHeight);

    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      const fx = res.x - cLeft;
      const fy = res.y - cTop;

      ctx.drawImage(campfireHeatCanvas, fx - 150, fy - 150);

      ctx.fillStyle = "rgba(15, 15, 15, 0.6)";
      const tempo = now * 0.002;
      for (let k = 0; k < 3; k++) {
        const ox = Math.sin(tempo + k) * 10;
        const oy = (now * 0.05 + k * 25) % 100;
        ctx.beginPath(); ctx.arc(fx + ox, (fy - 20) - oy, 7 + k * 2, 0, Math.PI * 2); ctx.fill();
      }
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
  if (state.isBloodMoon) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(cWidth / 2 - 180, 40, 360, 60);

    ctx.fillStyle = "#ff2a2a";
    ctx.font = "bold 36px Arial";
    ctx.textAlign = "center";
    ctx.fillText("LUA DE SANGUE", cWidth / 2, 82);
    ctx.textAlign = "left";
  }
  drawWeather(ctx, canvas, cLeft, cTop);
  drawAtmosphereEffects(ctx, canvas, state.dt, state.isGameStarted, player, state.isBloodMoon, state.isDay, state.worldTime, state.dayCount, state.currentMoon);

  // 11. HUD PC
  if (state.isGameStarted && !player.dead && !isMobile) {
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    if (!state.craftingOpen && !state.inventoryOpen) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
      ctx.strokeStyle = "rgba(46, 204, 113, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(20, 25, 160, 40, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.font = "bold 11px Arial";
      ctx.fillText("CONFIGURAÇÃO ⚙️", 100, 45);

      ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
      ctx.strokeStyle = "rgba(52, 152, 219, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(190, 25, 95, 40, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.font = "bold 11px Arial";
      ctx.fillText("🛡️ CLÃ [K]", 237, 45);
      ctx.restore();
    }

    const sPX = player.x - cLeft;
    const sPY = player.y - cTop;
    if (sPX < 240 && sPY < 270) {
      ctx.globalAlpha = 0.25;
    }

    const resourcesUI = [
      { label: "MADEIRA", value: player.wood, color: "#8b5a2b", detail: "#5d4037" },
      { label: "GRAVETO", value: player.sticks, color: "#d2b48c", detail: "#8b5a2b" },
      { label: "PEDRA", value: player.stone, color: "#7f8c8d", detail: "#4f5b5c" },
      { label: "FERRO", value: player.iron, color: "#b0bec5", detail: "#607d8b" },
      { label: "OURO", value: player.gold, color: "#f1c40f", detail: "#d4ac0d" }
    ];

    resourcesUI.forEach((res, i) => {
      const x = 20;
      const y = 85 + (i * 28);

      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(x, y, 160, 24);

      if (res.label === "GRAVETO") {
        ctx.save();
        ctx.translate(x + 13, y + 12);
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = "#8b5a2b";
        ctx.fillRect(-3, -9, 6, 18);
        ctx.restore();
      } else {
        ctx.fillStyle = res.color;
        ctx.fillRect(x + 5, y + 4, 16, 16);
        ctx.strokeStyle = res.detail;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 4, 16, 16);
      }

      ctx.fillStyle = "#fff";
      ctx.font = "bold 13px Arial";
      ctx.fillText(`${res.label}: ${res.value}`, x + 30, y + 5);
    });

    let barY = 233;
    const bars = [
      { name: "VIDA", color: "#e74c3c", val: player.hp, max: player.maxHp, icon: "❤️" },
      { name: "ENERGIA", color: player.exhausted ? "#95a5a6" : "#f1c40f", val: player.stamina, max: player.maxStamina, icon: "⚡" },
      { name: "FOME", color: "#ff9800", val: player.food, max: player.maxFood, icon: "🍗" }
    ];

    bars.forEach(bar => {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px Arial";
      ctx.fillText(`${bar.icon} ${bar.name}`, 20, barY - 2);

      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(20, barY + 12, 200, 12);

      ctx.fillStyle = bar.color;
      const currentWidth = 200 * (bar.val / bar.max);
      ctx.fillRect(20, barY + 12, Math.max(0, currentWidth), 12);

      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.strokeRect(20, barY + 12, 200, 12);

      barY += 35;
    });

    // MINIMAPA (fundo estático cacheado + marcadores dinâmicos)
    const sz = MINIMAP_SIZE, p = 6, mx = cWidth - sz - p, my = p, sc = sz / MAP;
    ctx.save();

    if (sPX > cWidth - 180 && sPY < 180) {
      ctx.globalAlpha = 0.25;
    }

    const r0 = rivers[0];
    const cacheKey = `${mountains.length}|${r0 ? r0.x : 0}|${r0 ? r0.y : 0}|${circularRiver.x}|${circularRiver.y}`;
    if (cacheKey !== minimapCacheKey) {
      minimapCacheKey = cacheKey;
      minimapBgCtx.clearRect(0, 0, sz, sz);
      minimapBgCtx.fillStyle = "rgba(0,0,0,0.6)";
      minimapBgCtx.fillRect(0, 0, sz, sz);
      if (r0) {
        minimapBgCtx.fillStyle = SAND_COLOR;
        minimapBgCtx.beginPath();
        minimapBgCtx.fillRect(r0.x * sc, (r0.y - SAND_WIDTH) * sc, r0.w * sc, (r0.h + SAND_WIDTH * 2) * sc);
        minimapBgCtx.arc(circularRiver.x * sc, circularRiver.y * sc, (circularRiver.r + SAND_WIDTH) * sc, 0, Math.PI * 2);
        minimapBgCtx.fill();

        minimapBgCtx.fillStyle = "#3498db";
        minimapBgCtx.fillRect(r0.x * sc, r0.y * sc, r0.w * sc, r0.h * sc);
        minimapBgCtx.beginPath();
        minimapBgCtx.arc(circularRiver.x * sc, circularRiver.y * sc, circularRiver.r * sc, 0, Math.PI * 2);
        minimapBgCtx.fill();
      }
      minimapBgCtx.fillStyle = MOUNTAIN_COLOR;
      for (let i = 0; i < mountains.length; i++) {
        const m = mountains[i];
        minimapBgCtx.beginPath();
        minimapBgCtx.arc(m.x * sc, m.y * sc, m.r * sc, 0, Math.PI * 2);
        minimapBgCtx.fill();
      }
    }

    ctx.drawImage(minimapBgCanvas, mx, my);

    marcadoresBase.forEach(m => {
      if (!m.alive || !m.color) return;
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.arc(mx + m.x * sc, my + m.y * sc, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    });
    Object.values(otherPlayers).forEach(op => {
      if (!op.dead && op.clanId && player.clanId && op.clanId === player.clanId) {
        ctx.fillStyle = "#00e5ff";
        ctx.beginPath(); ctx.arc(mx + op.x * sc, my + op.y * sc, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
      }
    });
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(mx + player.x * sc, my + player.y * sc, 3, 0, Math.PI * 2); ctx.fill();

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
  ctx.restore();
}