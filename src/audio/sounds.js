// 🎛️ MOTOR DE ÁUDIO PROFISSIONAL (WEB AUDIO API)
// Cadeia: vozes -> (reverb opcional) -> bus música/sfx -> master -> compressor -> saída
import { state, isLowPerf } from '../core/state.js';
import { player } from '../entities/player.js';

let posLP = 0; // low-pass de distância aplicado ao som posicional atual
let ctxAudio = null;
let masterGain = null, compressor = null;
let musicBus = null, sfxBus = null, musicRevIn = null, sfxRevIn = null;
let sharedNoiseBuf = null, sharedWhiteBuf = null, sharedIR = null;
const trovoesCache = [null, null, null];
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
        atualizarAmbienteFrio(false);
        atualizarSomLava(false);
        atualizarSomAbelhas(false);
        atualizarSomArbustoQueimando(false);
        atualizarAmbienteCabana(false);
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
    zumbi_morte_acido: "ZUMBI_MORTE_ACIDO",
    peixe_mordida: "SINTETIZADOR_PEIXE_MORDIDA",
    porta_cabana: "SINTETIZADOR_PORTA_CABANA",
    flecha_pedra: "SINTETIZADOR_FLECHA_PEDRA",
    flecha_arvore: "SINTETIZADOR_FLECHA_ARVORE",
    flecha_carne: "SINTETIZADOR_FLECHA_CARNE",
    // lápide, itens e onça
    lapide_abrir: "SINTETIZADOR_LAPIDE_ABRIR",
    item_dropar: "SINTETIZADOR_ITEM_DROPAR",
    item_pegar: "SINTETIZADOR_ITEM_PEGAR",
    mordida_comer: "SINTETIZADOR_ONCA_COMER",
    rosnado_arbusto: "SINTETIZADOR_ONCA_ROSNADO_ARBUSTO",
    // bioma de frio
    gelo_estalo: "SINTETIZADOR_GELO_ESTALO",
    // chefe zumbi de lava (fire_boss)
    boss_lava_chegada: "BOSS_LAVA_CHEGADA",
    boss_lava_voz: "BOSS_LAVA_VOZ",
    boss_lava_passo: "BOSS_LAVA_PASSO",
    boss_lava_ataque: "BOSS_LAVA_ATAQUE",
    boss_lava_dor: "BOSS_LAVA_DOR",
    boss_lava_furia: "BOSS_LAVA_FURIA",
    boss_lava_invocar: "BOSS_LAVA_INVOCAR",
    boss_lava_vapor: "BOSS_LAVA_VAPOR",
    boss_lava_morte: "BOSS_LAVA_MORTE",
    // chefe da Lua de Sangue (blood)
    boss_sangue_chegada: "BOSS_SANGUE_CHEGADA",
    boss_sangue_voz: "BOSS_SANGUE_VOZ",
    boss_sangue_passo: "BOSS_SANGUE_PASSO",
    boss_sangue_ataque: "BOSS_SANGUE_ATAQUE",
    boss_sangue_dor: "BOSS_SANGUE_DOR",
    boss_sangue_furia: "BOSS_SANGUE_FURIA",
    boss_sangue_morte: "BOSS_SANGUE_MORTE"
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

// 🐟 Mordida de peixe predador (fromFish): respingo + plop + estalo seco de dentes. Bem diferente do soco de zumbi.
SFX["SINTETIZADOR_PEIXE_MORDIDA"] = (ctx, t) => {
    // respingo d'água
    ruido(ctx, { t, branco: true, dur: 0.34, vol: 0.3, atk: 0.006, rev: 0.22, filtro: { tipo: 'bandpass', f: 2800, f1: 650, q: 1.1 } });
    ruido(ctx, { t, dur: 0.24, vol: 0.22, atk: 0.004, rev: 0.1, filtro: { tipo: 'lowpass', f: 950, f1: 240 } });
    // plop do corpo rompendo a superfície
    tom(ctx, { t, f0: 640, f1: 130, glide: 0.09, dur: 0.15, vol: 0.32, atk: 0.003, rev: 0.25 });
    tom(ctx, { t: t + 0.03, f0: 125, f1: 52, dur: 0.14, vol: 0.28, atk: 0.003 });
    // estalo seco da mandíbula (duas fechadas rápidas)
    [0.035, 0.105].forEach((a, i) => {
        tom(ctx, { t: t + a, tipo: 'square', f0: 1900 - i * 350, f1: 700, dur: 0.03, vol: 0.13, atk: 0.001, filtro: { tipo: 'highpass', f: 900 } });
        ruido(ctx, { t: t + a, branco: true, dur: 0.018, vol: 0.2, atk: 0.001, filtro: { tipo: 'bandpass', f: 3800, q: 1.4 } });
    });
    // gotas caindo de volta
    for (let i = 0; i < 5; i++) {
        tom(ctx, { t: t + 0.15 + Math.random() * 0.4, f0: rnd(900, 1600), f1: rnd(300, 520), glide: 0.05, dur: 0.07, vol: 0.05, rev: 0.3 });
    }
};

// 🚪 Porta da cabana: rangido de madeira + baque + trava
SFX["SINTETIZADOR_PORTA_CABANA"] = (ctx, t) => {
    tom(ctx, { t, tipo: 'sawtooth', f0: 180, f1: 330, dur: 0.34, vol: 0.06, atk: 0.05, vib: { f: 18, p: 16 }, filtro: { tipo: 'bandpass', f: 480, q: 4 } });
    tom(ctx, { t: t + 0.3, tipo: 'triangle', f0: 190, f1: 70, dur: 0.14, vol: 0.3, atk: 0.003 });
    ruido(ctx, { t: t + 0.3, dur: 0.07, vol: 0.18, filtro: { tipo: 'lowpass', f: 1300 } });
    ruido(ctx, { t: t + 0.36, branco: true, dur: 0.02, vol: 0.08, filtro: { tipo: 'bandpass', f: 3600, q: 1 } });
};
LIMITE_SOM_MS["SINTETIZADOR_PEIXE_MORDIDA"] = 150;
LIMITE_SOM_MS["SINTETIZADOR_PORTA_CABANA"] = 400;

// 🏹 Flecha acertando PEDRA: estalo agudo de impacto duro + faíscas de lascas
SFX["SINTETIZADOR_FLECHA_PEDRA"] = (ctx, t) => {
    tom(ctx, { t, tipo: 'triangle', f0: 2400, f1: 1500, dur: 0.11, vol: 0.22, atk: 0.001, rev: 0.12 });
    tom(ctx, { t, f0: 3700, dur: 0.07, vol: 0.09, atk: 0.001 });
    tom(ctx, { t, f0: 210, f1: 100, dur: 0.07, vol: 0.2, atk: 0.002 });
    ruido(ctx, { t, branco: true, dur: 0.03, vol: 0.2, atk: 0.001, filtro: { tipo: 'highpass', f: 3500 } });
    for (let i = 0; i < 3; i++) {
        tom(ctx, { t: t + 0.04 + Math.random() * 0.15, tipo: 'triangle', f0: rnd(1800, 3200), f1: 700, dur: 0.03, vol: 0.04 });
    }
};

// 🏹 Flecha acertando ÁRVORE/MADEIRA: "toc" oco + haste vibrando (twang curto)
SFX["SINTETIZADOR_FLECHA_ARVORE"] = (ctx, t) => {
    tom(ctx, { t, tipo: 'triangle', f0: 175, f1: 72, dur: 0.13, vol: 0.4, atk: 0.002 });
    tom(ctx, { t, f0: 520, f1: 250, dur: 0.05, vol: 0.14, atk: 0.001 });
    ruido(ctx, { t, dur: 0.05, vol: 0.2, atk: 0.001, filtro: { tipo: 'lowpass', f: 2200 } });
    tom(ctx, { t: t + 0.02, tipo: 'triangle', f0: 430, f1: 380, dur: 0.38, vol: 0.06, atk: 0.004, vib: { f: 32, p: 9 }, rev: 0.12, filtro: { tipo: 'bandpass', f: 460, q: 4 } });
};

// 🏹 Flecha acertando CARNE (zumbi/animal): baque úmido e abafado, sem estalo duro
SFX["SINTETIZADOR_FLECHA_CARNE"] = (ctx, t) => {
    tom(ctx, { t, f0: 125, f1: 52, dur: 0.15, vol: 0.4, atk: 0.003 });
    ruido(ctx, { t, branco: true, dur: 0.1, vol: 0.2, atk: 0.004, filtro: { tipo: 'bandpass', f: 1300, f1: 420, q: 1.2 } });
    tom(ctx, { t: t + 0.02, tipo: 'sawtooth', f0: 320, f1: 150, dur: 0.07, vol: 0.07, filtro: { tipo: 'lowpass', f: 700 } });
    ruido(ctx, { t: t + 0.04, dur: 0.12, vol: 0.08, filtro: { tipo: 'lowpass', f: 500 } });
};
LIMITE_SOM_MS["SINTETIZADOR_FLECHA_PEDRA"] = 40;
LIMITE_SOM_MS["SINTETIZADOR_FLECHA_ARVORE"] = 40;
LIMITE_SOM_MS["SINTETIZADOR_FLECHA_CARNE"] = 40;

// 🪦 Lápide abrindo: trava cedendo + laje pesada raspando (grão irregular) + baque final + ar sombrio saindo
SFX["SINTETIZADOR_LAPIDE_ABRIR"] = (ctx, t) => {
    // trava de pedra cedendo
    tom(ctx, { t, f0: 95, f1: 38, dur: 0.22, vol: 0.45, atk: 0.003, rev: 0.25 });
    ruido(ctx, { t, branco: true, dur: 0.04, vol: 0.16, atk: 0.001, rev: 0.2, filtro: { tipo: 'bandpass', f: 1700, q: 1.2 } });
    // raspagem: corpo contínuo grave + muitos grãos curtos (pedra "agarrando" em pedra)
    ruido(ctx, { t: t + 0.1, dur: 1.15, vol: 0.3, atk: 0.18, rel: 0.35, rate: 0.55, rev: 0.22, filtro: { tipo: 'lowpass', f: 420, f1: 300, q: 1.4 } });
    ruido(ctx, { t: t + 0.12, dur: 1.1, vol: 0.09, atk: 0.2, rel: 0.35, rev: 0.2, filtro: { tipo: 'bandpass', f: 950, f1: 700, q: 2.2 } });
    for (let a = 0.12; a < 1.15; a += rnd(0.025, 0.065)) {
        const forca = Math.sin(Math.PI * Math.min(1, a / 1.25));
        ruido(ctx, { t: t + a, dur: rnd(0.03, 0.07), vol: 0.2 * forca * rnd(0.4, 1.1), atk: 0.003, rate: rnd(0.5, 0.9), rev: 0.15, filtro: { tipo: 'bandpass', f: rnd(260, 1400), q: rnd(1.5, 4) } });
        if (Math.random() < 0.3) tom(ctx, { t: t + a, tipo: 'square', f0: rnd(55, 85), f1: 40, dur: 0.05, vol: 0.09 * forca, atk: 0.002, filtro: { tipo: 'lowpass', f: 240 } });
    }
    // laje parando
    tom(ctx, { t: t + 1.25, f0: 80, f1: 30, glide: 0.25, dur: 0.45, vol: 0.55, atk: 0.004, rev: 0.35 });
    ruido(ctx, { t: t + 1.25, dur: 0.25, vol: 0.22, atk: 0.003, rev: 0.35, filtro: { tipo: 'lowpass', f: 600, f1: 130 } });
    // pedrinhas e poeira
    for (let i = 0; i < 5; i++) tom(ctx, { t: t + 1.3 + Math.random() * 0.35, tipo: 'triangle', f0: rnd(900, 2200), f1: 420, dur: 0.03, vol: 0.035, atk: 0.001, rev: 0.3 });
    // ar frio e sombrio escapando
    ruido(ctx, { t: t + 0.55, dur: 2.1, vol: 0.075, atk: 0.8, rel: 0.9, rev: 0.7, filtro: { tipo: 'bandpass', f: 520, f1: 230, q: 3 } });
    [110, 116.54].forEach(f => tom(ctx, { t: t + 0.5, f0: f, f1: f * 0.96, dur: 2.3, vol: 0.045, atk: 0.9, rel: 1.0, rev: 0.65 }));
    tom(ctx, { t: t + 0.9, tipo: 'triangle', f0: 622.25, f1: 587.33, dur: 1.7, vol: 0.011, atk: 0.7, rel: 0.7, rev: 0.8, vib: { f: 5, p: 5 } });
};

// 🫳 Dropar item (G / SOLTAR): whoosh macio do arremesso + baque abafado no chão
SFX["SINTETIZADOR_ITEM_DROPAR"] = (ctx, t) => {
    ruido(ctx, { t, dur: 0.2, vol: 0.14, atk: 0.07, filtro: { tipo: 'bandpass', f: 1300, f1: 380, q: 0.9 } });
    tom(ctx, { t, f0: 330, f1: 170, dur: 0.12, vol: 0.05, atk: 0.03 });
    const q = t + 0.17;
    tom(ctx, { t: q, f0: 140 * rnd(0.92, 1.08), f1: 55, glide: 0.1, dur: 0.15, vol: 0.34, atk: 0.006, rev: 0.06 });
    ruido(ctx, { t: q, dur: 0.1, vol: 0.2, atk: 0.005, filtro: { tipo: 'lowpass', f: 750, f1: 220 } });
    ruido(ctx, { t: q + 0.07, dur: 0.07, vol: 0.05, atk: 0.008, filtro: { tipo: 'bandpass', f: 1100, q: 1 } }); // quicadinha
};

// ✨ Coletar item: "pop" limpo. Coletas em sequência sobem de tom (combo gostoso de recolher loot)
let comboPegar = 0, ultimoPegar = 0;
SFX["SINTETIZADOR_ITEM_PEGAR"] = (ctx, t) => {
    const agora = performance.now();
    comboPegar = agora - ultimoPegar < 900 ? Math.min(7, comboPegar + 1) : 0;
    ultimoPegar = agora;
    const k = Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][comboPegar] / 12) * rnd(0.99, 1.01);
    tom(ctx, { t, f0: 430 * k, f1: 980 * k, glide: 0.055, dur: 0.1, vol: 0.32, atk: 0.003, rev: 0.08 });
    tom(ctx, { t: t + 0.045, tipo: 'triangle', f0: 1318.5 * k, dur: 0.11, vol: 0.1, atk: 0.002, rev: 0.18 });
    ruido(ctx, { t, branco: true, dur: 0.012, vol: 0.05, atk: 0.001, filtro: { tipo: 'highpass', f: 4200 } });
};

// 🐆 Rosnado felino: som grave "pulsado" (a garganta vibrando ~25-30 vezes por segundo) + sopro pelos dentes
function rosnar(ctx, t, { dur = 0.8, f = 92, vol = 0.25, corte = 900, pulso = 27, rev = 0.15 } = {}) {
    const src = ctx.createOscillator(), src2 = ctx.createOscillator(), sopro = ctx.createBufferSource();
    src.type = 'sawtooth'; src2.type = 'sawtooth';
    sopro.buffer = getNoiseBuffer(ctx); sopro.loop = true;
    [[src, 1], [src2, 1.013]].forEach(([o, m]) => {
        o.frequency.setValueAtTime(f * m * 0.85, t);
        o.frequency.linearRampToValueAtTime(f * m * 1.18, t + dur * 0.35);
        o.frequency.exponentialRampToValueAtTime(f * m * 0.68, t + dur);
    });
    const soproG = ctx.createGain(); soproG.gain.value = 0.9;
    const mix = ctx.createGain(); mix.gain.value = 0.5;
    src.connect(mix); src2.connect(mix); sopro.connect(soproG); soproG.connect(mix);
    // pulsação da garganta, levemente irregular
    const am = ctx.createGain(); am.gain.value = 0.55;
    const lfo = ctx.createOscillator(); lfo.type = 'triangle';
    lfo.frequency.setValueAtTime(pulso * 0.85, t);
    lfo.frequency.linearRampToValueAtTime(pulso * 1.15, t + dur * 0.5);
    lfo.frequency.linearRampToValueAtTime(pulso * 0.7, t + dur);
    const lg = ctx.createGain(); lg.gain.value = 0.45;
    lfo.connect(lg); lg.connect(am.gain);
    mix.connect(am);
    const env = ctx.createGain();
    const v = Math.max(0.0002, vol * volMul);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(v, t + dur * 0.22);
    env.gain.setValueAtTime(v, t + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // dois formantes (boca/peito) + low-pass geral
    [[230, 2.2, 1.5], [620, 3, 1.0], [1500, 4, 0.35]].forEach(([ff, q, g]) => {
        if (ff > corte * 1.5) return;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q;
        const bg = ctx.createGain(); bg.gain.value = g;
        am.connect(bp); bp.connect(bg); bg.connect(env);
    });
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = corte;
    env.connect(lp);
    saida(ctx, lp, 'sfx', rev, panGlobal);
    [src, src2, lfo].forEach(o => { o.start(t); o.stop(t + dur + 0.05); });
    sopro.start(t, Math.random()); sopro.stop(t + dur + 0.05);
}

// 🐆🐇 Onça comendo coelho (Etapas E2/E3): bote nas folhas + mordidas úmidas com estalos + mastigada + rosnadinho satisfeito
SFX["SINTETIZADOR_ONCA_COMER"] = (ctx, t) => {
    ruido(ctx, { t, branco: true, dur: 0.18, vol: 0.09, atk: 0.02, filtro: { tipo: 'bandpass', f: 2600, f1: 1300, q: 0.8 } });
    let a = t + 0.04;
    for (let i = 0; i < 4; i++) {
        const v = i === 0 ? 1.15 : rnd(0.65, 0.95);
        // mandíbula fechando
        tom(ctx, { t: a, f0: 130 * rnd(0.9, 1.1), f1: 55, dur: 0.11, vol: 0.34 * v, atk: 0.003 });
        // úmido
        ruido(ctx, { t: a, branco: true, dur: 0.13, vol: 0.19 * v, atk: 0.012, filtro: { tipo: 'bandpass', f: rnd(900, 1500), f1: 380, q: 2.4 } });
        tom(ctx, { t: a + 0.05, f0: rnd(210, 290), f1: rnd(480, 640), glide: 0.04, dur: 0.06, vol: 0.06 * v });
        // estalos secos
        for (let k = 0; k < 3; k++) ruido(ctx, { t: a + 0.012 + k * rnd(0.012, 0.025), branco: true, dur: 0.012, vol: 0.12 * v * rnd(0.4, 1), atk: 0.001, filtro: { tipo: 'bandpass', f: rnd(2000, 4200), q: 3 } });
        a += rnd(0.24, 0.36);
    }
    rosnar(ctx, a - 0.08, { dur: 0.65, f: 74, vol: 0.2, corte: 700, pulso: 24 });
};

// 🌿🐆 Rosnado abafado vindo de dentro do arbusto: aviso de emboscada
SFX["SINTETIZADOR_ONCA_ROSNADO_ARBUSTO"] = (ctx, t) => {
    // folhas mexendo antes e durante
    for (let i = 0; i < 9; i++) {
        ruido(ctx, { t: t + Math.random() * 1.2, branco: true, dur: rnd(0.07, 0.15), vol: 0.028 * rnd(0.5, 1.2), atk: 0.02, pan: rnd(-0.15, 0.15), filtro: { tipo: 'bandpass', f: rnd(2000, 3600), f1: rnd(1100, 1800), q: 0.8 } });
    }
    rosnar(ctx, t + 0.18, { dur: 1.35, f: 78, vol: 0.34, corte: 460, pulso: 26, rev: 0.1 });
    tom(ctx, { t: t + 0.2, f0: 52, f1: 40, dur: 1.2, vol: 0.12, atk: 0.35, rel: 0.5 });
};

// 🧊 Gelo estalando (bioma de frio): trinca seca + ressonância cristalina
SFX["SINTETIZADOR_GELO_ESTALO"] = (ctx, t) => {
    let a = t;
    const n = 3 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
        ruido(ctx, { t: a, branco: true, dur: 0.016, vol: 0.14 * rnd(0.5, 1.1), atk: 0.001, rev: 0.35, filtro: { tipo: 'bandpass', f: rnd(2500, 6500), q: 2.5 } });
        tom(ctx, { t: a, f0: rnd(2800, 5200), f1: rnd(900, 1500), dur: 0.05, vol: 0.05, atk: 0.001, rev: 0.45 });
        a += rnd(0.015, 0.09);
    }
    tom(ctx, { t, f0: 190, f1: 70, dur: 0.25, vol: 0.14, atk: 0.003, rev: 0.4 });
};

