// 🎛️ MOTOR DE ÁUDIO PROFISSIONAL (WEB AUDIO API)
// Cadeia: vozes -> (reverb opcional) -> bus música/sfx -> master -> compressor -> saída
import { state, isLowPerf } from '../core/state.js';
import { player } from '../entities/player.js';

let posLP = 0; // low-pass de distância aplicado ao som posicional atual
let ctxAudio = null;
let masterGain = null, compressor = null;
let musicBus = null, sfxBus = null, musicRevIn = null, sfxRevIn = null;
let sharedNoiseBuf = null, sharedWhiteBuf = null, sharedIR = null, sharedThunderBuf = null;
let volMul = 1, panGlobal = 0;
let ultimoVolM = -1, ultimoVolS = -1;

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v, pad) => { v = Number(v); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : pad; };
const volMusica = () => (state.musicEnabled ? clamp01(state.musicVolume, 0.8) : 0);
const volSfx = () => (state.sfxEnabled ? clamp01(state.sfxVolume, 0.85) : 0);

// ───────────────────────── BUFFERS COMPARTILHADOS ─────────────────────────
function getNoiseBuffer(ctx) {
    if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) return sharedNoiseBuf;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.18) * 1.4));
    }
    sharedNoiseBuf = buf;
    return buf;
}

function getWhiteBuffer(ctx) {
    if (sharedWhiteBuf && sharedWhiteBuf.sampleRate === ctx.sampleRate) return sharedWhiteBuf;
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    sharedWhiteBuf = buf;
    return buf;
}

function getImpulso(ctx) {
    if (sharedIR && sharedIR.sampleRate === ctx.sampleRate) return sharedIR;
    const dur = isLowPerf ? 1.0 : 1.9;
    const len = Math.floor(ctx.sampleRate * dur);
    const pre = Math.floor(ctx.sampleRate * 0.012);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) {
            const k = i / len;
            const w = Math.random() * 2 - 1;
            lp += (w - lp) * (0.6 - 0.45 * k); // escurece a cauda
            d[i] = lp * 1.7 * Math.pow(1 - k, 2.6) * (i < pre ? i / pre : 1);
        }
    }
    sharedIR = buf;
    return buf;
}

function criarReverb(ctx, destino) {
    const entrada = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = getImpulso(ctx);
    const retorno = ctx.createGain();
    retorno.gain.value = 0.85;
    entrada.connect(conv);
    conv.connect(retorno);
    retorno.connect(destino);
    return entrada;
}

// ───────────────────────── BUSES / VOLUMES ─────────────────────────
function ensureBuses(ctx) {
    if (!masterGain) {
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.9;
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.22;
        masterGain.connect(compressor);
        compressor.connect(ctx.destination);

        musicBus = ctx.createGain();
        musicBus.connect(masterGain);
        sfxBus = ctx.createGain();
        sfxBus.connect(masterGain);

        musicRevIn = criarReverb(ctx, musicBus);
        sfxRevIn = criarReverb(ctx, sfxBus);
        ultimoVolM = -1;
        ultimoVolS = -1;
    }
    const t = ctx.currentTime;
    const m = volMusica(), s = volSfx();
    if (m !== ultimoVolM) { musicBus.gain.setValueAtTime(m, t); ultimoVolM = m; }
    if (s !== ultimoVolS) { sfxBus.gain.setValueAtTime(s, t); ultimoVolS = s; }
}

export function getAudioContext() {
    if (!ctxAudio) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        ctxAudio = new AudioContext();
    }
    if (ctxAudio.state === 'suspended') {
        ctxAudio.resume();
    }
    ensureBuses(ctxAudio);
    return ctxAudio;
}

export function atualizarVolumesAudio() {
    if (!ctxAudio) return;
    ensureBuses(ctxAudio);
    const t = ctxAudio.currentTime;
    const mVol = volMusica();
    const sVol = volSfx();
    musicBus.gain.setTargetAtTime(mVol, t, 0.04);
    sfxBus.gain.setTargetAtTime(sVol, t, 0.03);
    ultimoVolM = mVol;
    ultimoVolS = sVol;
    if (sVol <= 0.001) {
        pararSomChuva();
        atualizarSomFogueira(false, Infinity);
        atualizarSomRio(false);
        atualizarSomTocha(false);
    }
}

function sfxAtivo() {
    return state.sfxEnabled !== false && (state.sfxVolume ?? 0.85) > 0.001;
}

function musicAtivo() {
    return state.musicEnabled !== false && (state.musicVolume ?? 0.8) > 0.001;
}

// ───────────────────────── FERRAMENTAS DE SÍNTESE ─────────────────────────
function saida(ctx, node, canal, rev = 0, pan = 0) {
    let n = node;
    if (posLP > 0) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = posLP;
        n.connect(lp);
        n = lp;
    }
    if (pan && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        n.connect(p);
        n = p;
    }
    const dry = canal === 'music' ? musicBus : sfxBus;
    const wet = canal === 'music' ? musicRevIn : sfxRevIn;
    n.connect(dry);
    if (rev > 0) {
        const s = ctx.createGain();
        s.gain.value = rev;
        n.connect(s);
        s.connect(wet);
    }
}

function listaFiltros(o) {
    return o.filtros ?? (o.filtro ? [o.filtro] : []);
}

function aplicarFiltros(ctx, ult, filtros, t, dur) {
    for (const fl of filtros) {
        const f = ctx.createBiquadFilter();
        f.type = fl.tipo || 'lowpass';
        f.frequency.setValueAtTime(Math.max(20, fl.f), t);
        if (fl.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, fl.f1), t + dur);
        f.Q.setValueAtTime(fl.q ?? 0.7, t);
        ult.connect(f);
        ult = f;
    }
    return ult;
}

// Oscilador com envelope, filtros, vibrato, pan e send de reverb
function tom(ctx, o) {
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.02, o.dur ?? 0.2);
    const vol = Math.max(0.0002, (o.vol ?? 0.2) * volMul);
    const atk = Math.min(o.atk ?? 0.004, dur * 0.6);
    const src = ctx.createOscillator();
    src.type = o.tipo ?? 'sine';
    src.frequency.setValueAtTime(Math.max(1, o.f0), t);
    if (o.f1 && o.f1 !== o.f0) {
        src.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + (o.glide ?? dur));
    }
    if (o.detune) src.detune.setValueAtTime(o.detune, t);
    if (o.vib) {
        const l = ctx.createOscillator();
        const lg = ctx.createGain();
        l.frequency.setValueAtTime(o.vib.f, t);
        lg.gain.setValueAtTime(o.vib.p, t);
        l.connect(lg);
        lg.connect(src.frequency);
        l.start(t);
        l.stop(t + dur + 0.05);
    }
    const ult = aplicarFiltros(ctx, src, listaFiltros(o), t, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) {
        const h = Math.max(t + atk, t + dur - o.rel);
        g.gain.setValueAtTime(vol, h);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);
    saida(ctx, g, o.canal ?? 'sfx', o.rev ?? 0, (o.pan ?? 0) + panGlobal);
    src.start(t);
    src.stop(t + dur + 0.05);
}

// Ruído filtrado com envelope (rosa por padrão, branco com branco:true)
function ruido(ctx, o) {
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.02, o.dur ?? 0.2);
    const vol = Math.max(0.0002, (o.vol ?? 0.2) * volMul);
    const atk = Math.min(o.atk ?? 0.004, dur * 0.6);
    const src = ctx.createBufferSource();
    src.buffer = o.branco ? getWhiteBuffer(ctx) : getNoiseBuffer(ctx);
    src.loop = true;
    if (o.rate) src.playbackRate.setValueAtTime(o.rate, t);
    const ult = aplicarFiltros(ctx, src, listaFiltros(o), t, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) {
        const h = Math.max(t + atk, t + dur - o.rel);
        g.gain.setValueAtTime(vol, h);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);
    saida(ctx, g, o.canal ?? 'sfx', o.rev ?? 0, (o.pan ?? 0) + panGlobal);
    src.start(t, Math.random() * 0.8);
    src.stop(t + dur + 0.05);
}

// Sino cristalino (fundamental + parciais inarmônicos)
function sino(ctx, t, f, vol, dur, rev = 0.3, canal = 'sfx') {
    tom(ctx, { t, canal, f0: f, dur, vol, atk: 0.004, rev });
    tom(ctx, { t, canal, f0: f * 2.76, dur: dur * 0.4, vol: vol * 0.28, atk: 0.002, rev });
    tom(ctx, { t, canal, f0: f * 5.4, dur: dur * 0.2, vol: vol * 0.1, atk: 0.002, rev });
}

// ───────────────────────── ÁUDIO POSICIONAL ─────────────────────────
// Esquerda/direita pela diferença de X e distância pelo volume + abafamento (low-pass).
// O ouvinte é o jogador (player.x / player.y). Retorna null se estiver longe demais para ouvir.
const ALCANCE_AUDIO = 1000;
const LARGURA_PAN = 520;

export function calcularPosicional(x, y, alcance = ALCANCE_AUDIO) {
    const px = Number(player?.x), py = Number(player?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(px) || !Number.isFinite(py)) {
        return { vol: 1, pan: 0, lp: 0 };
    }
    const dx = x - px, dy = y - py;
    const d = Math.hypot(dx, dy);
    if (d >= alcance) return null;
    const k = 1 - d / alcance;
    return {
        vol: Math.pow(k, 1.5),
        pan: Math.max(-1, Math.min(1, dx / LARGURA_PAN)) * 0.9 * Math.min(1, d / 90),
        lp: k > 0.85 ? 0 : 900 + 17000 * k * k * k
    };
}

function comPosicao(pos, fn) {
    const v0 = volMul, p0 = panGlobal, l0 = posLP;
    volMul *= pos.vol;
    panGlobal = pos.pan;
    posLP = pos.lp;
    try { fn(); } finally { volMul = v0; panGlobal = p0; posLP = l0; }
}

// ───────────────────────── CATÁLOGO DE SONS ─────────────────────────
export const SONS = {
    arco: "SINTETIZADOR_ARCO",
    arco_esticar: "SINTETIZADOR_ARCO_ESTICAR",
    swing: "SINTETIZADOR_SWING",
    fruta: "SINTETIZADOR_FRUTA",
    madeira: "SINTETIZADOR_MADEIRA",
    picareta: "SINTETIZADOR_PICARETA",
    pedraQuebra: "SINTETIZADOR_PEDRA_QUEBRA",
    peixe: "SINTETIZADOR_PESCA_SUCESSO",
    arvoreCaiu: "SINTETIZADOR_ARVORE_CAIU",
    agua: "SINTETIZADOR_AGUA_ANZOL",
    acerto: "SINTETIZADOR_ACERTO",
    comer: "SINTETIZADOR_COMER",
    compra: "SINTETIZADOR_COMPRA",
    selecionar: "SINTETIZADOR_SELECIONAR",
    erro: "SINTETIZADOR_ERRO",
    fogueira_colocar: "SINTETIZADOR_FOGUEIRA_COLOCAR",
    quebra_estrutura: "SINTETIZADOR_QUEBRA_ESTRUTURA",
    ferramenta_fraca: "SINTETIZADOR_FERRAMENTA_FRACA",
    agua_anzol: "SINTETIZADOR_AGUA_ANZOL",
    cuspe_disparo: "SINTETIZADOR_CUSPE_DISPARO",
    cuspe_acerto: "SINTETIZADOR_CUSPE_ACERTO",
    radiacao_tick: "SINTETIZADOR_RADIACAO_TICK",
    dano_jogador: "SINTETIZADOR_DANO_JOGADOR",
    ofegante: "SINTETIZADOR_OFEGANTE",
    tocha_equipar: "SINTETIZADOR_TOCHA_EQUIPAR",
    plantar: "SINTETIZADOR_PLANTAR",
    bau_abrir: "SINTETIZADOR_BAU_ABRIR",
    bau_fechar: "SINTETIZADOR_BAU_FECHAR",
    sacola_abrir: "SINTETIZADOR_SACOLA_ABRIR",
    portao: "SINTETIZADOR_PORTAO",
    pesca_sucesso: "SINTETIZADOR_PESCA_SUCESSO",
    pesca_falha: "SINTETIZADOR_PESCA_FALHA",
    cla_pedido: "SINTETIZADOR_CLA_PEDIDO",
    cla_aceito: "SINTETIZADOR_CLA_ACEITO",
    chat_msg: "SINTETIZADOR_CHAT_MSG",
    coelho: "SINTETIZADOR_COELHO",
    musica_noite_liga: "MUSICA_NOITE_LIGA",
    musica_noite_desliga: "MUSICA_NOITE_DESLIGA",
    // novos
    carpintaria: "SINTETIZADOR_CARPINTARIA",
    pesca_mordeu: "SINTETIZADOR_PESCA_MORDEU",
    zumbi_normal: "ZUMBI_VOZ_NORMAL",
    zumbi_brute: "ZUMBI_VOZ_BRUTE",
    zumbi_acido: "ZUMBI_VOZ_ACIDO",
    zumbi_morte: "ZUMBI_MORTE",
    zumbi_morte_brute: "ZUMBI_MORTE_BRUTE",
    zumbi_morte_acido: "ZUMBI_MORTE_ACIDO"
};

