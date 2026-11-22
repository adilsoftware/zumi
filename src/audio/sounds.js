// 🎛️ MOTOR DE ÁUDIO NATIVO E SINTETIZADORES (WEB AUDIO API)
import { state } from '../core/state.js';

let ctxAudio = null;
let musicBus = null;
let sfxBus = null;
let sharedNoiseBuf = null;

function ensureBuses(ctx) {
    if (!musicBus) {
        musicBus = ctx.createGain();
        musicBus.connect(ctx.destination);
    }
    if (!sfxBus) {
        sfxBus = ctx.createGain();
        sfxBus.connect(ctx.destination);
    }
    const t = ctx.currentTime;
    const mVol = state.musicEnabled ? Math.max(0, Math.min(1, state.musicVolume ?? 0.8)) : 0;
    const sVol = state.sfxEnabled ? Math.max(0, Math.min(1, state.sfxVolume ?? 0.85)) : 0;
    musicBus.gain.setValueAtTime(mVol, t);
    sfxBus.gain.setValueAtTime(sVol, t);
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
    const mVol = state.musicEnabled ? Math.max(0, Math.min(1, state.musicVolume ?? 0.8)) : 0;
    const sVol = state.sfxEnabled ? Math.max(0, Math.min(1, state.sfxVolume ?? 0.85)) : 0;
    musicBus.gain.setTargetAtTime(mVol, t, 0.04);
    sfxBus.gain.setTargetAtTime(sVol, t, 0.03);
    if (sVol <= 0.001) {
        pararSomChuva();
        atualizarSomFogueira(false, Infinity);
    }
}

function getMusicBus() {
    const ctx = getAudioContext();
    return { ctx, bus: musicBus };
}

function getSfxBus() {
    const ctx = getAudioContext();
    return { ctx, bus: sfxBus };
}

function sfxAtivo() {
    return state.sfxEnabled !== false && (state.sfxVolume ?? 0.85) > 0.001;
}

function musicAtivo() {
    return state.musicEnabled !== false && (state.musicVolume ?? 0.8) > 0.001;
}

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
    musica_noite_desliga: "MUSICA_NOITE_DESLIGA"
};

