// Loops ambiente (fogo, rio, lava, abelhas, cabana, frio)
import {
    LARGURA_PAN,
    atualizarFiltroCabanaMusica,
    cabinMusicBus,
    ctxAudio,
    getAudioContext,
    getNoiseBuffer,
    getWhiteBuffer,
    musicAtivo,
    rnd,
    setMusicDestino,
    sfxAtivo
} from './nucleo.js';
import { fonteLoop, lfoLoop, pararLoop, retomarLoop } from './loops.js';
import { ruido, saida, tom } from './sintese.js';
import { tocarInstrumento } from './instrumentos.js';
import { tocarSom } from './tocar.js';
import { SONS } from './catalogo.js';

const panDeDx = (dx, peso = 0.8) => Math.max(-1, Math.min(1, (Number(dx) || 0) / LARGURA_PAN)) * peso;

function estaloFogo(ctx, t, { fMin, fMax, f1, dur = 0.025, volTom, volRuido, fRuidoMax = 5000, panTom = 0, panRuido = 0, rev = 0 }) {
    tom(ctx, { t, tipo: 'triangle', f0: rnd(fMin, fMax), f1, dur, vol: volTom, atk: 0.001, pan: panTom, rev });
    ruido(ctx, { t, branco: true, dur: 0.02, vol: volRuido, pan: panRuido, filtro: { tipo: 'bandpass', f: rnd(2500, fRuidoMax), q: 1 } });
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
        const pan = panDeDx(dx);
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

// 🔥 FOGUEIRA CREPITANDO POR PROXIMIDADE
let fireNode = null, fireGain = null, fireFilter = null;
let fireNode2 = null, fireGain2 = null, fireFilter2 = null;
let fireParando = false, fireToken = 0, firePopAt = 0, fireFiltAt = 0, firePan = null;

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
        const agoraF = Date.now();
        if (agoraF > fireFiltAt) {
            fireFiltAt = agoraF + 90;
            fireFilter.frequency.setTargetAtTime(560 + Math.random() * 380, t, 0.08);
        }
        firePan.pan.setTargetAtTime(panDeDx(dx), t, 0.1);

        // Estalos de madeira queimando (baseado em tempo real, independente do FPS)
        if (agoraF > firePopAt) {
            firePopAt = agoraF + rnd(180, 650);
            estaloFogo(ctx, t, { fMin: 1400, fMax: 3200, f1: 500, dur: 0.028, volTom: 0.05 * intensidade, volRuido: 0.05 * intensidade, panTom: rnd(-0.3, 0.3) });
        }
    } catch (e) {}
}

// 🌊 RIO / ONDAS POR PROXIMIDADE (igual à fogueira)
// Chame todo frame: atualizarSomRio(true, distanciaAteAAguaMaisPerto, dxOpcional)
let rio = null, rioMarolaAt = 0, rioParamAt = 0;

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
        const agora = Date.now();
        const panRio = panDeDx(dx);
        if (agora >= rioParamAt) {
            rioParamAt = agora + 80;
            rio.corpo.gain.setTargetAtTime(0.075 * I, t, 0.15);
            rio.corr.gain.setTargetAtTime(0.03 * I, t, 0.15);
            rio.lfoCorr.gain.setTargetAtTime(0.015 * I, t, 0.15);
            rio.onda.gain.setTargetAtTime(0.03 * I, t, 0.15);
            rio.lfoOnda.gain.setTargetAtTime(0.03 * I, t, 0.15);
            rio.pan.pan.setTargetAtTime(panRio, t, 0.1);
        }

        // marolas ocasionais batendo na margem
        if (agora > rioMarolaAt) {
            rioMarolaAt = agora + rnd(1800, 4200);
            ruido(ctx, { t, dur: 1.2, vol: 0.06 * I, atk: 0.45, rev: 0.2, pan: panRio, filtro: { tipo: 'bandpass', f: 700, f1: 1500, q: 0.8 } });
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
            estaloFogo(ctx, t, { fMin: 1500, fMax: 3000, f1: 600, volTom: 0.03, volRuido: 0.03 });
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
        abelhas.pan.pan.setTargetAtTime(panDeDx(dx, 0.85), t, 0.1);
    } catch (e) {}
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
        const pan = panDeDx(dx);
        arbustoFogo.pan.pan.setTargetAtTime(pan, t, 0.1);

        // estalinhos suaves de galhos e folhas secas
        const agora = Date.now();
        if (agora > arbustoPopAt) {
            arbustoPopAt = agora + rnd(110, 420);
            const panEstalo = Math.max(-1, Math.min(1, pan + rnd(-0.15, 0.15)));
            estaloFogo(ctx, t, { fMin: 1100, fMax: 3000, f1: 480, volTom: 0.04 * I, volRuido: 0.035 * I, fRuidoMax: 5200, panTom: panEstalo, panRuido: pan });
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
    else if (cabProx < t - 0.5) cabProx = t + 0.15; // evita rajada de notas acumuladas ao voltar para a aba
    let guarda = 0;
    while (cabProx < t + 0.5 && guarda++ < 4) {
        const prog = CAB_PROGS[cabProg % CAB_PROGS.length];
        const pat = CAB_PADROES[(cabProg + (cabProg / CAB_PROGS.length | 0)) % CAB_PADROES.length];
        const ac = prog.acordes[cabAc];
        const sp = 60 / prog.bpm / 2;
        for (let k = 0; k < pat.length; k++) {
            const cod = pat[k];
            if (!cod) continue;
            tocarInstrumento('violao', mtofS(ac.r + cabOff(cod, ac.T)), k % 4 === 0 ? 0.1 : 0.068, sp * 3.6, true, 1500, cabProx + k * sp);
        }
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
    atualizarFiltroCabanaMusica(ativo);
    // lareira (canal de efeitos)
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
                estaloFogo(ctx, t, { fMin: 900, fMax: 2200, f1: 420, dur: 0.03, volTom: 0.035, volRuido: 0.03, fRuidoMax: 4200, panTom: rnd(-0.3, 0.3), rev: 0.1 });
            }
        } catch (e) {}
    }
    // violao (roteado para cabinMusicBus para nao ser abafado pelo filtro externo)
    if (ativo && musicAtivo()) {
        try {
            const ctx = getAudioContext();
            const destinoAnterior = setMusicDestino(cabinMusicBus);
            try { agendarCabana(ctx); } finally { setMusicDestino(destinoAnterior); }
        } catch (e) {}
    } else {
        cabProx = 0;
    }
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