LIMITE_SOM_MS["SINTETIZADOR_LAPIDE_ABRIR"] = 900;
LIMITE_SOM_MS["SINTETIZADOR_ITEM_DROPAR"] = 90;
LIMITE_SOM_MS["SINTETIZADOR_ITEM_PEGAR"] = 55;
LIMITE_SOM_MS["SINTETIZADOR_ONCA_COMER"] = 1300;
LIMITE_SOM_MS["SINTETIZADOR_ONCA_ROSNADO_ARBUSTO"] = 1600;
LIMITE_SOM_MS["SINTETIZADOR_GELO_ESTALO"] = 400;

// 🐆 Atalhos posicionais para as Etapas E2/E3 (x, y = posição da onça / do arbusto)
export function tocarOncaComendo(x, y) {
    tocarSom(SONS.mordida_comer, { x, y, alcance: 850 });
}
export function tocarRosnadoArbusto(x, y) {
    tocarSom(SONS.rosnado_arbusto, { x, y, alcance: 750 });
}

// ═════════════════════ CHEFES ═════════════════════
// Bolhas de magma estourando (usadas em vários sons do chefe de lava)
function bolhasLava(ctx, t, dur, qtd, vol) {
    for (let i = 0; i < qtd; i++) {
        const a = t + Math.random() * dur, f = rnd(70, 190);
        tom(ctx, { t: a, f0: f, f1: f * rnd(2, 3.2), glide: 0.08, dur: 0.1, vol: vol * rnd(0.5, 1.1), atk: 0.012, rev: 0.1 });
        ruido(ctx, { t: a + 0.07, dur: 0.05, vol: vol * 0.6, atk: 0.002, filtro: { tipo: 'lowpass', f: rnd(600, 1500) } });
    }
}
const chiado = (ctx, t, dur, vol, f = 5200) =>
    ruido(ctx, { t, branco: true, dur, vol, atk: Math.min(0.08, dur * 0.2), rev: 0.2, filtro: { tipo: 'bandpass', f, f1: f * 0.55, q: 0.8 } });
const pancada = (ctx, t, vol, f = 95) => {
    tom(ctx, { t, f0: f, f1: f * 0.3, glide: 0.2, dur: 0.38, vol, atk: 0.004, rev: 0.2 });
    ruido(ctx, { t, dur: 0.18, vol: vol * 0.55, atk: 0.002, rev: 0.15, filtro: { tipo: 'lowpass', f: 520, f1: 120 } });
};

// 🌋 LAVA: chegada junto do raio: chão rachando, erupção e urro
SFX["BOSS_LAVA_CHEGADA"] = (ctx, t) => {
    for (let i = 0; i < 14; i++) ruido(ctx, { t: t + Math.random() * 0.7, branco: true, dur: 0.025, vol: 0.2 * rnd(0.4, 1), atk: 0.001, rev: 0.25, filtro: { tipo: 'bandpass', f: rnd(500, 2600), q: 2 } });
    ruido(ctx, { t, dur: 1.2, vol: 0.28, atk: 0.8, filtro: { tipo: 'lowpass', f: 90, f1: 400 } });
    pancada(ctx, t + 0.75, 0.75, 120);
    ruido(ctx, { t: t + 0.75, dur: 1.7, vol: 0.45, atk: 0.03, rel: 0.7, rev: 0.4, filtro: { tipo: 'lowpass', f: 2600, f1: 180 } });
    chiado(ctx, t + 0.8, 1.9, 0.13);
    bolhasLava(ctx, t + 0.9, 1.8, 22, 0.09);
    rosnar(ctx, t + 1.35, { dur: 1.9, f: 68, vol: 0.6, corte: 1700, pulso: 21, rev: 0.45 });
    tom(ctx, { t: t + 1.35, tipo: 'sawtooth', f0: 150, f1: 62, dur: 1.8, vol: 0.14, atk: 0.2, rel: 0.7, vib: { f: 13, p: 12 }, rev: 0.4, filtro: { tipo: 'bandpass', f: 700, f1: 340, q: 2.5 } });
};
SFX["BOSS_LAVA_VOZ"] = (ctx, t) => {
    rosnar(ctx, t, { dur: rnd(0.9, 1.3), f: rnd(58, 72), vol: 0.34, corte: 1100, pulso: 19, rev: 0.3 });
    chiado(ctx, t + 0.1, 0.8, 0.045);
    bolhasLava(ctx, t, 0.9, 6, 0.06);
};
SFX["BOSS_LAVA_PASSO"] = (ctx, t) => {
    pancada(ctx, t, 0.36, 82 * rnd(0.9, 1.1));
    chiado(ctx, t + 0.03, 0.32, 0.055, 4200);
    if (Math.random() < 0.5) bolhasLava(ctx, t + 0.05, 0.2, 2, 0.05);
};
SFX["BOSS_LAVA_ATAQUE"] = (ctx, t) => {
    ruido(ctx, { t, dur: 0.22, vol: 0.26, atk: 0.1, filtro: { tipo: 'bandpass', f: 250, f1: 1500, q: 1 } });
    rosnar(ctx, t, { dur: 0.45, f: 96, vol: 0.34, corte: 1500, pulso: 30 });
    pancada(ctx, t + 0.17, 0.62, 130);
    ruido(ctx, { t: t + 0.17, dur: 0.4, vol: 0.26, atk: 0.005, rev: 0.2, filtro: { tipo: 'bandpass', f: 1600, f1: 350, q: 0.8 } });
    chiado(ctx, t + 0.2, 0.6, 0.1);
};
SFX["BOSS_LAVA_DOR"] = (ctx, t) => {
    ruido(ctx, { t, branco: true, dur: 0.06, vol: 0.14, atk: 0.001, filtro: { tipo: 'bandpass', f: 1500, q: 1.5 } }); // lasca de rocha
    rosnar(ctx, t + 0.02, { dur: 0.35, f: 105, vol: 0.2, corte: 1200, pulso: 34 });
    chiado(ctx, t, 0.28, 0.06);
};
SFX["BOSS_LAVA_FURIA"] = (ctx, t) => {
    pancada(ctx, t, 0.7, 140);
    rosnar(ctx, t, { dur: 2.2, f: 92, vol: 0.62, corte: 2400, pulso: 33, rev: 0.5 });
    glide(ctx, { t: t + 0.1, tipo: 'sawtooth', pontos: [[0, 140], [0.5, 330], [1.9, 90]], dur: 2.0, vol: 0.11, atk: 0.15, rel: 0.7, vib: { f: 17, p: 22 }, rev: 0.45, filtro: { tipo: 'bandpass', f: 900, q: 2 } });
    ruido(ctx, { t, dur: 2.0, vol: 0.24, atk: 0.2, rel: 0.8, rev: 0.4, filtro: { tipo: 'lowpass', f: 1800, f1: 300 } });
    bolhasLava(ctx, t, 1.8, 18, 0.08);
};
SFX["BOSS_LAVA_INVOCAR"] = (ctx, t) => {
    ruido(ctx, { t, dur: 1.0, vol: 0.2, atk: 0.55, rev: 0.4, filtro: { tipo: 'bandpass', f: 130, f1: 900, q: 1.5 } });
    [73.42, 77.78].forEach(f => tom(ctx, { t, tipo: 'sawtooth', f0: f, f1: f * 2, dur: 1.0, vol: 0.075, atk: 0.5, rev: 0.45, filtro: { tipo: 'lowpass', f: 700 } }));
    bolhasLava(ctx, t + 0.4, 0.8, 12, 0.08);
    pancada(ctx, t + 0.95, 0.34, 100);
};
SFX["BOSS_LAVA_VAPOR"] = (ctx, t) => {
    chiado(ctx, t, rnd(0.8, 1.3), 0.15, 6200);
    ruido(ctx, { t, branco: true, dur: 0.6, vol: 0.05, atk: 0.02, filtro: { tipo: 'highpass', f: 3500 } });
    for (let i = 0; i < 7; i++) ruido(ctx, { t: t + Math.random() * 0.7, branco: true, dur: 0.015, vol: 0.09, atk: 0.001, filtro: { tipo: 'bandpass', f: rnd(1800, 5000), q: 2 } });
};
// morte: urro falhando, a lava esfria, vira pedra e desmorona
SFX["BOSS_LAVA_MORTE"] = (ctx, t) => {
    rosnar(ctx, t, { dur: 2.0, f: 82, vol: 0.55, corte: 1500, pulso: 15, rev: 0.45 });
    chiado(ctx, t + 0.3, 3.2, 0.17, 5600);
    bolhasLava(ctx, t, 1.4, 12, 0.07);
    for (let i = 0; i < 16; i++) ruido(ctx, { t: t + 1.5 + Math.random() * 0.9, branco: true, dur: 0.02, vol: 0.16 * rnd(0.4, 1), atk: 0.001, rev: 0.3, filtro: { tipo: 'bandpass', f: rnd(900, 3800), q: 3 } });
    [2.35, 2.55, 2.72, 3.0].forEach((a, i) => pancada(ctx, t + a, 0.6 - i * 0.11, 110 - i * 14));
    ruido(ctx, { t: t + 2.35, dur: 1.5, vol: 0.3, atk: 0.05, rel: 0.8, rev: 0.45, filtro: { tipo: 'lowpass', f: 800, f1: 110 } });
};

// 🩸 SANGUE: sino fúnebre
function sinoFunebre(ctx, t, vol) {
    [[1, 1, 3.4], [2.0, 0.45, 2.4], [2.4, 0.35, 2.0], [3.01, 0.2, 1.4], [0.5, 0.5, 3.6]].forEach(([m, g, d]) => {
        tom(ctx, { t, f0: 146.83 * m, dur: d, vol: vol * g, atk: 0.005, rev: 0.7 });
    });
    ruido(ctx, { t, branco: true, dur: 0.05, vol: vol * 0.3, atk: 0.001, rev: 0.5, filtro: { tipo: 'bandpass', f: 2200, q: 2 } });
}
function coracaoChefe(ctx, t, vol) {
    tom(ctx, { t, f0: 72, f1: 36, dur: 0.22, vol, atk: 0.006 });
    tom(ctx, { t: t + 0.22, f0: 62, f1: 32, dur: 0.2, vol: vol * 0.75, atk: 0.006 });
}
// chegada: três badaladas, silêncio curto com o coração e o rugido
SFX["BOSS_SANGUE_CHEGADA"] = (ctx, t) => {
    [0, 0.85, 1.7].forEach(a => sinoFunebre(ctx, t + a, 0.2));
    coracaoChefe(ctx, t + 2.45, 0.55);
    rosnar(ctx, t + 3.05, { dur: 2.0, f: 52, vol: 0.62, corte: 1300, pulso: 17, rev: 0.55 });
    glide(ctx, { t: t + 3.1, tipo: 'sawtooth', pontos: [[0, 110], [0.45, 196], [1.8, 58]], dur: 1.9, vol: 0.13, atk: 0.25, rel: 0.7, vib: { f: 9, p: 8 }, rev: 0.55, filtro: { tipo: 'bandpass', f: 520, q: 2.5 } });
};
SFX["BOSS_SANGUE_VOZ"] = (ctx, t) => {
    rosnar(ctx, t, { dur: rnd(1.1, 1.5), f: rnd(44, 54), vol: 0.38, corte: 800, pulso: 14, rev: 0.4 });
    ruido(ctx, { t, dur: 1.0, vol: 0.07, atk: 0.4, rev: 0.4, filtro: { tipo: 'bandpass', f: 380, f1: 230, q: 2 } });
    if (Math.random() < 0.4) tom(ctx, { t: t + 0.3, tipo: 'triangle', f0: 311, f1: 233, dur: 0.9, vol: 0.025, atk: 0.3, vib: { f: 6, p: 7 }, rev: 0.8 }); // lamento
};
SFX["BOSS_SANGUE_PASSO"] = (ctx, t) => {
    pancada(ctx, t, 0.48, 66 * rnd(0.9, 1.1));
    tom(ctx, { t, f0: 38, f1: 24, dur: 0.4, vol: 0.28, atk: 0.008 });
    ruido(ctx, { t: t + 0.04, branco: true, dur: 0.12, vol: 0.025, filtro: { tipo: 'bandpass', f: 1400, q: 1 } });
};
SFX["BOSS_SANGUE_ATAQUE"] = (ctx, t) => {
    ruido(ctx, { t, dur: 0.3, vol: 0.3, atk: 0.17, filtro: { tipo: 'bandpass', f: 160, f1: 900, q: 1.1 } });
    rosnar(ctx, t, { dur: 0.55, f: 74, vol: 0.36, corte: 1100, pulso: 23 });
    pancada(ctx, t + 0.24, 0.72, 100);
    ruido(ctx, { t: t + 0.24, branco: true, dur: 0.14, vol: 0.2, atk: 0.004, filtro: { tipo: 'bandpass', f: 1100, f1: 380, q: 1.8 } });
};
SFX["BOSS_SANGUE_DOR"] = (ctx, t) => {
    tom(ctx, { t, f0: 120, f1: 55, dur: 0.14, vol: 0.28, atk: 0.003 });
    rosnar(ctx, t + 0.02, { dur: 0.42, f: 80, vol: 0.24, corte: 900, pulso: 25 });
};
SFX["BOSS_SANGUE_FURIA"] = (ctx, t) => {
    sinoFunebre(ctx, t, 0.16);
    rosnar(ctx, t + 0.15, { dur: 2.1, f: 70, vol: 0.64, corte: 2100, pulso: 28, rev: 0.55 });
    [233.08, 246.94, 349.23].forEach(f => glide(ctx, { t: t + 0.15, tipo: 'sawtooth', pontos: [[0, f * 0.7], [0.4, f * 1.25], [1.9, f * 0.55]], dur: 2.0, vol: 0.045, atk: 0.2, rel: 0.8, vib: { f: 8, p: f * 0.04 }, rev: 0.6, filtro: { tipo: 'lowpass', f: 1500 } }));
    [0.2, 0.75, 1.25, 1.7].forEach(a => coracaoChefe(ctx, t + a, 0.34));
};
SFX["BOSS_SANGUE_MORTE"] = (ctx, t) => {
    rosnar(ctx, t, { dur: 2.6, f: 66, vol: 0.55, corte: 1200, pulso: 12, rev: 0.55 });
    [0.3, 1.0, 1.9].forEach((a, i) => coracaoChefe(ctx, t + a, 0.42 - i * 0.12)); // o coração parando
    pancada(ctx, t + 2.5, 0.8, 90);
    ruido(ctx, { t: t + 2.5, dur: 1.4, vol: 0.24, atk: 0.02, rel: 0.8, rev: 0.5, filtro: { tipo: 'lowpass', f: 600, f1: 90 } });
    sinoFunebre(ctx, t + 3.2, 0.13);
};