const SFX = {
    // 🪙 Moeda / compra
    "SINTETIZADOR_COMPRA": (ctx, t) => {
        tom(ctx, { t, tipo: 'triangle', f0: 1318.5, dur: 0.09, vol: 0.2, rev: 0.12 });
        tom(ctx, { t: t + 0.07, tipo: 'triangle', f0: 1975.5, dur: 0.34, vol: 0.24, rev: 0.3 });
        tom(ctx, { t: t + 0.07, f0: 3951, dur: 0.22, vol: 0.06, rev: 0.3 });
        ruido(ctx, { t: t + 0.07, branco: true, dur: 0.08, vol: 0.05, filtro: { tipo: 'highpass', f: 6500 } });
    },

    // 🖱️ Clique de UI com pitch levemente aleatório
    "SINTETIZADOR_SELECIONAR": (ctx, t) => {
        const f = 900 * rnd(0.97, 1.05);
        tom(ctx, { t, f0: f, f1: f * 0.6, dur: 0.045, vol: 0.09, atk: 0.003 });
        tom(ctx, { t, tipo: 'triangle', f0: f * 2, f1: f * 1.4, dur: 0.02, vol: 0.03, atk: 0.001 });
        ruido(ctx, { t, branco: true, dur: 0.012, vol: 0.03, filtro: { tipo: 'highpass', f: 5000 } });
    },

    "SINTETIZADOR_ERRO": (ctx, t) => {
        tom(ctx, { t, tipo: 'square', f0: 185, f1: 150, dur: 0.1, vol: 0.12, filtro: { tipo: 'lowpass', f: 900 } });
        tom(ctx, { t: t + 0.1, tipo: 'square', f0: 140, f1: 105, dur: 0.17, vol: 0.12, filtro: { tipo: 'lowpass', f: 700 } });
        tom(ctx, { t, f0: 95, f1: 60, dur: 0.22, vol: 0.18 });
    },

    // 🧱 Estrutura quebrando: estalo + lascas + estrondo + poeira
    "SINTETIZADOR_QUEBRA_ESTRUTURA": (ctx, t) => {
        ruido(ctx, { t, branco: true, dur: 0.12, vol: 0.4, atk: 0.002, filtro: { tipo: 'bandpass', f: 2600, f1: 500, q: 0.8 } });
        tom(ctx, { t, f0: 140, f1: 42, glide: 0.3, dur: 0.38, vol: 0.55, atk: 0.006, rev: 0.12 });
        [0, 0.05, 0.11, 0.17].forEach((atraso, i) => {
            tom(ctx, { t: t + atraso, tipo: 'square', f0: 900 - i * 170, f1: 280, dur: 0.06, vol: 0.14, filtro: { tipo: 'lowpass', f: 2200 } });
        });
        ruido(ctx, { t: t + 0.04, dur: 0.55, vol: 0.3, atk: 0.02, rev: 0.2, filtro: { tipo: 'lowpass', f: 1400, f1: 260 } });
    },

    // 🛠️ Ferramenta fraca: tilintar metálico + baque seco
    "SINTETIZADOR_FERRAMENTA_FRACA": (ctx, t) => {
        tom(ctx, { t, tipo: 'triangle', f0: 2200, f1: 1700, dur: 0.2, vol: 0.28, rev: 0.12 });
        tom(ctx, { t, f0: 3340, dur: 0.13, vol: 0.1, rev: 0.12 });
        tom(ctx, { t, f0: 170, f1: 85, dur: 0.09, vol: 0.3 });
        ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.12, filtro: { tipo: 'bandpass', f: 4000, q: 1 } });
    },

    // 🔥 Colocar fogueira: baque + ignição "fump" + estalinhos
    "SINTETIZADOR_FOGUEIRA_COLOCAR": (ctx, t) => {
        tom(ctx, { t, f0: 130, f1: 48, glide: 0.14, dur: 0.22, vol: 0.55, atk: 0.008 });
        ruido(ctx, { t, dur: 0.4, vol: 0.26, atk: 0.1, rev: 0.12, filtro: { tipo: 'bandpass', f: 300, f1: 1800, q: 0.9 } });
        for (let i = 0; i < 6; i++) {
            tom(ctx, { t: t + 0.12 + Math.random() * 0.4, tipo: 'triangle', f0: rnd(1400, 3000), f1: 600, dur: 0.025, vol: 0.06 });
        }
    },

    // 🎣 Isca na água: plop + bolha + respingo
    "SINTETIZADOR_AGUA_ANZOL": (ctx, t) => {
        tom(ctx, { t, f0: 720, f1: 170, glide: 0.1, dur: 0.13, vol: 0.3, rev: 0.25 });
        tom(ctx, { t: t + 0.03, f0: 320, f1: 920, glide: 0.07, dur: 0.1, vol: 0.14, rev: 0.25 });
        ruido(ctx, { t, branco: true, dur: 0.3, vol: 0.2, atk: 0.015, rev: 0.25, filtro: { tipo: 'bandpass', f: 1300, f1: 420, q: 1.6 } });
    },

    // ❤️ Batimento cardíaco (lub-dub)
    "SINTETIZADOR_CORACAO": (ctx, t) => {
        tom(ctx, { t, f0: 110, f1: 46, glide: 0.15, dur: 0.18, vol: 0.85, atk: 0.008 });
        tom(ctx, { t: t + 0.21, f0: 122, f1: 52, glide: 0.12, dur: 0.15, vol: 0.65, atk: 0.008 });
        ruido(ctx, { t, dur: 0.1, vol: 0.12, filtro: { tipo: 'lowpass', f: 220 } });
    },

    // 🍖 Barriga roncando
    "SINTETIZADOR_FOME": (ctx, t) => {
        const dur = 1.4;
        const osc = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const gMod = ctx.createGain();
        const f = ctx.createBiquadFilter();
        const gF = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(82, t);
        osc.frequency.linearRampToValueAtTime(48, t + dur);
        mod.type = 'sine';
        mod.frequency.setValueAtTime(15, t);
        mod.frequency.linearRampToValueAtTime(8, t + dur);
        gMod.gain.setValueAtTime(130, t);
        mod.connect(gMod); gMod.connect(f.frequency);
        f.type = 'lowpass'; f.frequency.setValueAtTime(150, t);
        f.Q.setValueAtTime(4, t);
        gF.gain.setValueAtTime(0.01, t);
        gF.gain.linearRampToValueAtTime(0.8 * volMul, t + 0.25);
        gF.gain.exponentialRampToValueAtTime(0.01, t + dur);
        osc.connect(f); f.connect(gF);
        saida(ctx, gF, 'sfx', 0.05, panGlobal);
        mod.start(t); osc.start(t);
        mod.stop(t + dur); osc.stop(t + dur);
        ruido(ctx, { t, dur: 1.1, vol: 0.12, atk: 0.2, filtro: { tipo: 'lowpass', f: 260, f1: 120 } });
    },

    // 🗡️ Golpe no ar
    "SINTETIZADOR_SWING": (ctx, t) => {
        ruido(ctx, { t, dur: 0.14, vol: 0.2, atk: 0.04, rate: rnd(0.9, 1.15), filtro: { tipo: 'bandpass', f: 400, f1: 1900, q: 1.1 } });
        tom(ctx, { t, f0: rnd(230, 260), f1: 100, dur: 0.1, vol: 0.07, atk: 0.02 });
    },

    // 🪓 Machadada na madeira
    "SINTETIZADOR_MADEIRA": (ctx, t) => {
        ruido(ctx, { t, dur: 0.05, vol: 0.32, atk: 0.001, filtro: { tipo: 'lowpass', f: 3200 } });
        tom(ctx, { t, tipo: 'triangle', f0: 190 * rnd(0.9, 1.12), f1: 70, dur: 0.13, vol: 0.36, atk: 0.003 });
        tom(ctx, { t, f0: 430 * rnd(0.9, 1.1), f1: 200, dur: 0.06, vol: 0.14, atk: 0.002 });
    },

    // 🌳 Árvore caindo: rangido + vento + impacto + folhas
    "SINTETIZADOR_ARVORE_CAIU": (ctx, t) => {
        tom(ctx, { t, tipo: 'sawtooth', f0: 300, f1: 170, dur: 0.4, vol: 0.09, atk: 0.1, vib: { f: 22, p: 25 }, filtro: { tipo: 'bandpass', f: 420, q: 4 } });
        ruido(ctx, { t: t + 0.1, dur: 0.6, vol: 0.2, atk: 0.3, filtro: { tipo: 'lowpass', f: 800, f1: 200 } });
        tom(ctx, { t: t + 0.45, f0: 95, f1: 28, glide: 0.45, dur: 0.6, vol: 0.75, atk: 0.01, rev: 0.2 });
        ruido(ctx, { t: t + 0.45, dur: 0.6, vol: 0.5, atk: 0.01, rev: 0.15, filtro: { tipo: 'lowpass', f: 650, f1: 100 } });
        ruido(ctx, { t: t + 0.45, branco: true, dur: 0.6, vol: 0.08, atk: 0.05, filtro: { tipo: 'bandpass', f: 3000, q: 0.7 } });
    },

    // ⛏️ Picareta na pedra
    "SINTETIZADOR_PICARETA": (ctx, t) => {
        tom(ctx, { t, tipo: 'triangle', f0: rnd(1650, 1900), f1: 950, dur: 0.11, vol: 0.22, atk: 0.002, rev: 0.1 });
        tom(ctx, { t, f0: rnd(3300, 3600), dur: 0.06, vol: 0.08, atk: 0.001 });
        tom(ctx, { t, f0: 200, f1: 90, dur: 0.08, vol: 0.28, atk: 0.002 });
        ruido(ctx, { t, branco: true, dur: 0.025, vol: 0.14, filtro: { tipo: 'bandpass', f: 4000, q: 1 } });
    },

    // 🪨 Pedra quebrando
    "SINTETIZADOR_PEDRA_QUEBRA": (ctx, t) => {
        ruido(ctx, { t, branco: true, dur: 0.1, vol: 0.34, atk: 0.002, filtro: { tipo: 'bandpass', f: 3000, f1: 800, q: 0.9 } });
        [0, 0.04, 0.09].forEach((atraso, i) => {
            tom(ctx, { t: t + atraso, tipo: 'square', f0: 340 - i * 80, f1: 95, dur: 0.09, vol: 0.16, filtro: { tipo: 'lowpass', f: 1800 } });
        });
        tom(ctx, { t, f0: 115, f1: 48, dur: 0.18, vol: 0.4 });
        for (let i = 0; i < 4; i++) {
            tom(ctx, { t: t + 0.1 + Math.random() * 0.25, tipo: 'triangle', f0: rnd(1200, 3000), f1: 500, dur: 0.04, vol: 0.05 });
        }
    },

    // 🍎 Colher fruta (pop suculento)
    "SINTETIZADOR_FRUTA": (ctx, t) => {
        tom(ctx, { t, f0: 520, f1: 880, glide: 0.07, dur: 0.1, vol: 0.2, rev: 0.1 });
        ruido(ctx, { t, branco: true, dur: 0.06, vol: 0.18, filtro: { tipo: 'bandpass', f: 2200, f1: 1200, q: 1.2 } });
        tom(ctx, { t: t + 0.05, f0: 1040, f1: 1560, dur: 0.07, vol: 0.07 });
    },

    // 😋 Comer (duas mordidas crocantes)
    "SINTETIZADOR_COMER": (ctx, t) => {
        [0, 0.15].forEach((atraso, i) => {
            ruido(ctx, { t: t + atraso, branco: true, dur: 0.07, vol: 0.22, atk: 0.002, filtro: { tipo: 'bandpass', f: 2400 - i * 500, f1: 900, q: 1.3 } });
            tom(ctx, { t: t + atraso, f0: 340 - i * 40, f1: 200, dur: 0.08, vol: 0.18 });
        });
        tom(ctx, { t: t + 0.3, f0: 180, f1: 120, dur: 0.1, vol: 0.1 });
    },

    // 🏹 Disparo do arco (soltar a corda)
    "SINTETIZADOR_ARCO": (ctx, t) => {
        ruido(ctx, { t, dur: 0.12, vol: 0.16, atk: 0.005, filtro: { tipo: 'bandpass', f: 1600, f1: 320, q: 1.2 } });
        tom(ctx, { t, tipo: 'triangle', f0: 420, f1: 190, dur: 0.24, vol: 0.22, atk: 0.003, vib: { f: 38, p: 18 }, rev: 0.1 });
        tom(ctx, { t, f0: 840, f1: 380, dur: 0.14, vol: 0.06, atk: 0.003 });
    },

    // 🏹 Esticando o arco (rangido de tensão)
    "SINTETIZADOR_ARCO_ESTICAR": (ctx, t) => {
        tom(ctx, { t, tipo: 'triangle', f0: 160, f1: 250, dur: 0.14, vol: 0.1, atk: 0.03, filtro: { tipo: 'bandpass', f: 620, q: 3 } });
        ruido(ctx, { t, dur: 0.12, vol: 0.05, atk: 0.04, filtro: { tipo: 'bandpass', f: 1100, q: 3 } });
    },

    // 💥 Pancada em zumbi/animal
    "SINTETIZADOR_ACERTO": (ctx, t) => {
        tom(ctx, { t, f0: 185, f1: 58, dur: 0.12, vol: 0.5, atk: 0.003 });
        ruido(ctx, { t, branco: true, dur: 0.07, vol: 0.3, atk: 0.002, filtro: { tipo: 'bandpass', f: 1800, f1: 600, q: 0.9 } });
        tom(ctx, { t, tipo: 'sawtooth', f0: 210, f1: 75, dur: 0.09, vol: 0.18, filtro: { tipo: 'lowpass', f: 600 } });
    },

    // 🤢 Zumbi cuspindo
    "SINTETIZADOR_CUSPE_DISPARO": (ctx, t) => {
        tom(ctx, { t, f0: 480, f1: 150, dur: 0.1, vol: 0.17, atk: 0.005 });
        ruido(ctx, { t, branco: true, dur: 0.1, vol: 0.2, atk: 0.005, filtro: { tipo: 'bandpass', f: 1800, f1: 900, q: 2.3 } });
        tom(ctx, { t: t + 0.04, f0: 260, f1: 420, dur: 0.06, vol: 0.06 });
    },

    // 🟢 Cuspe acertando (splat)
    "SINTETIZADOR_CUSPE_ACERTO": (ctx, t) => {
        ruido(ctx, { t, branco: true, dur: 0.26, vol: 0.3, atk: 0.012, rev: 0.1, filtro: { tipo: 'bandpass', f: 2100, f1: 600, q: 1.5 } });
        tom(ctx, { t, f0: 400, f1: 190, dur: 0.12, vol: 0.12 });
        tom(ctx, { t: t + 0.06, f0: 280, f1: 520, dur: 0.07, vol: 0.06 });
    },

    // ☢️ Contador Geiger
    "SINTETIZADOR_RADIACAO_TICK": (ctx, t) => {
        [0, 0.055, 0.1 + Math.random() * 0.05].forEach(atraso => {
            tom(ctx, { t: t + atraso, tipo: 'square', f0: rnd(1450, 1850), dur: 0.025, vol: 0.07, filtro: { tipo: 'highpass', f: 900 } });
            ruido(ctx, { t: t + atraso, branco: true, dur: 0.012, vol: 0.06, filtro: { tipo: 'highpass', f: 5000 } });
        });
    },

    // 🩸 Dano no jogador
    "SINTETIZADOR_DANO_JOGADOR": (ctx, t) => {
        tom(ctx, { t, f0: 150, f1: 45, dur: 0.19, vol: 0.5, atk: 0.004 });
        tom(ctx, { t, tipo: 'sawtooth', f0: 200, f1: 110, dur: 0.22, vol: 0.2, atk: 0.01, filtro: { tipo: 'bandpass', f: 520, f1: 320, q: 2 } });
        ruido(ctx, { t, dur: 0.1, vol: 0.2, atk: 0.002, filtro: { tipo: 'lowpass', f: 900 } });
    },

    // 😮‍💨 Cansaço / ofegante
    "SINTETIZADOR_OFEGANTE": (ctx, t) => {
        ruido(ctx, { t, dur: 0.38, vol: 0.18, atk: 0.08, filtro: { tipo: 'bandpass', f: 720, f1: 420, q: 2 } });
        ruido(ctx, { t, branco: true, dur: 0.3, vol: 0.03, atk: 0.08, filtro: { tipo: 'bandpass', f: 3000, q: 0.8 } });
    },

    // 🔦 Acender tocha
    "SINTETIZADOR_TOCHA_EQUIPAR": (ctx, t) => {
        ruido(ctx, { t, dur: 0.26, vol: 0.28, atk: 0.04, rev: 0.1, filtro: { tipo: 'bandpass', f: 450, f1: 1750, q: 1.4 } });
        tom(ctx, { t, f0: 125, f1: 58, dur: 0.14, vol: 0.3 });
        for (let i = 0; i < 4; i++) {
            tom(ctx, { t: t + 0.1 + Math.random() * 0.2, tipo: 'triangle', f0: rnd(1500, 3200), f1: 600, dur: 0.02, vol: 0.05 });
        }
    },

    // 🌱 Plantar
    "SINTETIZADOR_PLANTAR": (ctx, t) => {
        ruido(ctx, { t, dur: 0.14, vol: 0.26, atk: 0.005, filtro: { tipo: 'lowpass', f: 520 } });
        tom(ctx, { t, tipo: 'triangle', f0: 135, f1: 70, dur: 0.1, vol: 0.2 });
        ruido(ctx, { t: t + 0.05, branco: true, dur: 0.08, vol: 0.05, filtro: { tipo: 'bandpass', f: 2800, q: 0.8 } });
    },

    // 📦 Baú abrindo (rangido + trava)
    "SINTETIZADOR_BAU_ABRIR": (ctx, t) => {
        tom(ctx, { t, tipo: 'sawtooth', f0: 210, f1: 400, dur: 0.3, vol: 0.07, atk: 0.04, vib: { f: 26, p: 20 }, filtro: { tipo: 'bandpass', f: 560, q: 4 } });
        tom(ctx, { t: t + 0.27, tipo: 'triangle', f0: 260, f1: 150, dur: 0.1, vol: 0.18 });
        ruido(ctx, { t: t + 0.28, branco: true, dur: 0.02, vol: 0.1, filtro: { tipo: 'bandpass', f: 3500, q: 1 } });
    },

    // 📦 Baú fechando (baque + trava)
    "SINTETIZADOR_BAU_FECHAR": (ctx, t) => {
        tom(ctx, { t, tipo: 'sawtooth', f0: 380, f1: 210, dur: 0.18, vol: 0.05, atk: 0.03, filtro: { tipo: 'bandpass', f: 560, q: 4 } });
        tom(ctx, { t: t + 0.15, tipo: 'triangle', f0: 170, f1: 60, dur: 0.16, vol: 0.36, atk: 0.003 });
        ruido(ctx, { t: t + 0.15, dur: 0.06, vol: 0.18, filtro: { tipo: 'lowpass', f: 1500 } });
        ruido(ctx, { t: t + 0.2, branco: true, dur: 0.02, vol: 0.1, filtro: { tipo: 'bandpass', f: 3800, q: 1 } });
    },

    // 🎒 Abrir sacola (tecido)
    "SINTETIZADOR_SACOLA_ABRIR": (ctx, t) => {
        [0, 0.045, 0.09].forEach((atraso, i) => {
            ruido(ctx, { t: t + atraso, branco: true, dur: 0.07, vol: 0.14 - i * 0.03, atk: 0.01, filtro: { tipo: 'bandpass', f: 1200 + i * 350, q: 1.2 } });
        });
        tom(ctx, { t, tipo: 'triangle', f0: 230, f1: 160, dur: 0.08, vol: 0.06 });
    },

    // 🚪 Portão
    "SINTETIZADOR_PORTAO": (ctx, t) => {
        tom(ctx, { t, tipo: 'sawtooth', f0: 150, f1: 235, dur: 0.24, vol: 0.07, atk: 0.04, vib: { f: 20, p: 14 }, filtro: { tipo: 'bandpass', f: 400, q: 4 } });
        tom(ctx, { t: t + 0.2, tipo: 'triangle', f0: 210, f1: 100, dur: 0.12, vol: 0.2 });
        ruido(ctx, { t: t + 0.2, dur: 0.05, vol: 0.12, filtro: { tipo: 'lowpass', f: 1200 } });
    },

    // 🐟 Pescou! (arpejo + respingo)
    "SINTETIZADOR_PESCA_SUCESSO": (ctx, t) => {
        ruido(ctx, { t, branco: true, dur: 0.2, vol: 0.14, atk: 0.01, rev: 0.2, filtro: { tipo: 'bandpass', f: 1500, f1: 500, q: 1.3 } });
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            sino(ctx, t + 0.05 + i * 0.07, freq, 0.17, 0.3, 0.3);
        });
    },

    "SINTETIZADOR_PESCA_FALHA": (ctx, t) => {
        tom(ctx, { t, tipo: 'sawtooth', f0: 640, f1: 170, dur: 0.22, vol: 0.18, filtro: { tipo: 'lowpass', f: 1800, f1: 400 } });
        tom(ctx, { t: t + 0.2, f0: 380, f1: 150, dur: 0.1, vol: 0.18, rev: 0.15 });
        ruido(ctx, { t: t + 0.2, branco: true, dur: 0.14, vol: 0.08, filtro: { tipo: 'bandpass', f: 900, q: 1.5 } });
    },

    // 🛡️ Pedido de clã
    "SINTETIZADOR_CLA_PEDIDO": (ctx, t) => {
        [587.33, 880.0].forEach((freq, i) => sino(ctx, t + i * 0.09, freq, 0.15, 0.3, 0.3));
    },

    // 🛡️ Clã aceito
    "SINTETIZADOR_CLA_ACEITO": (ctx, t) => {
        [523.25, 659.25, 1046.5].forEach((freq, i) => sino(ctx, t + i * 0.07, freq, 0.16, 0.32, 0.35));
        tom(ctx, { t: t + 0.14, tipo: 'triangle', f0: 261.63, dur: 0.4, vol: 0.08, rev: 0.3 });
    },

    // 💬 Mensagem de chat (bolha)
    "SINTETIZADOR_CHAT_MSG": (ctx, t) => {
        tom(ctx, { t, f0: 660, f1: 920, glide: 0.035, dur: 0.06, vol: 0.08, atk: 0.004 });
        tom(ctx, { t: t + 0.03, f0: 1320, f1: 1840, glide: 0.03, dur: 0.05, vol: 0.035 });
    },

    // 🐰 Coelho
    "SINTETIZADOR_COELHO": (ctx, t) => {
        tom(ctx, { t, f0: 950, f1: 1350, glide: 0.06, dur: 0.09, vol: 0.1, atk: 0.008 });
        tom(ctx, { t: t + 0.09, f0: 1100, f1: 1600, glide: 0.05, dur: 0.07, vol: 0.07, atk: 0.008 });
    },

    // 🔨 Carpintaria: 2–3 marteladas rápidas (baque na madeira + tilintar do prego)
    "SINTETIZADOR_CARPINTARIA": (ctx, t) => {
        const n = Math.random() < 0.55 ? 3 : 2;
        let a = t;
        for (let i = 0; i < n; i++) {
            const v = rnd(0.9, 1.1);
            const ultima = i === n - 1;
            tom(ctx, { t: a, tipo: 'triangle', f0: 210 * rnd(0.92, 1.1), f1: 80, dur: 0.12, vol: 0.4 * v, atk: 0.002 });
            tom(ctx, { t: a, f0: 520 * rnd(0.9, 1.1), f1: 230, dur: 0.05, vol: 0.16 * v, atk: 0.001 });
            ruido(ctx, { t: a, dur: 0.04, vol: 0.3 * v, atk: 0.001, filtro: { tipo: 'lowpass', f: 2800 } });
            tom(ctx, { t: a, tipo: 'triangle', f0: 2900 * rnd(0.95, 1.05), f1: 2500, dur: ultima ? 0.16 : 0.07, vol: ultima ? 0.09 : 0.05, atk: 0.001, rev: 0.15 });
            ruido(ctx, { t: a, branco: true, dur: 0.015, vol: 0.08, filtro: { tipo: 'bandpass', f: 3800, q: 1 } });
            a += rnd(0.14, 0.2);
        }
    },

    // 🎣 Peixe mordeu! Alerta bem audível: boia afundando + dois "plim" ascendentes
    "SINTETIZADOR_PESCA_MORDEU": (ctx, t) => {
        tom(ctx, { t, f0: 620, f1: 150, glide: 0.09, dur: 0.12, vol: 0.3, rev: 0.2 });
        ruido(ctx, { t, branco: true, dur: 0.2, vol: 0.16, atk: 0.01, rev: 0.2, filtro: { tipo: 'bandpass', f: 1500, f1: 500, q: 1.4 } });
        sino(ctx, t + 0.08, 1318.5, 0.2, 0.28, 0.25);
        sino(ctx, t + 0.2, 1760, 0.22, 0.4, 0.3);
        tom(ctx, { t: t + 0.1, tipo: 'triangle', f0: 1200, f1: 2400, dur: 0.12, vol: 0.04 });
    },

    // 🧟 Zumbi comum: gemido rouco com dois formantes e respiração
    "ZUMBI_VOZ_NORMAL": (ctx, t) => {
        const f = rnd(105, 135), d = rnd(0.75, 1.0);
        tom(ctx, { t, tipo: 'sawtooth', f0: f * 1.1, f1: f * 0.72, glide: d, dur: d, vol: 0.2, atk: 0.12, rel: d * 0.4, vib: { f: rnd(5, 8), p: f * 0.05 }, rev: 0.18, filtros: [{ tipo: 'bandpass', f: 520, f1: 380, q: 3 }, { tipo: 'lowpass', f: 1400 }] });
        tom(ctx, { t, tipo: 'sawtooth', f0: f * 1.1, f1: f * 0.72, glide: d, dur: d, vol: 0.1, atk: 0.14, rel: d * 0.4, detune: 14, vib: { f: rnd(5, 8), p: f * 0.05 }, rev: 0.18, filtros: [{ tipo: 'bandpass', f: 1050, f1: 760, q: 4 }] });
        ruido(ctx, { t, dur: d, vol: 0.09, atk: 0.15, rev: 0.15, filtro: { tipo: 'bandpass', f: 900, f1: 500, q: 1.5 } });
    },

    // 💪 Brute: rosnado grave e pesado, com trepidação
    "ZUMBI_VOZ_BRUTE": (ctx, t) => {
        const d = rnd(0.9, 1.2);
        tom(ctx, { t, tipo: 'sawtooth', f0: 78, f1: 48, glide: d, dur: d, vol: 0.34, atk: 0.1, rel: d * 0.4, vib: { f: rnd(11, 16), p: 9 }, rev: 0.22, filtros: [{ tipo: 'lowpass', f: 650, f1: 300, q: 2 }] });
        tom(ctx, { t, tipo: 'square', f0: 39, f1: 30, dur: d, vol: 0.2, atk: 0.12, vib: { f: 22, p: 6 }, filtro: { tipo: 'lowpass', f: 160 } });
        tom(ctx, { t, f0: 44, dur: d, vol: 0.28, atk: 0.1 });
        ruido(ctx, { t, dur: d, vol: 0.14, atk: 0.15, rev: 0.2, filtro: { tipo: 'bandpass', f: 260, q: 1.2 } });
    },

    // ☣️ Spitter / Radioativo: gorgolejo ácido, chiado e bolhas
    "ZUMBI_VOZ_ACIDO": (ctx, t) => {
        const d = rnd(0.55, 0.8);
        tom(ctx, { t, tipo: 'sawtooth', f0: rnd(240, 300), f1: 170, glide: d, dur: d, vol: 0.13, atk: 0.05, vib: { f: rnd(28, 36), p: 70 }, rev: 0.2, filtros: [{ tipo: 'bandpass', f: 900, f1: 1800, q: 4 }] });
        ruido(ctx, { t, branco: true, dur: d, vol: 0.15, atk: 0.04, rev: 0.15, filtro: { tipo: 'bandpass', f: 2600, f1: 1000, q: 2.5 } });
        for (let i = 0; i < 4; i++) {
            tom(ctx, { t: t + Math.random() * d, f0: rnd(300, 500), f1: rnd(700, 1100), glide: 0.05, dur: 0.06, vol: 0.06, rev: 0.2 });
        }
    },

    // ☠️ Morte do zumbi comum: último gemido, suspiro e corpo caindo
    "ZUMBI_MORTE": (ctx, t) => {
        const f = rnd(120, 150);
        tom(ctx, { t, tipo: 'sawtooth', f0: f * 1.2, f1: f * 0.45, glide: 0.7, dur: 0.8, vol: 0.22, atk: 0.02, rel: 0.5, vib: { f: 6, p: f * 0.06 }, rev: 0.2, filtros: [{ tipo: 'bandpass', f: 620, f1: 260, q: 2.5 }, { tipo: 'lowpass', f: 1500 }] });
        ruido(ctx, { t, dur: 0.5, vol: 0.12, atk: 0.02, filtro: { tipo: 'bandpass', f: 800, f1: 300, q: 1.2 } });
        tom(ctx, { t: t + 0.55, f0: 110, f1: 40, glide: 0.15, dur: 0.25, vol: 0.4, atk: 0.004 });
        ruido(ctx, { t: t + 0.55, dur: 0.14, vol: 0.22, atk: 0.003, filtro: { tipo: 'lowpass', f: 700 } });
    },

    // ☠️ Morte do Brute: urro grave descendente e queda pesada
    "ZUMBI_MORTE_BRUTE": (ctx, t) => {
        tom(ctx, { t, tipo: 'sawtooth', f0: 95, f1: 32, glide: 1.0, dur: 1.15, vol: 0.34, atk: 0.04, rel: 0.6, vib: { f: 13, p: 8 }, rev: 0.25, filtros: [{ tipo: 'lowpass', f: 600, f1: 200, q: 2 }] });
        ruido(ctx, { t, dur: 0.9, vol: 0.12, atk: 0.05, rev: 0.2, filtro: { tipo: 'bandpass', f: 240, q: 1.2 } });
        tom(ctx, { t: t + 0.8, f0: 80, f1: 26, glide: 0.3, dur: 0.5, vol: 0.65, atk: 0.005, rev: 0.2 });
        ruido(ctx, { t: t + 0.8, dur: 0.3, vol: 0.35, atk: 0.004, rev: 0.15, filtro: { tipo: 'lowpass', f: 600, f1: 120 } });
    },

    // ☠️ Morte do Spitter / Radioativo: gorgolejo derretendo + chiado
    "ZUMBI_MORTE_ACIDO": (ctx, t) => {
        tom(ctx, { t, tipo: 'sawtooth', f0: 280, f1: 90, glide: 0.8, dur: 0.9, vol: 0.14, atk: 0.03, vib: { f: 30, p: 80 }, rev: 0.2, filtros: [{ tipo: 'bandpass', f: 1500, f1: 400, q: 3.5 }] });
        ruido(ctx, { t, branco: true, dur: 1.0, vol: 0.17, atk: 0.05, rev: 0.2, filtro: { tipo: 'bandpass', f: 2800, f1: 700, q: 2 } });
        for (let i = 0; i < 6; i++) {
            tom(ctx, { t: t + Math.random() * 0.9, f0: rnd(280, 480), f1: rnd(700, 1100), glide: 0.05, dur: 0.06, vol: 0.06, rev: 0.2 });
        }
        tom(ctx, { t: t + 0.5, f0: 120, f1: 50, dur: 0.2, vol: 0.3 });
    }
};

