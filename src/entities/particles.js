// PARTICULAS, MARCAS NO CHAO E EXPLOSOES

import { ctx, isLowPerf, particles, state } from '../core/state.js';
import { camX, camY } from './player.js';
import { getWorldZoom } from '../core/camera.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const maxParticles = () => (isLowPerf ? 450 : 900);

// Limites dos pools (nunca crescem alem disso)
const POOL_PART_MAX = 900;
const POOL_DECAL_MAX = 160;

// Paleta de faiscas quentes e cores de lascas (constantes de modulo, sem alocar por chamada)
const HOT = ['#fff3c0', '#ffd35a', '#ffb627', '#ff7a18'];
const WOOD_COLS = ['#8d5a2b', '#a9713b', '#c99a62'];

// Cores das pegadas por superficie
const FOOT_SAND = '#7d6a46';
const FOOT_SNOW = '#8da3b8';
const FOOT_MUD = '#33241a';

// Marcas no chao (sangue, ondas na agua, queimado de explosao) e pegadas (lista propria, nao competem entre si)
const decals = [];
const footprints = [];
const _partPool = [];
const _decalPool = [];
let lastTime = 0;
let drawerActive = false; // vira true quando drawParticles() esta ligado no render

// Objetos sempre criados com o mesmo formato (mesma "hidden class"): mais rapido no motor JS
function makePart() {
  return {
    x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 0.95,
    r: 1, w: null, h: null, angle: 0, spin: 0,
    life: 0, maxLife: 0, color: '#fff', isOrganic: false, isWater: false,
    shape: null, phase: 0, stain: false
  };
}
function makeDecal() {
  return { type: '', x: 0, y: 0, r: 1, life: 0, max: 1, color: null, angle: 0, kind: 0, side: 1 };
}

// Pre-aquece os pools para evitar picos de alocacao nas primeiras explosoes
{
  const np = isLowPerf ? 120 : 240, nd = isLowPerf ? 40 : 90;
  for (let i = 0; i < np; i++) _partPool.push(makePart());
  for (let i = 0; i < nd; i++) _decalPool.push(makeDecal());
}

// --- SPRITES SUAVES EM CACHE (brilho e fumaca sem criar gradiente a cada frame) ---
const spriteCache = new Map();
const _glowing = [];
let softMask = null;

function getSoftMask() {
  if (softMask) return softMask;
  softMask = document.createElement('canvas');
  softMask.width = softMask.height = 64;
  const mc = softMask.getContext('2d');
  const g = mc.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.65)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  mc.fillStyle = g;
  mc.fillRect(0, 0, 64, 64);
  return softMask;
}

function softSprite(color) {
  let s = spriteCache.get(color);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = s.height = 64;
  const c = s.getContext('2d');
  c.fillStyle = color;
  c.fillRect(0, 0, 64, 64);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(getSoftMask(), 0, 0);
  if (spriteCache.size >= 80) spriteCache.delete(spriteCache.keys().next().value);
  spriteCache.set(color, s);
  return s;
}
function blot(color, x, y, r, alpha) {
  if (r <= 0 || alpha <= 0) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(softSprite(color), x - r, y - r, r * 2, r * 2);
}

const _redCache = new Map();
function isReddish(color) {
  const cached = _redCache.get(color);
  if (cached !== undefined) return cached;
  const m = /^#([0-9a-f]{6})$/i.exec(color) || /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
  let r, g, b, res;
  if (m && m.length === 2) {
    const n = parseInt(m[1], 16); r = n >> 16; g = (n >> 8) & 255; b = n & 255;
    res = r > 80 && r > g * 1.8 && r > b * 1.6;
  } else if (m) {
    r = parseInt(m[1], 16) * 17; g = parseInt(m[2], 16) * 17; b = parseInt(m[3], 16) * 17;
    res = r > 80 && r > g * 1.8 && r > b * 1.6;
  } else {
    const v = String(color).match(/\d+(\.\d+)?/g);
    if (!String(color).startsWith('rgb') || !v) res = (color === 'red' || color === 'darkred');
    else res = Number(v[0]) > 80 && Number(v[0]) > Number(v[1]) * 1.8 && Number(v[0]) > Number(v[2]) * 1.6;
  }
  if (_redCache.size < 120) _redCache.set(color, res);
  return res;
}

// Pega um decal do pool. Se a lista esta cheia, reaproveita NO LUGAR o que esta mais perto de sumir
// (sem shift() e sem mexer no pool: zero custo de memoria)
function takeDecal(arr, cap) {
  if (arr.length < cap) {
    const d = _decalPool.length > 0 ? _decalPool.pop() : makeDecal();
    arr.push(d);
    return d;
  }
  let idx = 0, min = arr[0].life;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i].life < min) { min = arr[i].life; idx = i; }
  }
  return arr[idx];
}

