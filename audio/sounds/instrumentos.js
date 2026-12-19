// Stingers, percussao e instrumentos otimizados para densidade polifonica
import { getAudioContext, getMusicStingerDestino, musicAtivo, rnd, setMusicDestino } from './nucleo.js';
import { flauta, musicaPressaoAlta, ruido, setVozPrioridade, sino, tom } from './sintese.js';

const ST_CHUVA_IN = [784, 659.25, 523.25, 440];
const ST_CHUVA_FIM = [523.25, 659.25, 783.99, 1046.5];
const ST_BOSS_LAVA = [73.42, 77.78, 110];
const ST_BOSS_SANGUE = [65.41, 92.5, 98];
const ST_BOSS_TAIKO = [0, 0.16, 0.32, 0.46, 0.58];
const ST_BOSS_VIT_ATRASOS = [0, 0.18, 0.36, 0.6];
const ST_BOSS_VIT_FREQS = [293.66, 369.99, 440, 587.33];
const ST_BOSS_VIT_PAD = [146.83, 220, 369.99];
const ST_FRIO_IN = [2093, 1760, 1567.98, 1318.5, 1174.66, 880];
const ST_FRIO_OUT = [523.25, 659.25, 783.99];
const ST_AMANHECER2_HARPA = [293.66, 440, 587.33, 739.99, 880, 1174.66];
const ST_AMANHECER2_FL = [880, 987.77, 1174.66];
const ST_ANOITECER2 = [220, 164.81, 130.81];
const ST_ANOITECER2_PAD = [110, 130.81, 164.81];
const ST_AMANHECER = [587.33, 739.99, 880.0, 1108.73];
const ST_ANOITECER = [880.0, 659.25, 523.25, 440.0];
const CLAP_ATRASOS = [0, 0.012, 0.024];