const LIMITE_SOM_MS = {
    "SINTETIZADOR_SELECIONAR": 20,
    "SINTETIZADOR_CORACAO": 120,
    "SINTETIZADOR_FOME": 400,
    "SINTETIZADOR_RADIACAO_TICK": 40,
    "SINTETIZADOR_CARPINTARIA": 250,
    "ZUMBI_VOZ_NORMAL": 120,
    "ZUMBI_VOZ_BRUTE": 120,
    "ZUMBI_VOZ_ACIDO": 120,
    "ZUMBI_MORTE": 60,
    "ZUMBI_MORTE_BRUTE": 60,
    "ZUMBI_MORTE_ACIDO": 60
};
const ultimoTocado = {};

// opcoes opcionais: { vol: 0..1.5, pan: -1..1 } (ex.: som posicional)
export function tocarSom(som, opcoes) {
    if (!som || !sfxAtivo()) return;
    const fn = SFX[som];
    if (!fn) return;
    const agora = performance.now();
    if (agora - (ultimoTocado[som] || 0) < (LIMITE_SOM_MS[som] ?? 28)) return;
    ultimoTocado[som] = agora;

    // posicional: { x, y } do som no mundo (esquerda/direita + distância em relação ao jogador)
    let pos = { vol: 1, pan: opcoes?.pan ?? 0, lp: 0 };
    if (opcoes && Number.isFinite(opcoes.x) && Number.isFinite(opcoes.y)) {
        pos = calcularPosicional(opcoes.x, opcoes.y, opcoes.alcance);
        if (!pos || pos.vol < 0.015) return;
    }
    const ctx = getAudioContext();
    comPosicao({ vol: (opcoes?.vol ?? 1) * pos.vol, pan: pos.pan, lp: pos.lp }, () => {
        try {
            fn(ctx, ctx.currentTime + 0.005);
        } catch (e) {}
    });
}

