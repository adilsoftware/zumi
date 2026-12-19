// Efeitos principais (interface, coleta, combate, zumbis)
import { isLowPerf } from '../../core/state.js';
import { LIMITE_SOM_MS, SFX } from './registro.js';
import { ruido, saidaAoTerminar, sino, tom } from './sintese.js';
import { panGlobal, rnd, volMul } from './nucleo.js';

Object.assign(SFX, {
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
        const nFaiscas = isLowPerf ? 2 : 6;
        for (let i = 0; i < nFaiscas; i++) {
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
        saidaAoTerminar(ctx, osc, gF, 'sfx', 0.05, panGlobal, mod, gMod, f);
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
        const nEst = isLowPerf ? 2 : 4;
        for (let i = 0; i < nEst; i++) {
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
        const nAcido = isLowPerf ? 2 : 6;
        for (let i = 0; i < nAcido; i++) {
            tom(ctx, { t: t + Math.random() * 0.9, f0: rnd(280, 480), f1: rnd(700, 1100), glide: 0.05, dur: 0.06, vol: 0.06, rev: 0.2 });
        }
        tom(ctx, { t: t + 0.5, f0: 120, f1: 50, dur: 0.2, vol: 0.3 });
    }
});

Object.assign(LIMITE_SOM_MS, {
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
});