Object.assign(LIMITE_SOM_MS, {
    BOSS_LAVA_CHEGADA: 4000, BOSS_LAVA_VOZ: 1500, BOSS_LAVA_PASSO: 220, BOSS_LAVA_ATAQUE: 400, BOSS_LAVA_DOR: 450,
    BOSS_LAVA_FURIA: 3000, BOSS_LAVA_INVOCAR: 2000, BOSS_LAVA_VAPOR: 1100, BOSS_LAVA_MORTE: 3000,
    BOSS_SANGUE_CHEGADA: 6000, BOSS_SANGUE_VOZ: 1200, BOSS_SANGUE_PASSO: 260, BOSS_SANGUE_ATAQUE: 400, BOSS_SANGUE_DOR: 450,
    BOSS_SANGUE_FURIA: 2500, BOSS_SANGUE_MORTE: 900
});

// Toca um som de chefe. tipo: 'lava' | 'sangue'; evento: chegada, voz, passo, ataque, dor, furia, invocar, vapor, morte
// Com x, y o som é posicional; sem eles toca "no mundo todo" no volume pedido.
const REFORCO_CHEFE = { passo: 1.4, dor: 1.45, voz: 1.25 };
export function tocarSomChefe(tipo, evento, x, y, vol = 1) {
    const id = SONS[`boss_${tipo}_${evento}`];
    if (!id) return;
    vol *= REFORCO_CHEFE[evento] ?? 1;
    tocarSom(id, Number.isFinite(x) && Number.isFinite(y) ? { x, y, vol, alcance: evento === 'passo' ? 800 : 1300 } : { vol });
}

// 🌋 Magma borbulhando em volta do chefe de lava (loop posicional)
let lavaLoop = null, lavaBolhaAt = 0;
export function atualizarSomLava(ativo, dist = Infinity, dx = 0) {
    const alcance = 650;
    const I = (ativo && sfxAtivo() && dist < alcance) ? Math.pow(1 - dist / alcance, 1.2) : 0;
    if (I <= 0.01) {
        pararLoop(lavaLoop, () => { lavaLoop = null; });
        return;
    }
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (!lavaLoop) {
            const l = { nos: [], gains: [], parando: false, token: 0 };
            l.pan = ctx.createStereoPanner();
            l.nos.push(l.pan);
            l.corpo = fonteLoop(ctx, l, false, 0.7, { tipo: 'lowpass', f: 190, q: 1.6 });
            l.fritura = fonteLoop(ctx, l, true, 0.15, { tipo: 'bandpass', f: 4800, q: 0.7 });
            l.corpo.connect(l.pan);
            l.fritura.connect(l.pan);
            l.ferve = lfoLoop(ctx, l, 3.1, l.corpo);
            saida(ctx, l.pan, 'sfx', 0.05);
            lavaLoop = l;
        }
        retomarLoop(lavaLoop);
        const pan = Math.max(-1, Math.min(1, (Number(dx) || 0) / LARGURA_PAN)) * 0.8;
        lavaLoop.corpo.gain.setTargetAtTime(0.12 * I, t, 0.2);
        lavaLoop.ferve.gain.setTargetAtTime(0.05 * I, t, 0.2);
        lavaLoop.fritura.gain.setTargetAtTime(0.008 * I, t, 0.2);
        lavaLoop.pan.pan.setTargetAtTime(pan, t, 0.1);
        const agora = Date.now();
        if (agora > lavaBolhaAt) {
            lavaBolhaAt = agora + rnd(160, 600);
            const f = rnd(70, 180);
            tom(ctx, { t, f0: f, f1: f * rnd(2, 3), glide: 0.08, dur: 0.1, vol: 0.09 * I, atk: 0.012, pan });
        }
    } catch (e) {}
}

// opcoes opcionais: { vol: 0..1.5, pan: -1..1 } (ex.: som posicional)
export function tocarSom(som, opcoes) {
    if (!som || !sfxAtivo()) return;
    if (som === SONS.picareta) {
        // ⛏️ com { material: 'diamante' | 'carvao' | 'ferro' | 'ouro' | 'pedra' } troca o timbre da batida
        const mat = nomeMaterial(opcoes?.material);
        if (mat) { usouMineracaoDireta = true; som = SONS['picareta_' + mat]; }
        else ultimaPicaretada = performance.now();
    }
    const fn = SFX[som];
    if (!fn) return;
    const agora = performance.now();
    if (agora - (ultimoTocado[som] ?? -1e9) < (LIMITE_SOM_MS[som] ?? 28)) return;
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

// naCabana (opcional): passe player.inCabin para passos de tábua de madeira
// naNeve (opcional): true no bioma de frio, para passos rangendo na neve
export function atualizarSomPassos(andando, naAgua, correndo, naAreia, dt = 1, naCabana = false, naNeve = false, furtivo) {
    acompanharCorrida(!!(andando && correndo));
    // 🤫 furtivo: passe true no 8º parâmetro, ou deixe detectar (escondido/agachado e sem correr)
    const sorrateiro = !correndo && !naAgua && !naCabana &&
        !!(furtivo ?? (player?.hidden || player?.sneaking || player?.crouching || player?.agachado || player?.furtivo));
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
    if (sorrateiro) {
        stepCooldown = 27; // passos mais espaçados
        ladoPasso *= -1;
        tocarSom(SONS.passo_furtivo, { pan: ladoPasso * 0.08, vol: naNeve ? 1.15 : 1 });
        return;
    }

    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.003;
        ladoPasso *= -1;
        const pan = ladoPasso * 0.07;
        const v = rnd(0.85, 1.15);
        if (naAgua) {
            ruido(ctx, { t, branco: true, dur: 0.16, vol: 0.12 * v, atk: 0.01, pan, rev: 0.12, filtro: { tipo: 'bandpass', f: rnd(800, 1100), f1: 420, q: 1.3 } });
            tom(ctx, { t: t + 0.01, f0: rnd(300, 420), f1: rnd(120, 160), dur: 0.07, vol: 0.05, pan });
        } else if (naCabana) {
            // 🪵 tábua de madeira: baque oco + rangido curto
            tom(ctx, { t, tipo: 'triangle', f0: rnd(150, 190), f1: 80, dur: 0.09, vol: 0.12 * v, pan, rev: 0.08 });
            ruido(ctx, { t, dur: 0.05, vol: 0.07 * v, pan, filtro: { tipo: 'lowpass', f: rnd(700, 950) } });
            if (Math.random() < 0.18) tom(ctx, { t: t + 0.03, tipo: 'sawtooth', f0: rnd(280, 380), f1: rnd(200, 260), dur: 0.1, vol: 0.02, pan, filtro: { tipo: 'bandpass', f: 520, q: 4 } });
        } else if (naNeve) {
            // ❄️ neve compactando: "crunch" granulado + baque fofo
            for (let i = 0; i < 4; i++) {
                ruido(ctx, { t: t + i * rnd(0.012, 0.022), branco: true, dur: 0.028, vol: 0.1 * v * (1 - i * 0.15), atk: 0.003, pan, filtro: { tipo: 'bandpass', f: rnd(1300, 3200), q: 1.6 } });
            }
            ruido(ctx, { t, dur: 0.11, vol: 0.13 * v, atk: 0.012, pan, filtro: { tipo: 'lowpass', f: 620, f1: 260 } });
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
        if (tipo === 'chuva_inicio') {
            // harpa descendo: as primeiras gotas
            [784, 659.25, 523.25, 440].forEach((f, i) => {
                tom(ctx, { t: t + i * 0.25, canal: 'music', tipo: 'triangle', f0: f, dur: 1.4, vol: 0.07, atk: 0.004, rev: 0.6, filtro: { tipo: 'lowpass', f: 2400 } });
                tom(ctx, { t: t + i * 0.25, canal: 'music', f0: f * 2, dur: 0.4, vol: 0.02, atk: 0.003, rev: 0.5 });
            });
            return;
        }
        if (tipo === 'chuva_fim') {
            // flauta subindo: o céu abre
            [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => flauta(ctx, t + i * 0.28, f, 0.07, 2.4 - i * 0.2, 0.6));
            sino(ctx, t + 1.0, 1318.5, 0.045, 2.2, 0.65, 'music');
            return;
        }
        if (tipo === 'boss_lava' || tipo === 'boss_sangue') {
            const lava = tipo === 'boss_lava';
            (lava ? [73.42, 77.78, 110] : [65.41, 92.5, 98]).forEach(f => tocarInstrumento('metais', f, 0.09, 1.6, true, 1800, t));
            [0, 0.16, 0.32, 0.46, 0.58].forEach((a, i) => tocarPercussao('taiko', 0.07 + i * 0.025, t + a));
            if (!lava) tocarInstrumento('coro', 261.63, 0.07, 2.2, true, 1500, t + 0.1);
            return;
        }
        if (tipo === 'boss_vitoria') {
            // fanfarra curta: o chefe caiu
            [[0, 293.66], [0.18, 369.99], [0.36, 440], [0.6, 587.33]].forEach(([a, f], i) => tocarInstrumento('metais', f, i === 3 ? 0.1 : 0.075, i === 3 ? 2.2 : 0.3, true, 2600, t + a));
            [146.83, 220, 369.99].forEach(f => tocarInstrumento('pad', f, 0.05, 3.2, true, 1200, t + 0.6));
            tocarPercussao('taiko', 0.18, t + 0.6);
            sino(ctx, t + 0.75, 1174.66, 0.06, 2.4, 0.6, 'music');
            return;
        }
        if (tipo === 'frio_entrar') {
            // cascata de cristais descendo + sopro gelado
            [2093, 1760, 1567.98, 1318.5, 1174.66, 880].forEach((f, i) => tocarInstrumento('cristal', f, 0.055, 1.6, true, 3000, t + i * 0.13));
            ruido(ctx, { t, canal: 'music', branco: true, dur: 3.0, vol: 0.025, atk: 1.1, rel: 1.3, rev: 0.6, filtro: { tipo: 'bandpass', f: 1800, f1: 700, q: 3 } });
            tom(ctx, { t, canal: 'music', f0: 82.41, dur: 3.0, vol: 0.05, atk: 0.8, rel: 1.4, rev: 0.4 });
            return;
        }
        if (tipo === 'frio_sair') {
            [523.25, 659.25, 783.99].forEach((f, i) => flauta(ctx, t + i * 0.25, f, 0.07, 2.2, 0.55));
            return;
        }
        if (tipo === 'amanhecer2') {
            // arpejo de harpa subindo + motivo de flauta
            [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => {
                tom(ctx, { t: t + i * 0.14, canal: 'music', tipo: 'triangle', f0: f, dur: 1.8, vol: 0.075, atk: 0.004, rev: 0.55, filtro: { tipo: 'lowpass', f: 3000 } });
            });
            [880, 987.77, 1174.66].forEach((f, i) => flauta(ctx, t + 0.9 + i * 0.45, f, 0.08, 2.0, 0.55));
            tom(ctx, { t, canal: 'music', f0: 146.83, dur: 3.2, vol: 0.05, atk: 0.5, rel: 1.6, rev: 0.4 });
            return;
        }
        if (tipo === 'anoitecer2') {
            // sinos graves esparsos e um pad escuro
            [220, 164.81, 130.81].forEach((f, i) => sino(ctx, t + i * 0.7, f * 2, 0.06, 3.0, 0.7, 'music'));
            [110, 130.81, 164.81].forEach(f => tom(ctx, { t, canal: 'music', tipo: 'sawtooth', f0: f, dur: 3.6, vol: 0.02, atk: 0.8, rel: 1.8, rev: 0.5, filtro: { tipo: 'lowpass', f: 500 } }));
            return;
        }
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

// 🏠 CHUVA ABAFADA DENTRO DA CABANA: filtro mais fechado + volume menor (som aconchegante de abrigo)
let chuvaDentro = false;
const ganhoChuva = () => (chuvaDentro ? 0.095 : 0.24);

function aplicarAbafoChuva(ctx, tc = 0.35) {
    if (!rainAudioNode || rainStopping || !rainGainNode || !rainFilterNode) return;
    try {
        const t = ctx.currentTime;
        rainGainNode.gain.cancelScheduledValues(t);
        rainGainNode.gain.setValueAtTime(Math.max(0.001, rainGainNode.gain.value), t);
        rainGainNode.gain.setTargetAtTime(ganhoChuva(), t, tc);
        rainFilterNode.frequency.setTargetAtTime(chuvaDentro ? 380 : 1150, t, tc);
        const [, midF, midG, , hiF, hiG] = rainExtras;
        if (midG) midG.gain.setTargetAtTime(chuvaDentro ? 0.012 : 0.07, t, tc);
        if (hiG) hiG.gain.setTargetAtTime(chuvaDentro ? 0.002 : 0.03, t, tc);
        if (midF) midF.frequency.setTargetAtTime(chuvaDentro ? 900 : 2400, t, tc);
        if (hiF) hiF.frequency.setTargetAtTime(chuvaDentro ? 2200 : 5200, t, tc);
    } catch (e) {}
}

// Chame todo tick com player.inCabin. Só age quando o valor muda (transição suave).
export function atualizarAbafoChuva(dentro) {
    dentro = !!dentro;
    if (dentro === chuvaDentro) return;
    chuvaDentro = dentro;
    if (ctxAudio) aplicarAbafoChuva(ctxAudio);
}

export function iniciarSomChuva() {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    prepararTrovoes(); // deixa os trovões prontos antes do primeiro raio (evita engasgo)
    if (rainAudioNode) {
        if (rainStopping) {
            rainStopToken++;
            rainStopping = false;
            try {
                const t = ctx.currentTime;
                rainGainNode.gain.cancelScheduledValues(t);
                rainGainNode.gain.setValueAtTime(Math.max(0.001, rainGainNode.gain.value), t);
                rainGainNode.gain.linearRampToValueAtTime(ganhoChuva(), t + 1.0);
            } catch (e) {}
        }
        return;
    }

    const t = ctx.currentTime;
    rainGainNode = ctx.createGain();
    rainGainNode.gain.setValueAtTime(0.001, t);
    rainGainNode.gain.linearRampToValueAtTime(ganhoChuva(), t + 1.5);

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
    if (chuvaDentro) aplicarAbafoChuva(ctx, 0.05); // começou a chover com o jogador já dentro da cabana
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

// ⚡ TROVÃO REALISTA (v3): simulação física do canal do raio, sintetizada amostra a amostra.
// Um raio é um canal tortuoso de quilômetros. Cada pedacinho dele explode ao mesmo tempo, mas o som de cada um
// chega em um instante diferente (343 m/s). A soma de milhares de ondas de choque ("ondas N") produz naturalmente
// o rasgo, o ESTRONDO, os estouros secundários e o rolar que se afasta. Por cima: golpe sub-grave, eco no relevo
// e o ar abafando os agudos conforme a distância.
// dist: 0 = muito perto (estalo violento) … 1 = muito longe (só o rolar grave e abafado)
function* etapasTrovao(ctx, dist) {
    const sr = ctx.sampleRate, R = Math.random, DOIS_PI = Math.PI * 2, SOM = 343;
    const perto = 1 - dist;
    const dur = 7.5 + dist * 2.5;
    const n = Math.floor(sr * dur);
    const buf = ctx.createBuffer(2, n, sr);
    const t0 = 0.2;                                   // instante em que a primeira frente de onda chega
    const kLP = (hz) => 1 - Math.exp(-DOIS_PI * Math.min(hz, sr * 0.45) / sr);

    // ---- 1. GEOMETRIA DO CANAL: tronco subindo, trecho dentro da nuvem e ramificações ----
    const D = 55 + Math.pow(dist, 1.5) * 4200;        // distância horizontal do ponto de impacto (m)
    const segs = [];                                   // [x, y, z, dx, dy, dz, força]
    const caminhar = (p, rumo, passos, tam, forca, guardar) => {
        let [x, y, z] = p, [vx, vy, vz] = rumo;
        for (let i = 0; i < passos; i++) {
            vx = vx * 0.72 + rumo[0] * 0.28 + (R() - 0.5) * 0.95;
            vy = vy * 0.72 + rumo[1] * 0.28 + (R() - 0.5) * 0.95;
            vz = vz * 0.72 + rumo[2] * 0.28 + (R() - 0.5) * 0.95;
            const m = Math.hypot(vx, vy, vz) || 1, ux = vx / m, uy = vy / m, uz = vz / m;
            segs.push([x + ux * tam / 2, y + uy * tam / 2, z + uz * tam / 2, ux, uy, uz, forca]);
            x += ux * tam; y += uy * tam; z += uz * tam;
            if (guardar && i % 37 === 20) guardar.push([x, y, z]);
        }
        return [x, y, z];
    };
    const nos = [];
    const topo = caminhar([D, 0, (R() - 0.5) * 60], [0, 1, 0], 270, 7, 1, nos);
    const ang = R() * DOIS_PI;
    caminhar(topo, [Math.cos(ang), 0.12, Math.sin(ang)], 190, 12, 0.7);          // canal horizontal na nuvem
    for (const p of nos) {
        const a = R() * DOIS_PI;
        caminhar(p, [Math.cos(a), R() * 0.9 - 0.35, Math.sin(a)], 18 + (R() * 45 | 0), 6, 0.28 + R() * 0.2);
    }

    // ---- 2. ONDAS N somadas em 4 faixas de distância (cada faixa recebe um filtro de absorção do ar) ----
    const LIMITES = [230, 750, 2000, Infinity];
    const CORTES = [9500, 3200, 1150, 430];
    // descargas de retorno: o mesmo canal "pisca" e estoura mais de uma vez
    const golpes = [{ t: 0, a: 1 }];
    let acum = 0;
    for (let k = 0, q = 1 + (R() * 3 | 0); k < q; k++) { acum += 0.05 + R() * 0.13; golpes.push({ t: acum, a: 0.3 + R() * 0.45 }); }

    const canais = [];
    for (let c = 0; c < 2; c++) {
        const faixas = LIMITES.map(() => new Float32Array(n));
        const ouvidoZ = c ? 0.12 : -0.12;
        let rMin = Infinity;
        for (const s of segs) { const r = Math.hypot(s[0], s[1], s[2]); if (r < rMin) rMin = r; }
        for (const s of segs) {
            const [x, y, z, ux, uy, uz, forca] = s;
            const r = Math.hypot(x, y - 1.7, z - ouvidoZ * 40);
            const cos = Math.abs((x * ux + y * uy + z * uz) / (Math.hypot(x, y, z) || 1));
            // o segmento visto "de lado" estoura muito mais forte que o visto "de ponta"
            const amp = forca * (0.12 + Math.pow(1 - cos, 1.6)) * Math.pow(rMin / Math.max(rMin, r), 1.25) * (0.5 + R());
            const atraso = Math.max(0, r - rMin) / SOM * 0.78;
            const T = 0.0032 + r * 0.0000075 + R() * 0.0018; // a onda se alonga (fica mais grave) com a distância
            const len = Math.max(4, Math.floor(T * sr));
            let b = 0; while (r > LIMITES[b]) b++;
            const saidaB = faixas[b];
            for (const g of golpes) {
                if (g.t > 0 && forca < 0.9) continue;          // só o tronco principal repete
                const i0 = Math.floor((t0 + atraso + g.t) * sr);
                for (let j = 0; j < len && i0 + j < n; j++) saidaB[i0 + j] += amp * g.a * (1 - 2 * j / len);
            }
        }
        const mix = new Float32Array(n), longe = new Float32Array(n);
        for (let b = 0; b < faixas.length; b++) {
            const d = faixas[b], k = kLP(CORTES[b] * (0.35 + 0.65 * perto));
            let a1 = 0, a2 = 0;
            for (let i = 0; i < n; i++) {
                a1 += k * (d[i] - a1); a2 += k * (a1 - a2);
                mix[i] += a2 * (b === 3 ? 1.35 : 1);
                if (b >= 2) longe[i] += Math.abs(a2); else longe[i] += Math.abs(a2) * 0.45;
            }
        }
        canais.push({ mix, longe });
        yield;
    }

    const picoDe = (d) => { let p = 1e-6; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > p) p = a; } return p; };
    const escalaMix = 1 / Math.max(picoDe(canais[0].mix), picoDe(canais[1].mix));

    // ---- 3. ESTALO INICIAL (somado igual nos dois ouvidos): chicotada + "KRA-KOOOM" ----
    const nC = Math.floor(sr * 1.6);
    const crk = new Float32Array(nC);
    {
        const kH = kLP(600), kT = kLP(95);
        const estouros = [{ t: 0, a: 1 }, { t: 0.018 + R() * 0.02, a: 0.75 }, { t: 0.07 + R() * 0.06, a: 0.9 }, { t: 0.2 + R() * 0.15, a: 0.45 }];
        let h = 0, l1 = 0, l2 = 0, fase = 0;
        for (let i = 0; i < nC; i++) {
            const t = i / sr, w = R() * 2 - 1;
            h += kH * (w - h);
            l1 += kT * (w - l1); l2 += kT * (l1 - l2);
            let seco = 0, peso = 0;
            for (const e of estouros) {
                const te = t - e.t;
                if (te < 0) continue;
                seco += e.a * (Math.exp(-te / 0.012) * 1.5 + Math.exp(-te / 0.085) * 0.32);
                peso += e.a * Math.min(1, te / 0.006) * Math.exp(-te / 0.28);
            }
            // golpe sub-grave que cai de ~75 Hz para ~28 Hz (o que se sente no peito)
            const tb = Math.max(0, t - 0.012);
            fase += DOIS_PI * (28 + 50 * Math.exp(-tb / 0.18)) / sr;
            const sub = Math.sin(fase) * Math.min(1, tb / 0.015) * Math.exp(-tb / 0.42);
            crk[i] = (w - h) * seco * 0.8 * perto + l2 / Math.sqrt(kT) * peso * 1.5 + sub * 0.75;
        }
    }
    const ganhoCrack = Math.pow(perto, 1.8) * 1.25;
    const iC = Math.floor(t0 * sr);

    // ---- 4. MONTAGEM: canal + textura rasgada + retumbo que segue a geometria + ecos do relevo ----
    for (let c = 0; c < 2; c++) {
        const { mix, longe } = canais[c];
        const out = buf.getChannelData(c);
        const escalaLonge = 1 / picoDe(longe);
        const kSeg = kLP(5), kR = kLP(75 + 70 * perto), kTx = kLP(900 + 2600 * perto), kTxB = kLP(180), kLead = kLP(1500);
        let env1 = 0, env2 = 0, rap = 0, r1 = 0, r2 = 0, x1 = 0, x2 = 0, hl = 0, flut = 1, alvo = 1, prox = 0;
        const seco = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            const t = i / sr, w = R() * 2 - 1, m = mix[i] * escalaMix, e = longe[i] * escalaLonge;
            env1 += kSeg * (e - env1); env2 += kSeg * (env1 - env2);
            rap += (Math.abs(m) - rap) * (Math.abs(m) > rap ? 0.2 : 0.004);
            if (t >= prox) { alvo = 0.45 + R() * 1.1; prox = t + 0.05 + R() * 0.16; }
            flut += (alvo - flut) * 0.0009;
            // retumbo grave
            r1 += kR * (w - r1); r2 += kR * (r1 - r2);
            const cauda = t > t0 ? Math.min(1, (t - t0) / 0.15) * Math.exp(-(t - t0) / (2.3 + dist * 1.3)) : 0;
            const retumbo = r2 / Math.sqrt(kR) * (env2 * 3.2 + cauda * 0.55) * flut * 0.62;
            // textura de ar rasgando, colada nas ondas
            x1 += kTx * (w - x1); x2 += kTxB * (w - x2);
            const rasgo = (x1 - x2) * rap * (1.1 + 1.6 * perto);
            let v = m * 1.35 + rasgo + retumbo;
            const ic = i - iC;
            if (ic >= 0 && ic < nC) v += crk[ic] * ganhoCrack;
            // chiado e cliques do líder logo antes do estalo (só quando é perto)
            if (perto > 0.55 && i < iC) {
                const p = i / iC;
                hl += kLead * (w - hl);
                v += (w - hl) * (p * p * p * 0.07 + (R() < 0.0012 ? 0.5 * p : 0)) * perto;
            }
            seco[i] = v;
        }
        yield;
        // ecos em morros, árvores e nuvens: cópias atrasadas e escurecidas, diferentes em cada ouvido
        out.set(seco);
        for (let k = 0; k < 5; k++) {
            const atraso = Math.floor((0.16 + k * 0.34 + R() * 0.3) * sr);
            const g = (0.42 - k * 0.062) * (0.7 + R() * 0.6);
            const kE = kLP(850 - k * 130);
            let a1 = 0, a2 = 0;
            for (let i = atraso; i < n; i++) { a1 += kE * (seco[i - atraso] - a1); a2 += kE * (a1 - a2); out[i] += a2 * g * 1.4; }
        }
        yield;
    }

    // ---- 5. acabamento: remove DC/infrassom, saturação suave (dá "peso") e normaliza ----
    let pico = 1e-6;
    for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c), a = Math.exp(-DOIS_PI * 22 / sr);
        let xa = 0, ya = 0;
        for (let i = 0; i < n; i++) { const x = d[i]; ya = a * (ya + x - xa); xa = x; d[i] = ya; const m = Math.abs(ya); if (m > pico) pico = m; }
    }
    const drive = (2.1 + perto * 0.9) / pico;
    let pico2 = 1e-6;
    for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        const kAr = kLP(650 + 17000 * perto * perto); // o ar abafa também os agudos criados pela saturação
        let f1 = 0, f2 = 0;
        for (let i = 0; i < n; i++) {
            f1 += kAr * (Math.tanh(d[i] * drive) - f1); f2 += kAr * (f1 - f2);
            d[i] = f2 * Math.min(1, i / (sr * 0.004), (n - i) / (sr * 1.4));
            const m = Math.abs(d[i]); if (m > pico2) pico2 = m;
        }
    }
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= 0.98 / pico2; }
    return buf;
}

