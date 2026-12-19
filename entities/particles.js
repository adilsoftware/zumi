// ✨ PARTÍCULAS E EXPLOSÕES

import { ctx, isLowPerf, particles, state } from '../core/state.js';
import { camX, camY } from './player.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const maxParticles = () => (isLowPerf ? 450 : 900);

// Marcas no chao (sangue, ondas na agua, queimado de explosao)
const decals = [];
const _partPool = [];
const _decalPool = [];
let lastTime = 0;
let drawerActive = false; // vira true quando drawParticles() esta ligado no render

// --- SPRITES SUAVES EM CACHE (brilho e fumaça sem criar gradiente a cada frame) ---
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

function addDecal(type, x, y, r, life, max, color = null, angle = 0) {
  const maxDecals = isLowPerf ? 40 : 110;
  if (decals.length >= maxDecals) {
    const velho = decals.shift();
    if (_decalPool.length < 120) _decalPool.push(velho);
  }
  const d = _decalPool.length > 0 ? _decalPool.pop() : {};
  d.type = type; d.x = x; d.y = y; d.r = r;
  d.life = life; d.max = max; d.color = color; d.angle = angle;
  decals.push(d);
}

// Adiciona uma particula reutilizando objetos do pool (zero-GC)
function emitObj(x, y, vx, vy, gravity, drag, r, w, h, angle, spin, life, color, isOrganic, isWater, shape, phase, stain) {
  if (particles.length >= maxParticles()) return false;
  const p = _partPool.length > 0 ? _partPool.pop() : {};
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

// Cria um grupo de particulas de um tipo especial
function burst(shape, x, y, count, make) {
  const total = isLowPerf ? Math.max(1, Math.ceil(count * 0.5)) : count;
  for (let i = 0; i < total; i++) {
    const o = make();
    const a = o.dir ?? Math.random() * TAU;
    const sp = o.speed ?? 1;
    if (!emitObj(
      x + (o.ox || 0), y + (o.oy || 0),
      Math.cos(a) * sp, Math.sin(a) * sp - (o.lift || 0),
      o.gravity || 0, o.drag ?? 0.95,
      o.r, o.w ?? null, o.h ?? null,
      Math.random() * TAU, o.spin ?? 0,
      o.life, o.color, false, false, shape,
      Math.random() * TAU, false
    )) break;
  }
}

// --- FUNCAO PRINCIPAL (mesma assinatura de antes) ---
export function createParticles(x, y, color, count = 6, speedMult = 1, forceAngle = null, isOrganic = false, isWater = false, shape = null) {
  if (particles.length >= maxParticles()) return;

  const reddish = isOrganic && isReddish(color);
  const total = isLowPerf ? Math.max(1, Math.ceil(count * 0.5)) : count;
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
    if (reddish) burst('mist', x, y, 2, () => ({ color, r: rand(7, 13), life: rand(12, 20), speed: rand(0.2, 1), dir: forceAngle ?? undefined }));
  } else if (!shape && count >= 4) {
    burst('smoke', x, y, 2, () => ({ color: '#b8ad9a', r: rand(4, 8), life: rand(18, 28), speed: rand(0.3, 1), lift: 0.2 }));
  }
}

// --- EFEITOS PRONTOS ---
export function createSparks(x, y, count = 10, color = '#ffd35a', dir = null) {
  burst('spark', x, y, count, () => ({ color, r: rand(1, 2.2), life: rand(14, 28), speed: rand(3, 8), gravity: 0.15, drag: 0.92, dir: dir === null ? undefined : dir + rand(-0.6, 0.6) }));
}
export function createFire(x, y, count = 4, size = 1) {
  burst('flame', x, y, count, () => ({ color: Math.random() < 0.5 ? '#ff7a18' : '#ffb627', ox: rand(-6, 6) * size, oy: rand(-4, 4) * size, r: rand(5, 10) * size, life: rand(18, 32), speed: rand(0, 0.5), gravity: -0.06 }));
  if (Math.random() < 0.35) burst('ember', x, y, 1, () => ({ color: '#ffcf5c', r: rand(1, 2.2), life: rand(35, 70), speed: rand(0.3, 1.2), lift: 1, gravity: -0.015, drag: 0.98 }));
}
export function createSmoke(x, y, count = 3, color = '#555555', size = 1) {
  burst('smoke', x, y, count, () => ({ color, ox: rand(-5, 5), r: rand(7, 13) * size, life: rand(45, 80), speed: rand(0.1, 0.7), lift: 0.5, gravity: -0.012, drag: 0.97 }));
}
export function createDust(x, y, count = 4, color = '#b9a27a') {
  burst('smoke', x, y, count, () => ({ color, r: rand(3, 7), life: rand(18, 32), speed: rand(0.3, 1.4), drag: 0.9 }));
}
export function createWoodChips(x, y, count = 8, dir = null) {
  burst('chip', x, y, count, () => ({ color: ['#8d5a2b', '#a9713b', '#c99a62'][Math.random() * 3 | 0], w: rand(5, 12), h: rand(2, 4), r: 3, life: rand(25, 45), speed: rand(1.5, 4.5), lift: 1.5, gravity: 0.2, spin: rand(-0.3, 0.3), dir: dir === null ? undefined : dir + rand(-0.8, 0.8) }));
  createDust(x, y, 2, '#c9a77a');
}
export function createStoneChips(x, y, count = 8, color = '#9a9da3') {
  burst('rock', x, y, count, () => ({ color, r: rand(2, 5), life: rand(24, 42), speed: rand(1.5, 4.5), lift: 1.5, gravity: 0.22, spin: rand(-0.25, 0.25) }));
  createSparks(x, y, 3);
  createDust(x, y, 2, '#a8a8a8');
}
export function createLeaves(x, y, count = 8, color = '#5fa83a') {
  burst('leaf', x, y, count, () => ({ color, ox: rand(-12, 12), oy: rand(-12, 12), r: rand(3.5, 6), life: rand(50, 90), speed: rand(0.5, 2.5), lift: 0.8, gravity: 0.035, drag: 0.94, spin: rand(-0.09, 0.09) }));
}

