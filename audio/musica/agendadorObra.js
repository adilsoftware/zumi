// Toca as composicoes completas (obras) sem alocacoes continuas e com prioridade de vozes
import { isLowPerf } from '../../core/state.js';
import { tocarInstrumento, tocarPercussao } from '../sounds.js';
import { setVozPrioridade } from '../sounds/sintese.js';
import { mtof } from './teoria.js';
import { DESENHOS, BATERIAS } from './trilhas/obrasBase.js';
import { S } from './estado.js';

const _vozesBuf = new Int16Array(8);
const _escadaBuf = new Int16Array(8);
const _baixoP = new Uint8Array(12);
const _baixoM = new Int16Array(12);
const _baixoL = new Float32Array(12);
const _pcsMask = new Uint8Array(12);
const _pulsoPassos = [0, 2, 4, 6, 8, 10, 12, 14];

function preencherVozes(ac, centro) {
    const len = Math.min(8, ac.pcs.length);
    for (let i = 0; i < len; i++) {
        let m = ac.pcs[i];
        while (m < centro - 6) m += 12;
        _vozesBuf[i] = m;
    }
    for (let i = 1; i < len; i++) {
        const key = _vozesBuf[i];
        let j = i - 1;
        while (j >= 0 && _vozesBuf[j] > key) {
            _vozesBuf[j + 1] = _vozesBuf[j];
            j--;
        }
        _vozesBuf[j + 1] = key;
    }
    return len;
}

function preencherEscada(ac) {
    _pcsMask.fill(0);
    for (let i = 0; i < ac.pcs.length; i++) _pcsMask[ac.pcs[i] % 12] = 1;
    let m = 48 + ac.baixo;
    _escadaBuf[0] = m;
    let len = 1;
    while (len < 6) {
        m++;
        if (_pcsMask[m % 12]) _escadaBuf[len++] = m;
    }
    return len;
}

function preencherLinhaBaixo(estilo, ac, prox, comp) {
    const r = 36 + ac.baixo;
    const q = r + ((ac.pcs[2] - ac.baixo + 12) % 12);
    const t = r + ((ac.pcs[1] - ac.baixo + 12) % 12);
    const alvo = 36 + prox.baixo;
    const passagem = alvo === r ? q : alvo + (alvo > r ? -1 : 1);

    if (estilo === 'longo') {
        _baixoP[0] = 0; _baixoM[0] = r; _baixoL[0] = comp;
        return 1;
    }
    if (estilo === 'andante') {
        _baixoP[0] = 0; _baixoM[0] = r; _baixoL[0] = 7;
        _baixoP[1] = 8; _baixoM[1] = q; _baixoL[1] = 5;
        _baixoP[2] = 14; _baixoM[2] = passagem; _baixoL[2] = 2;
        return 3;
    }
    if (estilo === 'caminha') {
        _baixoP[0] = 0; _baixoM[0] = r; _baixoL[0] = 4;
        _baixoP[1] = 4; _baixoM[1] = t; _baixoL[1] = 4;
        _baixoP[2] = 8; _baixoM[2] = q; _baixoL[2] = 4;
        _baixoP[3] = 12; _baixoM[3] = passagem; _baixoL[3] = 4;
        return 4;
    }
    if (estilo === 'valsa') {
        _baixoP[0] = 0; _baixoM[0] = r; _baixoL[0] = 8;
        _baixoP[1] = 8; _baixoM[1] = passagem; _baixoL[1] = 4;
        return 2;
    }
    if (estilo === 'pulso') {
        for (let k = 0; k < 8; k++) {
            const p = _pulsoPassos[k];
            _baixoP[k] = p;
            _baixoM[k] = p === 14 ? passagem : (p % 8 === 6 ? r + 12 : r);
            _baixoL[k] = 1.7;
        }
        return 8;
    }
    return 0;
}

function tocaObra(inst, m, vol, len, t, corte, din, sp) {
    const tHumano = Math.max(S.tProx, t + (Math.random() - 0.5) * 0.012);
    const vHumano = vol * din * (0.93 + Math.random() * 0.14);
    tocarInstrumento(inst, mtof(m), vHumano, len * sp, true, corte, tHumano);
}

function contemPasso(arr, passo) {
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] === passo) return true;
    }
    return false;
}

