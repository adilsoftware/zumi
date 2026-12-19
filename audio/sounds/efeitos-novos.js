// Fauna, mineração, itens e sobrevivência
import { isLowPerf } from '../../core/state.js';
import { LIMITE_SOM_MS, SFX } from './registro.js';
import { glide, pancada, rosnar, ruido, sino, tom } from './sintese.js';
import { rnd } from './nucleo.js';

// 🐰 Coelho mastigando fruta: mordida suculenta + "nhec-nhec" rápido e miudinho + fungadinha
SFX["NOVO_COELHO_MASTIGANDO"] = (ctx, t) => {
    ruido(ctx, { t, branco: true, dur: 0.07, vol: 0.2, atk: 0.002, filtro: { tipo: 'bandpass', f: 2600, f1: 1100, q: 1.4 } });
    tom(ctx, { t, f0: 620, f1: 300, dur: 0.06, vol: 0.09 });
    let a = t + 0.13;
    const n = isLowPerf ? 4 : (7 + ((Math.random() * 3) | 0));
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
    const rajadas = isLowPerf ? 2 : 3;
    for (let r = 0; r < rajadas; r++) {
        const n = isLowPerf ? 3 : (5 + ((Math.random() * 3) | 0));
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
    lascas(ctx, t, isLowPerf ? 3 : 6, 600, 2000, 0.12, 3);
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
    const nBrilhos = isLowPerf ? 3 : 8;
    for (let i = 0; i < nBrilhos; i++) tom(ctx, { t: t + 0.6 + Math.random() * 0.8, f0: rnd(3500, 7000), dur: 0.07, vol: 0.025, rev: 0.7 });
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