function addDecal(type, x, y, r, life, max, color = null, angle = 0) {
  const d = takeDecal(decals, isLowPerf ? 40 : 110);
  d.type = type; d.x = x; d.y = y; d.r = r;
  d.life = life; d.max = max; d.color = color; d.angle = angle;
  d.kind = 0; d.side = 1;
}

// Adiciona uma particula reutilizando objetos do pool (zero-GC)
function emitObj(x, y, vx, vy, gravity, drag, r, w, h, angle, spin, life, color, isOrganic, isWater, shape, phase, stain) {
  if (particles.length >= maxParticles()) return false;
  const p = _partPool.length > 0 ? _partPool.pop() : makePart();
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.gravity = gravity; p.drag = drag;
  p.r = r; p.w = w; p.h = h;
  p.angle = angle; p.spin = spin;
  p.life = life; p.maxLife = life;
  p.color = color; p.isOrganic = isOrganic; p.isWater = isWater; p.shape = shape;
  p.phase = phase; p.stain = stain;
  particles.push(p);
  return true;
}

// Particula "de efeito" com direcao e velocidade (substitui o antigo burst com closure: sem objeto temporario)
function spawn(shape, x, y, ang, sp, lift, grav, drag, r, life, color, w, h, spin) {
  return emitObj(
    x, y,
    Math.cos(ang) * sp, Math.sin(ang) * sp - lift,
    grav, drag,
    r, w, h,
    Math.random() * TAU, spin,
    life, color, false, false, shape,
    Math.random() * TAU, false
  );
}

// Particula parada (clarao, onda de choque). h = intensidade do clarao
function emitSimple(shape, x, y, r, life, color, h) {
  return emitObj(x, y, 0, 0, 0, 1, r, null, h === undefined ? null : h, 0, 0, life, color, false, false, shape, 0, false);
}

// Em baixo desempenho gera metade das particulas
const cnt = (n) => (isLowPerf ? Math.max(1, Math.ceil(n * 0.5)) : n);

// --- FUNCAO PRINCIPAL (mesma assinatura de antes) ---
export function createParticles(x, y, color, count = 6, speedMult = 1, forceAngle = null, isOrganic = false, isWater = false, shape = null) {
  if (particles.length >= maxParticles()) return;

  const reddish = isOrganic && isReddish(color);
  const total = cnt(count);
  for (let i = 0; i < total; i++) {
    const angle = (forceAngle !== null)
      ? forceAngle + (Math.random() - 0.5) * 1.15
      : Math.random() * TAU;
    const speed = rand(1.2, 4.8) * speedMult;
    const plain = !isOrganic && !isWater && !shape;

    if (!emitObj(
      x, y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed - (isOrganic ? rand(0, 1.5) : (isWater ? 0 : rand(0, 2))),
      (isOrganic || shape) ? 0.07 : (isWater ? 0 : 0.18),
      isWater ? 0.9 : 0.94,
      isWater ? rand(2, 5) : (isOrganic ? rand(1.5, 5) : rand(2.2, 5.2)),
      plain ? rand(3, 10) : null,
      plain ? rand(2, 5) : null,
      Math.random() * TAU,
      (isOrganic || isWater) ? 0 : (Math.random() - 0.5) * 0.35,
      isWater ? rand(28, 38) : (isOrganic ? rand(18, 30) : rand(22, 37)),
      color, isOrganic, isWater, shape,
      Math.random() * TAU,
      reddish && Math.random() < 0.55
    )) break;
  }

  // Extras que dao "peso" ao impacto (so com o desenhista ligado)
  if (!drawerActive) return;
  if (isWater) {
    addDecal('ripple', x, y, rand(14, 22), 36, 36);
  } else if (isOrganic) {
    if (reddish) {
      const n = cnt(2);
      for (let i = 0; i < n; i++) {
        const a = forceAngle !== null ? forceAngle : Math.random() * TAU;
        if (!spawn('mist', x, y, a, rand(0.2, 1), 0, 0, 0.95, rand(7, 13), rand(12, 20), color, null, null, 0)) break;
      }
    }
  } else if (!shape && count >= 4) {
    const n = cnt(2);
    for (let i = 0; i < n; i++) {
      if (!spawn('smoke', x, y, Math.random() * TAU, rand(0.3, 1), 0.2, 0, 0.95, rand(4, 8), rand(18, 28), '#b8ad9a', null, null, 0)) break;
    }
    // Clarao curtinho no ponto do impacto
    if (!isLowPerf && count >= 6) emitSimple('flash', x, y, 9, 4, '#ffffff', 0.6);
  }
}

