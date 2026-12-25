// 🎨 Céu noturno, máscara de luz, vaga-lumes, sombras de nuvens e vinhetas
import { DAY_DURATION, NIGHT_DURATION } from '../constants.js';
import { bCtx, breuCanvas, ctx, fireflies, isLowPerf, isMobile, lCtx, lightCanvas, state } from '../state.js';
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

// --- CÉU ESTRELADO CACHEADO: 3 camadas pré-renderizadas (uma por brilho), rolando com parallax ---
let starLayers = null, starW = 0, starH = 0, starEsc = 0, starStepUsado = 0;

function getStarLayers(w, h) {
  const esc = Math.max(1, Math.min(2, (ctx.canvas && ctx.canvas.width ? ctx.canvas.width / w : 1) || 1));
  const step = isLowPerf ? 2 : 1;
  if (!starLayers || starW !== w || starH !== h || starEsc !== esc || starStepUsado !== step) {
    starW = w; starH = h; starEsc = esc; starStepUsado = step;
    starLayers = [];
    for (let b = 0; b < 3; b++) {
      const c = criarCanvas(Math.ceil(w * esc), Math.ceil(h * esc));
      const g = c.getContext('2d');
      g.scale(esc, esc);
      g.fillStyle = "white";
      g.beginPath();
      for (let i = b * step; i < stars.length; i += 3 * step) {
        const s = stars[i];
        g.rect(s.nx * w, s.ny * h, s.s, s.s);
      }
      g.fill();
      starLayers.push(c);
    }
  }
  return starLayers;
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
  let fade = 1;
  const wt = state.worldTime || 0;
  if (wt >= DAY_DURATION - 20) fade = clamp01((DAY_DURATION - wt) / 20);
  else if (wt < 8) fade = clamp01(wt / 8);
  if (fade <= 0.01) return;
  if (!nuvensPattern) nuvensPattern = ctx.createPattern(nuvensCanvas, 'repeat');
  if (!nuvensPattern) return;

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
  // camada 2 (maior e mais lenta) quebra a repeticao
  if (!isLowPerf && !isMobile) {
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

// --- Buffers reutilizáveis por frame (sem alocação): cada fonte de luz é filtrada e pulsada UMA vez ---
const _cfPulso = [];                       // pulso de cada fogueira visível
const _tochaX = [], _tochaY = [], _tochaAng = [], _tochaPulso = []; let _nTocha = 0;  // tochas de outros jogadores
const _fzbX = [], _fzbY = [], _fzbBoss = [], _fzbPulso = []; let _nFzb = 0;            // zumbis de fogo / chefe
const _zonaX = [], _zonaY = []; let _nZona = 0;                                          // zonas de fogo do clima

function coletarLuzesDinamicas(now, cLeft, cTop, cWidth, cHeight) {
  _nTocha = 0;
  for (const id in otherPlayers) {
    const op = otherPlayers[id];
    if (!op || op.dead || op.hidden || !jogadorComTocha(op)) continue;
    const ox = op.x - cLeft, oy = op.y - cTop;
    if (ox < -260 || ox > cWidth + 260 || oy < -260 || oy > cHeight + 260) continue;
    const ang = op.angle || 0;
    _tochaX[_nTocha] = ox; _tochaY[_nTocha] = oy; _tochaAng[_nTocha] = ang;
    _tochaPulso[_nTocha] = flickerFogo(now, op.x, op.y);
    _nTocha++;
  }

  _nFzb = 0;
  const zs = state.zombies;
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i];
    if (!z.active) continue;
    const boss = z.type === "fire_boss";
    if (!boss && z.mutation !== "fire") continue;
    const zx = z.x - cLeft, zy = z.y - cTop;
    if (zx < -320 || zx > cWidth + 320 || zy < -320 || zy > cHeight + 320) continue;
    _fzbX[_nFzb] = zx; _fzbY[_nFzb] = zy; _fzbBoss[_nFzb] = boss;
    _fzbPulso[_nFzb] = flickerFogo(now, z.x, z.y);
    _nFzb++;
  }

  _nZona = 0;
  const zonas = weatherState.fireZones;
  for (let i = 0; i < zonas.length; i++) {
    const fz = zonas[i];
    const fx = fz.x - cLeft, fy = fz.y - cTop;
    if (fx < -200 || fx > cWidth + 200 || fy < -200 || fy > cHeight + 200) continue;
    _zonaX[_nZona] = fx; _zonaY[_nZona] = fy;
    _nZona++;
  }
}

