// 🎨 Chão, biomas, decoração do solo e águas
import { MAP, SAND_COLOR, SAND_WIDTH } from '../constants.js';
import { circularRiver, getSnowBorderY, isInRiver, mapLayout, rivers } from '../../world/map.js';
import { ctx, flowers, groundDetails, state } from '../state.js';
import { desenharPoligono } from './utils.js';
import { drawAlgae, drawWaterDecor } from '../../entities/wildlife.js';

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
      ctx.fillStyle = f.tipo === "autumn" ? "rgba(185, 145, 55, 0.14)" : "rgba(10, 48, 28, 0.18)";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }

    // ❄️ Chão nevado no Bioma do Frio (Norte do mapa, com borda ondulada suave)
    if (gy0 < 9200) {
      ctx.beginPath();
      ctx.moveTo(gx0, gy0);
      ctx.lineTo(gx1, gy0);
      const passoN = Math.max(120, Math.floor((gx1 - gx0) / 14));
      for (let x = gx1; x >= gx0; x -= passoN) {
        ctx.lineTo(x, getSnowBorderY(x));
      }
      ctx.lineTo(gx0, getSnowBorderY(gx0));
      ctx.closePath();
      ctx.fillStyle = "#e4f1fb";
      ctx.fill();
      ctx.strokeStyle = "rgba(176, 214, 240, 0.65)";
      ctx.lineWidth = 28;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function desenharDecoracaoChao(now, cLeft, cTop, cWidth, cHeight) {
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
}

export function desenharAguas(now, cLeft, cTop, cWidth, cHeight) {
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
}
