// Volta ao mundo
import {
    MAIOR,
    MENOR,
    TIPOS,
    DORICO,
    MIXO,
    LIDIO,
    PENTA,
    PENTAm,
    P,
    GROOVES,
    ARPS,
    faixa,
    HARM,
    FRIGIO,
    FRIGIO_DOM,
    LOCRIO
} from '../teoria.js';

// ═════════════════════ VOLTA AO MUNDO: +50 TRILHAS DE ESTILOS DIFERENTES ═════════════════════
// comp: 12 = valsa ou compasso composto (jiga, blues); 20 = cinco tempos
Object.assign(GROOVES, {
    baiao:    { baixo: { 0: 0, 3: 0, 6: 7, 8: 0, 11: 0, 14: 7 }, baixoLen: 2, kick: [0, 3, 8, 11], shaker: [0, 2, 4, 6, 8, 10, 12, 14], extra: [P('guizo', [6, 14], 0.04), P('clap', [4, 12], 0.025)] },
    samba:    { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 3, kick: [4, 12], shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], extra: [P('pandeiro', [0, 3, 7, 10], 0.045), P('clave', [2, 5, 8, 11, 14], 0.022)], swing: 0.14 },
    bossa:    { baixo: { 0: 0, 6: 7, 8: 7, 14: 0 }, baixoLen: 3.5, shaker: [0, 2, 4, 6, 8, 10, 12, 14], extra: [P('clave', [0, 3, 6, 10, 12], 0.025)] },
    maracatu: { baixo: { 0: 0, 7: 0, 10: 7 }, baixoLen: 3, kick: [0, 3, 7, 10, 12], kickTipo: 'taiko', snare: [2, 6, 14, 15], extra: [P('bigorna', [0, 4, 8, 12], 0.025)] },
    frevo:    { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 2, kick: [0, 8], snare: [2, 6, 7, 10, 14, 15], hat: [4, 12] },
    tango:    { baixo: { 0: 0, 4: 0, 8: 7, 12: 0, 14: 7 }, baixoLen: 1.5, kick: [0, 4, 8, 12], kickTipo: 'kickSuave', snare: [14, 15] },
    flamenco: { baixo: { 0: 0, 6: 0, 10: 7 }, baixoLen: 3, extra: [P('clap', [3, 6, 8, 10], 0.05), P('clave', [0, 12], 0.035), P('conga', [14, 15], 0.045)] },
    jiga:     { comp: 12, baixo: { 0: 0, 6: 7 }, baixoLen: 4, kick: [0, 6], extra: [P('pandeiro', [3, 9], 0.045), P('madeira', [2, 5, 8, 11], 0.025)] },
    blues:    { comp: 12, baixo: { 0: 0, 3: 4, 6: 7, 9: 9 }, baixoLen: 2.4, kick: [0, 6], snare: [3, 9], hat: [0, 2, 3, 5, 6, 8, 9, 11] },
    reggae:   { baixo: { 0: 0, 3: 0, 10: 7, 12: 4 }, baixoLen: 2.5, kick: [8], extra: [P('madeira', [4, 8, 12], 0.04), P('hat', [2, 6, 10, 14], 0.03)], swing: 0.2 },
    deserto:  { baixo: { 0: 0, 8: 0 }, baixoLen: 6, kick: [0, 8], kickTipo: 'kickSuave', extra: [P('bongo', [3, 6, 10, 11], 0.055), P('pandeiro', [14], 0.04)] },
    andes:    { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 3, kick: [0, 8], kickTipo: 'kickSuave', shaker: [2, 3, 6, 7, 10, 11, 14, 15] },
    faroeste: { baixo: { 0: 0, 8: 7 }, baixoLen: 2, extra: [P('madeira', [0, 3, 4, 8, 11, 12], 0.035), P('bongo', [6, 14], 0.03)] },
    cinco:    { comp: 20, baixo: { 0: 0, 6: 7, 12: 0, 16: 7 }, baixoLen: 3.5, kick: [0, 12], snare: [6, 16], shaker: [2, 4, 8, 10, 14, 18] },
    forja:    { baixo: { 0: 0, 4: 0, 8: 0, 12: 7 }, baixoLen: 2, kick: [0, 8], kickTipo: 'taiko', extra: [P('bigorna', [4, 10, 12], 0.05), P('tom', [14], 0.06)] },
    acao:     { baixo: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 0, 10: 0, 12: 12, 14: 10 }, baixoLen: 1.2, kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 5, 9, 13] },
    quebrado: { baixo: { 0: 0, 3: 0, 7: 10, 10: 7, 13: 0 }, baixoLen: 1.8, kick: [0, 7, 10], snare: [4, 13], hat: [0, 2, 6, 8, 11, 14] },
    ninar:    { comp: 12, baixo: { 0: 0 }, baixoLen: 10 }
});
const JIGA = [0, 2, 3, 5, 6, 8, 9, 11], ARABE = [0, 1, 4, 5, 7, 8, 11], JAPAO = [0, 1, 5, 7, 8], BLUES = [0, 3, 4, 5, 6, 7, 10], CIGANA = [0, 2, 3, 6, 7, 8, 11], INTEIROS = [0, 2, 4, 6, 8, 10];
TIPOS.aug = [0, 4, 8];
Object.assign(ARPS, { jiga: JIGA, tres: [0, 3, 6, 9], reg: [2, 6, 10, 14], cinco: [0, 4, 6, 10, 12, 16], baiao: [2, 6, 7, 10, 14, 15], todos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] });
// 🇧🇷 RITMOS BRASILEIROS (10)
export const BRASIL = [
    faixa('baiao-da-estrada', 108, 55, MIXO, '0M 0M 5M 0M', 'baiao', 'flautaPan', 'ocarina 0 0.4', 'violao baiao', ['triangle 2,10 2 24 1 0.015', 'pizzicato 4,12 1 12 2 0.04'],
        '0:7:2 2:10:2 4:12:2 6:10:2 8:7:3 11:4:5 | 0:7:2 2:10:2 4:12:4 8:16:2 10:14:2 12:12:4 | 0:9:2 2:12:2 4:17:3 7:16:1 8:14:2 10:12:2 12:9:4 | 0:10:3 3:7:3 6:4:2 8:0:8'),
    faixa('xote-da-colheita', 82, 53, MAIOR, '0M 5M 7M 0M', 'baiao', 'ocarina', 'violoncelo -12 0.3', 'violao contra', ['marimba 6,14 2 24 2 0.025', 'flauta 8 1 12 8 0.02'],
        '0:12:6 6:16:2 8:19:4 12:16:4 | 0:17:3 3:21:3 6:17:2 8:12:8 | 0:14:6 6:19:2 8:23:4 12:19:4 | 0:16:4 4:14:4 8:12:8', { swing: 0.22 }),
    faixa('samba-do-riacho', 98, 50, MAIOR, '0M -3m7 2m7 77', 'samba', 'flauta', 'marimba 0 0.35', 'violao sinc', ['kalimba 7,15 2 24 1 0.025', 'violoncelo 0 0 0 7 0.025'],
        '2:16:1 3:19:3 6:16:2 8:12:2 11:14:3 14:16:2 | 2:12:1 3:16:3 6:19:4 11:16:5 | 2:17:1 3:14:3 6:9:2 8:14:2 11:17:3 14:21:2 | 0:19:3 3:17:3 6:14:4 11:11:5'),
    faixa('bossa-do-entardecer', 76, 53, MAIOR, '0M7 2m7 77 0M7', 'bossa', 'flautaPan', 'celesta 12 0.25', 'violao sinc', ['violoncelo 0 1 0 14 0.03', 'harpa 12 2 24 4 0.02'],
        '3:11:3 6:12:4 10:11:6 | 3:9:3 6:12:4 10:17:6 | 3:17:3 6:14:4 10:11:6 | 0:16:6 6:12:2 8:7:8'),
    faixa('chorinho-ligeiro', 112, 57, MENOR, '0m 5m 77 0m', 'samba', 'flauta', 'violao -12 0.35', 'pluck contra', ['marimba 0,8 2 12 2 0.03', 'pizzicato 12 1 24 2 0.025'],
        '0:12:1 1:11:1 2:12:2 4:15:2 6:19:2 8:15:1 9:14:1 10:12:2 12:7:4 | 0:17:1 1:15:1 2:17:2 4:20:2 6:24:2 8:20:2 10:17:2 12:12:4 | 0:14:1 1:12:1 2:14:2 4:17:2 6:20:2 8:17:2 10:14:2 12:11:4 | 0:12:2 2:15:2 4:19:2 6:24:2 8:12:8', { escala: HARM.concat(10) }),
    faixa('maracatu-da-fogueira', 94, 48, MIXO, '0M 0M -2M 0M', 'maracatu', 'metais', 'coro 0 0.35', 'marimba quatro', ['flautaPan 8 2 24 4 0.025', 'violoncelo 0 0 0 14 0.025'],
        '0:12:3 3:12:3 6:16:2 8:19:8 | 2:19:2 4:16:2 7:12:3 10:16:6 | 0:14:3 3:14:3 6:17:2 8:10:8 | 0:16:4 4:12:4 8:12:8', { v: { lead: 0.09 } }),
    faixa('modinha-ao-luar', 62, 52, HARM, '0m 5m 77 0m', 'valsa', 'violoncelo', 'flautaPan 12 0.25', 'violao valsa', ['celesta 8 2 24 4 0.018', 'harpa 6 1 12 6 0.025'],
        '0:7:4 4:12:4 8:15:4 | 0:17:6 6:15:2 8:12:4 | 0:14:4 4:11:4 8:8:4 | 0:7:12'),
    faixa('frevo-dos-passaros', 138, 58, MAIOR, '0M 5M 7M 0M', 'frevo', 'metais', 'flauta 12 0.35', 'pizzicato col', ['marimba 3,11 2 24 1 0.025', 'violoncelo 0,8 0 0 4 0.025'],
        '2:7:1 3:12:1 4:16:2 6:19:2 8:16:2 10:12:2 12:19:4 | 2:9:1 3:12:1 4:17:2 6:21:2 8:17:2 10:12:2 12:21:4 | 2:11:1 3:14:1 4:19:2 6:23:2 8:26:4 12:23:4 | 0:24:2 2:19:2 4:16:2 6:12:2 8:12:8', { v: { lead: 0.09 } }),
    faixa('ciranda-na-praia', 86, 60, MAIOR, '0M 7M 5M 0M', 'andes', 'ocarina', 'coro 0 0.2', 'kalimba col', ['violao 4,12 2 12 3 0.035', 'sino 0 0 24 6 0.015'],
        '0:4:4 4:4:4 8:7:4 12:9:4 | 0:11:8 8:7:8 | 0:9:4 4:9:4 8:12:4 12:9:4 | 0:7:4 4:4:4 8:0:8'),
    faixa('viola-caipira', 90, 52, MAIOR, '0M 5M 0M 77', 'passeio', 'violao', 'violao 4 0.55', 'pluck sinc', ['ocarina 8 2 12 8 0.022', 'violoncelo 0 0 0 14 0.025'],
        '0:12:3 3:14:3 6:16:2 8:12:4 12:7:4 | 0:17:3 3:16:3 6:12:2 8:9:8 | 0:7:3 3:12:3 6:16:2 8:19:8 | 0:17:4 4:14:4 8:11:4 12:14:4', { v: { lead: 0.17 } })
];
// 🌍 PELO MUNDO (10)
export const MUNDO = [
    faixa('tango-da-meia-noite', 104, 50, HARM, '0m 5m 7M 0m', 'tango', 'violoncelo', 'metais 12 0.2', 'pizzicato quatro', ['violoncelo 0,8 1 12 3 0.025', 'sino 12 2 24 4 0.012'],
        '0:7:6 6:8:1 7:7:1 8:12:4 12:15:4 | 0:17:6 6:15:2 8:12:8 | 0:14:3 3:11:3 6:8:2 8:7:4 12:11:4 | 0:12:4 4:7:4 8:12:2 10:0:6'),
    faixa('patio-flamenco', 100, 52, FRIGIO_DOM, '0M 1M 0M -2m', 'flamenco', 'violao', 'violoncelo -12 0.25', 'pluck sinc', ['pizzicato 3,9 2 24 2 0.025', 'flautaPan 8 1 12 8 0.018'],
        '0:12:2 2:13:2 4:16:2 6:13:2 8:12:8 | 0:13:2 2:17:2 4:20:4 8:17:2 10:13:6 | 0:19:3 3:17:1 4:16:4 8:13:2 10:12:6 | 0:17:2 2:13:2 4:10:4 8:12:8', { v: { lead: 0.18 } }),
    faixa('jiga-do-trevo', 116, 62, DORICO, '0m -2M 0m 5M', 'jiga', 'flauta', 'violao -12 0.3', 'harpa tres', ['pizzicato 6 2 12 3 0.03', 'violoncelo 0 0 -12 11 0.025'],
        '0:12:2 2:14:1 3:15:2 5:14:1 6:12:2 8:7:1 9:12:3 | 0:10:2 2:14:1 3:17:2 5:14:1 6:10:2 8:5:1 9:10:3 | 0:15:2 2:17:1 3:19:2 5:17:1 6:15:2 8:14:1 9:12:3 | 0:17:2 2:14:1 3:9:3 6:12:6'),
    faixa('blues-do-pantano', 66, 45, BLUES, '07 57 07 77', 'blues', 'ocarina', 'violoncelo -12 0.35', 'violao tres', ['metais 3,9 2 12 1 0.016', 'kalimba 11 1 24 1 0.02'],
        '0:12:2 2:15:1 3:16:3 6:19:2 8:16:1 9:12:3 | 0:17:3 3:15:2 5:12:1 6:9:6 | 0:19:2 2:18:1 3:17:3 6:15:3 9:12:3 | 0:14:3 3:11:3 6:7:6'),
    faixa('reggae-da-rede', 74, 55, MAIOR, '0M 5M -3m 7M', 'reggae', 'marimba', 'flauta 0 0.3', 'pluck reg', ['violao 2,10 1 12 1 0.03', 'sino 8 2 24 6 0.012'],
        '3:7:3 6:12:4 12:16:4 | 3:9:3 6:12:2 8:17:8 | 3:16:3 6:12:4 12:9:4 | 0:11:3 3:14:3 6:7:10'),
    faixa('jardim-do-oriente', 68, 57, JAPAO, '0sus 5m 0sus 1M', 'nada', 'flautaPan', 'kalimba 12 0.3', 'harpa sinc', ['sinoGrave 0 0 12 12 0.015', 'sinoVidro 8 2 24 4 0.015'],
        '0:12:6 6:13:2 8:19:8 | 0:17:4 4:13:4 8:12:8 | 0:19:8 8:20:4 12:12:4 | 0:13:12 12:17:4', { extra: [P('madeira', [12, 15], 0.025)] }),
    faixa('caravana-do-deserto', 92, 50, ARABE, '0M 1M 0M 5m', 'deserto', 'ocarina', 'violoncelo -12 0.4', 'pizzicato sinc', ['coro 0 0 12 15 0.018', 'sino 6 2 24 2 0.014'],
        '0:12:3 3:13:1 4:16:4 8:17:2 10:16:2 12:13:4 | 0:13:6 6:17:2 8:20:8 | 0:19:2 2:20:2 4:19:2 6:17:2 8:16:8 | 0:17:4 4:13:4 8:12:8', { escala: ARABE.concat(10) }),
    faixa('flautas-dos-andes', 96, 52, PENTAm, '0m 3M -2M 0m', 'andes', 'flautaPan', 'flautaPan 7 0.3', 'violao todos', ['pizzicato 0,8 0 12 2 0.025', 'ocarina 8 2 24 8 0.015'],
        '0:12:2 2:15:2 4:19:4 8:22:2 10:19:2 12:15:4 | 0:19:6 6:22:2 8:15:8 | 0:17:2 2:14:2 4:10:4 8:17:2 10:22:6 | 0:19:4 4:15:4 8:12:8', { v: { arp: 0.035 } }),
    faixa('duelo-ao-por-do-sol', 72, 45, MENOR, '0m -4M -2M 7M', 'faroeste', 'ocarina', 'coro 0 0.25', 'violao col', ['metais 0 0 12 6 0.015', 'sino 12 2 24 4 0.012'],
        '0:19:1 1:24:1 2:19:6 8:15:8 | 0:20:1 1:24:1 2:20:6 8:12:8 | 0:17:4 4:14:4 8:10:4 12:14:4 | 0:11:12 12:7:4', { escala: HARM.concat(10), v: { lead: 0.17 } }),
    faixa('acampamento-cigano', 120, 55, CIGANA, '0m 7M 0m 77', 'danca', 'violoncelo', 'flauta 12 0.3', 'pluck contra', ['pizzicato 0,8 0 12 2 0.035', 'marimba 6,14 2 24 1 0.02'],
        '0:12:2 2:14:2 4:15:2 6:18:2 8:19:4 12:15:4 | 0:19:3 3:20:1 4:19:4 8:14:8 | 0:24:2 2:23:2 4:20:2 6:19:2 8:18:4 12:15:4 | 0:14:3 3:11:3 6:14:2 8:19:8', { escala: CIGANA.concat(5, 10) })
];
// 🏰 FANTASIA E LENDAS (10)
export const FANTASIA = [
    faixa('taverna-do-javali', 104, 57, DORICO, '0m 5M -2M 0m', 'jiga', 'ocarina', 'violoncelo -12 0.35', 'violao tres', ['marimba 6 2 12 3 0.03', 'flauta 9 1 24 3 0.015'],
        '0:7:3 3:12:3 6:15:2 8:14:1 9:12:3 | 0:9:3 3:14:3 6:17:3 9:14:3 | 0:10:2 2:12:1 3:14:3 6:17:6 | 0:15:3 3:14:3 6:12:6'),
    faixa('patio-do-castelo', 78, 50, MAIOR, '0M 5M 0M 7M -3m 5M 7sus 0M', 'sereno', 'metais', 'flauta 12 0.3', 'harpa quatro', ['violoncelo 0 1 0 14 0.03', 'sino 0 2 24 6 0.012'],
        '0:12:4 4:12:2 6:14:2 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:16:4 4:19:4 8:24:8 | 0:23:8 8:19:8 | 0:21:4 4:19:4 8:16:8 | 0:17:4 4:21:4 8:24:8 | 0:19:6 6:14:2 8:19:8 | 0:12:16', { v: { lead: 0.09 } }),
    faixa('danca-das-fadas', 126, 65, LIDIO, '0M 2M 0M 7M', 'jiga', 'celesta', 'flauta -12 0.3', 'pizzicato jiga', ['sinoVidro 0 0 24 6 0.015', 'harpa 6 2 12 5 0.02'],
        '0:16:1 2:18:1 3:19:3 6:23:2 8:19:1 9:16:3 | 0:18:1 2:21:1 3:26:3 6:21:6 | 0:19:2 2:16:1 3:12:3 6:16:3 9:19:3 | 0:23:3 3:21:3 6:19:6', { v: { lead: 0.12 } }),
    faixa('passos-de-duende', 96, 53, INTEIROS, '0aug 2aug 0aug -2aug', 'quebrado', 'marimba', 'pizzicato -12 0.4', 'kalimba contra', ['ocarina 8 2 12 4 0.018', 'sino 15 1 24 1 0.012'],
        '0:12:1 2:14:1 3:16:2 7:20:2 10:16:2 13:12:3 | 0:14:2 3:18:2 7:22:3 10:18:6 | 0:20:1 2:16:1 3:12:2 7:16:2 10:20:2 13:24:3 | 0:22:3 4:18:3 7:14:9'),
    faixa('forja-dos-anoes', 88, 43, MENOR, '0m 0m -4M -2M', 'forja', 'coro', 'violoncelo -12 0.5', 'violoncelo quatro', ['metais 0 0 12 4 0.018', 'marimba 6,14 2 24 1 0.02'],
        '0:12:4 4:12:2 6:14:2 8:15:4 12:12:4 | 0:19:6 6:15:2 8:12:8 | 0:20:4 4:20:2 6:19:2 8:15:8 | 0:17:4 4:14:4 8:10:8', { v: { lead: 0.1 } }),
    faixa('juramento-do-cavaleiro', 100, 48, MAIOR, '0M -5M -3m 5M', 'marcha', 'violoncelo', 'metais 12 0.25', 'pizzicato col', ['coro 0 0 12 14 0.018', 'sino 0 2 24 4 0.012'],
        '0:7:3 3:7:1 4:12:8 12:14:4 | 0:16:6 6:14:2 8:11:8 | 0:12:3 3:12:1 4:16:8 12:19:4 | 0:17:8 8:21:8'),
    faixa('canto-do-bardo', 84, 55, MIXO, '0M -2M -3m 5M', 'valsa', 'flauta', 'ocarina -5 0.25', 'violao jiga', ['harpa 6 2 24 5 0.02', 'violoncelo 0 0 0 11 0.025'],
        '0:12:6 6:14:2 8:16:4 | 0:17:4 4:14:4 8:10:4 | 0:16:6 6:12:2 8:9:4 | 0:12:4 4:9:4 8:5:4'),
    faixa('ruinas-esquecidas', 56, 47, FRIGIO, '0m 1M -4M 0m', 'cinco', 'flautaPan', 'coro -12 0.25', 'sino cinco', ['violoncelo 0 0 0 19 0.03', 'cristal 14 2 24 4 0.012'],
        '0:12:8 8:13:4 12:19:8 | 0:17:12 12:13:8 | 0:20:8 8:15:4 12:12:8 | 0:19:12 12:12:8'),
    faixa('templo-submerso', 52, 49, LIDIO, '0M7 2M 6dim 0M7', 'nada', 'sinoVidro', 'coro -12 0.4', 'harpa todos', ['padGelo 0 1 12 15 0.018', 'sinoGelo 10 2 24 6 0.01'],
        '0:11:8 8:18:8 | 0:21:12 12:14:4 | 0:12:8 8:18:8 | 0:19:16', { escala: [0, 2, 4, 6, 7, 9, 10, 11], v: { lead: 0.11, arp: 0.03 } }),
    faixa('asas-do-dragao', 132, 45, HARM, '0m -4M 5m 7M', 'epico', 'metais', 'coro 0 0.4', 'pizzicato todos', ['violoncelo 0,8 0 12 6 0.03', 'sino 0 2 24 6 0.012'],
        '0:12:6 6:14:2 8:15:4 12:19:4 | 0:20:12 12:15:4 | 0:17:4 4:20:4 8:24:8 | 0:23:8 8:19:4 12:14:4', { v: { lead: 0.09, arp: 0.035 } })
];
// 🌌 NOITES CALMAS E EMOCIONANTES (10)
export const SERENAS = [
    faixa('cantiga-de-ninar', 60, 60, MAIOR, '0M 5M 7M 0M', 'ninar', 'celesta', 'flautaPan -12 0.25', 'harpa jiga', ['violoncelo 0 1 0 11 0.025', 'sinoVidro 6 2 24 5 0.012'],
        '0:16:6 6:19:3 9:16:3 | 0:17:6 6:21:6 | 0:19:3 3:17:3 6:14:6 | 0:12:12', { v: { lead: 0.12 } }),
    faixa('rio-de-estrelas', 70, 54, MAIOR, '0M7 -3m7 2m7 77', 'bossa', 'celesta', 'ocarina -12 0.25', 'harpa col', ['violoncelo 0 0 0 14 0.025', 'sinoVidro 12 2 24 4 0.012'],
        '3:19:3 6:23:4 10:19:6 | 3:16:3 6:19:4 10:12:6 | 3:17:3 6:21:4 10:14:6 | 0:17:8 8:11:8', { v: { lead: 0.12 } }),
    faixa('promessa-ao-amanhecer', 64, 57, MENOR, '0m 3M -2M 5m -4M 3M 5m 7M', 'sereno', 'violoncelo', 'flauta 12 0.3', 'violao col', ['harpa 8 2 24 8 0.018', 'coro 0 0 12 15 0.012'],
        '0:12:8 8:15:8 | 0:19:12 12:15:4 | 0:17:8 8:14:8 | 0:12:6 6:14:2 8:17:8 | 0:20:8 8:15:8 | 0:19:8 8:22:8 | 0:20:8 8:17:8 | 0:19:8 8:11:8', { escala: HARM.concat(10) }),
    faixa('vale-adormecido', 46, 53, PENTA, '0M -3m -5sus 0M', 'nada', 'flautaPan', 'violoncelo -12 0.3', 'kalimba esp', ['coro 0 1 12 15 0.012', 'celesta 10 2 24 6 0.012'],
        '0:16:12 12:14:4 | 0:12:16 | 0:14:8 8:19:8 | 0:16:16'),
    faixa('relogio-do-sotao', 60, 62, HARM, '0m 5m 7M 0m', 'cinco', 'sinoVidro', 'celesta -12 0.35', 'kalimba cinco', ['violoncelo 0 0 -12 19 0.025', 'pizzicato 12 1 0 4 0.025'],
        '0:19:4 4:15:4 8:12:4 12:15:8 | 0:20:4 4:17:4 8:12:4 12:17:8 | 0:19:4 4:14:4 8:11:4 12:8:8 | 0:12:12 12:7:8', { v: { lead: 0.1 } }),
    faixa('memorias-do-lar', 68, 55, MAIOR, '0M -1m -3m 5M', 'valsa', 'violoncelo', 'celesta 12 0.2', 'violao valsa', ['harpa 6 2 24 6 0.018', 'flauta 8 1 12 4 0.015'],
        '0:16:8 8:12:4 | 0:14:4 4:18:4 8:11:4 | 0:12:8 8:16:4 | 0:17:4 4:12:4 8:9:4', { escala: MAIOR.concat(6) }),
    faixa('mar-de-vagalumes', 80, 58, LIDIO, '0M 2M -3m 7M', 'rio', 'kalimba', 'sinoVidro 12 0.2', 'marimba col', ['flautaPan 0 1 12 12 0.015', 'violoncelo 0 0 0 14 0.025'],
        '0:7:2 3:11:3 6:12:2 8:16:8 | 0:18:3 3:14:3 6:9:10 | 4:12:4 8:16:2 10:21:6 | 0:19:4 4:14:4 8:11:8'),
    faixa('inverno-do-viajante', 58, 51, MENOR, '0m -4M 5m 7M', 'neve', 'violoncelo', 'sinoGelo 12 0.15', 'cristal sinc', ['padGelo 0 0 12 15 0.016', 'flautaPan 8 2 12 8 0.015'],
        '0:15:8 8:19:8 | 0:20:12 12:15:4 | 0:17:8 8:12:8 | 0:14:8 8:11:8', { escala: HARM.concat(10) }),
    faixa('flocos-dancantes', 100, 63, MAIOR, '0M 5M 2m 7M', 'valsa', 'celesta', 'sinoGelo 0 0.2', 'pizzicato valsa', ['cristal 2,10 2 24 2 0.014', 'violoncelo 0 0 -12 11 0.02'],
        '0:16:2 2:19:2 4:24:4 8:19:4 | 0:17:2 2:21:2 4:24:4 8:21:4 | 0:14:2 2:17:2 4:21:4 8:17:4 | 0:19:4 4:14:4 8:11:4', { v: { lead: 0.11 } }),
    faixa('chuva-de-verao', 88, 56, MAIOR, '0M7 5M7 -3m7 77', 'bossa', 'marimba', 'flauta 0 0.25', 'harpa contra', ['violao 0,8 0 12 4 0.03', 'celesta 14 2 24 2 0.014'],
        '0:11:3 3:12:3 6:16:4 12:19:4 | 0:16:3 3:17:3 6:21:10 | 0:19:3 3:16:3 6:12:4 12:9:4 | 0:11:6 6:14:2 8:17:8')
];
// 🏃 AÇÃO E SOBREVIVÊNCIA (10)
export const ACAO = [
    faixa('fuga-pela-ponte', 144, 50, MENOR, '0m 0m -4M -2M', 'acao', 'pluck', 'metais 12 0.2', 'pizzicato todos', ['violoncelo 0,8 0 12 6 0.025', 'stab 0 0 12 2 0.014'],
        '0:12:2 3:12:2 6:15:2 8:14:2 10:12:2 12:19:4 | 0:12:2 3:12:2 6:15:2 8:19:2 10:20:2 12:19:4 | 0:20:3 3:19:3 6:15:2 8:12:8 | 0:17:2 2:14:2 4:10:4 8:22:8', { v: { arp: 0.03 } }),
    faixa('saque-relampago', 128, 52, DORICO, '0m 5M 0m 3M', 'quebrado', 'marimba', 'pluck -12 0.4', 'violao contra', ['flautaPan 7,13 2 12 2 0.025', 'sino 0 0 24 4 0.012'],
        '0:19:2 3:17:2 7:15:3 10:12:2 13:14:3 | 0:21:2 3:17:2 7:14:3 10:9:6 | 0:12:2 3:15:2 7:19:3 10:22:2 13:19:3 | 0:19:3 4:22:3 7:15:9'),
    faixa('horda-no-horizonte', 112, 45, FRIGIO, '0m 1M 0m -2m', 'forja', 'violoncelo', 'metais 0 0.25', 'pizzicato sinc', ['coro 0 0 12 14 0.014', 'stab 8 2 12 2 0.012'],
        '0:12:2 2:12:2 4:13:4 8:12:8 | 0:13:2 2:13:2 4:17:4 8:20:8 | 0:19:4 4:15:4 8:13:2 10:12:6 | 0:10:4 4:13:4 8:17:4 12:13:4'),
    faixa('construindo-o-forte', 118, 55, MAIOR, '0M 7M 5M 7M', 'forja', 'marimba', 'ocarina 0 0.35', 'violao col', ['pizzicato 2,10 2 12 2 0.03', 'metais 0 0 0 6 0.012'],
        '0:12:4 4:7:2 6:12:2 8:16:4 12:12:4 | 0:14:4 4:11:2 6:14:2 8:19:8 | 0:17:4 4:12:2 6:17:2 8:21:4 12:17:4 | 0:19:2 2:19:2 4:14:4 8:11:8'),
    faixa('galope-na-campina', 150, 52, MIXO, '0M -2M 5M 0M', 'faroeste', 'ocarina', 'metais 0 0.2', 'pluck col', ['violoncelo 0,8 0 0 4 0.025', 'flauta 8 2 24 6 0.014'],
        '0:12:3 3:12:1 4:16:2 6:19:2 8:24:8 | 0:22:3 3:17:1 4:14:4 8:10:8 | 0:17:3 3:17:1 4:21:2 6:24:2 8:21:8 | 0:19:4 4:16:4 8:12:8', { kick: [0, 3, 4, 8, 11, 12] }),
    faixa('alerta-no-pantano', 90, 44, LOCRIO, '0dim 1M 0dim -2m', 'deserto', 'ocarina', 'violoncelo -12 0.4', 'kalimba sinc', ['coro 0 1 12 14 0.014', 'pizzicato 15 2 24 1 0.02'],
        '4:12:2 6:13:2 8:18:8 | 0:17:4 4:13:4 8:20:8 | 4:18:2 6:15:2 8:12:8 | 0:13:6 6:17:2 8:10:8'),
    faixa('cinco-contra-a-noite', 108, 48, DORICO, '0m -2M 5M 0m', 'cinco', 'violoncelo', 'flauta 12 0.3', 'pizzicato cinco', ['metais 0 0 12 5 0.014', 'marimba 8,18 2 24 2 0.02'],
        '0:12:4 4:15:2 6:19:6 12:17:4 16:15:4 | 0:14:4 4:17:2 6:22:6 12:17:8 | 0:21:4 4:17:2 6:14:6 12:9:4 16:14:4 | 0:12:6 6:7:6 12:12:8'),
    faixa('caca-ao-tesouro', 122, 57, LIDIO, '0M 2M -3m 2M', 'danca', 'flauta', 'celesta 12 0.2', 'pizzicato sinc', ['marimba 0,8 0 12 2 0.03', 'metais 14 2 0 2 0.012'],
        '0:7:2 2:11:2 4:12:2 7:18:4 11:16:5 | 0:9:2 2:14:2 4:18:2 7:21:9 | 0:12:2 2:16:2 4:21:3 7:19:4 11:16:5 | 0:18:3 3:14:3 6:9:2 8:14:8'),
    faixa('ultimo-suprimento', 98, 46, MENOR, '0m 3M -4M 7M', 'quebrado', 'flautaPan', 'violoncelo -12 0.45', 'violao todos', ['sino 7 2 24 3 0.012', 'coro 0 0 12 14 0.012'],
        '0:12:7 7:15:3 10:19:6 | 0:22:7 7:19:3 10:15:6 | 0:20:7 7:15:3 10:12:6 | 0:11:4 4:14:3 7:19:9', { escala: HARM.concat(10), v: { arp: 0.03 } }),
    faixa('vitoria-no-curral', 130, 60, MAIOR, '0M 5M 7M 0M', 'frevo', 'ocarina', 'marimba 12 0.35', 'violao contra', ['metais 0 0 0 3 0.015', 'sino 12 2 24 4 0.012'],
        '0:7:2 2:7:2 4:12:4 8:16:2 10:16:2 12:19:4 | 0:17:2 2:21:2 4:24:4 8:21:8 | 0:23:2 2:19:2 4:14:4 8:19:2 10:23:6 | 0:24:6 6:19:2 8:12:8')
];
