// Contexto de áudio, buses, volumes e som posicional
import { isLowPerf, state } from '../../core/state.js';
import { player } from '../../entities/player.js';

export let posLP = 0; // low-pass de distância aplicado ao som posicional atual
export let ctxAudio = null;
let masterGain = null, compressor = null;
export let musicBus = null, sfxBus = null, musicRevIn = null, sfxRevIn = null;
let sharedNoiseBuf = null, sharedWhiteBuf = null, sharedIR = null;
export let volMul = 1, panGlobal = 0;
let ultimoVolM = -1, ultimoVolS = -1;

export const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v, pad) => { v = Number(v); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : pad; };
const volMusica = () => (state.musicEnabled ? clamp01(state.musicVolume, 0.8) : 0);
const volSfx = () => (state.sfxEnabled ? clamp01(state.sfxVolume, 0.85) : 0);

// 💤 aba oculta: o AudioContext fica suspenso e nenhum som curto é agendado (senão tocariam todos juntos na volta)
export const abaOculta = () => typeof document !== 'undefined' && document.hidden === true;

function retomarContexto() {
    if (!ctxAudio || abaOculta() || ctxAudio.state === 'running' || ctxAudio.state === 'closed') return;
    try { ctxAudio.resume()?.catch?.(() => {}); } catch (e) {}
}

function aoMudarVisibilidade() {
    if (!ctxAudio || ctxAudio.state === 'closed') return;
    if (abaOculta()) {
        try { ctxAudio.suspend()?.catch?.(() => {}); } catch (e) {}
    } else {
        retomarContexto();
    }
}

// ───────────────────────── BUFFERS COMPARTILHADOS ─────────────────────────
export function getNoiseBuffer(ctx) {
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

export function getWhiteBuffer(ctx) {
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
            const t1 = 1 - k;
            const w = Math.random() * 2 - 1;
            lp += (w - lp) * (0.6 - 0.45 * k); // escurece a cauda
            d[i] = lp * 1.7 * (t1 * t1 * Math.sqrt(t1)) * (i < pre ? i / pre : 1);
        }
    }
    sharedIR = buf;
    return buf;
}

function criarReverb(ctx, destino, corteGraves = 0) {
    const entrada = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = getImpulso(ctx);
    const retorno = ctx.createGain();
    retorno.gain.value = 0.85;
    if (corteGraves > 0) {
        // graves não entram na cauda: o reverb não embola o baixo e o taiko
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = corteGraves;
        entrada.connect(hp);
        hp.connect(conv);
    } else {
        entrada.connect(conv);
    }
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
        // 🎚️ EQ fixo da música: corta infrassom, limpa a região que embola e amacia os agudos
        const eq = (tipo, f, ganho, q) => {
            const n = ctx.createBiquadFilter();
            n.type = tipo;
            n.frequency.value = f;
            if (ganho !== undefined) n.gain.value = ganho;
            if (q !== undefined) n.Q.value = q;
            return n;
        };
        const semSub = eq('highpass', 34);
        const semLama = eq('peaking', 280, -2.5, 0.9);
        const brilhoSuave = eq('highshelf', 5500, -3);
        musicBus.connect(semSub);
        semSub.connect(semLama);
        semLama.connect(brilhoSuave);
        brilhoSuave.connect(masterGain);
        sfxBus = ctx.createGain();
        sfxBus.connect(masterGain);

        // os reverbs são criados só no primeiro uso (ver entradaReverb): aparelhos fracos nunca os criam
        musicRevIn = null;
        sfxRevIn = null;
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
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', aoMudarVisibilidade);
        }
        if (abaOculta()) aoMudarVisibilidade();
    }
    retomarContexto();
    ensureBuses(ctxAudio);
    return ctxAudio;
}

export function aplicarVolumesNosBuses() {
    ensureBuses(ctxAudio);
    const t = ctxAudio.currentTime;
    const mVol = volMusica();
    const sVol = volSfx();
    musicBus.gain.setTargetAtTime(mVol, t, 0.04);
    sfxBus.gain.setTargetAtTime(sVol, t, 0.03);
    ultimoVolM = mVol;
    ultimoVolS = sVol;
    return sVol;
}

export function sfxAtivo() {
    return state.sfxEnabled !== false && (state.sfxVolume ?? 0.85) > 0.001;
}

export function musicAtivo() {
    return state.musicEnabled !== false && (state.musicVolume ?? 0.8) > 0.001;
}

// ───────────────────────── FERRAMENTAS DE SÍNTESE ─────────────────────────
export function entradaReverb(ctx, canal) {
    if (canal === 'music') return musicRevIn || (musicRevIn = criarReverb(ctx, musicBus, 220));
    return sfxRevIn || (sfxRevIn = criarReverb(ctx, sfxBus));
}

// ───────────────────────── ÁUDIO POSICIONAL ─────────────────────────
// Esquerda/direita pela diferença de X e distância pelo volume + abafamento (low-pass).
// O ouvinte é o jogador (player.x / player.y). Retorna null se estiver longe demais para ouvir.
const ALCANCE_AUDIO = 1000;
export const LARGURA_PAN = 520;

export function calcularPosicional(x, y, alcance = ALCANCE_AUDIO) {
    const px = Number(player?.x), py = Number(player?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(px) || !Number.isFinite(py)) {
        return { vol: 1, pan: 0, lp: 0 };
    }
    const dx = x - px, dy = y - py;
    if (Math.abs(dx) >= alcance || Math.abs(dy) >= alcance) return null;
    const d = Math.hypot(dx, dy);
    if (d >= alcance) return null;
    const k = 1 - d / alcance;
    return {
        vol: Math.pow(k, 1.5),
        pan: Math.max(-1, Math.min(1, dx / LARGURA_PAN)) * 0.9 * Math.min(1, d / 90),
        lp: k > 0.85 ? 0 : 900 + 17000 * k * k * k
    };
}

export function comPosicao(pos, fn) {
    const v0 = volMul, p0 = panGlobal, l0 = posLP;
    volMul *= pos.vol;
    panGlobal = pos.pan;
    posLP = pos.lp;
    try { fn(); } finally { volMul = v0; panGlobal = p0; posLP = l0; }
}