// 💣 PAVIO & EXPLOSÃO PRÓPRIA DO ZUMBI BOMBER
let ultimoPavioAt = 0;
// x, y opcionais: posição da bomba (posicional). Sem x/y mantém o comportamento por fatorDist.
export function tocarSomPavio(progresso = 0, fatorDist = 1, x, y) {
    if (!sfxAtivo()) return;
    const agora = Date.now();
    if (agora - ultimoPavioAt < 70) return;
    ultimoPavioAt = agora;
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 800) : { vol: 1, pan: 0, lp: 0 };
    if (!pos) return;
    const ctx = getAudioContext();
    comPosicao(pos, () => {
        try {
            const t = ctx.currentTime;
            tom(ctx, { t, tipo: 'triangle', f0: 950 + progresso * 850, dur: 0.05, vol: 0.14 * fatorDist, atk: 0.006 });
            ruido(ctx, { t, branco: true, dur: 0.05, vol: 0.06 * fatorDist, filtro: { tipo: 'highpass', f: 5500 } });
        } catch (e) {}
    });
}

// x, y opcionais: posição da explosão (alcance maior que sons comuns)
export function tocarSomExplosao(isToxic = false, x, y) {
    if (!sfxAtivo()) return;
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 1500) : { vol: 1, pan: 0, lp: 0 };
    if (!pos || pos.vol < 0.015) return;
    const ctx = getAudioContext();
    comPosicao(pos, () => explosaoInterna(ctx, isToxic));
}

