// 🎨 Montanhas, pedras e minérios
import { MOUNTAIN_COLOR } from '../constants.js';
import { SpatialGrid } from '../../world/spatialGrid.js';
import { ajustarCor, desenharBarraVida, desenharPoligono, rndSeed } from './utils.js';
import { ctx } from '../state.js';
import { desenharSombraSuave } from './sprites.js';
import { drawRock } from '../../entities/wildlife.js';
import { isInFrozenRiver, isInRiver, mountains } from '../../world/map.js';
import { player } from '../../entities/player.js';

function gerarAneisMontanha(m, raioFator, lados, offX, offY, seedBase, jag) {
  const pts = [];
  for (let i = 0; i < lados; i++) {
    const a = (Math.PI * 2 / lados) * i;
    const r = m.r * raioFator * (1 + (rndSeed(seedBase + i * 3.7) - 0.5) * jag);
    pts.push([m.x + offX + Math.cos(a) * r, m.y + offY + Math.sin(a) * r]);
  }
  return pts;
}

const MINERIOS_BARRA = new Set(["stone", "coal", "iron", "gold", "diamond"]);

function obterGeometriaMontanha(m) {
  const base = m.color || MOUNTAIN_COLOR;
  if (m._geo && m._geoBase === base && m._geoR === m.r) return m._geo;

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
    if (isInRiver(wx, wy) || isInFrozenRiver(wx, wy)) continue;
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

  const geo = {
    plat0,
    camadas: [
      { pts: plat1, cor: base, borda: ajustarCor(base, -0.26), off: 12 },
      { pts: plat2, cor: ajustarCor(base, 0.12), borda: ajustarCor(base, -0.18), off: 10 },
      { pts: plat3, cor: ajustarCor(base, 0.24), borda: ajustarCor(base, -0.08), off: 8 }
    ],
    corBaseEscura: ajustarCor(base, -0.14),
    corBaseBorda: ajustarCor(base, -0.35),
    corPedregulho: ajustarCor(base, -0.04),
    corPedregulhoBorda: ajustarCor(base, -0.32),
    props
  };
  m._geo = geo;
  m._geoBase = base;
  m._geoR = m.r;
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

  // Sombra projetada da montanha na grama
  tracarPoligonoPts(geo.plat0, cLeft, cTop, 28, 32);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fill();

  // Camada 0 (base rochosa e penhasco externo)
  tracarPoligonoPts(geo.plat0, cLeft, cTop);
  ctx.fillStyle = geo.corBaseEscura;
  ctx.fill();
  ctx.strokeStyle = geo.corBaseBorda;
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.stroke();

  // 3 platôs de elevação com sombra de degrau
  const camadas = geo.camadas;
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
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.beginPath(); ctx.ellipse(rx + 2, ry + 4, p.sz * 0.45, p.sz * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3f5f3c";
      ctx.strokeStyle = "#263b24";
      ctx.lineWidth = 1.5;
      desenharPoligono(ctx, rx, ry, p.sz * 0.42, 7, p.ang);
      ctx.fill(); ctx.stroke();
    } else {
      // Pedregulho decorativo facetado (não minerável, bem distinto das pedras de minério)
      const rr = p.sz * 0.42;
      desenharSombraSuave(rx + 3, ry + 5, rr * 2.5, rr * 1.2, 0.65);
      ctx.fillStyle = geo.corPedregulho;
      ctx.strokeStyle = geo.corPedregulhoBorda;
      ctx.lineWidth = 1.6;
      desenharPoligono(ctx, rx, ry, rr, 6, p.ang);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.13)";
      desenharPoligono(ctx, rx - rr * 0.18, ry - rr * 0.18, rr * 0.55, 4, p.ang);
      ctx.fill();
    }
  }
}

function desenharSombrasLista(lista, cLeft, cTop, cWidth, cHeight) {
  if (!lista) return;
  for (let i = 0; i < lista.length; i++) {
    const rk = lista[i];
    if (!rk.active) continue;
    if (rk.x < cLeft - 90 || rk.x > cLeft + cWidth + 90 || rk.y < cTop - 90 || rk.y > cTop + cHeight + 90) continue;
    const escR = rk.stage === 0 ? 0.58 : (rk.stage === 1 ? 0.80 : 1);
    const rr = (rk.r || 20) * escR;
    desenharSombraSuave(rk.x - cLeft + rr * 0.25, rk.y - cTop + rr * 0.55, rr * 2.5, rr * 1.05, 0.85);
  }
}

function desenharPedrasLista(lista, cLeft, cTop, now) {
  if (!lista) return;
  for (let i = 0; i < lista.length; i++) {
    drawRock(lista[i], cLeft, cTop, 1, now);
  }
}

export function desenharMontanhasBase(cLeft, cTop, cWidth, cHeight) {
  for (let i = 0; i < mountains.length; i++) {
    const m = mountains[i];
    if (m.x + m.r + 120 < cLeft || m.x - m.r - 120 > cLeft + cWidth ||
        m.y + m.r + 120 < cTop || m.y - m.r - 120 > cTop + cHeight) continue;
    desenharMontanha(m, cLeft, cTop, cWidth, cHeight);
  }
}

export function desenharMinerios(cLeft, cTop, cWidth, cHeight, now = null) {
  if (now == null) now = Date.now();
  for (let i = 0; i < mountains.length; i++) {
    const m = mountains[i];
    if (m.x + m.r + 120 < cLeft || m.x - m.r - 120 > cLeft + cWidth ||
        m.y + m.r + 120 < cTop || m.y - m.r - 120 > cTop + cHeight) continue;

    desenharSombrasLista(m.goldRocks, cLeft, cTop, cWidth, cHeight);
    desenharSombrasLista(m.stoneRocks, cLeft, cTop, cWidth, cHeight);
    desenharSombrasLista(m.ironRocks, cLeft, cTop, cWidth, cHeight);
    desenharSombrasLista(m.coalRocks, cLeft, cTop, cWidth, cHeight);
    desenharSombrasLista(m.diamondRocks, cLeft, cTop, cWidth, cHeight);

    desenharPedrasLista(m.goldRocks, cLeft, cTop, now);
    desenharPedrasLista(m.stoneRocks, cLeft, cTop, now);
    desenharPedrasLista(m.ironRocks, cLeft, cTop, now);
    desenharPedrasLista(m.coalRocks, cLeft, cTop, now);
    desenharPedrasLista(m.diamondRocks, cLeft, cTop, now);
  }

  // Barra de vida de pedras/carvão/ferro/ouro/diamante danificados
  const visiveisMinerios = SpatialGrid.getNearby(player.x, player.y);
  for (let i = 0; i < visiveisMinerios.length; i++) {
    const res = visiveisMinerios[i];
    if (!res.alive || !MINERIOS_BARRA.has(res.type) || res.hp >= res.maxHp) continue;
    const corM = res.type === "diamond" ? "#00e5ff" : (res.type === "gold" ? "#FFD700" : (res.type === "coal" ? "#495057" : (res.type === "iron" ? "#cfd8dc" : "#bdc3c7")));
    desenharBarraVida(ctx, res.y - res.r - 12 - cTop, 26, 4, res.hp, res.maxHp, corM, res.x - cLeft);
  }
}

export function desenharMontanhasEMinerios(cLeft, cTop, cWidth, cHeight, now = null) {
  desenharMontanhasBase(cLeft, cTop, cWidth, cHeight);
  desenharMinerios(cLeft, cTop, cWidth, cHeight, now);
}
