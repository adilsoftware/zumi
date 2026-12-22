// Coletanea complementar curada (apenas estilos alinhados a sobrevivencia)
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
    LOCRIO
} from '../teoria.js';

Object.assign(GROOVES, {
    bossa:    { baixo: { 0: 0, 6: 7, 8: 7, 14: 0 }, baixoLen: 3.5, shaker: [0, 2, 4, 6, 8, 10, 12, 14], extra: [P('clave', [0, 3, 6, 10, 12], 0.02)] },
    andes:    { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 3, kick: [0, 8], kickTipo: 'kickSuave', shaker: [2, 3, 6, 7, 10, 11, 14, 15] },
    cinco:    { comp: 20, baixo: { 0: 0, 6: 7, 12: 0, 16: 7 }, baixoLen: 3.5, kick: [0, 12], snare: [6, 16], shaker: [2, 4, 8, 10, 14, 18] },
    forja:    { baixo: { 0: 0, 4: 0, 8: 0, 12: 7 }, baixoLen: 2, kick: [0, 8], kickTipo: 'taiko', extra: [P('tom', [14], 0.055)] },
    quebrado: { baixo: { 0: 0, 3: 0, 7: 10, 10: 7, 13: 0 }, baixoLen: 1.8, kick: [0, 7, 10], snare: [4, 13], hat: [0, 2, 6, 8, 11, 14] },
    ninar:    { comp: 12, baixo: { 0: 0 }, baixoLen: 10 }
});
TIPOS.aug = [0, 4, 8];
Object.assign(ARPS, { jiga: [0, 2, 3, 5, 6, 8, 9, 11], tres: [0, 3, 6, 9], reg: [2, 6, 10, 14], cinco: [0, 4, 6, 10, 12, 16], baiao: [2, 6, 7, 10, 14, 15], todos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] });

export const BRASIL = [
    faixa('viola-caipira', 90, 52, MAIOR, '0M 5M 0M 77', 'passeio', 'violao', 'violao 4 0.5', 'harpa sinc', ['ocarina 8 2 12 8 0.022', 'violoncelo 0 0 0 14 0.025'],
        '0:12:3 3:14:3 6:16:2 8:12:4 12:7:4 | 0:17:3 3:16:3 6:12:2 8:9:8 | 0:7:3 3:12:3 6:16:2 8:19:8 | 0:17:4 4:14:4 8:11:4 12:14:4', { v: { lead: 0.17 } })
];

export const MUNDO = [
    faixa('flautas-dos-andes', 94, 52, PENTAm, '0m 3M -2M 0m', 'andes', 'flautaPan', 'flautaPan 7 0.28', 'violao todos', ['pizzicato 0,8 0 12 2 0.024', 'ocarina 8 2 24 8 0.015'],
        '0:12:2 2:15:2 4:19:4 8:22:2 10:19:2 12:15:4 | 0:19:6 6:22:2 8:15:8 | 0:17:2 2:14:2 4:10:4 8:17:2 10:22:6 | 0:19:4 4:15:4 8:12:8', { v: { arp: 0.035 } })
];

export const FANTASIA = [
    faixa('canto-do-bardo', 84, 55, MIXO, '0M -2M -3m 5M', 'valsa', 'flauta', 'ocarina -5 0.25', 'violao valsa', ['harpa 6 2 24 5 0.02', 'violoncelo 0 0 0 11 0.025'],
        '0:12:6 6:14:2 8:16:4 | 0:17:4 4:14:4 8:10:4 | 0:16:6 6:12:2 8:9:4 | 0:12:4 4:9:4 8:5:4'),
    faixa('ruinas-esquecidas', 56, 47, FRIGIO, '0m 1M -4M 0m', 'cinco', 'flautaPan', 'coro -12 0.25', 'sino cinco', ['violoncelo 0 0 0 19 0.03', 'cristal 14 2 24 4 0.012'],
        '0:12:8 8:13:4 12:19:8 | 0:17:12 12:13:8 | 0:20:8 8:15:4 12:12:8 | 0:19:12 12:12:8'),
    faixa('templo-submerso', 52, 49, LIDIO, '0M7 2M 6dim 0M7', 'nada', 'sinoVidro', 'coro -12 0.4', 'harpa todos', ['padGelo 0 1 12 15 0.018', 'sinoGelo 10 2 24 6 0.01'],
        '0:11:8 8:18:8 | 0:21:12 12:14:4 | 0:12:8 8:18:8 | 0:19:16', { escala: [0, 2, 4, 6, 7, 9, 10, 11], v: { lead: 0.11, arp: 0.03 } })
];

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

