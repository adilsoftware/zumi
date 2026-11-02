// 🎛️ MOTOR DE ÁUDIO NATIVO E SINTETIZADORES (WEB AUDIO API)

let ctxAudio = null;

// Garante que o contexto exista e seja destravado no primeiro clique/toque do jogador
export function getAudioContext() {
    if (!ctxAudio) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        ctxAudio = new AudioContext();
    }
    if (ctxAudio.state === 'suspended') {
        ctxAudio.resume();
    }
    return ctxAudio;
}

export const SONS = {
    arco: null, swing: null, fruta: null, madeira: null, picareta: null,
    pedraQuebra: null, peixe: null, arvoreCaiu: null, agua: null,
    compra: "SINTETIZADOR_COMPRA",
    selecionar: "SINTETIZADOR_SELECIONAR",
    erro: "SINTETIZADOR_ERRO",
    fogueira_colocar: "SINTETIZADOR_FOGUEIRA_COLOCAR",
    quebra_estrutura: "SINTETIZADOR_QUEBRA_ESTRUTURA",
    ferramenta_fraca: "SINTETIZADOR_FERRAMENTA_FRACA",
    agua_anzol: "SINTETIZADOR_AGUA_ANZOL",
    musica_noite_liga: "MUSICA_NOITE_LIGA",
    musica_noite_desliga: "MUSICA_NOITE_DESLIGA"
};