function explosaoInterna(ctx, isToxic) {
    try {
        const t = ctx.currentTime + 0.003;
        // 1. Onda de choque sub-grave
        tom(ctx, { t, f0: 140, f1: 24, glide: 0.5, dur: 0.62, vol: 0.85, atk: 0.012, rev: 0.2 });
        // 2. Estalo inicial
        ruido(ctx, { t, branco: true, dur: 0.09, vol: 0.5, atk: 0.002, rev: 0.1, filtro: { tipo: 'highpass', f: 1800 } });
        // 3. Corpo da explosão
        ruido(ctx, { t, dur: 0.85, vol: 0.7, atk: 0.015, rev: 0.35, filtro: { tipo: 'lowpass', f: 1800, f1: 120, q: 0.8 } });
        // 4. Estilhaços
        ruido(ctx, { t: t + 0.05, branco: true, dur: 0.5, vol: 0.3, atk: 0.01, rev: 0.3, filtro: { tipo: 'bandpass', f: 3200, f1: 900, q: 0.7 } });
        // 5. Detritos caindo
        for (let i = 0; i < 6; i++) {
            tom(ctx, { t: t + 0.12 + Math.random() * 0.5, tipo: 'triangle', f0: rnd(900, 2600), f1: rnd(300, 600), dur: 0.05, vol: 0.05, rev: 0.2 });
        }
        // 6. Chiado ácido (mutante tóxico)
        if (isToxic) {
            ruido(ctx, { t: t + 0.05, branco: true, dur: 0.9, vol: 0.26, atk: 0.1, rev: 0.25, filtro: { tipo: 'bandpass', f: 2100, f1: 800, q: 2 } });
            for (let i = 0; i < 7; i++) {
                tom(ctx, { t: t + 0.2 + Math.random() * 0.6, f0: rnd(300, 500), f1: rnd(600, 900), dur: 0.07, vol: 0.06, rev: 0.2 });
            }
        }
    } catch (e) {}
}

// 🎣 MOLINETE DA PESCA
let ultimoMolineteAt = 0;
export function tocarSomMolinete(tensao = 0.5, forcar = false) {
    if (!sfxAtivo()) return;
    const agora = Date.now();
    const intervalo = forcar ? 45 : Math.max(95, 220 - tensao * 110);
    if (agora - ultimoMolineteAt < intervalo) return;
    ultimoMolineteAt = agora;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        const ten = Math.max(0, Math.min(1, tensao));
        tom(ctx, { t, tipo: 'triangle', f0: 850 + ten * 750, dur: 0.03, vol: forcar ? 0.09 : 0.045, atk: 0.003 });
        ruido(ctx, { t, branco: true, dur: 0.02, vol: forcar ? 0.05 : 0.025, filtro: { tipo: 'bandpass', f: 3200, q: 2 } });
    } catch (e) {}
}

// 👣 PASSOS E ÁGUA (alternando esquerda/direita, com variação)
let stepCooldown = 0, ladoPasso = 1, bolhaCooldown = 0;

// 🫧 Bolhas de quem nada (várias bolhinhas subindo)
export function tocarSomBolhas(intens = 1) {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.003;
        const n = 2 + ((Math.random() * 3) | 0);
        let a = t;
        for (let i = 0; i < n; i++) {
            const f = rnd(380, 720);
            tom(ctx, { t: a, f0: f, f1: f * rnd(1.8, 2.6), glide: 0.07, dur: 0.1, vol: 0.07 * intens, atk: 0.004, pan: rnd(-0.3, 0.3), rev: 0.12 });
            a += rnd(0.04, 0.11);
        }
        ruido(ctx, { t, branco: true, dur: 0.18, vol: 0.03 * intens, atk: 0.01, rev: 0.1, filtro: { tipo: 'bandpass', f: 2500, f1: 1400, q: 1.5 } });
    } catch (e) {}
}

export function atualizarSomPassos(andando, naAgua, correndo, naAreia, dt = 1) {
    if (!andando || !sfxAtivo()) {
        stepCooldown = Math.min(stepCooldown, 8);
        return;
    }
    if (naAgua) {
        bolhaCooldown -= dt;
        if (bolhaCooldown <= 0) {
            bolhaCooldown = rnd(35, 85);
            if (Math.random() < 0.7) tocarSomBolhas(correndo ? 1.2 : 1);
        }
    }
    stepCooldown -= dt;
    if (stepCooldown > 0) return;
    stepCooldown = naAgua ? (correndo ? 14 : 20) : (correndo ? 11 : 17);

    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.003;
        ladoPasso *= -1;
        const pan = ladoPasso * 0.07;
        const v = rnd(0.85, 1.15);
        if (naAgua) {
            ruido(ctx, { t, branco: true, dur: 0.16, vol: 0.12 * v, atk: 0.01, pan, rev: 0.12, filtro: { tipo: 'bandpass', f: rnd(800, 1100), f1: 420, q: 1.3 } });
            tom(ctx, { t: t + 0.01, f0: rnd(300, 420), f1: rnd(120, 160), dur: 0.07, vol: 0.05, pan });
        } else if (naAreia) {
            ruido(ctx, { t, branco: true, dur: 0.09, vol: 0.07 * v, atk: 0.008, pan, filtro: { tipo: 'bandpass', f: rnd(1500, 2000), q: 0.9 } });
            ruido(ctx, { t, dur: 0.05, vol: 0.05 * v, pan, filtro: { tipo: 'lowpass', f: 380 } });
        } else {
            ruido(ctx, { t, dur: 0.06, vol: 0.11 * v, pan, filtro: { tipo: 'lowpass', f: rnd(320, 460) } });
            ruido(ctx, { t: t + 0.01, branco: true, dur: 0.05, vol: 0.025 * v, pan, filtro: { tipo: 'bandpass', f: rnd(2400, 3400), q: 0.8 } });
            tom(ctx, { t, f0: rnd(95, 120), f1: 55, dur: 0.06, vol: 0.06 * v, pan });
        }
    } catch (e) {}
}

// 🔥 FOGUEIRA CREPITANDO POR PROXIMIDADE
let fireNode = null, fireGain = null, fireFilter = null;
let fireNode2 = null, fireGain2 = null, fireFilter2 = null;
let fireParando = false, fireToken = 0, firePopTimer = 0, firePan = null;

function limparFogueira(nos) {
    for (const n of nos) {
        try { n.stop?.(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
    }
}

// dx (opcional): diferença de X entre a fogueira mais próxima e o jogador, para o som vir do lado certo
export function atualizarSomFogueira(ativo, distMaisPerto = Infinity, dx = 0) {
    const alcance = 420;
    const intensidade = (ativo && sfxAtivo() && distMaisPerto < alcance)
        ? Math.pow(1 - distMaisPerto / alcance, 1.3)
        : 0;

    if (intensidade <= 0.01) {
        if (fireGain && ctxAudio && !fireParando) {
            fireParando = true;
            const meuToken = ++fireToken;
            const nos = [fireNode, fireFilter, fireGain, fireNode2, fireFilter2, fireGain2, firePan];
            try {
                const t = ctxAudio.currentTime;
                fireGain.gain.setTargetAtTime(0.0001, t, 0.15);
                fireGain2.gain.setTargetAtTime(0.0001, t, 0.15);
            } catch (e) {}
            setTimeout(() => {
                if (meuToken !== fireToken) return;
                limparFogueira(nos);
                fireNode = fireGain = fireFilter = null;
                fireNode2 = fireGain2 = fireFilter2 = null;
                firePan = null;
                fireParando = false;
            }, 800);
        }
        return;
    }

    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (fireParando) { fireToken++; fireParando = false; }
        if (!fireNode) {
            // Camada 1: corpo grave da chama
            fireNode = ctx.createBufferSource();
            fireNode.buffer = getNoiseBuffer(ctx);
            fireNode.loop = true;
            fireFilter = ctx.createBiquadFilter();
            fireFilter.type = 'bandpass';
            fireFilter.frequency.setValueAtTime(700, t);
            fireFilter.Q.setValueAtTime(0.8, t);
            fireGain = ctx.createGain();
            fireGain.gain.setValueAtTime(0.0001, t);
            fireNode.connect(fireFilter); fireFilter.connect(fireGain);
            firePan = ctx.createStereoPanner();
            fireGain.connect(firePan);
            saida(ctx, firePan, 'sfx', 0);

            // Camada 2: chiado agudo da lenha
            fireNode2 = ctx.createBufferSource();
            fireNode2.buffer = getWhiteBuffer(ctx);
            fireNode2.loop = true;
            fireFilter2 = ctx.createBiquadFilter();
            fireFilter2.type = 'highpass';
            fireFilter2.frequency.setValueAtTime(3800, t);
            fireGain2 = ctx.createGain();
            fireGain2.gain.setValueAtTime(0.0001, t);
            fireNode2.connect(fireFilter2); fireFilter2.connect(fireGain2);
            fireGain2.connect(firePan);

            fireNode.start();
            fireNode2.start(0, 0.3);
        }
        fireGain.gain.setTargetAtTime(0.085 * intensidade, t, 0.12);
        fireGain2.gain.setTargetAtTime(0.012 * intensidade, t, 0.12);
        fireFilter.frequency.setTargetAtTime(560 + Math.random() * 380, t, 0.08);
        firePan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (Number(dx) || 0) / LARGURA_PAN)) * 0.8, t, 0.1);

        // Estalos de madeira queimando
        firePopTimer++;
        if (firePopTimer > 8 && Math.random() < 0.2) {
            firePopTimer = 0;
            tom(ctx, { t, tipo: 'triangle', f0: rnd(1400, 3200), f1: 500, dur: 0.028, vol: 0.05 * intensidade, atk: 0.001, pan: rnd(-0.3, 0.3) });
            ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.05 * intensidade, filtro: { tipo: 'bandpass', f: rnd(2500, 5000), q: 1 } });
        }
    } catch (e) {}
}

// ───────────── LOOPS AMBIENTE GENÉRICOS (rio e tocha) ─────────────
function pararLoop(l, aoLimpar) {
    if (!l || l.parando) return;
    if (!ctxAudio || ctxAudio.state !== 'running') {
        for (const n of l.nos) { try { n.stop?.(); } catch (e) {} try { n.disconnect(); } catch (e) {} }
        aoLimpar();
        return;
    }
    l.parando = true;
    const tk = ++l.token;
    try {
        const t = ctxAudio.currentTime;
        l.gains.forEach(g => g.gain.setTargetAtTime(0.0001, t, 0.18));
    } catch (e) {}
    setTimeout(() => {
        if (tk !== l.token) return;
        for (const n of l.nos) {
            try { n.stop?.(); } catch (e) {}
            try { n.disconnect(); } catch (e) {}
        }
        aoLimpar();
    }, 1000);
}

function retomarLoop(l) {
    if (l.parando) { l.token++; l.parando = false; }
}

function fonteLoop(ctx, l, branco, offset, ...filtros) {
    const src = ctx.createBufferSource();
    src.buffer = branco ? getWhiteBuffer(ctx) : getNoiseBuffer(ctx);
    src.loop = true;
    let ult = src;
    l.nos.push(src);
    for (const fl of filtros) {
        const f = ctx.createBiquadFilter();
        f.type = fl.tipo;
        f.frequency.value = fl.f;
        f.Q.value = fl.q ?? 0.7;
        ult.connect(f);
        ult = f;
        l.nos.push(f);
    }
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    ult.connect(g);
    l.nos.push(g);
    l.gains.push(g);
    src.start(0, offset);
    return g;
}

function lfoLoop(ctx, l, freq, alvoGain) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = freq;
    const lg = ctx.createGain();
    lg.gain.value = 0;
    lfo.connect(lg);
    lg.connect(alvoGain.gain);
    lfo.start();
    l.nos.push(lfo, lg);
    return lg;
}

// 🌊 RIO / ONDAS POR PROXIMIDADE (igual à fogueira)
// Chame todo frame: atualizarSomRio(true, distanciaAteAAguaMaisPerto, dxOpcional)
let rio = null, rioMarolaAt = 0;