export function agendarObra(cfg, fator) {
    const idx = S.barra % cfg.compassos.length;
    const c = cfg.compassos[idx];
    const s = c.s;
    const comp = cfg.comp;
    const restam = cfg.compassos.length - idx;
    const sp = 60 / cfg.bpm / 4 * (restam === 1 ? 1.45 : restam === 2 ? 1.12 : 1);
    const d0 = s.din[0];
    const d1 = s.din[1];
    const din = (d0 + (d1 - d0) * (c.i / Math.max(1, c.n - 1))) * fator;
    const prox = cfg.compassos[(idx + 1) % cfg.compassos.length].ac;
    const prevPrio = setVozPrioridade(2);

    try {
        if (S.passo === 0 && s.pad) {
            setVozPrioridade(2);
            const nVozes = preencherVozes(c.ac, 62);
            const limVoz = isLowPerf ? Math.min(3, nVozes) : nVozes;
            const padVol = (s.padVol ?? 0.026) * din;
            const padDur = comp * sp * (restam === 1 ? 2.2 : 1.12);
            for (let vi = 0; vi < limVoz; vi++) {
                tocarInstrumento(s.pad, mtof(_vozesBuf[vi]), padVol, padDur, true, 950, S.tProx);
            }
        }

        const nEscada = preencherEscada(c.ac);
        const nBaixo = preencherLinhaBaixo(s.baixo, c.ac, prox, comp);
        const desenhos = DESENHOS[s.desenho || 'nada'] || [];
        const baterias = restam > 1 ? (BATERIAS[s.bat || 'nada'] || null) : null;

        for (let k = 0; k < 4; k++) {
            const i = S.passo + k;
            const t = S.tProx + k * sp;

            if (restam === 1) {
                if (i === 0) {
                    setVozPrioridade(2);
                    for (let j = 0; j < nEscada; j++) {
                        tocaObra(s.acomp || 'harpa', _escadaBuf[j], 0.055, comp * 1.8, t + j * 0.07, 2400, din, sp);
                    }
                }
            } else if (desenhos.length > 0) {
                setVozPrioridade(1);
                for (let di = 0; di < desenhos.length; di++) {
                    const des = desenhos[di];
                    if (des[0] === i) {
                        const voz = des[1];
                        const delay = s.desenho === 'valsa' ? (voz - 1) * 0.014 : 0;
                        tocaObra(s.acomp, _escadaBuf[voz], (s.acompVol ?? 0.06) * (i === 0 ? 1.15 : 0.92), des[2], t + delay, 2400, din, sp);
                    }
                }
            }

            if (nBaixo > 0) {
                setVozPrioridade(3);
                for (let bi = 0; bi < nBaixo; bi++) {
                    if (_baixoP[bi] === i) {
                        tocaObra('baixo', _baixoM[bi], s.baixoVol ?? 0.14, restam === 1 ? comp * 1.6 : _baixoL[bi], t, 750, din, sp);
                    }
                }
            }

            if (c.mel && c.mel.length > 0) {
                for (let mi = 0; mi < c.mel.length; mi++) {
                    const n = c.mel[mi];
                    if (n.p !== i) continue;
                    const len = n.len * (restam === 1 ? 1.8 : 1.08);
                    setVozPrioridade(3);
                    tocaObra(s.lead, n.m, s.leadVol ?? 0.16, len, t, s.corte || 2400, din, sp);
                    if (s.dobra && !isLowPerf) {
                        setVozPrioridade(1);
                        tocaObra(s.dobra[0], n.m + s.dobra[1], (s.leadVol ?? 0.16) * s.dobra[2], len, t + 0.018, 2200, din, sp);
                    }
                }
            }

            if (c.contra && c.contra.length > 0 && !isLowPerf) {
                setVozPrioridade(1);
                for (let ci = 0; ci < c.contra.length; ci++) {
                    const n = c.contra[ci];
                    if (n.p === i) tocaObra(s.voz2, n.m, s.voz2Vol ?? 0.075, n.len * (restam === 1 ? 1.8 : 1.08), t, 1500, din, sp);
                }
            }

            if (baterias) {
                for (let bi = 0; bi < baterias.length; bi++) {
                    const bat = baterias[bi];
                    if (contemPasso(bat[1], i)) {
                        const instP = bat[0];
                        setVozPrioridade((instP === 'kick' || instP === 'kickSuave' || instP === 'taiko' || instP === 'snare') ? 3 : 1);
                        tocarPercussao(instP, bat[2] * din * (0.93 + Math.random() * 0.14), t);
                    }
                }
                if (s.virada && c.i === c.n - 1 && (i === comp - 4 || i === comp - 2 || i === comp - 1)) {
                    setVozPrioridade(1);
                    tocarPercussao(s.virada, 0.06 * din * (0.93 + Math.random() * 0.14), t);
                }
            }

            if (i === 0 && c.i === 0 && s.brilho && !isLowPerf) {
                setVozPrioridade(1);
                tocaObra(s.brilho, _escadaBuf[5] + 12, 0.03, comp, t, 3500, din, sp);
            }
        }
    } finally {
        setVozPrioridade(prevPrio);
    }
    return sp;
}