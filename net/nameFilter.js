// 🛡️ VALIDAÇÃO DE NOMES E FILTRO DE CHAT
//
// Como funciona (resumo):
//  1) O texto é LIMPO: caracteres invisíveis/de controle, "zalgo", setas bidi (RTL) e excesso de espaços saem.
//  2) O texto é "DOBRADO" só para comparar: sem acento, sem maiúscula, com leet (p0rr4, pu7a, f*d@) e letras
//     parecidas de outros alfabetos (cirílico/grego/fullwidth) convertidas para letras normais.
//  3) A comparação é feita palavra por palavra (e em letras separadas: "p u t a", "p.u.t.a"), em 3 níveis:
//       FORTES    -> palavrões pesados: bloqueia em qualquer lugar da palavra ("xXcaralhoXx")
//       AMBÍGUAS  -> palavras que também existem no dia a dia ("pau", "pinto", "rola"): no CHAT só bloqueia a
//                    palavra inteira; no NOME bloqueia até dentro de outra palavra, exceto as da lista de
//                    INOFENSIVAS ("Paulo", "computador", "sexta", "Karolina"...)
//       SÓ EXATAS -> palavras muito curtas/ambíguas ("cu", "fag"): só quando for a palavra inteira
//  4) No chat só a palavra feia vira "****" (o resto da frase é mantido). Se sobrar nada, devolve "***" como antes.
//
// Exports usados hoje pelo jogo: validarENormalizarNome, limparTextoChat (mesmo formato de retorno de antes).
// Exports novos (opcionais): contemPalavraProibida, censurarTexto, validarNomeCla, validarTagCla.
// Não depende de DOM, então pode ser reaproveitado no servidor (no multiplayer, valide SEMPRE no servidor).
// Cobre português, espanhol e inglês em alfabeto latino. Texto em japonês passa sem ser filtrado.
// Testes: node --test nameFilter.test.js

const NOME_PADRAO = "Zumi.io";
const MAX_NOME = 16;
const MAX_CHAT = 80;

// ═══════════════════════════════════════════════════════════════════════════
// 📚 LISTAS (todas em minúsculo; acento e leet são tratados sozinhos)
// ═══════════════════════════════════════════════════════════════════════════

// Pesadas: bloqueadas mesmo coladas em outras letras
const PALAVRAS_FORTES = [
  "caralho", "karalho", "porra", "buceta", "xoxota", "xereca", "cuzão", "foder", "fuder", "fudido",
  "fodida", "fodido", "punheta", "siririca", "boquete", "piroca", "arrombad", "desgraça", "merda",
  "vagabund", "rapariga", "imbecil", "cacete", "traveco", "sapatona", "boiola", "nazis", "hitler",
  "fuck", "bitch", "pussy", "shit", "cunt", "whore", "slut", "faggot", "asshole", "nigger", "nigga",
  // espanhol ("coño" só com ñ: "cono" é cone)
  "mierda", "pendej", "cabrón", "chinga", "culiad", "culero", "pelotud", "gilipollas", "joder", "coño",
  "maricón", "hijueputa", "malparid", "sorete", "mogólic",
  // inglês
  "wanker", "bastard", "dildo", "blowjob", "handjob", "dumbass", "jizz", "hentai"
];

// Ambíguas: também existem em palavras normais
const PALAVRAS_AMBIGUAS = [
  "puta", "putaria", "putinha", "putinho", "putona", "puto", "pau", "pinto", "rola", "foda", "fodase", "fodasse",
  "sex", "sexo", "sexy", "porn", "porno", "nude", "nudes", "penis", "dick", "cock", "gozar",
  "vadia", "viado", "viadinho", "viadao", "bicha", "macaco", "macaca", "corno", "otario", "piranha", "bosta",
  "fdp", "pqp", "vsf", "vtnc", "tnc", "kct", "krl",
  // espanhol
  "verga", "pija", "polla", "zorra", "boludo", "boluda", "mamada", "hdp", "ctm", "ptm",
  // inglês
  "milf", "horny", "boobs"
];