// --- EFEITOS PRONTOS ---
export function createSparks(x, y, count = 10, color = '#ffd35a', dir = null) {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    const a = dir === null ? Math.random() * TAU : dir + rand(-0.6, 0.6);
    if (!spawn('spark', x, y, a, rand(3, 8), 0, 0.15, 0.92, rand(1, 2.2), rand(14, 28), color, null, null, 0)) break;
  }
}
export function createFire(x, y, count = 4, size = 1) {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    if (!spawn('flame', x + rand(-6, 6) * size, y + rand(-4, 4) * size, Math.random() * TAU, rand(0, 0.5), 0, -0.06, 0.95,
      rand(5, 10) * size, rand(18, 32), Math.random() < 0.5 ? '#ff7a18' : '#ffb627', null, null, 0)) break;
  }
  if (Math.random() < 0.35) {
    spawn('ember', x, y, Math.random() * TAU, rand(0.3, 1.2), 1, -0.015, 0.98, rand(1, 2.2), rand(35, 70), '#ffcf5c', null, null, 0);
  }
}
export function createSmoke(x, y, count = 3, color = '#555555', size = 1) {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    if (!spawn('smoke', x + rand(-5, 5), y, Math.random() * TAU, rand(0.1, 0.7), 0.5, -0.012, 0.97,
      rand(7, 13) * size, rand(45, 80), color, null, null, 0)) break;
  }
}
export function createDust(x, y, count = 4, color = '#b9a27a') {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    if (!spawn('smoke', x, y, Math.random() * TAU, rand(0.3, 1.4), 0, 0, 0.9, rand(3, 7), rand(18, 32), color, null, null, 0)) break;
  }
}
export function createWoodChips(x, y, count = 8, dir = null) {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    const a = dir === null ? Math.random() * TAU : dir + rand(-0.8, 0.8);
    if (!spawn('chip', x, y, a, rand(1.5, 4.5), 1.5, 0.2, 0.95, 3, rand(25, 45),
      WOOD_COLS[Math.random() * 3 | 0], rand(5, 12), rand(2, 4), rand(-0.3, 0.3))) break;
  }
  createDust(x, y, 2, '#c9a77a');
}
export function createStoneChips(x, y, count = 8, color = '#9a9da3') {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    if (!spawn('rock', x, y, Math.random() * TAU, rand(1.5, 4.5), 1.5, 0.22, 0.95, rand(2, 5), rand(24, 42), color, null, null, rand(-0.25, 0.25))) break;
  }
  createSparks(x, y, 3);
  createDust(x, y, 2, '#a8a8a8');
}
export function createLeaves(x, y, count = 8, color = '#5fa83a') {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    if (!spawn('leaf', x + rand(-12, 12), y + rand(-12, 12), Math.random() * TAU, rand(0.5, 2.5), 0.8, 0.035, 0.94,
      rand(3.5, 6), rand(50, 90), color, null, null, rand(-0.09, 0.09))) break;
  }
}

// --- EFEITOS NOVOS ---

// Onda de choque em anel (clique, pouso, explosao). Gasta 1 particula.
export function createShock(x, y, raio = 24, color = '#ffffff', life = 14) {
  if (!drawerActive) return;
  emitSimple('shock', x, y, raio, life, color);
}

// Picareta/ferramenta batendo em pedra ou metal: clarao + leque de faiscas quentes + lascas
// dir = direcao em que as faiscas devem sair (ex.: de volta para o jogador). power ~ 0.5 a 2.
export function createPickaxeSparks(x, y, dir = null, power = 1) {
  if (drawerActive) {
    emitSimple('flash', x, y, 15 * power, 5, '#fff3c0', 1.1);
    emitSimple('shock', x, y, 12 * power, 8, '#ffe9a8');
  }
  const n = cnt(Math.ceil(8 * power));
  for (let i = 0; i < n; i++) {
    const a = dir === null ? Math.random() * TAU : dir + rand(-0.9, 0.9);
    if (!spawn('spark', x, y, a, rand(3, 9), 0, 0.15, 0.92, rand(1, 2.4), rand(14, 30), HOT[Math.random() * 4 | 0], null, null, 0)) break;
  }
  if (!isLowPerf) createStoneChips(x, y, Math.ceil(2 * power));
}

// Fogueira: chame uma vez por frame para cada fogueira visivel. Cuida sozinha de chamas, brasas, faiscas, fumaca e luz.
export function createCampfire(x, y, size = 1) {
  const nf = isLowPerf ? 1 : 2;
  for (let i = 0; i < nf; i++) {
    if (!spawn('flame', x + rand(-6, 6) * size, y + rand(-3, 3) * size, Math.random() * TAU, rand(0, 0.5), 0, -0.06, 0.95,
      rand(5, 10) * size, rand(18, 32), Math.random() < 0.5 ? '#ff7a18' : '#ffb627', null, null, 0)) break;
  }
  if (Math.random() < 0.12) {
    spawn('ember', x + rand(-5, 5) * size, y, Math.random() * TAU, rand(0.3, 1.2), 1, -0.015, 0.98, rand(1, 2.2), rand(35, 70), '#ffcf5c', null, null, 0);
  }
  if (Math.random() < 0.07) createSparks(x, y - 4 * size, 2, HOT[1 + (Math.random() * 3 | 0)], -Math.PI / 2);
  if (Math.random() < (isLowPerf ? 0.08 : 0.16)) createSmoke(x, y - 10 * size, 1, '#4a4642', size);
  if (!isLowPerf && drawerActive) emitSimple('flash', x, y, rand(40, 50) * size, 3, '#ff8a1f', 0.28);
}