export function tocarSom(som) {
    const ctx = getAudioContext();

    if (som === "SINTETIZADOR_COMPRA") {
        try {
            const tempo = ctx.currentTime;
            const osc = ctx.createOscillator();
            const ganho = ctx.createGain();
            const filtro = ctx.createBiquadFilter();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(320, tempo);
            osc.frequency.exponentialRampToValueAtTime(110, tempo + 0.08);

            filtro.type = 'lowpass';
            filtro.frequency.setValueAtTime(800, tempo);

            ganho.gain.setValueAtTime(0.01, tempo);
            ganho.gain.linearRampToValueAtTime(0.35, tempo + 0.01);
            ganho.gain.exponentialRampToValueAtTime(0.001, tempo + 0.09);

            osc.connect(filtro);
            filtro.connect(ganho);
            ganho.connect(ctx.destination);

            osc.start(tempo);
            osc.stop(tempo + 0.09);
        } catch (e) {}
        return;
    }

    if (som === "SINTETIZADOR_SELECIONAR") {
        try {
            const tempo = ctx.currentTime;
            const osc = ctx.createOscillator();
            const ganho = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, tempo);
            osc.frequency.exponentialRampToValueAtTime(400, tempo + 0.025);

            ganho.gain.setValueAtTime(0.01, tempo);
            ganho.gain.linearRampToValueAtTime(0.08, tempo + 0.005);
            ganho.gain.exponentialRampToValueAtTime(0.001, tempo + 0.03);

            osc.connect(ganho);
            ganho.connect(ctx.destination);
            osc.start(tempo);
            osc.stop(tempo + 0.03);
        } catch (e) {}
        return;
    }

    if (som === "SINTETIZADOR_QUEBRA_ESTRUTURA") {
        try {
            const tempo = ctx.currentTime;
            const oscBaque = ctx.createOscillator();
            const ganhoBaque = ctx.createGain();
            oscBaque.type = 'sawtooth';
            oscBaque.frequency.setValueAtTime(240, tempo);
            oscBaque.frequency.exponentialRampToValueAtTime(55, tempo + 0.28);
            ganhoBaque.gain.setValueAtTime(0.01, tempo);
            ganhoBaque.gain.linearRampToValueAtTime(0.45, tempo + 0.02);
            ganhoBaque.gain.exponentialRampToValueAtTime(0.001, tempo + 0.3);
            oscBaque.connect(ganhoBaque);
            ganhoBaque.connect(ctx.destination);
            oscBaque.start(tempo);
            oscBaque.stop(tempo + 0.32);

            [0, 0.05, 0.11].forEach((atraso, i) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(900 - i * 220, tempo + atraso);
                osc.frequency.exponentialRampToValueAtTime(300, tempo + atraso + 0.04);
                g.gain.setValueAtTime(0.25, tempo + atraso);
                g.gain.exponentialRampToValueAtTime(0.001, tempo + atraso + 0.05);
                osc.connect(g);
                g.connect(ctx.destination);
                osc.start(tempo + atraso);
                osc.stop(tempo + atraso + 0.06);
            });
        } catch (e) {}
        return;
    }

    if (som === "SINTETIZADOR_FERRAMENTA_FRACA") {
        try {
            const tempo = ctx.currentTime;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(2200, tempo);
            osc.frequency.exponentialRampToValueAtTime(1300, tempo + 0.09);
            g.gain.setValueAtTime(0.4, tempo);
            g.gain.exponentialRampToValueAtTime(0.001, tempo + 0.12);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(tempo);
            osc.stop(tempo + 0.13);

            const osc2 = ctx.createOscillator();
            const g2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(160, tempo);
            g2.gain.setValueAtTime(0.35, tempo);
            g2.gain.exponentialRampToValueAtTime(0.001, tempo + 0.07);
            osc2.connect(g2);
            g2.connect(ctx.destination);
            osc2.start(tempo);
            osc2.stop(tempo + 0.08);
        } catch (e) {}
        return;
    }

    if (som === "SINTETIZADOR_FOGUEIRA_COLOCAR") {
        try {
            const tempo = ctx.currentTime;
            const oscBaque = ctx.createOscillator();
            const ganhoBaque = ctx.createGain();
            oscBaque.type = 'triangle';
            oscBaque.frequency.setValueAtTime(220, tempo); 
            oscBaque.frequency.exponentialRampToValueAtTime(80, tempo + 0.1);
            ganhoBaque.gain.setValueAtTime(0.01, tempo);
            ganhoBaque.gain.linearRampToValueAtTime(0.8, tempo + 0.02);
            ganhoBaque.gain.exponentialRampToValueAtTime(0.001, tempo + 0.15);
            oscBaque.connect(ganhoBaque);
            ganhoBaque.connect(ctx.destination);

            const oscEstalo = ctx.createOscillator();
            const ganhoEstalo = ctx.createGain();
            oscEstalo.type = 'sine';
            oscEstalo.frequency.setValueAtTime(1400, tempo);
            oscEstalo.frequency.exponentialRampToValueAtTime(600, tempo + 0.05);
            ganhoEstalo.gain.setValueAtTime(0.01, tempo);
            ganhoEstalo.gain.linearRampToValueAtTime(0.5, tempo + 0.01);
            ganhoEstalo.gain.exponentialRampToValueAtTime(0.001, tempo + 0.05);
            oscEstalo.connect(ganhoEstalo);
            ganhoEstalo.connect(ctx.destination);

            oscBaque.start(tempo);
            oscBaque.stop(tempo + 0.15);
            oscEstalo.start(tempo);
            oscEstalo.stop(tempo + 0.05);
        } catch (e) {}
        return;
    }

    if (som === "SINTETIZADOR_AGUA_ANZOL") {
        try {
            const tempo = ctx.currentTime;
            const dur = 0.22;
            const bufSize = ctx.sampleRate * dur;
            const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
            const out = noiseBuf.getChannelData(0);
            for (let i = 0; i < bufSize; i++) out[i] = Math.random() * 2 - 1;

            const noiseSrc = ctx.createBufferSource();
            noiseSrc.buffer = noiseBuf;

            const noiseFilter = ctx.createBiquadFilter();
            noiseFilter.type = 'bandpass';
            noiseFilter.frequency.setValueAtTime(950, tempo);
            noiseFilter.frequency.exponentialRampToValueAtTime(450, tempo + dur);
            noiseFilter.Q.setValueAtTime(2.0, tempo);

            const noiseGain = ctx.createGain();
            noiseGain.gain.setValueAtTime(0.01, tempo);
            noiseGain.gain.linearRampToValueAtTime(0.35, tempo + 0.02);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, tempo + dur);

            noiseSrc.connect(noiseFilter);
            noiseFilter.connect(noiseGain);
            noiseGain.connect(ctx.destination);
            noiseSrc.start(tempo);
            noiseSrc.stop(tempo + dur);

            const osc = ctx.createOscillator();
            const ganho = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(240, tempo);
            osc.frequency.exponentialRampToValueAtTime(520, tempo + 0.06);

            ganho.gain.setValueAtTime(0.01, tempo);
            ganho.gain.linearRampToValueAtTime(0.2, tempo + 0.02);
            ganho.gain.exponentialRampToValueAtTime(0.001, tempo + 0.08);

            osc.connect(ganho);
            ganho.connect(ctx.destination);
            osc.start(tempo);
            osc.stop(tempo + 0.08);
        } catch (e) {}
        return;
    }

    if (som === "SINTETIZADOR_CORACAO") {
        try {
            const tempo = ctx.currentTime + 0.01;
            const batidas = [
                { atraso: 0, freqInicial: 110, freqFinal: 50, duracao: 0.15, volume: 1.5 },
                { atraso: 0.22, freqInicial: 120, freqFinal: 55, duracao: 0.12, volume: 1.2 }
            ];

            batidas.forEach((config) => {
                const osc = ctx.createOscillator();
                const ganho = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(config.freqInicial, tempo + config.atraso);
                osc.frequency.linearRampToValueAtTime(config.freqFinal, tempo + config.atraso + config.duracao);
                ganho.gain.setValueAtTime(0.01, tempo + config.atraso);
                ganho.gain.linearRampToValueAtTime(config.volume, tempo + config.atraso + 0.01); 
                ganho.gain.exponentialRampToValueAtTime(0.01, tempo + config.atraso + config.duracao);
                osc.connect(ganho);
                ganho.connect(ctx.destination);
                osc.start(tempo + config.atraso);
                osc.stop(tempo + config.atraso + config.duracao);
            });
        } catch (e) {}
        return;
    }

    if (som === "SINTETIZADOR_FOME") {
        try {
            const tempo = ctx.currentTime + 0.01;
            const duracao = 1.4; 
            const osc = ctx.createOscillator();
            const modulador = ctx.createOscillator();
            const ganhoMod = ctx.createGain();
            const filtro = ctx.createBiquadFilter();
            const ganhoFinal = ctx.createGain();
            
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(80, tempo);
            osc.frequency.linearRampToValueAtTime(50, tempo + duracao);
            
            modulador.type = 'sine';
            modulador.frequency.setValueAtTime(16, tempo);
            ganhoMod.gain.setValueAtTime(120, tempo);
            modulador.connect(ganhoMod);
            ganhoMod.connect(filtro.frequency);
            
            filtro.type = 'lowpass';
            filtro.frequency.setValueAtTime(140, tempo);
            
            ganhoFinal.gain.setValueAtTime(0.01, tempo);
            ganhoFinal.gain.linearRampToValueAtTime(1.6, tempo + 0.2); 
            ganhoFinal.gain.exponentialRampToValueAtTime(0.01, tempo + duracao);
            
            osc.connect(filtro);
            filtro.connect(ganhoFinal);
            ganhoFinal.connect(ctx.destination);
            
            modulador.start(tempo);
            osc.start(tempo);
            modulador.stop(tempo + duracao);
            osc.stop(tempo + duracao);
        } catch (e) {}
        return;
    }
}