// Muito curtas ou com sentido legítimo: só quando forem a palavra inteira
const PALAVRAS_SO_EXATAS = [
  "cu", "fag", "nazi", "kys", "retard", "retarded", "retardado", "retardada",
  "culo", "orto", "ass", "cum", "tits", "twat", "anal", "rape", "rapist", "prick", "coon", "chink", "spic", "tranny"
];

// Trechos que também são pegos quando escritos separados ("cara lho", "preto imundo")
const TRECHOS_COMPACTOS = [
  "caralho", "karalho", "punheta", "siririca", "buceta", "xoxota", "xereca", "vagabund", "arrombad",
  "pretoimundo", "vaisefoder", "vaisefuder", "filhodaputa", "filhodeputa",
  "hijodeputa", "hijodeperra", "conchatumadre", "conchadetumadre", "conchadesumadre", "motherfucker"
];

// Palavras normais que CONTÊM um trecho proibido (são "apagadas" antes de comparar nos nomes/palavras)
const PALAVRAS_INOFENSIVAS = [
  // pau / paul*
  "paul", "pausa", "pauta", "pautar", "pauper",
  // puta / puto
  "computa", "computo", "disputa", "disputo", "reputa", "reputo", "deputad", "imputa", "imputo", "amputa", "amputo",
  "putative", "putamen",
  // rola
  "control", "carol", "rolando", "rolamento", "rolar", "rolha", "rolo", "role", "roleta", "rolex", "rolls",
  "enrola", "petrol", "patrol",
  // pinto
  "pintor",
  // sex
  "sext", "essex", "sussex", "middlesex", "wessex", "unisex",
  // dick / cock
  "dicken", "dickin", "dickson", "dickey", "dickerson",
  "peacock", "hancock", "hitchcock", "cocktail", "cockpit", "cockatoo", "cockatiel", "woodcock", "babcock",
  "shuttlecock", "stopcock", "cockburn", "cockney",
  // viado / vadia / otario / bicha / corno
  "enviad", "desviad", "invadi", "evadi", "notario", "bichan", "bichad", "bichar",
  "unicorno", "capricorno", "tricorno", "bicorno",
  // outras
  "porrada", "cacetete", "shitake", "shitaki", "niggard", "snigger", "scunthorpe",
  // espanhol
  "vergara", "enverga", "converga", "diverga", "pijama", "ampolla",
  // inglês
  "pollard", "pollack", "milford", "thorny",
  // nomes japoneses romanizados que contêm "shit"
  "takeshita", "matsushita", "kinoshita", "yamashita", "morishita", "miyashita", "yoshito", "yoshitaka",
  "ashitaka", "ishitani", "shitara", "hoshito", "toshita", "kishita"
];

// Nomes que parecem staff/sistema.
// FORTES: bloqueiam em qualquer parte do nome ("[ADM] João", "Mod_Ana", "AdminBR").
const RESERVADO_FORTE = /^(?:admin[a-z]*|adm|mod|moderador[a-z]*|moderator[a-z]*|staff)$/;
// FRACOS: palavras comuns ("Joe Root", "Support Main"): só sozinhas ou acompanhadas de AFIXOS.
const RESERVADO_FRACO = /^(?:suporte|soporte|support|sistema|system|servidor|server|dono|dueño|owner|console|root|gm)$/;
const AFIXOS = new Set([
  "br", "ar", "us", "usa", "eu", "jp", "pt", "es", "en", "x", "xx", "o", "a", "el", "the",
  "oficial", "official", "team", "equipe", "equipo", "zumi", "io", "game", "jogo", "juego"
]);
// Afixos aceitos GRUDADOS ("ADMBR"). Lista curta de propósito: "Admar", "Moda" e "Modus" são nomes válidos.
const RE_AFIXO_GRUDADO = /^(?:br|jp|usa|oficial|official|xx?)+|(?:br|jp|usa|oficial|official|xx?)+$/g;