export function tocarSom(som) {
    if (!som || !sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
    const t = ctx.currentTime;

    try {
        if (som === "SINTETIZADOR_COMPRA") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const f = ctx.createBiquadFilter();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(320, t);
            osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
            f.type = 'lowpass'; f.frequency.setValueAtTime(800, t);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.35, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
            osc.connect(f); f.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.095);
            return;
        }

        if (som === "SINTETIZADOR_SELECIONAR") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, t);
            osc.frequency.exponentialRampToValueAtTime(420, t + 0.025);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.08, t + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.035);
            return;
        }

        if (som === "SINTETIZADOR_ERRO") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(190, t);
            osc.frequency.exponentialRampToValueAtTime(115, t + 0.12);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.18, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.14);
            return;
        }

        if (som === "SINTETIZADOR_QUEBRA_ESTRUTURA") {
            const oscB = ctx.createOscillator();
            const gB = ctx.createGain();
            oscB.type = 'sawtooth';
            oscB.frequency.setValueAtTime(240, t);
            oscB.frequency.exponentialRampToValueAtTime(55, t + 0.28);
            gB.gain.setValueAtTime(0.01, t);
            gB.gain.linearRampToValueAtTime(0.45, t + 0.02);
            gB.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
            oscB.connect(gB); gB.connect(bus);
            oscB.start(t); oscB.stop(t + 0.32);

            [0, 0.05, 0.11].forEach((atraso, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(900 - i * 220, t + atraso);
                osc.frequency.exponentialRampToValueAtTime(300, t + atraso + 0.04);
                g.gain.setValueAtTime(0.22, t + atraso);
                g.gain.exponentialRampToValueAtTime(0.001, t + atraso + 0.05);
                osc.connect(g); g.connect(bus);
                osc.start(t + atraso); osc.stop(t + atraso + 0.06);
            });
            return;
        }

        if (som === "SINTETIZADOR_FERRAMENTA_FRACA") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(2200, t);
            osc.frequency.exponentialRampToValueAtTime(1300, t + 0.09);
            g.gain.setValueAtTime(0.32, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.13);

            const osc2 = ctx.createOscillator();
            const g2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(160, t);
            g2.gain.setValueAtTime(0.28, t);
            g2.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
            osc2.connect(g2); g2.connect(bus);
            osc2.start(t); osc2.stop(t + 0.08);
            return;
        }

        if (som === "SINTETIZADOR_FOGUEIRA_COLOCAR") {
            const oscB = ctx.createOscillator();
            const gB = ctx.createGain();
            oscB.type = 'triangle';
            oscB.frequency.setValueAtTime(220, t);
            oscB.frequency.exponentialRampToValueAtTime(80, t + 0.1);
            gB.gain.setValueAtTime(0.01, t);
            gB.gain.linearRampToValueAtTime(0.55, t + 0.02);
            gB.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
            oscB.connect(gB); gB.connect(bus);
            oscB.start(t); oscB.stop(t + 0.16);

            const oscE = ctx.createOscillator();
            const gE = ctx.createGain();
            oscE.type = 'sine';
            oscE.frequency.setValueAtTime(1400, t);
            oscE.frequency.exponentialRampToValueAtTime(600, t + 0.05);
            gE.gain.setValueAtTime(0.01, t);
            gE.gain.linearRampToValueAtTime(0.35, t + 0.01);
            gE.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
            oscE.connect(gE); gE.connect(bus);
            oscE.start(t); oscE.stop(t + 0.06);
            return;
        }

        if (som === "SINTETIZADOR_AGUA_ANZOL") {
            const dur = 0.22;
            const noiseSrc = ctx.createBufferSource();
            noiseSrc.buffer = getNoiseBuffer(ctx);
            const nf = ctx.createBiquadFilter();
            nf.type = 'bandpass';
            nf.frequency.setValueAtTime(950, t);
            nf.frequency.exponentialRampToValueAtTime(450, t + dur);
            nf.Q.setValueAtTime(2.0, t);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.01, t);
            ng.gain.linearRampToValueAtTime(0.35, t + 0.02);
            ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
            noiseSrc.connect(nf); nf.connect(ng); ng.connect(bus);
            noiseSrc.start(t); noiseSrc.stop(t + dur);

            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(240, t);
            osc.frequency.exponentialRampToValueAtTime(520, t + 0.06);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.2, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.09);
            return;
        }

        if (som === "SINTETIZADOR_CORACAO") {
            const batidas = [
                { atraso: 0, f1: 110, f2: 50, dur: 0.15, vol: 0.95 },
                { atraso: 0.22, f1: 120, f2: 55, dur: 0.12, vol: 0.78 }
            ];
            batidas.forEach(c => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(c.f1, t + c.atraso);
                osc.frequency.linearRampToValueAtTime(c.f2, t + c.atraso + c.dur);
                g.gain.setValueAtTime(0.01, t + c.atraso);
                g.gain.linearRampToValueAtTime(c.vol, t + c.atraso + 0.01);
                g.gain.exponentialRampToValueAtTime(0.01, t + c.atraso + c.dur);
                osc.connect(g); g.connect(bus);
                osc.start(t + c.atraso); osc.stop(t + c.atraso + c.dur + 0.02);
            });
            return;
        }

        if (som === "SINTETIZADOR_FOME") {
            const dur = 1.4;
            const osc = ctx.createOscillator();
            const mod = ctx.createOscillator();
            const gMod = ctx.createGain();
            const f = ctx.createBiquadFilter();
            const gF = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(80, t);
            osc.frequency.linearRampToValueAtTime(50, t + dur);
            mod.type = 'sine';
            mod.frequency.setValueAtTime(16, t);
            gMod.gain.setValueAtTime(120, t);
            mod.connect(gMod); gMod.connect(f.frequency);
            f.type = 'lowpass'; f.frequency.setValueAtTime(140, t);
            gF.gain.setValueAtTime(0.01, t);
            gF.gain.linearRampToValueAtTime(0.9, t + 0.2);
            gF.gain.exponentialRampToValueAtTime(0.01, t + dur);
            osc.connect(f); f.connect(gF); gF.connect(bus);
            mod.start(t); osc.start(t);
            mod.stop(t + dur); osc.stop(t + dur);
            return;
        }

        if (som === "SINTETIZADOR_SWING") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(240, t);
            osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.10, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.095);
            return;
        }

        if (som === "SINTETIZADOR_MADEIRA") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(190, t);
            osc.frequency.exponentialRampToValueAtTime(75, t + 0.09);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.32, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.11);
            return;
        }

        if (som === "SINTETIZADOR_ARVORE_CAIU") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const f = ctx.createBiquadFilter();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, t);
            osc.frequency.exponentialRampToValueAtTime(42, t + 0.28);
            f.type = 'lowpass'; f.frequency.setValueAtTime(380, t);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.38, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
            osc.connect(f); f.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.32);
            return;
        }

        if (som === "SINTETIZADOR_PICARETA") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(1650 + Math.random() * 250, t);
            osc.frequency.exponentialRampToValueAtTime(920, t + 0.08);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.24, t + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.10);
            return;
        }

        if (som === "SINTETIZADOR_PEDRA_QUEBRA") {
            [0, 0.04, 0.09].forEach((atraso, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(340 - i * 80, t + atraso);
                osc.frequency.exponentialRampToValueAtTime(95, t + atraso + 0.08);
                g.gain.setValueAtTime(0.18, t + atraso);
                g.gain.exponentialRampToValueAtTime(0.001, t + atraso + 0.09);
                osc.connect(g); g.connect(bus);
                osc.start(t + atraso); osc.stop(t + atraso + 0.10);
            });
            return;
        }

        if (som === "SINTETIZADOR_FRUTA" || som === "SINTETIZADOR_COMER") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            const f1 = som === "SINTETIZADOR_FRUTA" ? 520 : 340;
            const f2 = som === "SINTETIZADOR_FRUTA" ? 780 : 220;
            osc.frequency.setValueAtTime(f1, t);
            osc.frequency.exponentialRampToValueAtTime(f2, t + 0.06);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.22, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.09);
            return;
        }

        if (som === "SINTETIZADOR_ARCO") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(520, t);
            osc.frequency.exponentialRampToValueAtTime(190, t + 0.11);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.24, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.13);
            return;
        }

        if (som === "SINTETIZADOR_ARCO_ESTICAR") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const f = ctx.createBiquadFilter();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(160, t);
            osc.frequency.linearRampToValueAtTime(245, t + 0.09);
            f.type = 'bandpass'; f.frequency.setValueAtTime(600, t); f.Q.setValueAtTime(2.5, t);
            g.gain.setValueAtTime(0.005, t);
            g.gain.linearRampToValueAtTime(0.11, t + 0.03);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
            osc.connect(f); f.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.11);
            return;
        }

        if (som === "SINTETIZADOR_ACERTO") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const f = ctx.createBiquadFilter();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(210, t);
            osc.frequency.exponentialRampToValueAtTime(75, t + 0.07);
            f.type = 'lowpass'; f.frequency.setValueAtTime(600, t);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.22, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(f); f.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.09);
            return;
        }

        // --- NOVOS EFEITOS: ZUMBIS / COMBATE ---
        if (som === "SINTETIZADOR_CUSPE_DISPARO") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(480, t);
            osc.frequency.exponentialRampToValueAtTime(150, t + 0.09);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.18, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.11);

            const n = ctx.createBufferSource();
            n.buffer = getNoiseBuffer(ctx);
            const nf = ctx.createBiquadFilter();
            nf.type = 'bandpass'; nf.frequency.setValueAtTime(1350, t); nf.Q.setValueAtTime(2.5, t);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.14, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            n.connect(nf); nf.connect(ng); ng.connect(bus);
            n.start(t); n.stop(t + 0.09);
            return;
        }

        if (som === "SINTETIZADOR_CUSPE_ACERTO") {
            const n = ctx.createBufferSource();
            n.buffer = getNoiseBuffer(ctx);
            const nf = ctx.createBiquadFilter();
            nf.type = 'bandpass';
            nf.frequency.setValueAtTime(2100, t);
            nf.frequency.exponentialRampToValueAtTime(700, t + 0.22);
            nf.Q.setValueAtTime(1.8, t);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.01, t);
            ng.gain.linearRampToValueAtTime(0.28, t + 0.015);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
            n.connect(nf); nf.connect(ng); ng.connect(bus);
            n.start(t); n.stop(t + 0.25);
            return;
        }

        if (som === "SINTETIZADOR_RADIACAO_TICK") {
            [0, 0.055].forEach(atraso => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(1450 + Math.random() * 400, t + atraso);
                g.gain.setValueAtTime(0.09, t + atraso);
                g.gain.exponentialRampToValueAtTime(0.001, t + atraso + 0.025);
                osc.connect(g); g.connect(bus);
                osc.start(t + atraso); osc.stop(t + atraso + 0.03);
            });
            return;
        }

        if (som === "SINTETIZADOR_DANO_JOGADOR") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(155, t);
            osc.frequency.exponentialRampToValueAtTime(48, t + 0.13);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.36, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.16);
            return;
        }

        // --- NOVOS EFEITOS: SOBREVIVÊNCIA & BASE ---
        if (som === "SINTETIZADOR_OFEGANTE") {
            const n = ctx.createBufferSource();
            n.buffer = getNoiseBuffer(ctx);
            const nf = ctx.createBiquadFilter();
            nf.type = 'bandpass';
            nf.frequency.setValueAtTime(700, t);
            nf.frequency.exponentialRampToValueAtTime(420, t + 0.34);
            nf.Q.setValueAtTime(2.2, t);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.005, t);
            ng.gain.linearRampToValueAtTime(0.18, t + 0.07);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
            n.connect(nf); nf.connect(ng); ng.connect(bus);
            n.start(t); n.stop(t + 0.38);
            return;
        }

        if (som === "SINTETIZADOR_TOCHA_EQUIPAR") {
            const n = ctx.createBufferSource();
            n.buffer = getNoiseBuffer(ctx);
            const nf = ctx.createBiquadFilter();
            nf.type = 'bandpass';
            nf.frequency.setValueAtTime(450, t);
            nf.frequency.exponentialRampToValueAtTime(1750, t + 0.16);
            nf.Q.setValueAtTime(1.5, t);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.01, t);
            ng.gain.linearRampToValueAtTime(0.28, t + 0.03);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
            n.connect(nf); nf.connect(ng); ng.connect(bus);
            n.start(t); n.stop(t + 0.24);
            return;
        }

        if (som === "SINTETIZADOR_PLANTAR") {
            const n = ctx.createBufferSource();
            n.buffer = getNoiseBuffer(ctx);
            const nf = ctx.createBiquadFilter();
            nf.type = 'lowpass'; nf.frequency.setValueAtTime(520, t);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.24, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            n.connect(nf); nf.connect(ng); ng.connect(bus);
            n.start(t); n.stop(t + 0.13);

            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(135, t);
            osc.frequency.exponentialRampToValueAtTime(70, t + 0.09);
            g.gain.setValueAtTime(0.18, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.11);
            return;
        }

        if (som === "SINTETIZADOR_BAU_ABRIR" || som === "SINTETIZADOR_BAU_FECHAR") {
            const abrindo = som === "SINTETIZADOR_BAU_ABRIR";
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(abrindo ? 230 : 320, t);
            osc.frequency.exponentialRampToValueAtTime(abrindo ? 350 : 170, t + 0.11);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.18, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.14);
            return;
        }

        if (som === "SINTETIZADOR_SACOLA_ABRIR") {
            const n = ctx.createBufferSource();
            n.buffer = getNoiseBuffer(ctx);
            const nf = ctx.createBiquadFilter();
            nf.type = 'bandpass'; nf.frequency.setValueAtTime(1200, t); nf.Q.setValueAtTime(1.4, t);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.18, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
            n.connect(nf); nf.connect(ng); ng.connect(bus);
            n.start(t); n.stop(t + 0.12);
            return;
        }

        if (som === "SINTETIZADOR_PORTAO") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(210, t);
            osc.frequency.exponentialRampToValueAtTime(145, t + 0.09);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.16, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.11);
            return;
        }

        // --- NOVOS EFEITOS: PESCA & UI MULTIPLAYER ---
        if (som === "SINTETIZADOR_PESCA_SUCESSO") {
            [523.25, 659.25, 783.99].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t + i * 0.07);
                g.gain.setValueAtTime(0.005, t + i * 0.07);
                g.gain.linearRampToValueAtTime(0.20, t + i * 0.07 + 0.015);
                g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.22);
                osc.connect(g); g.connect(bus);
                osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.24);
            });
            return;
        }

        if (som === "SINTETIZADOR_PESCA_FALHA") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(640, t);
            osc.frequency.exponentialRampToValueAtTime(170, t + 0.09);
            g.gain.setValueAtTime(0.22, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.11);
            return;
        }

        if (som === "SINTETIZADOR_CLA_PEDIDO") {
            [587.33, 880.0].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t + i * 0.085);
                g.gain.setValueAtTime(0.005, t + i * 0.085);
                g.gain.linearRampToValueAtTime(0.16, t + i * 0.085 + 0.015);
                g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.085 + 0.24);
                osc.connect(g); g.connect(bus);
                osc.start(t + i * 0.085); osc.stop(t + i * 0.085 + 0.25);
            });
            return;
        }

        if (som === "SINTETIZADOR_CLA_ACEITO") {
            [523.25, 659.25, 1046.5].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t + i * 0.065);
                g.gain.setValueAtTime(0.005, t + i * 0.065);
                g.gain.linearRampToValueAtTime(0.15, t + i * 0.065 + 0.015);
                g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.22);
                osc.connect(g); g.connect(bus);
                osc.start(t + i * 0.065); osc.stop(t + i * 0.065 + 0.24);
            });
            return;
        }

        if (som === "SINTETIZADOR_CHAT_MSG") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(660, t);
            osc.frequency.exponentialRampToValueAtTime(920, t + 0.035);
            g.gain.setValueAtTime(0.005, t);
            g.gain.linearRampToValueAtTime(0.07, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.055);
            return;
        }

        if (som === "SINTETIZADOR_COELHO") {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(950, t);
            osc.frequency.exponentialRampToValueAtTime(1350, t + 0.06);
            g.gain.setValueAtTime(0.005, t);
            g.gain.linearRampToValueAtTime(0.10, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            osc.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.09);
            return;
        }
    } catch (e) {}
}

