// Grande coletânea orquestrada
import {
    MAIOR,
    MENOR,
    DORICO,
    MIXO,
    LIDIO,
    PENTA,
    PENTAm,
    faixa,
    HARM,
    FRIGIO,
    FRIGIO_DOM,
    LOCRIO
} from '../teoria.js';

// 🌞 DIA — FLORESTA CLÁSSICA & EXPLORAÇÃO (10)
export const DIA_CLASSICAS = [
    faixa('abertura-da-floresta', 96, 60, MAIOR, '0M 7M -3m 5M', 'sereno', 'flauta', 'violoncelo -12 0.4', 'harpa col', ['pizzicato 0,8 0 12 2 0.05', 'celesta 12 2 24 4 0.035'],
        '0:7:4 4:12:4 8:16:8 | 0:14:6 6:11:2 8:7:8 | 0:12:4 4:16:4 8:21:8 | 0:17:4 4:21:4 8:12:8'),
    faixa('minueto-dos-cervos', 112, 55, MAIOR, '0M 5M 7M 0M', 'valsa', 'flautaPan', 'celesta 12 0.35', 'pizzicato valsa', ['violoncelo 0 0 0 11 0.05', 'harpa 6,10 1 24 2 0.035'],
        '0:12:4 4:16:2 6:14:2 8:12:4 | 0:17:4 4:21:4 8:17:4 | 0:19:4 4:14:2 6:11:2 8:7:4 | 0:12:8 8:16:4'),
    faixa('desbravadores', 110, 53, MIXO, '0M -2M 5M 0M', 'passeio', 'flautaPan', 'ocarina 0 0.35', 'violao contra', ['violoncelo 0,8 0 0 7 0.045', 'marimba 2,10 2 24 2 0.035'],
        '0:7:3 3:7:1 4:12:4 8:16:6 14:14:2 | 0:14:4 4:10:4 8:5:8 | 0:9:3 3:12:1 4:17:4 8:21:8 | 0:19:4 4:16:4 8:12:8', { v: { lead: 0.16 } }),
    faixa('orvalho-da-manha', 80, 62, LIDIO, '0M7 2M 0M7 -3m7', 'sereno', 'celesta', 'flauta -12 0.5', 'harpa col', ['sinoVidro 6 2 24 6 0.025', 'violoncelo 0 0 0 15 0.04'],
        '0:11:6 6:16:2 8:19:8 | 0:18:8 8:14:4 12:9:4 | 0:16:4 4:11:4 8:7:8 | 0:12:6 6:16:2 8:9:8'),
    faixa('mapa-novo', 124, 57, MAIOR, '0M 5M -3m 7M', 'passeio', 'ocarina', 'marimba 0 0.5', 'violao col', ['pizzicato 4,12 1 12 2 0.045', 'sino 0 2 24 8 0.025'],
        '0:4:2 2:7:2 4:12:4 8:11:2 10:9:2 12:7:4 | 0:9:4 4:12:4 8:17:8 | 0:16:2 2:12:2 4:9:4 8:12:4 12:16:4 | 0:14:6 6:11:2 8:7:8'),
    faixa('trote-na-relva', 132, 50, MAIOR, '0M 0M 5M 7M', 'danca', 'marimba', 'flautaPan 0 0.55', 'pluck sinc', ['kalimba 2,6,10,14 2 24 2 0.035', 'metais 0 0 12 6 0.025'],
        '0:12:2 2:12:2 4:16:2 6:19:2 8:16:4 12:12:4 | 0:14:2 2:16:2 4:19:4 8:23:4 12:19:4 | 0:21:4 4:17:4 8:12:2 10:17:2 12:21:4 | 0:19:4 4:14:4 8:11:2 10:14:2 12:19:4'),
    faixa('canone-das-arvores', 72, 62, MAIOR, '0M 7M -3m -8m 5M 0M 5M 7M', 'nada', 'violoncelo', 'flauta 12 0.55', 'violao col', ['harpa 4,12 2 12 4 0.04', 'celesta 8 1 24 8 0.025'],
        '0:16:8 8:12:8 | 0:14:8 8:11:8 | 0:12:8 8:9:8 | 0:11:8 8:7:8 | 0:9:8 8:5:8 | 0:7:8 8:4:8 | 0:9:8 8:12:8 | 0:14:8 8:11:8'),
    faixa('clareira-dourada', 90, 58, MAIOR, '0M -3m 2m 7M', 'passeio', 'flauta', 'ocarina -12 0.4', 'kalimba sinc', ['violoncelo 0 1 0 14 0.04', 'sinoVidro 10 2 24 4 0.025'],
        '0:19:6 6:16:2 8:12:8 | 0:21:4 4:16:4 8:12:4 12:9:4 | 0:17:6 6:14:2 8:9:8 | 0:11:4 4:14:4 8:19:8'),
    faixa('gaita-do-viajante', 104, 55, DORICO, '0m 5M 0m 7m', 'rio', 'ocarina', 'violoncelo -12 0.35', 'violao col', ['marimba 6,14 2 12 2 0.04', 'flautaPan 8 1 24 8 0.025'],
        '0:7:4 4:10:2 6:12:2 8:15:8 | 0:17:4 4:14:4 8:9:8 | 0:15:2 2:14:2 4:12:4 8:7:8 | 0:14:4 4:10:4 8:7:8'),
    faixa('hino-do-meio-dia', 102, 48, MAIOR, '0M 5M 7M -3m 5M 0M 7sus 7M', 'sereno', 'flauta', 'violoncelo -12 0.4', 'harpa col', ['ocarina 8 2 12 6 0.03', 'sino 0 0 36 10 0.02'],
        '0:12:6 6:14:2 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:14:4 4:19:4 8:23:8 | 0:21:8 8:16:8 | 0:17:4 4:21:4 8:24:8 | 0:19:8 8:16:8 | 0:19:8 8:12:8 | 0:14:8 8:11:8', { v: { lead: 0.16, pad: 0.03 } })
];
// 🍂🌲 SUB-BIOMAS: BOSQUE OUTONAL (4) & MATA PROFUNDA (4)
export const OUTONO_DIA = [
    faixa('folhas-de-cobre', 86, 57, DORICO, '0m -2M 3M 5M', 'sereno', 'violoncelo', 'ocarina 12 0.45', 'violao col', ['marimba 6,14 2 12 2 0.04', 'harpa 12 1 24 4 0.03'],
        '0:7:6 6:9:2 8:12:8 | 0:10:8 8:5:8 | 0:7:4 4:10:4 8:15:8 | 0:14:6 6:12:2 8:9:8'),
    faixa('colheita-de-outono', 102, 53, MIXO, '0M 5M -2M 0M', 'valsa', 'ocarina', 'violoncelo -12 0.4', 'violao valsa', ['pizzicato 2,10 2 12 2 0.04', 'kalimba 6 1 24 4 0.03'],
        '0:7:4 4:12:4 8:16:4 | 0:17:8 8:12:4 | 0:14:4 4:10:4 8:5:4 | 0:12:12'),
    faixa('brisa-dourada', 92, 55, DORICO, '0m -2M 5M 0m', 'passeio', 'ocarina', 'violao -12 0.4', 'harpa col', ['violoncelo 0,8 0 0 8 0.04', 'celesta 12 2 24 4 0.024'],
        '0:7:6 6:10:2 8:12:8 | 0:14:4 4:10:4 8:5:8 | 0:9:4 4:12:4 8:17:8 | 0:15:6 6:14:2 8:12:8')
];
export const OUTONO_NOITE = [
    faixa('vento-nas-folhas-secas', 62, 52, MENOR, '0m 5m -4M -2M', 'nada', 'flautaPan', 'violoncelo -12 0.45', 'harpa sinc', ['kalimba 8 2 24 4 0.025', 'sino 0 0 24 12 0.02'],
        '0:12:8 8:7:8 | 0:8:8 8:5:4 12:12:4 | 0:15:8 8:8:8 | 0:10:12 12:14:4'),
    faixa('lanterna-de-abobora', 78, 50, HARM, '0m 5m 7M 0m', 'valsa', 'celesta', 'violoncelo -12 0.4', 'pizzicato valsa', ['ocarina 0 2 12 10 0.025', 'sinoVidro 10 1 24 2 0.02'],
        '0:12:4 4:15:4 8:19:4 | 0:20:6 6:17:2 8:12:4 | 0:11:4 4:14:4 8:19:4 | 0:12:12'),
    faixa('crepusculo-de-ambar', 66, 53, MENOR, '0m -4M 3M -2M', 'sereno', 'violoncelo', 'flautaGrave 12 0.35', 'violao col', ['harpa 6,14 2 24 4 0.024', 'sinoVidro 0 2 24 8 0.015'],
        '0:7:8 8:12:8 | 0:8:6 6:12:2 8:15:8 | 0:14:6 6:10:2 8:7:8 | 0:10:8 8:12:8')
];
export const MATA_DIA = [
    faixa('coracao-da-mata', 94, 50, PENTAm, '0m 0m 3M -2M', 'tribal', 'flautaPan', 'marimba -12 0.5', 'kalimba col', ['ocarina 8 2 12 6 0.03', 'violoncelo 0 0 0 14 0.04'],
        '0:12:3 3:15:3 6:17:2 8:19:8 | 4:22:4 8:19:4 12:15:4 | 0:15:3 3:19:3 6:22:2 8:19:8 | 0:17:6 6:15:2 8:10:8'),
    faixa('cipos-e-sombras', 110, 47, DORICO, '0m 5M 0m -2M', 'tribal', 'marimba', 'ocarina 0 0.5', 'pizzicato sinc', ['flautaPan 12 2 24 4 0.03', 'violoncelo 0,8 0 0 6 0.04'],
        '0:12:2 3:15:2 6:12:2 8:19:4 12:17:4 | 0:21:3 3:17:3 6:14:2 8:9:8 | 0:15:2 3:14:2 6:12:2 8:7:8 | 0:10:3 3:14:3 6:17:2 8:14:8'),
    faixa('dossel-fechado', 84, 52, PENTAm, '0m -2M 3M 0m', 'tribal', 'flautaPan', 'cordaGrave -12 0.4', 'marimba sinc', ['flautaGrave 0 0 12 12 0.028', 'kalimba 6,14 2 24 2 0.025'],
        '0:12:4 4:15:4 8:17:8 | 0:19:6 6:17:2 8:14:8 | 0:15:4 4:12:4 8:10:8 | 0:12:16')
];
export const MATA_NOITE = [
    faixa('raizes-antigas', 56, 45, FRIGIO, '0m 1M 0m -2m', 'tribal', 'violoncelo', 'coro 12 0.3', 'kalimba esp', ['flautaPan 8 2 24 8 0.025', 'sinoGelo 14 0 36 2 0.012'],
        '0:12:8 8:15:8 | 0:13:12 12:8:4 | 0:7:8 8:12:8 | 0:10:8 8:5:8', { v: { pad: 0.04 } }),
    faixa('olhar-da-onca', 84, 48, MENOR, '0m -4M 5m 7m', 'tribal', 'ocarina', 'violoncelo -12 0.5', 'pizzicato contra', ['marimba 3,11 1 12 2 0.035', 'stab 0 0 12 3 0.02'],
        '4:7:4 8:12:6 14:10:2 | 0:8:8 8:15:8 | 4:12:4 8:8:6 14:5:2 | 0:14:6 6:10:2 8:7:8'),
    faixa('noite-na-selva', 68, 46, DORICO, '0m 5M 0m -2M', 'tribal', 'flautaGrave', 'violoncelo -12 0.45', 'cordaGrave esp', ['ocarina 8 2 12 6 0.025', 'sino 0 2 24 8 0.014'],
        '0:12:6 6:15:2 8:19:8 | 0:17:8 8:14:8 | 0:15:6 6:12:2 8:10:8 | 0:12:16')
];
// 🏞️🎣⛰️ RIOS GRANDES, PESCA & MONTANHAS (7)
export const RIOS = [
    faixa('correnteza', 100, 55, MAIOR, '0M 5M 0M 7M', 'rio', 'flauta', 'marimba 0 0.4', 'harpa col', ['kalimba 1,5,9,13 2 24 2 0.025', 'violoncelo 0 0 0 14 0.04'],
        '0:12:4 4:14:2 6:16:2 8:19:8 | 0:21:4 4:19:2 6:17:2 8:12:8 | 0:16:4 4:12:2 6:7:2 8:12:8 | 0:14:4 4:19:4 8:11:8'),
    faixa('ponte-sobre-as-aguas', 76, 60, LIDIO, '0M7 2M -3m7 2M', 'sereno', 'ocarina', 'celesta 12 0.35', 'harpa col', ['sinoVidro 4,12 2 24 3 0.022', 'violoncelo 0 1 0 15 0.04'],
        '0:7:8 8:11:8 | 0:14:6 6:18:2 8:14:8 | 0:16:8 8:12:4 12:9:4 | 0:6:8 8:9:8'),
    faixa('isca-paciente', 66, 57, PENTA, '0M -3m 0M -5sus', 'rio', 'kalimba', 'flautaPan -12 0.35', 'violao quatro', ['marimba 6,14 2 12 2 0.03', 'celesta 10 1 24 4 0.022'],
        '0:16:4 6:14:2 8:12:8 | 0:9:6 6:12:2 8:16:8 | 4:19:4 8:16:4 12:14:4 | 0:14:6 6:9:2 8:7:8'),
    faixa('tarde-de-pescaria', 92, 53, MAIOR, '0M -3m 5M 7M', 'passeio', 'violao', 'ocarina 0 0.45', 'harpa contra', ['marimba 0,10 2 24 2 0.03', 'violoncelo 0 0 12 12 0.03'],
        '0:7:3 3:9:3 6:12:2 8:16:8 | 0:12:4 4:9:4 8:4:8 | 0:5:3 3:9:3 6:12:2 8:17:8 | 0:14:4 4:11:4 8:7:8', { v: { lead: 0.17 } }),
    faixa('brisa-na-margem', 88, 62, MIXO, '0M -2M 5M 0M', 'rio', 'flautaPan', 'ocarina -12 0.35', 'harpa esp', ['violao 0,8 0 12 6 0.03', 'celesta 12 2 24 4 0.02'],
        '0:7:6 6:10:2 8:12:8 | 0:14:4 4:10:4 8:5:8 | 0:12:6 6:14:2 8:17:8 | 0:16:8 8:12:8', { v: { lead: 0.17, pad: 0.04 } })
];
export const MONTANHAS = [
    faixa('pico-nevoento', 64, 50, MIXO, '0M -2M 5M 0M', 'nada', 'flautaPan', 'coro 0 0.32', 'harpa esp', ['violoncelo 0 0 0 15 0.045', 'sino 8 2 24 8 0.022'],
        '0:7:12 12:12:4 | 0:14:8 8:10:8 | 0:12:8 8:17:8 | 0:16:8 8:12:8', { v: { lead: 0.14, pad: 0.04 } }),
    faixa('trilha-das-aguias', 112, 52, LIDIO, '0M 2M 7M 0M', 'marcha', 'flauta', 'metais -12 0.35', 'pizzicato col', ['violoncelo 0,8 0 0 6 0.04', 'sino 0 2 24 6 0.025'],
        '0:12:6 6:19:2 8:16:4 12:19:4 | 0:18:8 8:21:4 12:18:4 | 0:19:4 4:23:4 8:26:8 | 0:24:6 6:19:2 8:12:8'),
    faixa('eco-no-desfiladeiro', 70, 47, DORICO, '0m 3M 5M 0m', 'sereno', 'flautaPan', 'ocarina 0 0.3', 'sino esp', ['coro 0 0 12 14 0.025', 'violoncelo 8 2 0 8 0.035'],
        '0:12:6 8:12:2 12:19:4 | 0:15:6 8:15:2 12:10:4 | 0:17:6 8:17:2 12:21:4 | 0:19:8 8:12:8'),
    faixa('ventos-da-cordilheira', 78, 50, LIDIO, '0M 2M 0M -2M', 'nada', 'flauta', 'coro -12 0.35', 'harpa col', ['violoncelo 0 0 0 15 0.045', 'sinoVidro 8 2 24 6 0.018'],
        '0:12:8 8:16:8 | 0:18:8 8:14:8 | 0:19:6 6:16:2 8:12:8 | 0:14:16', { v: { lead: 0.15, pad: 0.045 } }),
    faixa('cume-silencioso', 60, 48, MIXO, '0M -2M 5M 0M', 'sereno', 'flautaPan', 'violoncelo -12 0.4', 'sino esp', ['harpa 4,12 1 12 6 0.03', 'coro 0 0 12 14 0.02'],
        '0:7:8 8:12:8 | 0:14:6 6:10:2 8:5:8 | 0:12:8 8:17:8 | 0:16:8 8:12:8', { v: { lead: 0.15, pad: 0.045 } })
];
// 🌙🌧️ NOITE, CLIMAS & SOBREVIVÊNCIA (12)
export const NOITES = [
    faixa('constelacoes', 58, 57, LIDIO, '0M7 2M 0M7 -3m7', 'nada', 'celesta', 'flautaPan -12 0.35', 'harpa col', ['sinoVidro 6,14 2 24 4 0.02', 'violoncelo 0 0 0 15 0.04'],
        '0:11:8 8:19:8 | 0:18:12 12:14:4 | 0:16:8 8:23:8 | 0:21:8 8:16:8'),
    faixa('turno-de-guarda', 92, 50, MENOR, '0m -4M -2M 0m', 'marcha', 'violoncelo', 'ocarina 12 0.4', 'pizzicato col', ['metais 0 0 12 6 0.022', 'sino 12 2 24 4 0.02'],
        '0:12:4 4:12:2 6:14:2 8:15:8 | 0:20:6 6:19:2 8:15:8 | 0:17:4 4:14:4 8:10:8 | 0:12:8 8:7:8'),
    faixa('brasas-e-historias', 68, 55, MAIOR, '0M 5M -3m 7M', 'sereno', 'ocarina', 'violoncelo -12 0.45', 'violao col', ['kalimba 12 2 24 4 0.03', 'celesta 6 1 24 4 0.02'],
        '0:4:6 6:7:2 8:12:8 | 0:9:6 6:12:2 8:17:8 | 0:16:6 6:12:2 8:9:8 | 0:11:8 8:7:8'),
    faixa('passos-no-breu', 82, 47, HARM, '0m 0m 5m 7M', 'pulso', 'violoncelo', 'coro 12 0.3', 'pizzicato sinc', ['celesta 14 2 24 2 0.025', 'flautaPan 8 1 12 8 0.022'],
        '4:7:4 8:8:8 | 0:7:4 4:3:4 8:0:8 | 4:8:4 8:12:8 | 0:11:12 12:7:4'),
    faixa('amanha-a-gente-ve', 74, 53, MAIOR, '0M -1m -3m -5M 5M 0M 2m 7sus', 'sereno', 'flauta', 'violoncelo -12 0.45', 'violao col', ['harpa 8 2 24 8 0.025', 'celesta 12 0 24 4 0.022'],
        '0:7:8 8:12:8 | 0:11:8 8:6:8 | 0:9:8 8:12:8 | 0:7:12 12:2:4 | 0:9:8 8:17:8 | 0:16:8 8:12:8 | 0:14:8 8:9:8 | 0:12:8 8:14:8')
];
export const CHUVAS = [
    faixa('telhado-de-zinco', 78, 58, MAIOR, '0M7 -3m7 2m7 77', 'sereno', 'celesta', 'ocarina -12 0.4', 'marimba sinc', ['harpa 2,10 2 24 3 0.025', 'violoncelo 0 0 0 14 0.035'],
        '0:11:6 6:12:2 8:16:8 | 0:12:8 8:7:8 | 0:9:4 4:12:4 8:17:8 | 0:14:6 6:11:2 8:17:8'),
    faixa('poca-dagua', 98, 53, PENTA, '0M 0M -3m -5sus', 'rio', 'marimba', 'flautaPan 0 0.4', 'pizzicato col', ['kalimba 3,11 2 24 2 0.03', 'celesta 8 1 24 6 0.02'],
        '0:16:2 3:14:2 6:12:2 8:19:8 | 0:21:4 4:19:4 8:16:8 | 0:12:2 3:16:2 6:19:2 8:21:8 | 0:19:4 4:14:4 8:9:8'),
    faixa('saudade-molhada', 56, 52, MENOR, '0m 5m -2M 3M', 'nada', 'violoncelo', 'flauta 12 0.35', 'harpa col', ['sino 8 2 24 8 0.018', 'violao 0,8 0 12 6 0.035'],
        '0:15:8 8:12:8 | 0:17:12 12:8:4 | 0:14:8 8:10:8 | 0:15:8 8:7:8')
];
export const TEMPESTADES = [
    faixa('ceu-partido', 108, 45, MENOR, '0m -4M -2M 7M', 'epico', 'metais', 'violoncelo -12 0.45', 'pizzicato col', ['coro 0 0 12 14 0.025', 'sino 0 2 24 8 0.02'],
        '0:12:6 6:15:2 8:19:8 | 0:20:6 6:15:2 8:12:8 | 0:17:4 4:14:4 8:22:8 | 0:19:8 8:14:8', { escala: HARM.concat(10), v: { lead: 0.1 } }),
    faixa('abrigo-contra-o-vento', 66, 48, DORICO, '0m 5M -2M 0m', 'pulso', 'violoncelo', 'ocarina 12 0.35', 'violao col', ['coro 8 2 12 8 0.022', 'celesta 12 1 24 4 0.02'],
        '0:7:8 8:12:8 | 0:9:8 8:5:8 | 0:10:8 8:14:8 | 0:12:12 12:7:4')
];
export const NEVASCAS = [
    faixa('branco-sem-fim', 54, 49, MENOR, '0m -4M 3M -2M', 'neve', 'flautaPan', 'violoncelo -12 0.45', 'cristal esp', ['padGelo 0 0 12 15 0.025', 'sinoGelo 8 2 24 6 0.015'],
        '0:12:12 12:14:4 | 0:15:8 8:8:8 | 0:10:8 8:15:8 | 0:14:16'),
    faixa('marcha-na-nevasca', 90, 52, HARM, '0m 5m 7M 0m', 'marcha', 'violoncelo', 'sinoGelo 12 0.2', 'pizzicato col', ['padGelo 0 0 12 14 0.02', 'cristal 14 2 24 2 0.025'],
        '0:12:4 4:15:4 8:19:8 | 0:20:4 4:17:4 8:12:8 | 0:11:4 4:14:4 8:19:8 | 0:15:6 6:14:2 8:12:8')
];
// 🩸 LUA DE SANGUE (3)
export const SANGUES = [
    faixa('mare-vermelha', 96, 45, FRIGIO, '0m 1M 0m -2m', 'epico', 'violoncelo', 'coro 12 0.35', 'sino sinc', ['metais 0 0 12 5 0.025', 'stab 8 2 12 3 0.025'],
        '0:12:6 6:13:2 8:12:8 | 0:13:4 4:17:4 8:20:8 | 0:19:6 6:15:2 8:12:8 | 0:10:4 4:13:4 8:17:8'),
    faixa('lobos-escarlates', 118, 43, FRIGIO_DOM, '0M 1M -2m 0M', 'epico', 'metais', 'violoncelo -12 0.45', 'pizzicato col', ['coro 0 1 12 12 0.022', 'sinoVidro 6,14 2 24 2 0.018'],
        '0:12:2 2:13:2 4:16:4 8:19:4 12:16:4 | 0:17:4 4:20:4 8:13:8 | 0:17:2 2:13:2 4:10:4 8:17:8 | 0:16:6 6:13:2 8:12:8', { v: { lead: 0.1 } }),
    faixa('ritual-escarlate', 72, 41, LOCRIO, '0dim 1M 0dim 6M', 'pulso', 'coro', 'violoncelo -12 0.6', 'violoncelo sinc', ['sino 4,12 2 24 3 0.025', 'metais 0 0 12 8 0.018'],
        '0:12:8 8:15:8 | 0:13:12 12:17:4 | 0:18:8 8:15:8 | 0:18:8 8:13:8', { v: { lead: 0.09, pad: 0.04 } })
];
SANGUES.forEach(c => { c.sangue = true; });
// ❄️ FRIO (3)
export const FRIOS_DIA = [
    faixa('espelho-de-gelo', 88, 62, MAIOR, '0M -3m 5M 7M', 'neve', 'celesta', 'flauta -12 0.45', 'cristal col', ['pizzicato 0,8 0 0 2 0.045', 'sinoGelo 12 2 24 4 0.015'],
        '0:16:4 4:12:4 8:7:8 | 0:9:4 4:12:4 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:14:4 4:11:4 8:7:8')
];
export const FRIOS_NOITE = [
    faixa('ceu-de-aurora', 60, 57, LIDIO, '0M7 2M -3m7 0M7', 'neve', 'sinoGelo', 'coro 0 0.5', 'harpa col', ['padGelo 0 1 12 15 0.022', 'cristal 6,14 2 24 4 0.02'],
        '0:11:8 8:16:8 | 0:18:8 8:21:8 | 0:19:12 12:16:4 | 0:11:16', { v: { lead: 0.11 } }),
    faixa('cabana-sob-a-neve', 72, 55, MAIOR, '0M 5M 2m 7sus', 'valsa', 'ocarina', 'celesta 12 0.35', 'violao valsa', ['violoncelo 0 0 0 11 0.04', 'cristal 10 2 24 2 0.02'],
        '0:7:4 4:12:4 8:16:4 | 0:17:8 8:12:4 | 0:14:4 4:9:4 8:5:4 | 0:12:8 8:14:4')
];
// 🏁 FINAIS (2): vitória sobre a Lua de Sangue e a tela de morte
export const FINAL_VITORIA = faixa('amanhecer-dos-sobreviventes', 84, 50, MAIOR, '0M 7M -3m 5M 0M 5M 7sus 0M', 'marcha', 'metais', 'flauta 12 0.5', 'harpa col', ['coro 0 0 12 14 0.028', 'sino 0 2 24 10 0.025', 'violoncelo 8 1 0 8 0.04'],
    '0:7:4 4:12:4 8:16:8 | 0:19:6 6:14:2 8:11:8 | 0:12:4 4:16:4 8:21:8 | 0:17:8 8:21:8 | 0:19:4 4:24:4 8:28:8 | 0:29:6 6:24:2 8:21:8 | 0:19:8 8:14:8 | 0:12:16', { v: { lead: 0.11 } });
export const FINAL_DESPEDIDA = faixa('ultima-fogueira', 58, 57, MENOR, '0m -4M 3M -2M 5m 0m -5M 0m', 'nada', 'violoncelo', 'flautaPan 12 0.3', 'violao col', ['harpa 8 2 24 8 0.022', 'coro 0 0 12 15 0.018'],
    '0:7:8 8:12:8 | 0:15:8 8:12:8 | 0:10:8 8:7:8 | 0:5:8 8:10:8 | 0:8:8 8:5:8 | 0:7:8 8:3:8 | 0:2:8 8:-1:8 | 0:0:16');