const DIST_FAIXAS = [0.1, 0.42, 0.8];
const trovaoPronto = (ctx, f) => trovoesCache[f] && trovoesCache[f].sampleRate === ctx.sampleRate;
function trovaoDaFaixa(ctx, faixa) {
    if (!trovaoPronto(ctx, faixa)) {
        const it = etapasTrovao(ctx, DIST_FAIXAS[faixa]);
        let r = it.next();
        while (!r.done) r = it.next();
        trovoesCache[faixa] = r.value;
    }
    return trovoesCache[faixa];
}

// ⚡ Pré-gera os trovões em pedacinhos (várias etapas curtas), para o primeiro raio não travar o jogo.
// iniciarSomChuva() já chama sozinho; se quiser, chame também na tela de carregamento.
let preparandoTrovoes = false;
export function prepararTrovoes() {
    if (preparandoTrovoes || !sfxAtivo()) return;
    preparandoTrovoes = true;
    let f = 0, it = null;
    const passo = () => {
        try {
            const ctx = getAudioContext();
            while (!it && f < DIST_FAIXAS.length && trovaoPronto(ctx, f)) f++;
            if (f >= DIST_FAIXAS.length) { preparandoTrovoes = false; return; }
            if (!it) it = etapasTrovao(ctx, DIST_FAIXAS[f]);
            const r = it.next();
            if (r.done) { if (!trovaoPronto(ctx, f)) trovoesCache[f] = r.value; it = null; f++; }
        } catch (e) { preparandoTrovoes = false; return; }
        setTimeout(passo, 60);
    };
    setTimeout(passo, 60);
}

// distancia: 0 (em cima de você) … 1 (muito longe). Sem argumento, sorteia (a maioria dos raios cai perto/médio).
// volume: multiplicador extra (ex.: trovões distantes de ambiente tocam mais baixo).
// atraso (opcional, segundos): tempo entre o clarão e o som, como na vida real. Padrão 0.
export function tocarSomTrovao(distancia, volume = 1, atraso = 0) {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const dist = (typeof distancia === 'number')
            ? Math.max(0, Math.min(1, distancia))
            : 0.02 + Math.pow(Math.random(), 1.6) * 0.65;
        const perto = 1 - dist;
        const faixa = dist < 0.30 ? 0 : (dist < 0.65 ? 1 : 2);
        const src = ctx.createBufferSource();
        src.buffer = trovaoDaFaixa(ctx, faixa);
        src.playbackRate.value = rnd(0.9, 1.08);
        // o ar absorve os agudos com a distância (de perto o estalo passa inteiro)
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = (1800 + 18000 * perto * perto) * (chuvaDentro ? 0.22 : 1); // dentro da cabana o trovão chega abafado
        const g = ctx.createGain();
        g.gain.value = (0.7 + 0.65 * perto) * volume * volMul * (chuvaDentro ? 0.7 : 1);   // alto: o compressor do master segura os picos
        src.connect(lp); lp.connect(g);
        const pan = rnd(-0.35, 0.35);
        saida(ctx, g, 'sfx', 0.12 + 0.28 * dist, pan);
        src.start(ctx.currentTime + Math.max(0, Number(atraso) || 0));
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
    // eventos aceitos: cacando, mordida, dash, rugido, mordida_comer, rosnado_arbusto
}