// 💣 PAVIO & EXPLOSÃO PRÓPRIA DO ZUMBI BOMBER
let ultimoPavioAt = 0;
export function tocarSomPavio(progresso = 0, fatorDist = 1) {
    if (!sfxAtivo()) return;
    const agora = Date.now();
    if (agora - ultimoPavioAt < 70) return;
    ultimoPavioAt = agora;
    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(950 + progresso * 850, t);
        g.gain.setValueAtTime(0.005, t);
        g.gain.linearRampToValueAtTime(0.14 * fatorDist, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        osc.connect(g); g.connect(bus);
        osc.start(t); osc.stop(t + 0.05);
    } catch (e) {}
}

export function tocarSomExplosao(isToxic = false) {
    if (!sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;

        // 1. Sub-grave da onda de choque
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(125, t);
        sub.frequency.exponentialRampToValueAtTime(26, t + 0.45);
        subG.gain.setValueAtTime(0.01, t);
        subG.gain.linearRampToValueAtTime(0.75, t + 0.015);
        subG.gain.exponentialRampToValueAtTime(0.001, t + 0.50);
        sub.connect(subG); subG.connect(bus);
        sub.start(t); sub.stop(t + 0.52);

        // 2. Explosão + estilhaços
        const n = ctx.createBufferSource();
        n.buffer = getNoiseBuffer(ctx);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(1600, t);
        f.frequency.exponentialRampToValueAtTime(140, t + 0.72);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.01, t);
        ng.gain.linearRampToValueAtTime(0.68, t + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        n.connect(f); f.connect(ng); ng.connect(bus);
        n.start(t); n.stop(t + 0.78);

        // 3. Chiado ácido se for mutante tóxico
        if (isToxic) {
            const nt = ctx.createBufferSource();
            nt.buffer = getNoiseBuffer(ctx);
            const ft = ctx.createBiquadFilter();
            ft.type = 'bandpass';
            ft.frequency.setValueAtTime(2100, t + 0.05);
            ft.frequency.exponentialRampToValueAtTime(800, t + 0.85);
            ft.Q.setValueAtTime(2.0, t);
            const gt = ctx.createGain();
            gt.gain.setValueAtTime(0.005, t + 0.05);
            gt.gain.linearRampToValueAtTime(0.26, t + 0.14);
            gt.gain.exponentialRampToValueAtTime(0.001, t + 0.90);
            nt.connect(ft); ft.connect(gt); gt.connect(bus);
            nt.start(t + 0.05); nt.stop(t + 0.92);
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
    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(850 + Math.max(0, Math.min(1, tensao)) * 750, t);
        g.gain.setValueAtTime(0.005, t);
        g.gain.linearRampToValueAtTime(forcar ? 0.09 : 0.045, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
        osc.connect(g); g.connect(bus);
        osc.start(t); osc.stop(t + 0.035);
    } catch (e) {}
}

// 👣 PASSOS E ÁGUA
let stepCooldown = 0;
export function atualizarSomPassos(andando, naAgua, correndo, naAreia, dt = 1) {
    if (!andando || !sfxAtivo()) {
        stepCooldown = Math.min(stepCooldown, 8);
        return;
    }
    stepCooldown -= dt;
    if (stepCooldown > 0) return;
    stepCooldown = naAgua ? (correndo ? 14 : 20) : (correndo ? 11 : 17);

    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        const n = ctx.createBufferSource();
        n.buffer = getNoiseBuffer(ctx);
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();

        if (naAgua) {
            f.type = 'bandpass';
            f.frequency.setValueAtTime(780 + Math.random() * 180, t);
            f.frequency.exponentialRampToValueAtTime(420, t + 0.12);
            f.Q.setValueAtTime(1.5, t);
            g.gain.setValueAtTime(0.005, t);
            g.gain.linearRampToValueAtTime(0.14, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            n.connect(f); f.connect(g); g.connect(bus);
            n.start(t); n.stop(t + 0.14);
        } else if (naAreia) {
            f.type = 'bandpass';
            f.frequency.setValueAtTime(1350 + Math.random() * 250, t);
            f.Q.setValueAtTime(1.2, t);
            g.gain.setValueAtTime(0.005, t);
            g.gain.linearRampToValueAtTime(0.075, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
            n.connect(f); f.connect(g); g.connect(bus);
            n.start(t); n.stop(t + 0.07);
        } else {
            f.type = 'lowpass';
            f.frequency.setValueAtTime(340 + Math.random() * 90, t);
            g.gain.setValueAtTime(0.005, t);
            g.gain.linearRampToValueAtTime(0.085, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
            n.connect(f); f.connect(g); g.connect(bus);
            n.start(t); n.stop(t + 0.065);
        }
    } catch (e) {}
}

// 🔥 FOGUEIRA CREPITANDO POR PROXIMIDADE
let fireNode = null, fireGain = null, fireFilter = null, firePopTimer = 0;

export function atualizarSomFogueira(ativo, distMaisPerto = Infinity) {
    const alcance = 420;
    const intensidade = (ativo && sfxAtivo() && distMaisPerto < alcance)
        ? Math.pow(1 - distMaisPerto / alcance, 1.3)
        : 0;

    if (intensidade <= 0.01) {
        if (fireGain && ctxAudio) {
            try {
                const t = ctxAudio.currentTime;
                fireGain.gain.setTargetAtTime(0.0001, t, 0.15);
                if (fireGain.gain.value < 0.002) {
                    try { fireNode?.stop(); } catch (e) {}
                    try { fireNode?.disconnect(); } catch (e) {}
                    fireNode = null; fireGain = null; fireFilter = null;
                }
            } catch (e) {}
        }
        return;
    }

    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        if (!fireNode) {
            fireNode = ctx.createBufferSource();
            fireNode.buffer = getNoiseBuffer(ctx);
            fireNode.loop = true;

            fireFilter = ctx.createBiquadFilter();
            fireFilter.type = 'bandpass';
            fireFilter.frequency.setValueAtTime(920, t);
            fireFilter.Q.setValueAtTime(0.8, t);

            fireGain = ctx.createGain();
            fireGain.gain.setValueAtTime(0.0001, t);

            fireNode.connect(fireFilter);
            fireFilter.connect(fireGain);
            fireGain.connect(bus);
            fireNode.start();
        }
        fireGain.gain.setTargetAtTime(0.08 * intensidade, t, 0.12);

        // Estalinhos aleatórios de madeira queimando
        firePopTimer++;
        if (firePopTimer > 12 && Math.random() < 0.14) {
            firePopTimer = 0;
            const pop = ctx.createOscillator();
            const pg = ctx.createGain();
            pop.type = 'triangle';
            pop.frequency.setValueAtTime(1600 + Math.random() * 1400, t);
            pop.frequency.exponentialRampToValueAtTime(550, t + 0.02);
            pg.gain.setValueAtTime(0.045 * intensidade, t);
            pg.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
            pop.connect(pg); pg.connect(bus);
            pop.start(t); pop.stop(t + 0.03);
        }
    } catch (e) {}
}

// 🌧️ CHUVA PROCEDURAL SUAVIZADA
let rainAudioNode = null, rainGainNode = null, rainFilterNode = null;
let rainStopping = false, rainStopToken = 0;

export function iniciarSomChuva() {
    if (!sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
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

    rainAudioNode = ctx.createBufferSource();
    rainAudioNode.buffer = getNoiseBuffer(ctx);
    rainAudioNode.loop = true;

    rainFilterNode = ctx.createBiquadFilter();
    rainFilterNode.type = 'lowpass';
    rainFilterNode.frequency.setValueAtTime(1150, ctx.currentTime);

    rainGainNode = ctx.createGain();
    rainGainNode.gain.setValueAtTime(0.001, ctx.currentTime);
    rainGainNode.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 1.5);

    rainAudioNode.connect(rainFilterNode);
    rainFilterNode.connect(rainGainNode);
    rainGainNode.connect(bus);
    rainAudioNode.start();
}

function limparNosChuva(src, gain, filt) {
    try { if (src) src.stop(); } catch (e) {}
    try { if (src) src.disconnect(); } catch (e) {}
    try { if (filt) filt.disconnect(); } catch (e) {}
    try { if (gain) gain.disconnect(); } catch (e) {}
    if (rainAudioNode === src) {
        rainAudioNode = null;
        rainGainNode = null;
        rainFilterNode = null;
    }
}

export function pararSomChuva() {
    if (!rainAudioNode || rainStopping) return;
    const src = rainAudioNode, gain = rainGainNode, filt = rainFilterNode;
    if (!ctxAudio || ctxAudio.state !== 'running') {
        limparNosChuva(src, gain, filt);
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
        limparNosChuva(src, gain, filt);
        rainStopping = false;
    }, 1900);
}

// ⚡ TROVÃO REALISTA (Estalo supersônico + Onda sub-grave + Eco rolando no céu)
export function tocarSomTrovao() {
    if (!sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        const dur = 3.8;
        const bufSize = Math.floor(ctx.sampleRate * dur);
        const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const out = noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;

        for (let i = 0; i < bufSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.992 * b0 + white * 0.065;
            b1 = 0.960 * b1 + white * 0.140;
            b2 = 0.820 * b2 + white * 0.300;
            out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2) * 1.15));
        }

        // 1. Estalo elétrico seco (Crack inicial)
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

        crackSrc.connect(crackFilter); crackFilter.connect(crackGain); crackGain.connect(bus);
        crackSrc.start(t); crackSrc.stop(t + 0.4);

        // 2. Onda de choque sub-grave (impacto no peito)
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(84, t);
        sub.frequency.exponentialRampToValueAtTime(29, t + 0.55);
        subG.gain.setValueAtTime(0.001, t);
        subG.gain.linearRampToValueAtTime(0.75, t + 0.025);
        subG.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        sub.connect(subG); subG.connect(bus);
        sub.start(t); sub.stop(t + 0.7);

        // 3. Estrondo longo com ecos irregulares nas nuvens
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

        rumbleSrc.connect(filter); filter.connect(gain); gain.connect(bus);
        rumbleSrc.start(t); rumbleSrc.stop(t + dur);
    } catch (e) {}
}

