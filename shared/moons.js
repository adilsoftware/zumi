// 🌙 FASES DA LUA E SEUS EFEITOS (servidor + cliente)
// Campos de jogo: peso, minDia, spawn, hp, vel, dano, temp, torch.
// Campos visuais (nome, emoji, cor, dark, stars, tint, desc) só o cliente usa.
// Campo ausente = 1 (sem efeito). Para ler com esse padrão use luaMod().
export const LUAS = [
  { id: "full",     nome: "Lua Cheia",        emoji: "🌕", peso: 18, minDia: 1, dificuldade: "Fácil",   cor: "#7CFC9A",
    dark: 0.62, stars: 0.5, tint: "rgba(190,205,255,0.05)",
    desc: "Noite clara e prateada. Dá para enxergar bem ao redor." },
  { id: "crescent", nome: "Lua Crescente",    emoji: "🌒", peso: 18, minDia: 1, dificuldade: "Normal",  cor: "#B0BEC5",
    dark: 0.78, stars: 1.0, temp: 0.95, tint: "rgba(180,200,255,0.03)",
    desc: "Noite tranquila de Lua Crescente. Visibilidade moderada." },
  { id: "waning",   nome: "Lua Minguante",    emoji: "🌘", peso: 18, minDia: 1, dificuldade: "Normal",  cor: "#B0BEC5",
    dark: 0.85, stars: 1.2, spawn: 1.05, temp: 1.05, tint: null,
    desc: "Noite calma de Lua Minguante. Um pouco mais escura e fresca." },
  { id: "new",      nome: "Lua Nova",         emoji: "🌑", peso: 16, minDia: 1, dificuldade: "Normal",  cor: "#B0BEC5",
    dark: 0.96, torch: 0.95, spawn: 1.0, stars: 1.5, tint: null,
    desc: "Noite escura e estrelada. Leve uma tocha para explorar longe." },

  { id: "harvest",  nome: "Lua da Colheita",  emoji: "🌾", peso: 6,  minDia: 1, dificuldade: "Fácil",   cor: "#7CFC9A",
    dark: 0.55, stars: 0.6, tint: "rgba(255,170,60,0.08)",
    desc: "Luz dourada. Arbustos de frutas crescem 2x mais rápido." },
  { id: "blue",     nome: "Lua Azul",         emoji: "🔵", peso: 4,  minDia: 1, dificuldade: "Fácil",   cor: "#7CFC9A",
    dark: 0.50, hp: 0.85, spawn: 0.8, temp: 0.8, tint: "rgba(70,110,255,0.10)",
    desc: "Rara e tranquila: zumbis mais fracos e menos frio." },
  { id: "super",    nome: "Superlua",         emoji: "🌕", peso: 6,  minDia: 2, dificuldade: "Média",   cor: "#FFD54F",
    dark: 0.45, hp: 1.15, vel: 1.06, spawn: 1.1, stars: 0.4, tint: "rgba(210,225,255,0.07)",
    desc: "Gigante e muito brilhante, mas os zumbis ficam mais resistentes." },
  { id: "hunter",   nome: "Lua do Caçador",   emoji: "🏹", peso: 6,  minDia: 1, dificuldade: "Média",   cor: "#FFD54F",
    dark: 0.58, dano: 1.25, spawn: 1.15, tint: "rgba(255,120,60,0.06)",
    desc: "Boa mira: +25% de dano contra zumbis, mas vêm mais deles." },
  { id: "wolf",     nome: "Lua do Lobo",      emoji: "🐺", peso: 6,  minDia: 2, dificuldade: "Difícil", cor: "#FF8A65",
    dark: 0.82, vel: 1.10, spawn: 1.25, tint: "rgba(120,140,190,0.07)",
    desc: "Uivos na madrugada: mais zumbis, e mais rápidos." },
  { id: "cold",     nome: "Lua Fria",         emoji: "❄️", peso: 6,  minDia: 2, dificuldade: "Difícil", cor: "#FF8A65",
    dark: 0.85, temp: 1.35, tint: "rgba(110,170,255,0.09)",
    desc: "Noite gélida: você perde temperatura mais rápido. Fique perto do fogo!" },
  { id: "black",    nome: "Lua Negra",        emoji: "🌚", peso: 3,  minDia: 4, dificuldade: "Extrema", cor: "#FF5252",
    dark: 1.14, torch: 0.85, hp: 1.10, spawn: 1.25, stars: 1.6, tint: null,
    desc: "Escuridão total e rara. Só fogueiras e tochas te salvam." }
];

const LUAS_POR_ID = Object.create(null);
for (let i = 0; i < LUAS.length; i++) LUAS_POR_ID[LUAS[i].id] = LUAS[i];

export function luaPorId(id) {
  return id ? (LUAS_POR_ID[id] || null) : null;
}

// Multiplicador de um efeito da lua (spawn, hp, vel, dano, temp...). Sem lua ou sem o campo = 1.
export function luaMod(id, prop) {
  const l = id ? LUAS_POR_ID[id] : null;
  return (l && l[prop] !== undefined) ? l[prop] : 1;
}

// Sorteia a lua da noite respeitando peso e dia mínimo. "rnd" existe para testes.
export function sortearLua(dayCount, rnd = Math.random) {
  const pool = LUAS.filter(l => dayCount >= l.minDia);
  if (pool.length === 0) return LUAS[0];
  let total = 0;
  for (let i = 0; i < pool.length; i++) total += pool[i].peso;
  let r = rnd() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= pool[i].peso;
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}
