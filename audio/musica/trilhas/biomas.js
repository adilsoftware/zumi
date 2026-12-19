// Trilhas especificas de biomas (Pantano, Floresta Temperada, Frio) e eventos (Tempestade com Raios, Lua de Sangue)
import './mundo.js';
import {
    RITMOS_CALMO,
    RITMOS_NOITE,
    MAIOR,
    MENOR,
    DORICO,
    MIXO,
    LIDIO,
    PENTA,
    PENTAm,
    FRIGIO,
    FRIGIO_DOM,
    LOCRIO,
    HARM,
    P,
    faixa,
    criar,
    COLCHEIAS,
    ESPACADO
} from '../teoria.js';

// ───────── BIOMA PANTANO (umido, abafado, grave e primitivo) ─────────
export const PANTANO_DIA = [
    faixa('nevoa-do-pantano', 68, 45, DORICO, '0m 5M 0m -2M', 'tribal', 'flautaGrave', 'fagote -12 0.45', 'cordaGrave esp',
        ['kalimba 3,11 2 12 2 0.032', 'violoncelo 0 0 0 14 0.04'],
        '0:12:6 6:15:2 8:14:4 12:10:4 | 0:9:8 8:12:4 12:14:4 | 0:15:6 6:12:2 8:7:8 | 0:10:8 8:12:8',
        {
            leadCorte: 1150, padCorte: 540,
            extra: [P('gota', [5, 13], 0.045), P('conga', [4, 12], 0.045), P('bongo', [7, 15], 0.04)],
            v: { lead: 0.16, arp: 0.055, baixo: 0.19, pad: 0.04, kick: 0.13 }
        }),
    faixa('brejo-primitivo', 78, 43, PENTAm, '0m 0m 3M -2M', 'tribal', 'fagote', 'flautaGrave 12 0.35', 'kalimba sinc',
        ['cordaGrave 0,8 0 0 6 0.045', 'ocarina 8 2 12 6 0.025'],
        '0:12:3 3:15:3 6:17:2 8:19:8 | 0:15:4 4:12:4 8:10:8 | 0:17:4 4:15:4 8:12:8 | 0:10:6 6:12:2 8:7:8',
        {
            leadCorte: 950, padCorte: 520,
            extra: [P('tribal', [2, 10], 0.055), P('gota', [6, 14], 0.04), P('madeira', [3, 11], 0.03)],
            v: { lead: 0.17, arp: 0.05, baixo: 0.2, pad: 0.038, kick: 0.15 }
        }),
    faixa('eco-da-lagoa', 60, 48, FRIGIO, '0m 1M 0m -2m', 'sereno', 'flautaGrave', 'violoncelo -12 0.4', 'cordaGrave contra',
        ['fagote 0 0 0 12 0.045', 'sino 12 2 24 4 0.015'],
        '0:12:8 8:13:8 | 0:17:8 8:13:4 12:12:4 | 0:15:6 6:13:2 8:10:8 | 0:10:8 8:7:8',
        {
            leadCorte: 1100, padCorte: 500,
            extra: [P('gota', [3, 9, 15], 0.04), P('conga', [6, 14], 0.035)],
            v: { lead: 0.15, arp: 0.048, baixo: 0.18, pad: 0.045 }
        }),
    faixa('lamacal-silencioso', 56, 43, DORICO, '0m 5m -2M 0m', 'nada', 'fagote', 'flautaGrave 12 0.35', 'cordaGrave esp',
        ['kalimba 6,14 2 12 3 0.028', 'violoncelo 0 0 0 14 0.038'],
        '0:12:8 8:14:8 | 0:15:6 6:12:2 8:7:8 | 0:10:8 8:14:4 12:12:4 | 0:7:16',
        {
            leadCorte: 880, padCorte: 480,
            extra: [P('gota', [4, 12], 0.042)],
            v: { lead: 0.15, arp: 0.045, baixo: 0.19, pad: 0.048 }
        }),
    faixa('cipos-no-brejo', 74, 46, PENTAm, '0m -2M 3M 0m', 'tribal', 'flautaGrave', 'cordaGrave -12 0.4', 'kalimba contra',
        ['fagote 0,8 0 0 6 0.04', 'ocarina 8 2 12 6 0.022'],
        '0:12:4 4:15:4 8:17:8 | 0:19:6 6:17:2 8:12:8 | 0:15:4 4:12:4 8:10:8 | 0:12:12 12:7:4',
        {
            leadCorte: 1020, padCorte: 520,
            extra: [P('conga', [3, 11], 0.045), P('gota', [7, 15], 0.04), P('madeira', [5, 13], 0.025)],
            v: { lead: 0.16, arp: 0.05, baixo: 0.19, pad: 0.04, kick: 0.13 }
        })
];