function oncaInterna(ctx, evento) {
    try {
        const t = ctx.currentTime + 0.005;
        if (evento === "mordida_comer") {
            if (livre('oncaComer', 1300)) SFX["SINTETIZADOR_ONCA_COMER"](ctx, t);
        } else if (evento === "rosnado_arbusto") {
            if (livre('oncaArbusto', 1600)) SFX["SINTETIZADOR_ONCA_ROSNADO_ARBUSTO"](ctx, t);
        } else if (evento === "mordida") {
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
            rosnar(ctx, t, { dur: 1.0, f: 105, vol: 0.28, corte: 1900, pulso: 31, rev: 0.35 });
        } else {
            // rosnado
            tom(ctx, { t, tipo: 'sawtooth', f0: 118, f1: 80, dur: 0.55, vol: 0.22, atk: 0.08, rel: 0.2, vib: { f: 26, p: 18 }, filtro: { tipo: 'lowpass', f: 700 } });
            ruido(ctx, { t, dur: 0.5, vol: 0.08, atk: 0.1, filtro: { tipo: 'bandpass', f: 400, q: 1 } });
            rosnar(ctx, t, { dur: 0.7, f: 88, vol: 0.2, corte: 1100, pulso: 28 });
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

// ───────────────────────── NOVOS SONS: AMBIENTE E CORPO ─────────────────────────
const cdSons = {};
function livre(nome, ms) {
    const a = Date.now();
    if (cdSons[nome] && a - cdSons[nome] < ms) return false;
    cdSons[nome] = a;
    return true;
}
// Oscilador com várias paradas de frequência: pontos [[segundos, Hz], ...] em ordem crescente
function glide(ctx, o) {
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.05, o.dur);
    const vol = Math.max(0.0002, (o.vol ?? 0.1) * volMul);
    const atk = Math.min(o.atk ?? 0.02, dur * 0.6);
    const src = ctx.createOscillator();
    src.type = o.tipo ?? 'sine';
    const pts = o.pontos;
    src.frequency.setValueAtTime(Math.max(1, pts[0][1]), t + pts[0][0]);
    for (let k = 1; k < pts.length; k++) src.frequency.exponentialRampToValueAtTime(Math.max(1, pts[k][1]), t + pts[k][0]);
    if (o.vib) {
        const l = ctx.createOscillator(), lg = ctx.createGain();
        l.frequency.setValueAtTime(o.vib.f, t);
        lg.gain.setValueAtTime(o.vib.p, t);
        l.connect(lg); lg.connect(src.frequency);
        l.start(t); l.stop(t + dur + 0.05);
    }
    const ult = aplicarFiltros(ctx, src, listaFiltros(o), t, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) g.gain.setValueAtTime(vol, Math.max(t + atk, t + dur - o.rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);
    saida(ctx, g, o.canal ?? 'sfx', o.rev ?? 0, (o.pan ?? 0) + panGlobal);
    src.start(t);
    src.stop(t + dur + 0.05);
}

// 🌬️ Rajada de vento: sopro grave que cresce e some + folhas farfalhando
export function tocarRajadaVento(intens = 1) {
    if (!sfxAtivo() || !livre('vento', 9000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, d = rnd(2.2, 4.4), pan = rnd(-0.6, 0.6), f = rnd(260, 520);
        ruido(ctx, { t, dur: d, vol: 0.05 * intens, atk: d * 0.45, rev: 0.3, pan, filtro: { tipo: 'bandpass', f, f1: f * rnd(1.5, 2.4), q: 0.7 } });
        ruido(ctx, { t: t + 0.2, dur: d * 0.8, vol: 0.022 * intens, atk: d * 0.4, rev: 0.4, pan, branco: true, filtro: { tipo: 'highpass', f: 2200 } });
    } catch (e) {}
}

// 🐸 Sapo: duas sequências de pulsos graves ("rrrib… rrrib")
export function tocarSapo() {
    if (!sfxAtivo() || !livre('sapo', 14000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.8, 0.8), base = rnd(170, 250);
        for (let r = 0; r < 2; r++) {
            const t1 = t + r * rnd(0.55, 0.8), n = 4 + Math.floor(rnd(0, 3));
            for (let i = 0; i < n; i++) {
                tom(ctx, { t: t1 + i * 0.058, tipo: 'sawtooth', f0: base * (1 + i * 0.05), f1: base * (0.95 + i * 0.05), dur: 0.05, vol: 0.05, atk: 0.004, pan, rev: 0.3, filtro: { tipo: 'lowpass', f: 900, q: 2 } });
            }
        }
    } catch (e) {}
}

// 🦇 Morcego: chirros agudos curtos descendo
export function tocarMorcego() {
    if (!sfxAtivo() || !livre('morcego', 25000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.8, 0.8), n = 4 + Math.floor(rnd(0, 3));
        for (let i = 0; i < n; i++) {
            tom(ctx, { t: t + i * 0.09, f0: rnd(5200, 7000), f1: 3000, dur: 0.035, vol: 0.014, atk: 0.003, pan, rev: 0.3 });
        }
        ruido(ctx, { t, dur: 0.5, vol: 0.012, atk: 0.1, pan, rev: 0.2, filtro: { tipo: 'bandpass', f: 1500, q: 1 } });
    } catch (e) {}
}

// 🐺 Uivo de lobo distante (com resposta mais longe)
export function tocarUivoLobo() {
    if (!sfxAtivo() || !livre('lobo', 60000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.7, 0.7), k = rnd(0.9, 1.15);
        const uivo = (t0, esc, vol, p) => {
            const pts = [[0, 300 * esc], [0.9, 520 * esc], [1.9, 500 * esc], [3.7, 290 * esc]];
            glide(ctx, { t: t0, pontos: pts, dur: 3.8, vol, atk: 0.5, rel: 1.5, rev: 0.7, pan: p, vib: { f: 5.5, p: 3 * esc }, filtro: { tipo: 'lowpass', f: 1700 } });
            glide(ctx, { t: t0, pontos: pts.map(([a, f]) => [a, f * 2]), dur: 3.8, vol: vol * 0.22, atk: 0.6, rel: 1.5, rev: 0.7, pan: p, filtro: { tipo: 'lowpass', f: 2400 } });
            ruido(ctx, { t: t0, dur: 3.2, vol: vol * 0.15, atk: 0.6, rev: 0.6, pan: p, filtro: { tipo: 'bandpass', f: 900, q: 2 } });
        };
        uivo(t, k, 0.07, pan);
        uivo(t + rnd(2.2, 4), k * 1.18, 0.035, -pan);
    } catch (e) {}
}

// 🌿 Galho quebrando ao longe
export function tocarGalhoQuebrando() {
    if (!sfxAtivo() || !livre('galho', 20000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.9, 0.9);
        ruido(ctx, { t, branco: true, dur: 0.05, vol: 0.07, atk: 0.001, pan, rev: 0.4, filtro: { tipo: 'bandpass', f: rnd(2000, 3200), q: 1.2 } });
        tom(ctx, { t, tipo: 'triangle', f0: 900, f1: 380, dur: 0.06, vol: 0.05, atk: 0.001, pan, rev: 0.4 });
        ruido(ctx, { t: t + 0.07, dur: 0.35, vol: 0.02, atk: 0.05, pan, rev: 0.4, filtro: { tipo: 'bandpass', f: 1200, q: 0.8 } });
    } catch (e) {}
}

// 🦗 Cigarra: zumbido agudo com modulação rápida (dia)
export function tocarCigarra() {
    if (!sfxAtivo() || !livre('cigarra', 40000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, d = rnd(2.5, 4.2), f = rnd(4300, 5200), pan = rnd(-0.8, 0.8);
        const src = ctx.createOscillator(); src.type = 'square'; src.frequency.value = f;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6;
        const am = ctx.createGain(); am.gain.value = 0.5;
        const lfo = ctx.createOscillator(); lfo.frequency.value = rnd(38, 52);
        const lg = ctx.createGain(); lg.gain.value = 0.5;
        lfo.connect(lg); lg.connect(am.gain);
        const env = ctx.createGain();
        const v = 0.02 * volMul;
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(v, t + 0.7);
        env.gain.setValueAtTime(v, t + d - 0.8);
        env.gain.exponentialRampToValueAtTime(0.0001, t + d);
        src.connect(bp); bp.connect(am); am.connect(env);
        saida(ctx, env, 'sfx', 0.2, pan);
        src.start(t); lfo.start(t); src.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
    } catch (e) {}
}

// 🐦 Sabiá: frase curta de assobios que sobem e descem (diferente do pio simples)
export function tocarSabia(forcar = false) {
    if (!sfxAtivo()) return;
    if (!forcar && !livre('sabia', 25000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.8, 0.8), n = 3 + Math.floor(rnd(0, 4));
        let f = rnd(1900, 2900), ti = t;
        for (let i = 0; i < n; i++) {
            const sobe = Math.random() < 0.5;
            glide(ctx, { t: ti, pontos: [[0, f], [0.1, sobe ? f * 1.35 : f * 0.75]], dur: 0.12, vol: 0.03, atk: 0.01, pan, rev: 0.35 });
            f = Math.max(1500, Math.min(3600, f * rnd(0.9, 1.12)));
            ti += rnd(0.15, 0.22);
        }
    } catch (e) {}
}

// 🌅 Coro dos pássaros ao amanhecer
export function tocarCoroDaManha() {
    if (!sfxAtivo()) return;
    for (let i = 0; i < 7; i++) {
        setTimeout(() => {
            if (Math.random() < 0.5) tocarSabia(true); else tocarPioPassaro();
        }, i * rnd(300, 700) + Math.random() * 400);
    }
}

// ❤️ Batimento cardíaco (vida baixa): "tum-tum" grave
export function tocarBatimento(intens = 1) {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        tom(ctx, { t, f0: 64, f1: 44, glide: 0.12, dur: 0.2, vol: 0.42 * intens, atk: 0.005 });
        tom(ctx, { t: t + 0.19, f0: 56, f1: 40, glide: 0.1, dur: 0.16, vol: 0.3 * intens, atk: 0.005 });
        ruido(ctx, { t, dur: 0.1, vol: 0.05 * intens, filtro: { tipo: 'lowpass', f: 200 } });
    } catch (e) {}
}

// 😮‍💨 Respiração ofegante (exausto)
export function tocarOfegar() {
    if (!sfxAtivo() || !livre('ofegar', 1300)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        ruido(ctx, { t, dur: 0.55, vol: 0.045, atk: 0.2, rev: 0.1, filtro: { tipo: 'bandpass', f: 1000, f1: 1500, q: 0.8 } });
        ruido(ctx, { t: t + 0.62, dur: 0.5, vol: 0.04, atk: 0.05, rev: 0.1, filtro: { tipo: 'bandpass', f: 1400, f1: 700, q: 0.8 } });
    } catch (e) {}
}

// 🍖 Barriga roncando (fome)
export function tocarBarriga() {
    if (!sfxAtivo() || !livre('barriga', 25000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        glide(ctx, { t, pontos: [[0, 95], [0.35, 70], [0.7, 110], [1.1, 60]], tipo: 'sawtooth', dur: 1.2, vol: 0.04, atk: 0.1, vib: { f: 9, p: 6 }, rev: 0.1, filtro: { tipo: 'lowpass', f: 260, q: 2 } });
        ruido(ctx, { t, dur: 1.0, vol: 0.03, atk: 0.2, filtro: { tipo: 'lowpass', f: 300 } });
    } catch (e) {}
}

// 🥶 Dentes batendo de frio
export function tocarTiritar() {
    if (!sfxAtivo() || !livre('tiritar', 9000)) return;
    const ctx = getAudioContext();
    try {
        let t = ctx.currentTime;
        const n = 9 + Math.floor(rnd(0, 5));
        for (let i = 0; i < n; i++) {
            ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.035, atk: 0.001, filtro: { tipo: 'bandpass', f: 2600, q: 3 } });
            t += rnd(0.04, 0.07);
        }
    } catch (e) {}
}

// 🚨 Alerta sutil quando um zumbi encosta em você
export function tocarAlertaProximidade() {
    if (!sfxAtivo() || !livre('alertaProx', 9000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        tom(ctx, { t, f0: 98, f1: 82, dur: 0.7, vol: 0.1, atk: 0.15, rel: 0.4, rev: 0.2 });
        tom(ctx, { t, tipo: 'sawtooth', f0: 155, f1: 146, dur: 0.6, vol: 0.035, atk: 0.12, rev: 0.2, filtro: { tipo: 'lowpass', f: 500 } });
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
            case 'guizo':
                [6200, 7400, 8800].forEach((f, k) => tom(ctx, { t: t + k * 0.004, canal: c, f0: f, dur: 0.09, vol: vol * 0.25, atk: 0.001 }));
                ruido(ctx, { t, canal: c, branco: true, dur: 0.08, vol: vol * 0.5, atk: 0.001, filtro: { tipo: 'highpass', f: 8000 } });
                break;
            case 'clave':
                tom(ctx, { t, canal: c, f0: 2500, f1: 2200, dur: 0.05, vol, atk: 0.001, rev: 0.2 });
                tom(ctx, { t, canal: c, f0: 3700, dur: 0.025, vol: vol * 0.4, atk: 0.001 });
                break;
            case 'tribal':
                tom(ctx, { t, canal: c, f0: 150, f1: 85, glide: 0.18, dur: 0.34, vol: vol * 1.1, atk: 0.003, rev: 0.3 });
                ruido(ctx, { t, canal: c, dur: 0.05, vol: vol * 0.3, filtro: { tipo: 'lowpass', f: 900 } });
                break;
            case 'bongo':
                tom(ctx, { t, canal: c, f0: 330, f1: 250, glide: 0.07, dur: 0.11, vol, atk: 0.001, rev: 0.12 });
                tom(ctx, { t, canal: c, f0: 660, f1: 500, dur: 0.05, vol: vol * 0.4, atk: 0.001 });
                ruido(ctx, { t, canal: c, branco: true, dur: 0.012, vol: vol * 0.2, filtro: { tipo: 'bandpass', f: 3000, q: 1 } });
                break;
            case 'conga':
                tom(ctx, { t, canal: c, f0: 210, f1: 150, glide: 0.1, dur: 0.18, vol, atk: 0.002, rev: 0.15 });
                tom(ctx, { t, canal: c, f0: 420, f1: 300, dur: 0.07, vol: vol * 0.35, atk: 0.001 });
                break;
            case 'taiko':
                tom(ctx, { t, canal: c, f0: 125, f1: 46, glide: 0.2, dur: 0.55, vol: vol * 1.3, atk: 0.003, rev: 0.3 });
                ruido(ctx, { t, canal: c, dur: 0.06, vol: vol * 0.35, filtro: { tipo: 'lowpass', f: 700 } });
                break;
            case 'pandeiro':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.09, vol, atk: 0.002, filtro: { tipo: 'bandpass', f: 4500, q: 1.2 } });
                tom(ctx, { t, canal: c, f0: 2600, dur: 0.04, vol: vol * 0.25, atk: 0.001 });
                break;
            case 'madeira':
                tom(ctx, { t, canal: c, f0: 1200, f1: 820, dur: 0.07, vol, atk: 0.001, rev: 0.15 });
                tom(ctx, { t, canal: c, f0: 2400, dur: 0.03, vol: vol * 0.3, atk: 0.001 });
                break;
            case 'bigorna':
                [[820, 1], [2210, 0.6], [3570, 0.35]].forEach(([f, g]) => tom(ctx, { t, canal: c, tipo: 'triangle', f0: f, dur: 0.16, vol: vol * g, atk: 0.001, rev: 0.3 }));
                ruido(ctx, { t, canal: c, branco: true, dur: 0.02, vol: vol * 0.7, filtro: { tipo: 'highpass', f: 3000 } });
                break;
            case 'sinoGrave':
                [[1, 1], [2.0, 0.4], [2.4, 0.3], [3.01, 0.18]].forEach(([m, g]) => tom(ctx, { t, canal: c, f0: 174.6 * m, dur: 2.6, vol: vol * g, atk: 0.004, rev: 0.7 }));
                break;
            case 'neve':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.09, vol: vol * 0.7, atk: 0.025, rev: 0.2, filtro: { tipo: 'bandpass', f: 2600, f1: 1500, q: 0.9 } });
                break;
            case 'sininhos':
                // guizos de trenó
                [0, 0.018, 0.037].forEach(a => {
                    [4186, 5274, 6645].forEach(f => tom(ctx, { t: t + a, canal: c, f0: f * rnd(0.985, 1.015), dur: 0.14, vol: vol * 0.2, atk: 0.001, rev: 0.35 }));
                });
                break;
            case 'gelo':
                tom(ctx, { t, canal: c, f0: 3900, f1: 3100, dur: 0.045, vol: vol * 0.8, atk: 0.001, rev: 0.55 });
                ruido(ctx, { t, canal: c, branco: true, dur: 0.012, vol: vol * 0.5, filtro: { tipo: 'highpass', f: 6500 } });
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
// tipos: cristal, celesta, sinoGelo, padGelo, kalimba, marimba, pluck, violoncelo, violao, harpa, ocarina, triangle/sine, baixo, pad, sino, stab, sawtooth (padrão)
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
            case 'harpa': {
                // corda dedilhada, brilhante e longa (harmônicos 2x e 3x com decaimento rápido)
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: Math.min(d * 1.4, 2.0), vol, atk: 0.003, rev: 0.4, filtro: { tipo: 'lowpass', f: Math.max(1500, (corteFiltro || 2400) * 1.3), f1: 900 } });
                tom(ctx, { t, canal: c, f0: freq * 2, dur: Math.min(0.9, d), vol: vol * 0.28, atk: 0.002, rev: 0.35 });
                tom(ctx, { t, canal: c, f0: freq * 3, dur: 0.25, vol: vol * 0.1, atk: 0.001, rev: 0.3 });
                ruido(ctx, { t, canal: c, branco: true, dur: 0.01, vol: vol * 0.1, filtro: { tipo: 'highpass', f: 5000 } });
                break;
            }
            case 'ocarina': {
                // sopro redondo e suave, com vibrato lento
                const atk = Math.min(0.09, d * 0.25);
                tom(ctx, { t, canal: c, f0: freq, dur: d, vol: vol * 0.9, atk, rel: d * 0.45, rev: 0.45, vib: { f: 4.6, p: freq * 0.003 }, filtro: { tipo: 'lowpass', f: Math.max(1400, corteFiltro || 2400) } });
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 2, dur: d * 0.8, vol: vol * 0.07, atk, rev: 0.4 });
                ruido(ctx, { t, canal: c, dur: Math.min(0.3, d * 0.5), vol: vol * 0.05, atk: 0.04, rev: 0.3, filtro: { tipo: 'bandpass', f: freq * 2, q: 5 } });
                break;
            }
            case 'flautaPan': {
                // flauta de pã: sopro bem audível, vibrato leve
                const atk = Math.min(0.12, d * 0.3);
                tom(ctx, { t, canal: c, f0: freq, dur: d, vol: vol * 0.85, atk, rel: d * 0.4, rev: 0.45, vib: { f: 4.8, p: freq * 0.003 }, filtro: { tipo: 'lowpass', f: Math.max(1500, corteFiltro || 2800) } });
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 2, dur: d * 0.7, vol: vol * 0.06, atk, rev: 0.4 });
                ruido(ctx, { t, canal: c, dur: d, vol: vol * 0.2, atk: 0.05, rel: d * 0.4, rev: 0.35, filtro: { tipo: 'bandpass', f: freq, q: 4 } });
                break;
            }
            case 'sinoVidro': {
                // harmônica de vidro: etéreo, parciais suaves, cauda longa
                const dd = Math.min(d * 1.5, 3.2);
                tom(ctx, { t, canal: c, f0: freq, dur: dd, vol: vol * 0.8, atk: 0.02, rev: 0.65, filtro: { tipo: 'lowpass', f: 3500 } });
                tom(ctx, { t, canal: c, f0: freq * 2, dur: dd * 0.7, vol: vol * 0.3, atk: 0.02, rev: 0.65 });
                tom(ctx, { t, canal: c, f0: freq * 3, dur: dd * 0.4, vol: vol * 0.12, atk: 0.02, rev: 0.65 });
                break;
            }
            case 'pizzicato': {
                // corda beliscada, seca e curta
                const dd = Math.min(d, 0.28);
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: dd, vol, atk: 0.002, rev: 0.2, filtro: { tipo: 'lowpass', f: 2600, f1: 900 } });
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: dd * 0.6, vol: vol * 0.25, atk: 0.002, filtro: { tipo: 'lowpass', f: 1800, f1: 600 } });
                ruido(ctx, { t, canal: c, branco: true, dur: 0.01, vol: vol * 0.1, filtro: { tipo: 'bandpass', f: 3500, q: 1 } });
                break;
            }
            case 'cristal': {
                // ❄️ cristal de gelo: ataque brilhante, parciais levemente desafinados "cintilando"
                const dd = Math.min(Math.max(d * 1.4, 0.9), 2.8);
                tom(ctx, { t, canal: c, f0: freq, dur: dd, vol: vol * 0.75, atk: 0.003, rev: 0.7 });
                tom(ctx, { t, canal: c, f0: freq * 2.004, dur: dd * 0.65, vol: vol * 0.3, atk: 0.002, rev: 0.7 });
                tom(ctx, { t, canal: c, f0: freq * 3.011, dur: dd * 0.35, vol: vol * 0.16, atk: 0.001, rev: 0.6 });
                tom(ctx, { t, canal: c, f0: freq * 4.17, dur: 0.22, vol: vol * 0.12, atk: 0.001, rev: 0.6 });
                tom(ctx, { t: t + 0.16, canal: c, f0: freq * 2, dur: dd * 0.4, vol: vol * 0.09, atk: 0.004, rev: 0.85, pan: rnd(-0.6, 0.6) }); // eco no gelo
                break;
            }
            case 'celesta': {
                const dd = Math.min(d, 1.4);
                tom(ctx, { t, canal: c, f0: freq, dur: dd, vol, atk: 0.003, rev: 0.45 });
                tom(ctx, { t, canal: c, f0: freq * 3, dur: dd * 0.3, vol: vol * 0.18, atk: 0.002, rev: 0.4 });
                tom(ctx, { t, canal: c, f0: freq * 6.8, dur: 0.05, vol: vol * 0.08, atk: 0.001 });
                break;
            }
            case 'sinoGelo': {
                // sino tubular distante
                const dd = Math.min(Math.max(d, 1.8), 3.6);
                [[1, 0.7, 1], [2.76, 0.22, 0.55], [5.4, 0.08, 0.25], [0.501, 0.16, 0.8]].forEach(([m, g, k]) => {
                    tom(ctx, { t, canal: c, f0: freq * m, dur: dd * k, vol: vol * g, atk: 0.004, rev: 0.75 });
                });
                break;
            }
            case 'padGelo': {
                // pad frio e arejado: vozes finas desafinadas + sopro afinado
                const atk = Math.min(0.9, d * 0.35), rel = Math.min(1.0, d * 0.4);
                [-8, 8].forEach((det, i) => {
                    tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, detune: det, dur: d, vol: vol * 0.75, atk, rel, rev: 0.65, pan: i ? 0.35 : -0.35, filtro: { tipo: 'lowpass', f: corteFiltro || 1500 } });
                });
                tom(ctx, { t, canal: c, f0: freq * 2.003, dur: d, vol: vol * 0.22, atk, rel, rev: 0.7, vib: { f: 3.2, p: freq * 0.006 } });
                ruido(ctx, { t, canal: c, branco: true, dur: d, vol: vol * 0.55, atk, rel, rev: 0.6, filtro: { tipo: 'bandpass', f: Math.min(9000, freq * 4), q: 14 } });
                break;
            }
            case 'metais': {
                // 🎺 metais graves de batalha: dentes de serra que "abrem" o filtro
                const fl = { tipo: 'lowpass', f: 320, f1: Math.max(700, corteFiltro || 1600), q: 1.5 };
                const atk = Math.min(0.07, d * 0.25);
                [-11, 0, 11].forEach(det => tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: det, dur: d, vol: vol * 0.45, atk, rel: d * 0.35, rev: 0.3, filtro: fl }));
                tom(ctx, { t, canal: c, tipo: 'square', f0: freq * 0.5, dur: d, vol: vol * 0.2, atk, rel: d * 0.35, filtro: { tipo: 'lowpass', f: 500 } });
                break;
            }
            case 'coro': {
                // 👥 coro "aaah": vozes desafinadas passando por dois formantes
                const atk = Math.min(0.45, d * 0.3), rel = Math.min(0.7, d * 0.4);
                [-14, 12].forEach((det, i) => {
                    [[730, 1], [1150, 0.6]].forEach(([ff, g]) => {
                        tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: det, dur: d, vol: vol * g * 1.3, atk, rel, rev: 0.7, pan: i ? 0.3 : -0.3, vib: { f: 4.6 + i, p: freq * 0.008 }, filtro: { tipo: 'bandpass', f: ff, q: 5 } });
                    });
                });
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

