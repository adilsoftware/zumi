// 🎨 Utilitários gerais: ruído determinístico, cores, canvas offscreen e formas básicas

export const rndSeed = (seed) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function desenharRetanguloArredondado(ctxRef, x, y, w, h, r) {
  ctxRef.beginPath();
  if (ctxRef.roundRect) ctxRef.roundRect(x, y, w, h, r);
  else ctxRef.rect(x, y, w, h);
}

export function criarCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// --- utilitarios de cor (sem regex e sem alocacao em cache hit) ---
const _rgbCache = new Map();

function hexNibble(cc) {
  if (cc >= 48 && cc <= 57) return cc - 48;
  if (cc >= 65 && cc <= 70) return cc - 55;
  if (cc >= 97 && cc <= 102) return cc - 87;
  return -1;
}

export function corParaRGB(cor) {
  if (typeof cor !== 'string') return null;
  const cached = _rgbCache.get(cor);
  if (cached !== undefined) return cached;

  let out = null;
  const len = cor.length;
  if (len === 4 && cor.charCodeAt(0) === 35) {
    const r = hexNibble(cor.charCodeAt(1));
    const g = hexNibble(cor.charCodeAt(2));
    const b = hexNibble(cor.charCodeAt(3));
    if (r >= 0 && g >= 0 && b >= 0) out = [r * 17, g * 17, b * 17];
  } else if (len === 7 && cor.charCodeAt(0) === 35) {
    const r1 = hexNibble(cor.charCodeAt(1)), r2 = hexNibble(cor.charCodeAt(2));
    const g1 = hexNibble(cor.charCodeAt(3)), g2 = hexNibble(cor.charCodeAt(4));
    const b1 = hexNibble(cor.charCodeAt(5)), b2 = hexNibble(cor.charCodeAt(6));
    if (r1 >= 0 && r2 >= 0 && g1 >= 0 && g2 >= 0 && b1 >= 0 && b2 >= 0) {
      out = [(r1 << 4) | r2, (g1 << 4) | g2, (b1 << 4) | b2];
    }
  } else {
    const m = cor.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
    if (m) out = [+m[1], +m[2], +m[3]];
  }

  if (_rgbCache.size >= 256) _rgbCache.delete(_rgbCache.keys().next().value);
  _rgbCache.set(cor, out);
  return out;
}

const _corCache = new Map();
let _corCacheCount = 0;

// f > 0 clareia, f < 0 escurece (-1..1)
export function ajustarCor(cor, f) {
  let porFator = _corCache.get(cor);
  if (porFator) {
    const cached = porFator.get(f);
    if (cached !== undefined) return cached;
  }
  const rgb = corParaRGB(cor);
  if (!rgb) return cor;
  const alvo = f >= 0 ? 255 : 0;
  const k = Math.abs(f);
  const res = `rgb(${Math.round(rgb[0] + (alvo - rgb[0]) * k)},${Math.round(rgb[1] + (alvo - rgb[1]) * k)},${Math.round(rgb[2] + (alvo - rgb[2]) * k)})`;
  if (_corCacheCount >= 400) {
    _corCache.clear();
    _corCacheCount = 0;
    porFator = null;
  }
  if (!porFator) {
    porFator = new Map();
    _corCache.set(cor, porFator);
  }
  porFator.set(f, res);
  _corCacheCount++;
  return res;
}

// Helper para desenhar qualquer polígono (triângulo, quadrado, pentágono, hexágono, etc.)
export function desenharPoligono(ctxRef, x, y, r, lados, rot = 0) {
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

// Seed estável por entidade (impede manchas/listras de piscarem quando o animal anda)
export function seedEstavel(ent) {
  if (ent._sd !== undefined) return ent._sd;
  const str = String(ent.id ?? "");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  ent._sd = Math.abs(h) || Math.floor((ent.r || 12) * 97);
  return ent._sd;
}

export function desenharBarraVida(ctxRef, y, w, h, hp, maxHp, cor = "#2ecc71", x = 0) {
  if (!maxHp || hp >= maxHp) return;
  ctxRef.fillStyle = "rgba(0,0,0,0.6)";
  ctxRef.fillRect(x - w / 2, y, w, h);
  ctxRef.fillStyle = cor;
  ctxRef.fillRect(x - w / 2, y, Math.max(0, Math.min(1, hp / maxHp)) * w, h);
}

export function desenharCoracao(ctxRef, x, y, now = Date.now()) {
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