// 🌙 SOM ATMOSFÉRICO DE ANÚNCIO DA LUA / LUA DE SANGUE
export function tocarSomLua(moonId, isBloodMoon = false) {
    if (!sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        if (isBloodMoon) {
            [110.0, 116.54, 164.81].forEach(freq => {
                const osc = ctx.createOscillator();
                const f = ctx.createBiquadFilter();
                const g = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(freq, t);
                f.type = 'lowpass';
                f.frequency.setValueAtTime(480, t);
                f.frequency.exponentialRampToValueAtTime(160, t + 1.9);
                g.gain.setValueAtTime(0.001, t);
                g.gain.linearRampToValueAtTime(0.14, t + 0.25);
                g.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
                osc.connect(f); f.connect(g); g.connect(bus);
                osc.start(t); osc.stop(t + 2.05);
            });
            return;
        }

        if (moonId === "wolf") {
            // Uivo distante na madrugada
            const osc = ctx.createOscillator();
            const f = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(280, t);
            osc.frequency.linearRampToValueAtTime(465, t + 0.45);
            osc.frequency.linearRampToValueAtTime(420, t + 0.95);
            osc.frequency.exponentialRampToValueAtTime(220, t + 1.85);
            f.type = 'lowpass'; f.frequency.setValueAtTime(950, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.18, t + 0.35);
            g.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
            osc.connect(f); f.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 1.95);
            return;
        }

        const notas = (moonId === "black" || moonId === "cold")
            ? [130.81, 155.56, 196.0]
            : [293.66, 440.0, 523.25];
        notas.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t + i * 0.12);
            g.gain.setValueAtTime(0.001, t + i * 0.12);
            g.gain.linearRampToValueAtTime(0.11, t + i * 0.12 + 0.1);
            g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 1.4);
            osc.connect(g); g.connect(bus);
            osc.start(t + i * 0.12); osc.stop(t + i * 0.12 + 1.45);
        });
    } catch (e) {}
}

