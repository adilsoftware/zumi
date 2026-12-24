// 🌐 Internacionalização do Zumi.io — ES Modules, sem dependências.
//
// Os dicionários são "achatados" uma única vez, no carregamento:
//   { ui: { hud: { health } } }  →  table["ui.hud.health"]
// Cada tabela já vem mesclada com o português, então t() faz um só acesso
// por chave, sem split/regex/percurso de objeto por frame.

import pt from "./pt.js";
import en from "./en.js";
import es from "./es.js";

// 🛡️ Polyfill de segurança para Raspberry Pi 3 e navegadores que não suportam roundRect nativo
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    if (typeof r === "number") r = [r, r, r, r];
    else if (!Array.isArray(r)) r = [0, 0, 0, 0];
    const rad = Math.min(r[0] || 0, w / 2, h / 2);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

const STORAGE_KEY = "zumi_language";
export const DEFAULT_LANGUAGE = "en";

/** Para montar o <select> de idioma. */
export const LANGUAGES = Object.freeze([
  Object.freeze({ code: "pt", name: "Português" }),
  Object.freeze({ code: "en", name: "English" }),
  Object.freeze({ code: "es", name: "Español" })
]);

function flatten(source, prefix, out) {
  for (const k in source) {
    const value = source[k];
    const key = prefix ? prefix + "." + k : k;
    // Textos e listas são folhas; objetos são categorias.
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, key, out);
    } else {
      out[key] = value;
    }
  }
  return out;
}

// Object.create(null): chaves como "toString" não "existem" por acidente.
const base = flatten(pt, "", Object.create(null));
const tables = {
  pt: base,
  en: Object.assign(Object.create(null), base, flatten(en, "", Object.create(null))),
  es: Object.assign(Object.create(null), base, flatten(es, "", Object.create(null)))
};

const isSupported = (code) => LANGUAGES.some((l) => l.code === code);

function ehAmbientePortal() {
  if (typeof window === "undefined") return false;
  try {
    if (window.CrazyGames || window.PokiSDK) return true;
    const host = (window.location && window.location.hostname) || "";
    if (host.endsWith(".crazygames.com") || host.endsWith(".poki-gdn.com") || host.endsWith(".poki.com")) return true;
    if (window.self !== window.top) return true;
  } catch (e) {
    return true;
  }
  return false;
}

function loadLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isSupported(saved)) return saved;
    if (ehAmbientePortal()) return DEFAULT_LANGUAGE;
    const nav = (typeof navigator !== "undefined" && (navigator.language || navigator.userLanguage) || "").slice(0, 2).toLowerCase();
    if (isSupported(nav)) return nav;
  } catch (e) {} // modo privado, storage bloqueado ou ambiente sem window
  return DEFAULT_LANGUAGE;
}

let current = loadLanguage();
let table = tables[current];
const listeners = new Set();

const NUMBER_FORMATTERS = {
  pt: typeof Intl !== "undefined" ? new Intl.NumberFormat("pt-BR") : null,
  en: typeof Intl !== "undefined" ? new Intl.NumberFormat("en-US") : null,
  es: typeof Intl !== "undefined" ? new Intl.NumberFormat("es-419") : null
};

const TIPS_STORAGE_KEY = "zumi_seen_tips";
const seenTips = new Set();
try {
  const savedTips = JSON.parse(localStorage.getItem(TIPS_STORAGE_KEY) || "[]");
  if (Array.isArray(savedTips)) {
    for (let i = 0; i < savedTips.length; i++) seenTips.add(savedTips[i]);
  }
} catch (e) {}

function applyDocumentLanguage() {
  if (typeof document !== "undefined") {
    document.documentElement.lang = current === "pt" ? "pt-BR" : current;
  }
}
applyDocumentLanguage();

/**
 * Busca um texto. Ex.: t("ui.hud.health"), t("death.player", { name: "Ana" }).
 * Chaves de lista (ex.: "hints.random") devolvem o array — não o modifique.
 * Chave inexistente devolve a própria chave.
 * Sem `params`, é um único acesso a objeto (seguro para o loop de render).
 */