export const PANTANO_NOITE = [
    faixa('raizes-submersas', 58, 43, LOCRIO, '0dim 1M 0dim -2m', 'pulso', 'fagote', 'violoncelo -12 0.45', 'cordaGrave esp',
        ['coro 0 0 12 14 0.018', 'flautaGrave 8 2 12 8 0.025'],
        '0:12:8 8:13:8 | 0:18:8 8:13:8 | 0:15:6 6:13:2 8:10:8 | 0:12:16',
        {
            leadCorte: 880, padCorte: 480,
            extra: [P('gota', [4, 11], 0.045), P('tribal', [6, 14], 0.05), P('sinoGrave', [0], 0.022)],
            v: { lead: 0.16, arp: 0.045, baixo: 0.2, pad: 0.05, kick: 0.13 }
        }),
    faixa('vigilia-no-lodo', 64, 45, FRIGIO, '0m 1M -4M 0m', 'deserto', 'violoncelo', 'fagote -12 0.45', 'kalimba esp',
        ['flautaGrave 4,12 1 12 4 0.03', 'sinoVidro 14 2 24 2 0.014'],
        '0:7:8 8:12:8 | 0:13:8 8:8:8 | 0:15:6 6:13:2 8:12:8 | 0:10:8 8:7:8',
        {
            leadCorte: 850, padCorte: 480,
            extra: [P('gota', [2, 10], 0.04), P('conga', [4, 12], 0.045), P('madeira', [7, 15], 0.025)],
            v: { lead: 0.16, arp: 0.042, baixo: 0.2, pad: 0.05, kick: 0.12 }
        }),
    {
        nome: 'pantano-profundo', bpm: 62, raiz: 46, escala: HARM, swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 7,
        arp: [0, 5, 10], arpTipo: 'cordaGrave',
        leadTipo: 'fagote', leadCorte: 920, padCorte: 500,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'gota', passos: [3, 11], vol: 0.04 }, { tipo: 'tribal', passos: [6, 14], vol: 0.045 }],
        ritmos: RITMOS_NOITE, probMel: 0.65,
        v: { lead: 0.16, arp: 0.05, baixo: 0.2, pad: 0.055, kick: 0.14, snare: 0, hat: 0 }
    },
    faixa('olhos-na-agua-escura', 54, 42, FRIGIO, '0m 1M 0m -2m', 'nada', 'violoncelo', 'fagote -12 0.45', 'cordaGrave esp',
        ['coro 0 0 12 15 0.016', 'sinoGrave 0 2 24 10 0.015'],
        '0:12:8 8:13:8 | 0:15:10 10:13:6 | 0:12:8 8:8:8 | 0:10:8 8:7:8',
        {
            leadCorte: 820, padCorte: 460,
            extra: [P('gota', [5, 13], 0.042), P('tribal', [8], 0.04)],
            v: { lead: 0.16, arp: 0.045, baixo: 0.19, pad: 0.05 }
        }),
    faixa('sussurro-dos-juncos', 66, 45, DORICO, '0m -4M 5m 0m', 'pulso', 'flautaGrave', 'fagote -12 0.4', 'kalimba esp',
        ['cordaGrave 4,12 1 0 4 0.035', 'sinoVidro 12 2 24 4 0.014'],
        '0:7:6 6:10:2 8:12:8 | 0:14:8 8:8:8 | 0:12:6 6:10:2 8:7:8 | 0:5:8 8:7:8',
        {
            leadCorte: 950, padCorte: 480,
            extra: [P('gota', [2, 10], 0.04), P('conga', [6, 14], 0.04)],
            v: { lead: 0.15, arp: 0.048, baixo: 0.19, pad: 0.048, kick: 0.12 }
        })
];

