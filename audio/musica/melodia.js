// Geracao de melodia e harmonia (zero GC continuo com buffers reutilizaveis)
import { S } from './estado.js';

const MAX_NOTAS_ESCALA = 20;
const MAX_PASSOS_BAR = 24;

// Pool reutilizavel de slots de nota por compasso (evita criar {} a cada compasso)
const _melSlots = new Array(MAX_PASSOS_BAR);
const _melResultado = new Array(MAX_PASSOS_BAR);
for (let i = 0; i < MAX_PASSOS_BAR; i++) {
    _melSlots[i] = { m: 0, len: 0 };
    _melResultado[i] = null;
}

const _notas = new Int16Array(MAX_NOTAS_ESCALA);
const _tonsAcorde = new Int16Array(MAX_NOTAS_ESCALA);
const _fundamentais = new Int16Array(MAX_NOTAS_ESCALA);
const _suspensas = new Int16Array(MAX_NOTAS_ESCALA);
const _acordePcs = new Uint8Array(12);
const _contornoBuf = new Int8Array(16);

function limparResultado() {
    for (let i = 0; i < MAX_PASSOS_BAR; i++) _melResultado[i] = null;
}

export function melodiaEscrita(cfg) {
    limparResultado();
    const barra = cfg.tema[S.barra % cfg.tema.length];
    for (let i = 0; i < barra.length; i++) {
        const nota = barra[i];
        const p = nota[0];
        if (p >= 0 && p < MAX_PASSOS_BAR) {
            const slot = _melSlots[p];
            slot.m = cfg.raiz + 12 + nota[1];
            slot.len = nota[2];
            _melResultado[p] = slot;
        }
    }
    return _melResultado;
}

function pertoBuffer(buf, count, ref) {
    if (count <= 0) return ref;
    let melhor = buf[0];
    let menorDist = Math.abs(melhor - ref);
    for (let i = 1; i < count; i++) {
        const v = buf[i];
        const dist = Math.abs(v - ref);
        if (dist < menorDist) {
            menorDist = dist;
            melhor = v;
        }
    }
    return melhor;
}

function criarMotivo(cfg) {
    const ritmo = cfg.ritmos[(Math.random() * cfg.ritmos.length) | 0];
    const len = Math.min(16, ritmo.length);
    _contornoBuf[0] = 0;
    let grau = 0;
    let saltou = false;
    let direcao = Math.random() < 0.65 ? 1 : -1;
    const meio = Math.ceil(len / 2);
    for (let k = 1; k < len; k++) {
        if (k === meio || Math.abs(grau) >= 3) direcao = grau > 0 ? -1 : 1;
        let delta = direcao;
        if (!saltou && Math.random() < 0.2) { delta = direcao * 2; saltou = true; }
        else if (Math.random() < 0.12) delta = 0;
        grau += delta;
        _contornoBuf[k] = grau;
    }
    if (!S.motivo) {
        S.motivo = { nome: cfg.nome, ritmo, contorno: new Int8Array(16), len, ativo: true };
    } else {
        S.motivo.nome = cfg.nome;
        S.motivo.ritmo = ritmo;
        S.motivo.len = len;
        S.motivo.ativo = true;
    }
    for (let k = 0; k < len; k++) S.motivo.contorno[k] = _contornoBuf[k];
    return S.motivo;
}

