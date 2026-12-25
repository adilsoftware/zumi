// Chuva e goteiras
import { ctxAudio, getAudioContext, getNoiseBuffer, getWhiteBuffer, rnd, sfxAtivo } from './nucleo.js';
import { isLowPerf, isMobile } from '../../core/state.js';
import { prepararTrovoes } from './trovao.js';
import { livre, ruido, saida, tom } from './sintese.js';

// 🌧️ CHUVA EM CAMADAS (corpo grave + chiado médio + gotas agudas)
let rainAudioNode = null, rainGainNode = null, rainFilterNode = null, rainExtras = [];
let rainStopping = false, rainStopToken = 0;

// 🏠 CHUVA ABAFADA DENTRO DA CABANA: filtro mais fechado + volume menor (som aconchegante de abrigo)
export let chuvaDentro = false;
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
    if (!sfxAtivo()) {
        if (rainAudioNode && !rainStopping) pararSomChuva();
        return;
    }
    if (rainAudioNode && !rainStopping) return; // evita chamar getAudioContext/prepararTrovoes 60x por segundo

    const ctx = getAudioContext();
    prepararTrovoes(); // deixa os trovões prontos antes do primeiro raio (evita engasgo)
    if (rainAudioNode) {
        rainStopToken++;
        rainStopping = false;
        try {
            const t = ctx.currentTime;
            rainGainNode.gain.cancelScheduledValues(t);
            rainGainNode.gain.setValueAtTime(Math.max(0.001, rainGainNode.gain.value), t);
            rainGainNode.gain.linearRampToValueAtTime(ganhoChuva(), t + 1.0);
        } catch (e) {}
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

    if (!isMobile && !isLowPerf) {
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
    } else {
        rainExtras = [];
        saida(ctx, rainGainNode, 'sfx', 0.05);
        rainAudioNode.start();
    }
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
