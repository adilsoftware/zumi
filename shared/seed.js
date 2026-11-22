// 🌱 GERADOR DETERMINÍSTICO POR SEED (Mulberry32)
// Servidor e cliente usam ESTE arquivo, então o mundo gerado é sempre idêntico.
export function hashSeed(seed) {
  const str = String(seed ?? "brasil");
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function criarPRNG(seed) {
  let a = typeof seed === "number" ? (seed >>> 0) : hashSeed(seed);
  if (a === 0) a = 123456789;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