export function t(key, params) {
  const value = table[key];
  if (value === undefined) return key;
  if (params === undefined || typeof value !== "string") return value;

  // Substituição de {marcadores}: use em eventos, não a cada frame.
  let text = value;
  for (const name in params) text = text.split("{" + name + "}").join(params[name]);
  return text;
}

export const getLanguage = () => current;

/** Formata números conforme o idioma atual (ex: 1.500 vs 1,500). */
export function formatNum(n) {
  const num = Number(n) || 0;
  const fmt = NUMBER_FORMATTERS[current];
  return fmt ? fmt.format(num) : String(num);
}

/** Busca chave singular (_one) ou plural (_other) conforme a quantidade. */
export function tPlural(baseKey, count, params) {
  const n = Number(count) || 0;
  const suffix = Math.abs(n) === 1 ? "_one" : "_other";
  const key = table[baseKey + suffix] !== undefined ? (baseKey + suffix) : baseKey;
  if (params === undefined) return t(key, { count: formatNum(n) });
  return t(key, { count: formatNum(n), ...params });
}

/** Exibe uma dica contextual uma única vez (persistida no navegador). */
export function triggerFirstTimeTip(tipId, showFn, type = "tip") {
  if (!tipId || seenTips.has(tipId)) return false;
  seenTips.add(tipId);
  try { localStorage.setItem(TIPS_STORAGE_KEY, JSON.stringify([...seenTips])); } catch (e) {}
  if (typeof showFn === "function") {
    const key = "ui.firstTips." + tipId;
    const msg = t(key);
    if (msg !== key) showFn(msg, type);
  }
  return true;
}

/** Troca o idioma, salva e avisa os inscritos. Devolve false se o código não existir. */
export function setLanguage(code, force = false) {
  if (!isSupported(code)) return false;

  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch (e) {}

  if (code !== current || force) {
    current = code;
    table = tables[code];
    applyDocumentLanguage();
    translateDOM();
    for (const fn of listeners) {
      // Um erro numa tela não pode impedir as outras de atualizar.
      try { fn(current); } catch (e) { console.error("[i18n]", e); }
    }
  }
  return true;
}

/** Inscreve uma função para redesenhar textos (DOM, caches). Devolve o cancelamento. */
export function onLanguageChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Uma dica aleatória no idioma atual (blindada contra valores indefinidos). */
export function getRandomHint() {
  const hints = (table && table["hints.random"]) || (tables.pt && tables.pt["hints.random"]) || [];
  if (!Array.isArray(hints) || hints.length === 0) return "";
  return String(hints[Math.floor(Math.random() * hints.length)] || "");
}

/**
 * Traduz o HTML estático: [data-i18n], [data-i18n-html], [data-i18n-placeholder] e [data-i18n-title].
 * Força a repintura de <select>s para atualizar o texto visível da opção selecionada.
 */
export function translateDOM(root = document) {
  if (!root || !root.querySelectorAll) return;
  for (const el of root.querySelectorAll("[data-i18n]")) {
    el.textContent = t(el.dataset.i18n);
  }
  for (const el of root.querySelectorAll("[data-i18n-html]")) {
    el.innerHTML = t(el.dataset.i18nHtml);
  }
  for (const el of root.querySelectorAll("[data-i18n-placeholder]")) {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  }
  for (const el of root.querySelectorAll("[data-i18n-title]")) {
    el.title = t(el.dataset.i18nTitle);
  }
  for (const sel of root.querySelectorAll("select")) {
    const v = sel.value;
    if (v) sel.value = v;
  }
}

// Auto-sincronia de interface no navegador (force = true garante repintura mesmo se o código já estivesse em cache)
if (typeof window !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => translateDOM());
  } else {
    translateDOM();
  }
  window.addEventListener("zumi_lang_select", (e) => {
    if (e && e.detail) setLanguage(e.detail, true);
  });
  window.addEventListener("zumi_refresh_dom", () => translateDOM());
}