// ───────── BIOMA FLORESTA TEMPERADA (rustica, viva, organica) ─────────
export const FLORESTA_DIA = [
    faixa('clareira-rustica', 96, 55, MAIOR, '0M 5M -3m 7M', 'passeio', 'flautaPan', 'violao -12 0.35', 'harpa col',
        ['ocarina 8 2 12 6 0.03', 'violoncelo 0 0 0 12 0.04'],
        '0:7:4 4:12:4 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:14:4 4:12:4 8:9:8 | 0:11:4 4:14:4 8:7:8',
        { extra: [P('madeira', [6, 14], 0.035), P('bongo', [3, 11], 0.04)] }),
    faixa('senda-dos-pinheiros', 106, 57, DORICO, '0m 5M -2M 0m', 'rio', 'ocarina', 'flauta 12 0.3', 'violao col',
        ['marimba 4,12 2 12 2 0.035', 'violoncelo 0 0 0 14 0.038'],
        '0:12:4 4:14:2 6:15:2 8:19:8 | 0:17:4 4:14:4 8:9:8 | 0:15:4 4:12:4 8:10:8 | 0:14:6 6:12:2 8:7:8',
        { extra: [P('bongo', [6, 14], 0.045), P('madeira', [2, 10], 0.03)] }),
    faixa('brisa-no-bosque', 88, 60, MIXO, '0M -2M 5M 0M', 'sereno', 'violao', 'flautaPan 12 0.3', 'harpa sinc',
        ['pizzicato 4,12 1 12 2 0.04', 'celesta 8 2 24 4 0.02'],
        '0:7:6 6:10:2 8:12:8 | 0:14:4 4:10:4 8:5:8 | 0:12:4 4:16:4 8:17:8 | 0:14:6 6:12:2 8:7:8',
        { v: { lead: 0.17 } })
];

// ───────── BIOMA CAMPINA FLORIDA (aberto, luminoso, pastoral e leve) ─────────
export const CAMPINA_DIA = [
    faixa('campo-de-flores', 102, 60, LIDIO, '0M7 2M -3m7 2M', 'passeio', 'flauta', 'celesta 12 0.25', 'harpa col',
        ['ocarina 8 2 12 6 0.025', 'violao 0,8 0 12 4 0.035'],
        '0:7:4 4:11:4 8:16:8 | 0:18:6 6:14:2 8:9:8 | 0:16:4 4:12:4 8:19:8 | 0:18:8 8:14:8'),
    faixa('vento-nos-campos', 92, 62, MAIOR, '0M 5M -3m 7M', 'sereno', 'ocarina', 'harpa 0 0.35', 'violao col',
        ['celesta 6,14 2 24 4 0.022', 'flautaPan 8 1 12 6 0.025'],
        '0:12:6 6:16:2 8:19:8 | 0:17:4 4:12:4 8:9:8 | 0:16:6 6:12:2 8:7:8 | 0:11:4 4:14:4 8:12:8'),
    faixa('borboletas-e-vento', 84, 58, PENTA, '0M -3m 5M 0M', 'sereno', 'flautaPan', 'celesta 12 0.25', 'harpa sinc',
        ['violao 0,8 0 12 6 0.03', 'ocarina 8 2 12 6 0.02'],
        '0:16:6 6:14:2 8:12:8 | 0:9:6 6:12:2 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:14:6 6:12:2 8:7:8')
];

export const CAMPINA_NOITE = [
    faixa('ceu-aberto', 64, 57, MAIOR, '0M7 -3m7 5M7 7sus', 'sereno', 'celesta', 'flautaPan -12 0.35', 'harpa col',
        ['sinoVidro 8 2 24 6 0.02', 'violao 0,8 0 12 6 0.03'],
        '0:11:8 8:16:8 | 0:12:6 6:16:2 8:19:8 | 0:17:8 8:12:8 | 0:14:16'),
    faixa('noite-no-descampado', 58, 55, LIDIO, '0M7 2M -3m7 0M7', 'nada', 'flautaPan', 'violoncelo -12 0.35', 'harpa esp',
        ['celesta 4,12 2 24 4 0.02', 'sinoVidro 10 2 24 6 0.015'],
        '0:11:8 8:16:8 | 0:18:8 8:14:8 | 0:16:6 6:12:2 8:9:8 | 0:11:16')
];