// ═══════════════════════════════════════════════════════════════════════════
// 🔤 DOBRA DE CARACTERES (acentos, leet, letras parecidas)
// ═══════════════════════════════════════════════════════════════════════════
// "¦" = símbolo que pode ser "i" OU "l" (1, !, |), resolvido na hora de comparar.
const CONFUSAVEIS = {
  "0": "o", "1": "¦", "!": "¦", "|": "¦", "¡": "¦", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g",
  "@": "a", "$": "s", "+": "t", "€": "e", "¢": "c",
  "ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "đ": "d", "ł": "l", "ı": "i",
  // cirílico parecido com latino
  "а": "a", "в": "b", "е": "e", "ё": "e", "к": "k", "м": "m", "н": "h",
  "о": "o", "р": "p", "с": "c", "т": "t", "у": "y", "х": "x", "і": "i",
  "ј": "j", "ѕ": "s",
  // grego parecido com latino
  "α": "a", "β": "b", "ε": "e", "ι": "i", "κ": "k", "ν": "v", "ο": "o",
  "ρ": "p", "τ": "t", "υ": "u", "χ": "x",
  // small caps (ᴘᴜᴛᴀ)
  "ᴀ": "a", "ʙ": "b", "ᴄ": "c", "ᴅ": "d", "ᴇ": "e", "ꜰ": "f", "ɢ": "g", "ʜ": "h", "ɪ": "i", "ᴊ": "j", "ᴋ": "k",
  "ʟ": "l", "ᴍ": "m", "ɴ": "n", "ᴏ": "o", "ᴘ": "p", "ǫ": "q", "ꞯ": "q", "ʀ": "r", "ꜱ": "s", "ᴛ": "t", "ᴜ": "u",
  "ᴠ": "v", "ᴡ": "w", "ʏ": "y", "ᴢ": "z"
};

const REGEX_MARCA = /\p{M}/u;
const REGEX_LETRA_SIMPLES = /^[a-z]$/;

const CACHE_DOBRA = new Map(); // cada caractere é calculado uma vez só

function dobrarChar(ch) {
  let saida = CACHE_DOBRA.get(ch);
  if (saida !== undefined) return saida;
  const min = ch.toLowerCase();
  if (min === "ñ") saida = "ñ";                         // preservado: "coño" não é "cono"
  else if (CONFUSAVEIS[min]?.length) saida = CONFUSAVEIS[min]; // antes do NFKD ("ǫ" viraria "o")
  else {
    saida = "";
    for (const parte of ch.normalize("NFKD")) { // NFKD: fullwidth -> normal, acento separado da letra
      if (REGEX_MARCA.test(parte)) continue;
      const c = parte.toLowerCase();
      const mapeado = CONFUSAVEIS[c];
      if (mapeado !== undefined) saida += mapeado;
      else if (REGEX_LETRA_SIMPLES.test(c)) saida += c;
    }
  }
  if (CACHE_DOBRA.size < 2000) CACHE_DOBRA.set(ch, saida);
  return saida;
}

// Quebra o texto em "palavras" (só letras dobradas), guardando de onde cada letra veio no texto original
function tokenizar(texto) {
  const tokens = [];
  let atual = null;
  let i = 0;
  for (const ch of texto) {
    const f = dobrarChar(ch);
    if (f) {
      if (!atual) { atual = { s: "", mapa: [] }; tokens.push(atual); }
      for (const c of f) { atual.s += c; atual.mapa.push([i, i + ch.length]); }
    } else {
      atual = null;
    }
    i += ch.length;
  }
  return tokens;
}

function dobrarTexto(texto) {
  let s = "";
  for (const ch of texto) s += dobrarChar(ch);
  return s;
}

// ═══════════════════════════════════════════════════════════════════════════
// 🧩 EXPRESSÕES REGULARES (compiladas uma vez só)
// ═══════════════════════════════════════════════════════════════════════════
function classeLetra(c) {
  if (c === "i") return "[i¦]";
  if (c === "l") return "[l¦]";
  if (c === "n") return "[nñ]";
  return c;
}