export const ACAO = [
    faixa('horda-no-horizonte', 112, 45, FRIGIO, '0m 1M 0m -2m', 'forja', 'violoncelo', 'metais 0 0.25', 'pizzicato sinc', ['coro 0 0 12 14 0.014', 'stab 8 2 12 2 0.012'],
        '0:12:2 2:12:2 4:13:4 8:12:8 | 0:13:2 2:13:2 4:17:4 8:20:8 | 0:19:4 4:15:4 8:13:2 10:12:6 | 0:10:4 4:13:4 8:17:4 12:13:4'),
    faixa('construindo-o-forte', 102, 55, MAIOR, '0M 7M 5M 7M', 'passeio', 'marimba', 'ocarina 0 0.35', 'violao col', ['harpa 2,10 2 12 2 0.03', 'violoncelo 0 0 0 8 0.025'],
        '0:12:4 4:7:2 6:12:2 8:16:4 12:12:4 | 0:14:4 4:11:2 6:14:2 8:19:8 | 0:17:4 4:12:2 6:17:2 8:21:4 12:17:4 | 0:19:2 2:19:2 4:14:4 8:11:8'),
    faixa('galope-na-campina', 108, 52, MIXO, '0M -2M 5M 0M', 'passeio', 'flauta', 'ocarina 0 0.3', 'violao col', ['violoncelo 0,8 0 0 4 0.028', 'harpa 8 2 24 6 0.02'],
        '0:12:3 3:12:1 4:16:2 6:19:2 8:24:8 | 0:22:3 3:17:1 4:14:4 8:10:8 | 0:17:3 3:17:1 4:21:2 6:24:2 8:21:8 | 0:19:4 4:16:4 8:12:8', { v: { lead: 0.16 } }),
    faixa('alerta-no-pantano', 78, 44, LOCRIO, '0dim 1M 0dim -2m', 'tribal', 'fagote', 'violoncelo -12 0.4', 'cordaGrave esp', ['coro 0 1 12 14 0.015', 'flautaGrave 8 2 12 6 0.025'],
        '4:12:2 6:13:2 8:18:8 | 0:17:4 4:13:4 8:20:8 | 4:18:2 6:15:2 8:12:8 | 0:13:6 6:17:2 8:10:8',
        { leadCorte: 950, padCorte: 500, extra: [P('gota', [5, 13], 0.04), P('tribal', [2, 10], 0.045)] }),
    faixa('cinco-contra-a-noite', 108, 48, DORICO, '0m -2M 5M 0m', 'cinco', 'violoncelo', 'flauta 12 0.3', 'pizzicato cinco', ['metais 0 0 12 5 0.014', 'marimba 8,18 2 24 2 0.02'],
        '0:12:4 4:15:2 6:19:6 12:17:4 16:15:4 | 0:14:4 4:17:2 6:22:6 12:17:8 | 0:21:4 4:17:2 6:14:6 12:9:4 16:14:4 | 0:12:6 6:7:6 12:12:8'),
    faixa('caca-ao-tesouro', 110, 57, LIDIO, '0M 2M -3m 2M', 'passeio', 'flauta', 'celesta 12 0.22', 'harpa sinc', ['marimba 0,8 0 12 2 0.03', 'violao 8 2 12 6 0.025'],
        '0:7:2 2:11:2 4:12:2 7:18:4 11:16:5 | 0:9:2 2:14:2 4:18:2 7:21:9 | 0:12:2 2:16:2 4:21:3 7:19:4 11:16:5 | 0:18:3 3:14:3 6:9:2 8:14:8'),
    faixa('ultimo-suprimento', 98, 46, MENOR, '0m 3M -4M 7M', 'quebrado', 'flautaPan', 'violoncelo -12 0.45', 'violao todos', ['sino 7 2 24 3 0.012', 'coro 0 0 12 14 0.012'],
        '0:12:7 7:15:3 10:19:6 | 0:22:7 7:19:3 10:15:6 | 0:20:7 7:15:3 10:12:6 | 0:11:4 4:14:3 7:19:9', { escala: HARM.concat(10), v: { arp: 0.03 } })
];