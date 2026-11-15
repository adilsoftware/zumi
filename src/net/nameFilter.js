// 🛡️ VALIDAÇÃO DE NOMES E FILTRO DE CHAT
const PALAVRAS_PROIBIDAS = [
  "porra", "caralho", "cacete", "buceta", "xoxota", "xereca", "pussy",
  "puta", "puto", "vadia", "vagabunda", "vagabundo", "piranha", "rapariga",
  "cuzao", "cuzão", "foda", "foder", "fudido", "fuder", "fuck", "bitch",
  "shit", "dick", "cock", "penis", "pinto", "rola", "piroca", "pau",
  "boquete", "punheta", "siririca", "gozar", "porn", "sex", "nude",
  "viado", "bicha", "boiola", "sapatona", "traveco",
  "nigger", "nigga", "macaco", "preto imundo", "nazis", "hitler",
  "arrombado", "desgraca", "corno", "otario", "imbecil", "fdp", "pqp", "vsf", "kct"
];

function normalizarParaFiltro(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/@/g, "a")
    .replace(/\$/g, "s")
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1{2,}/g, "$1$1");
}

export function validarENormalizarNome(raw) {
  const limpo = String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 16);

  if (!limpo) return { ok: true, name: "Zumi.io" };

  const norm = normalizarParaFiltro(limpo);
  const proibida = PALAVRAS_PROIBIDAS.some((p) => {
    const pNorm = normalizarParaFiltro(p);
    return pNorm.length >= 3 && norm.includes(pNorm);
  });

  if (proibida) {
    return { ok: false, error: "Esse nome não é permitido! Escolha outro nome." };
  }

  return { ok: true, name: limpo };
}

export function limparTextoChat(raw) {
  let limpo = String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

  if (!limpo) return "";

  const norm = normalizarParaFiltro(limpo);
  const temProibida = PALAVRAS_PROIBIDAS.some((p) => {
    const pn = normalizarParaFiltro(p);
    return pn.length >= 3 && norm.includes(pn);
  });

  return temProibida ? "***" : limpo;
}