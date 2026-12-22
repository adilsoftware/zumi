// Efeitos de mundo (flechas, lápide, itens, onça, gelo)
import { isLowPerf } from '../../core/state.js';
import { LIMITE_SOM_MS, SFX } from './registro.js';
import { rosnar, ruido, sino, tom } from './sintese.js';
import { rnd } from './nucleo.js';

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
    const nGotas = isLowPerf ? 2 : 5;
    for (let i = 0; i < nGotas; i++) {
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
    const passoMin = isLowPerf ? 0.11 : 0.045;
    const passoMax = isLowPerf ? 0.18 : 0.09;
    for (let a = 0.12; a < 1.15; a += rnd(passoMin, passoMax)) {
        const forca = Math.sin(Math.PI * Math.min(1, a / 1.25));
        ruido(ctx, { t: t + a, dur: rnd(0.03, 0.07), vol: 0.2 * forca * rnd(0.4, 1.1), atk: 0.003, rate: rnd(0.5, 0.9), rev: 0.15, filtro: { tipo: 'bandpass', f: rnd(260, 1400), q: rnd(1.5, 4) } });
        if (Math.random() < 0.3) tom(ctx, { t: t + a, tipo: 'square', f0: rnd(55, 85), f1: 40, dur: 0.05, vol: 0.09 * forca, atk: 0.002, filtro: { tipo: 'lowpass', f: 240 } });
    }
    tom(ctx, { t: t + 1.25, f0: 80, f1: 30, glide: 0.25, dur: 0.45, vol: 0.55, atk: 0.004, rev: 0.35 });
    ruido(ctx, { t: t + 1.25, dur: 0.25, vol: 0.22, atk: 0.003, rev: 0.35, filtro: { tipo: 'lowpass', f: 600, f1: 130 } });
    const nPedras = isLowPerf ? 2 : 5;
    for (let i = 0; i < nPedras; i++) tom(ctx, { t: t + 1.3 + Math.random() * 0.35, tipo: 'triangle', f0: rnd(900, 2200), f1: 420, dur: 0.03, vol: 0.035, atk: 0.001, rev: 0.3 });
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
    const nFolhas = isLowPerf ? 3 : 9;
    for (let i = 0; i < nFolhas; i++) {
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

// 🌙 Música noturna LIGANDO: pad escuro que cresce, três sinos descendo e um sopro frio (Lá menor)
SFX["MUSICA_NOITE_LIGA"] = (ctx, t) => {
    const c = 'music';
    [110, 164.81, 261.63].forEach((f, i) => {
        tom(ctx, { t, canal: c, tipo: 'triangle', f0: f, dur: 2.8, vol: 0.06 - i * 0.012, atk: 0.9, rel: 1.3, rev: 0.45, filtro: { tipo: 'lowpass', f: 900 } });
    });
    [659.25, 523.25, 440].forEach((f, i) => sino(ctx, t + 0.25 + i * 0.32, f, 0.07, 1.8, 0.55, c));
    ruido(ctx, { t, canal: c, dur: 2.4, vol: 0.02, atk: 1.0, rel: 1.0, rev: 0.4, filtro: { tipo: 'bandpass', f: 900, f1: 380, q: 2 } });
};

// 🌅 Música noturna DESLIGANDO: arpejo subindo e acorde que se abre (Ré maior)
SFX["MUSICA_NOITE_DESLIGA"] = (ctx, t) => {
    const c = 'music';
    [146.83, 220, 369.99].forEach((f, i) => {
        tom(ctx, { t, canal: c, tipo: 'triangle', f0: f, dur: 2.2, vol: 0.055 - i * 0.01, atk: 0.5, rel: 1.1, rev: 0.4, filtro: { tipo: 'lowpass', f: 700, f1: 2400 } });
    });
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => sino(ctx, t + 0.15 + i * 0.13, f, 0.065, 1.3, 0.45, c));
};
LIMITE_SOM_MS["MUSICA_NOITE_LIGA"] = 2500;
LIMITE_SOM_MS["MUSICA_NOITE_DESLIGA"] = 2500;