export function atualizarSomRio(ativo, distMaisPerto = Infinity, dx = 0) {
    const alcance = 520;
    const I = (ativo && sfxAtivo() && distMaisPerto < alcance) ? Math.pow(1 - distMaisPerto / alcance, 1.2) : 0;
    if (I <= 0.01) {
        pararLoop(rio, () => { rio = null; });
        return;
    }
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (!rio) {
            const l = { nos: [], gains: [], parando: false, token: 0 };
            l.pan = ctx.createStereoPanner();
            l.nos.push(l.pan);
            l.corpo = fonteLoop(ctx, l, false, 0, { tipo: 'lowpass', f: 650, q: 0.7 });
            l.corr = fonteLoop(ctx, l, true, 0.2, { tipo: 'bandpass', f: 1900, q: 0.5 });
            l.onda = fonteLoop(ctx, l, false, 0.9, { tipo: 'bandpass', f: 520, q: 0.9 });
            for (const g of [l.corpo, l.corr, l.onda]) g.connect(l.pan);
            saida(ctx, l.pan, 'sfx', 0.06);
            l.lfoCorr = lfoLoop(ctx, l, 0.17, l.corr);
            l.lfoOnda = lfoLoop(ctx, l, 0.11, l.onda);
            rio = l;
        }
        retomarLoop(rio);
        rio.corpo.gain.setTargetAtTime(0.075 * I, t, 0.15);
        rio.corr.gain.setTargetAtTime(0.03 * I, t, 0.15);
        rio.lfoCorr.gain.setTargetAtTime(0.015 * I, t, 0.15);
        rio.onda.gain.setTargetAtTime(0.03 * I, t, 0.15);
        rio.lfoOnda.gain.setTargetAtTime(0.03 * I, t, 0.15);
        rio.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (Number(dx) || 0) / LARGURA_PAN)) * 0.8, t, 0.1);

        // marolas ocasionais batendo na margem
        const agora = Date.now();
        if (agora > rioMarolaAt) {
            rioMarolaAt = agora + rnd(1800, 4200);
            ruido(ctx, { t, dur: 1.2, vol: 0.06 * I, atk: 0.45, rev: 0.2, pan: Math.max(-1, Math.min(1, (Number(dx) || 0) / LARGURA_PAN)) * 0.8, filtro: { tipo: 'bandpass', f: 700, f1: 1500, q: 0.8 } });
            if (Math.random() < 0.5) tom(ctx, { t: t + rnd(0.2, 0.9), f0: rnd(320, 520), f1: rnd(700, 1000), glide: 0.05, dur: 0.07, vol: 0.03 * I, rev: 0.2 });
        }
    } catch (e) {}
}

// 🔦 CHIADO SUTIL DE CHAMA AO SEGURAR A TOCHA
let tocha = null, tochaPopAt = 0;

export function atualizarSomTocha(ativo) {
    if (!(ativo && sfxAtivo())) {
        pararLoop(tocha, () => { tocha = null; });
        return;
    }
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (!tocha) {
            const l = { nos: [], gains: [], parando: false, token: 0 };
            l.chiado = fonteLoop(ctx, l, true, 0.1, { tipo: 'highpass', f: 2800 }, { tipo: 'bandpass', f: 4200, q: 0.7 });
            l.corpo = fonteLoop(ctx, l, false, 0.5, { tipo: 'bandpass', f: 600, q: 1 });
            for (const g of [l.chiado, l.corpo]) saida(ctx, g, 'sfx', 0.02);
            l.tremulo = lfoLoop(ctx, l, 6.5, l.corpo);
            tocha = l;
        }
        retomarLoop(tocha);
        tocha.chiado.gain.setTargetAtTime(0.011, t, 0.15);
        tocha.corpo.gain.setTargetAtTime(0.016, t, 0.15);
        tocha.tremulo.gain.setTargetAtTime(0.005, t, 0.15);

        const agora = Date.now();
        if (agora > tochaPopAt) {
            tochaPopAt = agora + rnd(700, 2300);
            tom(ctx, { t, tipo: 'triangle', f0: rnd(1500, 3000), f1: 600, dur: 0.025, vol: 0.03, atk: 0.001 });
            ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.03, filtro: { tipo: 'bandpass', f: rnd(2500, 5000), q: 1 } });
        }
    } catch (e) {}
}

// 🧟 VOZES DE ZUMBI (posicionais). tipo: normal | brute | spitter | radioativo | bomber. evento: voz | morte
export function tocarSomZumbi(tipo = 'normal', x, y, evento = 'voz') {
    const grupo = tipo === 'brute' ? 'BRUTE' : (tipo === 'spitter' || tipo === 'radioativo') ? 'ACIDO' : 'NORMAL';
    const id = evento === 'morte'
        ? (grupo === 'NORMAL' ? 'ZUMBI_MORTE' : 'ZUMBI_MORTE_' + grupo)
        : 'ZUMBI_VOZ_' + grupo;
    tocarSom(id, { x, y, alcance: grupo === 'BRUTE' ? 900 : 700 });
}

// 🪈 FLAUTA SUAVE (usada nos stingers e como instrumento)
function flauta(ctx, t, f, vol, dur, rev = 0.5, canal = 'music') {
    const atk = Math.min(0.14, dur * 0.3);
    tom(ctx, { t, canal, f0: f, dur, vol, atk, rel: dur * 0.5, vib: { f: 5, p: f * 0.004 }, rev, filtro: { tipo: 'lowpass', f: 3600 } });
    tom(ctx, { t, canal, tipo: 'triangle', f0: f * 2, dur: dur * 0.8, vol: vol * 0.1, atk, rev });
    ruido(ctx, { t, canal, dur: dur * 0.6, vol: vol * 0.07, atk: 0.1, rev, filtro: { tipo: 'bandpass', f: f * 2, q: 6 } });
}

// 🌅🌆 STINGER DE TRANSIÇÃO: acorde suave de flauta + sino marcando amanhecer/anoitecer
export function tocarStinger(tipo = 'amanhecer') {
    if (!musicAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.05;
        if (tipo === 'amanhecer') {
            // Ré maior com sétima: sobe luminoso
            [587.33, 739.99, 880.0, 1108.73].forEach((f, i) => flauta(ctx, t + i * 0.11, f, 0.09, 2.8 - i * 0.15, 0.55));
            sino(ctx, t + 0.5, 1174.66, 0.07, 2.4, 0.6, 'music');
            sino(ctx, t + 0.62, 1480.0, 0.05, 2.2, 0.6, 'music');
            tom(ctx, { t, canal: 'music', f0: 146.83, dur: 3.0, vol: 0.05, atk: 0.5, rel: 1.5, rev: 0.4 });
        } else {
            // Lá menor com nona: desce misterioso
            [880.0, 659.25, 523.25, 440.0].forEach((f, i) => flauta(ctx, t + i * 0.2, f, 0.09, 2.8 - i * 0.2, 0.6));
            sino(ctx, t + 0.7, 987.77, 0.06, 2.6, 0.65, 'music');
            sino(ctx, t + 0.9, 659.25, 0.05, 2.4, 0.65, 'music');
            tom(ctx, { t, canal: 'music', f0: 110.0, dur: 3.2, vol: 0.06, atk: 0.6, rel: 1.6, rev: 0.4 });
            tom(ctx, { t, canal: 'music', f0: 164.81, dur: 3.2, vol: 0.03, atk: 0.7, rel: 1.6, rev: 0.4 });
        }
    } catch (e) {}
}

// 🌧️ CHUVA EM CAMADAS (corpo grave + chiado médio + gotas agudas)
let rainAudioNode = null, rainGainNode = null, rainFilterNode = null, rainExtras = [];
let rainStopping = false, rainStopToken = 0;

export function iniciarSomChuva() {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    if (rainAudioNode) {
        if (rainStopping) {
            rainStopToken++;
            rainStopping = false;
            try {
                const t = ctx.currentTime;
                rainGainNode.gain.cancelScheduledValues(t);
                rainGainNode.gain.setValueAtTime(Math.max(0.001, rainGainNode.gain.value), t);
                rainGainNode.gain.linearRampToValueAtTime(0.24, t + 1.0);
            } catch (e) {}
        }
        return;
    }

    const t = ctx.currentTime;
    rainGainNode = ctx.createGain();
    rainGainNode.gain.setValueAtTime(0.001, t);
    rainGainNode.gain.linearRampToValueAtTime(0.24, t + 1.5);

    rainAudioNode = ctx.createBufferSource();
    rainAudioNode.buffer = getNoiseBuffer(ctx);
    rainAudioNode.loop = true;
    rainFilterNode = ctx.createBiquadFilter();
    rainFilterNode.type = 'lowpass';
    rainFilterNode.frequency.setValueAtTime(1150, t);
    rainAudioNode.connect(rainFilterNode);
    rainFilterNode.connect(rainGainNode);

    const mid = ctx.createBufferSource();
    mid.buffer = getWhiteBuffer(ctx);
    mid.loop = true;
    const midF = ctx.createBiquadFilter();
    midF.type = 'bandpass';
    midF.frequency.setValueAtTime(2400, t);
    midF.Q.setValueAtTime(0.5, t);
    const midG = ctx.createGain();
    midG.gain.setValueAtTime(0.07, t);
    mid.connect(midF); midF.connect(midG); midG.connect(rainGainNode);

    const hi = ctx.createBufferSource();
    hi.buffer = getWhiteBuffer(ctx);
    hi.loop = true;
    hi.playbackRate.setValueAtTime(1.07, t);
    const hiF = ctx.createBiquadFilter();
    hiF.type = 'highpass';
    hiF.frequency.setValueAtTime(5200, t);
    const hiG = ctx.createGain();
    hiG.gain.setValueAtTime(0.03, t);
    hi.connect(hiF); hiF.connect(hiG); hiG.connect(rainGainNode);

    rainExtras = [mid, midF, midG, hi, hiF, hiG];
    saida(ctx, rainGainNode, 'sfx', 0.08);
    rainAudioNode.start();
    mid.start(0, 0.4);
    hi.start(0, 0.7);
}

function limparNosChuva(src, gain, filt, extras) {
    try { if (src) src.stop(); } catch (e) {}
    try { if (src) src.disconnect(); } catch (e) {}
    try { if (filt) filt.disconnect(); } catch (e) {}
    try { if (gain) gain.disconnect(); } catch (e) {}
    for (const n of extras || []) {
        try { n.stop?.(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
    }
    if (rainAudioNode === src) {
        rainAudioNode = null;
        rainGainNode = null;
        rainFilterNode = null;
        rainExtras = [];
    }
}

export function pararSomChuva() {
    if (!rainAudioNode || rainStopping) return;
    const src = rainAudioNode, gain = rainGainNode, filt = rainFilterNode, extras = rainExtras;
    if (!ctxAudio || ctxAudio.state !== 'running') {
        limparNosChuva(src, gain, filt, extras);
        return;
    }

    rainStopping = true;
    const meuToken = ++rainStopToken;
    try {
        const t = ctxAudio.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), t);
        gain.gain.linearRampToValueAtTime(0.001, t + 1.8);
    } catch (e) {}

    setTimeout(() => {
        if (meuToken !== rainStopToken) return;
        limparNosChuva(src, gain, filt, extras);
        rainStopping = false;
    }, 1900);
}

// ⚡ TROVÃO (estalo + onda sub-grave + estrondo rolando no céu, com reverb)
function getThunderBuffer(ctx) {
    if (sharedThunderBuf && sharedThunderBuf.sampleRate === ctx.sampleRate) return sharedThunderBuf;
    const dur = 3.8;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.992 * b0 + white * 0.065;
        b1 = 0.960 * b1 + white * 0.140;
        b2 = 0.820 * b2 + white * 0.300;
        out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2) * 1.15));
    }
    sharedThunderBuf = buf;
    return buf;
}

export function tocarSomTrovao() {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        const dur = 3.8;
        const noiseBuf = getThunderBuffer(ctx);
        const pan = rnd(-0.4, 0.4);

        // 1. Estalo elétrico
        const crackSrc = ctx.createBufferSource();
        crackSrc.buffer = noiseBuf;
        const crackFilter = ctx.createBiquadFilter();
        crackFilter.type = 'bandpass';
        crackFilter.frequency.setValueAtTime(1950, t);
        crackFilter.frequency.exponentialRampToValueAtTime(260, t + 0.28);
        crackFilter.Q.setValueAtTime(1.1, t);
        const crackGain = ctx.createGain();
        crackGain.gain.setValueAtTime(0.001, t);
        crackGain.gain.linearRampToValueAtTime(0.95, t + 0.01);
        crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        crackSrc.connect(crackFilter); crackFilter.connect(crackGain);
        saida(ctx, crackGain, 'sfx', 0.25, pan);
        crackSrc.start(t); crackSrc.stop(t + 0.4);

        // 2. Onda de choque sub-grave
        tom(ctx, { t, f0: 84, f1: 29, glide: 0.55, dur: 0.7, vol: 0.75, atk: 0.025, rev: 0.2 });

        // 3. Estrondo longo com ecos irregulares
        const rumbleSrc = ctx.createBufferSource();
        rumbleSrc.buffer = noiseBuf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(780, t);
        filter.frequency.exponentialRampToValueAtTime(280, t + 0.55);
        filter.frequency.exponentialRampToValueAtTime(105, t + dur);
        filter.Q.setValueAtTime(1.3, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(1.15, t + 0.045);
        gain.gain.exponentialRampToValueAtTime(0.42, t + 0.38);
        gain.gain.linearRampToValueAtTime(0.85, t + 0.68);
        gain.gain.exponentialRampToValueAtTime(0.32, t + 1.15);
        gain.gain.linearRampToValueAtTime(0.58, t + 1.55);
        gain.gain.exponentialRampToValueAtTime(0.20, t + 2.35);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        rumbleSrc.connect(filter); filter.connect(gain);
        saida(ctx, gain, 'sfx', 0.35, pan);
        rumbleSrc.start(t, 0); rumbleSrc.stop(t + dur);
    } catch (e) {}
}