// Impacto generico mais vivo. kind: 'flesh', 'wood', 'stone', 'metal', 'dirt', 'water' (outro = poeira cinza)
export function createImpact(x, y, kind = 'dust', dir = null, power = 1) {
  switch (kind) {
    case 'flesh':
      createParticles(x, y, '#b3121b', Math.ceil(7 * power), 1.1 * power, dir, true);
      break;
    case 'wood':
      createWoodChips(x, y, Math.ceil(6 * power), dir);
      break;
    case 'stone':
      createStoneChips(x, y, Math.ceil(6 * power));
      createShock(x, y, 12 * power, '#d8d8d8', 8);
      break;
    case 'metal':
      createPickaxeSparks(x, y, dir, power);
      break;
    case 'dirt':
      createDust(x, y, Math.ceil(4 * power), '#8a6d4b');
      createStoneChips(x, y, Math.ceil(3 * power), '#6b5238');
      break;
    case 'water':
      createSplash(x, y, power);
      break;
    default:
      createParticles(x, y, '#d8d2c4', Math.ceil(5 * power), power, dir);
  }
}

// Respingo de agua: gotas, onda no chao, anel e bolhas
export function createSplash(x, y, size = 1) {
  createParticles(x, y, '#cfeeff', Math.ceil(8 * size), 1.2 * size, null, false, true);
  if (!drawerActive) return;
  emitSimple('shock', x, y, 18 * size, 18, '#e3f6ff');
  if (!isLowPerf) createBubbles(x, y, 2);
}

// Bolhas subindo
export function createBubbles(x, y, count = 4, color = '#bfe8ff') {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    if (!spawn('bubble', x + rand(-5, 5), y + rand(-3, 3), Math.random() * TAU, rand(0.1, 0.5), 0.6, -0.02, 0.97,
      rand(2, 4.5), rand(30, 55), color, null, null, 0)) break;
  }
}

// Brilhos de estrela/diamante (coleta de item, cura, subir de nivel)
export function createSparkles(x, y, count = 8, color = '#ffe27a') {
  const n = cnt(count);
  for (let i = 0; i < n; i++) {
    if (!spawn((i & 1) ? 'star' : 'diamond', x, y, Math.random() * TAU, rand(0.6, 2.4), 0.5, 0.03, 0.94,
      rand(2, 4.5), rand(28, 50), color, null, null, rand(-0.15, 0.15))) break;
  }
}

// Cartucho de arma sendo ejetado para o lado (dir = direcao do tiro)
export function createShellCasing(x, y, dir = 0) {
  if (isLowPerf && Math.random() < 0.5) return;
  spawn('casing', x, y, dir + Math.PI / 2 + rand(-0.3, 0.3), rand(1.8, 3), 1.4, 0.18, 0.9, 2.2, rand(35, 55), '#d9ac3c', 5, 2.2, rand(-0.5, 0.5));
}

// Respingo de lama: gotas escuras e mancha no chao
export function createMudSplat(x, y, count = 6) {
  createParticles(x, y, '#4a3626', Math.ceil(count), 0.9, null, true);
  if (drawerActive) addDecal('stain', x, y, rand(3, 6), 420, 420, '#3a2a1c', Math.random() * TAU);
}

// --- PEGADAS ---
// kind: 'sand', 'snow' ou 'mud'. side: 1 ou -1 (pe direito/esquerdo). size: escala (1 = jogador).
export function createFootprint(x, y, angle, kind = 'sand', side = 1, size = 1) {
  if (!drawerActive) return;
  const f = takeDecal(footprints, isLowPerf ? 24 : 70);
  const k = kind === 'snow' ? 1 : (kind === 'mud' ? 2 : 0);
  const vida = k === 1 ? 1100 : (k === 2 ? 900 : 700);
  f.type = 'foot'; f.x = x; f.y = y; f.r = size;
  f.life = vida; f.max = vida; f.color = null; f.angle = angle;
  f.kind = k; f.side = side;
  if (isLowPerf) return;
  // Pequeno efeito de terra levantada a cada passo
  if (k === 2) { if (Math.random() < 0.5) createDust(x, y, 1, '#4a3626'); }
  else if (k === 1) { if (Math.random() < 0.5) createDust(x, y, 1, '#eef5fb'); }
  else if (Math.random() < 0.35) createDust(x, y, 1, '#c9b48a');
}

