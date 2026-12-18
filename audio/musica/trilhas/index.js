// 📚 Monta as listas finais de trilhas (a ordem aqui importa)
import {
    TRILHAS_DIA,
    TRILHAS_NOITE,
    TRILHAS_FRIO_DIA,
    TRILHAS_FRIO_NOITE,
    TRILHAS_NEVASCA,
    TRILHAS_TEMPESTADE,
    FELIZ,
    AGITADA,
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

let colecoesMontadas = false;
if (!colecoesMontadas) {
    colecoesMontadas = true;
    // entram logo no começo do rodízio, intercaladas com as antigas
    TRILHAS_DIA.splice(1, 0, FELIZ);
    TRILHAS_DIA.splice(3, 0, AGITADA);
    TRILHAS_DIA.splice(5, 0, CALMA);
    TRILHAS_NOITE.splice(1, 0, TRISTE);
    TRILHAS_NOITE.splice(3, 0, { ...CALMA, nome: 'reflexo-da-lua', bpm: 56, raiz: 50, leadTipo: 'sinoVidro' });
    TRILHAS_DIA.push(...NOVAS_DIA);
    TRILHAS_NOITE.push(...NOVAS_NOITE);
    TRILHAS_CHUVA.push(...NOVAS_CHUVA);
    TRILHAS_FRIO_DIA.push(NOVAS_FRIO[1]);
    TRILHAS_FRIO_NOITE.push(NOVAS_FRIO[0]);
    TRILHAS_DIA.push(...DIA_CLASSICAS);
    TRILHAS_NOITE.push(...NOITES);
    TRILHAS_CHUVA.push(...CHUVAS);
    TRILHAS_TEMPESTADE.push(...TEMPESTADES);
    TRILHAS_NEVASCA.push(...NEVASCAS);
    TRILHAS_FRIO_DIA.push(...FRIOS_DIA);
    TRILHAS_FRIO_NOITE.push(...FRIOS_NOITE);
    TRILHAS_SANGUE.push(...SANGUES);

    // distribuição pelos momentos do jogo
    const NOTURNAS_EXTRA = ['modinha-ao-luar', 'tango-da-meia-noite', 'blues-do-pantano', 'jardim-do-oriente', 'ruinas-esquecidas', 'templo-submerso', 'forja-dos-anoes', 'horda-no-horizonte', 'alerta-no-pantano', 'cinco-contra-a-noite', 'ultimo-suprimento', 'cantiga-de-ninar', 'rio-de-estrelas', 'promessa-ao-amanhecer', 'vale-adormecido', 'relogio-do-sotao', 'memorias-do-lar', 'mar-de-vagalumes'];
    const NOTURNAS_SET = new Set(NOTURNAS_EXTRA);
    const TODAS_VOLTA = [...BRASIL, ...MUNDO, ...FANTASIA, ...SERENAS, ...ACAO];
    const FRIAS_EXTRA = ['inverno-do-viajante', 'flocos-dancantes'];
    const EXCLUIDAS_DIA = new Set([...NOTURNAS_EXTRA, ...FRIAS_EXTRA, 'chuva-de-verao']);

    const porSet = (lista, s) => lista.filter(c => s.has(c.nome));
    TRILHAS_NOITE.push(...porSet(TODAS_VOLTA, NOTURNAS_SET));
    TRILHAS_CHUVA.push(...TODAS_VOLTA.filter(c => c.nome === 'chuva-de-verao'));
    TRILHAS_FRIO_NOITE.push(...TODAS_VOLTA.filter(c => c.nome === 'inverno-do-viajante'));
    TRILHAS_FRIO_DIA.push(...TODAS_VOLTA.filter(c => c.nome === 'flocos-dancantes'));
    TRILHAS_DIA.push(...TODAS_VOLTA.filter(c => !EXCLUIDAS_DIA.has(c.nome)));

    TRILHAS_SANGUE.unshift(OBRA_MURALHA);
    TRILHAS_FRIO_NOITE.push(OBRA_INVERNO);
}

export const OBRAS_DIA = [OBRA_AMANHECER, OBRA_VALSA, OBRA_SERRA];
export const OBRAS_NOITE = [OBRA_FOGUEIRA, OBRA_INVERNO];
