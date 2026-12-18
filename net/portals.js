// 🎮 ZUMI.IO — camada de portais (CrazyGames / Poki)
// Sem dependências. Se nenhum SDK existir no window, tudo vira "noop" sem erros.

let provider = null; // "crazygames" | "poki" | null
let iniciado = false;
let gameplayAtivo = false;
let callbacks = { onPauseAudio: null, onResumeAudio: null };

function chamar(fn) {
  try { if (typeof fn === "function") return fn(); } catch (e) {}
  return undefined;
}

function detectarProvider() {
  if (typeof window === "undefined") return null;
  try {
    if (window.CrazyGames && window.CrazyGames.SDK) return "crazygames";
    if (window.PokiSDK) return "poki";
  } catch (e) {}
  return null;
}

function sdkCrazy() {
  try { return window.CrazyGames && window.CrazyGames.SDK; } catch (e) { return null; }
}
function sdkPoki() {
  try { return window.PokiSDK || null; } catch (e) { return null; }
}

function pausarAudio() { chamar(callbacks.onPauseAudio); }
function retomarAudio() { chamar(callbacks.onResumeAudio); }

/**
 * Inicializa o portal detectado. Seguro de chamar várias vezes.
 * @param {{onPauseAudio?: Function, onResumeAudio?: Function}} [opts]
 * @returns {Promise<string|null>} nome do portal ou null (modo noop)
 */
export async function portalInit(opts = {}) {
  callbacks = {
    onPauseAudio: typeof opts.onPauseAudio === "function" ? opts.onPauseAudio : null,
    onResumeAudio: typeof opts.onResumeAudio === "function" ? opts.onResumeAudio : null
  };
  if (iniciado) return provider;

  provider = detectarProvider();
  if (!provider) { iniciado = true; return null; }

  const comTimeout = (p, ms = 3000) => Promise.race([
    Promise.resolve(p),
    new Promise((_, rej) => setTimeout(() => rej(new Error("portal_timeout")), ms))
  ]);
  try {
    if (provider === "crazygames") {
      const sdk = sdkCrazy();
      if (sdk && typeof sdk.init === "function") await comTimeout(sdk.init());
    } else if (provider === "poki") {
      const sdk = sdkPoki();
      if (sdk && typeof sdk.init === "function") await comTimeout(sdk.init());
      if (sdk && typeof sdk.gameLoadingFinished === "function") sdk.gameLoadingFinished();
    }
  } catch (e) {
    // SDK falhou (ex.: bloqueado por adblock): segue em modo noop
    provider = null;
  }
  iniciado = true;
  return provider;
}

/** Chame quando o jogador começa a jogar de fato (após o menu). */
export function portalGameplayStart() {
  if (!provider || gameplayAtivo) return;
  gameplayAtivo = true;
  try {
    if (provider === "crazygames") {
      const sdk = sdkCrazy();
      if (sdk && sdk.game) chamar(() => sdk.game.gameplayStart());
    } else if (provider === "poki") {
      const sdk = sdkPoki();
      if (sdk) chamar(() => sdk.gameplayStart());
    }
  } catch (e) {}
}

/** Chame ao morrer, abrir menu ou pausar. */
export function portalGameplayStop() {
  if (!provider || !gameplayAtivo) return;
  gameplayAtivo = false;
  try {
    if (provider === "crazygames") {
      const sdk = sdkCrazy();
      if (sdk && sdk.game) chamar(() => sdk.game.gameplayStop());
    } else if (provider === "poki") {
      const sdk = sdkPoki();
      if (sdk) chamar(() => sdk.gameplayStop());
    }
  } catch (e) {}
}

/** Momento de alegria (conquista, sobreviveu a uma noite, etc.). */
export function portalHappyTime(intensidade = 1) {
  if (!provider) return;
  try {
    if (provider === "crazygames") {
      const sdk = sdkCrazy();
      if (sdk && sdk.game) chamar(() => sdk.game.happytime());
    } else if (provider === "poki") {
      const sdk = sdkPoki();
      if (sdk && typeof sdk.happyTime === "function") {
        const v = Math.max(0, Math.min(1, Number(intensidade) || 0));
        chamar(() => sdk.happyTime(v));
      }
    }
  } catch (e) {}
}

/** true se o jogo está rodando dentro de um portal com SDK ativo. */
export function isInsidePortal() {
  return provider !== null;
}

/**
 * Extra (opcional): anúncio entre partidas. Usa onPauseAudio/onResumeAudio.
 * Sem portal, resolve na hora. Sugestão: chame na tela de morte.
 * @returns {Promise<void>}
 */
export function portalCommercialBreak() {
  if (!provider) return Promise.resolve();
  return new Promise((resolve) => {
    let fim = false;
    let guarda = null;
    const terminar = () => {
      if (fim) return;
      fim = true;
      if (guarda) clearTimeout(guarda);
      retomarAudio();
      resolve();
    };
    guarda = setTimeout(terminar, 45000);
    try {
      if (provider === "crazygames") {
        const sdk = sdkCrazy();
        if (!sdk || !sdk.ad || typeof sdk.ad.requestAd !== "function") return terminar();
        sdk.ad.requestAd("midgame", {
          adStarted: pausarAudio,
          adFinished: terminar,
          adError: terminar
        });
      } else if (provider === "poki") {
        const sdk = sdkPoki();
        if (!sdk || typeof sdk.commercialBreak !== "function") return terminar();
        Promise.resolve(sdk.commercialBreak(pausarAudio)).then(terminar, terminar);
      }
    } catch (e) {
      terminar();
    }
  });
}

/** Anúncio recompensado opcional (retorna true se assistiu, false fora de portais/erro). */
export function portalRewardedBreak() {
  if (!provider) return Promise.resolve(false);
  return new Promise((resolve) => {
    let fim = false;
    let guarda = null;
    const terminar = (ok) => {
      if (fim) return;
      fim = true;
      if (guarda) clearTimeout(guarda);
      retomarAudio();
      resolve(Boolean(ok));
    };
    guarda = setTimeout(() => terminar(false), 60000);
    try {
      if (provider === "crazygames") {
        const sdk = sdkCrazy();
        if (!sdk?.ad?.requestAd) return terminar(false);
        sdk.ad.requestAd("rewarded", {
          adStarted: pausarAudio,
          adFinished: () => terminar(true),
          adError: () => terminar(false)
        });
      } else if (provider === "poki") {
        const sdk = sdkPoki();
        if (!sdk?.rewardedBreak) return terminar(false);
        Promise.resolve(sdk.rewardedBreak(pausarAudio)).then(ok => terminar(ok), () => terminar(false));
      } else {
        terminar(false);
      }
    } catch (e) {
      terminar(false);
    }
  });
}