// Chame uma vez por frame para qualquer entidade que anda. Deixa pegada a cada "stride" pixels,
// alternando os pes. Guarda o estado no proprio objeto (nenhuma alocacao).
// angle = null usa a direcao real do movimento.
export function trackSteps(o, x, y, angle = null, kind = 'sand', stride = 24, size = 1) {
  if (o._stX === undefined) { o._stX = x; o._stY = y; o._stSide = 1; return; }
  const dx = x - o._stX, dy = y - o._stY;
  const d2 = dx * dx + dy * dy;
  const alvo = isLowPerf ? stride * 1.4 : stride;
  if (d2 < alvo * alvo) return;
  o._stX = x; o._stY = y;
  if (d2 > 160 * 160) return; // teleporte/respawn: so reinicia a referencia
  o._stSide = -o._stSide;
  createFootprint(x, y, angle === null ? Math.atan2(dy, dx) : angle, kind, o._stSide, size);
}

// Estatisticas dos pools (objeto reutilizado, para um HUD de debug)
const _stats = { particles: 0, decals: 0, footprints: 0, partPool: 0, decalPool: 0 };
export function particleStats() {
  _stats.particles = particles.length;
  _stats.decals = decals.length;
  _stats.footprints = footprints.length;
  _stats.partPool = _partPool.length;
  _stats.decalPool = _decalPool.length;
  return _stats;
}

// --- ATUALIZACAO ---
// dt = quantos "frames de 60fps" passaram. Sem argumento, e calculado sozinho.
export function updateParticles(dt) {
  if (dt === undefined) {
    const t = performance.now();
    dt = lastTime ? Math.min(3, (t - lastTime) / 16.667) : 1;
    lastTime = t;
  }
  let alive = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.maxLife) p.maxLife = p.life; // particulas criadas por outros arquivos
    p.life -= dt;
    if (p.life <= 0) {
      if (p.stain) addDecal('stain', p.x, p.y, p.r * rand(1.1, 2), 600, 600, p.color, Math.atan2(p.vy, p.vx));
      if (_partPool.length < POOL_PART_MAX) _partPool.push(p);
      continue;
    }
    const baseDrag = p.drag ?? 0.95;
    const drag = dt === 1 ? baseDrag : Math.pow(baseDrag, dt);
    p.vx *= drag;
    p.vy = p.vy * drag + (p.gravity || 0) * dt;
    if (p.shape === 'leaf' || p.shape === 'ember') p.vx += Math.sin(p.life * 0.12 + p.phase) * 0.08 * dt;
    else if (p.shape === 'flame') p.vx += Math.sin(p.life * 0.25 + p.phase) * 0.05 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.spin) p.angle += p.spin * dt;
    particles[alive++] = p; // compacta sem trocar o array
  }
  particles.length = alive;

  let kept = 0;
  for (let i = 0; i < decals.length; i++) {
    decals[i].life -= dt;
    if (decals[i].life > 0) decals[kept++] = decals[i];
    else if (_decalPool.length < POOL_DECAL_MAX) _decalPool.push(decals[i]);
  }
  decals.length = kept;

  kept = 0;
  for (let i = 0; i < footprints.length; i++) {
    footprints[i].life -= dt;
    if (footprints[i].life > 0) footprints[kept++] = footprints[i];
    else if (_decalPool.length < POOL_DECAL_MAX) _decalPool.push(footprints[i]);
  }
  footprints.length = kept;
}

export function clearParticles() {
  for (let i = 0; i < particles.length && _partPool.length < POOL_PART_MAX; i++) _partPool.push(particles[i]);
  for (let i = 0; i < decals.length && _decalPool.length < POOL_DECAL_MAX; i++) _decalPool.push(decals[i]);
  for (let i = 0; i < footprints.length && _decalPool.length < POOL_DECAL_MAX; i++) _decalPool.push(footprints[i]);
  particles.length = 0;
  decals.length = 0;
  footprints.length = 0;
  lastTime = 0;
}