export function tocarStinger(tipo = 'amanhecer') {
    if (!musicAtivo()) return;
    const ctx = getAudioContext();
    const prevPrio = setVozPrioridade(3);
    const prevDest = setMusicDestino(getMusicStingerDestino());
    try {
        const t = ctx.currentTime + 0.05;
        if (tipo === 'chuva_inicio') {
            for (let i = 0; i < ST_CHUVA_IN.length; i++) {
                const f = ST_CHUVA_IN[i];
                tom(ctx, { t: t + i * 0.25, canal: 'music', tipo: 'triangle', f0: f, dur: 1.4, vol: 0.07, atk: 0.004, rev: 0.6, filtro: { tipo: 'lowpass', f: 2400 } });
                tom(ctx, { t: t + i * 0.25, canal: 'music', f0: f * 2, dur: 0.4, vol: 0.02, atk: 0.003, rev: 0.5 });
            }
            return;
        }
        if (tipo === 'chuva_fim') {
            for (let i = 0; i < ST_CHUVA_FIM.length; i++) flauta(ctx, t + i * 0.28, ST_CHUVA_FIM[i], 0.07, 2.4 - i * 0.2, 0.6);
            sino(ctx, t + 1.0, 1318.5, 0.045, 2.2, 0.65, 'music');
            return;
        }
        if (tipo === 'boss_lava' || tipo === 'boss_sangue') {
            const lava = tipo === 'boss_lava';
            const freqs = lava ? ST_BOSS_LAVA : ST_BOSS_SANGUE;
            for (let i = 0; i < freqs.length; i++) tocarInstrumento('metais', freqs[i], 0.09, 1.6, true, 1800, t);
            for (let i = 0; i < ST_BOSS_TAIKO.length; i++) tocarPercussao('taiko', 0.07 + i * 0.025, t + ST_BOSS_TAIKO[i]);
            if (!lava) tocarInstrumento('coro', 261.63, 0.07, 2.2, true, 1500, t + 0.1);
            return;
        }
        if (tipo === 'boss_vitoria') {
            for (let i = 0; i < ST_BOSS_VIT_FREQS.length; i++) {
                tocarInstrumento('metais', ST_BOSS_VIT_FREQS[i], i === 3 ? 0.1 : 0.075, i === 3 ? 2.2 : 0.3, true, 2600, t + ST_BOSS_VIT_ATRASOS[i]);
            }
            for (let i = 0; i < ST_BOSS_VIT_PAD.length; i++) tocarInstrumento('pad', ST_BOSS_VIT_PAD[i], 0.05, 3.2, true, 1200, t + 0.6);
            tocarPercussao('taiko', 0.18, t + 0.6);
            sino(ctx, t + 0.75, 1174.66, 0.06, 2.4, 0.6, 'music');
            return;
        }
        if (tipo === 'frio_entrar') {
            for (let i = 0; i < ST_FRIO_IN.length; i++) tocarInstrumento('cristal', ST_FRIO_IN[i], 0.055, 1.6, true, 3000, t + i * 0.13);
            ruido(ctx, { t, canal: 'music', branco: true, dur: 3.0, vol: 0.025, atk: 1.1, rel: 1.3, rev: 0.6, filtro: { tipo: 'bandpass', f: 1800, f1: 700, q: 3 } });
            tom(ctx, { t, canal: 'music', f0: 82.41, dur: 3.0, vol: 0.05, atk: 0.8, rel: 1.4, rev: 0.4 });
            return;
        }
        if (tipo === 'frio_sair') {
            for (let i = 0; i < ST_FRIO_OUT.length; i++) flauta(ctx, t + i * 0.25, ST_FRIO_OUT[i], 0.07, 2.2, 0.55);
            return;
        }
        if (tipo === 'pantano_entrar') {
            tocarInstrumento('fagote', 98.0, 0.11, 2.2, true, 620, t);
            tocarInstrumento('flautaGrave', 146.83, 0.08, 2.0, true, 1000, t + 0.35);
            tocarPercussao('gota', 0.06, t + 0.25);
            tocarPercussao('gota', 0.045, t + 0.68);
            return;
        }
        if (tipo === 'pantano_sair' || tipo === 'floresta_entrar') {
            flauta(ctx, t, 523.25, 0.075, 1.8, 0.5);
            flauta(ctx, t + 0.22, 659.25, 0.075, 1.8, 0.5);
            tocarInstrumento('harpa', 392.0, 0.055, 1.6, true, 2200, t + 0.45);
            return;
        }
        if (tipo === 'amanhecer2') {
            for (let i = 0; i < ST_AMANHECER2_HARPA.length; i++) {
                tom(ctx, { t: t + i * 0.14, canal: 'music', tipo: 'triangle', f0: ST_AMANHECER2_HARPA[i], dur: 1.8, vol: 0.075, atk: 0.004, rev: 0.55, filtro: { tipo: 'lowpass', f: 3000 } });
            }
            for (let i = 0; i < ST_AMANHECER2_FL.length; i++) flauta(ctx, t + 0.9 + i * 0.45, ST_AMANHECER2_FL[i], 0.08, 2.0, 0.55);
            tom(ctx, { t, canal: 'music', f0: 146.83, dur: 3.2, vol: 0.05, atk: 0.5, rel: 1.6, rev: 0.4 });
            return;
        }
        if (tipo === 'anoitecer2') {
            for (let i = 0; i < ST_ANOITECER2.length; i++) sino(ctx, t + i * 0.7, ST_ANOITECER2[i] * 2, 0.06, 3.0, 0.7, 'music');
            for (let i = 0; i < ST_ANOITECER2_PAD.length; i++) {
                tom(ctx, { t, canal: 'music', tipo: 'sawtooth', f0: ST_ANOITECER2_PAD[i], dur: 3.6, vol: 0.02, atk: 0.8, rel: 1.8, rev: 0.5, filtro: { tipo: 'lowpass', f: 500 } });
            }
            return;
        }
        if (tipo === 'amanhecer') {
            for (let i = 0; i < ST_AMANHECER.length; i++) flauta(ctx, t + i * 0.11, ST_AMANHECER[i], 0.09, 2.8 - i * 0.15, 0.55);
            sino(ctx, t + 0.5, 1174.66, 0.07, 2.4, 0.6, 'music');
            sino(ctx, t + 0.62, 1480.0, 0.05, 2.2, 0.6, 'music');
            tom(ctx, { t, canal: 'music', f0: 146.83, dur: 3.0, vol: 0.05, atk: 0.5, rel: 1.5, rev: 0.4 });
        } else {
            for (let i = 0; i < ST_ANOITECER.length; i++) flauta(ctx, t + i * 0.2, ST_ANOITECER[i], 0.09, 2.8 - i * 0.2, 0.6);
            sino(ctx, t + 0.7, 987.77, 0.06, 2.6, 0.65, 'music');
            sino(ctx, t + 0.9, 659.25, 0.05, 2.4, 0.65, 'music');
            tom(ctx, { t, canal: 'music', f0: 110.0, dur: 3.2, vol: 0.06, atk: 0.6, rel: 1.6, rev: 0.4 });
            tom(ctx, { t, canal: 'music', f0: 164.81, dur: 3.2, vol: 0.03, atk: 0.7, rel: 1.6, rev: 0.4 });
        }
    } catch (e) {
    } finally {
        setMusicDestino(prevDest);
        setVozPrioridade(prevPrio);
    }
}

