// Explosões, zumbis, onça e flechas
import { isLowPerf } from '../../core/state.js';
import { calcularPosicional, comPosicao, getAudioContext, rnd, sfxAtivo } from './nucleo.js';
import { livre, rosnar, ruido, tom } from './sintese.js';
import { tocarSom } from './tocar.js';
import { SFX } from './registro.js';
import { SONS } from './catalogo.js';

const POS_NEUTRA = { vol: 1, pan: 0, lp: 0 };

// 💣 PAVIO & EXPLOSÃO PRÓPRIA DO ZUMBI BOMBER
let ultimoPavioAt = 0;
// x, y opcionais: posição da bomba (posicional). Sem x/y mantém o comportamento por fatorDist.
export function tocarSomPavio(progresso = 0, fatorDist = 1, x, y) {
    if (!sfxAtivo()) return;
    const agora = Date.now();
    if (agora - ultimoPavioAt < 70) return;
    ultimoPavioAt = agora;
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 800) : POS_NEUTRA;
    if (!pos || pos.vol < 0.015) return;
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
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 1500) : POS_NEUTRA;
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
        const qtdDetritos = isLowPerf ? 2 : 6;
        for (let i = 0; i < qtdDetritos; i++) {
            tom(ctx, { t: t + 0.12 + Math.random() * 0.5, tipo: 'triangle', f0: rnd(900, 2600), f1: rnd(300, 600), dur: 0.05, vol: 0.05, rev: 0.2 });
        }
        if (isToxic) {
            ruido(ctx, { t: t + 0.05, branco: true, dur: 0.9, vol: 0.26, atk: 0.1, rev: 0.25, filtro: { tipo: 'bandpass', f: 2100, f1: 800, q: 2 } });
            const qtdBolhas = isLowPerf ? 3 : 7;
            for (let i = 0; i < qtdBolhas; i++) {
                tom(ctx, { t: t + 0.2 + Math.random() * 0.6, f0: rnd(300, 500), f1: rnd(600, 900), dur: 0.07, vol: 0.06, rev: 0.2 });
            }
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

// 🐆 SONS DA ONÇA
// x, y opcionais: posição da onça (posicional)
export function tocarSomOnca(evento = "cacando", x, y) {
    if (!sfxAtivo()) return;
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 1100) : POS_NEUTRA;
    if (!pos || pos.vol < 0.015) return;
    const ctx = getAudioContext();
    comPosicao(pos, () => oncaInterna(ctx, evento));
    // eventos aceitos: cacando, mordida, dash, rugido, mordida_comer, rosnado_arbusto
}

const ONCA_RUGIDOS = [
    { f0: 135, f1: 70, fR: 105, pulso: 31, corte: 1900 },
    { f0: 148, f1: 78, fR: 114, pulso: 34, corte: 2100 },
    { f0: 122, f1: 62, fR: 94,  pulso: 27, corte: 1650 },
    { f0: 142, f1: 66, fR: 100, pulso: 29, corte: 1800 },
    { f0: 128, f1: 74, fR: 108, pulso: 33, corte: 1950 }
];

function oncaInterna(ctx, evento) {
    try {
        const t = ctx.currentTime + 0.005;
        if (evento === "mordida_comer") {
            if (livre('oncaComer', 1300)) SFX["SINTETIZADOR_ONCA_COMER"](ctx, t);
        } else if (evento === "rosnado_arbusto") {
            if (livre('oncaArbusto', 1600)) SFX["SINTETIZADOR_ONCA_ROSNADO_ARBUSTO"](ctx, t);
        } else if (evento === "rugido_pantera") {
            if (livre('panteraRugido', 950)) SFX["FAUNA_PANTERA_RUGIDO"](ctx, t);
        } else if (evento === "garra_pantera") {
            if (livre('panteraGarra', 180)) SFX["FAUNA_PANTERA_GARRA"](ctx, t);
        } else if (evento === "rugido_sabre") {
            if (livre('sabreRugido', 950)) SFX["FAUNA_SABRE_RUGIDO"](ctx, t);
        } else if (evento === "mordida") {
            tom(ctx, { t, tipo: 'sawtooth', f0: 190, f1: 65, dur: 0.17, vol: 0.3, atk: 0.008, filtro: { tipo: 'lowpass', f: 900 } });
            tom(ctx, { t, f0: 120, f1: 48, dur: 0.14, vol: 0.4, atk: 0.003 });
            ruido(ctx, { t, branco: true, dur: 0.12, vol: 0.22, atk: 0.003, filtro: { tipo: 'bandpass', f: 1800, f1: 600, q: 1 } });
        } else if (evento === "dash") {
            ruido(ctx, { t, dur: 0.4, vol: 0.22, atk: 0.12, filtro: { tipo: 'bandpass', f: 300, f1: 1400, q: 1 } });
            tom(ctx, { t, tipo: 'sawtooth', f0: 160, f1: 75, dur: 0.44, vol: 0.22, atk: 0.06, vib: { f: 24, p: 12 }, filtro: { tipo: 'lowpass', f: 650 } });
        } else if (evento === "rugido") {
            const v = ONCA_RUGIDOS[(Math.random() * ONCA_RUGIDOS.length) | 0];
            tom(ctx, { t, tipo: 'sawtooth', f0: v.f0, f1: v.f1, dur: 0.9, vol: 0.28, atk: 0.1, rel: 0.4, vib: { f: 26, p: 20 }, rev: 0.3, filtro: { tipo: 'lowpass', f: 800, f1: 400 } });
            tom(ctx, { t, tipo: 'square', f0: v.f0 * 0.5, f1: v.f1 * 0.65, dur: 0.9, vol: 0.12, atk: 0.1, filtro: { tipo: 'lowpass', f: 300 } });
            ruido(ctx, { t, dur: 0.9, vol: 0.12, atk: 0.15, rev: 0.3, filtro: { tipo: 'bandpass', f: 500, q: 1 } });
            rosnar(ctx, t, { dur: 1.0, f: v.fR, vol: 0.28, corte: v.corte, pulso: v.pulso, rev: 0.35 });
        } else {
            const fBase = rnd(82, 102);
            tom(ctx, { t, tipo: 'sawtooth', f0: fBase * 1.25, f1: fBase * 0.85, dur: 0.55, vol: 0.22, atk: 0.08, rel: 0.2, vib: { f: 26, p: 18 }, filtro: { tipo: 'lowpass', f: 700 } });
            ruido(ctx, { t, dur: 0.5, vol: 0.08, atk: 0.1, filtro: { tipo: 'bandpass', f: 400, q: 1 } });
            rosnar(ctx, t, { dur: 0.7, f: fBase, vol: 0.2, corte: 1100, pulso: 28 });
        }
    } catch (e) {}
}

// 🏹 FLECHA ACERTOU: alvo = 'pedra' | 'arvore' | 'carne' (também aceita rock/stone, tree/wood). x, y = ponto do impacto (posicional).
export function tocarSomFlechaAcerto(alvo = 'carne', x, y) {
    const a = String(alvo).toLowerCase();
    const id = /pedra|rock|stone|ore|minerio/.test(a) ? SONS.flecha_pedra
        : /arvore|árvore|tree|wood|madeira|log/.test(a) ? SONS.flecha_arvore
        : SONS.flecha_carne;
    tocarSom(id, { x, y, alcance: 900 });
}