// 🐝 ZUMBIDO POSICIONAL DE ABELHAS (3D: esquerda/direita pelo dx, volume pela distância)
// Chame todo tick: atualizarSomAbelhas(true, distanciaAteAColmeiaMaisPerta, dx)
let abelhas = null;
export function atualizarSomAbelhas(ativo, distMaisPerto = Infinity, dx = 0) {
    const alcance = 380;
    const I = (ativo && sfxAtivo() && distMaisPerto < alcance) ? Math.pow(1 - distMaisPerto / alcance, 1.4) : 0;
    if (I <= 0.01) {
        pararLoop(abelhas, () => { abelhas = null; });
        return;
    }
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (!abelhas) {
            const l = { nos: [], gains: [], parando: false, token: 0 };
            l.pan = ctx.createStereoPanner();
            l.nos.push(l.pan);
            l.g = ctx.createGain();
            l.g.gain.value = 0.0001;
            l.g.connect(l.pan);
            l.nos.push(l.g);
            l.gains.push(l.g);
            // três "zangões" levemente desafinados, com tremolo de asas e deriva (abelha passando)
            [196, 214, 238].forEach((f, i) => {
                const o = ctx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.value = f;
                const bp = ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.value = f * 2.6;
                bp.Q.value = 2.5;
                const am = ctx.createGain();
                am.gain.value = 0.33;
                const trem = ctx.createOscillator();
                trem.frequency.value = 17 + i * 3;
                const tg = ctx.createGain();
                tg.gain.value = 0.18;
                trem.connect(tg); tg.connect(am.gain);
                const dr = ctx.createOscillator();
                dr.frequency.value = 0.23 + i * 0.17;
                const dg = ctx.createGain();
                dg.gain.value = 9;
                dr.connect(dg); dg.connect(o.frequency);
                o.connect(bp); bp.connect(am); am.connect(l.g);
                o.start(); trem.start(); dr.start();
                l.nos.push(o, bp, am, trem, tg, dr, dg);
            });
            // chiado fino das asas
            l.ar = fonteLoop(ctx, l, true, 0.3, { tipo: 'bandpass', f: 3200, q: 1.2 });
            l.ar.connect(l.pan);
            // swell lento: abelhas se aproximando e se afastando
            const sw = ctx.createOscillator();
            sw.frequency.value = 0.14;
            const sg = ctx.createGain();
            sg.gain.value = 0;
            sw.connect(sg); sg.connect(l.g.gain);
            sw.start();
            l.nos.push(sw, sg);
            l.sw = sg;
            saida(ctx, l.pan, 'sfx', 0.04);
            abelhas = l;
        }
        retomarLoop(abelhas);
        abelhas.g.gain.setTargetAtTime(0.03 * I, t, 0.2);
        abelhas.ar.gain.setTargetAtTime(0.004 * I, t, 0.2);
        abelhas.sw.gain.setTargetAtTime(0.012 * I, t, 0.2);
        abelhas.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (Number(dx) || 0) / LARGURA_PAN)) * 0.85, t, 0.1);
    } catch (e) {}
}

// 🪽 BATER DE ASAS: bando de pássaros se assusta e decola. x, y = centro do bando (posicional); qtd = nº de aves.
export function tocarBateAsas(x, y, qtd = 8) {
    if (!sfxAtivo() || !livre('asas', 700)) return;
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 900) : { vol: 1, pan: 0, lp: 0 };
    if (!pos || pos.vol < 0.02) return;
    const ctx = getAudioContext();
    comPosicao(pos, () => {
        try {
            const t = ctx.currentTime + 0.005;
            const aves = Math.max(2, Math.min(16, Number(qtd) || 6));
            const batidas = Math.min(30, 8 + aves * 2);
            for (let i = 0; i < batidas; i++) {
                const a = Math.pow(Math.random(), 0.8) * 0.95; // mais batidas no começo da decolagem
                const p = rnd(-0.35, 0.35);
                const f = rnd(1400, 2600);
                ruido(ctx, { t: t + a, dur: rnd(0.045, 0.085), vol: 0.055 * (1 - a * 0.6), atk: 0.008, pan: p, rev: 0.2, filtro: { tipo: 'bandpass', f, f1: f * 0.5, q: 0.9 } });
                if (i % 3 === 0) tom(ctx, { t: t + a, f0: rnd(110, 170), f1: 70, dur: 0.05, vol: 0.03, pan: p });
            }
            // alguns piados assustados
            for (let k = 0; k < 3; k++) {
                tom(ctx, { t: t + rnd(0, 0.4), f0: rnd(2600, 3600), f1: rnd(1800, 2400), dur: 0.07, vol: 0.02, atk: 0.005, pan: rnd(-0.5, 0.5), rev: 0.25 });
            }
        } catch (e) {}
    });
}

// 🐟 Atalho: mordida de peixe predador na posição do peixe (use quando o dano vier de fromFish)
export function tocarMordidaPeixe(x, y) {
    tocarSom(SONS.peixe_mordida, { x, y, alcance: 800 });
}

// 💧 Goteira / tamborilar no telhado (dentro da cabana, durante a chuva)
export function tocarGoteiraCabana() {
    if (!sfxAtivo() || !livre('goteira', 1400)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.6, 0.6);
        if (Math.random() < 0.5) {
            tom(ctx, { t, f0: rnd(900, 1400), f1: rnd(350, 500), glide: 0.05, dur: 0.09, vol: 0.03, atk: 0.002, pan, rev: 0.45 });
            ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.012, pan, rev: 0.3, filtro: { tipo: 'bandpass', f: 3000, q: 1.2 } });
        } else {
            tom(ctx, { t, tipo: 'triangle', f0: 800, f1: 400, dur: 0.03, vol: 0.025, atk: 0.001, pan, rev: 0.2 });
            ruido(ctx, { t, dur: 0.04, vol: 0.03, pan, filtro: { tipo: 'lowpass', f: 1400 } });
        }
    } catch (e) {}
}

// 🍃 VENTINHO CALMO DE FLORESTA NO MENU INICIAL
// Chame iniciarVentoMenu() uma vez ao carregar a tela inicial: ele espera o 1º clique/toque/tecla
// (o navegador só libera áudio após um gesto) e então começa o vento de fundo.
// garantirVentoMenu()/pararVentoMenu() são chamados pelo music.js conforme o jogo começa/termina.
let ventoMenu = null, ventoMenuTimer = null, ventoMenuArmado = false, ventoMenuInteragiu = false;

export function iniciarVentoMenu() {
    if (ventoMenuArmado) return;
    ventoMenuArmado = true;
    const eventos = ['pointerdown', 'touchstart', 'keydown'];
    const gesto = () => {
        eventos.forEach(ev => window.removeEventListener(ev, gesto, true));
        ventoMenuInteragiu = true;
        garantirVentoMenu();
    };
    eventos.forEach(ev => window.addEventListener(ev, gesto, true));
}

export function garantirVentoMenu() {
    if (!ventoMenuInteragiu || state.isGameStarted) return;
    if (ventoMenu && !ventoMenu.parando) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (ventoMenu) {
            retomarLoop(ventoMenu);
        } else {
            const l = { nos: [], gains: [], parando: false, token: 0 };
            const camada = (buf, filtroTipo, f, q, lfoHz, lfoProf) => {
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.loop = true;
                const fl = ctx.createBiquadFilter();
                fl.type = filtroTipo;
                fl.frequency.value = f;
                fl.Q.value = q;
                const g = ctx.createGain();
                g.gain.value = 0.0001;
                const lfo = ctx.createOscillator();
                lfo.frequency.value = lfoHz;
                const lg = ctx.createGain();
                lg.gain.value = lfoProf;
                lfo.connect(lg); lg.connect(fl.frequency);
                src.connect(fl); fl.connect(g);
                saida(ctx, g, 'music', 0.2, 0);
                src.start(0, Math.random());
                lfo.start();
                l.nos.push(src, fl, g, lfo, lg);
                l.gains.push(g);
                return g;
            };
            // corpo grave e lento do vento + folhas farfalhando bem de leve
            l.corpo = camada(getNoiseBuffer(ctx), 'lowpass', 300, 0.6, 0.07, 110);
            l.folhas = camada(getWhiteBuffer(ctx), 'bandpass', 2400, 0.5, 0.11, 700);
            ventoMenu = l;
        }
        // entra devagar (≈ 3 s) para não assustar
        ventoMenu.corpo.gain.setTargetAtTime(0.05, t, 1.2);
        ventoMenu.folhas.gain.setTargetAtTime(0.0035, t, 1.2);
        if (!ventoMenuTimer) {
            ventoMenuTimer = setInterval(() => {
                if (state.isGameStarted) { pararVentoMenu(); return; }
                if (Math.random() < 0.3) tocarRajadaVento(0.5);
                if (Math.random() < 0.2) tocarPioPassaro();
            }, 5000);
        }
    } catch (e) {}
}

export function pararVentoMenu() {
    if (ventoMenuTimer) { clearInterval(ventoMenuTimer); ventoMenuTimer = null; }
    if (ventoMenu) pararLoop(ventoMenu, () => { ventoMenu = null; });
}

// 🍃 FARFALHAR DE FOLHAS: jogador escondido (player.hidden) e se mexendo no arbusto. Tem cooldown próprio (~240 ms).
export function tocarFarfalharFolhas(intens = 1) {
    if (!sfxAtivo() || !livre('farfalhar', 240)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.2, 0.2);
        const n = 2 + ((Math.random() * 3) | 0);
        for (let i = 0; i < n; i++) {
            ruido(ctx, { t: t + i * rnd(0.03, 0.07), branco: true, dur: rnd(0.07, 0.14), vol: 0.07 * intens * rnd(0.7, 1.1), atk: 0.012, pan, rev: 0.08, filtro: { tipo: 'bandpass', f: rnd(2200, 3800), f1: rnd(1200, 2000), q: 0.7 } });
        }
        ruido(ctx, { t, dur: 0.18, vol: 0.035 * intens, atk: 0.03, pan, filtro: { tipo: 'bandpass', f: 700, q: 0.9 } });
        if (Math.random() < 0.25) tom(ctx, { t: t + 0.05, tipo: 'triangle', f0: rnd(1800, 2600), f1: 900, dur: 0.02, vol: 0.015 * intens, pan }); // gravetinho estalando
    } catch (e) {}
}

// 🏹 ARCO PUXANDO: chame todo tick com player.bowCharge. O rangido da corda fica mais agudo, forte e rápido
// conforme a carga; ao chegar no máximo toca um "clique" de arco totalmente tensionado.
// maxCarga = valor de bowCharge quando está 100% carregado (use 1 se já for 0..1).
let arcoUltimoT = 0, arcoCheio = false;
export function atualizarSomArco(carga, maxCarga = 1) {
    const c = Math.max(0, Math.min(1, (Number(carga) || 0) / (Number(maxCarga) || 1)));
    if (c <= 0.02 || !sfxAtivo()) { arcoCheio = false; return; }
    const ag = performance.now();
    if (ag - arcoUltimoT >= 190 - c * 110) {
        arcoUltimoT = ag;
        const ctx = getAudioContext();
        try {
            const t = ctx.currentTime, f = 130 + c * 260;
            tom(ctx, { t, tipo: 'triangle', f0: f, f1: f * 1.1, dur: 0.1, vol: 0.035 + c * 0.05, atk: 0.02, filtro: { tipo: 'bandpass', f: 420 + c * 520, q: 4 } });
            ruido(ctx, { t, dur: 0.08, vol: 0.015 + c * 0.025, atk: 0.02, filtro: { tipo: 'bandpass', f: 900 + c * 1200, q: 3 } });
        } catch (e) {}
    }
    if (c >= 0.98 && !arcoCheio) {
        arcoCheio = true;
        const ctx = getAudioContext();
        try {
            const t = ctx.currentTime;
            tom(ctx, { t, f0: 880, f1: 820, dur: 0.14, vol: 0.05, atk: 0.003, rev: 0.15 });
            tom(ctx, { t, tipo: 'triangle', f0: 1500, f1: 1100, dur: 0.04, vol: 0.06, atk: 0.001 });
        } catch (e) {}
    }
    if (c < 0.9) arcoCheio = false;
}

// 🏹 FLECHA ACERTOU: alvo = 'pedra' | 'arvore' | 'carne' (também aceita rock/stone, tree/wood). x, y = ponto do impacto (posicional).
export function tocarSomFlechaAcerto(alvo = 'carne', x, y) {
    const a = String(alvo).toLowerCase();
    const id = /pedra|rock|stone|ore|minerio/.test(a) ? SONS.flecha_pedra
        : /arvore|árvore|tree|wood|madeira|log/.test(a) ? SONS.flecha_arvore
        : SONS.flecha_carne;
    tocarSom(id, { x, y, alcance: 900 });
}

// 🔥🌿 ARBUSTO QUEIMANDO (tocha): crepitar suave por proximidade. Chame todo tick:
// atualizarSomArbustoQueimando(temArbustoPegandoFogo, distanciaAoMaisPerto, dx)
let arbustoFogo = null, arbustoPopAt = 0;
export function atualizarSomArbustoQueimando(ativo, distMaisPerto = Infinity, dx = 0) {
    const alcance = 380;
    const I = (ativo && sfxAtivo() && distMaisPerto < alcance) ? Math.pow(1 - distMaisPerto / alcance, 1.25) : 0;
    if (I <= 0.01) {
        pararLoop(arbustoFogo, () => { arbustoFogo = null; });
        return;
    }
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (!arbustoFogo) {
            const l = { nos: [], gains: [], parando: false, token: 0 };
            l.pan = ctx.createStereoPanner();
            l.nos.push(l.pan);
            l.corpo = fonteLoop(ctx, l, false, 0.4, { tipo: 'bandpass', f: 850, q: 0.7 });
            l.chiado = fonteLoop(ctx, l, true, 0.2, { tipo: 'highpass', f: 3200 });
            l.corpo.connect(l.pan);
            l.chiado.connect(l.pan);
            l.flick = lfoLoop(ctx, l, 7.3, l.corpo); // tremulação da chama
            saida(ctx, l.pan, 'sfx', 0.04);
            arbustoFogo = l;
        }
        retomarLoop(arbustoFogo);
        arbustoFogo.corpo.gain.setTargetAtTime(0.045 * I, t, 0.15);
        arbustoFogo.chiado.gain.setTargetAtTime(0.011 * I, t, 0.15);
        arbustoFogo.flick.gain.setTargetAtTime(0.018 * I, t, 0.15);
        const pan = Math.max(-1, Math.min(1, (Number(dx) || 0) / LARGURA_PAN)) * 0.8;
        arbustoFogo.pan.pan.setTargetAtTime(pan, t, 0.1);

        // estalinhos suaves de galhos e folhas secas
        const agora = Date.now();
        if (agora > arbustoPopAt) {
            arbustoPopAt = agora + rnd(110, 420);
            tom(ctx, { t, tipo: 'triangle', f0: rnd(1100, 3000), f1: 480, dur: 0.025, vol: 0.04 * I, atk: 0.001, pan: pan + rnd(-0.15, 0.15) });
            ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.035 * I, pan, filtro: { tipo: 'bandpass', f: rnd(2500, 5200), q: 1 } });
            if (Math.random() < 0.1) ruido(ctx, { t, dur: 0.14, vol: 0.05 * I, atk: 0.01, pan, filtro: { tipo: 'lowpass', f: 700 } }); // "fump" da chama
        }
    } catch (e) {}
}

// 🏠🎸 AMBIENTE ACONCHEGANTE DA CABANA: lareira crepitando + violão dedilhado suave (3 progressões × 3 padrões).
// Chame todo tick: atualizarAmbienteCabana(player.inCabin)
const mtofS = m => 440 * Math.pow(2, (m - 69) / 12);
const CAB_PROGS = [
    { bpm: 64, acordes: [{ r: 45, T: 3 }, { r: 41, T: 4 }, { r: 48, T: 4 }, { r: 43, T: 4 }] },   // Am F C G
    { bpm: 70, acordes: [{ r: 50, T: 4 }, { r: 47, T: 3 }, { r: 43, T: 4 }, { r: 45, T: 4 }] },   // D Bm G A
    { bpm: 60, acordes: [{ r: 40, T: 3 }, { r: 48, T: 4 }, { r: 43, T: 4 }, { r: 50, T: 4 }] }    // Em C G D
];
// cada padrão: 8 colcheias; R raiz, Q quinta, T terça, O oitava, U terça da oitava, null pausa
const CAB_PADROES = [
    ['R', 'Q', 'T', 'O', 'Q', 'T', 'Q', 'T'],
    ['R', 'T', 'Q', 'O', 'U', 'O', 'Q', 'T'],
    ['R', null, 'Q', 'T', null, 'Q', 'T', 'Q']
];
const cabOff = (c, T) => ({ R: 12, Q: 19, T: 12 + T, O: 24, U: 24 + T })[c];
let cabLareira = null, cabLareiraPopAt = 0, cabProx = 0, cabProg = 0, cabAc = 0;