export function desenharNoite(now, cLeft, cTop, cWidth, cHeight, visibleCampfires) {
  // 9. 🌙 NOITE COM MÁSCARA DE LUZ E ESTRELAS CORRIGIDAS
  if (state.isDay) return;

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

  // ESTRELAS: 3 camadas pré-renderizadas com deslocamento cíclico (parallax) — 12 drawImage no máximo
  {
    const layers = getStarLayers(cWidth, cHeight);
    const starMult = luaMult("stars");
    const offX = (((cLeft * 0.1) % cWidth) + cWidth) % cWidth;
    const offY = (((cTop * 0.1) % cHeight) + cHeight) % cHeight;
    const x2 = cWidth - offX, y2 = cHeight - offY;
    ctx.save();
    for (let b = 0; b < 3; b++) {
      const pulsoB = 0.8 + 0.2 * Math.sin(now * 0.0025 + b * 2.1);
      ctx.globalAlpha = Math.min(1, (0.28 + b * 0.28) * starMult * pulsoB);
      const c = layers[b];
      ctx.drawImage(c, -offX, -offY, cWidth, cHeight);
      if (offX > 0) ctx.drawImage(c, x2, -offY, cWidth, cHeight);
      if (offY > 0) {
        ctx.drawImage(c, -offX, y2, cWidth, cHeight);
        if (offX > 0) ctx.drawImage(c, x2, y2, cWidth, cHeight);
      }
    }
    ctx.restore();
  }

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

  // Filtra e pulsa todas as luzes dinâmicas uma única vez (usadas na máscara e no brilho aditivo)
  coletarLuzesDinamicas(now, cLeft, cTop, cWidth, cHeight);
  const nFog = visibleCampfires.length;
  for (let i = 0; i < nFog; i++) {
    const res = visibleCampfires[i];
    _cfPulso[i] = flickerFogo(now, res.x, res.y);
  }

  // ETAPA B: MÁSCARA DE LUZ UNIFICADA EM MEIA RESOLUÇÃO (sem escurecer luzes sobrepostas!)
  const lw = lightCanvas.width, lh = lightCanvas.height;
  lCtx.clearRect(0, 0, lw, lh);

  lCtx.save();
  lCtx.scale(lw / cWidth, lh / cHeight);
  for (let i = 0; i < nFog; i++) {
    const res = visibleCampfires[i];
    const multC = res.type === "campfire_coal" ? 1.32 : 1.0;
    const szLuz = 920 * multC * _cfPulso[i];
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
    lCtx.globalAlpha = 0.36;
    lCtx.drawImage(torchLightCanvas, px - 68, py - 68, 136, 136);
    lCtx.globalAlpha = 1;
  }
  for (let i = 0; i < _nTocha; i++) {
    const rLuzO = rOuterBase * _tochaPulso[i];
    lCtx.drawImage(torchLightCanvas, _tochaX[i] - rLuzO, _tochaY[i] - rLuzO, rLuzO * 2, rLuzO * 2);
  }
  for (let i = 0; i < _nFzb; i++) {
    const rLuzF = (_fzbBoss[i] ? 215 : 105) * _fzbPulso[i];
    lCtx.drawImage(torchLightCanvas, _fzbX[i] - rLuzF, _fzbY[i] - rLuzF, rLuzF * 2, rLuzF * 2);
  }
  for (let i = 0; i < _nZona; i++) {
    lCtx.drawImage(torchLightCanvas, _zonaX[i] - 110, _zonaY[i] - 110, 220, 220);
  }
  lCtx.restore();

  // 'copy' substitui o conteúdo anterior: dispensa o clearRect do canvas de breu
  bCtx.globalCompositeOperation = 'copy';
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

  for (let i = 0; i < nFog; i++) {
    const res = visibleCampfires[i];
    const szCalor = 300 * _cfPulso[i];
    ctx.drawImage(campfireHeatCanvas, (res.x - cLeft) - szCalor / 2, (res.y - cTop) - szCalor / 2, szCalor, szCalor);
  }

  // 🔦 Um único passe aditivo ("lighter") para tochas + fogueiras
  const szT = 260 * flickerTocha(now) * torchMult;
  ctx.globalCompositeOperation = "lighter";
  if (usandoTocha) {
    const tpx = player.x - cLeft + Math.cos(player.angle || 0) * 16;
    const tpy = player.y - cTop + Math.sin(player.angle || 0) * 16;
    ctx.globalAlpha = state.isRaining ? 0.5 : 0.7;
    ctx.drawImage(warmGlowCanvas, tpx - szT / 2, tpy - szT / 2, szT, szT);
  }
  if (_nTocha > 0) {
    ctx.globalAlpha = state.isRaining ? 0.45 : 0.65;
    for (let i = 0; i < _nTocha; i++) {
      const ox = _tochaX[i] + Math.cos(_tochaAng[i]) * 16;
      const oy = _tochaY[i] + Math.sin(_tochaAng[i]) * 16;
      ctx.drawImage(warmGlowCanvas, ox - szT / 2, oy - szT / 2, szT, szT);
    }
  }
  for (let i = 0; i < nFog; i++) {
    const res = visibleCampfires[i];
    const pulso = _cfPulso[i];
    const szBrilho = 330 * pulso;
    ctx.globalAlpha = 0.55 * pulso;
    ctx.drawImage(warmGlowCanvas, (res.x - cLeft) - szBrilho / 2, (res.y - cTop) - 8 - szBrilho / 2, szBrilho, szBrilho);
  }
  for (let i = 0; i < _nFzb; i++) {
    const pulso = _fzbPulso[i];
    const boss = _fzbBoss[i];
    const szZ = (boss ? 260 : 130) * pulso;
    ctx.globalAlpha = boss ? 0.65 * pulso : 0.40 * pulso;
    ctx.drawImage(warmGlowCanvas, _fzbX[i] - szZ / 2, _fzbY[i] - szZ / 2, szZ, szZ);
  }
  if (_nZona > 0) {
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < _nZona; i++) {
      ctx.drawImage(warmGlowCanvas, _zonaX[i] - 75, _zonaY[i] - 75, 150, 150);
    }
  }
  ctx.globalCompositeOperation = "source-over";

  // fumaça: bolinhas macias que sobem, abrem e somem
  if (nFog > 0) {
    const numFumaca = isLowPerf ? 3 : 5;
    const baseT = now * 0.00032;
    const baseOnda = now * 0.002;
    for (let i = 0; i < nFog; i++) {
      const res = visibleCampfires[i];
      const fx = res.x - cLeft;
      const fy = res.y - cTop;
      for (let k = 0; k < numFumaca; k++) {
        const t = ((baseT + k / numFumaca) % 1);
        const sz = 14 + t * 34;
        ctx.globalAlpha = (1 - t) * 0.42;
        ctx.drawImage(smokeSprite, fx + Math.sin(baseOnda + k * 1.7) * (6 + t * 12) - sz / 2, (fy - 24) - t * 96 - sz / 2, sz, sz);
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function desenharVagalumes(cLeft, cTop, vW = 0, vH = 0) {
  // 10. VAGA-LUMES (sprite de brilho pre-renderizado)
  const w = vW || (ctx.canvas ? ctx.canvas.width : 0);
  const h = vH || (ctx.canvas ? ctx.canvas.height : 0);
  // margem generosa: funciona com ou sem escala de DPR no canvas principal
  const limX = w ? w + 120 : Infinity, limY = h ? h + 120 : Infinity;
  for (let i = 0; i < fireflies.length; i++) {
    const f = fireflies[i];
    const x = f.x - cLeft, y = f.y - cTop;
    if (x < -120 || y < -120 || x > limX || y > limY) continue;
    const size = f.r * 8;
    ctx.globalAlpha = f.alpha;
    ctx.drawImage(fireflyGlowCanvas, x - size / 2, y - size / 2, size, size);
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