// 🐆 SONS DA ONÇA (Prontos para conectar após a Claude terminar a IA da onça)
export function tocarSomOnca(evento = "cacando") {
    if (!sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';

        if (evento === "mordida") {
            osc.frequency.setValueAtTime(190, t);
            osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
            f.type = 'lowpass'; f.frequency.setValueAtTime(900, t);
            g.gain.setValueAtTime(0.01, t);
            g.gain.linearRampToValueAtTime(0.30, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
            osc.connect(f); f.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.17);
        } else {
            osc.frequency.setValueAtTime(evento === "dash" ? 160 : 120, t);
            osc.frequency.exponentialRampToValueAtTime(75, t + 0.42);
            f.type = 'lowpass'; f.frequency.setValueAtTime(650, t);
            g.gain.setValueAtTime(0.005, t);
            g.gain.linearRampToValueAtTime(0.24, t + 0.06);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
            osc.connect(f); f.connect(g); g.connect(bus);
            osc.start(t); osc.stop(t + 0.48);
        }
    } catch (e) {}
}

// 🌬️ DRONE AMBIENTE DE FUNDO (Dia/Noite - gerenciado por music.js)
let droneNode = null, droneGain = null, droneFilter = null, droneLfo = null, droneLfoGain = null;
let dronePadOsc = null, dronePadGain = null;