// --- DESENHO NO CHAO (chamar ANTES de desenhar jogadores e zumbis) ---
export function drawGroundEffects() {
  const zoom = getWorldZoom(ctx.canvas.width, ctx.canvas.height);
  const cx = camX(), cy = camY(), cw = ctx.canvas.width / zoom, ch = ctx.canvas.height / zoom;
  ctx.save();

  // Pegadas ficam por baixo das outras marcas
  const lowQ = isLowPerf;
  for (let i = 0; i < footprints.length; i++) {
    const f = footprints[i];
    const x = f.x - cx, y = f.y - cy;
    if (x < -30 || x > cw + 30 || y < -30 || y > ch + 30) continue;
    const t = f.life / f.max;
    const k = f.kind;
    const alfa = (k === 1 ? 0.42 : (k === 2 ? 0.5 : 0.34)) * Math.min(1, t * 3);
    const ca = Math.cos(f.angle), sa = Math.sin(f.angle), s = f.r;
    // Pe deslocado para o lado (perpendicular a direcao do passo)
    const px = x - sa * f.side * 3.6, py = y + ca * f.side * 3.6;
    ctx.globalAlpha = alfa;
    ctx.fillStyle = k === 1 ? FOOT_SNOW : (k === 2 ? FOOT_MUD : FOOT_SAND);
    ctx.beginPath();
    ctx.ellipse(px + ca * 2.2 * s, py + sa * 2.2 * s, 4.2 * s, 2.5 * s, f.angle, 0, TAU); // sola
    const hx = px - ca * 3.2 * s, hy = py - sa * 3.2 * s, hr = 2.3 * s;
    ctx.moveTo(hx + ca * hr, hy + sa * hr);
    ctx.ellipse(hx, hy, hr, 2.0 * s, f.angle, 0, TAU); // calcanhar
    ctx.fill();
    if (!lowQ) {
      // Borda clara que sugere o relevo da pegada
      ctx.strokeStyle = k === 1 ? '#ffffff' : (k === 2 ? '#6b5238' : '#d8c59a');
      ctx.globalAlpha = alfa * 0.45;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    const x = d.x - cx, y = d.y - cy;
    if (x < -150 || x > cw + 150 || y < -150 || y > ch + 150) continue;
    const t = d.life / d.max;
    if (d.type === 'stain') {
      ctx.globalAlpha = 0.5 * Math.min(1, t * 3);
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.ellipse(x, y, d.r * 1.5, d.r * 0.8, d.angle, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + Math.cos(d.angle) * d.r * 2.2, y + Math.sin(d.angle) * d.r * 2.2, d.r * 0.35, 0, TAU); ctx.fill();
    } else if (d.type === 'ripple') {
      ctx.strokeStyle = '#e3f6ff';
      for (let k = 0; k < 2; k++) {
        const prog = 1 - t - k * 0.25;
        if (prog <= 0) continue;
        ctx.globalAlpha = 0.7 * t;
        ctx.lineWidth = 1 + 1.5 * t;
        ctx.beginPath(); ctx.ellipse(x, y, d.r * prog * 1.6, d.r * prog, 0, 0, TAU); ctx.stroke();
      }
    } else {
      blot('#120b06', x, y, d.r, 0.65 * Math.min(1, t * 3));
    }
  }
  ctx.restore();
}

// --- DESENHO DAS PARTICULAS ---
export function drawParticles() {
  drawerActive = true;
  const zoom = getWorldZoom(ctx.canvas.width, ctx.canvas.height);
  const cx = camX(), cy = camY(), cw = ctx.canvas.width / zoom, ch = ctx.canvas.height / zoom;
  _glowing.length = 0;
  ctx.save();

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const x = p.x - cx, y = p.y - cy;
    if (x < -60 || x > cw + 60 || y < -60 || y > ch + 60) continue;
    const t = Math.max(0, Math.min(1, p.life / (p.maxLife || p.life || 1))); // 1 = nova
    if (p.shape === 'spark' || p.shape === 'flame' || p.shape === 'ember' || p.shape === 'flash') { _glowing.push(p); continue; }
    const fade = Math.min(1, t * 2.5);

    if (p.shape === 'smoke') { blot(p.color, x, y, p.r * (2.2 - t * 1.2), 0.7 * t); continue; }
    if (p.shape === 'mist') { blot(p.color, x, y, p.r * (1.8 - t * 0.8), 0.45 * t); continue; }
    if (p.shape === 'shock') {
      // Onda de choque: anel que abre rapido e afina ao sumir
      ctx.globalAlpha = 0.65 * t;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1 + 2.5 * t;
      ctx.beginPath(); ctx.arc(x, y, p.r * (0.2 + 0.8 * (1 - t)), 0, TAU); ctx.stroke();
      continue;
    }
    if (p.shape === 'bubble') {
      ctx.globalAlpha = fade * 0.25;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = fade * 0.72;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - p.r * 0.32, y - p.r * 0.32, Math.max(0.8, p.r * 0.22), 0, TAU); ctx.fill();
      continue;
    }
    if (p.shape === 'ring') {
      ctx.globalAlpha = fade;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, p.r * 1.35, 0, TAU); ctx.stroke();
      continue;
    }

    ctx.globalAlpha = fade;
    ctx.fillStyle = p.color;

    if (p.isWater || p.isOrganic) {
      // Gota esticada na direcao do movimento, com reflexo
      const v = Math.hypot(p.vx, p.vy);
      const r = Math.max(0.5, p.r * (0.45 + 0.55 * t));
      const a = Math.atan2(p.vy, p.vx);
      ctx.beginPath(); ctx.ellipse(x, y, r * (1 + Math.min(1.2, v * 0.22)), r * 0.85, a, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = fade * (p.isWater ? 0.8 : 0.3);
      ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.28, 0, TAU); ctx.fill();
      continue;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.angle || 0);
    if (p.shape === 'leaf') {
      const r = p.r, flip = 0.25 + 0.75 * Math.abs(Math.cos(p.life * 0.1 + p.phase));
      ctx.scale(1, flip);
      ctx.beginPath(); ctx.moveTo(-r * 1.4, 0);
      ctx.quadraticCurveTo(0, -r, r * 1.4, 0);
      ctx.quadraticCurveTo(0, r, -r * 1.4, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.lineTo(r, 0); ctx.stroke();
    } else if (p.shape === 'diamond') {
      const s = p.r * 1.45;
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.75, 0);
      ctx.closePath(); ctx.fill();
    } else if (p.shape === 'star') {
      const s = p.r * 1.6;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (Math.PI / 2) * k;
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * (s * 0.35), Math.sin(a + Math.PI / 4) * (s * 0.35));
      }
      ctx.closePath(); ctx.fill();
    } else if (p.w) {
      // Lasca com contorno e face iluminada
      const k = 0.5 + 0.5 * t, w = p.w * k, h = p.h * k;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(-w / 2, -h / 2, w, h * 0.4);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    } else {
      // Pedrinha facetada (tambem usada para formatos nao reconhecidos)
      const r = Math.max(0.5, p.r * (0.5 + 0.5 * t));
      ctx.beginPath(); ctx.moveTo(r * 1.2, 0); ctx.lineTo(r * 0.2, r); ctx.lineTo(-r, r * 0.4);
      ctx.lineTo(-r * 0.7, -r * 0.8); ctx.lineTo(r * 0.4, -r * 0.9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  // Luz somada: faiscas, chamas, brasas e claroes (aparecem muito bem a noite)
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < _glowing.length; i++) {
    const p = _glowing[i];
    const x = p.x - cx, y = p.y - cy;
    const t = Math.max(0, Math.min(1, p.life / (p.maxLife || p.life || 1)));
    if (p.shape === 'flame') {
      blot(p.color, x, y, p.r * (0.5 + t), 0.55 * t);
      if (t > 0.55) blot('#ffe27a', x, y, p.r * t * 0.6, 0.6 * t);
    } else if (p.shape === 'spark') {
      if (!isLowPerf) blot(p.color, x, y, p.r * 5, 0.35 * t);
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.strokeStyle = p.color; ctx.lineWidth = p.r;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 2.2, y - p.vy * 2.2); ctx.stroke();
      // Nucleo branco-quente enquanto a faisca e nova
      if (!isLowPerf && t > 0.5) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = p.r * 0.45;
        ctx.stroke();
      }
    } else if (p.shape === 'flash') {
      blot(p.color, x, y, p.r * (0.7 + 0.6 * (1 - t)), (p.h || 1) * 0.9 * t);
    } else {
      const blink = 0.65 + 0.35 * Math.sin(p.life * 0.5 + p.phase);
      blot(p.color, x, y, p.r * 4, 0.6 * t * blink);
      blot('#fff2b0', x, y, p.r * 1.5, t * blink);
    }
  }
  _glowing.length = 0;
  ctx.restore();
}

