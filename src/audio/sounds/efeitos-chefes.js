// Chefes de lava e da Lua de Sangue
import { isLowPerf } from '../../core/state.js';
import { LIMITE_SOM_MS, SFX } from './registro.js';
import { rnd } from './nucleo.js';
import { glide, pancada, rosnar, ruido, tom } from './sintese.js';
import { SONS } from './catalogo.js';
import { tocarSom } from './tocar.js';

// ═════════════════════ CHEFES ═════════════════════
// Bolhas de magma estourando (usadas em vários sons do chefe de lava)
function bolhasLava(ctx, t, dur, qtd, vol) {
    const lim = isLowPerf ? Math.min(qtd, 5) : qtd;
    for (let i = 0; i < lim; i++) {
        const a = t + Math.random() * dur, f = rnd(70, 190);
        tom(ctx, { t: a, f0: f, f1: f * rnd(2, 3.2), glide: 0.08, dur: 0.1, vol: vol * rnd(0.5, 1.1), atk: 0.012, rev: 0.1 });
        if (!isLowPerf || (i & 1) === 0) {
            ruido(ctx, { t: a + 0.07, dur: 0.05, vol: vol * 0.6, atk: 0.002, filtro: { tipo: 'lowpass', f: rnd(600, 1500) } });
        }
    }
}
const chiado = (ctx, t, dur, vol, f = 5200) =>
    ruido(ctx, { t, branco: true, dur, vol, atk: Math.min(0.08, dur * 0.2), rev: 0.2, filtro: { tipo: 'bandpass', f, f1: f * 0.55, q: 0.8 } });

// 🌋 LAVA: chegada junto do raio: chão rachando, erupção e urro
SFX["BOSS_LAVA_CHEGADA"] = (ctx, t) => {
    for (let i = 0; i < 8; i++) ruido(ctx, { t: t + Math.random() * 0.7, branco: true, dur: 0.025, vol: 0.24 * rnd(0.45, 1), atk: 0.001, rev: 0.25, filtro: { tipo: 'bandpass', f: rnd(500, 2600), q: 2 } });
    ruido(ctx, { t, dur: 1.2, vol: 0.28, atk: 0.8, filtro: { tipo: 'lowpass', f: 90, f1: 400 } });
    pancada(ctx, t + 0.75, 0.75, 120);
    ruido(ctx, { t: t + 0.75, dur: 1.7, vol: 0.45, atk: 0.03, rel: 0.7, rev: 0.4, filtro: { tipo: 'lowpass', f: 2600, f1: 180 } });
    chiado(ctx, t + 0.8, 1.9, 0.13);
    bolhasLava(ctx, t + 0.9, 1.8, 10, 0.1);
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
    bolhasLava(ctx, t, 1.4, 6, 0.085);
    for (let i = 0; i < 8; i++) ruido(ctx, { t: t + 1.5 + Math.random() * 0.9, branco: true, dur: 0.02, vol: 0.2 * rnd(0.45, 1), atk: 0.001, rev: 0.3, filtro: { tipo: 'bandpass', f: rnd(900, 3800), q: 3 } });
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