export function iniciarDroneAmbiente(modo = "day") {
    if (!musicAtivo()) return;
    const { ctx, bus } = getMusicBus();
    try {
        pararDroneAmbiente();
        const t = ctx.currentTime;

        droneNode = ctx.createBufferSource();
        droneNode.buffer = getNoiseBuffer(ctx);
        droneNode.loop = true;

        droneFilter = ctx.createBiquadFilter();
        droneFilter.type = modo === "night" ? 'lowpass' : 'bandpass';
        droneFilter.frequency.setValueAtTime(modo === "night" ? 230 : 440, t);
        if (modo !== "night") droneFilter.Q.setValueAtTime(0.9, t);

        droneLfo = ctx.createOscillator();
        droneLfo.type = 'sine';
        droneLfo.frequency.setValueAtTime(0.11, t);
        droneLfoGain = ctx.createGain();
        droneLfoGain.gain.setValueAtTime(modo === "night" ? 65 : 130, t);
        droneLfo.connect(droneLfoGain);
        droneLfoGain.connect(droneFilter.frequency);

        droneGain = ctx.createGain();
        droneGain.gain.setValueAtTime(0.0001, t);
        droneGain.gain.linearRampToValueAtTime(modo === "night" ? 0.045 : 0.032, t + 2.2);

        droneNode.connect(droneFilter);
        droneFilter.connect(droneGain);
        droneGain.connect(bus);
        droneNode.start(t);
        droneLfo.start(t);

        if (modo === "night") {
            dronePadOsc = ctx.createOscillator();
            dronePadOsc.type = 'sine';
            dronePadOsc.frequency.setValueAtTime(73.42, t); // D2 suave
            dronePadGain = ctx.createGain();
            dronePadGain.gain.setValueAtTime(0.0001, t);
            dronePadGain.gain.linearRampToValueAtTime(0.022, t + 2.5);
            dronePadOsc.connect(dronePadGain);
            dronePadGain.connect(bus);
            dronePadOsc.start(t);
        }
    } catch (e) {}
}

