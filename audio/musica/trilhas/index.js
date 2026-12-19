// Monta as listas finais de trilhas curadas por momento, bioma, clima e lua
import {
    TRILHAS_DIA,
    TRILHAS_NOITE,
    TRILHAS_FRIO_DIA,
    TRILHAS_FRIO_NOITE,
    TRILHAS_NEVASCA,
    TRILHAS_TEMPESTADE,
    FELIZ,
    TRISTE,
    CALMA,
    TRILHAS_CHUVA,
    TRILHAS_SANGUE
} from './classicas.js';
import { NOVAS_DIA, NOVAS_NOITE, NOVAS_CHUVA, NOVAS_FRIO } from './coletanea.js';
import {
    DIA_CLASSICAS,
    NOITES,
    CHUVAS,
    TEMPESTADES,
    NEVASCAS,
    SANGUES,
    FRIOS_DIA,
    FRIOS_NOITE
} from './orquestradas.js';
import { BRASIL, MUNDO, FANTASIA, SERENAS, ACAO } from './mundo.js';
import { OBRA_AMANHECER, OBRA_VALSA, OBRA_SERRA, OBRA_FOGUEIRA, OBRA_INVERNO, OBRA_MURALHA } from './obras.js';
import {
    PANTANO_DIA,
    PANTANO_NOITE,
    FLORESTA_DIA,
    FLORESTA_NOITE,
    CAMPINA_DIA,
    CAMPINA_NOITE,
    FRIO_EXTRA_DIA,
    FRIO_EXTRA_NOITE,
    TEMPESTADE_DIA,
    TEMPESTADE_NOITE_EXTRA,
    SANGUE_EXTRA
} from './biomas.js';

export const TRILHAS_PANTANO_DIA = [...PANTANO_DIA];
export const TRILHAS_PANTANO_NOITE = [...PANTANO_NOITE];
export const TRILHAS_FLORESTA_DIA = [...FLORESTA_DIA];
export const TRILHAS_FLORESTA_NOITE = [...FLORESTA_NOITE];
export const TRILHAS_CAMPINA_DIA = [...CAMPINA_DIA];
export const TRILHAS_CAMPINA_NOITE = [...CAMPINA_NOITE];
export const TRILHAS_TEMPESTADE_DIA = [...TEMPESTADE_DIA];
export const LUA_LOBO_NOITE = [];
export const LUA_NEGRA_NOITE = [];

const FLORA_CAMPINA_DIA = new Set([
    'manha-solar', 'campina-orvalho', 'nuvens-passando', 'sesta-na-sombra',
    'orvalho-da-manha', 'clareira-dourada', 'lago-de-vidro', 'festa-na-clareira',
    'pipa-no-ceu', 'colina-ensolarada', 'galope-na-campina', 'caca-ao-tesouro'
]);
const FLORA_CAMPINA_NOITE = new Set([
    'vagalumes', 'piano-de-estrelas', 'luar-no-lago', 'constelacoes',
    'cantiga-de-ninar', 'rio-de-estrelas', 'vale-adormecido', 'mar-de-vagalumes', 'reflexo-da-lua'
]);