// 🌧️ CHUVA PROCEDURAL
let rainAudioNode = null, rainGainNode = null, rainFilterNode = null;
let rainStopping = false, rainStopToken = 0;

export function iniciarSomChuva() {
    const ctx = getAudioContext();
    if (rainAudioNode) {
        if (rainStopping) {
            rainStopToken++;
            rainStopping = false;
            try {
                const t = ctx.currentTime;
                rainGainNode.gain.cancelScheduledValues(t);
                rainGainNode.gain.setValueAtTime(Math.max(0.001, rainGainNode.gain.value), t);
                rainGainNode.gain.linearRampToValueAtTime(0.28, t + 1.0);
            } catch (e) {}
        }
        return;
    }

    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;

    rainAudioNode = ctx.createBufferSource();
    rainAudioNode.buffer = noiseBuffer;
    rainAudioNode.loop = true;

    rainFilterNode = ctx.createBiquadFilter();
    rainFilterNode.type = 'lowpass';
    rainFilterNode.frequency.setValueAtTime(950, ctx.currentTime);

    rainGainNode = ctx.createGain();
    rainGainNode.gain.setValueAtTime(0.001, ctx.currentTime);
    rainGainNode.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 1.5);
    
    rainAudioNode.connect(rainFilterNode);
    rainFilterNode.connect(rainGainNode);
    rainGainNode.connect(ctx.destination);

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
        gain.gain.linearRampToValueAtTime(0.001, t + 2.0);
    } catch (e) {}

    setTimeout(() => {
        if (meuToken !== rainStopToken) return;
        limparNosChuva(src, gain, filt);
        rainStopping = false;
    }, 2100);
}