// Disparado uma unica vez quando uma explosao aparece
function onNewExplosion(e) {
  addDecal('scorch', e.x, e.y, e.r * 0.85, 900, 900);
  createSparks(e.x, e.y, 22);
  createStoneChips(e.x, e.y, 10, '#4a3a2c');
  createSmoke(e.x, e.y, 9, '#3b3532', Math.max(1, e.r / 70));
  createFire(e.x, e.y, 10, Math.max(1, e.r / 80));
  emitSimple('shock', e.x, e.y, e.r * 1.2, 18, '#ffe696');
  emitSimple('flash', e.x, e.y, e.r * 1.1, 8, '#fff2b0', 1);
}

export function drawExplosoes() {
  const zoom = getWorldZoom(ctx.canvas.width, ctx.canvas.height);
  const cx = camX();
  const cy = camY();
  const cw = ctx.canvas.width / zoom;
  const ch = ctx.canvas.height / zoom;
  const now = Date.now();

  for (let i = 0; i < state.explosions.length; i++) {
    const e = state.explosions[i];
    const sx = e.x - cx, sy = e.y - cy;
    if (sx < -e.r * 1.5 || sx > cw + e.r * 1.5 || sy < -e.r * 1.5 || sy > ch + e.r * 1.5) continue;

    if (drawerActive && !e._fxSpawned) {
      e._fxSpawned = true;
      onNewExplosion(e);
    }

    const maxLife = e.max || e.life || 25;
    if (!e.max) e.max = maxLife;
    const p = Math.max(0, Math.min(1, 1 - e.life / maxLife));
    const fade = 1 - p;
    const ease = 1 - fade * fade * fade; // abre rapido e desacelera
    const seed = Math.abs(e.x * 0.137 + e.y * 0.291);
    ctx.save();

    // Fumaca escura em volta
    const lobes = isLowPerf ? 5 : 9;
    for (let k = 0; k < lobes; k++) {
      const a = seed + k * TAU / lobes;
      const d = e.r * ease * (0.45 + 0.25 * Math.sin(seed + k * 2.3));
      blot('#2e2724', sx + Math.cos(a) * d, sy + Math.sin(a) * d - p * 18, e.r * (0.22 + 0.25 * p), 0.7 * Math.min(1, p * 3) * fade);
    }

    ctx.globalCompositeOperation = 'lighter';
    // Clarao que ilumina o redor
    blot('#ff8a1f', sx, sy, e.r * 1.5, 0.55 * fade * fade);
    // Bolas de fogo irregulares
    for (let k = 0; k < lobes; k++) {
      const a = seed * 1.7 + k * 2.4;
      const d = e.r * ease * 0.5 * ((k % 3) / 3 + 0.3);
      blot(k % 2 ? '#ff5a0a' : '#ffa51f', sx + Math.cos(a) * d, sy + Math.sin(a) * d, e.r * (0.25 + 0.18 * ease), 0.85 * fade);
    }
    blot('#fff6cf', sx, sy, e.r * (0.35 + 0.35 * ease), fade * fade);

    // Rajadas de estilhacos
    ctx.strokeStyle = '#ffd56b';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.5, 3 * fade);
    ctx.globalAlpha = fade;
    ctx.beginPath();
    for (let k = 0; k < (isLowPerf ? 7 : 14); k++) {
      const a = seed + k * 2.399;
      const d = e.r * ease * (0.8 + 0.5 * Math.abs(Math.sin(seed * 3 + k)));
      ctx.moveTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d);
      ctx.lineTo(sx + Math.cos(a) * (d - e.r * 0.25 * fade), sy + Math.sin(a) * (d - e.r * 0.25 * fade));
    }
    ctx.stroke();

    // Onda de choque externa e anel interno
    ctx.strokeStyle = '#ffe696';
    ctx.globalAlpha = 0.85 * fade * fade;
    ctx.lineWidth = Math.max(1, 9 * fade);
    ctx.beginPath(); ctx.arc(sx, sy, e.r * (0.2 + 0.95 * ease), 0, TAU); ctx.stroke();
    if (p < 0.7) {
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = (1 - p / 0.7) * 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, e.r * 0.6 * ease, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  for (let i = 0; i < state.toxicClouds.length; i++) {
    const tc = state.toxicClouds[i];
    const sx = tc.x - cx, sy = tc.y - cy;
    if (sx < -tc.r * 1.5 || sx > cw + tc.r * 1.5 || sy < -tc.r * 1.5 || sy > ch + tc.r * 1.5) continue;

    const alpha = Math.max(0.12, Math.min(0.88, tc.life / 45));
    const rad = Math.max(10, tc.r + Math.sin(now * 0.006 + i) * 5);
    ctx.save();

    // Corpo do gas
    blot('#5cc414', sx, sy, rad * 1.15, 0.5 * alpha);
    // Bolsoes girando em sentidos opostos
    const puffs = isLowPerf ? 3 : 8;
    for (let k = 0; k < puffs; k++) {
      const ang = now * 0.0006 * (k % 2 ? -1 : 1) + k * TAU / puffs + i;
      const d = rad * (0.4 + 0.15 * Math.sin(now * 0.002 + k * 1.9));
      blot(k % 3 ? '#8ee62a' : '#3f8f12', sx + Math.cos(ang) * d, sy + Math.sin(ang) * d, rad * 0.48, 0.4 * alpha);
    }
    // Bolhas subindo e estourando
    const bubbles = isLowPerf ? 4 : 10;
    ctx.strokeStyle = '#d4ff8a';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < bubbles; k++) {
      const cycle = (now * 0.00055 + k * 0.618 + i) % 1;
      const a = k * 2.399 + i;
      const d = rad * 0.75 * Math.sqrt((k + 0.5) / bubbles);
      ctx.globalAlpha = alpha * Math.sin(cycle * Math.PI) * 0.85;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d - cycle * 28, 1.5 + cycle * 3.5, 0, TAU); ctx.stroke();
    }
    // Borda tracejada girando (mostra a area de perigo)
    ctx.globalAlpha = 0.45 * alpha;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = -now * 0.015;
    ctx.beginPath(); ctx.arc(sx, sy, rad * 0.96, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}
