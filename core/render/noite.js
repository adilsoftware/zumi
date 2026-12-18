// 🎨 Céu noturno, máscara de luz, vaga-lumes, sombras de nuvens e vinhetas
import { DAY_DURATION, NIGHT_DURATION } from '../constants.js';
import { bCtx, breuCanvas, ctx, fireflies, isLowPerf, lCtx, lightCanvas, state } from '../state.js';
import { clamp01, criarCanvas, rndSeed } from './utils.js';
import { fireflyGlowCanvas, flickerFogo, flickerTocha, smokeSprite, warmGlowCanvas } from './sprites.js';
import { weapons } from '../../data/weapons.js';
import { luaMult } from '../../entities/enemies.js';
import { player } from '../../entities/player.js';
import { otherPlayers } from '../../net/multiplayer.js';
import { weatherState } from '../../world/weather.js';

function jogadorComTocha(p) {
  return Boolean(p && ((weapons[p.weapon]?.style === "torch") || p.accessory === "torch"));
}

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

// --- SOMBRAS DE NUVENS (textura tileável que desliza pelo mapa com o vento) ---
export const NUV_TILE = 512;
export const nuvensCanvas = criarCanvas(NUV_TILE, NUV_TILE);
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
export let nuvensPattern = null;

export function desenharSombrasNuvens(now, cLeft, cTop, cW, cH) {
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

// --- ESTRELA CADENTE (ocasional, só à noite) ---
let estrelaCadente = null;
let proxEstrelaCadente = 0;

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

export function desenharNoite(now, cLeft, cTop, cWidth, cHeight, visibleCampfires) {
  // 9. 🌙 NOITE COM MÁSCARA DE LUZ E ESTRELAS CORRIGIDAS
  if (!state.isDay) {
    let opacidadeNoite = 0.85;
    if (typeof state.dayCount !== 'undefined') {
      if (state.dayCount === 1) opacidadeNoite = 0.75;
      else if (state.dayCount === 2) opacidadeNoite = 0.80;
    }

    if (state.worldTime <= 20) {
      const progress = clamp01(state.worldTime / 20);
      opacidadeNoite *= 0.53 + 0.47 * progress;
    } else if (state.worldTime >= NIGHT_DURATION - 20) {
      const progress = clamp01((NIGHT_DURATION - state.worldTime) / 20);
      opacidadeNoite *= 0.53 + 0.47 * progress;
    }

    if (state.currentMoon) opacidadeNoite = Math.max(0.12, Math.min(0.95, opacidadeNoite * state.currentMoon.dark));

    // ESTRELAS (com módulo positivo e coordenadas normalizadas)
    const starPx = cLeft * 0.1;
    const starPy = cTop * 0.1;
    const starMult = luaMult("stars");
    ctx.save();
    ctx.fillStyle = "white";
    const starStep = isLowPerf ? 2 : 1;
    for (let b = 0; b < 3; b++) {
      const pulsoB = 0.8 + 0.2 * Math.sin(now * 0.0025 + b * 2.1);
      ctx.globalAlpha = Math.min(1, (0.28 + b * 0.28) * starMult * pulsoB);
      ctx.beginPath();
      for (let i = b * starStep; i < stars.length; i += 3 * starStep) {
        const s = stars[i];
        const sx = (((s.nx * cWidth - starPx) % cWidth) + cWidth) % cWidth;
        const sy = (((s.ny * cHeight - starPy) % cHeight) + cHeight) % cHeight;
        ctx.rect(sx, sy, s.s, s.s);
      }
      ctx.fill();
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
      const multC = res.type === "campfire_coal" ? 1.32 : 1.0;
      const szLuz = 920 * multC * flickerFogo(now, res.x, res.y);
      lCtx.drawImage(campfireLightCanvas, (res.x - cLeft) - szLuz / 2, (res.y - cTop) - szLuz / 2, szLuz, szLuz);
    }

    const torchMult = luaMult("torch");
    const rOuterBase = (state.isRaining ? 165 : 185) * torchMult;
    const usandoTocha = jogadorComTocha(player);
    if (usandoTocha) {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      const rLuz = rOuterBase * flickerTocha(now);
      lCtx.drawImage(torchLightCanvas, px - rLuz, py - rLuz, rLuz * 2, rLuz * 2);
    } else if (state.isGameStarted && !player.dead && state.currentMoon?.id !== "black") {
      // Halo pessoal mínimo para não deixar um zumbi colado no jogador 100% invisível no escuro
      const px = player.x - cLeft;
      const py = player.y - cTop;
      lCtx.save();
      lCtx.globalAlpha = 0.36;
      lCtx.drawImage(torchLightCanvas, px - 68, py - 68, 136, 136);
      lCtx.restore();
    }
    for (const id in otherPlayers) {
      const op = otherPlayers[id];
      if (!op || op.dead || op.hidden || !jogadorComTocha(op)) continue;
      const ox = op.x - cLeft, oy = op.y - cTop;
      if (ox < -260 || ox > cWidth + 260 || oy < -260 || oy > cHeight + 260) continue;
      const rLuzO = rOuterBase * flickerFogo(now, op.x, op.y);
      lCtx.drawImage(torchLightCanvas, ox - rLuzO, oy - rLuzO, rLuzO * 2, rLuzO * 2);
    }
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (!z.active || (z.type !== "fire_boss" && z.mutation !== "fire")) continue;
      const zx = z.x - cLeft, zy = z.y - cTop;
      if (zx < -320 || zx > cWidth + 320 || zy < -320 || zy > cHeight + 320) continue;
      const rLuzF = (z.type === "fire_boss" ? 215 : 105) * flickerFogo(now, z.x, z.y);
      lCtx.drawImage(torchLightCanvas, zx - rLuzF, zy - rLuzF, rLuzF * 2, rLuzF * 2);
    }
    for (let i = 0; i < weatherState.fireZones.length; i++) {
      const fz = weatherState.fireZones[i];
      const fx = fz.x - cLeft, fy = fz.y - cTop;
      if (fx < -200 || fx > cWidth + 200 || fy < -200 || fy > cHeight + 200) continue;
      lCtx.drawImage(torchLightCanvas, fx - 110, fy - 110, 220, 220);
    }
    lCtx.restore();

    bCtx.globalAlpha = Math.min(0.95, opacidadeNoite + 0.08);
    bCtx.fillStyle = "#000000";
    bCtx.fillRect(0, 0, lw, lh);
    bCtx.globalAlpha = 1;
    bCtx.globalCompositeOperation = 'destination-out';
    bCtx.drawImage(lightCanvas, 0, 0);
    bCtx.globalCompositeOperation = 'source-over';

    ctx.drawImage(breuCanvas, 0, 0, cWidth, cHeight);

    // ETAPA C: CALOR, FUMAÇA E VINHETA
    ctx.save();
    ctx.drawImage(getNightVignette(cWidth, cHeight), 0, 0);

    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      const szCalor = 300 * flickerFogo(now, res.x, res.y);
      ctx.drawImage(campfireHeatCanvas, (res.x - cLeft) - szCalor / 2, (res.y - cTop) - szCalor / 2, szCalor, szCalor);
    }

    // 🔦 Um único passe aditivo ("lighter") para tochas + fogueiras
    const fT = flickerTocha(now);
    const szT = 260 * fT * torchMult;
    ctx.globalCompositeOperation = "lighter";
    if (usandoTocha) {
      const tpx = player.x - cLeft + Math.cos(player.angle || 0) * 16;
      const tpy = player.y - cTop + Math.sin(player.angle || 0) * 16;
      ctx.globalAlpha = state.isRaining ? 0.5 : 0.7;
      ctx.drawImage(warmGlowCanvas, tpx - szT / 2, tpy - szT / 2, szT, szT);
    }
    for (const id in otherPlayers) {
      const op = otherPlayers[id];
      if (!op || op.dead || op.hidden || !jogadorComTocha(op)) continue;
      const ox = op.x - cLeft + Math.cos(op.angle || 0) * 16;
      const oy = op.y - cTop + Math.sin(op.angle || 0) * 16;
      if (ox < -260 || ox > cWidth + 260 || oy < -260 || oy > cHeight + 260) continue;
      ctx.globalAlpha = state.isRaining ? 0.45 : 0.65;
      ctx.drawImage(warmGlowCanvas, ox - szT / 2, oy - szT / 2, szT, szT);
    }
    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      const pulso = flickerFogo(now, res.x, res.y);
      const szBrilho = 330 * pulso;
      ctx.globalAlpha = 0.55 * pulso;
      ctx.drawImage(warmGlowCanvas, (res.x - cLeft) - szBrilho / 2, (res.y - cTop) - 8 - szBrilho / 2, szBrilho, szBrilho);
    }
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (!z.active || (z.type !== "fire_boss" && z.mutation !== "fire")) continue;
      const zx = z.x - cLeft, zy = z.y - cTop;
      if (zx < -320 || zx > cWidth + 320 || zy < -320 || zy > cHeight + 320) continue;
      const pulso = flickerFogo(now, z.x, z.y);
      const szZ = (z.type === "fire_boss" ? 260 : 130) * pulso;
      ctx.globalAlpha = z.type === "fire_boss" ? 0.65 * pulso : 0.40 * pulso;
      ctx.drawImage(warmGlowCanvas, zx - szZ / 2, zy - szZ / 2, szZ, szZ);
    }
    for (let i = 0; i < weatherState.fireZones.length; i++) {
      const fz = weatherState.fireZones[i];
      const fx = fz.x - cLeft, fy = fz.y - cTop;
      if (fx < -200 || fx > cWidth + 200 || fy < -200 || fy > cHeight + 200) continue;
      ctx.globalAlpha = 0.45;
      ctx.drawImage(warmGlowCanvas, fx - 75, fy - 75, 150, 150);
    }
    ctx.globalCompositeOperation = "source-over";

    // fumaça: bolinhas macias que sobem, abrem e somem
    const numFumaca = isLowPerf ? 3 : 5;
    for (let i = 0; i < visibleCampfires.length; i++) {
      const res = visibleCampfires[i];
      const fx = res.x - cLeft;
      const fy = res.y - cTop;
      for (let k = 0; k < numFumaca; k++) {
        const t = ((now * 0.00032 + k / numFumaca) % 1);
        const sz = 14 + t * 34;
        ctx.globalAlpha = (1 - t) * 0.42;
        ctx.drawImage(smokeSprite, fx + Math.sin(now * 0.002 + k * 1.7) * (6 + t * 12) - sz / 2, (fy - 24) - t * 96 - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

export function desenharVagalumes(cLeft, cTop) {
  // 10. VAGA-LUMES (sprite de brilho pré-renderizado)
  for (let i = 0; i < fireflies.length; i++) {
    const f = fireflies[i];
    const size = f.r * 8;
    ctx.globalAlpha = f.alpha;
    ctx.drawImage(fireflyGlowCanvas, (f.x - cLeft) - size / 2, (f.y - cTop) - size / 2, size, size);
  }
  ctx.globalAlpha = 1.0;
}

export function desenharVinhetaVidaBaixa(now, cWidth, cHeight) {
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
}
