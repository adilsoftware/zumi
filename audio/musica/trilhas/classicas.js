// Trilhas originais (dia, noite, frio, chuva, Lua de Sangue)
import { RITMOS_DIA, RITMOS_NOITE, RITMOS_CALMO, MAIOR, MENOR, ac } from '../teoria.js';

// 🌞 Trilhas do dia (cada uma: progressão de 4 acordes, baixo, arpejo, percussão)
export const TRILHAS_DIA = [
    {
        nome: 'manha-solar', bpm: 108, raiz: 60, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.10,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 12: 0, 14: 7 }, baixoLen: 2,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'marimba',
        leadTipo: 'kalimba', leadCorte: 2400, padCorte: 900,
        kick: [0, 8, 10], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        ritmos: RITMOS_DIA, probMel: 0.92, harm: 0.5,
        extra: [{ tipo: 'hatAberto', passos: [14], vol: 0.03 }],
        fill: { tipo: 'clap', passos: [14, 15], vol: 0.07 },
        contra: { tipo: 'flauta', oit: 12, vol: 0.045, notas: [[6, 1, 3], [10, 2, 5]] },
        v: { lead: 0.20, arp: 0.07, baixo: 0.20, pad: 0.045, kick: 0.20, snare: 0.10, hat: 0.04 }
    },
    {
        nome: 'tarde-calma', bpm: 96, raiz: 57, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 3, q: [0, 4, 7] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 0, 8: 7, 12: 0 }, baixoLen: 3,
        arp: [0, 3, 6, 10, 12], arpTipo: 'kalimba',
        leadTipo: 'marimba', leadCorte: 2200, padCorte: 800,
        kick: [0, 10], snare: [8], hat: [4, 12], shaker: [2, 6, 10, 14],
        ritmos: RITMOS_DIA, probMel: 0.85, harm: 0.5,
        extra: [{ tipo: 'madeira', passos: [2, 10], vol: 0.04 }],
        contra: { tipo: 'violoncelo', oit: 0, vol: 0.045, notas: [[0, 2, 8], [8, 1, 8]] },
        v: { lead: 0.20, arp: 0.075, baixo: 0.19, pad: 0.05, kick: 0.17, snare: 0.08, hat: 0.035 }
    },
    {
        nome: 'aventura', bpm: 116, raiz: 55, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.12,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 7, 10: 0, 12: 12, 14: 7 }, baixoLen: 1.6,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'marimba',
        leadTipo: 'pluck', leadCorte: 1800, padCorte: 1000,
        kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        ritmos: RITMOS_DIA, probMel: 0.95, harm: 0.5,
        extra: [{ tipo: 'madeira', passos: [3, 11], vol: 0.05 }],
        fill: { tipo: 'tom', passos: [13, 14, 15], vol: 0.10 },
        v: { lead: 0.17, arp: 0.065, baixo: 0.20, pad: 0.04, kick: 0.22, snare: 0.11, hat: 0.04 }
    },
    {   // 🌴 percussão de bongô e conga, harpa e ocarina: clima de floresta viva
        nome: 'floresta-viva', bpm: 100, raiz: 62, escala: [0, 2, 4, 7, 9], swing: 0.08,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 0, 8: 7, 12: 0, 14: 7 }, baixoLen: 2.4,
        arp: [0, 3, 6, 8, 11, 14], arpTipo: 'harpa',
        leadTipo: 'ocarina', leadCorte: 2600, padCorte: 900,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'bongo', passos: [3, 7, 10, 15], vol: 0.07 }, { tipo: 'conga', passos: [4, 12], vol: 0.06 }],
        fill: { tipo: 'bongo', passos: [13, 14, 15], vol: 0.08 },
        ritmos: RITMOS_DIA, probMel: 0.88,
        v: { lead: 0.19, arp: 0.08, baixo: 0.18, pad: 0.045, kick: 0.16, snare: 0, hat: 0.035 }
    },
    {   // 🏞️ manhã calma à beira do rio
        nome: 'rio-sereno', bpm: 88, raiz: 65, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.05,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 5,
        arp: [0, 4, 8, 12], arpTipo: 'harpa',
        leadTipo: 'ocarina', leadCorte: 2400, padCorte: 800,
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [4, 12],
        extra: [{ tipo: 'madeira', passos: [6, 14], vol: 0.045 }],
        ritmos: RITMOS_CALMO, probMel: 0.82,
        v: { lead: 0.2, arp: 0.075, baixo: 0.17, pad: 0.05, kick: 0.12, snare: 0, hat: 0.03 }
    },
    {   // 🌾 savana dourada: pizzicato, flauta de pã, guizos e claves
        nome: 'savana-dourada', bpm: 112, raiz: 57, escala: [0, 2, 4, 7, 9], swing: 0.12,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 3: 0, 6: 7, 8: 0, 11: 0, 14: 7 }, baixoLen: 1.8,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'pizzicato',
        leadTipo: 'flautaPan', leadCorte: 2800, padCorte: 900,
        kick: [0, 6, 8], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        extra: [{ tipo: 'guizo', passos: [1, 5, 9, 13], vol: 0.035 }, { tipo: 'clave', passos: [3, 10], vol: 0.05 }],
        fill: { tipo: 'tribal', passos: [12, 13, 14, 15], vol: 0.09 },
        ritmos: RITMOS_DIA, probMel: 0.9,
        v: { lead: 0.19, arp: 0.075, baixo: 0.19, pad: 0.04, kick: 0.19, snare: 0.09, hat: 0.035 }
    },
    {   // 🪕 colina ensolarada: folk animado, baixo alternado raiz-quinta, banjo e madeirinhas
        nome: 'colina-ensolarada', bpm: 124, raiz: 60, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.1,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: 5, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 1.3,
        arp: [2, 6, 10, 14], arpTipo: 'pizzicato',
        leadTipo: 'pluck', leadCorte: 2200, padCorte: 1000, harm: 0.45,
        kick: [0, 8], snare: [4, 12], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'madeira', passos: [3, 7, 11, 15], vol: 0.045 }, { tipo: 'guizo', passos: [1, 9], vol: 0.03 }],
        fill: { tipo: 'clap', passos: [13, 14, 15], vol: 0.07 },
        ritmos: RITMOS_DIA, probMel: 0.95,
        v: { lead: 0.17, arp: 0.08, baixo: 0.2, pad: 0.035, kick: 0.18, snare: 0.09, hat: 0.035 }
    },
    {   // 🏖️ brisa do mar: mixolídio, harpa, flauta de pã e ondas de conga suave
        nome: 'brisa-do-mar', bpm: 92, raiz: 62, escala: [0, 2, 4, 5, 7, 9, 10], swing: 0.16,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -2, q: [0, 4, 7] }, { r: 5, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 5,
        arp: [0, 3, 6, 9, 12], arpTipo: 'harpa',
        leadTipo: 'flautaPan', leadCorte: 2600, padCorte: 850, harm: 0.4,
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'bongo', passos: [7, 15], vol: 0.04 }, { tipo: 'conga', passos: [4], vol: 0.04 }],
        ritmos: RITMOS_CALMO, probMel: 0.8,
        v: { lead: 0.2, arp: 0.07, baixo: 0.17, pad: 0.055, kick: 0.12, snare: 0, hat: 0.03 }
    },
    {   // 🌼 campina com orvalho: lídio luminoso, celesta e flauta de pã
        nome: 'campina-orvalho', bpm: 104, raiz: 65, escala: [0, 2, 4, 6, 7, 9, 11], swing: 0.1,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: 2, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 2, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 7, 8: 0, 14: 7 }, baixoLen: 2.5,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'celesta',
        leadTipo: 'flautaPan', leadCorte: 2800, padCorte: 950, harm: 0.35,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [12], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'madeira', passos: [4, 11], vol: 0.04 }],
        fill: { tipo: 'bongo', passos: [14, 15], vol: 0.06 },
        ritmos: RITMOS_DIA, probMel: 0.86,
        v: { lead: 0.18, arp: 0.045, baixo: 0.18, pad: 0.045, kick: 0.15, snare: 0.06, hat: 0.03 }
    },
    {   // 🌇 trilha do explorador: dórico, violão, marimba e tambores de caminhada
        nome: 'trilha-do-explorador', bpm: 102, raiz: 55, escala: [0, 2, 3, 5, 7, 9, 10], swing: 0.14,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: -2, q: [0, 4, 7] }, { r: 0, q: [0, 3, 7] }],
        baixo: { 0: 0, 3: 0, 8: 7, 11: 12 }, baixoLen: 2.2,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'violao',
        leadTipo: 'marimba', leadCorte: 2200, padCorte: 800, harm: 0.4,
        kick: [0, 7, 8], snare: [4, 12], hat: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        extra: [{ tipo: 'conga', passos: [6, 10, 14], vol: 0.05 }, { tipo: 'clave', passos: [2], vol: 0.035 }],
        fill: { tipo: 'tom', passos: [12, 14, 15], vol: 0.09 },
        ritmos: RITMOS_DIA, probMel: 0.9,
        v: { lead: 0.18, arp: 0.065, baixo: 0.19, pad: 0.04, kick: 0.18, snare: 0.08, hat: 0.035 }
    }
];
// 🌙 Trilhas da noite (lentas, sombrias, com sinos e pulso grave)
export const TRILHAS_NOITE = [
    {
        nome: 'luar-sombrio', bpm: 72, raiz: 50, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 0 }, baixoLen: 7,
        arp: [0, 6, 10], arpTipo: 'sino',
        leadTipo: 'sino', leadCorte: 1800, padCorte: 650,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [4, 12],
        ritmos: RITMOS_NOITE, probMel: 0.65,
        contra: { tipo: 'coro', oit: 12, vol: 0.018, notas: [[4, 2, 11]] },
        v: { lead: 0.16, arp: 0.05, baixo: 0.20, pad: 0.06, kick: 0.16, snare: 0, hat: 0.03 }
    },
    {
        nome: 'pantano', bpm: 66, raiz: 57, escala: [0, 2, 3, 5, 7, 8, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 7,
        arp: [0, 4, 8, 12], arpTipo: 'sino',
        leadTipo: 'sino', leadCorte: 1600, padCorte: 600,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [6, 14],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        contra: { tipo: 'kalimba', oit: 12, vol: 0.032, notas: [[5, 1, 2], [11, 2, 2], [13, 0, 3]] },
        extra: [{ tipo: 'madeira', passos: [3, 11], vol: 0.022 }],
        v: { lead: 0.15, arp: 0.045, baixo: 0.20, pad: 0.06, kick: 0.15, snare: 0, hat: 0.03 }
    },
    {   // 🌫️ névoa fria: sinos esparsos e taiko distante
        nome: 'neblina', bpm: 62, raiz: 48, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0 }, baixoLen: 12,
        arp: [0, 7, 12], arpTipo: 'sino',
        leadTipo: 'ocarina', leadCorte: 1400, padCorte: 600,
        kick: [0, 10], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        ritmos: RITMOS_NOITE, probMel: 0.55,
        contra: { tipo: 'flautaPan', oit: 12, vol: 0.038, notas: [[6, 2, 9]] },
        v: { lead: 0.15, arp: 0.045, baixo: 0.2, pad: 0.065, kick: 0.12, snare: 0, hat: 0.02 }
    },
    {   // 🕳️ cavernas: escala frígia, violoncelo grave e pulso tenso
        nome: 'cavernas', bpm: 84, raiz: 52, escala: [0, 1, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: 1, q: [0, 4, 7] }, { r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 0, 10: 1 }, baixoLen: 4,
        arp: [0, 5, 8, 13], arpTipo: 'sino',
        leadTipo: 'violoncelo', leadCorte: 700, padCorte: 600,
        kick: [0, 6, 10], kickTipo: 'taiko', snare: [12], hat: [], shaker: [3, 7, 11, 15],
        extra: [{ tipo: 'madeira', passos: [2, 9], vol: 0.05 }],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.18, arp: 0.05, baixo: 0.21, pad: 0.06, kick: 0.15, snare: 0.07, hat: 0.03 }
    },
    {   // 🔥 ritual: taiko, tambores tribais e harmônica de vidro
        nome: 'ritual', bpm: 76, raiz: 46, escala: [0, 1, 4, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7] }, { r: -5, q: [0, 3, 7] }],
        baixo: { 0: 0, 3: 0, 8: 0, 11: 7 }, baixoLen: 3,
        arp: [0, 5, 10], arpTipo: 'sinoVidro',
        leadTipo: 'flautaPan', leadCorte: 1800, padCorte: 600,
        kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'tribal', passos: [6, 14], vol: 0.07 }, { tipo: 'pandeiro', passos: [2, 10], vol: 0.04 }, { tipo: 'clave', passos: [4, 12], vol: 0.04 }],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        v: { lead: 0.16, arp: 0.055, baixo: 0.2, pad: 0.06, kick: 0.13, snare: 0, hat: 0.03 }
    },
    {   // 👻 sussurros: escala de tons inteiros, harmônica de vidro e ocarina, quase sem batida
        nome: 'sussurros', bpm: 56, raiz: 51, escala: [0, 2, 4, 6, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 4, 8] }, { r: 6, q: [0, 4, 8] }, { r: 2, q: [0, 4, 8] }, { r: -2, q: [0, 4, 8] }],
        baixo: { 0: 0 }, baixoLen: 14,
        arp: [0, 9], arpTipo: 'sinoVidro',
        leadTipo: 'ocarina', leadCorte: 1300, padCorte: 600,
        kick: [], snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'pandeiro', passos: [12], vol: 0.02 }],
        ritmos: RITMOS_NOITE, probMel: 0.5,
        v: { lead: 0.15, arp: 0.06, baixo: 0.18, pad: 0.075, kick: 0, snare: 0, hat: 0.02 }
    },
    {   // 🕵️ caçada noturna: furtivo, baixo seco, claves e taiko distante
        nome: 'cacada-noturna', bpm: 96, raiz: 50, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 3: 0, 6: 0, 8: 0, 11: 7, 14: 7 }, baixoLen: 1.4,
        arp: [2, 6, 10, 14], arpTipo: 'pizzicato',
        leadTipo: 'flautaPan', leadCorte: 1500, padCorte: 600, stab: [0],
        kick: [0, 6, 10], kickTipo: 'kickSuave', snare: [12], hat: [], shaker: [],
        extra: [{ tipo: 'clave', passos: [3, 11], vol: 0.05 }, { tipo: 'madeira', passos: [7, 15], vol: 0.04 }],
        ritmos: RITMOS_NOITE, probMel: 0.55,
        v: { lead: 0.16, arp: 0.065, baixo: 0.2, pad: 0.055, kick: 0.15, snare: 0.07, hat: 0.03 }
    },
    {   // ✨ vaga-lumes: celesta piscando sobre um pad morno, misteriosa mas bonita
        nome: 'vagalumes', bpm: 70, raiz: 53, escala: [0, 2, 3, 5, 7, 9, 10], swing: 0.06,
        acordes: [{ r: 0, q: [0, 3, 7, 10] }, { r: 5, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7, 11] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 10: 7 }, baixoLen: 7,
        arp: [0, 3, 7, 10, 13], arpTipo: 'celesta',
        leadTipo: 'ocarina', leadCorte: 1800, padCorte: 700,
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [4, 12],
        extra: [{ tipo: 'madeira', passos: [11], vol: 0.03 }],
        ritmos: RITMOS_CALMO, probMel: 0.65,
        v: { lead: 0.15, arp: 0.045, baixo: 0.18, pad: 0.06, kick: 0.11, snare: 0, hat: 0.025 }
    },
    {   // 🏕️ vigília no acampamento: violão solitário, violoncelo e tambor distante
        nome: 'vigilia', bpm: 74, raiz: 52, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0.08,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 3, q: [0, 4, 7] }, { r: -5, q: [0, 3, 7] }],
        baixo: { 0: 0, 8: 0 }, baixoLen: 7,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'violao',
        leadTipo: 'violoncelo', leadCorte: 900, padCorte: 600,
        kick: [0, 10], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.15, arp: 0.06, baixo: 0.18, pad: 0.05, kick: 0.09, snare: 0, hat: 0.02 }
    }
];
// ❄️ BIOMA DE FRIO — dia: cristais, celesta e guizos sobre pad gelado
export const TRILHAS_FRIO_DIA = [
    {
        nome: 'tundra-cristalina', bpm: 84, raiz: 64, escala: [0, 2, 4, 6, 7, 9, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 4, 7, 11] }, { r: -3, q: [0, 3, 7, 10] }, { r: -7, q: [0, 4, 7, 11] }, { r: 2, q: [0, 4, 7] }],
        baixo: { 0: 0, 10: 7 }, baixoLen: 7,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'cristal',
        leadTipo: 'celesta', leadCorte: 3200, padCorte: 1500, padTipo: 'padGelo',
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'sininhos', passos: [4, 12], vol: 0.03 }, { tipo: 'neve', passos: [2, 6, 10, 14], vol: 0.025 }],
        ritmos: RITMOS_CALMO, probMel: 0.85,
        v: { lead: 0.14, arp: 0.038, baixo: 0.15, pad: 0.04, kick: 0.1, snare: 0, hat: 0.02 }
    },
    {   // 🛷 trenó: mais animada, guizos marcando o passo na neve
        nome: 'passos-na-neve', bpm: 100, raiz: 62, escala: [0, 2, 3, 5, 7, 9, 10], swing: 0.08,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7, 11] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 2,
        arp: [0, 3, 6, 8, 11, 14], arpTipo: 'celesta',
        leadTipo: 'cristal', leadCorte: 3200, padCorte: 1400, padTipo: 'padGelo',
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'sininhos', passos: [0, 4, 8, 12], vol: 0.032 }, { tipo: 'neve', passos: [2, 6, 10, 14], vol: 0.045 }, { tipo: 'gelo', passos: [7, 15], vol: 0.03 }],
        fill: { tipo: 'sininhos', passos: [13, 14, 15], vol: 0.03 },
        ritmos: RITMOS_DIA, probMel: 0.82,
        v: { lead: 0.1, arp: 0.05, baixo: 0.17, pad: 0.035, kick: 0.13, snare: 0, hat: 0.02 }
    }
];
// 🌌 BIOMA DE FRIO — noite: aurora boreal, sinos distantes e quase nenhuma batida
export const TRILHAS_FRIO_NOITE = [
    {
        nome: 'aurora-boreal', bpm: 60, raiz: 57, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7, 14] }, { r: -4, q: [0, 4, 7, 11] }, { r: 3, q: [0, 4, 7, 14] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0 }, baixoLen: 14,
        arp: [0, 3, 6, 10, 13], arpTipo: 'cristal',
        leadTipo: 'sinoGelo', leadCorte: 2600, padCorte: 1200, padTipo: 'padGelo',
        kick: [], snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'gelo', passos: [11], vol: 0.022 }],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.11, arp: 0.036, baixo: 0.16, pad: 0.048, kick: 0, snare: 0, hat: 0.02 }
    },
    {   // 🧊 lago congelado: tensa, taiko abafado e cristais esparsos
        nome: 'lago-congelado', bpm: 66, raiz: 52, escala: [0, 2, 3, 5, 7, 8, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7, 11] }, { r: 5, q: [0, 3, 7] }, { r: -5, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 0 }, baixoLen: 7,
        arp: [0, 7, 10], arpTipo: 'sinoGelo',
        leadTipo: 'cristal', leadCorte: 2200, padCorte: 1000, padTipo: 'padGelo',
        kick: [0, 3], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'gelo', passos: [6, 14], vol: 0.025 }, { tipo: 'neve', passos: [12], vol: 0.03 }],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        v: { lead: 0.12, arp: 0.04, baixo: 0.18, pad: 0.048, kick: 0.09, snare: 0, hat: 0.02 }
    }
];
// 🌨️ BIOMA DE FRIO + chuva/neve forte: nevasca
export const TRILHAS_NEVASCA = [
    {
        nome: 'nevasca', bpm: 72, raiz: 49, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: 1, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7] }, { r: -2, q: [0, 3, 7] }],
        baixo: { 0: 0, 6: 0, 8: 0 }, baixoLen: 5,
        arp: [0, 4, 8, 12], arpTipo: 'cristal',
        leadTipo: 'violoncelo', leadCorte: 800, padCorte: 900, padTipo: 'padGelo',
        kick: [0, 8, 11], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'neve', passos: [2, 6, 10, 14], vol: 0.05 }, { tipo: 'sininhos', passos: [12], vol: 0.018 }],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.16, arp: 0.034, baixo: 0.2, pad: 0.055, kick: 0.13, snare: 0, hat: 0.02 }
    }
];
// ⛈️ Trilhas de tempestade (noite + chuva): graves, taiko distante e vidro
export const TRILHAS_TEMPESTADE = [
    {
        nome: 'tempestade', bpm: 68, raiz: 47, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7] }, { r: -5, q: [0, 3, 7] }],
        baixo: { 0: 0, 8: 0, 12: 7 }, baixoLen: 6,
        arp: [0, 4, 8, 12], arpTipo: 'sinoVidro',
        leadTipo: 'violoncelo', leadCorte: 650, padCorte: 600,
        kick: [0, 8], kickTipo: 'taiko', snare: [], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'tribal', passos: [6, 14], vol: 0.06 }],
        ritmos: RITMOS_NOITE, probMel: 0.65,
        v: { lead: 0.17, arp: 0.05, baixo: 0.21, pad: 0.07, kick: 0.14, snare: 0, hat: 0.03 }
    },
    {
        nome: 'trovoada-distante', bpm: 58, raiz: 50, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7, 10] }, { r: -4, q: [0, 4, 7, 11] }, { r: 5, q: [0, 3, 7, 10] }, { r: 3, q: [0, 4, 7] }],
        baixo: { 0: 0 }, baixoLen: 14,
        arp: [0, 7, 12], arpTipo: 'sinoVidro',
        leadTipo: 'flautaPan', leadCorte: 1500, padCorte: 600,
        kick: [0], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'tribal', passos: [8], vol: 0.04 }],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        v: { lead: 0.15, arp: 0.05, baixo: 0.2, pad: 0.07, kick: 0.1, snare: 0, hat: 0.02 }
    }
];
export const FELIZ = {   // 😄 festa na clareira: saltitante, palmas e pizzicato
    nome: 'festa-na-clareira', bpm: 120, raiz: 55, escala: MAIOR, swing: 0.22,
    acordes: [ac(0, 0, 4, 7), ac(5, 0, 4, 7), ac(7, 0, 4, 7), ac(0, 0, 4, 7)],
    baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 1.6,
    arp: [2, 6, 10, 14], arpTipo: 'pizzicato', leadTipo: 'marimba', leadCorte: 2800, padCorte: 1100,
    kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [3, 7, 11, 15],
    extra: [{ tipo: 'pandeiro', passos: [6, 14], vol: 0.04 }], fill: { tipo: 'clap', passos: [10, 12, 14, 15], vol: 0.07 },
    tema: [
        [[0, 7, 2], [2, 12, 2], [4, 16, 3], [8, 14, 2], [10, 12, 2], [12, 7, 4]],
        [[0, 9, 2], [2, 12, 2], [4, 17, 3], [8, 16, 2], [10, 14, 2], [12, 12, 4]],
        [[0, 11, 2], [2, 14, 2], [4, 19, 3], [8, 17, 2], [10, 14, 2], [12, 11, 2], [14, 14, 2]],
        [[0, 12, 3], [3, 16, 1], [4, 19, 4], [8, 12, 8]]
    ],
    ritmos: RITMOS_DIA, probMel: 1, harm: 0.4,
    v: { lead: 0.19, arp: 0.075, baixo: 0.19, pad: 0.03, kick: 0.18, snare: 0.09, hat: 0.035 }
};
export const AGITADA = {   // ⚡ disparada: rápida, baixo pulsando e bateria cheia
    nome: 'disparada', bpm: 146, raiz: 52, escala: MENOR, swing: 0,
    acordes: [ac(0, 0, 3, 7), ac(-4, 0, 4, 7), ac(3, 0, 4, 7), ac(-2, 0, 4, 7)],
    baixo: { 0: 0, 2: 12, 4: 0, 6: 12, 8: 0, 10: 12, 12: 0, 14: 12 }, baixoLen: 1.2,
    arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'pluck', leadTipo: 'flautaPan', leadCorte: 2600, padCorte: 900,
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    fill: { tipo: 'tom', passos: [12, 13, 14, 15], vol: 0.1 },
    tema: [
        [[0, 12, 3], [3, 12, 3], [6, 15, 2], [8, 19, 4], [12, 17, 2], [14, 15, 2]],
        [[0, 12, 6], [6, 8, 2], [8, 15, 6], [14, 17, 2]],
        [[0, 19, 3], [3, 19, 3], [6, 22, 2], [8, 19, 4], [12, 15, 4]],
        [[0, 17, 4], [4, 14, 4], [8, 10, 2], [10, 14, 2], [12, 17, 4]]
    ],
    ritmos: RITMOS_DIA, probMel: 1,
    v: { lead: 0.16, arp: 0.065, baixo: 0.18, pad: 0.03, kick: 0.2, snare: 0.1, hat: 0.035 }
};
export const TRISTE = {   // 😢 saudade do acampamento: violoncelo lento e violão
    nome: 'saudade-do-acampamento', bpm: 62, raiz: 57, escala: MENOR, swing: 0,
    acordes: [ac(0, 0, 3, 7), ac(5, 0, 3, 7), ac(-4, 0, 4, 7), ac(-5, 0, 4, 7)],
    baixo: { 0: 0 }, baixoLen: 13,
    arp: [0, 3, 6, 8, 11, 14], arpTipo: 'violao', leadTipo: 'violoncelo', leadCorte: 1100, padCorte: 600,
    kick: [], snare: [], hat: [], shaker: [],
    tema: [
        [[0, 7, 6], [6, 8, 2], [8, 7, 4], [12, 3, 4]],
        [[0, 5, 8], [8, 8, 4], [12, 12, 4]],
        [[0, 12, 6], [6, 10, 2], [8, 8, 8]],
        [[0, 7, 4], [4, 2, 4], [8, -1, 8]]
    ],
    ritmos: RITMOS_CALMO, probMel: 1,
    v: { lead: 0.17, arp: 0.07, baixo: 0.15, pad: 0.05, kick: 0, snare: 0, hat: 0.02 }
};
export const CALMA = {   // 🍃 lago de vidro: celesta e harpa, sem bateria
    nome: 'lago-de-vidro', bpm: 66, raiz: 53, escala: [0, 2, 4, 6, 7, 9, 11], swing: 0,
    acordes: [ac(0, 0, 4, 7, 11), ac(2, 0, 4, 7), ac(-3, 0, 3, 7, 10), ac(0, 0, 4, 7, 11)],
    baixo: { 0: 0, 10: 7 }, baixoLen: 7,
    arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'harpa', leadTipo: 'celesta', leadCorte: 2600, padCorte: 750,
    kick: [], snare: [], hat: [], shaker: [],
    tema: [
        [[0, 16, 6], [8, 19, 4], [12, 23, 4]],
        [[0, 21, 8], [8, 18, 8]],
        [[0, 19, 4], [4, 16, 4], [8, 12, 8]],
        [[0, 14, 4], [4, 11, 4], [8, 12, 8]]
    ],
    ritmos: RITMOS_CALMO, probMel: 1,
    v: { lead: 0.13, arp: 0.055, baixo: 0.14, pad: 0.055, kick: 0, snare: 0, hat: 0.02 }
};
// 🌧️ Trilhas de chuva (só de dia; a noite mantém as trilhas noturnas)
export const TRILHAS_CHUVA = [
    {
        nome: 'chuva-suave', bpm: 70, raiz: 55, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 4, 7, 11] }, { r: -3, q: [0, 3, 7, 10] }, { r: 5, q: [0, 4, 7, 11] }, { r: 7, q: [0, 4, 7, 10] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 6,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'harpa',
        leadTipo: 'ocarina', leadCorte: 2200, padCorte: 700,
        kick: [], snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'madeira', passos: [6, 14], vol: 0.035 }],
        ritmos: RITMOS_CALMO, probMel: 0.75,
        v: { lead: 0.17, arp: 0.055, baixo: 0.17, pad: 0.06, kick: 0, snare: 0, hat: 0.02 }
    },
    {
        nome: 'garoa-melancolica', bpm: 60, raiz: 52, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7, 10] }],
        baixo: { 0: 0 }, baixoLen: 12,
        arp: [0, 6, 12], arpTipo: 'kalimba',
        leadTipo: 'sino', leadCorte: 1800, padCorte: 650,
        kick: [], snare: [], hat: [], shaker: [],
        ritmos: RITMOS_CALMO, probMel: 0.7,
        v: { lead: 0.15, arp: 0.06, baixo: 0.17, pad: 0.065, kick: 0, snare: 0, hat: 0.02 }
    }
];
// 🩸 LUA DE SANGUE: música exclusiva (escala frígia/diminuta, batida de coração, cello e stabs dissonantes)
const TRILHA_LUA_SANGUE = {
    sangue: true, nome: 'lua-de-sangue', bpm: 80, raiz: 45, escala: [0, 1, 3, 5, 6, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 3, 6] }, { r: 1, q: [0, 3, 7] }, { r: -2, q: [0, 3, 6] }, { r: 6, q: [0, 3, 6] }],
    baixo: { 0: 0, 3: 0, 8: 0, 11: 1, 14: 0 }, baixoLen: 4,
    arp: [0, 3, 6, 10, 14], arpTipo: 'sino',
    leadTipo: 'violoncelo', leadCorte: 750, padCorte: 600,
    kick: [0, 2, 8, 10], kickTipo: 'kickSuave', snare: [4, 12], hat: [], shaker: [6, 14],
    stab: [0],
    ritmos: RITMOS_NOITE, probMel: 0.8,
    v: { lead: 0.2, arp: 0.05, baixo: 0.22, pad: 0.07, kick: 0.24, snare: 0.1, hat: 0.03 }
};
const TRILHA_LUA_RUBRA = {   // 🩸 segunda trilha da Lua de Sangue: frígio dominante, taiko pesado e violoncelo
    sangue: true, nome: 'lua-rubra', bpm: 92, raiz: 43, escala: [0, 1, 4, 5, 7, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 4, 7] }, { r: 1, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }, { r: -2, q: [0, 3, 7] }],
    baixo: { 0: 0, 2: 0, 3: 0, 6: 0, 8: 0, 10: 1, 11: 0, 14: 1 }, baixoLen: 2,
    arp: [0, 3, 6, 10, 14], arpTipo: 'sinoVidro',
    leadTipo: 'violoncelo', leadCorte: 750, padCorte: 600,
    kick: [0, 2, 8, 10], kickTipo: 'taiko', snare: [4, 12], hat: [], shaker: [],
    stab: [0],
    extra: [{ tipo: 'tribal', passos: [6, 14], vol: 0.08 }, { tipo: 'pandeiro', passos: [3, 11], vol: 0.04 }],
    ritmos: RITMOS_NOITE, probMel: 0.85,
    v: { lead: 0.2, arp: 0.055, baixo: 0.22, pad: 0.07, kick: 0.2, snare: 0.1, hat: 0.03 }
};
export const TRILHAS_SANGUE = [TRILHA_LUA_SANGUE, TRILHA_LUA_RUBRA];