// "puta" -> p+u+t+a+ (aceita letra repetida: puuuta) / "porra" -> p+o+r{2,}a+
function padraoDe(palavra) {
  const f = dobrarTexto(palavra);
  let src = "";
  for (let i = 0; i < f.length;) {
    let j = i;
    while (j < f.length && f[j] === f[i]) j++;
    const n = j - i;
    src += classeLetra(f[i]) + (n > 1 ? `{${n},}` : "+");
    i = j;
  }
  return src;
}

const juntar = (lista) => lista.map(padraoDe).sort((a, b) => b.length - a.length).join("|");

const RE_FORTES = new RegExp(`(?:${juntar(PALAVRAS_FORTES)})`, "g");
const RE_AMBIGUAS_PARCIAL = new RegExp(`(?:${juntar(PALAVRAS_AMBIGUAS)})`, "g");
const RE_AMBIGUAS_EXATA = new RegExp(`^(?:${juntar(PALAVRAS_AMBIGUAS)})s?$`);
const RE_SO_EXATAS = new RegExp(`^(?:${juntar(PALAVRAS_SO_EXATAS)})s?$`);
const RE_COMPACTO = new RegExp(`(?:${juntar(TRECHOS_COMPACTOS)})`, "g");
const RE_INOFENSIVAS = new RegExp(
  PALAVRAS_INOFENSIVAS.map(dobrarTexto).sort((a, b) => b.length - a.length).join("|"), "g"
);

// Links e convites (".io" fica de fora de propósito, por causa do nome padrão "Zumi.io")
const RE_LINK = /(?:https?:\/\/|hxxps?:\/\/|www\.|discord\.gg\/|discord(?:app)?\.com\/invite)\S*|\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b|\b[a-z0-9][a-z0-9-]{1,}\.(?:com|net|org|gg|tv|xyz|ru|info|ly|be|me|tk|ml|ga|cf|gq|top|click|site|online|club)(?:\.[a-z]{2,3})?\b(?:\/\S*)?/g;

// Links disfarçados. "." sozinho com espaços só conta para sites conhecidos, senão frases normais
// ("acabou . com certeza") seriam censuradas.
const soletrar = (p) => [...p].join("[\\s_*-]*"); // "d i s c o r d"
const PONTO = "(?:[.,·•]|[(\\[{]\\s*(?:\\.|dot|ponto|punto)\\s*[)\\]}]|\\b(?:dot|ponto|punto)\\b)";
const SITES = [
  ["discord", "gg|com|me"], ["discordapp", "com"], ["youtube", "com"], ["youtu", "be"], ["twitch", "tv"],
  ["tiktok", "com"], ["instagram", "com"], ["telegram", "me|org"], ["bit", "ly"]
].map(([nome, tlds]) => `${soletrar(nome)}\\s*${PONTO}\\s*(?:${tlds.split("|").map(soletrar).join("|")})`);
const RE_SITE_DISFARCADO = new RegExp(`\\b(?:${SITES.join("|")})(?![a-z])(?:\\s*\\/\\s*\\S+)?`, "g");
const RE_PONTO_SEGUIDO_ESPACO = /^\S+[.,] /;
const RE_OUTROS_DISFARCES = new RegExp([
  "\\b[a-z0-9-]{2,}\\s*[(\\[{]\\s*(?:\\.|dot|ponto|punto)\\s*[)\\]}]\\s*(?:com|net|org|gg|tv|xyz|ru|ly|me)\\b(?:\\/\\S*)?", // site(.)com
  "\\bwww\\s*[.,]\\s*[a-z0-9-]+\\s*[.,]\\s*[a-z]{2,3}\\b",       // www . site . com
  "\\b(?:t|wa)\\s*[.,]\\s*me\\s*\\/\\s*\\S+",                   // t . me / canal
  "\\bdiscord\\s*(?:gg\\s*)?\\/\\s*(?:gg\\s*\\/\\s*)?[a-z0-9]{4,}" // discordgg/abc, discord/gg/abc
].join("|"), "g");