// --- ATUALIZAÇÃO ---
// dt = quantos "frames de 60fps" passaram. Sem argumento, é calculado sozinho.
export function updateParticles(dt) {
  if (dt === undefined) {
    const t = performance.now();
    dt = lastTime ? Math.min(3, (t - lastTime) / 16.667) : 1;
    lastTime = t;
  }
  let alive = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.maxLife) p.maxLife = p.life; // partículas criadas por outros arquivos
    p.life -= dt;
    if (p.life <= 0) {
      if (p.stain) addDecal('stain', p.x, p.y, p.r * rand(1.1, 2), 600, 600, p.color, Math.atan2(p.vy, p.vx));
      if (_partPool.length < 900) _partPool.push(p);
      continue;
    }
    const baseDrag = p.drag ?? 0.95;
    const drag = dt === 1 ? baseDrag : Math.pow(baseDrag, dt);
    p.vx *= drag;
    p.vy = p.vy * drag + (p.gravity || 0) * dt;
    if (p.shape === 'leaf' || p.shape === 'ember') p.vx += Math.sin(p.life * 0.12 + p.phase) * 0.08 * dt;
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
    else if (_decalPool.length < 120) _decalPool.push(decals[i]);
  }
  decals.length = kept;
}

export function clearParticles() {
  for (let i = 0; i < particles.length && _partPool.length < 900; i++) _partPool.push(particles[i]);
  for (let i = 0; i < decals.length && _decalPool.length < 120; i++) _decalPool.push(decals[i]);
  particles.length = 0;
  decals.length = 0;
  lastTime = 0;
}

// --- DESENHO NO CHÃO (chamar ANTES de desenhar jogadores e zumbis) ---
export function drawGroundEffects() {
  const cx = camX(), cy = camY(), cw = ctx.canvas.width, ch = ctx.canvas.height;
  ctx.save();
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

// --- DESENHO DAS PARTÍCULAS ---
export function drawParticles() {
  drawerActive = true;
  const cx = camX(), cy = camY(), cw = ctx.canvas.width, ch = ctx.canvas.height;
  _glowing.length = 0;
  ctx.save();

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const x = p.x - cx, y = p.y - cy;
    if (x < -60 || x > cw + 60 || y < -60 || y > ch + 60) continue;
    const t = Math.max(0, Math.min(1, p.life / (p.maxLife || p.life || 1))); // 1 = nova
    if (p.shape === 'spark' || p.shape === 'flame' || p.shape === 'ember') { _glowing.push(p); continue; }
    const fade = Math.min(1, t * 2.5);

    if (p.shape === 'smoke') { blot(p.color, x, y, p.r * (2.2 - t * 1.2), 0.7 * t); continue; }
    if (p.shape === 'mist') { blot(p.color, x, y, p.r * (1.8 - t * 0.8), 0.45 * t); continue; }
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
      // Gota esticada na direção do movimento, com reflexo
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
      // Pedrinha facetada (também usada para formatos não reconhecidos)
      const r = Math.max(0.5, p.r * (0.5 + 0.5 * t));
      ctx.beginPath(); ctx.moveTo(r * 1.2, 0); ctx.lineTo(r * 0.2, r); ctx.lineTo(-r, r * 0.4);
      ctx.lineTo(-r * 0.7, -r * 0.8); ctx.lineTo(r * 0.4, -r * 0.9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  // Luz somada: faíscas, chamas e brasas (aparecem muito bem à noite)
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
}

export function drawExplosoes() {
  const cx = camX();
  const cy = camY();
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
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
    const ease = 1 - fade * fade * fade; // abre rápido e desacelera
    const seed = Math.abs(e.x * 0.137 + e.y * 0.291);
    ctx.save();

    // Fumaça escura em volta
    const lobes = isLowPerf ? 5 : 9;
    for (let k = 0; k < lobes; k++) {
      const a = seed + k * TAU / lobes;
      const d = e.r * ease * (0.45 + 0.25 * Math.sin(seed + k * 2.3));
      blot('#2e2724', sx + Math.cos(a) * d, sy + Math.sin(a) * d - p * 18, e.r * (0.22 + 0.25 * p), 0.7 * Math.min(1, p * 3) * fade);
    }

    ctx.globalCompositeOperation = 'lighter';
    // Clarão que ilumina o redor
    blot('#ff8a1f', sx, sy, e.r * 1.5, 0.55 * fade * fade);
    // Bolas de fogo irregulares
    for (let k = 0; k < lobes; k++) {
      const a = seed * 1.7 + k * 2.4;
      const d = e.r * ease * 0.5 * ((k % 3) / 3 + 0.3);
      blot(k % 2 ? '#ff5a0a' : '#ffa51f', sx + Math.cos(a) * d, sy + Math.sin(a) * d, e.r * (0.25 + 0.18 * ease), 0.85 * fade);
    }
    blot('#fff6cf', sx, sy, e.r * (0.35 + 0.35 * ease), fade * fade);

    // Rajadas de estilhaços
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

    // Corpo do gás
    blot('#5cc414', sx, sy, rad * 1.15, 0.5 * alpha);
    // Bolsões girando em sentidos opostos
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
    // Borda tracejada girando (mostra a área de perigo)
    ctx.globalAlpha = 0.45 * alpha;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = -now * 0.015;
    ctx.beginPath(); ctx.arc(sx, sy, rad * 0.96, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}