function agendarCabana(ctx) {
    const t = ctx.currentTime;
    if (!cabProx) cabProx = t + 1.2;
    let guarda = 0;
    while (cabProx < t + 0.5 && guarda++ < 4) {
        const prog = CAB_PROGS[cabProg % CAB_PROGS.length];
        const pat = CAB_PADROES[(cabProg + (cabProg / CAB_PROGS.length | 0)) % CAB_PADROES.length];
        const ac = prog.acordes[cabAc];
        const sp = 60 / prog.bpm / 2;
        pat.forEach((cod, k) => {
            if (!cod) return;
            tocarInstrumento('violao', mtofS(ac.r + cabOff(cod, ac.T)), k % 4 === 0 ? 0.1 : 0.068, sp * 3.6, true, 1500, cabProx + k * sp);
        });
        tocarInstrumento('baixo', mtofS(ac.r - 12), 0.07, sp * 5, true, 700, cabProx);
        if (Math.random() < 0.25) tocarInstrumento('harpa', mtofS(ac.r + 24 + ac.T), 0.035, sp * 3, true, 2400, cabProx + sp * 5);
        cabProx += sp * 8;
        cabAc++;
        if (cabAc >= prog.acordes.length) {
            cabAc = 0;
            cabProg++;
            cabProx += rnd(3, 6); // respiro entre as músicas
        }
    }
}

export function atualizarAmbienteCabana(ativo) {
    // 🔥 lareira (canal de efeitos)
    if (!(ativo && sfxAtivo())) {
        pararLoop(cabLareira, () => { cabLareira = null; });
    } else {
        const ctx = getAudioContext();
        try {
            const t = ctx.currentTime;
            if (!cabLareira) {
                const l = { nos: [], gains: [], parando: false, token: 0 };
                l.corpo = fonteLoop(ctx, l, false, 0.6, { tipo: 'bandpass', f: 520, q: 0.8 });
                l.chiado = fonteLoop(ctx, l, true, 0.3, { tipo: 'highpass', f: 3600 });
                saida(ctx, l.corpo, 'sfx', 0.05);
                saida(ctx, l.chiado, 'sfx', 0.05);
                cabLareira = l;
            }
            retomarLoop(cabLareira);
            cabLareira.corpo.gain.setTargetAtTime(0.03, t, 0.3);
            cabLareira.chiado.gain.setTargetAtTime(0.004, t, 0.3);
            const agora = Date.now();
            if (agora > cabLareiraPopAt) {
                cabLareiraPopAt = agora + rnd(250, 1300);
                tom(ctx, { t, tipo: 'triangle', f0: rnd(900, 2200), f1: 420, dur: 0.03, vol: 0.035, atk: 0.001, pan: rnd(-0.3, 0.3), rev: 0.1 });
                ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.03, filtro: { tipo: 'bandpass', f: rnd(2200, 4200), q: 1 } });
            }
        } catch (e) {}
    }
    // 🎸 violão (canal de música)
    if (ativo && musicAtivo()) {
        try { agendarCabana(getAudioContext()); } catch (e) {}
    } else {
        cabProx = 0;
    }
}

export function tocarNotaMelodia(freq, vol = 0.20, duracao = 1.2, tipo = 'triangle', corteFiltro = 1400, musicEnabled = true, quando) {
    tocarInstrumento(tipo, freq, vol, duracao, musicEnabled, corteFiltro, quando);
}

// ❄️ AMBIENTE DO BIOMA DE FRIO: vento uivando (dois assobios que sobem e descem) + cintilar de cristais + gelo trincando.
// Chame todo tick: atualizarAmbienteFrio(estaNoFrio, nevando, dentroDaCabana). O music.js já faz isso sozinho.
let ventoFrio = null, frioRajadaAt = 0, frioCristalAt = 0, frioGeloAt = 0;
export function atualizarAmbienteFrio(ativo, nevasca = false, abrigado = false) {
    if (!(ativo && sfxAtivo())) {
        pararLoop(ventoFrio, () => { ventoFrio = null; });
        return;
    }
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        if (!ventoFrio) {
            const l = { nos: [], gains: [], parando: false, token: 0 };
            const camada = (branco, offset, tipo, f, q) => {
                const g = fonteLoop(ctx, l, branco, offset, { tipo, f, q });
                saida(ctx, g, 'sfx', 0.15);
                return { g, f: l.nos[l.nos.length - 2] }; // [..., filtro, ganho]
            };
            l.corpo = camada(false, 0.2, 'lowpass', 340, 0.8);
            l.uivo1 = camada(false, 0.8, 'bandpass', 520, 11);
            l.uivo2 = camada(false, 1.4, 'bandpass', 860, 14);
            l.po = camada(true, 0.5, 'highpass', 4200, 0.6);
            ventoFrio = l;
            frioRajadaAt = 0;
            frioCristalAt = Date.now() + 2500;
            frioGeloAt = Date.now() + rnd(8000, 20000);
        }
        retomarLoop(ventoFrio);
        const agora = Date.now();
        const m = (nevasca ? 1.9 : 1) * (abrigado ? 0.3 : 1);
        if (agora >= frioRajadaAt) {
            // nova "rajada": força e afinação do uivo mudam devagar
            const dur = rnd(1.6, 4.2), forca = rnd(0.45, 1.25) * m;
            frioRajadaAt = agora + dur * 1000;
            ventoFrio.corpo.g.gain.setTargetAtTime(0.045 * forca, t, dur * 0.35);
            ventoFrio.corpo.f.frequency.setTargetAtTime((abrigado ? 180 : 260) + 240 * forca, t, dur * 0.35);
            ventoFrio.uivo1.g.gain.setTargetAtTime(0.085 * forca * forca, t, dur * 0.4);
            ventoFrio.uivo1.f.frequency.setTargetAtTime(rnd(390, 680) * (0.85 + 0.2 * forca), t, dur * 0.45);
            ventoFrio.uivo2.g.gain.setTargetAtTime(0.045 * Math.max(0, forca - 0.5), t, dur * 0.4);
            ventoFrio.uivo2.f.frequency.setTargetAtTime(rnd(720, 1150), t, dur * 0.5);
            ventoFrio.po.g.gain.setTargetAtTime((abrigado ? 0.0005 : 0.006) * forca * (nevasca ? 1.8 : 1), t, dur * 0.3);
        }
        if (!abrigado && !nevasca && agora >= frioCristalAt) {
            frioCristalAt = agora + rnd(3500, 9000);
            const pan = rnd(-0.8, 0.8), n = 2 + ((Math.random() * 3) | 0);
            for (let i = 0; i < n; i++) {
                const f = [2637, 3135.96, 3520, 4186, 4698.6][(Math.random() * 5) | 0];
                tom(ctx, { t: t + i * rnd(0.07, 0.15), f0: f, dur: 0.7, vol: 0.011, atk: 0.003, pan, rev: 0.7 });
            }
        }
        if (!abrigado && agora >= frioGeloAt) {
            frioGeloAt = agora + rnd(14000, 34000);
            tocarSom(SONS.gelo_estalo, { vol: rnd(0.3, 0.65), pan: rnd(-0.8, 0.8) });
        }
    } catch (e) {}
}


// ═════════════════════ PACOTE NOVO: FAUNA, MINERAÇÃO, ITENS E SOBREVIVÊNCIA ═════════════════════
Object.assign(SONS, {
    coelho_mastigando: "NOVO_COELHO_MASTIGANDO",
    coelho_cavando: "NOVO_COELHO_CAVANDO",
    passaro_pega_abelha: "NOVO_PASSARO_ABELHA",
    martelo_reparo: "NOVO_MARTELO_REPARO",
    picareta_pedra: "NOVO_PICARETA_PEDRA",
    picareta_carvao: "NOVO_PICARETA_CARVAO",
    picareta_ferro: "NOVO_PICARETA_FERRO",
    picareta_ouro: "NOVO_PICARETA_OURO",
    picareta_diamante: "NOVO_PICARETA_DIAMANTE",
    item_raro: "NOVO_ITEM_RARO",
    inventario_cheio: "NOVO_INVENTARIO_CHEIO",
    sobreviveu_lua: "NOVO_SOBREVIVEU_LUA",
    passo_furtivo: "NOVO_PASSO_FURTIVO",
    ofegar_corrida: "NOVO_OFEGAR_CORRIDA",
    onca_ferida: "NOVO_ONCA_FERIDA",
    onca_morte: "NOVO_ONCA_MORTE",
    // extras
    ferramenta_quebrou: "NOVO_FERRAMENTA_QUEBROU",
    beber_agua: "NOVO_BEBER_AGUA",
    craft_pronto: "NOVO_CRAFT_PRONTO",
    cura: "NOVO_CURA",
    abelha_picada: "NOVO_ABELHA_PICADA",
    coelho_susto: "NOVO_COELHO_SUSTO"
});

// 🐰 Coelho mastigando fruta: mordida suculenta + "nhec-nhec" rápido e miudinho + fungadinha
SFX["NOVO_COELHO_MASTIGANDO"] = (ctx, t) => {
    ruido(ctx, { t, branco: true, dur: 0.07, vol: 0.2, atk: 0.002, filtro: { tipo: 'bandpass', f: 2600, f1: 1100, q: 1.4 } });
    tom(ctx, { t, f0: 620, f1: 300, dur: 0.06, vol: 0.09 });
    let a = t + 0.13;
    const n = 7 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
        const forte = i % 2 === 0 ? 1 : 0.65;
        ruido(ctx, { t: a, branco: true, dur: 0.032, vol: 0.15 * forte, atk: 0.003, filtro: { tipo: 'bandpass', f: rnd(1700, 3400), q: 2.4 } });
        ruido(ctx, { t: a + 0.012, dur: 0.035, vol: 0.12 * forte, atk: 0.004, filtro: { tipo: 'lowpass', f: rnd(700, 1100) } });
        tom(ctx, { t: a, f0: rnd(380, 520), f1: 220, dur: 0.03, vol: 0.035 * forte });
        a += rnd(0.075, 0.1);
    }
    [0.06, 0.16].forEach(d => ruido(ctx, { t: a + d, branco: true, dur: 0.05, vol: 0.035, atk: 0.02, filtro: { tipo: 'bandpass', f: 4200, q: 3 } }));
};

// 🕳️ Coelho cavando a toca: patinhas raspando em rajadas, terra caindo e o "plof" final entrando
SFX["NOVO_COELHO_CAVANDO"] = (ctx, t) => {
    let a = t;
    for (let r = 0; r < 3; r++) {
        const n = 5 + ((Math.random() * 3) | 0);
        for (let i = 0; i < n; i++) {
            ruido(ctx, { t: a, dur: 0.05, vol: 0.24 * rnd(0.7, 1.1), atk: 0.008, filtro: { tipo: 'bandpass', f: rnd(600, 1300), f1: 350, q: 1.3 } });
            ruido(ctx, { t: a, branco: true, dur: 0.025, vol: 0.045, atk: 0.003, filtro: { tipo: 'bandpass', f: rnd(2500, 4500), q: 1.5 } });
            tom(ctx, { t: a, f0: rnd(110, 150), f1: 60, dur: 0.04, vol: 0.08 });
            a += rnd(0.05, 0.07);
        }
        for (let i = 0; i < 4; i++) ruido(ctx, { t: a + rnd(0, 0.14), dur: 0.03, vol: 0.07, atk: 0.002, filtro: { tipo: 'lowpass', f: rnd(500, 1600) } });
        a += 0.18;
    }
    tom(ctx, { t: a, f0: 170, f1: 55, dur: 0.16, vol: 0.28, atk: 0.008 });
    ruido(ctx, { t: a, dur: 0.3, vol: 0.18, atk: 0.02, filtro: { tipo: 'lowpass', f: 700, f1: 180 } });
};

// 🐦🐝 Pássaro pegando abelha: zumbido fugindo, mergulho de asas, "clac" do bico e piado vitorioso
SFX["NOVO_PASSARO_ABELHA"] = (ctx, t) => {
    tom(ctx, { t, tipo: 'sawtooth', f0: 215, f1: 330, dur: 0.34, vol: 0.07, atk: 0.05, vib: { f: 31, p: 22 }, filtro: { tipo: 'bandpass', f: 900, q: 1.5 } });
    [0.04, 0.12, 0.19, 0.25].forEach(d => ruido(ctx, { t: t + d, dur: 0.06, vol: 0.12, atk: 0.025, filtro: { tipo: 'bandpass', f: 700, f1: 1700, q: 1 } }));
    ruido(ctx, { t: t + 0.34, branco: true, dur: 0.018, vol: 0.3, atk: 0.001, filtro: { tipo: 'bandpass', f: 3300, q: 2 } });
    tom(ctx, { t: t + 0.34, tipo: 'square', f0: 1500, f1: 600, dur: 0.025, vol: 0.12, atk: 0.001 });
    [[0.52, 2400, 3500], [0.64, 2700, 4100], [0.8, 3600, 2500]].forEach(([d, f0, f1]) => {
        tom(ctx, { t: t + d, f0, f1, dur: 0.09, vol: 0.12, atk: 0.008, rev: 0.25, vib: { f: 45, p: 120 } });
    });
};

// 🔨 Martelo de Reparo: duas batidas metálicas com "anel" + catraca + brilho de conserto (diferente da carpintaria)
SFX["NOVO_MARTELO_REPARO"] = (ctx, t) => {
    [0, 0.19].forEach((d, i) => {
        const a = t + d, k = i ? 1.12 : 1;
        tom(ctx, { t: a, f0: 160, f1: 65, dur: 0.1, vol: 0.34, atk: 0.002 });
        [[830, 0.17, 0.3], [1370, 0.1, 0.22], [2210, 0.06, 0.15]].forEach(([f, v, du]) => tom(ctx, { t: a, tipo: 'triangle', f0: f * k, dur: du, vol: v, atk: 0.001, rev: 0.18 }));
        ruido(ctx, { t: a, branco: true, dur: 0.016, vol: 0.18, atk: 0.001, filtro: { tipo: 'highpass', f: 3000 } });
    });
    for (let i = 0; i < 4; i++) ruido(ctx, { t: t + 0.36 + i * 0.028, branco: true, dur: 0.012, vol: 0.09, atk: 0.001, filtro: { tipo: 'bandpass', f: 1800 + i * 350, q: 5 } });
    [1046.5, 1568].forEach((f, i) => sino(ctx, t + 0.49 + i * 0.07, f, 0.09, 0.35, 0.35));
};

// ⛏️ base comum da picaretada: o golpe pesado
const golpe = (ctx, t, vol = 0.26, f = 180) => tom(ctx, { t, f0: f * rnd(0.92, 1.08), f1: f * 0.42, dur: 0.08, vol, atk: 0.002 });
const lascas = (ctx, t, n, f0, f1, vol, q = 2) => {
    for (let i = 0; i < n; i++) ruido(ctx, { t: t + 0.03 + Math.random() * 0.2, branco: true, dur: 0.018, vol: vol * rnd(0.4, 1), atk: 0.001, filtro: { tipo: 'bandpass', f: rnd(f0, f1), q } });
};
// 🪨 Pedra: batida surda e granulada
SFX["NOVO_PICARETA_PEDRA"] = (ctx, t) => {
    golpe(ctx, t, 0.36, 210);
    ruido(ctx, { t, branco: true, dur: 0.06, vol: 0.28, atk: 0.001, filtro: { tipo: 'bandpass', f: 1500, f1: 700, q: 1.1 } });
    tom(ctx, { t, tipo: 'triangle', f0: rnd(900, 1050), f1: 520, dur: 0.07, vol: 0.15, atk: 0.001 });
    lascas(ctx, t, 4, 900, 2600, 0.1);
};
// ⚫ Carvão: estalo seco e quebradiço, sem ressonância nem reverb
SFX["NOVO_PICARETA_CARVAO"] = (ctx, t) => {
    ruido(ctx, { t, branco: true, dur: 0.022, vol: 0.5, atk: 0.001, filtro: { tipo: 'bandpass', f: 2100 * rnd(0.9, 1.1), q: 0.9 } });
    tom(ctx, { t, tipo: 'square', f0: 420, f1: 110, dur: 0.025, vol: 0.18, atk: 0.001, filtro: { tipo: 'lowpass', f: 1500 } });
    golpe(ctx, t, 0.2, 140);
    ruido(ctx, { t: t + 0.045, branco: true, dur: 0.014, vol: 0.24, atk: 0.001, filtro: { tipo: 'bandpass', f: 1300, q: 2 } });
    lascas(ctx, t, 6, 600, 2000, 0.12, 3);
};
// ⚙️ Ferro: "clang" grave e denso, com ressonância metálica
SFX["NOVO_PICARETA_FERRO"] = (ctx, t) => {
    golpe(ctx, t, 0.3, 190);
    const k = rnd(0.97, 1.03);
    [[523, 0.17, 0.42], [1187, 0.12, 0.3], [1763, 0.08, 0.22], [2891, 0.04, 0.12]].forEach(([f, v, d]) => tom(ctx, { t, tipo: 'triangle', f0: f * k, dur: d, vol: v, atk: 0.001, rev: 0.15 }));
    ruido(ctx, { t, branco: true, dur: 0.025, vol: 0.2, atk: 0.001, filtro: { tipo: 'bandpass', f: 3000, q: 1 } });
};
// 🟡 Ouro: batida macia com "tlim" quente e dourado
SFX["NOVO_PICARETA_OURO"] = (ctx, t) => {
    golpe(ctx, t, 0.28, 165);
    const k = rnd(0.98, 1.02);
    [[880, 0.16, 0.6], [1320, 0.1, 0.5], [1760, 0.06, 0.4]].forEach(([f, v, d], i) => {
        tom(ctx, { t: t + i * 0.012, f0: f * k, dur: d, vol: v, atk: 0.003, rev: 0.35 });
        tom(ctx, { t: t + i * 0.012, f0: f * k * 1.006, dur: d, vol: v * 0.6, atk: 0.003, rev: 0.35 }); // batimento "dourado"
    });
    ruido(ctx, { t, dur: 0.05, vol: 0.16, atk: 0.001, filtro: { tipo: 'lowpass', f: 2200 } });
    lascas(ctx, t, 3, 3500, 6000, 0.05, 4);
};
// 💎 Diamante: cristalino, agudo, com cauda longa e faíscas
SFX["NOVO_PICARETA_DIAMANTE"] = (ctx, t) => {
    golpe(ctx, t, 0.16, 220);
    ruido(ctx, { t, branco: true, dur: 0.014, vol: 0.22, atk: 0.001, filtro: { tipo: 'highpass', f: 6000 } });
    const k = rnd(0.99, 1.01);
    [[2093, 0.17, 1.1], [3136, 0.09, 0.85], [4186, 0.06, 0.6], [5588, 0.03, 0.4]].forEach(([f, v, d]) => tom(ctx, { t, f0: f * k, dur: d, vol: v, atk: 0.001, rev: 0.55 }));
    [2637, 3520, 4699, 6272].forEach((f, i) => sino(ctx, t + 0.07 + i * 0.055, f * k, 0.04, 0.35, 0.6));
};

