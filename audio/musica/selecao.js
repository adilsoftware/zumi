// Escolha equilibrada da trilha por bioma, lua especial e rodizio sem repeticoes precoces
import './trilhas/index.js';
import { state } from '../../core/state.js';
import { obterBiomaMusical } from './bioma.js';
import { TRILHAS_SANGUE, TRILHAS_FRIO_NOITE } from './trilhas/classicas.js';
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
import {
    OBRAS_DIA,
    OBRAS_NOITE,
    OBRAS_FRIO_NOITE,
    TRILHAS_PANTANO_DIA,
    TRILHAS_PANTANO_NOITE,
    TRILHAS_FLORESTA_DIA,
    TRILHAS_FLORESTA_NOITE,
    TRILHAS_CAMPINA_DIA,
    TRILHAS_CAMPINA_NOITE,
    LUA_LOBO_NOITE,
    LUA_NEGRA_NOITE
} from './trilhas/index.js';
import { S } from './estado.js';

export const ordens = new Map();
function embaralhada(lista) {
    let o = ordens.get(lista);
    if (!o) {
        o = [...lista];
        for (let i = o.length - 1; i > 0; i--) {
            const j = (Math.random() * (i + 1)) | 0;
            const tmp = o[i];
            o[i] = o[j];
            o[j] = tmp;
        }
        ordens.set(lista, o);
    }
    return o;
}

// definirRegiaoMusical('outono' | 'mata' | 'rio' | 'montanha' | 'pantano' | 'floresta' | 'campina' | null)
let regiaoForcada = null;
export function definirRegiaoMusical(nome) {
    regiaoForcada = nome || null;
}

const REGIOES = {
    outono: { dia: OUTONO_DIA, noite: OUTONO_NOITE },
    mata: { dia: MATA_DIA, noite: MATA_NOITE },
    rio: { dia: RIOS, noite: RIOS },
    montanha: { dia: MONTANHAS, noite: MONTANHAS },
    pantano: { dia: TRILHAS_PANTANO_DIA, noite: TRILHAS_PANTANO_NOITE },
    floresta: { dia: TRILHAS_FLORESTA_DIA, noite: TRILHAS_FLORESTA_NOITE },
    campina: { dia: TRILHAS_CAMPINA_DIA, noite: TRILHAS_CAMPINA_NOITE }
};

export const misturas = new Map();

function listaDaRegiao(base, noturno, bioma) {
    const periodo = noturno ? 'noite' : 'dia';
    if (!regiaoForcada && noturno && state.currentMoon && state.currentMoon.id) {
        const moonId = state.currentMoon.id;
        if (moonId === 'wolf' && LUA_LOBO_NOITE.length > 0 && bioma !== 'pantano') return LUA_LOBO_NOITE;
        if (moonId === 'black' && LUA_NEGRA_NOITE.length > 0 && bioma !== 'pantano') return LUA_NEGRA_NOITE;
        if (moonId === 'cold' && TRILHAS_FRIO_NOITE.length > 0) return TRILHAS_FRIO_NOITE;
    }

    const reg = regiaoForcada || bioma;
    if (reg && REGIOES[reg] && REGIOES[reg][periodo] && REGIOES[reg][periodo].length > 0) {
        return REGIOES[reg][periodo];
    }
    let m = misturas.get(base);
    if (!m) {
        m = base.concat(REGIOES.outono[periodo], REGIOES.mata[periodo], MONTANHAS);
        misturas.set(base, m);
    }
    return m;
}

export function escolherTrilha(base, noturno, normal, bioma = obterBiomaMusical()) {
    const inicio = S.barra === 0 && S.repeticoesCiclo === 0;
    if (S.cfgAtual && !inicio && base === S.baseAtual) return S.cfgAtual;
    if (S.cfgAtual && base !== S.baseAtual) {
        S.barra = 0;
        S.repeticoesCiclo = 0;
    }
    S.baseAtual = base;
    if (S.pedirVitoria && !noturno) {
        S.pedirVitoria = false;
        return FINAL_VITORIA;
    }

    // Obras tocam a cada 5 faixas (nunca no inicio imediato da partida)
    const moonEspecial = noturno && state.currentMoon && (state.currentMoon.id === 'wolf' || state.currentMoon.id === 'black');
    if (normal && bioma !== 'pantano' && !moonEspecial && !regiaoForcada && S.musicaIdx % 5 === 2) {
        const obrasPool = noturno ? (bioma === 'frio' ? OBRAS_FRIO_NOITE : OBRAS_NOITE) : OBRAS_DIA;
        const obras = embaralhada(obrasPool);
        return obras[((S.musicaIdx / 5) | 0) % obras.length];
    }

    const lista = normal ? listaDaRegiao(base, noturno, bioma) : base;
    if (base === TRILHAS_SANGUE && !ordens.has(base)) {
        const o = embaralhada(base);
        const idxM = o.indexOf(OBRA_MURALHA);
        if (idxM !== -1) {
            o.splice(idxM, 1);
            o.splice(S.musicaIdx % base.length, 0, OBRA_MURALHA);
        }
    }
    return embaralhada(lista)[S.musicaIdx % lista.length];
}