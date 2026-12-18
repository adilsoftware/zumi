// Coletânea nova
import {
    RITMOS_NOITE,
    MAIOR,
    MENOR,
    DORICO,
    MIXO,
    LIDIO,
    PENTA,
    PENTAm,
    criar,
    COLCHEIAS,
    VALSA,
    ESPACADO
} from '../teoria.js';

export const NOVAS_DIA = [
    // ── duos (2 instrumentos) ──
    criar('violao-e-flauta', 84, 55, MAIOR, '0M 5M -3m 7M', '0:7:6 6:9:2 8:12:8 | 0:9:4 4:12:4 8:17:8 | 0:16:6 6:12:2 8:9:8 | 0:11:4 4:14:4 8:7:8',
        { arp: COLCHEIAS, arpTipo: 'violao', leadTipo: 'flautaPan', v: { arp: 0.09 } }),
    criar('kalimba-na-rede', 72, 60, PENTA, '0M -3m 0M 7sus', '0:16:3 3:14:3 6:12:6 | 0:9:4 6:12:2 8:16:8 | 0:19:3 3:16:3 6:14:6 | 0:14:4 4:9:4 8:7:8',
        { baixo: { 0: 0, 8: 7 }, baixoLen: 6, leadTipo: 'kalimba' }),
    // ── trios (3 instrumentos) ──
    criar('trilha-do-riacho', 92, 57, MAIOR, '0M 7M -3m 5M', '0:4:4 4:7:4 8:12:4 12:11:4 | 0:11:6 6:7:2 8:14:8 | 0:12:4 4:9:4 8:4:8 | 0:5:4 4:9:4 8:12:8',
        { arp: COLCHEIAS, arpTipo: 'harpa', leadTipo: 'ocarina', baixo: { 0: 0, 8: 0 }, baixoLen: 6 }),
    criar('feira-da-vila', 112, 62, MIXO, '0M -2M 5M 0M', '0:7:2 2:7:2 4:12:2 6:10:2 8:7:4 12:4:4 | 0:5:2 2:5:2 4:10:4 8:14:4 12:10:4 | 0:9:2 2:12:2 4:17:4 8:16:2 10:14:2 12:12:4 | 0:12:4 4:7:4 8:12:8',
        { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, arp: [2, 6, 10, 14], arpTipo: 'violao', leadTipo: 'marimba', swing: 0.2 }),
    criar('valsa-das-flores', 108, 60, MAIOR, '0M -3m 5M 7M 0M 5M 7M 0M', '0:16:8 8:19:4 | 0:21:8 8:16:4 | 0:17:4 4:21:4 8:24:4 | 0:23:8 8:19:4 | 0:16:4 4:19:4 8:24:4 | 0:21:8 8:17:4 | 0:19:4 4:14:4 8:11:4 | 0:12:12',
        { comp: 12, baixo: { 0: 0 }, baixoLen: 4, arp: VALSA, arpTipo: 'pizzicato', leadTipo: 'celesta', leadCorte: 2800 }),
    // ── arranjos completos ──
    criar('passeio-de-carroca', 100, 53, MAIOR, '0M 0M 5M 7M', '0:0:2 2:4:2 4:7:4 8:9:2 10:7:2 12:4:4 | 0:7:4 4:12:4 8:7:8 | 0:9:2 2:9:2 4:12:4 8:17:4 12:12:4 | 0:14:4 4:11:4 8:7:8',
        { swing: 0.28, baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, arp: [2, 6, 10, 14], arpTipo: 'pluck', leadTipo: 'ocarina', kick: [0, 8], hat: [4, 12], extra: [{ tipo: 'madeira', passos: [6, 14], vol: 0.04 }], v: { pad: 0.025 } }),
    criar('expedicao', 118, 50, DORICO, '0m 5M 0m -2M', '0:12:6 6:14:2 8:15:4 12:19:4 | 0:21:8 8:17:8 | 0:19:4 4:15:4 8:12:4 12:14:4 | 0:14:6 6:10:2 8:17:8',
        { baixo: { 0: 0, 3: 0, 6: 0, 8: 7, 11: 7, 14: 7 }, arp: COLCHEIAS, arpTipo: 'pizzicato', leadTipo: 'metais', leadCorte: 1900, kick: [0, 8], snare: [4, 12], extra: [{ tipo: 'tribal', passos: [6, 7, 14], vol: 0.05 }], v: { lead: 0.12, pad: 0.025 } }),
    criar('pipa-no-ceu', 128, 58, LIDIO, '0M 2M 0M 7M', '0:7:3 3:11:3 6:12:2 8:16:8 | 0:18:3 3:14:3 6:9:2 8:14:8 | 0:19:4 4:16:4 8:12:4 12:16:4 | 0:14:4 4:11:4 8:7:4 12:11:4',
        { baixo: { 0: 0, 6: 0, 8: 7, 14: 7 }, arp: [0, 3, 6, 8, 11, 14], arpTipo: 'marimba', leadTipo: 'flauta', kick: [0, 8, 10], snare: [4, 12], shaker: COLCHEIAS, v: { pad: 0.025 } }),
    criar('correria-no-mato', 140, 52, PENTAm, '0m 3M 5m -2M', '0:12:2 2:15:2 4:17:2 6:19:2 8:22:4 12:19:4 | 0:19:3 3:15:3 6:10:2 8:15:8 | 0:17:2 2:17:2 4:19:4 8:24:4 12:17:4 | 0:22:4 4:17:4 8:12:8',
        { baixo: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 0, 10: 0, 12: 12, 14: 7 }, baixoLen: 1.2, leadTipo: 'pluck', leadCorte: 2200, kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], extra: [{ tipo: 'bongo', passos: [3, 7, 11, 15], vol: 0.06 }], v: { lead: 0.16 } }),
    // ── lentas ──
    criar('nuvens-passando', 54, 55, MAIOR, '0M7 5M7 -3m7 5M7', '0:11:8 8:14:8 | 0:16:12 12:12:4 | 0:12:8 8:7:8 | 0:9:16',
        { arp: ESPACADO, arpTipo: 'celesta', leadTipo: 'flauta', baixo: { 0: 0 }, baixoLen: 14, v: { lead: 0.14 } }),
    criar('sesta-na-sombra', 60, 62, PENTA, '0M -3m -5sus 0M', '0:4:6 6:7:2 8:9:8 | 0:12:8 8:9:8 | 0:7:4 4:2:4 8:-3:8 | 0:0:16',
        { arp: [0, 4, 8, 12], arpTipo: 'violao', leadTipo: 'ocarina', v: { arp: 0.085 } })
];
export const NOVAS_NOITE = [
    // ── duos ──
    criar('piano-de-estrelas', 58, 57, MENOR, '0m -4M 3M -2M', '0:12:6 6:15:2 8:19:8 | 0:20:8 8:15:8 | 0:19:4 4:15:4 8:10:8 | 0:14:8 8:10:8',
        { arp: [0, 4, 8, 12], arpTipo: 'harpa', leadTipo: 'celesta', leadCorte: 2400 }),
    criar('violoncelo-solitario', 50, 50, MENOR, '0m 5m -4M -5M', '0:7:8 8:12:8 | 0:8:12 12:5:4 | 0:3:8 8:8:8 | 0:7:8 8:2:8',
        { baixo: { 0: 0 }, baixoLen: 15, leadTipo: 'violoncelo', leadCorte: 1100 }),
    criar('caixinha-de-musica', 76, 64, MAIOR, '0M 7M -3m 5M', '0:16:4 4:12:4 8:7:4 | 0:14:4 4:11:4 8:7:4 | 0:12:4 4:9:4 8:16:4 | 0:17:4 4:16:4 8:12:4',
        { comp: 12, arp: VALSA, arpTipo: 'kalimba', leadTipo: 'sinoVidro', leadCorte: 3000, v: { lead: 0.13, arp: 0.055 } }),
    // ── trios ──
    criar('fogueira-baixa', 64, 52, MENOR, '0m -2M -4M -2M', '0:7:6 6:10:2 8:12:8 | 0:10:8 8:5:8 | 0:8:4 4:12:4 8:15:8 | 0:14:6 6:12:2 8:10:8',
        { arp: [0, 3, 6, 8, 11, 14], arpTipo: 'violao', leadTipo: 'ocarina', baixo: { 0: 0 }, baixoLen: 12, v: { arp: 0.08 } }),
    criar('luar-no-lago', 56, 53, LIDIO, '0M7 2M -3m7 0M7', '0:11:8 8:7:8 | 0:6:4 4:9:4 8:14:8 | 0:12:8 8:16:8 | 0:11:16',
        { arp: COLCHEIAS, arpTipo: 'harpa', leadTipo: 'flautaPan', v: { arp: 0.05, pad: 0.05 } }),
    criar('valsa-da-coruja', 84, 55, MENOR, '0m 5m 7M 0m', '0:12:6 6:15:2 8:19:4 | 0:17:8 8:20:4 | 0:19:4 4:14:4 8:11:4 | 0:12:12',
        { escala: [0, 2, 3, 5, 7, 8, 10, 11], comp: 12, baixo: { 0: 0 }, baixoLen: 4, arp: VALSA, arpTipo: 'pizzicato', leadTipo: 'violoncelo', leadCorte: 1200 }),
    // ── atmosféricas e tensas ──
    criar('bruma-lilas', 48, 48, DORICO, '0m7 5M 0m7 -2M', '0:10:16 | 0:9:8 8:5:8 | 0:7:12 12:3:4 | 0:5:16',
        { leadTipo: 'coro', leadCorte: 1100, arp: [6, 14], arpTipo: 'sino', v: { lead: 0.09, arp: 0.04, pad: 0.05 } }),
    criar('olhos-no-escuro', 88, 49, MENOR, '0m 0m -4M -5m', '4:7:4 12:8:4 | 0:7:6 8:3:8 | 4:8:4 12:12:4 | 0:10:8 8:7:8',
        { baixo: { 0: 0, 3: 0, 8: 0, 11: 0 }, arp: [2, 6, 10, 14], arpTipo: 'pizzicato', leadTipo: 'violoncelo', kick: [0, 10], kickTipo: 'kickSuave', extra: [{ tipo: 'clave', passos: [7], vol: 0.03 }], ritmos: RITMOS_NOITE, v: { pad: 0.035 } }),
    criar('vigia-da-cerca', 104, 54, PENTAm, '0m 0m 5m 3M', '0:12:4 6:10:2 8:7:8 | 0:5:2 2:7:2 4:12:8 | 0:17:4 6:15:2 8:12:8 | 0:15:4 4:10:4 8:7:8',
        { baixo: { 0: 0, 6: 0, 8: 0, 14: -2 }, leadTipo: 'ocarina', kick: [0, 8], kickTipo: 'taiko', shaker: [4, 12], extra: [{ tipo: 'tribal', passos: [3, 11, 14], vol: 0.05 }], v: { lead: 0.16, pad: 0.03, kick: 0.12 } }),
    criar('carta-pra-casa', 66, 58, MAIOR, '0M -1m -3m 5M 0M -5M 5M 7sus', '0:7:8 8:4:8 | 0:6:4 4:11:4 8:14:8 | 0:12:8 8:9:8 | 0:5:4 4:9:4 8:12:8 | 0:16:8 8:12:8 | 0:11:12 12:7:4 | 0:9:8 8:5:8 | 0:7:16',
        { arp: COLCHEIAS, arpTipo: 'violao', leadTipo: 'violoncelo', leadCorte: 1300, v: { arp: 0.075 } })
];
export const NOVAS_CHUVA = [
    criar('gotas-na-folha', 68, 60, PENTA, '0M -3m 0M -5sus', '0:16:4 6:19:2 8:21:8 | 0:12:8 8:16:8 | 0:19:4 4:16:4 8:14:8 | 0:14:4 4:9:4 8:7:8',
        { arp: [0, 3, 6, 9, 12], arpTipo: 'marimba', leadTipo: 'celesta', v: { lead: 0.14, arp: 0.05 } }),
    criar('janela-embacada', 52, 56, MENOR, '0m -4M 5m 7m', '0:7:8 8:3:8 | 0:8:12 12:12:4 | 0:8:8 8:5:8 | 0:7:8 8:2:8',
        { leadTipo: 'violoncelo', arp: ESPACADO, arpTipo: 'harpa', leadCorte: 1000 })
];
export const NOVAS_FRIO = [
    criar('primeira-neve', 62, 65, MAIOR, '0M7 -3m7 5M7 7sus', '0:11:8 8:7:8 | 0:12:8 8:4:8 | 0:9:4 4:12:4 8:16:8 | 0:14:16',
        { arp: [0, 4, 8, 12], arpTipo: 'cristal', leadTipo: 'celesta', v: { lead: 0.13, arp: 0.045 } }),
    criar('trenó', 106, 57, DORICO, '0m 5M -2M 0m', '0:12:2 2:12:2 4:15:4 8:19:8 | 0:21:4 4:17:4 8:14:8 | 0:17:4 4:14:4 8:10:8 | 0:12:16',
        { comp: 16, baixo: { 0: 0, 8: 7 }, baixoLen: 4, arp: COLCHEIAS, arpTipo: 'pizzicato', leadTipo: 'sinoGelo', shaker: COLCHEIAS, extra: [{ tipo: 'sininhos', passos: [0, 8], vol: 0.03 }], v: { lead: 0.13 } })
];