// ═══════════════════════════════════════════════════════════════════════════
// 🧼 LIMPEZA DO TEXTO
// ═══════════════════════════════════════════════════════════════════════════
// controles, invisíveis, setas bidi (RTL), preenchedores "em branco", espaço de largura zero, uso privado...
const RE_INVISIVEIS = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\uFFF9-\uFFFC\uE000-\uF8FF\u{E0000}-\u{E007F}]/gu;

function cortarCodePoints(texto, max) {
  const arr = Array.from(texto);
  return arr.length <= max ? texto : arr.slice(0, max).join("");
}

function sanitizarTexto(raw, max) {
  const t = String(raw || "")
    .normalize("NFC")
    .replace(RE_INVISIVEIS, "")
    .replace(/(\p{M})\p{M}{2,}/gu, "$1") // "zalgo": várias marcas empilhadas
    .replace(/\s+/g, " ")
    .trim();
  return cortarCodePoints(t, max).trim();
}

// ═══════════════════════════════════════════════════════════════════════════
// 🔎 DETECÇÃO
// ═══════════════════════════════════════════════════════════════════════════
function procurarNoToken(tok, modoNome, achados) {
  const s = tok.s;
  if (!s) return;
  const marcar = (a, b) => achados.push([tok.mapa[a][0], tok.mapa[b - 1][1]]);
  // palavras normais "apagadas" (#) para não gerar falso positivo
  const limpa = s.replace(RE_INOFENSIVAS, (m) => "#".repeat(m.length));

  for (const m of limpa.matchAll(RE_FORTES)) marcar(m.index, m.index + m[0].length);
  if (modoNome) {
    for (const m of limpa.matchAll(RE_AMBIGUAS_PARCIAL)) marcar(m.index, m.index + m[0].length);
  } else if (RE_AMBIGUAS_EXATA.test(s)) {
    marcar(0, s.length);
  }
  if (RE_SO_EXATAS.test(s)) marcar(0, s.length);
}

function mesclar(ranges) {
  if (ranges.length < 2) return ranges.slice();
  const ord = ranges.slice().sort((a, b) => a[0] - b[0]);
  const saida = [ord[0].slice()];
  for (let i = 1; i < ord.length; i++) {
    const ult = saida[saida.length - 1];
    if (ord[i][0] <= ult[1]) ult[1] = Math.max(ult[1], ord[i][1]);
    else saida.push(ord[i].slice());
  }
  return saida;
}

// Devolve [[inicio, fim), ...] do texto ORIGINAL que são proibidos
function encontrarProibidas(texto, modoNome) {
  const tokens = tokenizar(texto);
  const achados = [];

  for (let i = 0; i < tokens.length; i++) procurarNoToken(tokens[i], modoNome, achados);

  // Letras soltas em sequência: "p u t a", "p.u.t.a", "f-u-c-k"
  for (let a = 0; a < tokens.length; a++) {
    if (tokens[a].s.length !== 1) continue;
    let s = "";
    const mapa = [];
    for (let b = a; b < tokens.length && tokens[b].s.length === 1; b++) {
      s += tokens[b].s;
      for (const m of tokens[b].mapa) mapa.push(m);
      if (s.length > 14) break;
      if (b > a) procurarNoToken({ s, mapa }, modoNome, achados);
    }
  }

  // Palavrões pesados e frases escritos com espaço no meio ("cara lho", "preto imundo")
  if (tokens.length > 1) {
    let s = "";
    const mapa = [];
    for (const t of tokens) { s += t.s; for (const m of t.mapa) mapa.push(m); }
    for (const m of s.matchAll(RE_COMPACTO)) achados.push([mapa[m.index][0], mapa[m.index + m[0].length - 1][1]]);
  }

  return mesclar(achados);
}