// 🌙 SOM ATMOSFÉRICO DE ANÚNCIO DA LUA / LUA DE SANGUE
export function tocarSomLua(moonId, isBloodMoon = false) {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.005;
        if (isBloodMoon) {
            [110.0, 116.54, 164.81].forEach(freq => {
                tom(ctx, { t, tipo: 'sawtooth', f0: freq, dur: 2.4, vol: 0.12, atk: 0.5, rel: 1.0, rev: 0.5, filtro: { tipo: 'lowpass', f: 480, f1: 160 } });
            });
            tom(ctx, { t, f0: 55, dur: 2.4, vol: 0.3, atk: 0.8, rel: 1.0, rev: 0.3 });
            SFX["SINTETIZADOR_CORACAO"](ctx, t + 0.5);
            SFX["SINTETIZADOR_CORACAO"](ctx, t + 1.3);
            return;
        }

        if (moonId === "wolf") {
            // Uivo distante: glissando longo + vibrato + formantes + respiração
            const dur = 2.0;
            const osc = ctx.createOscillator();
            const harm = ctx.createOscillator();
            const lfo = ctx.createOscillator();
            const lfoG = ctx.createGain();
            const f = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(280, t);
            osc.frequency.linearRampToValueAtTime(465, t + 0.45);
            osc.frequency.linearRampToValueAtTime(420, t + 0.95);
            osc.frequency.exponentialRampToValueAtTime(220, t + 1.85);
            harm.type = 'sine';
            harm.frequency.setValueAtTime(560, t);
            harm.frequency.linearRampToValueAtTime(930, t + 0.45);
            harm.frequency.linearRampToValueAtTime(840, t + 0.95);
            harm.frequency.exponentialRampToValueAtTime(440, t + 1.85);
            lfo.frequency.setValueAtTime(5.5, t);
            lfoG.gain.setValueAtTime(7, t);
            lfo.connect(lfoG); lfoG.connect(osc.frequency);
            f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.Q.setValueAtTime(1.4, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.2 * volMul, t + 0.4);
            g.gain.setValueAtTime(0.2 * volMul, t + 1.2);
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            const hg = ctx.createGain();
            hg.gain.setValueAtTime(0.35, t);
            osc.connect(f); harm.connect(hg); hg.connect(f); f.connect(g);
            saida(ctx, g, 'sfx', 0.6, rnd(-0.4, 0.4));
            osc.start(t); harm.start(t); lfo.start(t);
            osc.stop(t + dur + 0.05); harm.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
            ruido(ctx, { t, dur, vol: 0.03, atk: 0.5, rev: 0.5, filtro: { tipo: 'bandpass', f: 1200, q: 1 } });
            return;
        }

        if (moonId === "black" || moonId === "cold") {
            [130.81, 155.56, 196.0].forEach((freq, i) => {
                tom(ctx, { t: t + i * 0.15, f0: freq, dur: 2.2, vol: 0.12, atk: 0.4, rel: 0.9, rev: 0.6, filtro: { tipo: 'lowpass', f: 900 } });
                tom(ctx, { t: t + i * 0.15, tipo: 'triangle', f0: freq * 2, dur: 2.0, vol: 0.03, atk: 0.5, rev: 0.6 });
            });
            return;
        }

        [293.66, 440.0, 523.25].forEach((freq, i) => {
            sino(ctx, t + i * 0.12, freq, 0.12, 1.5, 0.5);
        });
    } catch (e) {}
}

// 🐆 SONS DA ONÇA
// x, y opcionais: posição da onça (posicional)
export function tocarSomOnca(evento = "cacando", x, y) {
    if (!sfxAtivo()) return;
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 1100) : { vol: 1, pan: 0, lp: 0 };
    if (!pos || pos.vol < 0.015) return;
    const ctx = getAudioContext();
    comPosicao(pos, () => oncaInterna(ctx, evento));
}

function oncaInterna(ctx, evento) {
    try {
        const t = ctx.currentTime + 0.005;
        if (evento === "mordida") {
            tom(ctx, { t, tipo: 'sawtooth', f0: 190, f1: 65, dur: 0.17, vol: 0.3, atk: 0.008, filtro: { tipo: 'lowpass', f: 900 } });
            tom(ctx, { t, f0: 120, f1: 48, dur: 0.14, vol: 0.4, atk: 0.003 });
            ruido(ctx, { t, branco: true, dur: 0.12, vol: 0.22, atk: 0.003, filtro: { tipo: 'bandpass', f: 1800, f1: 600, q: 1 } });
        } else if (evento === "dash") {
            ruido(ctx, { t, dur: 0.4, vol: 0.22, atk: 0.12, filtro: { tipo: 'bandpass', f: 300, f1: 1400, q: 1 } });
            tom(ctx, { t, tipo: 'sawtooth', f0: 160, f1: 75, dur: 0.44, vol: 0.22, atk: 0.06, vib: { f: 24, p: 12 }, filtro: { tipo: 'lowpass', f: 650 } });
        } else if (evento === "rugido") {
            tom(ctx, { t, tipo: 'sawtooth', f0: 135, f1: 70, dur: 0.9, vol: 0.28, atk: 0.1, rel: 0.4, vib: { f: 26, p: 20 }, rev: 0.3, filtro: { tipo: 'lowpass', f: 800, f1: 400 } });
            tom(ctx, { t, tipo: 'square', f0: 68, f1: 45, dur: 0.9, vol: 0.12, atk: 0.1, filtro: { tipo: 'lowpass', f: 300 } });
            ruido(ctx, { t, dur: 0.9, vol: 0.12, atk: 0.15, rev: 0.3, filtro: { tipo: 'bandpass', f: 500, q: 1 } });
        } else {
            // rosnado
            tom(ctx, { t, tipo: 'sawtooth', f0: 118, f1: 80, dur: 0.55, vol: 0.22, atk: 0.08, rel: 0.2, vib: { f: 26, p: 18 }, filtro: { tipo: 'lowpass', f: 700 } });
            ruido(ctx, { t, dur: 0.5, vol: 0.08, atk: 0.1, filtro: { tipo: 'bandpass', f: 400, q: 1 } });
        }
    } catch (e) {}
}

// 🌬️ DRONE AMBIENTE (Dia: vento leve + quinta suave | Noite: vento grave + pad sombrio)
let droneMaster = null, droneNos = [];

export function iniciarDroneAmbiente(modo = "day") {
    if (!musicAtivo()) return;
    const ctx = getAudioContext();
    try {
        pararDroneAmbiente();
        const t = ctx.currentTime;
        const noite = modo === "night";
        const nos = [];

        droneMaster = ctx.createGain();
        droneMaster.gain.setValueAtTime(0.0001, t);
        droneMaster.gain.linearRampToValueAtTime(1, t + 2.4);
        droneMaster.connect(musicBus);

        // Vento
        const vento = ctx.createBufferSource();
        vento.buffer = getNoiseBuffer(ctx);
        vento.loop = true;
        const ventoF = ctx.createBiquadFilter();
        ventoF.type = noite ? 'lowpass' : 'bandpass';
        ventoF.frequency.setValueAtTime(noite ? 230 : 440, t);
        if (!noite) ventoF.Q.setValueAtTime(0.9, t);
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.11, t);
        const lfoG = ctx.createGain();
        lfoG.gain.setValueAtTime(noite ? 65 : 130, t);
        lfo.connect(lfoG); lfoG.connect(ventoF.frequency);
        const ventoG = ctx.createGain();
        ventoG.gain.setValueAtTime(noite ? 0.05 : 0.035, t);
        vento.connect(ventoF); ventoF.connect(ventoG); ventoG.connect(droneMaster);
        vento.start(t); lfo.start(t);
        nos.push(vento, ventoF, lfo, lfoG, ventoG);

        // Camadas tonais
        const tonais = noite
            ? [{ f: 73.42, v: 0.024 }, { f: 110.0, v: 0.01 }, { f: 36.71, v: 0.02 }]
            : [{ f: 261.63, v: 0.005 }, { f: 392.0, v: 0.004 }];
        tonais.forEach((c, i) => {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(c.f, t);
            const og = ctx.createGain();
            og.gain.setValueAtTime(c.v, t);
            // respiração lenta
            const tl = ctx.createOscillator();
            tl.frequency.setValueAtTime(0.06 + i * 0.037, t);
            const tg = ctx.createGain();
            tg.gain.setValueAtTime(c.v * 0.45, t);
            tl.connect(tg); tg.connect(og.gain);
            o.connect(og); og.connect(droneMaster);
            o.start(t); tl.start(t);
            nos.push(o, og, tl, tg);
        });

        // Brilho fantasma agudo na noite
        if (noite) {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(1174.66, t);
            const og = ctx.createGain();
            og.gain.setValueAtTime(0.0015, t);
            const tl = ctx.createOscillator();
            tl.frequency.setValueAtTime(0.07, t);
            const tg = ctx.createGain();
            tg.gain.setValueAtTime(0.0015, t);
            tl.connect(tg); tg.connect(og.gain);
            o.connect(og); og.connect(droneMaster);
            o.start(t); tl.start(t);
            nos.push(o, og, tl, tg);
        }

        droneNos = nos;
    } catch (e) {}
}

export function pararDroneAmbiente() {
    const m = droneMaster, nos = droneNos;
    droneMaster = null;
    droneNos = [];
    if (!m) return;
    try {
        if (ctxAudio && ctxAudio.state === 'running') {
            const t = ctxAudio.currentTime;
            m.gain.cancelScheduledValues(t);
            m.gain.setValueAtTime(Math.max(0.0001, m.gain.value), t);
            m.gain.linearRampToValueAtTime(0.0001, t + 1.2);
        }
    } catch (e) {}
    setTimeout(() => {
        for (const n of nos) {
            try { n.stop?.(); } catch (e) {}
            try { n.disconnect(); } catch (e) {}
        }
        try { m.disconnect(); } catch (e) {}
    }, 1300);
}

// 🦗 GRILOS (dois grilos em estéreo, com pulsos de canto)
export function tocarCantoDeGrilo() {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const tempo = ctx.currentTime;
        const grilo = (atraso, volume, pan) => {
            const t0 = tempo + atraso;
            const duracaoBurst = 1.0 + Math.random() * 0.8;
            const freqBase = 4100 + Math.random() * 600;

            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freqBase, t0);

            const filtro = ctx.createBiquadFilter();
            filtro.type = 'bandpass';
            filtro.frequency.setValueAtTime(freqBase, t0);
            filtro.Q.setValueAtTime(12, t0);

            const ganhoBurst = ctx.createGain();
            ganhoBurst.gain.setValueAtTime(0, t0);
            ganhoBurst.gain.linearRampToValueAtTime(volume, t0 + 0.1);
            ganhoBurst.gain.setValueAtTime(volume, t0 + duracaoBurst - 0.1);
            ganhoBurst.gain.linearRampToValueAtTime(0, t0 + duracaoBurst);

            const modulador = ctx.createOscillator();
            modulador.type = 'sawtooth';
            modulador.frequency.setValueAtTime(32 + Math.random() * 12, t0);
            const ganhoMod = ctx.createGain();
            ganhoMod.gain.setValueAtTime(0.5, t0);
            const ganhoPulso = ctx.createGain();
            ganhoPulso.gain.setValueAtTime(0.5, t0);
            modulador.connect(ganhoMod);
            ganhoMod.connect(ganhoPulso.gain);

            osc.connect(filtro);
            filtro.connect(ganhoPulso);
            ganhoPulso.connect(ganhoBurst);
            saida(ctx, ganhoBurst, 'sfx', 0.12, pan);

            osc.start(t0); modulador.start(t0);
            osc.stop(t0 + duracaoBurst); modulador.stop(t0 + duracaoBurst);
        };
        const p = rnd(-0.8, 0.8);
        grilo(0, 0.02, p);
        if (Math.random() < 0.6) grilo(0.25 + Math.random() * 0.4, 0.012, -p);
    } catch (e) {}
}