let colecoesMontadas = false;
if (!colecoesMontadas) {
    colecoesMontadas = true;

    TRILHAS_DIA.splice(1, 0, FELIZ);
    TRILHAS_DIA.splice(4, 0, CALMA);
    TRILHAS_NOITE.splice(1, 0, TRISTE);
    TRILHAS_NOITE.splice(3, 0, { ...CALMA, nome: 'reflexo-da-lua', bpm: 56, raiz: 50, leadTipo: 'sinoVidro' });

    TRILHAS_DIA.push(...NOVAS_DIA, ...DIA_CLASSICAS);
    TRILHAS_NOITE.push(...NOVAS_NOITE, ...NOITES);
    TRILHAS_CHUVA.push(...NOVAS_CHUVA, ...CHUVAS);
    TRILHAS_TEMPESTADE.push(...TEMPESTADES, ...TEMPESTADE_NOITE_EXTRA);
    TRILHAS_NEVASCA.push(...NEVASCAS);
    TRILHAS_FRIO_DIA.push(NOVAS_FRIO[1], ...FRIOS_DIA, ...FRIO_EXTRA_DIA);
    TRILHAS_FRIO_NOITE.push(NOVAS_FRIO[0], ...FRIOS_NOITE, ...FRIO_EXTRA_NOITE);
    TRILHAS_SANGUE.push(...SANGUES, ...SANGUE_EXTRA);

    const NOTURNAS_EXTRA = new Set([
        'ruinas-esquecidas', 'templo-submerso', 'horda-no-horizonte',
        'alerta-no-pantano', 'cinco-contra-a-noite', 'ultimo-suprimento', 'cantiga-de-ninar',
        'rio-de-estrelas', 'promessa-ao-amanhecer', 'vale-adormecido', 'relogio-do-sotao',
        'memorias-do-lar', 'mar-de-vagalumes'
    ]);
    const TODAS_COMP = [...BRASIL, ...MUNDO, ...FANTASIA, ...SERENAS, ...ACAO];
    const FRIAS_EXTRA = new Set(['inverno-do-viajante', 'flocos-dancantes']);

    for (let i = 0; i < TODAS_COMP.length; i++) {
        const c = TODAS_COMP[i];
        if (NOTURNAS_EXTRA.has(c.nome)) TRILHAS_NOITE.push(c);
        else if (c.nome === 'chuva-de-verao') TRILHAS_CHUVA.push(c);
        else if (c.nome === 'inverno-do-viajante') TRILHAS_FRIO_NOITE.push(c);
        else if (c.nome === 'flocos-dancantes') TRILHAS_FRIO_DIA.push(c);
        else if (!FRIAS_EXTRA.has(c.nome)) TRILHAS_DIA.push(c);
    }

    const PANTANO_NOMES = new Set(['pantano', 'alerta-no-pantano', 'sussurros', 'olhos-no-escuro']);
    const LUA_LOBO_NOMES = new Set([
        'cacada-noturna', 'olhar-da-onca', 'vigia-da-cerca', 'turno-de-guarda',
        'horda-no-horizonte', 'cinco-contra-a-noite', 'ritual', 'sombras-entre-troncos', 'olhos-no-escuro'
    ]);
    const LUA_NEGRA_NOMES = new Set([
        'luar-sombrio', 'neblina', 'sussurros', 'passos-no-breu',
        'ruinas-esquecidas', 'bruma-lilas', 'ultimo-suprimento', 'templo-submerso', 'raizes-antigas'
    ]);

    for (let i = 0; i < TRILHAS_DIA.length; i++) {
        const t = TRILHAS_DIA[i];
        if (FLORA_CAMPINA_DIA.has(t.nome)) TRILHAS_CAMPINA_DIA.push(t);
        else TRILHAS_FLORESTA_DIA.push(t);
    }
    for (let i = 0; i < TRILHAS_NOITE.length; i++) {
        const t = TRILHAS_NOITE[i];
        if (PANTANO_NOMES.has(t.nome)) TRILHAS_PANTANO_NOITE.push(t);
        else if (FLORA_CAMPINA_NOITE.has(t.nome)) TRILHAS_CAMPINA_NOITE.push(t);
        else TRILHAS_FLORESTA_NOITE.push(t);

        if (LUA_LOBO_NOMES.has(t.nome)) LUA_LOBO_NOITE.push(t);
        if (LUA_NEGRA_NOMES.has(t.nome)) LUA_NEGRA_NOITE.push(t);
    }

    TRILHAS_SANGUE.unshift(OBRA_MURALHA);
    TRILHAS_FRIO_NOITE.push(OBRA_INVERNO);
}

export const OBRAS_DIA = [OBRA_AMANHECER, OBRA_VALSA, OBRA_SERRA];
export const OBRAS_NOITE = [OBRA_FOGUEIRA];
export const OBRAS_FRIO_NOITE = [OBRA_FOGUEIRA, OBRA_INVERNO];