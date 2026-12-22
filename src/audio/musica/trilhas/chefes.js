// ⚔️ Temas dos chefes
import { RITMOS_DIA, RITMOS_NOITE } from '../teoria.js';

// ⚔️ TEMAS DOS CHEFES: entram quando o chefe está perto; na fase 2 (menos de 50% de vida) ficam mais rápidos e cheios
// "sangue: true" = sem pausa entre repetições
export const TEMA_LAVA = {
    sangue: true, nome: 'coracao-de-magma', bpm: 128, raiz: 50, escala: [0, 1, 4, 5, 7, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 4, 7] }, { r: 1, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }, { r: -2, q: [0, 3, 7] }],
    baixo: { 0: 0, 2: 0, 3: 0, 6: 0, 8: 0, 10: 0, 11: 1, 14: -2 }, baixoLen: 1.5,
    arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'pizzicato',
    leadTipo: 'metais', leadCorte: 1700, padCorte: 700, stab: [0],
    kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [4, 12], hat: [], shaker: [2, 6, 10, 14],
    extra: [{ tipo: 'bigorna', passos: [4, 12], vol: 0.05 }, { tipo: 'tribal', passos: [6, 7, 14], vol: 0.08 }],
    fill: { tipo: 'tom', passos: [12, 13, 14, 15], vol: 0.12 },
    ritmos: RITMOS_DIA, probMel: 0.9,
    v: { lead: 0.13, arp: 0.065, baixo: 0.2, pad: 0.04, kick: 0.19, snare: 0.1, hat: 0.03 }
};
export const TEMA_LAVA_FURIA = {
    ...TEMA_LAVA, nome: 'erupcao', bpm: 148, harm: 0.5,
    kick: [0, 2, 4, 6, 8, 10, 12, 14],
    extra: [...TEMA_LAVA.extra, { tipo: 'hat', passos: [1, 3, 5, 7, 9, 11, 13, 15], vol: 0.035 }, { tipo: 'bigorna', passos: [10], vol: 0.04 }]
};
export const TEMA_SANGUE_CHEFE = {
    sangue: true, nome: 'colosso-de-sangue', bpm: 100, raiz: 45, escala: [0, 1, 3, 5, 6, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 3, 7] }, { r: 6, q: [0, 3, 6] }, { r: 1, q: [0, 4, 7] }, { r: -1, q: [0, 3, 6] }],
    baixo: { 0: 0, 3: 0, 6: 0, 8: 0, 11: 0, 14: 1 }, baixoLen: 2.5,
    arp: [0, 3, 6, 8, 11, 14], arpTipo: 'violoncelo',
    leadTipo: 'metais', leadCorte: 1400, padCorte: 1000, padTipo: 'coro', stab: [0],
    kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [12], hat: [], shaker: [],
    extra: [{ tipo: 'sinoGrave', passos: [0], vol: 0.035 }, { tipo: 'tribal', passos: [6, 14], vol: 0.09 }],
    fill: { tipo: 'tom', passos: [13, 14, 15], vol: 0.12 },
    ritmos: RITMOS_NOITE, probMel: 0.9,
    v: { lead: 0.14, arp: 0.05, baixo: 0.21, pad: 0.026, kick: 0.2, snare: 0.1, hat: 0.03 }
};
export const TEMA_SANGUE_FURIA = {
    ...TEMA_SANGUE_CHEFE, nome: 'furia-escarlate', bpm: 120, harm: 0.5, ritmos: RITMOS_DIA,
    kick: [0, 2, 3, 6, 8, 10, 11, 14], snare: [4, 12],
    extra: [...TEMA_SANGUE_CHEFE.extra, { tipo: 'bigorna', passos: [4, 12], vol: 0.035 }, { tipo: 'hat', passos: [2, 6, 10, 14], vol: 0.035 }]
};
