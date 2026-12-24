// 🎨 Chão, biomas, decoração do solo e águas
import { MAP, SAND_COLOR, SAND_WIDTH } from '../constants.js';
import { circularRiver, getSnowBorderY, isInRiver, mapLayout, rivers } from '../../world/map.js';
import { ctx, flowers, groundDetails, isLowPerf, isMobile, state } from '../state.js';
import { desenharPoligono } from './utils.js';
import { drawAlgae, drawWaterDecor } from '../../entities/wildlife.js';
import { SNOW_BIOME_Y } from '../../../shared/constants.js';
import { raioPantano, subBiomaNoPonto } from '../../../shared/world.js';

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

// --- SUB-BIOMAS DO FRIO, CAMPINA E PÂNTANO ---
// Manchas de cor com borda suave: um sprite por tipo, criado uma vez e só escalado depois
function criarMancha(r, g, b, a) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${r},${g},${b},${a})`);
  gr.addColorStop(0.68, `rgba(${r},${g},${b},${a * 0.85})`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = gr;
  c.fillRect(0, 0, 128, 128);
  return cv;
}
const manchas = {
  taiga: criarMancha(38, 92, 98, 0.30),
  tundra: criarMancha(150, 126, 72, 0.50),
  gelo: criarMancha(92, 188, 232, 0.50),
  betulas: criarMancha(200, 180, 84, 0.28),
  campina: criarMancha(178, 214, 72, 0.30)
};
const pathsPantano = new WeakMap();
function pathDoPantano(p) {
  let path = pathsPantano.get(p);
  if (!path) {
    path = new Path2D();
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * Math.PI * 2, r = raioPantano(p, a);
      if (i === 0) path.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
      else path.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    }
    path.closePath();
    pathsPantano.set(p, path);
  }
  return path;
}

function hashCelula(cx, cy) {
  let h = Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

// Detalhes do chão de cada sub-bioma, derivados da célula do mapa (nada é guardado nem alocado)
const CEL_DETALHE = 230;
const _subDetalheCache = new Map();
let _subDetalheLayout = null;
function desenharDetalhesSubBiomas(gx0, gy0, gx1, gy1) {
  if (_subDetalheLayout !== mapLayout.aguas) {
    _subDetalheLayout = mapLayout.aguas;
    _subDetalheCache.clear();
  }
  const cx1 = Math.floor((gx1 + 60) / CEL_DETALHE), cy1 = Math.floor((gy1 + 60) / CEL_DETALHE);
  ctx.lineCap = "round";
  for (let cx = Math.floor((gx0 - 60) / CEL_DETALHE); cx <= cx1; cx++) {
    for (let cy = Math.floor((gy0 - 60) / CEL_DETALHE); cy <= cy1; cy++) {
      const h = hashCelula(cx, cy);
      const x = cx * CEL_DETALHE + (h & 255) / 255 * CEL_DETALHE;
      const y = cy * CEL_DETALHE + ((h >>> 8) & 255) / 255 * CEL_DETALHE;
      if (x < 0 || y < 0 || x > MAP || y > MAP) continue;
      const cKey = cx * 65536 + cy;
      let tipo = _subDetalheCache.get(cKey);
      if (tipo === undefined) {
        tipo = subBiomaNoPonto(mapLayout, x, y);
        if (tipo === "swamp" && isInRiver(x, y)) tipo = "";
        if (_subDetalheCache.size >= 4000) _subDetalheCache.clear();
        _subDetalheCache.set(cKey, tipo);
      }
      const v = (h >>> 16) & 255, s = 0.75 + v / 510;
      if (tipo === "swamp") {
        if (v & 1) { // poça de lama
          ctx.fillStyle = "rgba(48, 40, 18, 0.34)";
          ctx.beginPath(); ctx.ellipse(x, y, 62 * s, 34 * s, v * 0.1, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(160, 170, 110, 0.14)";
          ctx.beginPath(); ctx.ellipse(x - 16 * s, y - 9 * s, 25 * s, 10 * s, v * 0.1, 0, Math.PI * 2); ctx.fill();
        } else { // moita de capim alto
          ctx.strokeStyle = "#8b9a3e"; ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let k = -3; k <= 3; k++) {
            ctx.moveTo(x + k * 5, y);
            ctx.quadraticCurveTo(x + k * 8, y - 22 * s, x + k * 13, y - (42 - Math.abs(k) * 6) * s);
          }
          ctx.stroke();
        }
      } else if (tipo === "gelo") {
        if (v & 1) { // rachadura no gelo
          ctx.strokeStyle = "rgba(255, 255, 255, 0.85)"; ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x - 85 * s, y - 20); ctx.lineTo(x - 24, y + 10 * s); ctx.lineTo(x + 30, y - 18 * s); ctx.lineTo(x + 90 * s, y + 16);
          ctx.moveTo(x - 24, y + 10 * s); ctx.lineTo(x - 6, y + 65 * s);
          ctx.moveTo(x + 30, y - 18 * s); ctx.lineTo(x + 52, y - 70 * s);
          ctx.stroke();
        } else { // cristais
          ctx.fillStyle = "rgba(200, 240, 255, 0.95)";
          ctx.strokeStyle = "rgba(48, 128, 170, 0.75)"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let k = -1; k <= 1; k++) {
            const bx = x + k * 17, alt = (k ? 32 : 52) * s;
            ctx.moveTo(bx - 9, y); ctx.lineTo(bx + k * 9, y - alt); ctx.lineTo(bx + 9, y); ctx.closePath();
          }
          ctx.fill(); ctx.stroke();
        }
      } else if (tipo === "tundra") {
        if (v & 1) { // capim seco
          ctx.strokeStyle = "#8d7130"; ctx.lineWidth = 2.1;
          ctx.beginPath();
          for (let k = -2; k <= 2; k++) {
            ctx.moveTo(x + k * 4, y);
            ctx.quadraticCurveTo(x + k * 9, y - 15 * s, x + k * 15, y - 27 * s);
          }
          ctx.stroke();
        } else { // pedra com líquen
          ctx.fillStyle = "#8b9296"; ctx.strokeStyle = "#5c6368"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.ellipse(x, y, 24 * s, 16 * s, v * 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#a3a14a";
          ctx.beginPath(); ctx.ellipse(x - 6 * s, y - 4 * s, 10 * s, 6 * s, 0.4, 0, Math.PI * 2); ctx.fill();
        }
      } else if (tipo === "betulas") {
        ctx.fillStyle = (v & 1) ? "rgba(226, 178, 40, 0.85)" : "rgba(196, 132, 30, 0.80)";
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = v + k * 2.4, d = (18 + k * 12) * s;
          const fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d;
          ctx.moveTo(fx + 8, fy); ctx.ellipse(fx, fy, 8, 4, 0, 0, Math.PI * 2);
        }
        ctx.fill();
      } else if (tipo === "taiga") {
        if (v & 1) continue;
        ctx.strokeStyle = "rgba(30, 62, 52, 0.55)"; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = v + k * 1.7, fx = x + Math.cos(a) * 42 * s, fy = y + Math.sin(a) * 30 * s;
          ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a * 2) * 17, fy + Math.sin(a * 2) * 17);
        }
        ctx.stroke();
      }
    }
  }
}

export function desenharSolo(cLeft, cTop, cWidth, cHeight) {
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
      if (f.tipo === "campina") { ctx.drawImage(manchas.campina, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); continue; }
      ctx.fillStyle = f.tipo === "autumn" ? "rgba(185, 145, 55, 0.14)" : "rgba(10, 48, 28, 0.18)";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }

    // 🐊 Chão do pântano
    const pts = mapLayout.pantanos || [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], R = p.r * 1.35;
      if (p.x + R < cLeft || p.x - R > cLeft + cWidth || p.y + R < cTop || p.y - R > cTop + cHeight) continue;
      const path = pathDoPantano(p);
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(92, 98, 38, 0.22)";
      ctx.lineWidth = 190;
      ctx.stroke(path);
      ctx.strokeStyle = "rgba(92, 98, 38, 0.28)";
      ctx.lineWidth = 80;
      ctx.stroke(path);
      ctx.fillStyle = "rgba(92, 98, 38, 0.62)";
      ctx.fill(path);
      const ls = p.lamas;
      if (ls && ls.length) {
        for (let li = 0; li < ls.length; li++) {
          const l = ls[li];
          if (l.x + l.r < cLeft || l.x - l.r > cLeft + cWidth || l.y + l.r < cTop || l.y - l.r > cTop + cHeight) continue;
          ctx.fillStyle = "rgba(72, 54, 24, 0.65)";
          ctx.beginPath(); ctx.ellipse(l.x, l.y, l.r * 1.05, l.r * 0.92, l.rot || 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(44, 31, 13, 0.78)";
          ctx.beginPath(); ctx.ellipse(l.x, l.y, l.r * 0.78, l.r * 0.68, l.rot || 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(128, 102, 58, 0.25)";
          ctx.beginPath(); ctx.ellipse(l.x - l.r * 0.22, l.y - l.r * 0.18, l.r * 0.34, l.r * 0.18, l.rot || 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // ❄️ Chão nevado no Bioma do Frio (Norte do mapa, com borda ondulada suave só na fronteira sul)
    if (gy0 < SNOW_BIOME_Y + 1200) {
      const passoN = Math.max(120, Math.floor((gx1 - gx0) / 14));
      ctx.beginPath();
      ctx.moveTo(gx0, gy0);
      ctx.lineTo(gx1, gy0);
      for (let x = gx1; x >= gx0; x -= passoN) {
        ctx.lineTo(x, getSnowBorderY(x));
      }
      ctx.lineTo(gx0, getSnowBorderY(gx0));
      ctx.closePath();
      ctx.fillStyle = "#e4f1fb";
      ctx.fill();

      // Manchas dos sub-biomas do frio, recortadas pela borda da neve
      const frios = mapLayout.frios;
      if (frios && frios.length) {
        ctx.save();
        ctx.clip();
        for (let i = 0; i < frios.length; i++) {
          const f = frios[i];
          if (f.x + f.r < cLeft || f.x - f.r > cLeft + cWidth || f.y + f.r < cTop || f.y - f.r > cTop + cHeight) continue;
          ctx.drawImage(manchas[f.tipo], f.x - f.r * 1.12, f.y - f.r * 1.12, f.r * 2.24, f.r * 2.24);
        }
        ctx.restore();
      }

      ctx.beginPath();
      ctx.moveTo(gx1, getSnowBorderY(gx1));
      for (let x = gx1 - passoN; x >= gx0; x -= passoN) {
        ctx.lineTo(x, getSnowBorderY(x));
      }
      ctx.lineTo(gx0, getSnowBorderY(gx0));
      ctx.strokeStyle = "rgba(176, 214, 240, 0.65)";
      ctx.lineWidth = 28;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    desenharDetalhesSubBiomas(gx0, gy0, gx1, gy1);
    ctx.restore();
  }
}

function adicionarPoligono(cx, cy, r, lados, rot) {
  ctx.moveTo(cx + Math.cos(rot) * r, cy + Math.sin(rot) * r);
  const step = (Math.PI * 2) / lados;
  for (let i = 1; i < lados; i++) {
    const a = rot + step * i;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
}

function renderDecorItem(item, cLeft, cTop, cWidth, cHeight, wind, cosW, sinW) {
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
      if (!isLowPerf && !isMobile) {
        ctx.fillStyle = "rgba(0,0,0,0.12)";
        ctx.beginPath();
        ctx.arc(rx + 1, ry + 1.5, s * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = item.color;
      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.lineWidth = 1;

      if (variant === 0) {
        // Clássica (4 pétalas redondas em 1 único fill)
        const petalaR = s * 0.85;
        const distPetala = s * 1.05;
        ctx.beginPath();
        for (let p = 0; p < 4; p++) {
          const ang = (Math.PI / 2) * p + wind * 0.25;
          const px = rx + Math.cos(ang) * distPetala;
          const py = ry + Math.sin(ang) * distPetala;
          ctx.moveTo(px + petalaR, py);
          ctx.arc(px, py, petalaR, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.fillStyle = "#f1c40f";
        ctx.beginPath();
        ctx.arc(rx, ry, s * 0.7, 0, Math.PI * 2);
        ctx.fill();

      } else if (variant === 1) {
        // Flor Triângulo (3 pétalas em 1 único path)
        ctx.beginPath();
        for (let p = 0; p < 3; p++) {
          const ang = baseRot + (Math.PI * 2 / 3) * p;
          adicionarPoligono(rx + Math.cos(ang) * (s * 1.15), ry + Math.sin(ang) * (s * 1.15), s * 0.95, 3, ang);
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.72, 3, baseRot + Math.PI);
        ctx.fill();

      } else if (variant === 2) {
        // Flor Quadrada (4 pétalas em 1 único path)
        ctx.beginPath();
        for (let p = 0; p < 4; p++) {
          const ang = baseRot + (Math.PI / 2) * p;
          adicionarPoligono(rx + Math.cos(ang) * (s * 1.12), ry + Math.sin(ang) * (s * 1.12), s * 0.85, 4, ang + Math.PI / 4);
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.72, 4, baseRot);
        ctx.fill();

      } else if (variant === 3) {
        // Flor Pentagonal (5 pétalas em 1 único path)
        ctx.beginPath();
        for (let p = 0; p < 5; p++) {
          const ang = baseRot + (Math.PI * 2 / 5) * p;
          adicionarPoligono(rx + Math.cos(ang) * (s * 1.15), ry + Math.sin(ang) * (s * 1.15), s * 0.78, 5, ang);
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.68, 5, baseRot);
        ctx.fill();

      } else if (variant === 4) {
        // Flor Hexagonal (6 pétalas em 1 único path)
        ctx.beginPath();
        for (let p = 0; p < 6; p++) {
          const ang = baseRot + (Math.PI / 3) * p;
          adicionarPoligono(rx + Math.cos(ang) * (s * 1.18), ry + Math.sin(ang) * (s * 1.18), s * 0.68, 6, ang);
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.66, 6, baseRot);
        ctx.fill();

      } else if (variant === 5) {
        // Flor Estrela Octogonal (8 pétalas em losango sem save/restore por pétala)
        const r0 = s * 0.4, rM = s * 1.1, r1 = s * 1.9, w = s * 0.42;
        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const ang = baseRot + (Math.PI / 4) * p;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          ctx.moveTo(rx + ca * r0, ry + sa * r0);
          ctx.lineTo(rx + ca * rM + sa * w, ry + sa * rM - ca * w);
          ctx.lineTo(rx + ca * r1, ry + sa * r1);
          ctx.lineTo(rx + ca * rM - sa * w, ry + sa * rM + ca * w);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f1c40f";
        desenharPoligono(ctx, rx, ry, s * 0.65, 8, baseRot);
        ctx.fill();

      } else {
        // Flor Heptagonal / Diamante (7 pétalas em pipa sem save/restore por pétala)
        const r0 = s * 0.35, rM = s * 1.25, r1 = s * 1.85, w = s * 0.48;
        ctx.beginPath();
        for (let p = 0; p < 7; p++) {
          const ang = baseRot + (Math.PI * 2 / 7) * p;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          ctx.moveTo(rx + ca * r0, ry + sa * r0);
          ctx.lineTo(rx + ca * rM + sa * w, ry + sa * rM - ca * w);
          ctx.lineTo(rx + ca * r1, ry + sa * r1);
          ctx.lineTo(rx + ca * rM - sa * w, ry + sa * rM + ca * w);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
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
      // Grama acumulada para desenhar em lote unico por cor (sem centenas de stroke() por frame)
      _grassBatch.push(item);
    }
}

const _grassBatch = [];
const _decorCellCache = new Map();
let _decorGridRef = null, _decorGridSize = -1;

function desenharLoteGrama(cLeft, cTop, cosW, sinW) {
  if (_grassBatch.length === 0) return;
  if (!isLowPerf && !isMobile) {
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.beginPath();
    for (let i = 0; i < _grassBatch.length; i++) {
      const item = _grassBatch[i];
      const rx = item.x - cLeft, ry = item.y - cTop, sz = item.size;
      const sx = sz * 0.55, sy = sz * 0.22;
      ctx.moveTo(rx + sx, ry + 1);
      ctx.ellipse(rx, ry + 1, sx, sy, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.lineWidth = 1.9;
  ctx.lineCap = "round";
  for (let pass = 0; pass < 2; pass++) {
    const corPass = pass === 0 ? "#2d7239" : "#24602f";
    let temCor = false;
    ctx.beginPath();
    for (let i = 0; i < _grassBatch.length; i++) {
      const item = _grassBatch[i];
      if ((item.color === "#2d7239" ? 0 : 1) !== pass) continue;
      temCor = true;
      const rx = item.x - cLeft, ry = item.y - cTop, sz = item.size;
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx - sinW * sz * 0.3, ry - sz * 0.55, rx - sinW * sz * 1.1, ry - cosW * sz * 1.05);
      ctx.moveTo(rx - 1, ry);
      ctx.quadraticCurveTo(rx - sz * 0.35, ry - sz * 0.45, rx + (-0.65 * cosW + 0.75 * sinW) * sz, ry + (-0.55 * sinW - 0.8 * cosW) * sz);
      ctx.moveTo(rx + 1, ry);
      ctx.quadraticCurveTo(rx + sz * 0.35, ry - sz * 0.45, rx + (0.65 * cosW + 0.75 * sinW) * sz, ry + (0.55 * sinW - 0.8 * cosW) * sz);
    }
    if (temCor) {
      ctx.strokeStyle = corPass;
      ctx.stroke();
    }
  }
  _grassBatch.length = 0;
}

export function desenharDecoracaoChao(now, cLeft, cTop, cWidth, cHeight) {
  // 1. DETALHES DO CHÃO (Flores Poligonais, Pedrinhas e Grama Curvada)
  const wind = Math.sin(now * 0.0025) * 0.25;
  const cosW = Math.cos(wind);
  const sinW = Math.sin(wind);
  _grassBatch.length = 0;

  if (state.decorGrid && state.decorGrid.size > 0) {
    if (_decorGridRef !== state.decorGrid || _decorGridSize !== state.decorGrid.size) {
      _decorGridRef = state.decorGrid;
      _decorGridSize = state.decorGrid.size;
      _decorCellCache.clear();
    }
    const cx0 = Math.floor((cLeft - 50) / 500);
    const cx1 = Math.floor((cLeft + cWidth + 50) / 500);
    const cy0 = Math.floor((cTop - 50) / 500);
    const cy1 = Math.floor((cTop + cHeight + 50) / 500);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const k = (cx + 2048) * 4096 + (cy + 2048);
        let cell = _decorCellCache.get(k);
        if (cell === undefined) {
          cell = state.decorGrid.get(cx + "," + cy) || null;
          _decorCellCache.set(k, cell);
        }
        if (!cell) continue;
        for (let k2 = 0; k2 < cell.length; k2++) renderDecorItem(cell[k2], cLeft, cTop, cWidth, cHeight, wind, cosW, sinW);
      }
    }
  } else {
    for (let i = 0; i < groundDetails.length; i++) renderDecorItem(groundDetails[i], cLeft, cTop, cWidth, cHeight, wind, cosW, sinW);
    for (let i = 0; i < flowers.length; i++) renderDecorItem(flowers[i], cLeft, cTop, cWidth, cHeight, wind, cosW, sinW);
  }
  desenharLoteGrama(cLeft, cTop, cosW, sinW);
}

const _aVisiveis = [];
let _fallbackAguas = null;

function tracarFormaAgua(c, a, extraR = 0) {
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
}

function desenharItemPraia(item, cLeft, cTop, cWidth, cHeight) {
  const wx = item.wx, wy = item.wy;
  if (wx < cLeft - 30 || wx > cLeft + cWidth + 30 || wy < cTop - 30 || wy > cTop + cHeight + 30) return;

  const tipo = item.tipo;
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(item.rot);

  if (tipo === 0) {
    ctx.fillStyle = item.cor;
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
    desenharPoligono(ctx, 0, 0, 4.5, 5, item.seed);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function obterItensPraia(a) {
  if (a._praiaItens) return a._praiaItens;
  const itens = [];
  const tentarAdd = (wx, wy, seed) => {
    if (isInRiver(wx, wy)) return;
    itens.push({
      wx, wy, seed,
      tipo: Math.abs(seed) % 3,
      rot: (seed % 62) * 0.1,
      cor: (seed % 2 === 0) ? "#fff3e0" : "#ffd6c9"
    });
  };
  if (a.kind === "circle") {
    const circStep = 105 / (a.r + a.sand * 0.5);
    let idxC = 0;
    for (let ang = 0; ang < Math.PI * 2; ang += circStep) {
      idxC++;
      const randR = a.r + 12 + ((idxC * 37) % Math.max(10, a.sand - 20));
      tentarAdd(a.x + Math.cos(ang) * randR, a.y + Math.sin(ang) * randR, idxC * 17);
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
      tentarAdd(bx + nx * offA, by + ny * offA, h);
      tentarAdd(bx - nx * offB, by - ny * offB, h + 11);
    }
  }
  a._praiaItens = itens;
  return itens;
}

export function desenharAguas(now, cLeft, cTop, cWidth, cHeight) {
  // 2. RIOS GRANDES, MINI-RIOS, AREIA DECORADA, LAGOS ANIMADOS, ALGAS E PEIXES
  const r0 = rivers[0];
  const wavePulse = Math.sin(now * 0.003) * 3;
  let todasAguas = mapLayout.aguas;
  if (!todasAguas || todasAguas.length === 0) {
    if (!_fallbackAguas) {
      _fallbackAguas = [{ kind: "circle", x: circularRiver.x, y: circularRiver.y, r: circularRiver.r, sand: SAND_WIDTH }];
      if (r0) _fallbackAguas.unshift({ kind: "cap", x1: r0.x, y1: r0.y + r0.h / 2, x2: r0.x + r0.w, y2: r0.y + r0.h / 2, r: r0.h / 2, sand: SAND_WIDTH });
    }
    todasAguas = _fallbackAguas;
  }


  _aVisiveis.length = 0;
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
    _aVisiveis.push(a);
  }
  const aVisiveis = _aVisiveis;

  // A) Areia com textura granulada (apenas nos trechos com sand > 0)
  ctx.save();
  ctx.translate(-cLeft, -cTop);
  ctx.fillStyle = sandPattern || SAND_COLOR;
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (aVisiveis[i].sand > 0) tracarFormaAgua(ctx, aVisiveis[i], aVisiveis[i].sand);
  }
  ctx.fill();

  // B) Enfeites na areia seca (metade da densidade no celular/modo leve)
  const passoPraia = (isMobile || isLowPerf) ? 2 : 1;
  for (let i = 0; i < aVisiveis.length; i++) {
    const a = aVisiveis[i];
    if (!(a.sand > 0)) continue;
    const itens = obterItensPraia(a);
    for (let k = 0; k < itens.length; k += passoPraia) {
      desenharItemPraia(itens[k], cLeft, cTop, cWidth, cHeight);
    }
  }

  // C.0) Paredão rochoso escuro para trechos de cânion dentro de montanhas
  let temCanion = false;
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (aVisiveis[i].canyon) { tracarFormaAgua(ctx, aVisiveis[i], 14); temCanion = true; }
  }
  if (temCanion) {
    ctx.fillStyle = "rgba(38, 48, 56, 0.85)";
    ctx.fill();
  }

  // C) Espuma animada nas margens (só nas águas líquidas)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
  ctx.lineWidth = 7 + wavePulse;
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (!aVisiveis[i].frozen) tracarFormaAgua(ctx, aVisiveis[i], 0);
  }
  ctx.stroke();

  // D) Água turva do pântano, água glacial do frio e água normal + ondas
  let temTurva = false, temFria = false, temNormal = false, temGelo = false;
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (aVisiveis[i].swamp && !aVisiveis[i].frozen) { tracarFormaAgua(ctx, aVisiveis[i], 0); temTurva = true; }
  }
  if (temTurva) { ctx.fillStyle = "#4f7048"; ctx.fill(); }

  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (aVisiveis[i].cold && !aVisiveis[i].frozen) { tracarFormaAgua(ctx, aVisiveis[i], 0); temFria = true; }
  }
  if (temFria) {
    ctx.strokeStyle = "rgba(220, 245, 255, 0.65)";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.fillStyle = "#4aa3cf";
    ctx.fill();
  }

  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (!aVisiveis[i].swamp && !aVisiveis[i].cold && !aVisiveis[i].frozen) { tracarFormaAgua(ctx, aVisiveis[i], 0); temNormal = true; }
  }
  if (temNormal) {
    ctx.fillStyle = r0 ? r0.color : "#3498db";
    ctx.fill();

    // Trechos de rios normais que cruzam o pantano ganham cor de agua de pantano
    const ptsAgua = mapLayout.pantanos || [];
    for (let pi = 0; pi < ptsAgua.length; pi++) {
      const p = ptsAgua[pi], R = p.r * 1.35;
      if (p.x + R < cLeft || p.x - R > cLeft + cWidth || p.y + R < cTop || p.y - R > cTop + cHeight) continue;
      let cruzaPantano = false;
      for (let i = 0; i < aVisiveis.length; i++) {
        const a = aVisiveis[i];
        if (a.swamp || a.cold || a.frozen) continue;
        if (a.kind === "circle") {
          if (Math.abs(a.x - p.x) < R + a.r && Math.abs(a.y - p.y) < R + a.r) { cruzaPantano = true; break; }
        } else {
          const minX = Math.min(a.x1, a.x2) - a.r, maxX = Math.max(a.x1, a.x2) + a.r;
          const minY = Math.min(a.y1, a.y2) - a.r, maxY = Math.max(a.y1, a.y2) + a.r;
          if (maxX >= p.x - R && minX <= p.x + R && maxY >= p.y - R && minY <= p.y + R) { cruzaPantano = true; break; }
        }
      }
      if (!cruzaPantano) continue;
      ctx.save();
      ctx.clip(pathDoPantano(p));
      ctx.beginPath();
      for (let i = 0; i < aVisiveis.length; i++) {
        if (!aVisiveis[i].swamp && !aVisiveis[i].cold && !aVisiveis[i].frozen) tracarFormaAgua(ctx, aVisiveis[i], 0);
      }
      ctx.fillStyle = "#4f7048";
      ctx.fill();
      ctx.restore();
    }
  }

  // Ondas animadas nas aguas abertas (no celular evita ctx.clip complexo + pattern)
  if (temTurva || temFria || temNormal) {
    if (isMobile || isLowPerf) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      const desl = (now * 0.018) % 90;
      const ondY = Math.sin(now * 0.0015) * 6;
      ctx.beginPath();
      for (let i = 0; i < aVisiveis.length; i++) {
        const a = aVisiveis[i];
        if (a.frozen) continue;
        if (a.kind === "circle") {
          for (let k = -1; k <= 1; k++) {
            const ox = a.x + k * a.r * 0.35 + (desl - 45) * 0.4;
            const oy = a.y + k * a.r * 0.32 + ondY;
            ctx.moveTo(ox - 16, oy);
            ctx.quadraticCurveTo(ox, oy - 5, ox + 16, oy);
          }
        } else {
          const dx = a.x2 - a.x1, dy = a.y2 - a.y1;
          const comp = Math.hypot(dx, dy) || 1;
          const ux = dx / comp, uy = dy / comp;
          const passoO = 140;
          for (let d = desl; d < comp - 30; d += passoO) {
            const wx = a.x1 + ux * d, wy = a.y1 + uy * d + ondY;
            if (wx < cLeft - 40 || wx > cLeft + cWidth + 40 || wy < cTop - 40 || wy > cTop + cHeight + 40) continue;
            ctx.moveTo(wx - 12, wy);
            ctx.quadraticCurveTo(wx, wy - 4, wx + 12, wy);
          }
        }
      }
      ctx.stroke();
    } else {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < aVisiveis.length; i++) {
        if (!aVisiveis[i].frozen) tracarFormaAgua(ctx, aVisiveis[i], 0);
      }
      ctx.clip();
      const flowX = (now * 0.018) % WATER_TILE;
      const flowY = Math.sin(now * 0.0012) * 8;
      ctx.translate(flowX, flowY);
      ctx.fillStyle = waterPattern;
      ctx.fillRect(cLeft - flowX - WATER_TILE, cTop - flowY - WATER_TILE, cWidth + WATER_TILE * 2, cHeight + WATER_TILE * 2);
      ctx.restore();
    }
  }

  // E) Rios congelados (gelo sólido por cima, com brilho e rachaduras cristalinas)
  ctx.beginPath();
  for (let i = 0; i < aVisiveis.length; i++) {
    if (aVisiveis[i].frozen) { tracarFormaAgua(ctx, aVisiveis[i], 0); temGelo = true; }
  }
  if (temGelo) {
    ctx.strokeStyle = "rgba(135, 194, 224, 0.85)";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = "#b7e3f7";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 3;
    for (let i = 0; i < aVisiveis.length; i++) {
      const a = aVisiveis[i];
      if (!a.frozen) continue;
      const mx = (a.x1 + a.x2) * 0.5, my = (a.y1 + a.y2) * 0.5;
      ctx.beginPath();
      ctx.moveTo(mx - 120, my - 40); ctx.lineTo(mx, my + 12); ctx.lineTo(mx + 140, my - 28);
      ctx.moveTo(mx, my + 12); ctx.lineTo(mx - 35, my + 80);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  drawAlgae(cLeft, cTop, now);
  drawWaterDecor(cLeft, cTop, now);
}
