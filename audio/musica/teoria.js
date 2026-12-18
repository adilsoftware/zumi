// 🎼 Notas, escalas, ritmos, grooves e criadores de trilha

// ───────────────────────── TEORIA MUSICAL ─────────────────────────
export const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
// Ritmos de melodia: [passo (0-15), duração em passos]
export const RITMOS_DIA = [
    [[0, 3], [3, 1], [4, 2], [6, 2], [8, 3], [11, 1], [12, 4]],
    [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
    [[2, 2], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]],
    [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]]
];
export const RITMOS_NOITE = [
    [[0, 8], [8, 6]],
    [[4, 6], [12, 4]],
    [[0, 6], [8, 8]],
    [[2, 4], [8, 4], [12, 4]]
];
export const RITMOS_CALMO = [
    [[0, 4], [4, 4], [8, 6]],
    [[2, 4], [6, 2], [8, 4], [12, 4]],
    [[0, 6], [8, 2], [10, 2], [12, 4]],
    [[0, 3], [4, 4], [10, 2], [12, 4]]
];
export const MAIOR = [0, 2, 4, 5, 7, 9, 11], MENOR = [0, 2, 3, 5, 7, 8, 10];
export const ac = (r, ...q) => ({ r, q });
// ═════════════════════ COLETÂNEA NOVA ═════════════════════
// prog: um acorde por compasso, "semitom+tipo" (M, m, M7, m7, 7, sus, dim)
// tema: compassos separados por "|", cada nota "passo:semitom:duração" (semitom acima da raiz + 1 oitava)
// comp: 12 = compasso de valsa (3 tempos); o normal é 16
export const TIPOS = { M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], sus: [0, 5, 7], dim: [0, 3, 6] };
export const DORICO = [0, 2, 3, 5, 7, 9, 10], MIXO = [0, 2, 4, 5, 7, 9, 10], LIDIO = [0, 2, 4, 6, 7, 9, 11], PENTA = [0, 2, 4, 7, 9], PENTAm = [0, 3, 5, 7, 10];
export function criar(nome, bpm, raiz, escala, prog, tema, o = {}) {
    return {
        nome, bpm, raiz, escala, swing: 0,
        acordes: prog.split(' ').map(x => { const [, r, q] = x.match(/^(-?\d+)(.+)$/); return { r: Number(r), q: TIPOS[q] }; }),
        tema: tema.split('|').map(c => c.trim().split(/\s+/).filter(Boolean).map(n => n.split(':').map(Number))),
        baixo: {}, baixoLen: 2, arp: [], arpTipo: 'harpa', leadTipo: 'flauta', leadCorte: 2200, padCorte: 800,
        kick: [], snare: [], hat: [], shaker: [], ritmos: RITMOS_CALMO, probMel: 1,
        ...o,
        v: { lead: 0.18, arp: 0.065, baixo: 0.18, pad: 0, kick: 0.17, snare: 0.08, hat: 0.03, ...(o.v || {}) }
    };
}
export const COLCHEIAS = [0, 2, 4, 6, 8, 10, 12, 14], VALSA = [4, 8], ESPACADO = [0, 6, 12];
// ═════════════════════ GRANDE COLETÂNEA: 45 TRILHAS ORQUESTRADAS ═════════════════════
// Cada uma soma: melodia + dobra (2º instrumento na melodia) + arpejo + camadas extras + baixo + pad + percussão.
// A 1ª passada é mais leve; na 2ª entram a dobra e a última camada, para a música crescer.
export const P = (tipo, passos, vol) => ({ tipo, passos, vol });
export const GROOVES = {
    nada:    { baixo: { 0: 0 }, baixoLen: 13 },
    sereno:  { baixo: { 0: 0, 8: 7 }, baixoLen: 6, extra: [P('madeira', [12], 0.025)] },
    passeio: { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 2, kick: [0, 8], hat: [4, 12], shaker: [2, 6, 10, 14], swing: 0.18 },
    danca:   { baixo: { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 14: 7 }, baixoLen: 1.8, kick: [0, 6, 8], snare: [4, 12], shaker: [1, 3, 5, 7, 9, 11, 13, 15], extra: [P('pandeiro', [2, 10, 14], 0.035)] },
    marcha:  { baixo: { 0: 0, 4: 0, 8: 7, 12: 7 }, baixoLen: 2.5, kick: [0, 8], snare: [4, 12, 14], extra: [P('tom', [7], 0.05)] },
    tribal:  { baixo: { 0: 0, 3: 0, 6: 0, 10: 7, 12: 0 }, baixoLen: 2, kick: [0, 10], kickTipo: 'kickSuave', shaker: [2, 6, 10, 14], extra: [P('tribal', [3, 6, 11], 0.06), P('conga', [8, 14, 15], 0.05)] },
    rio:     { baixo: { 0: 0, 6: 7, 8: 12 }, baixoLen: 4, shaker: [2, 6, 10, 14], extra: [P('bongo', [4, 11, 12], 0.045)], swing: 0.12 },
    valsa:   { comp: 12, baixo: { 0: 0 }, baixoLen: 4, extra: [P('madeira', [4, 8], 0.03)] },
    epico:   { baixo: { 0: 0, 2: 0, 6: 0, 8: 0, 10: 0, 14: 7 }, baixoLen: 1.8, kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [4, 12], extra: [P('tribal', [6, 7, 14], 0.07)], fill: P('tom', [12, 13, 14, 15], 0.1) },
    neve:    { baixo: { 0: 0, 10: 7 }, baixoLen: 7, extra: [P('sininhos', [0], 0.025), P('neve', [4, 12], 0.03)] },
    pulso:   { baixo: { 0: 0, 3: 0, 8: 0, 11: 1 }, baixoLen: 3, kick: [0, 2, 8, 10], kickTipo: 'kickSuave', extra: [P('sinoGrave', [0], 0.03)] }
};
export const ARPS = { col: COLCHEIAS, valsa: VALSA, esp: ESPACADO, sinc: [0, 3, 6, 10, 12], contra: [2, 6, 10, 14], quatro: [0, 4, 8, 12], nao: [] };
// camada: "instrumento passos grau(0-2) oitava(semitons) duração volume"
const camada = txt => { const [tipo, passos, grau, oit, len, vol] = txt.split(' '); return { tipo, passos: passos.split(',').map(Number), grau: +grau, oit: +oit, len: +len, vol: +vol }; };
export function faixa(nome, bpm, raiz, escala, prog, groove, lead, dobra, arp, camadas, tema, o = {}) {
    const [arpTipo, padrao] = arp.split(' ');
    const [dTipo, dOit, dVol] = dobra.split(' ');
    return criar(nome, bpm, raiz, escala, prog, tema, {
        ...GROOVES[groove], leadTipo: lead, arpTipo, arp: ARPS[padrao],
        dobra: { tipo: dTipo, oit: +dOit, vol: +dVol }, camadas: camadas.map(camada),
        ...o, v: { lead: 0.15, arp: 0.05, baixo: 0.16, pad: 0.028, kick: 0.15, snare: 0.07, hat: 0.028, ...(o.v || {}) }
    });
}
export const HARM = [0, 2, 3, 5, 7, 8, 11], FRIGIO = [0, 1, 3, 5, 7, 8, 10], FRIGIO_DOM = [0, 1, 4, 5, 7, 8, 10], LOCRIO = [0, 1, 3, 5, 6, 8, 10];