const GUIZO_FREQS = [6200, 7400, 8800];
const BIGORNA_PARS = [[820, 1], [2210, 0.6], [3570, 0.35]];
const SINO_GRAVE_PARS = [[1, 1], [2.0, 0.4], [2.4, 0.3], [3.01, 0.18]];
const SININHOS_ATRASOS = [0, 0.018, 0.037];
const SININHOS_FREQS = [4186, 5274, 6645];
const SINO_GELO_PARS = [[1, 0.7, 1], [2.76, 0.22, 0.55], [5.4, 0.08, 0.25], [0.501, 0.16, 0.8]];
const CORO_DETUNES = [-14, 12];
const CORO_FORMANTES = [[730, 1], [1150, 0.6]];
const METAIS_DETUNES = [-11, 0, 11];
const DETUNES_DUPLOS = [-7, 7];
const DETUNES_SUAVES = [-6, 6];
const DETUNES_PAD = [-9, 9];
const DETUNES_GELO = [-8, 8];

export function tocarPercussao(tipo = 'kick', vol = 0.2, quando) {
    if (!musicAtivo()) return;
    const ctx = getAudioContext();
    const t = quando ?? ctx.currentTime;
    const c = 'music';
    const eco = musicaPressaoAlta(t);
    const prio = (tipo === 'kick' || tipo === 'kickSuave' || tipo === 'taiko' || tipo === 'snare' || tipo === 'clap') ? 3 : 1;
    const prevPrio = setVozPrioridade(prio);
    try {
        switch (tipo) {
            case 'kick':
                tom(ctx, { t, canal: c, f0: 160, f1: 50, glide: 0.1, dur: 0.22, vol: vol * 1.15, atk: 0.002 });
                if (!eco) ruido(ctx, { t, canal: c, branco: true, dur: 0.015, vol: vol * 0.25, filtro: { tipo: 'highpass', f: 2500 }, prio: 1 });
                break;
            case 'kickSuave':
                tom(ctx, { t, canal: c, f0: 105, f1: 50, glide: 0.14, dur: 0.28, vol: vol, atk: 0.006 });
                break;
            case 'snare':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.13, vol, atk: 0.002, rev: 0.12, filtro: { tipo: 'bandpass', f: 1900, q: 0.9 } });
                if (!eco) tom(ctx, { t, canal: c, tipo: 'triangle', f0: 200, f1: 120, dur: 0.09, vol: vol * 0.8, atk: 0.002 });
                break;
            case 'clap':
                for (let i = 0; i < CLAP_ATRASOS.length; i++) {
                    if (eco && i > 0) break;
                    ruido(ctx, { t: t + CLAP_ATRASOS[i], canal: c, branco: true, dur: 0.05, vol: vol * 0.8, atk: 0.001, rev: 0.15, filtro: { tipo: 'bandpass', f: 1500, q: 1.1 } });
                }
                break;
            case 'hat':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.045, vol, atk: 0.001, filtro: { tipo: 'highpass', f: 7000 } });
                break;
            case 'hatAberto':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.16, vol, atk: 0.002, filtro: { tipo: 'highpass', f: 6500 } });
                break;
            case 'shaker':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.06, vol, atk: 0.012, filtro: { tipo: 'bandpass', f: 6000, q: 0.8 } });
                break;
            case 'guizo':
                for (let k = 0; k < GUIZO_FREQS.length; k++) {
                    if (eco && k > 0) break;
                    tom(ctx, { t: t + k * 0.004, canal: c, f0: GUIZO_FREQS[k], dur: 0.09, vol: vol * 0.25, atk: 0.001 });
                }
                ruido(ctx, { t, canal: c, branco: true, dur: 0.08, vol: vol * 0.5, atk: 0.001, filtro: { tipo: 'highpass', f: 8000 } });
                break;
            case 'clave':
                tom(ctx, { t, canal: c, f0: 2500, f1: 2200, dur: 0.05, vol, atk: 0.001, rev: 0.2 });
                if (!eco) tom(ctx, { t, canal: c, f0: 3700, dur: 0.025, vol: vol * 0.4, atk: 0.001 });
                break;
            case 'tribal':
                tom(ctx, { t, canal: c, f0: 150, f1: 85, glide: 0.18, dur: 0.34, vol: vol * 1.1, atk: 0.003, rev: 0.3 });
                if (!eco) ruido(ctx, { t, canal: c, dur: 0.05, vol: vol * 0.3, filtro: { tipo: 'lowpass', f: 900 } });
                break;
            case 'bongo':
                tom(ctx, { t, canal: c, f0: 330, f1: 250, glide: 0.07, dur: 0.11, vol, atk: 0.001, rev: 0.12 });
                if (!eco) tom(ctx, { t, canal: c, f0: 660, f1: 500, dur: 0.05, vol: vol * 0.4, atk: 0.001 });
                break;
            case 'conga':
                tom(ctx, { t, canal: c, f0: 210, f1: 150, glide: 0.1, dur: 0.18, vol, atk: 0.002, rev: 0.15 });
                if (!eco) tom(ctx, { t, canal: c, f0: 420, f1: 300, dur: 0.07, vol: vol * 0.35, atk: 0.001 });
                break;
            case 'taiko':
                tom(ctx, { t, canal: c, f0: 135, f1: 58, glide: 0.16, dur: 0.44, vol: vol * 1.15, atk: 0.003, rev: 0.3 });
                if (!eco) ruido(ctx, { t, canal: c, dur: 0.06, vol: vol * 0.35, filtro: { tipo: 'lowpass', f: 700 }, prio: 1 });
                break;
            case 'pandeiro':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.09, vol, atk: 0.002, filtro: { tipo: 'bandpass', f: 4500, q: 1.2 } });
                if (!eco) tom(ctx, { t, canal: c, f0: 2600, dur: 0.04, vol: vol * 0.25, atk: 0.001 });
                break;
            case 'madeira':
                tom(ctx, { t, canal: c, f0: 1200, f1: 820, dur: 0.07, vol, atk: 0.001, rev: 0.15 });
                if (!eco) tom(ctx, { t, canal: c, f0: 2400, dur: 0.03, vol: vol * 0.3, atk: 0.001 });
                break;
            case 'gota': {
                // Gota umida de pantano
                const fG = rnd(480, 820);
                tom(ctx, { t, canal: c, f0: fG, f1: fG * 1.9, glide: 0.055, dur: 0.08, vol, atk: 0.002, rev: 0.4 });
                break;
            }
            case 'trovao':
                // Subgrave dramatico sincronizado com raios
                tom(ctx, { t, canal: c, f0: 78, f1: 34, glide: 0.55, dur: 0.9, vol: vol * 1.2, atk: 0.015, rev: 0.45, prio: 3 });
                ruido(ctx, { t: t + 0.02, canal: c, dur: 0.75, vol: vol * 0.65, atk: 0.03, rel: 0.4, rev: 0.45, filtro: { tipo: 'lowpass', f: 420, f1: 120 }, prio: 2 });
                break;
            case 'bigorna':
                for (let i = 0; i < BIGORNA_PARS.length; i++) {
                    if (eco && i > 0) break;
                    tom(ctx, { t, canal: c, tipo: 'triangle', f0: BIGORNA_PARS[i][0], dur: 0.16, vol: vol * BIGORNA_PARS[i][1], atk: 0.001, rev: 0.3 });
                }
                ruido(ctx, { t, canal: c, branco: true, dur: 0.02, vol: vol * 0.7, filtro: { tipo: 'highpass', f: 3000 } });
                break;
            case 'sinoGrave':
                for (let i = 0; i < SINO_GRAVE_PARS.length; i++) {
                    if (eco && i > 1) break;
                    tom(ctx, { t, canal: c, f0: 174.6 * SINO_GRAVE_PARS[i][0], dur: 2.6, vol: vol * SINO_GRAVE_PARS[i][1], atk: 0.004, rev: 0.7 });
                }
                break;
            case 'neve':
                ruido(ctx, { t, canal: c, branco: true, dur: 0.09, vol: vol * 0.7, atk: 0.025, rev: 0.2, filtro: { tipo: 'bandpass', f: 2600, f1: 1500, q: 0.9 } });
                break;
            case 'sininhos':
                for (let i = 0; i < SININHOS_ATRASOS.length; i++) {
                    if (eco && i > 1) break;
                    for (let j = 0; j < SININHOS_FREQS.length; j++) {
                        if (eco && j > 0) break;
                        tom(ctx, { t: t + SININHOS_ATRASOS[i], canal: c, f0: SININHOS_FREQS[j] * rnd(0.985, 1.015), dur: 0.14, vol: vol * 0.2, atk: 0.001, rev: 0.35 });
                    }
                }
                break;
            case 'gelo':
                tom(ctx, { t, canal: c, f0: 3900, f1: 3100, dur: 0.045, vol: vol * 0.8, atk: 0.001, rev: 0.55 });
                if (!eco) ruido(ctx, { t, canal: c, branco: true, dur: 0.012, vol: vol * 0.5, filtro: { tipo: 'highpass', f: 6500 } });
                break;
            case 'tom':
                tom(ctx, { t, canal: c, f0: 220, f1: 100, dur: 0.22, vol, atk: 0.003, rev: 0.15 });
                break;
            default:
                break;
        }
    } catch (e) {
    } finally {
        setVozPrioridade(prevPrio);
    }
}