function encontrarLinks(texto) {
  // visão só para links: letras especiais viram ASCII, mas dígitos e pontuação são mantidos
  let visao = "";
  const mapa = [];
  let i = 0;
  for (const ch of texto) {
    let v = ch === "。" ? "." : ch.normalize("NFKC").toLowerCase();
    if (v > "\x7f") v = dobrarChar(ch) || v;
    for (let k = 0; k < v.length; k++) mapa.push([i, i + ch.length]);
    visao += v;
    i += ch.length;
  }

  const achados = [];
  const marcar = (m) => achados.push([mapa[m.index][0], mapa[m.index + m[0].length - 1][1]]);
  for (const m of visao.matchAll(RE_LINK)) marcar(m);
  for (const m of visao.matchAll(RE_OUTROS_DISFARCES)) marcar(m);
  for (const m of visao.matchAll(RE_SITE_DISFARCADO)) {
    // "discord. gg galera" e "youtube, com meu irmão" são pontuação de frase, não link
    if (!m[0].includes("/") && RE_PONTO_SEGUIDO_ESPACO.test(m[0])) continue;
    marcar(m);
  }
  return achados;
}

function aplicarCensura(texto, ranges) {
  let saida = "";
  let pos = 0;
  for (const [a, b] of mesclar(ranges)) {
    saida += texto.slice(pos, a) + "*".repeat(Array.from(texto.slice(a, b)).length);
    pos = b;
  }
  return saida + texto.slice(pos);
}

const RE_LETRAS_NUMEROS = /[\p{L}\p{N}]/gu;
const contarLN = (t) => (t.match(RE_LETRAS_NUMEROS) || []).length;

// ═══════════════════════════════════════════════════════════════════════════
// ✅ API PÚBLICA
// ═══════════════════════════════════════════════════════════════════════════
export function contemPalavraProibida(texto) {
  const limpo = sanitizarTexto(texto, 400);
  return encontrarProibidas(limpo, false).length > 0;
}

// Troca só os trechos proibidos (e links) por asteriscos, mantendo o resto do texto
export function censurarTexto(texto) {
  const limpo = sanitizarTexto(texto, 400);
  return aplicarCensura(limpo, encontrarProibidas(limpo, false).concat(encontrarLinks(limpo)));
}