// 🌟 Item raro: subida mágica própria (só para raridades)
SFX["NOVO_ITEM_RARO"] = (ctx, t) => {
    tom(ctx, { t, f0: 98, f1: 196, dur: 0.5, vol: 0.18, atk: 0.2 });
    ruido(ctx, { t, branco: true, dur: 0.5, vol: 0.05, atk: 0.35, rev: 0.4, filtro: { tipo: 'bandpass', f: 1500, f1: 8000, q: 2 } });
    [622.25, 783.99, 932.33, 1244.5, 1567.98].forEach((f, i) => sino(ctx, t + 0.12 + i * 0.075, f, 0.13, 0.55, 0.45));
    [1244.5, 1567.98, 1864.66].forEach(f => tom(ctx, { t: t + 0.52, tipo: 'triangle', f0: f, dur: 1.2, vol: 0.055, atk: 0.03, rel: 0.7, vib: { f: 7, p: f * 0.006 }, rev: 0.6 }));
    for (let i = 0; i < 8; i++) tom(ctx, { t: t + 0.6 + Math.random() * 0.8, f0: rnd(3500, 7000), dur: 0.07, vol: 0.025, rev: 0.7 });
};

// 🎒🚫 Inventário cheio: bolsa estufada + dois "nã-não" graves e arredondados
SFX["NOVO_INVENTARIO_CHEIO"] = (ctx, t) => {
    ruido(ctx, { t, dur: 0.1, vol: 0.22, atk: 0.006, filtro: { tipo: 'lowpass', f: 650 } });
    [[0.03, 311, 294], [0.19, 233, 196]].forEach(([d, f0, f1]) => {
        tom(ctx, { t: t + d, tipo: 'triangle', f0, f1, dur: 0.14, vol: 0.26, atk: 0.008 });
        tom(ctx, { t: t + d, tipo: 'square', f0: f0 / 2, f1: f1 / 2, dur: 0.14, vol: 0.07, atk: 0.008, filtro: { tipo: 'lowpass', f: 800 } });
    });
};

// 🌅 Sobreviveu à Lua de Sangue: coração se acalma, sino, fanfarra que abre e passarinhos
SFX["NOVO_SOBREVIVEU_LUA"] = (ctx, t) => {
    [[0, 0.4], [0.75, 0.24]].forEach(([d, v]) => {
        tom(ctx, { t: t + d, f0: 80, f1: 40, dur: 0.18, vol: v });
        tom(ctx, { t: t + d + 0.2, f0: 70, f1: 36, dur: 0.16, vol: v * 0.7 });
    });
    sino(ctx, t + 1.2, 293.66, 0.2, 2.8, 0.6);
    [146.83, 220, 293.66, 369.99].forEach(f => tom(ctx, { t: t + 1.3, tipo: 'sawtooth', f0: f, dur: 3.8, vol: 0.035, atk: 1.0, rel: 1.8, rev: 0.4, filtro: { tipo: 'lowpass', f: 400, f1: 2600 } }));
    [[1.7, 440, 0.2], [1.92, 587.33, 0.2], [2.14, 739.99, 0.2], [2.4, 880, 0.55], [3.0, 739.99, 0.2], [3.22, 1174.66, 1.5]].forEach(([d, f, du]) => {
        tom(ctx, { t: t + d, tipo: 'triangle', f0: f, dur: du + 0.15, vol: 0.17, atk: 0.025, rel: du * 0.5, vib: { f: 5.5, p: f * 0.005 }, rev: 0.4 });
        tom(ctx, { t: t + d, tipo: 'sawtooth', f0: f / 2, dur: du + 0.1, vol: 0.05, atk: 0.04, rev: 0.3, filtro: { tipo: 'lowpass', f: 1700 } });
    });
    [1174.66, 1479.98, 1760, 2349.32].forEach((f, i) => sino(ctx, t + 3.35 + i * 0.09, f, 0.06, 1.4, 0.65));
    [3.7, 3.85, 4.3, 4.42, 4.54].forEach(d => tom(ctx, { t: t + d, f0: rnd(2600, 3200), f1: rnd(3800, 4600), dur: 0.08, vol: 0.05, atk: 0.01, rev: 0.4 }));
};

// 🤫 Passo furtivo: ponta do pé na folhagem, bem baixinho e lento
SFX["NOVO_PASSO_FURTIVO"] = (ctx, t) => {
    ruido(ctx, { t, dur: 0.14, vol: 0.075, atk: 0.06, filtro: { tipo: 'lowpass', f: rnd(380, 520) } });
    ruido(ctx, { t: t + 0.04, branco: true, dur: 0.13, vol: 0.022, atk: 0.05, filtro: { tipo: 'bandpass', f: rnd(3000, 4600), q: 1.2 } });
    if (Math.random() < 0.12) ruido(ctx, { t: t + 0.09, branco: true, dur: 0.012, vol: 0.05, atk: 0.001, filtro: { tipo: 'bandpass', f: 1900, q: 4 } });
};

// 🏃😮‍💨 Ofegar depois da corrida: inspira/solta cada vez mais devagar até recuperar o fôlego
SFX["NOVO_OFEGAR_CORRIDA"] = (ctx, t) => {
    let a = t;
    [1, 0.9, 0.72, 0.52, 0.35].forEach((v, i) => {
        const d = 0.22 + i * 0.045;
        ruido(ctx, { t: a, dur: d, vol: 0.12 * v, atk: d * 0.6, filtro: { tipo: 'bandpass', f: 1100, f1: 1800, q: 1.4 } });
        const e = a + d + 0.04;
        ruido(ctx, { t: e, dur: d * 1.25, vol: 0.17 * v, atk: 0.04, filtro: { tipo: 'bandpass', f: 900, f1: 450, q: 1.3 } });
        tom(ctx, { t: e, tipo: 'sawtooth', f0: 190, f1: 140, dur: d, vol: 0.018 * v, atk: 0.04, filtro: { tipo: 'bandpass', f: 600, q: 3 } });
        a = e + d * 1.25 + 0.04 + i * 0.03;
    });
};

// 🐆🩹 Onça ferida fugindo: ganido agudo que quebra, rosnado fraco e respiração
SFX["NOVO_ONCA_FERIDA"] = (ctx, t) => {
    const k = rnd(0.92, 1.1);
    glide(ctx, { t, tipo: 'sawtooth', pontos: [[0, 380 * k], [0.08, 720 * k], [0.2, 560 * k], [0.46, 270 * k]], dur: 0.5, vol: 0.2, atk: 0.015, vib: { f: 22, p: 28 }, rev: 0.25, filtro: { tipo: 'bandpass', f: 1100, f1: 700, q: 2 } });
    glide(ctx, { t: t + 0.56, tipo: 'triangle', pontos: [[0, 430 * k], [0.08, 500 * k], [0.28, 250 * k]], dur: 0.3, vol: 0.11, atk: 0.03, vib: { f: 14, p: 18 }, rev: 0.25 });
    rosnar(ctx, t + 0.8, { dur: 0.45, f: 110, vol: 0.13, corte: 900, pulso: 24 });
    ruido(ctx, { t: t + 1.25, dur: 0.3, vol: 0.08, atk: 0.1, filtro: { tipo: 'bandpass', f: 800, f1: 400, q: 1.5 } });
};

// 🐆☠️ Morte da onça: último rugido caindo, gemido, corpo tombando nas folhas e suspiro
SFX["NOVO_ONCA_MORTE"] = (ctx, t) => {
    rosnar(ctx, t, { dur: 1.1, f: 112, vol: 0.45, corte: 1900, pulso: 30, rev: 0.35 });
    glide(ctx, { t: t + 0.1, tipo: 'sawtooth', pontos: [[0, 420], [0.18, 540], [1.3, 105]], dur: 1.4, vol: 0.12, atk: 0.05, rel: 0.6, vib: { f: 9, p: 14 }, rev: 0.35, filtro: { tipo: 'bandpass', f: 800, f1: 320, q: 2 } });
    pancada(ctx, t + 1.45, 0.48, 100);
    ruido(ctx, { t: t + 1.45, branco: true, dur: 0.4, vol: 0.11, atk: 0.01, rev: 0.2, filtro: { tipo: 'bandpass', f: 3200, f1: 1200, q: 0.8 } });
    ruido(ctx, { t: t + 1.95, dur: 0.9, vol: 0.1, atk: 0.25, rev: 0.3, filtro: { tipo: 'bandpass', f: 600, f1: 220, q: 1.6 } });
    rosnar(ctx, t + 1.95, { dur: 0.8, f: 60, vol: 0.08, corte: 500, pulso: 11 });
};

// ✚ EXTRAS
SFX["NOVO_FERRAMENTA_QUEBROU"] = (ctx, t) => {
    ruido(ctx, { t, branco: true, dur: 0.05, vol: 0.4, atk: 0.001, filtro: { tipo: 'bandpass', f: 2400, q: 1 } });
    tom(ctx, { t, tipo: 'square', f0: 700, f1: 120, dur: 0.12, vol: 0.18, filtro: { tipo: 'lowpass', f: 2000 } });
    [0.14, 0.25, 0.33].forEach((d, i) => tom(ctx, { t: t + d, tipo: 'triangle', f0: 1900 - i * 420, f1: 700 - i * 120, dur: 0.1, vol: 0.14 - i * 0.03, rev: 0.2 }));
};
SFX["NOVO_BEBER_AGUA"] = (ctx, t) => {
    [0, 0.27, 0.54].forEach(d => {
        tom(ctx, { t: t + d, f0: 210, f1: 520, glide: 0.09, dur: 0.12, vol: 0.2, atk: 0.015 });
        ruido(ctx, { t: t + d, dur: 0.1, vol: 0.08, atk: 0.02, filtro: { tipo: 'bandpass', f: 600, f1: 1100, q: 2 } });
    });
    ruido(ctx, { t: t + 0.85, dur: 0.4, vol: 0.09, atk: 0.07, filtro: { tipo: 'bandpass', f: 1400, f1: 600, q: 1 } }); // "ahh"
};
SFX["NOVO_CRAFT_PRONTO"] = (ctx, t) => {
    golpe(ctx, t, 0.3, 200);
    ruido(ctx, { t, dur: 0.04, vol: 0.2, atk: 0.001, filtro: { tipo: 'lowpass', f: 2600 } });
    [783.99, 987.77, 1318.5].forEach((f, i) => sino(ctx, t + 0.11 + i * 0.08, f, 0.13, 0.4, 0.35));
};
SFX["NOVO_CURA"] = (ctx, t) => {
    [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => tom(ctx, { t: t + i * 0.085, f0: f, f1: f * 1.02, dur: 0.55, vol: 0.12, atk: 0.04, rev: 0.45 }));
    ruido(ctx, { t, branco: true, dur: 0.8, vol: 0.025, atk: 0.4, rev: 0.5, filtro: { tipo: 'bandpass', f: 3000, f1: 7000, q: 2 } });
};
SFX["NOVO_ABELHA_PICADA"] = (ctx, t) => {
    tom(ctx, { t, tipo: 'sawtooth', f0: 240, f1: 420, dur: 0.18, vol: 0.12, atk: 0.04, vib: { f: 40, p: 30 }, filtro: { tipo: 'bandpass', f: 1200, q: 1.5 } });
    tom(ctx, { t: t + 0.17, tipo: 'square', f0: 2600, f1: 900, dur: 0.05, vol: 0.14, atk: 0.001 });
    tom(ctx, { t: t + 0.2, tipo: 'triangle', f0: 520, f1: 330, dur: 0.16, vol: 0.14, atk: 0.01 });
};
SFX["NOVO_COELHO_SUSTO"] = (ctx, t) => {
    tom(ctx, { t, f0: 1300, f1: 2300, glide: 0.05, dur: 0.1, vol: 0.13, atk: 0.005, vib: { f: 40, p: 90 } });
    [0.13, 0.2].forEach(d => tom(ctx, { t: t + d, f0: 120, f1: 60, dur: 0.05, vol: 0.2 })); // patada de alerta
};

Object.assign(LIMITE_SOM_MS, {
    NOVO_COELHO_MASTIGANDO: 900, NOVO_COELHO_CAVANDO: 1500, NOVO_PASSARO_ABELHA: 900, NOVO_MARTELO_REPARO: 450,
    NOVO_PICARETA_PEDRA: 60, NOVO_PICARETA_CARVAO: 60, NOVO_PICARETA_FERRO: 60, NOVO_PICARETA_OURO: 60, NOVO_PICARETA_DIAMANTE: 90,
    NOVO_ITEM_RARO: 1500, NOVO_INVENTARIO_CHEIO: 1200, NOVO_SOBREVIVEU_LUA: 8000, NOVO_PASSO_FURTIVO: 200,
    NOVO_OFEGAR_CORRIDA: 5000, NOVO_ONCA_FERIDA: 1600, NOVO_ONCA_MORTE: 1000, NOVO_FERRAMENTA_QUEBROU: 400,
    NOVO_BEBER_AGUA: 900, NOVO_CRAFT_PRONTO: 300, NOVO_CURA: 600, NOVO_ABELHA_PICADA: 500, NOVO_COELHO_SUSTO: 700
});

// ⛏️ MINERAÇÃO POR MATERIAL
let ultimaPicaretada = -1e9, usouMineracaoDireta = false;
export function nomeMaterial(nome) {
    const s = String(nome ?? '').toLowerCase();
    if (/diam/.test(s)) return 'diamante';
    if (/coal|carv/.test(s)) return 'carvao';
    if (/gold|ouro/.test(s)) return 'ouro';
    if (/iron|ferro/.test(s)) return 'ferro';
    if (/stone|pedra|rock/.test(s)) return 'pedra';
    return null;
}
// chame no golpe da picareta: tocarMineracao(tipoDoMinerio, x, y)
export function tocarMineracao(material, x, y) {
    usouMineracaoDireta = true;
    tocarSom(SONS['picareta_' + (nomeMaterial(material) || 'pedra')], { x, y, alcance: 800 });
}
// reserva automática: se o jogo só toca a picareta genérica, o timbre do material soa quando o minério entra no inventário
export function tocarMineracaoAutomatica(material) {
    const mat = nomeMaterial(material);
    if (!mat || usouMineracaoDireta || performance.now() - ultimaPicaretada > 700) return false;
    tocarSom(SONS['picareta_' + mat]);
    return true;
}

// 🔊 Atalhos (x, y opcionais = som posicional)
const noMundo = (id, x, y, alcance) => tocarSom(id, { x, y, alcance });
export const tocarCoelhoMastigando = (x, y) => noMundo(SONS.coelho_mastigando, x, y, 600);
export const tocarCoelhoCavando = (x, y) => noMundo(SONS.coelho_cavando, x, y, 650);
export const tocarCoelhoSusto = (x, y) => noMundo(SONS.coelho_susto, x, y, 600);
export const tocarPassaroPegaAbelha = (x, y) => noMundo(SONS.passaro_pega_abelha, x, y, 750);
export const tocarMarteloReparo = (x, y) => noMundo(SONS.martelo_reparo, x, y, 800);
export const tocarOncaFerida = (x, y) => noMundo(SONS.onca_ferida, x, y, 1100);
export const tocarOncaMorte = (x, y) => noMundo(SONS.onca_morte, x, y, 1200);
export const tocarItemRaro = () => tocarSom(SONS.item_raro);
export const tocarInventarioCheio = () => tocarSom(SONS.inventario_cheio);
export const tocarSobreviveuLuaDeSangue = () => tocarSom(SONS.sobreviveu_lua);

// 🏃 mede o tempo correndo; ao parar depois de 2,5 s ou mais, o personagem ofega
let correuDesde = 0, ultimoCorrendo = 0;
function acompanharCorrida(correndo) {
    const agora = performance.now();
    if (correndo) {
        if (!correuDesde || agora - ultimoCorrendo > 600) correuDesde = agora;
        ultimoCorrendo = agora;
    } else if (correuDesde) {
        if (ultimoCorrendo - correuDesde >= 2500 && agora - ultimoCorrendo < 600 && !player?.dead) {
            tocarSom(SONS.ofegar_corrida);
            cdSons.ofegar = Date.now() + 2500; // não sobrepõe o ofegar de exaustão
        }
        correuDesde = 0;
    }
}
