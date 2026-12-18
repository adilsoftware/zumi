// Leitura de acordes e notas usada pelas obras

// ═════════════════════ OBRAS: 6 COMPOSIÇÕES COMPLETAS ═════════════════════
// Diferente das outras trilhas: têm começo, desenvolvimento, clímax e final.
// Acordes por nome (D, Bm, A/C#, Gmaj7...). Melodias por nota:duração em semicolcheias ("F#5:4", "r:2" = pausa).
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function nota(txt) {
    const [, l, ac, o] = txt.match(/^([A-G])([#b]?)(\d)$/);
    return (Number(o) + 1) * 12 + SEMI[l] + (ac === '#' ? 1 : ac === 'b' ? -1 : 0);
}
const QUALIDADE = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], dim: [0, 3, 6] };
function acorde(txt) {
    const [corpo, baixo] = txt.split('/');
    const [, l, ac, q] = corpo.match(/^([A-G])([#b]?)(.*)$/);
    const raiz = (SEMI[l] + (ac === '#' ? 1 : ac === 'b' ? -1 : 0) + 12) % 12;
    const bx = baixo ? (SEMI[baixo[0]] + (baixo[1] === '#' ? 1 : baixo[1] === 'b' ? -1 : 0) + 12) % 12 : raiz;
    const qList = QUALIDADE[q] || QUALIDADE[''];
    return { raiz, baixo: bx, pcs: qList.map(x => (raiz + x) % 12) };
}

function frases(txt) {
    if (!txt) return [];
    return txt.split('|').map(c => {
        let p = 0;
        const notas = [];
        for (const x of c.trim().split(/\s+/)) {
            const [n, d] = x.split(':');
            if (n !== 'r') notas.push({ p, m: nota(n), len: Number(d) });
            p += Number(d);
        }
        notas.total = p;
        return notas;
    });
}
// desenhos de acompanhamento: [passo, voz do acorde (0 = mais grave), duração]
export const DESENHOS = {
    nada: [],
    dedilhado: [[0, 0, 6], [2, 2, 4], [4, 3, 4], [6, 4, 4], [8, 1, 6], [10, 3, 4], [12, 4, 4], [14, 3, 2]],
    harpejo: [[0, 0, 8], [2, 1, 6], [4, 2, 6], [6, 3, 6], [8, 4, 6], [10, 5, 4], [12, 3, 4], [14, 2, 2]],
    calmo: [[0, 0, 12], [4, 2, 8], [8, 3, 8], [12, 4, 4]],
    valsa: [[4, 1, 3], [4, 2, 3], [4, 3, 3], [8, 1, 3], [8, 2, 3], [8, 3, 3]],
    valsaFluida: [[0, 0, 4], [2, 2, 4], [4, 3, 4], [6, 4, 4], [8, 3, 4], [10, 2, 2]],
    marcha: [[0, 0, 2], [2, 2, 2], [4, 3, 2], [6, 2, 2], [8, 1, 2], [10, 3, 2], [12, 4, 2], [14, 3, 2]],
    ostinato: [[0, 0, 2], [2, 3, 2], [3, 3, 1], [4, 1, 2], [6, 3, 2], [8, 0, 2], [10, 4, 2], [11, 4, 1], [12, 3, 2], [14, 1, 2]]
};
// percussão por intensidade: [instrumento, passos, volume]
export const BATERIAS = {
    nada: [],
    leve: [['shaker', [4, 12], 0.022], ['madeira', [8], 0.022]],
    media: [['kickSuave', [0, 8], 0.1], ['shaker', [2, 6, 10, 14], 0.025], ['madeira', [4, 12], 0.03]],
    cheia: [['kick', [0, 8, 10], 0.12], ['clap', [4, 12], 0.05], ['hat', [2, 6, 10, 14], 0.022], ['shaker', [1, 5, 9, 13], 0.018], ['pandeiro', [7, 15], 0.022]],
    valsaLeve: [['madeira', [4, 8], 0.02]],
    valsaCheia: [['kickSuave', [0], 0.1], ['shaker', [4, 8], 0.028], ['pandeiro', [10], 0.02]],
    guerra: [['taiko', [0, 3, 8, 11], 0.13], ['tribal', [6, 7, 14], 0.05], ['snare', [4, 12], 0.05]],
    pulsar: [['kickSuave', [0, 3], 0.14], ['sinoGrave', [0], 0.018]]
};
export function obra(nome, bpm, compasso, secoes) {
    const compassos = [];
    for (const s of secoes) {
        const acs = s.acordes.split(/\s+/).map(acorde), mel = frases(s.mel), contra = frases(s.contra);
        acs.forEach((ac, i) => compassos.push({ ac, s, i, n: acs.length, mel: mel[i] || [], contra: contra[i] || [] }));
    }
    return { nome, bpm, comp: compasso, compassos, acordes: compassos.map(c => c.ac), vezes: 1 };
}
