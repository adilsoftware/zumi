// 🎻 Toca as composições completas (obras)
import { tocarInstrumento, tocarPercussao } from '../sounds.js';
import { mtof } from './teoria.js';
import { DESENHOS, BATERIAS } from './trilhas/obrasBase.js';
import { S } from './estado.js';

// condução de vozes: cada nota do acorde vai para a oitava mais próxima do centro anterior (sem saltos)
function vozes(ac, centro) {
    return ac.pcs.map(pc => { let m = pc; while (m < centro - 6) m += 12; return m; }).sort((a, b) => a - b);
}
function escada(ac) { // vozes abertas para o acompanhamento
    const r = [];
    let m = 48 + ac.baixo;
    r.push(m);
    while (r.length < 6) { m++; if (ac.pcs.includes(m % 12)) r.push(m); }
    return r;
}
function linhaBaixo(estilo, ac, prox, comp) {
    const r = 36 + ac.baixo, q = r + ((ac.pcs[2] - ac.baixo + 12) % 12), t = r + ((ac.pcs[1] - ac.baixo + 12) % 12);
    const alvo = 36 + prox.baixo, passagem = alvo === r ? q : alvo + (alvo > r ? -1 : 1); // nota que conduz ao próximo acorde
    if (estilo === 'longo') return [[0, r, comp]];
    if (estilo === 'andante') return [[0, r, 7], [8, q, 5], [14, passagem, 2]];
    if (estilo === 'caminha') return [[0, r, 4], [4, t, 4], [8, q, 4], [12, passagem, 4]];
    if (estilo === 'valsa') return [[0, r, 8], [8, passagem, 4]];
    if (estilo === 'pulso') return [0, 2, 4, 6, 8, 10, 12, 14].map(p => [p, p === 14 ? passagem : (p % 8 === 6 ? r + 12 : r), 1.7]);
    return [];
}
export function agendarObra(cfg, fator) {
    const idx = S.barra % cfg.compassos.length, c = cfg.compassos[idx], s = c.s, comp = cfg.comp;
    const restam = cfg.compassos.length - idx;
    const sp = 60 / cfg.bpm / 4 * (restam === 1 ? 1.45 : restam === 2 ? 1.12 : 1); // o final desacelera
    const [d0, d1] = s.din;
    const din = (d0 + (d1 - d0) * (c.i / Math.max(1, c.n - 1))) * fator; // crescendo/diminuendo da seção
    const h = () => (Math.random() - 0.5) * 0.012, v = x => x * din * (0.93 + Math.random() * 0.14); // toque humano
    const toca = (inst, m, vol, len, t, corte = 2400) => tocarInstrumento(inst, mtof(m), v(vol), len * sp, true, corte, Math.max(S.tProx, t + h()));
    const prox = cfg.compassos[(idx + 1) % cfg.compassos.length].ac;

    if (S.passo === 0 && s.pad) {
        vozes(c.ac, 62).forEach(m => tocarInstrumento(s.pad, mtof(m), (s.padVol ?? 0.026) * din, comp * sp * (restam === 1 ? 2.2 : 1.12), true, 950, S.tProx));
    }

    const escadaAc = escada(c.ac);
    const linhasBaixo = linhaBaixo(s.baixo, c.ac, prox, comp);
    const desenhos = DESENHOS[s.desenho || 'nada'] || [];
    const baterias = restam > 1 ? (BATERIAS[s.bat || 'nada'] || []) : null;

    for (let k = 0; k < 4; k++) {
        const i = S.passo + k, t = S.tProx + k * sp;
        if (restam === 1) {
            if (i === 0) escadaAc.forEach((m, j) => toca(s.acomp || 'harpa', m, 0.055, comp * 1.8, t + j * 0.07)); // acorde final rolado
        } else {
            for (let di = 0; di < desenhos.length; di++) {
                const [p, voz, len] = desenhos[di];
                if (p === i) toca(s.acomp, escadaAc[voz], (s.acompVol ?? 0.06) * (i === 0 ? 1.15 : 0.92), len, t + (s.desenho === 'valsa' ? (voz - 1) * 0.014 : 0));
            }
        }
        for (let bi = 0; bi < linhasBaixo.length; bi++) {
            const [p, m, len] = linhasBaixo[bi];
            if (p === i) toca('baixo', m, s.baixoVol ?? 0.14, restam === 1 ? comp * 1.6 : len, t, 750);
        }
        if (c.mel) {
            for (let mi = 0; mi < c.mel.length; mi++) {
                const n = c.mel[mi];
                if (n.p !== i) continue;
                const len = n.len * (restam === 1 ? 1.8 : 1.08);
                toca(s.lead, n.m, s.leadVol ?? 0.16, len, t, s.corte || 2400);
                if (s.dobra) toca(s.dobra[0], n.m + s.dobra[1], (s.leadVol ?? 0.16) * s.dobra[2], len, t + 0.018, 2200);
            }
        }
        if (c.contra) {
            for (let ci = 0; ci < c.contra.length; ci++) {
                const n = c.contra[ci];
                if (n.p === i) toca(s.voz2, n.m, s.voz2Vol ?? 0.075, n.len * (restam === 1 ? 1.8 : 1.08), t, 1500);
            }
        }
        if (baterias) {
            for (let bi = 0; bi < baterias.length; bi++) {
                const [inst, passos, vol] = baterias[bi];
                if (passos.includes(i)) tocarPercussao(inst, v(vol), t);
            }
            if (s.virada && c.i === c.n - 1 && (i === comp - 4 || i === comp - 2 || i === comp - 1)) tocarPercussao(s.virada, v(0.06), t);
        }
        if (i === 0 && c.i === 0 && s.brilho) toca(s.brilho, escadaAc[5] + 12, 0.03, comp, t, 3500);
    }
    return sp;
}