export function pararDroneAmbiente() {
    const n = droneNode, g = droneGain, f = droneFilter, l = droneLfo, lg = droneLfoGain, p = dronePadOsc, pg = dronePadGain;
    droneNode = null; droneGain = null; droneFilter = null; droneLfo = null; droneLfoGain = null;
    dronePadOsc = null; dronePadGain = null;
    if (!n && !p) return;
    try {
        if (ctxAudio && ctxAudio.state === 'running') {
            const t = ctxAudio.currentTime;
            if (g) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.linearRampToValueAtTime(0.0001, t + 1.2); }
            if (pg) { pg.gain.cancelScheduledValues(t); pg.gain.setValueAtTime(Math.max(0.0001, pg.gain.value), t); pg.gain.linearRampToValueAtTime(0.0001, t + 1.2); }
        }
    } catch (e) {}
    setTimeout(() => {
        try { n?.stop(); n?.disconnect(); } catch (e) {}
        try { l?.stop(); l?.disconnect(); } catch (e) {}
        try { p?.stop(); p?.disconnect(); } catch (e) {}
        try { f?.disconnect(); g?.disconnect(); lg?.disconnect(); pg?.disconnect(); } catch (e) {}
    }, 1300);
}

// 🦗 GRILOS
export function tocarCantoDeGrilo() {
    if (!sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
    try {
        const tempo = ctx.currentTime;
        const duracaoBurst = 1.0 + Math.random() * 0.8;
        const freqBase = 4100 + Math.random() * 600;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqBase, tempo);

        const filtro = ctx.createBiquadFilter();
        filtro.type = 'bandpass';
        filtro.frequency.setValueAtTime(freqBase, tempo);
        filtro.Q.setValueAtTime(12, tempo);

        const ganhoBurst = ctx.createGain();
        ganhoBurst.gain.setValueAtTime(0, tempo);
        ganhoBurst.gain.linearRampToValueAtTime(0.014, tempo + 0.1);
        ganhoBurst.gain.setValueAtTime(0.014, tempo + duracaoBurst - 0.1);
        ganhoBurst.gain.linearRampToValueAtTime(0, tempo + duracaoBurst);

        const modulador = ctx.createOscillator();
        modulador.type = 'sawtooth';
        modulador.frequency.setValueAtTime(32 + Math.random() * 12, tempo);

        const ganhoMod = ctx.createGain();
        ganhoMod.gain.setValueAtTime(0.5, tempo);

        const ganhoPulso = ctx.createGain();
        ganhoPulso.gain.setValueAtTime(0.5, tempo);

        modulador.connect(ganhoMod);
        ganhoMod.connect(ganhoPulso.gain);

        osc.connect(filtro);
        filtro.connect(ganhoPulso);
        ganhoPulso.connect(ganhoBurst);
        ganhoBurst.connect(bus);

        osc.start(tempo);
        modulador.start(tempo);
        osc.stop(tempo + duracaoBurst);
        modulador.stop(tempo + duracaoBurst);
    } catch (e) {}
}