export function gerarMelodia(cfg, ac) {
    limparResultado();
    const pergunta = S.barra % 2 === 0;
    if (!S.motivo || S.motivo.nome !== cfg.nome) {
        criarMotivo(cfg);
        S.motivo.ativo = Math.random() <= cfg.probMel;
    } else if (pergunta) {
        S.motivo.ativo = Math.random() <= cfg.probMel;
    }
    if (!S.motivo.ativo) return _melResultado;

    const lo = cfg.raiz + 12;
    const hi = cfg.raiz + 31;
    let nNotas = 0;
    for (let o = 0; o < 2; o++) {
        for (let ei = 0; ei < cfg.escala.length; ei++) {
            const m = cfg.raiz + 12 + o * 12 + cfg.escala[ei];
            if (m >= lo && m <= hi && nNotas < MAX_NOTAS_ESCALA) _notas[nNotas++] = m;
        }
    }
    // Insertion sort in-place em _notas (max 20 elementos, zero alocacao)
    for (let i = 1; i < nNotas; i++) {
        const key = _notas[i];
        let j = i - 1;
        while (j >= 0 && _notas[j] > key) {
            _notas[j + 1] = _notas[j];
            j--;
        }
        _notas[j + 1] = key;
    }

    _acordePcs.fill(0);
    for (let i = 0; i < ac.q.length; i++) {
        _acordePcs[(ac.r + ac.q[i] + 120) % 12] = 1;
    }
    const pcFund = (ac.r + 120) % 12;

    let nTons = 0, nFund = 0, nSusp = 0;
    for (let i = 0; i < nNotas; i++) {
        const m = _notas[i];
        const pc = (m - cfg.raiz + 120) % 12;
        if (_acordePcs[pc]) {
            _tonsAcorde[nTons++] = m;
            if (pc === pcFund) _fundamentais[nFund++] = m;
            else _suspensas[nSusp++] = m;
        }
    }
    if (nTons === 0) return _melResultado;

    const refNota = pertoBuffer(_tonsAcorde, nTons, cfg.raiz + 19);
    let base = 0;
    for (let i = 0; i < nNotas; i++) {
        if (_notas[i] === refNota) { base = i; break; }
    }

    const total = S.motivo.ritmo.length;
    let atual = _notas[base];
    for (let k = 0; k < total; k++) {
        const step = S.motivo.ritmo[k][0];
        const len = S.motivo.ritmo[k][1];
        const idx = Math.max(0, Math.min(nNotas - 1, base + S.motivo.contorno[k]));
        let m = _notas[idx];
        let dur = len;
        if (k === total - 1) {
            if (pergunta) {
                m = nSusp > 0 ? pertoBuffer(_suspensas, nSusp, atual) : pertoBuffer(_tonsAcorde, nTons, atual);
            } else {
                m = nFund > 0 ? pertoBuffer(_fundamentais, nFund, atual) : pertoBuffer(_tonsAcorde, nTons, atual);
                dur = Math.max(len, 16 - step);
            }
        } else if (step % 8 === 0) {
            m = pertoBuffer(_tonsAcorde, nTons, m);
        } else if (!pergunta && k === total - 2) {
            const alvo = nFund > 0 ? pertoBuffer(_fundamentais, nFund, atual) : pertoBuffer(_tonsAcorde, nTons, atual);
            let ia = -1;
            for (let i = 0; i < nNotas; i++) {
                if (_notas[i] === alvo) { ia = i; break; }
            }
            if (ia >= 0) {
                m = ia + 1 < nNotas ? _notas[ia + 1] : (ia - 1 >= 0 ? _notas[ia - 1] : alvo);
            } else {
                m = alvo;
            }
        }
        atual = m;
        if (step >= 0 && step < MAX_PASSOS_BAR) {
            const slot = _melSlots[step];
            slot.m = m;
            slot.len = dur;
            _melResultado[step] = slot;
        }
    }
    S.ultimoM = atual;
    return _melResultado;
}

const INTERVALOS_HARM = [4, 3, 5, 7];
export function harmonizar(cfg, nota) {
    for (let i = 0; i < INTERVALOS_HARM.length; i++) {
        const d = INTERVALOS_HARM[i];
        const pc = (((nota + d - cfg.raiz) % 12) + 12) % 12;
        if (cfg.escala.includes(pc)) return nota + d;
    }
    return null;
}

export function acento(i) {
    const base = i === 0 ? 1.12 : i === 8 ? 1.05 : i % 4 === 0 ? 0.98 : i % 2 === 0 ? 0.9 : 0.8;
    return base * (0.95 + Math.random() * 0.1);
}

export const humano = t => Math.max(S.tProx, t + (Math.random() - 0.5) * 0.01);

export const AGUDOS = ['cristal', 'sinoVidro', 'sinoGelo', 'celesta', 'sino'];