export const FLORESTA_NOITE = [
    faixa('sombras-entre-troncos', 66, 52, MENOR, '0m -4M 5m 7M', 'sereno', 'flautaGrave', 'violoncelo -12 0.45', 'violao col',
        ['harpa 6,14 2 24 4 0.024', 'sino 0 2 24 8 0.014'],
        '0:7:8 8:12:8 | 0:8:8 8:15:8 | 0:12:6 6:10:2 8:8:8 | 0:7:8 8:11:8',
        { leadCorte: 1400, padCorte: 620 }),
    faixa('fogueira-entre-arvores', 72, 50, DORICO, '0m 5M 0m -2M', 'valsa', 'violoncelo', 'ocarina 12 0.3', 'violao valsa',
        ['flautaGrave 4 1 12 6 0.03', 'kalimba 8 2 24 4 0.022'],
        '0:12:4 4:14:4 8:15:4 | 0:17:6 6:14:2 8:9:4 | 0:12:4 4:15:4 8:19:4 | 0:14:8 8:10:4',
        { leadCorte: 1450, padCorte: 640 })
];

// ───────── BIOMA FRIO / NEVE (complementos cristalinos) ─────────
export const FRIO_EXTRA_DIA = [
    criar('eco-glacial', 76, 65, LIDIO, '0M7 2M -3m7 0M7', '0:11:6 6:14:2 8:18:8 | 0:21:8 8:18:8 | 0:19:6 6:16:2 8:12:8 | 0:14:16',
        {
            arp: ESPACADO, arpTipo: 'cristal', leadTipo: 'sinoGelo', leadCorte: 2800, padCorte: 1300, padTipo: 'padGelo',
            extra: [P('sininhos', [8], 0.024), P('neve', [4, 12], 0.024)],
            v: { lead: 0.12, arp: 0.042, pad: 0.042 }
        }),
    criar('horizonte-branco', 68, 62, MAIOR, '0M7 5M7 -3m7 7sus', '0:16:8 8:12:8 | 0:17:6 6:16:2 8:12:8 | 0:12:8 8:16:8 | 0:14:16',
        {
            arp: COLCHEIAS, arpTipo: 'celesta', leadTipo: 'flauta', leadCorte: 2400, padCorte: 1200, padTipo: 'padGelo',
            baixo: { 0: 0, 8: 7 }, baixoLen: 6,
            extra: [P('neve', [4, 12], 0.024)],
            v: { lead: 0.13, arp: 0.04, pad: 0.045 }
        })
];

export const FRIO_EXTRA_NOITE = [
    criar('estrelas-no-gelo', 58, 57, MENOR, '0m -4M 3M 7sus', '0:12:8 8:15:8 | 0:20:8 8:15:8 | 0:19:8 8:14:8 | 0:12:16',
        {
            arp: COLCHEIAS, arpTipo: 'cristal', leadTipo: 'celesta', leadCorte: 2500, padCorte: 1100, padTipo: 'padGelo',
            baixo: { 0: 0 }, baixoLen: 14,
            extra: [P('gelo', [6, 14], 0.02)],
            v: { lead: 0.11, arp: 0.036, pad: 0.048 }
        })
];

// ───────── TEMPESTADE COM RAIOS (diurna e noturna com acentuacao dinamica) ─────────
export const TEMPESTADE_DIA = [
    faixa('nuvens-carregadas', 88, 48, MENOR, '0m -4M 5m 7M', 'pulso', 'violoncelo', 'flautaPan 12 0.3', 'pizzicato sinc',
        ['metais 0 0 12 5 0.022', 'sinoVidro 8 2 24 4 0.018'],
        '0:12:6 6:15:2 8:19:8 | 0:20:6 6:15:2 8:12:8 | 0:17:4 4:15:4 8:12:8 | 0:14:8 8:11:8',
        {
            leadCorte: 1300, padCorte: 620,
            extra: [P('trovao', [0], 0.04), P('tribal', [6, 14], 0.045)],
            v: { lead: 0.16, arp: 0.05, baixo: 0.19, pad: 0.05, kick: 0.15 }
        }),
    faixa('relampago-no-horizonte', 102, 50, DORICO, '0m 5M -2M 0m', 'marcha', 'metais', 'violoncelo -12 0.45', 'pizzicato col',
        ['coro 0 0 12 12 0.02', 'sino 4,12 2 24 3 0.018'],
        '0:12:4 4:14:2 6:15:2 8:19:8 | 0:17:4 4:14:4 8:9:8 | 0:15:4 4:10:4 8:14:8 | 0:12:12 12:7:4',
        {
            leadCorte: 1500, padCorte: 650,
            extra: [P('taiko', [0, 8], 0.07), P('trovao', [0], 0.045)],
            v: { lead: 0.11, arp: 0.05, baixo: 0.2, pad: 0.045, kick: 0.17 }
        })
];