// 🐦 PÁSSAROS
export function tocarPioPassaro() {
    if (!sfxAtivo()) return;
    const { ctx, bus } = getSfxBus();
    try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const ganho = ctx.createGain();
        const filtro = ctx.createBiquadFilter();

        osc.type = 'sine';
        const baseFreq = 2600 + Math.random() * 600;
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.linearRampToValueAtTime(baseFreq + 450, t + 0.06);
        osc.frequency.exponentialRampToValueAtTime(baseFreq - 300, t + 0.16);

        filtro.type = 'lowpass';
        filtro.frequency.setValueAtTime(3200, t);

        ganho.gain.setValueAtTime(0.0001, t);
        ganho.gain.linearRampToValueAtTime(0.025, t + 0.03);
        ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);

        osc.connect(filtro);
        filtro.connect(ganho);
        ganho.connect(bus);

        osc.start(t);
        osc.stop(t + 0.18);
    } catch (e) {}
}

// 🥁 INSTRUMENTOS PROCEDURAIS (MÚSICAS DO DIA, NOITE E ONÇA)
export function tocarTambor(freq, vol = 0.25, musicEnabled = true) {
    if (!musicEnabled || !musicAtivo()) return;
    const { ctx, bus } = getMusicBus();
    try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const ganho = ctx.createGain();

        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(35, t + 0.16);

        ganho.gain.setValueAtTime(vol, t);
        ganho.gain.exponentialRampToValueAtTime(0.001, t + 0.20);

        osc.connect(ganho);
        ganho.connect(bus);
        osc.start(t);
        osc.stop(t + 0.21);
    } catch (e) {}
}

export function tocarInstrumento(tipo, freq, vol, duracao, musicEnabled = true, corteFiltro = 1400) {
    if (!musicEnabled || !musicAtivo()) return;
    const { ctx, bus } = getMusicBus();
    try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const ganho = ctx.createGain();
        const filtro = ctx.createBiquadFilter();

        if (tipo === 'kalimba') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            filtro.type = 'lowpass';
            filtro.frequency.setValueAtTime(corteFiltro || 2000, t);

            ganho.gain.setValueAtTime(0.001, t);
            ganho.gain.linearRampToValueAtTime(vol, t + 0.018);
            ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);

            // Harmônico agudo curto de madeira/lâmina
            const harm = ctx.createOscillator();
            const hg = ctx.createGain();
            harm.type = 'sine';
            harm.frequency.setValueAtTime(freq * 2, t);
            hg.gain.setValueAtTime(0.001, t);
            hg.gain.linearRampToValueAtTime(vol * 0.28, t + 0.01);
            hg.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.22, duracao * 0.45));
            harm.connect(hg); hg.connect(bus);
            harm.start(t); harm.stop(t + Math.min(0.25, duracao));

        } else if (tipo === 'violoncelo') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, t);
            filtro.type = 'lowpass';
            filtro.frequency.setValueAtTime(corteFiltro || 650, t);

            ganho.gain.setValueAtTime(0.0001, t);
            ganho.gain.linearRampToValueAtTime(vol, t + 0.30);
            ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);

        } else if (tipo === 'violao') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            filtro.type = 'lowpass';
            filtro.frequency.setValueAtTime(Math.max(900, corteFiltro || 1800), t);
            filtro.frequency.exponentialRampToValueAtTime(520, t + duracao);

            ganho.gain.setValueAtTime(0.001, t);
            ganho.gain.linearRampToValueAtTime(vol, t + 0.022);
            ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);

        } else if (tipo === 'triangle' || tipo === 'sine') {
            osc.type = tipo;
            osc.frequency.setValueAtTime(freq, t);
            filtro.type = 'lowpass';
            filtro.frequency.setValueAtTime(corteFiltro || 1400, t);

            const atk = Math.min(0.08, duracao * 0.15);
            ganho.gain.setValueAtTime(0.0005, t);
            ganho.gain.linearRampToValueAtTime(vol, t + atk);
            ganho.gain.exponentialRampToValueAtTime(0.0008, t + duracao);

        } else {
            // 'sawtooth' (ritmo tenso da onça) usando freq real com lowpass controlado
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, t);
            filtro.type = 'lowpass';
            filtro.frequency.setValueAtTime(corteFiltro || 800, t);

            ganho.gain.setValueAtTime(0.001, t);
            ganho.gain.linearRampToValueAtTime(vol, t + 0.012);
            ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);
        }

        osc.connect(filtro);
        filtro.connect(ganho);
        ganho.connect(bus);

        osc.start(t);
        osc.stop(t + duracao + 0.06);
    } catch (e) {}
}

export function tocarNotaMelodia(freq, vol = 0.20, duracao = 1.2, tipo = 'triangle', corteFiltro = 1400, musicEnabled = true) {
    tocarInstrumento(tipo, freq, vol, duracao, musicEnabled, corteFiltro);
}