// 🐦 PÁSSAROS (três cantos diferentes: pio, trinado e "bem-te-vi")
export function tocarPioPassaro() {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.01;
        const pan = rnd(-0.8, 0.8);
        const base = 2300 + Math.random() * 900;
        const tipo = Math.random();
        const nota = (atraso, f0, f1, dur, vol = 0.03) =>
            tom(ctx, { t: t + atraso, f0, f1, dur, vol, atk: 0.012, pan, rev: 0.25, filtro: { tipo: 'lowpass', f: 4200 } });

        if (tipo < 0.4) {
            nota(0, base, base * 1.25, 0.07);
            nota(0.09, base * 1.25, base * 0.85, 0.1);
        } else if (tipo < 0.7) {
            for (let i = 0; i < 6; i++) {
                nota(i * 0.05, i % 2 ? base * 1.12 : base, i % 2 ? base : base * 1.12, 0.04, 0.022);
            }
        } else {
            nota(0, base * 0.9, base * 0.8, 0.13, 0.035);
            nota(0.17, base * 1.0, base * 0.95, 0.09, 0.03);
            nota(0.3, base * 0.95, base * 1.35, 0.2, 0.035);
        }
    } catch (e) {}
}

// 🦉 CORUJA (dois "hu-uu" distantes à noite)
let ultimaCoruja = 0;
const COOLDOWN_CORUJA_MS = 45000; // intervalo mínimo entre pios de coruja
export function tocarCoruja() {
    if (!sfxAtivo()) return;
    const agora = Date.now();
    if (agora - ultimaCoruja < COOLDOWN_CORUJA_MS) return;
    ultimaCoruja = agora;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.01;
        const pan = rnd(-0.7, 0.7);
        const f = rnd(380, 450);
        tom(ctx, { t, f0: f, f1: f * 0.9, dur: 0.35, vol: 0.06, atk: 0.07, pan, rev: 0.55, filtro: { tipo: 'lowpass', f: 900 } });
        tom(ctx, { t, tipo: 'triangle', f0: f * 2, f1: f * 1.8, dur: 0.3, vol: 0.012, atk: 0.07, pan, rev: 0.55 });
        tom(ctx, { t: t + 0.55, f0: f * 0.95, f1: f * 0.78, dur: 0.55, vol: 0.06, atk: 0.08, pan, rev: 0.55, filtro: { tipo: 'lowpass', f: 850 } });
    } catch (e) {}
}

// 🥁 PERCUSSÃO PROCEDURAL (usada pelo music.js, agendável com `quando`)
export function tocarPercussao(tipo = 'kick', vol = 0.2, quando) {
    if (!musicAtivo()) return;
    const ctx = getAudioContext();
    const t = quando ?? ctx.currentTime;
    const c = 'music';
    try {
        switch (tipo) {
            case 'kick':
                tom(ctx, { t, canal: c, f0: 160, f1: 42, glide: 0.12, dur: 0.26, vol: vol * 1.2, atk: 0.002 });
                ruido(ctx, { t, canal: c, branco: true, dur: 0.015, vol: vol * 0.25, filtro: { tipo: 'highpass', f: 2500 } });
                break;
            case 'kickSuave':
                tom(ctx, { t, canal: c, f0: 95, f1: 40, glide: 0.18, dur: 0.34, vol: vol * 1.1, atk: 0.006 });
                break;
            case 'snare':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.13, vol, atk: 0.002, rev: 0.12, filtro: { tipo: 'bandpass', f: 1900, q: 0.9 } });
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: 200, f1: 120, dur: 0.09, vol: vol * 0.8, atk: 0.002 });
                break;
            case 'clap':
                [0, 0.012, 0.024].forEach(a => {
                    ruido(ctx, { t: t + a, canal: c, branco: true, dur: 0.05, vol: vol * 0.8, atk: 0.001, rev: 0.15, filtro: { tipo: 'bandpass', f: 1500, q: 1.1 } });
                });
                break;
            case 'hat':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.045, vol, atk: 0.001, filtro: { tipo: 'highpass', f: 7000 } });
                break;
            case 'hatAberto':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.16, vol, atk: 0.002, filtro: { tipo: 'highpass', f: 6500 } });
                break;
            case 'shaker':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.06, vol, atk: 0.012, filtro: { tipo: 'bandpass', f: 6000, q: 0.8 } });
                break;
            case 'madeira':
                tom(ctx, { t, canal: c, f0: 1200, f1: 820, dur: 0.07, vol, atk: 0.001, rev: 0.15 });
                tom(ctx, { t, canal: c, f0: 2400, dur: 0.03, vol: vol * 0.3, atk: 0.001 });
                break;
            case 'tom':
                tom(ctx, { t, canal: c, f0: 220, f1: 100, dur: 0.22, vol, atk: 0.003, rev: 0.15 });
                break;
            default:
                break;
        }
    } catch (e) {}
}

export function tocarTambor(freq, vol = 0.25, musicEnabled = true, quando) {
    if (!musicEnabled || !musicAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = quando ?? ctx.currentTime;
        tom(ctx, { t, canal: 'music', f0: freq, f1: 35, glide: 0.16, dur: 0.22, vol, atk: 0.003, rev: 0.1 });
        ruido(ctx, { t, canal: 'music', dur: 0.04, vol: vol * 0.3, filtro: { tipo: 'lowpass', f: 600 } });
    } catch (e) {}
}

// 🎹 INSTRUMENTOS PROCEDURAIS
// tipos: kalimba, marimba, pluck, violoncelo, violao, triangle/sine, baixo, pad, sino, stab, sawtooth (padrão)
export function tocarInstrumento(tipo, freq, vol, duracao, musicEnabled = true, corteFiltro = 1400, quando) {
    if (!musicEnabled || !musicAtivo()) return;
    const ctx = getAudioContext();
    const t = quando ?? ctx.currentTime;
    const c = 'music';
    const d = Math.max(0.05, duracao);
    try {
        switch (tipo) {
            case 'kalimba': {
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: Math.min(d, 1.6), vol, atk: 0.004, rev: 0.25, filtro: { tipo: 'lowpass', f: corteFiltro || 2000 } });
                tom(ctx, { t, canal: c, f0: freq * 2.76, dur: Math.min(0.22, d * 0.45), vol: vol * 0.3, atk: 0.002, rev: 0.2 });
                ruido(ctx, { t, canal: c, branco: true, dur: 0.012, vol: vol * 0.12, filtro: { tipo: 'highpass', f: 4500 } });
                break;
            }
            case 'marimba': {
                tom(ctx, { t, canal: c, f0: freq, dur: Math.min(d, 0.9), vol, atk: 0.003, rev: 0.2 });
                tom(ctx, { t, canal: c, f0: freq * 4, dur: 0.09, vol: vol * 0.35, atk: 0.002, rev: 0.15 });
                tom(ctx, { t, canal: c, f0: freq * 10, dur: 0.03, vol: vol * 0.15, atk: 0.001 });
                ruido(ctx, { t, canal: c, dur: 0.015, vol: vol * 0.15, filtro: { tipo: 'bandpass', f: 2500, q: 1 } });
                break;
            }
            case 'pluck': {
                const dd = Math.min(d, 0.55);
                const fl = { tipo: 'lowpass', f: (corteFiltro || 1600) * 2.6, f1: (corteFiltro || 1600) * 0.5, q: 3 };
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: dd, vol: vol * 0.55, atk: 0.004, rev: 0.2, filtro: fl });
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: 9, dur: dd, vol: vol * 0.4, atk: 0.004, rev: 0.2, filtro: fl });
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 0.5, dur: dd, vol: vol * 0.4, atk: 0.004 });
                break;
            }
            case 'violoncelo': {
                [-7, 7].forEach(det => {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: det, dur: d, vol: vol * 0.6, atk: 0.3, rel: Math.min(0.5, d * 0.4), rev: 0.3, vib: { f: 5.2, p: freq * 0.007 }, filtro: { tipo: 'lowpass', f: corteFiltro || 650 } });
                });
                break;
            }
            case 'violao': {
                const fl = { tipo: 'lowpass', f: Math.max(900, corteFiltro || 1800), f1: 520 };
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: d, vol, atk: 0.006, rev: 0.2, filtro: fl });
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: 3, dur: d * 0.8, vol: vol * 0.3, atk: 0.004, rev: 0.2, filtro: fl });
                tom(ctx, { t, canal: c, f0: freq * 2, dur: Math.min(0.4, d * 0.4), vol: vol * 0.22, atk: 0.003 });
                ruido(ctx, { t, canal: c, branco: true, dur: 0.015, vol: vol * 0.12, filtro: { tipo: 'bandpass', f: 3000, q: 1 } });
                break;
            }
            case 'triangle':
            case 'sine': {
                const atk = Math.min(0.08, d * 0.15);
                [-6, 6].forEach(det => {
                    tom(ctx, { t, canal: c, tipo, f0: freq, detune: det, dur: d, vol: vol * 0.55, atk, rel: d * 0.5, rev: 0.3, filtro: { tipo: 'lowpass', f: corteFiltro || 1400 } });
                });
                break;
            }
            case 'baixo': {
                const dd = Math.min(d, 0.6);
                tom(ctx, { t, canal: c, f0: freq * 1.06, f1: freq, glide: 0.03, dur: dd, vol, atk: 0.008, filtro: { tipo: 'lowpass', f: Math.min(corteFiltro || 900, 1100) } });
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 2, dur: dd * 0.7, vol: vol * 0.3, atk: 0.006, filtro: { tipo: 'lowpass', f: 900 } });
                break;
            }
            case 'pad': {
                const atk = Math.min(0.5, d * 0.3);
                const rel = Math.min(0.6, d * 0.4);
                const fl = { tipo: 'lowpass', f: corteFiltro || 700 };
                [-9, 9].forEach(det => {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: det, dur: d, vol: vol * 0.5, atk, rel, rev: 0.45, filtro: fl });
                });
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 0.5, dur: d, vol: vol * 0.5, atk, rel, rev: 0.2, filtro: fl });
                break;
            }
            case 'sino': {
                sino(ctx, t, freq, vol, Math.min(d, 2.4), 0.5, c);
                tom(ctx, { t, canal: c, f0: freq * 0.5, dur: Math.min(d, 1.6), vol: vol * 0.2, atk: 0.01, rev: 0.4 });
                break;
            }
            case 'flauta': {
                flauta(ctx, t, freq, vol, d, 0.4, c);
                break;
            }
            case 'stab': {
                const dd = Math.min(d, 0.4);
                const fl = { tipo: 'lowpass', f: Math.max(1200, corteFiltro || 2200), f1: 500, q: 2 };
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: dd, vol: vol * 0.6, atk: 0.006, rev: 0.15, filtro: fl });
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq * 1.0595, dur: dd, vol: vol * 0.5, atk: 0.006, rev: 0.15, filtro: fl });
                break;
            }
            default: {
                // 'sawtooth' (ritmo tenso)
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: d, vol, atk: 0.01, filtro: { tipo: 'lowpass', f: corteFiltro || 800 } });
                tom(ctx, { t, canal: c, f0: freq * 0.5, dur: d, vol: vol * 0.6, atk: 0.01 });
                break;
            }
        }
    } catch (e) {}
}

export function tocarNotaMelodia(freq, vol = 0.20, duracao = 1.2, tipo = 'triangle', corteFiltro = 1400, musicEnabled = true, quando) {
    tocarInstrumento(tipo, freq, vol, duracao, musicEnabled, corteFiltro, quando);
}