export const TEMPESTADE_NOITE_EXTRA = [
    faixa('furia-dos-ceus', 96, 45, FRIGIO, '0m 1M -4M 7M', 'epico', 'violoncelo', 'coro 12 0.35', 'sinoVidro sinc',
        ['metais 0 0 12 6 0.025', 'stab 8 2 12 3 0.02'],
        '0:12:6 6:13:2 8:12:8 | 0:17:6 6:13:2 8:8:8 | 0:15:4 4:13:4 8:10:8 | 0:11:8 8:7:8',
        {
            leadCorte: 1200, padCorte: 580,
            extra: [P('trovao', [0], 0.055), P('tribal', [6, 14], 0.06)],
            v: { lead: 0.17, arp: 0.05, baixo: 0.21, pad: 0.055, kick: 0.16 }
        }),
    faixa('trovoes-na-escuridao', 76, 43, MENOR, '0m -4M 5m 7M', 'pulso', 'violoncelo', 'flautaGrave 12 0.35', 'sino esp',
        ['coro 0 0 12 14 0.022', 'stab 8 2 12 3 0.018'],
        '0:12:8 8:15:8 | 0:20:8 8:15:8 | 0:17:6 6:15:2 8:12:8 | 0:11:8 8:7:8',
        {
            leadCorte: 1100, padCorte: 550,
            extra: [P('trovao', [0, 8], 0.05), P('taiko', [0], 0.075)],
            v: { lead: 0.16, arp: 0.045, baixo: 0.2, pad: 0.055, kick: 0.15 }
        })
];

// ───────── LUA DE SANGUE (sinistra, pulsante, tribal e dissonante) ─────────
export const SANGUE_EXTRA = [
    faixa('eclipse-carmesim', 104, 43, LOCRIO, '0dim 1M 0dim -2m', 'epico', 'metais', 'coro 0 0.45', 'pizzicato sinc',
        ['violoncelo 0,8 0 12 5 0.03', 'stab 4,12 2 12 2 0.024'],
        '0:12:4 4:13:2 6:15:2 8:18:8 | 0:17:4 4:13:4 8:10:8 | 0:18:4 4:15:4 8:12:8 | 0:13:8 8:10:8',
        {
            sangue: true, leadCorte: 1400, padCorte: 580,
            extra: [P('tribal', [3, 6, 11, 14], 0.075), P('conga', [4, 12], 0.055)],
            v: { lead: 0.12, arp: 0.05, baixo: 0.21, pad: 0.045, kick: 0.19 }
        }),
    faixa('ritual-de-cinzas', 84, 45, FRIGIO_DOM, '0M 1M -2m 0M', 'pulso', 'violoncelo', 'fagote -12 0.45', 'sinoVidro esp',
        ['coro 0 1 12 14 0.022', 'stab 8 2 12 3 0.022'],
        '0:12:6 6:13:2 8:16:8 | 0:17:6 6:13:2 8:12:8 | 0:15:4 4:13:4 8:10:8 | 0:13:8 8:12:8',
        {
            sangue: true, leadCorte: 1200, padCorte: 560,
            extra: [P('taiko', [0, 3, 8, 11], 0.09), P('tribal', [6, 14], 0.07)],
            v: { lead: 0.18, arp: 0.048, baixo: 0.21, pad: 0.05, kick: 0.18 }
        })
];
SANGUE_EXTRA.forEach(c => { c.sangue = true; });