// Quebra o nome em pedaços ("[ADM]_João2" -> adm, joao) e procura cargo de staff/sistema
function pareceStaff(nome) {
  const semCamel = nome.split(/[^\p{L}\p{N}@$!¡]+/u);
  const comCamel = semCamel.flatMap((p) => p.split(/(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u));
  const dobrar = (p) => dobrarTexto(p).replace(/¦/g, "i");
  // dígito pode ser leet ("4dm1n") ou enfeite ("Admin2"): testa as duas leituras
  const leituras = (p) => [p, p.replace(/[\d!¡]+$/, ""), p.replace(/^[\d!¡]+|[\d!¡]+$/g, "")].map(dobrar);

  return [semCamel, comCamel].some((partes) => {
    const pedacos = [];
    let soltas = ""; // "A D M I N"
    for (const p of partes.concat("")) {
      if (p.length === 1 && dobrar(p)) { soltas += p; continue; }
      if (soltas) pedacos.push(soltas);
      soltas = "";
      if (p) pedacos.push(p);
    }
    const lidos = pedacos.map(leituras).filter((l) => l.some(Boolean));
    const casa = (l, re) => l.some((s) => re.test(s) || re.test(s.replace(RE_AFIXO_GRUDADO, "")));

    if (lidos.some((l) => casa(l, RESERVADO_FORTE))) return true;
    const resto = lidos.filter((l) => !l.some((s) => !s || AFIXOS.has(s)));
    return resto.length === 1 && casa(resto[0], RESERVADO_FRACO);
  }) || RESERVADO_FORTE.test(dobrar(nome)) || RESERVADO_FRACO.test(dobrar(nome));
}

function validarTextoDeNome(limpo) {
  if (!/[\p{L}\p{N}]/u.test(limpo)) {
    return { ok: false, errorKey: "ui.errors.nameEmptyChar", error: "Use pelo menos uma letra ou número no nome!" };
  }
  if (encontrarLinks(limpo).length > 0) {
    return { ok: false, errorKey: "ui.errors.nameLinks", error: "O nome não pode ter links ou endereços de sites!" };
  }
  if (encontrarProibidas(limpo, true).length > 0) {
    return { ok: false, errorKey: "ui.errors.nameForbidden", error: "Esse nome não é permitido! Escolha outro nome." };
  }
  if (pareceStaff(limpo)) {
    return { ok: false, errorKey: "ui.errors.nameReserved", error: "Esse nome é reservado! Escolha outro nome." };
  }
  return null;
}

export function validarENormalizarNome(raw) {
  const limpo = sanitizarTexto(raw, MAX_NOME);
  if (!limpo) return { ok: true, name: NOME_PADRAO };

  const erro = validarTextoDeNome(limpo);
  if (erro) return erro;
  return { ok: true, name: limpo };
}

export function limparTextoChat(raw) {
  let limpo = sanitizarTexto(raw, 400);
  if (!limpo) return "";

  // anti-flood: "aaaaaaaaaa" -> "aaaa", "!!!!!!!!" -> "!!!!"
  limpo = limpo.replace(/(.)\1{4,}/gu, "$1$1$1$1");

  // anti-GRITARIA: frase quase toda em maiúscula vira minúscula
  const letras = limpo.match(/\p{L}/gu) || [];
  if (letras.length >= 8) {
    const maiusculas = limpo.match(/\p{Lu}/gu) || [];
    if (maiusculas.length / letras.length > 0.75) limpo = limpo.toLowerCase();
  }

  limpo = cortarCodePoints(limpo, MAX_CHAT).trim();
  if (!limpo) return "";

  const ranges = encontrarProibidas(limpo, false).concat(encontrarLinks(limpo));
  if (ranges.length === 0) return limpo;

  const censurado = aplicarCensura(limpo, ranges);
  const total = contarLN(limpo);
  const restante = contarLN(censurado);
  // nada sobrou (ou quase tudo era proibido): mantém o comportamento antigo
  if (restante === 0 || (total - restante) / total >= 0.6) return "***";
  return censurado;
}

// ── Opcionais (ainda não ligados ao jogo): nome e tag de clã ─────────────────
export function validarNomeCla(raw) {
  const limpo = sanitizarTexto(raw, 20);
  if (limpo.length < 2) return { ok: false, errorKey: "ui.errors.clanNameShort", error: "O nome do clã precisa de pelo menos 2 caracteres!" };
  const erro = validarTextoDeNome(limpo);
  if (erro) {
    const mapaCla = {
      "ui.errors.nameForbidden": "ui.errors.clanNameForbidden",
      "ui.errors.nameReserved": "ui.errors.clanNameReserved"
    };
    return { ok: false, errorKey: mapaCla[erro.errorKey] || erro.errorKey, error: erro.error.replace("nome", "nome do clã") };
  }
  return { ok: true, name: limpo };
}

// Tag: 2 a 4 letras/números, sempre MAIÚSCULA (ajuste o intervalo se o seu servidor usar outro)
export function validarTagCla(raw) {
  // dígitos são mantidos como dígitos ("BR2" continua "BR2")
  const tag = Array.from(String(raw || ""), (ch) => {
    const norm = ch.normalize("NFKC");
    return /\d/.test(norm) ? norm : dobrarChar(ch);
  })
    .join("").replace(/¦/g, "i").replace(/ñ/g, "n").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  if (tag.length < 2) return { ok: false, errorKey: "ui.errors.clanTagLength", error: "A tag precisa ter de 2 a 4 letras ou números!" };
  if (encontrarProibidas(tag, true).length > 0) return { ok: false, errorKey: "ui.errors.clanTagForbidden", error: "Essa tag não é permitida! Escolha outra." };
  if (pareceStaff(tag)) return { ok: false, errorKey: "ui.errors.clanTagReserved", error: "Essa tag é reservada! Escolha outra." };
  return { ok: true, tag };
}
