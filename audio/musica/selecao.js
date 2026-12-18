// 🗺️ Escolha da trilha por região, clima e rodízio
import './trilhas/index.js';
import { isInRiver } from '../../world/map.js';
import { state } from '../../core/state.js';
import { player } from '../../entities/player.js';
import { TRILHAS_SANGUE } from './trilhas/classicas.js';
import {
    OUTONO_DIA,
    OUTONO_NOITE,
    MATA_DIA,
    MATA_NOITE,
    RIOS,
    MONTANHAS,
    FINAL_VITORIA
} from './trilhas/orquestradas.js';
import { OBRA_MURALHA } from './trilhas/obras.js';
import { OBRAS_DIA, OBRAS_NOITE } from './trilhas/index.js';
import { S } from './estado.js';

// 🔀 cada partida sorteia a ordem; todas as músicas da lista tocam antes de alguma repetir
export const ordens = new Map();
function embaralhada(lista) {
    let o = ordens.get(lista);
    if (!o) {
        o = [...lista];
        for (let i = o.length - 1; i > 0; i--) {
            const j = (Math.random() * (i + 1)) | 0;
            [o[i], o[j]] = [o[j], o[i]];
        }
        ordens.set(lista, o);
    }
    return o;
}
// ───────── REGIÕES: escolhem a coletânea de acordo com o lugar ─────────
// definirRegiaoMusical('outono' | 'mata' | 'rio' | 'montanha') força uma região; null volta ao automático
const OFFSETS_RIO = [[0, 0], [170, 0], [-170, 0], [0, 170], [0, -170]];
let regiaoForcada = null;
export function definirRegiaoMusical(nome) { regiaoForcada = nome || null; }
function regiaoAtual() {
    if (regiaoForcada) return regiaoForcada;
    try {
        const b = (player && player.biome) || state.currentBiome || state.biome || '';
        const n = String(typeof b === 'string' ? b : (b.id || b.nome || b.name || ''));
        if (/outon|autumn|fall/i.test(n)) return 'outono';
        if (/mata|selva|jungle|dense|profund|deep/i.test(n)) return 'mata';
        if (/mont|serra|mountain|rocky/i.test(n)) return 'montanha';
        if (/rio|river|lago|lake|pesca/i.test(n) || state.isFishing) return 'rio';
        for (let i = 0; i < OFFSETS_RIO.length; i++) {
            if (isInRiver(player.x + OFFSETS_RIO[i][0], player.y + OFFSETS_RIO[i][1])) return 'rio';
        }
    } catch (e) {}
    return null;
}
const REGIOES = {
    outono: { dia: OUTONO_DIA, noite: OUTONO_NOITE },
    mata: { dia: MATA_DIA, noite: MATA_NOITE },
    rio: { dia: RIOS, noite: RIOS },
    montanha: { dia: MONTANHAS, noite: MONTANHAS }
};
export const misturas = new Map(); // mantém a mesma lista (e a mesma ordem sorteada) durante a partida
function listaDaRegiao(base, noturno) {
    const periodo = noturno ? 'noite' : 'dia';
    const reg = regiaoAtual();
    if (reg && REGIOES[reg]) return REGIOES[reg][periodo];
    let m = misturas.get(base);
    if (!m) { // sem região definida: outono, mata e montanha entram no rodízio geral
        m = base.concat(REGIOES.outono[periodo], REGIOES.mata[periodo], MONTANHAS);
        misturas.set(base, m);
    }
    return m;
}

export function escolherTrilha(base, noturno, normal) {
    const inicio = S.barra === 0 && S.repeticoesCiclo === 0;
    // troca só no começo de uma música, ou na hora se mudou o período/clima
    if (S.cfgAtual && !inicio && base === S.baseAtual) return S.cfgAtual;
    if (S.cfgAtual && base !== S.baseAtual) { S.barra = 0; S.repeticoesCiclo = 0; } // música nova sempre do começo
    S.baseAtual = base;
    if (S.pedirVitoria && !noturno) { S.pedirVitoria = false; return FINAL_VITORIA; }
    // ⭐ uma a cada três músicas é uma das obras completas (inclusive a primeira da partida)
    if (normal && S.musicaIdx % 3 === 0) {
        const obras = embaralhada(noturno ? OBRAS_NOITE : OBRAS_DIA);
        return obras[(S.musicaIdx / 3) % obras.length];
    }
    const lista = normal ? listaDaRegiao(base, noturno) : base;
    if (base === TRILHAS_SANGUE && !ordens.has(base)) {
        const o = embaralhada(base);
        const idxM = o.indexOf(OBRA_MURALHA);
        if (idxM !== -1) { o.splice(idxM, 1); o.splice(S.musicaIdx % base.length, 0, OBRA_MURALHA); }
    }
    return embaralhada(lista)[S.musicaIdx % lista.length];
}