export function tocarTambor(freq, vol = 0.25, musicEnabled = true, quando) {
    if (!musicEnabled || !musicAtivo()) return;
    const ctx = getAudioContext();
    const prevPrio = setVozPrioridade(3);
    try {
        const t = quando ?? ctx.currentTime;
        tom(ctx, { t, canal: 'music', f0: freq, f1: 35, glide: 0.16, dur: 0.22, vol, atk: 0.003, rev: 0.1 });
        if (!musicaPressaoAlta(t)) ruido(ctx, { t, canal: 'music', dur: 0.04, vol: vol * 0.3, filtro: { tipo: 'lowpass', f: 600 }, prio: 1 });
    } catch (e) {
    } finally {
        setVozPrioridade(prevPrio);
    }
}

export function tocarInstrumento(tipo, freq, vol, duracao, musicEnabled = true, corteFiltro = 1400, quando) {
    if (!musicEnabled || !musicAtivo()) return;
    const ctx = getAudioContext();
    const t = quando ?? ctx.currentTime;
    const c = 'music';
    const d = Math.max(0.05, duracao);
    const eco = musicaPressaoAlta(t);
    try {
        switch (tipo) {
            case 'kalimba': {
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: Math.min(d, 1.6), vol, atk: 0.004, rev: 0.25, filtro: { tipo: 'lowpass', f: corteFiltro || 2000 } });
                if (!eco) {
                    tom(ctx, { t, canal: c, f0: freq * 2.76, dur: Math.min(0.22, d * 0.45), vol: vol * 0.3, atk: 0.002, rev: 0.2, prio: 1 });
                    ruido(ctx, { t, canal: c, branco: true, dur: 0.012, vol: vol * 0.12, filtro: { tipo: 'highpass', f: 4500 }, prio: 1 });
                }
                break;
            }
            case 'marimba': {
                tom(ctx, { t, canal: c, f0: freq, dur: Math.min(d, 0.9), vol, atk: 0.003, rev: 0.2 });
                if (!eco) {
                    tom(ctx, { t, canal: c, f0: freq * 4, dur: 0.09, vol: vol * 0.35, atk: 0.002, rev: 0.15, prio: 1 });
                    tom(ctx, { t, canal: c, f0: freq * 10, dur: 0.03, vol: vol * 0.15, atk: 0.001, prio: 1 });
                    ruido(ctx, { t, canal: c, dur: 0.015, vol: vol * 0.15, filtro: { tipo: 'bandpass', f: 2500, q: 1 }, prio: 1 });
                }
                break;
            }
            case 'pluck': {
                const dd = Math.min(d, 0.55);
                const fl = { tipo: 'lowpass', f: (corteFiltro || 1600) * 2.6, f1: (corteFiltro || 1600) * 0.5, q: 3 };
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: dd, vol: vol * 0.55, atk: 0.004, rev: 0.2, filtro: fl });
                if (!eco) {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: 9, dur: dd, vol: vol * 0.4, atk: 0.004, rev: 0.2, filtro: fl, prio: 1 });
                    tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 0.5, dur: dd, vol: vol * 0.4, atk: 0.004, prio: 1 });
                }
                break;
            }
            case 'violoncelo': {
                const lim = eco ? 1 : DETUNES_DUPLOS.length;
                const mul = eco ? 0.95 : 0.6;
                for (let i = 0; i < lim; i++) {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: DETUNES_DUPLOS[i], dur: d, vol: vol * mul, atk: 0.3, rel: Math.min(0.5, d * 0.4), rev: 0.3, vib: { f: 5.2, p: freq * 0.007 }, filtro: { tipo: 'lowpass', f: corteFiltro || 650 } });
                }
                break;
            }
            case 'violao': {
                const fl = { tipo: 'lowpass', f: Math.max(900, corteFiltro || 1800), f1: 520 };
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: d, vol, atk: 0.006, rev: 0.2, filtro: fl });
                if (!eco) {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: 3, dur: d * 0.8, vol: vol * 0.3, atk: 0.004, rev: 0.2, filtro: fl, prio: 1 });
                    tom(ctx, { t, canal: c, f0: freq * 2, dur: Math.min(0.4, d * 0.4), vol: vol * 0.22, atk: 0.003, prio: 1 });
                    ruido(ctx, { t, canal: c, branco: true, dur: 0.015, vol: vol * 0.12, filtro: { tipo: 'bandpass', f: 3000, q: 1 }, prio: 1 });
                }
                break;
            }
            case 'fagote': {
                // Palheta grave e umida para pantano e floresta profunda (baixo custo)
                const atk = Math.min(0.12, d * 0.28);
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: d, vol: vol * 0.75, atk, rel: Math.min(0.35, d * 0.35), rev: 0.3, vib: { f: 4.1, p: freq * 0.005 }, filtro: { tipo: 'lowpass', f: Math.min(760, corteFiltro || 680), q: 1.4 } });
                if (!eco) tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 0.5, dur: d, vol: vol * 0.3, atk, rev: 0.25, prio: 1 });
                break;
            }
            case 'flautaGrave': {
                // Flauta de madeira/bambu grave e arejada
                const atk = Math.min(0.15, d * 0.32);
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: d, vol: vol * 0.9, atk, rel: d * 0.42, rev: 0.45, vib: { f: 4.3, p: freq * 0.004 }, filtro: { tipo: 'lowpass', f: Math.min(1300, corteFiltro || 1100) } });
                if (!eco) ruido(ctx, { t, canal: c, dur: Math.min(0.4, d * 0.6), vol: vol * 0.14, atk: 0.06, rev: 0.35, filtro: { tipo: 'bandpass', f: freq * 1.5, q: 3.5 }, prio: 1 });
                break;
            }
            case 'cordaGrave': {
                // Corda dedilhada grave e primitiva para clima umido/misterioso
                const dd = Math.min(d, 0.9);
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: dd, vol: vol * 0.95, atk: 0.008, rev: 0.3, filtro: { tipo: 'lowpass', f: Math.min(900, corteFiltro || 780), f1: 260 } });
                if (!eco) tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: 5, dur: dd * 0.65, vol: vol * 0.22, atk: 0.006, filtro: { tipo: 'lowpass', f: 650 }, prio: 1 });
                break;
            }
            case 'triangle':
            case 'sine': {
                const atk = Math.min(0.08, d * 0.15);
                const lim = eco ? 1 : DETUNES_SUAVES.length;
                const mul = eco ? 0.9 : 0.55;
                for (let i = 0; i < lim; i++) {
                    tom(ctx, { t, canal: c, tipo, f0: freq, detune: DETUNES_SUAVES[i], dur: d, vol: vol * mul, atk, rel: d * 0.5, rev: 0.3, filtro: { tipo: 'lowpass', f: corteFiltro || 1400 } });
                }
                break;
            }
            case 'baixo': {
                const dd = Math.min(d, 0.6);
                const fb = freq < 45 ? freq * 2 : freq;
                tom(ctx, { t, canal: c, f0: fb * 1.06, f1: fb, glide: 0.03, dur: dd, vol: vol * 0.95, atk: 0.008, filtro: { tipo: 'lowpass', f: Math.min(corteFiltro || 700, 800) } });
                if (!eco) tom(ctx, { t, canal: c, tipo: 'triangle', f0: fb * 2, dur: dd * 0.7, vol: vol * 0.28, atk: 0.006, filtro: { tipo: 'lowpass', f: 700 }, prio: 1 });
                break;
            }
            case 'pad': {
                const atk = Math.min(0.5, d * 0.3);
                const rel = Math.min(0.6, d * 0.4);
                const fl = { tipo: 'lowpass', f: corteFiltro || 700 };
                const semGrave = { tipo: 'highpass', f: Math.min(150, freq * 0.9) };
                const lim = eco ? 1 : DETUNES_PAD.length;
                const mul = eco ? 0.85 : 0.5;
                for (let i = 0; i < lim; i++) {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: DETUNES_PAD[i], dur: d, vol: vol * mul, atk, rel, rev: 0.45, filtros: [semGrave, fl] });
                }
                if (!eco && freq >= 170) tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 0.5, dur: d, vol: vol * 0.25, atk, rel, rev: 0.2, filtro: fl, prio: 1 });
                break;
            }
            case 'sino': {
                sino(ctx, t, freq, vol, Math.min(d, 2.4), 0.5, c);
                if (!eco) tom(ctx, { t, canal: c, f0: freq * 0.5, dur: Math.min(d, 1.6), vol: vol * 0.2, atk: 0.01, rev: 0.4, prio: 1 });
                break;
            }
            case 'harpa': {
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: Math.min(d * 1.4, 2.0), vol, atk: 0.003, rev: 0.4, filtro: { tipo: 'lowpass', f: Math.max(1500, (corteFiltro || 2400) * 1.3), f1: 900 } });
                if (!eco) {
                    tom(ctx, { t, canal: c, f0: freq * 2, dur: Math.min(0.9, d), vol: vol * 0.28, atk: 0.002, rev: 0.35, prio: 1 });
                    tom(ctx, { t, canal: c, f0: freq * 3, dur: 0.25, vol: vol * 0.1, atk: 0.001, rev: 0.3, prio: 1 });
                    ruido(ctx, { t, canal: c, branco: true, dur: 0.01, vol: vol * 0.1, filtro: { tipo: 'highpass', f: 5000 }, prio: 1 });
                }
                break;
            }
            case 'ocarina': {
                const atk = Math.min(0.09, d * 0.25);
                tom(ctx, { t, canal: c, f0: freq, dur: d, vol: vol * 0.9, atk, rel: d * 0.45, rev: 0.45, vib: { f: 4.6, p: freq * 0.003 }, filtro: { tipo: 'lowpass', f: Math.max(1400, corteFiltro || 2400) } });
                if (!eco) {
                    tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 2, dur: d * 0.8, vol: vol * 0.07, atk, rev: 0.4, prio: 1 });
                    ruido(ctx, { t, canal: c, dur: Math.min(0.3, d * 0.5), vol: vol * 0.05, atk: 0.04, rev: 0.3, filtro: { tipo: 'bandpass', f: freq * 2, q: 5 }, prio: 1 });
                }
                break;
            }
            case 'flautaPan': {
                const atk = Math.min(0.12, d * 0.3);
                tom(ctx, { t, canal: c, f0: freq, dur: d, vol: vol * 0.85, atk, rel: d * 0.4, rev: 0.45, vib: { f: 4.8, p: freq * 0.003 }, filtro: { tipo: 'lowpass', f: Math.max(1500, corteFiltro || 2800) } });
                if (!eco) {
                    tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq * 2, dur: d * 0.7, vol: vol * 0.06, atk, rev: 0.4, prio: 1 });
                    ruido(ctx, { t, canal: c, dur: d, vol: vol * 0.2, atk: 0.05, rel: d * 0.4, rev: 0.35, filtro: { tipo: 'bandpass', f: freq, q: 4 }, prio: 1 });
                }
                break;
            }
            case 'sinoVidro': {
                const dd = Math.min(d * 1.5, 3.2);
                tom(ctx, { t, canal: c, f0: freq, dur: dd, vol: vol * 0.8, atk: 0.02, rev: 0.65, filtro: { tipo: 'lowpass', f: 3500 } });
                if (!eco) {
                    if (freq * 2 < 7000) tom(ctx, { t, canal: c, f0: freq * 2, dur: dd * 0.7, vol: vol * 0.22, atk: 0.02, rev: 0.65, prio: 1 });
                    if (freq * 3 < 7000) tom(ctx, { t, canal: c, f0: freq * 3, dur: dd * 0.4, vol: vol * 0.07, atk: 0.02, rev: 0.65, prio: 1 });
                }
                break;
            }
            case 'pizzicato': {
                const dd = Math.min(d, 0.28);
                tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, dur: dd, vol, atk: 0.002, rev: 0.2, filtro: { tipo: 'lowpass', f: 2600, f1: 900 } });
                if (!eco) {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: dd * 0.6, vol: vol * 0.25, atk: 0.002, filtro: { tipo: 'lowpass', f: 1800, f1: 600 }, prio: 1 });
                    ruido(ctx, { t, canal: c, branco: true, dur: 0.01, vol: vol * 0.1, filtro: { tipo: 'bandpass', f: 3500, q: 1 }, prio: 1 });
                }
                break;
            }
            case 'cristal': {
                const dd = Math.min(Math.max(d * 1.4, 0.9), 2.8);
                tom(ctx, { t, canal: c, f0: freq, dur: dd, vol: vol * 0.75, atk: 0.003, rev: 0.7 });
                if (!eco) {
                    tom(ctx, { t, canal: c, f0: freq * 2.004, dur: dd * 0.65, vol: vol * 0.3, atk: 0.002, rev: 0.7, prio: 1 });
                    if (freq * 3.011 < 8000) tom(ctx, { t, canal: c, f0: freq * 3.011, dur: dd * 0.35, vol: vol * 0.1, atk: 0.002, rev: 0.6, prio: 1 });
                    if (freq * 4.17 < 8000) tom(ctx, { t, canal: c, f0: freq * 4.17, dur: 0.22, vol: vol * 0.06, atk: 0.002, rev: 0.6, prio: 1 });
                    tom(ctx, { t: t + 0.16, canal: c, f0: freq * 2, dur: dd * 0.4, vol: vol * 0.09, atk: 0.004, rev: 0.85, pan: rnd(-0.6, 0.6), prio: 1 });
                }
                break;
            }
            case 'celesta': {
                const dd = Math.min(d, 1.4);
                tom(ctx, { t, canal: c, f0: freq, dur: dd, vol, atk: 0.003, rev: 0.45 });
                if (!eco) {
                    tom(ctx, { t, canal: c, f0: freq * 3, dur: dd * 0.3, vol: vol * 0.18, atk: 0.002, rev: 0.4, prio: 1 });
                    tom(ctx, { t, canal: c, f0: freq * 6.8, dur: 0.05, vol: vol * 0.08, atk: 0.001, prio: 1 });
                }
                break;
            }
            case 'sinoGelo': {
                const dd = Math.min(Math.max(d, 1.8), 3.6);
                const lim = eco ? 2 : SINO_GELO_PARS.length;
                for (let i = 0; i < lim; i++) {
                    const [m, g, k] = SINO_GELO_PARS[i];
                    tom(ctx, { t, canal: c, f0: freq * m, dur: dd * k, vol: vol * g, atk: 0.004, rev: 0.75 });
                }
                break;
            }
            case 'padGelo': {
                const atk = Math.min(0.9, d * 0.35), rel = Math.min(1.0, d * 0.4);
                const lim = eco ? 1 : 2;
                for (let i = 0; i < lim; i++) {
                    tom(ctx, { t, canal: c, tipo: 'triangle', f0: freq, detune: DETUNES_GELO[i], dur: d, vol: vol * (eco ? 1.1 : 0.75), atk, rel, rev: 0.65, pan: eco ? 0 : (i ? 0.35 : -0.35), filtro: { tipo: 'lowpass', f: corteFiltro || 1500 } });
                }
                if (!eco) {
                    tom(ctx, { t, canal: c, f0: freq * 2.003, dur: d, vol: vol * 0.22, atk, rel, rev: 0.7, vib: { f: 3.2, p: freq * 0.006 }, prio: 1 });
                    ruido(ctx, { t, canal: c, branco: true, dur: d, vol: vol * 0.55, atk, rel, rev: 0.6, filtro: { tipo: 'bandpass', f: Math.min(9000, freq * 4), q: 14 }, prio: 1 });
                }
                break;
            }
            case 'metais': {
                const fl = { tipo: 'lowpass', f: 320, f1: Math.max(700, Math.min(2400, corteFiltro || 1600)), q: 1.1 };
                const semGrave = { tipo: 'highpass', f: Math.min(110, freq * 0.8) };
                const atk = Math.min(0.07, d * 0.25);
                const lim = eco ? 1 : METAIS_DETUNES.length;
                const mul = eco ? 0.95 : 0.42;
                for (let i = 0; i < lim; i++) {
                    tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: METAIS_DETUNES[i], dur: d, vol: vol * mul, atk, rel: d * 0.35, rev: 0.3, filtros: [semGrave, fl] });
                }
                if (!eco && freq >= 130) tom(ctx, { t, canal: c, tipo: 'square', f0: freq * 0.5, dur: d, vol: vol * 0.12, atk, rel: d * 0.35, filtro: { tipo: 'lowpass', f: 500 }, prio: 1 });
                break;
            }
            case 'coro': {
                const atk = Math.min(0.45, d * 0.3), rel = Math.min(0.7, d * 0.4);
                const limI = eco ? 1 : CORO_DETUNES.length;
                const limJ = eco ? 1 : CORO_FORMANTES.length;
                for (let i = 0; i < limI; i++) {
                    for (let j = 0; j < limJ; j++) {
                        const [ff, g] = CORO_FORMANTES[j];
                        tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, detune: CORO_DETUNES[i], dur: d, vol: vol * g * (eco ? 2.0 : 1.3), atk, rel, rev: 0.7, pan: eco ? 0 : (i ? 0.3 : -0.3), vib: { f: 4.6 + i, p: freq * 0.008 }, filtro: { tipo: 'bandpass', f: ff, q: 5 } });
                    }
                }
                break;
            }
            case 'flauta': {
                flauta(ctx, t, freq, vol, d, 0.4, c);
                break;
            }
            case 'stab': {
                const dd = Math.min(d, 0.4);
                const fl = { tipo: 'lowpass', f: Math.max(1200, corteFiltro || 2200), f1: 500, q: 2 };
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: dd, vol: vol * 0.6, atk: 0.006, rev: 0.15, filtro: fl });
                if (!eco) tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq * 1.0595, dur: dd, vol: vol * 0.5, atk: 0.006, rev: 0.15, filtro: fl, prio: 1 });
                break;
            }
            default: {
                tom(ctx, { t, canal: c, tipo: 'sawtooth', f0: freq, dur: d, vol, atk: 0.01, filtro: { tipo: 'lowpass', f: corteFiltro || 800 } });
                if (!eco) tom(ctx, { t, canal: c, f0: freq * 0.5, dur: d, vol: vol * 0.6, atk: 0.01, prio: 1 });
                break;
            }
        }
    } catch (e) {}
}

export function tocarNotaMelodia(freq, vol = 0.20, duracao = 1.2, tipo = 'triangle', corteFiltro = 1400, musicEnabled = true, quando) {
    tocarInstrumento(tipo, freq, vol, duracao, musicEnabled, corteFiltro, quando);
}