// ⚡ TROVÃO PROCEDURAL
export function tocarSomTrovao(musicEnabled = true) {
    if (!musicEnabled) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        const dur = 3.6;
        const bufSize = ctx.sampleRate * dur;
        const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const out = noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;

        for (let i = 0; i < bufSize; i++) {
            let white = Math.random() * 2 - 1;
            b0 = 0.99 * b0 + white * 0.05;
            b1 = 0.96 * b1 + white * 0.11;
            b2 = 0.86 * b2 + white * 0.25;
            out[i] = (b0 + b1 + b2) * 0.9;
        }

        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = noiseBuf;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, t);
        filter.frequency.exponentialRampToValueAtTime(140, t + 0.4);
        filter.frequency.exponentialRampToValueAtTime(65, t + dur);
        filter.Q.setValueAtTime(2.5, t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(1.4, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.4, t + 0.25);
        gain.gain.linearRampToValueAtTime(0.85, t + 0.55);
        gain.gain.linearRampToValueAtTime(0.35, t + 0.95);
        gain.gain.linearRampToValueAtTime(0.6, t + 1.4);
        gain.gain.linearRampToValueAtTime(0.2, t + 2.0);
        gain.gain.linearRampToValueAtTime(0.35, t + 2.5);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        noiseSrc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        noiseSrc.start(t);
        noiseSrc.stop(t + dur);
    } catch (e) {}
}

// 🦗 GRILOS
export function tocarCantoDeGrilo() {
    const ctx = getAudioContext();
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
    ganhoBurst.gain.linearRampToValueAtTime(0.012, tempo + 0.1); 
    ganhoBurst.gain.setValueAtTime(0.012, tempo + duracaoBurst - 0.1);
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
    ganhoBurst.connect(ctx.destination);

    osc.start(tempo);
    modulador.start(tempo);
    osc.stop(tempo + duracaoBurst);
    modulador.stop(tempo + duracaoBurst);
}

// 🐦 PÁSSAROS
export function tocarPioPassaro(musicEnabled = true) {
    if (!musicEnabled) return;
    const ctx = getAudioContext();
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
        ganho.gain.linearRampToValueAtTime(0.022, t + 0.03);
        ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);

        osc.connect(filtro);
        filtro.connect(ganho);
        ganho.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 0.18);
    } catch (e) {}
}

// 🥁 INSTRUMENTOS PROCEDURAIS (MÚSICAS DO DIA, NOITE E ONÇA)
export function tocarTambor(freq, vol = 0.25, musicEnabled = true) {
    if (!musicEnabled) return;
    const ctx = getAudioContext();
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();

    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.16);

    ganho.gain.setValueAtTime(vol, t);
    ganho.gain.exponentialRampToValueAtTime(0.001, t + 0.20);

    osc.connect(ganho);
    ganho.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
}

export function tocarInstrumento(tipo, freq, vol, duracao, musicEnabled = true) {
    if (!musicEnabled) return;
    const ctx = getAudioContext();
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();
    const filtro = ctx.createBiquadFilter();

    if (tipo === 'kalimba') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        filtro.type = 'lowpass';
        filtro.frequency.setValueAtTime(2000, t);

        ganho.gain.setValueAtTime(0.001, t);
        ganho.gain.linearRampToValueAtTime(vol, t + 0.02);
        ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);

    } else if (tipo === 'violoncelo') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        filtro.type = 'lowpass';
        filtro.frequency.setValueAtTime(650, t);

        ganho.gain.setValueAtTime(0.0001, t);
        ganho.gain.linearRampToValueAtTime(vol, t + 0.35);
        ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);

    } else if (tipo === 'violao') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        filtro.type = 'lowpass';
        filtro.frequency.setValueAtTime(1600, t);

        ganho.gain.setValueAtTime(0.001, t);
        ganho.gain.linearRampToValueAtTime(vol, t + 0.03);
        ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);

    } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * 1.5, t);
        filtro.type = 'bandpass';
        filtro.frequency.setValueAtTime(950, t);
        filtro.Q.setValueAtTime(4.0, t);

        ganho.gain.setValueAtTime(0.001, t);
        ganho.gain.linearRampToValueAtTime(vol * 1.6, t + 0.02);
        ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);
    }

    osc.connect(filtro);
    filtro.connect(ganho);
    ganho.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + duracao + 0.05);
}

export function tocarNotaMelodia(freq, vol = 0.20, duracao = 1.2, tipo = 'triangle', corteFiltro = 1400, musicEnabled = true) {
    tocarInstrumento(tipo, freq, vol, duracao, musicEnabled);
}