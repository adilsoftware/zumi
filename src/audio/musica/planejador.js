// Decide o que tocar agora e coordena transicoes suaves entre contextos
import './trilhas/index.js';
import { tocarInstrumento, tocarPercussao, tocarStinger, getAudioContext } from '../sounds.js';
import { setVozPrioridade } from '../sounds/sintese.js';
import { DAY_DURATION } from '../../core/constants.js';
import { state } from '../../core/state.js';
import { weatherState } from '../../world/weather.js';
import { estaNoBiomaFrio, obterBiomaMusical } from './bioma.js';
import { mtof } from './teoria.js';
import {
    TRILHAS_DIA,
    TRILHAS_NOITE,
    TRILHAS_FRIO_DIA,
    TRILHAS_FRIO_NOITE,
    TRILHAS_NEVASCA,
    TRILHAS_TEMPESTADE,
    TRILHAS_CHUVA,
    TRILHAS_SANGUE
} from './trilhas/classicas.js';
import { TRILHAS_TEMPESTADE_DIA } from './trilhas/index.js';
import { TEMA_LAVA, TEMA_LAVA_FURIA, TEMA_SANGUE_CHEFE, TEMA_SANGUE_FURIA } from './trilhas/chefes.js';
import { ESP_BPM, ESP_COMPASSOS } from './trilhas/especiais.js';
import { S } from './estado.js';
import { FINAL_DESPEDIDA } from './trilhas/orquestradas.js';
import { escolherTrilha } from './selecao.js';
import { agendarBeat, agendarPerseguicao } from './sequenciador.js';
import { atualizarAcentoTempestade, verificarTransicaoMusical } from './transicao.js';

export function tocarDespedida() {
    if (!state.musicEnabled || S.barrasMorte >= FINAL_DESPEDIDA.acordes.length) return false;
    const agora = getAudioContext().currentTime;
    if (S.barrasMorte === 0 && S.passo !== 0) S.passo = 0;
    if (S.barrasMorte === 0) { S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; }
    if (S.tProx < agora - 0.15) S.tProx = agora + (S.barrasMorte === 0 ? 1.2 : 0.06);
    let n = 0;
    while (S.tProx < agora + 0.35 && S.barrasMorte < FINAL_DESPEDIDA.acordes.length && n++ < 8) {
        agendarBeat(FINAL_DESPEDIDA, 1, false);
        if (S.passo === 0) S.barrasMorte++;
    }
    return true;
}

function fatorAmbiente() {
    let fator = 1.0;
    if (state.isDay) {
        const tempoAnoitecer = DAY_DURATION - 20;
        if (state.worldTime >= tempoAnoitecer) {
            fator = Math.max(0.05, (DAY_DURATION - state.worldTime) / 20);
        }
    }
    if (state.isRaining) fator *= 0.84;
    if (S.hpBaixo) fator *= 0.72;
    return fator;
}

const ESP_DEDILHADO = [12, 19, 0, 24, 19, 0, 19, 0];

function agendarEsperanca() {
    const c = ESP_COMPASSOS[S.notaIdx];
    const refrao = S.notaIdx >= 8;
    const sp = 60 / ESP_BPM / 4;
    const dur = sp * 16;
    const f = fatorAmbiente() * (0.85 + 0.25 * (S.notaIdx / (ESP_COMPASSOS.length - 1)));
    const prevPrio = setVozPrioridade(2);

    try {
        const durPad = dur * (c.final ? 2.4 : 1.05);
        tocarInstrumento('pad', mtof(c.raiz), 0.045 * f, durPad, true, 800, S.tProx);
        tocarInstrumento('pad', mtof(c.raiz + 7), 0.045 * f, durPad, true, 800, S.tProx);
        tocarInstrumento('pad', mtof(c.raiz + 12 + c.T), 0.045 * f, durPad, true, 800, S.tProx);

        setVozPrioridade(3);
        tocarInstrumento('baixo', mtof(c.raiz - 12), 0.17 * f, sp * 6, true, 700, S.tProx);
        tocarInstrumento('baixo', mtof(c.raiz - 5), 0.1 * f, sp * 5, true, 700, S.tProx + sp * 8);

        setVozPrioridade(1);
        for (let k = 0; k < ESP_DEDILHADO.length; k++) {
            const off = k === 2 || k === 5 || k === 7 ? 12 + c.T : ESP_DEDILHADO[k];
            tocarInstrumento('violao', mtof(c.raiz + off), (k % 4 === 0 ? 0.12 : 0.085) * f, sp * 3.6, true, 1700, S.tProx + k * 2 * sp);
        }

        for (let mi = 0; mi < c.mel.length; mi++) {
            const item = c.mel[mi];
            const t = S.tProx + item[0] * sp;
            const d = item[2] * sp * 1.05;
            setVozPrioridade(3);
            tocarInstrumento('flautaPan', mtof(item[1]), 0.17 * f, d, true, 2400, t);
            setVozPrioridade(1);
            tocarInstrumento('ocarina', mtof(item[1]), 0.065 * f, d, true, 2200, t + 0.02);
            if (item[2] >= 6) {
                tocarInstrumento('sinoVidro', mtof(item[1] + 12), (refrao ? 0.05 : 0.03) * f, d, true, 3000, t);
            }
        }

        if (refrao) {
            setVozPrioridade(1);
            tocarInstrumento('harpa', mtof(c.raiz + 31), 0.05 * f, sp * 4, true, 2600, S.tProx + sp * 6);
            tocarInstrumento('harpa', mtof(c.raiz + 24 + c.T), 0.045 * f, sp * 4, true, 2600, S.tProx + sp * 14);
            tocarPercussao('madeira', 0.02 * f, S.tProx + sp * 6);
            tocarPercussao('madeira', 0.016 * f, S.tProx + sp * 14);
        }
        if (c.final) {
            setVozPrioridade(2);
            tocarInstrumento('sino', mtof(86), 0.07 * f, 3.2, true, 2000, S.tProx + 0.1);
        }
    } finally {
        setVozPrioridade(prevPrio);
    }

    S.tProx += dur;
    S.notaIdx++;
    if (S.notaIdx >= ESP_COMPASSOS.length) {
        S.notaIdx = 0;
        state.tocandoEsperanca = false;
        S.tProx += 11 + Math.random() * 4;
    }
}

export function planejar(perseguicao) {
    // 0. Chefe por perto (prioridade maxima)
    if (S.chefeMusica) {
        state.estadoPerseguicao = "normal";
        state.tocandoEsperanca = false;
        const furia = S.chefeMusica.furia;
        verificarTransicaoMusical('chefe_' + S.chefeMusica.tipo + (furia ? '_furia' : ''), 0.35);
        const tema = S.chefeMusica.tipo === 'lava'
            ? (furia ? TEMA_LAVA_FURIA : TEMA_LAVA)
            : (furia ? TEMA_SANGUE_FURIA : TEMA_SANGUE_CHEFE);
        agendarBeat(tema, S.hpBaixo ? 0.8 : 1, false);
        atualizarAcentoTempestade(0.7, true);
        return;
    }

    // 1. Perseguicao de predador (onca, pantera negra, dente-de-sabre ou lobo)
    const tipoPerseg = typeof perseguicao === 'string' ? perseguicao : (perseguicao ? 'onca' : null);
    if (tipoPerseg) {
        if (state.estadoPerseguicao !== "cacando" || S.perseguicaoTipo !== tipoPerseg) {
            state.estadoPerseguicao = "cacando";
            S.perseguicaoTipo = tipoPerseg;
            state.fadeAcalmandoPasso = 0;
            state.tocandoEsperanca = false;
            S.chaseVar = (Math.random() * 3) | 0;
            S.notaIdx = 0;
            S.passo = 0;
        }
        verificarTransicaoMusical('cacada_' + tipoPerseg, 0.25);
        agendarPerseguicao(tipoPerseg);
        atualizarAcentoTempestade(0.6, true);
        return;
    }

    if (state.estadoPerseguicao === "cacando") {
        state.estadoPerseguicao = "acalmando";
        S.perseguicaoTipo = null;
        state.fadeAcalmandoPasso = 0;
    }

    if (state.estadoPerseguicao === "acalmando") {
        const prevPrio = setVozPrioridade(2);
        try {
            tocarInstrumento('triangle', 110.00, 0.16, 0.9, true, 550, S.tProx);
            tocarInstrumento('triangle', 98.00, 0.10, 0.9, true, 550, S.tProx + 0.32);
            tocarInstrumento('triangle', 82.41, 0.05, 0.9, true, 550, S.tProx + 0.74);
            tocarInstrumento('pad', mtof(38), 0.05, 2.2, true, 500, S.tProx);
        } finally {
            setVozPrioridade(prevPrio);
        }
        state.fadeAcalmandoPasso = 3;
        S.tProx += 1.4;
        state.estadoPerseguicao = "cooldown";
        state.timerCooldownOnca = Date.now() + 5000;
        return;
    }

    if (state.estadoPerseguicao === "cooldown") {
        if (Date.now() < state.timerCooldownOnca) {
            S.tProx += 0.4;
            return;
        }
        state.estadoPerseguicao = "normal";
        state.passoPerseguicao = 0;
        S.passo = 0;
    }

    // 2. Tema de esperanca
    if (state.tocandoEsperanca) {
        verificarTransicaoMusical('esperanca', 0.8);
        agendarEsperanca();
        return;
    }

    // 3. Trilha por bioma, lua especial, periodo e clima
    const sangue = !!state.isBloodMoon;
    const noturno = !state.isDay || sangue;
    const chuva = !!state.isRaining;
    const tempestade = weatherState && weatherState.current === 'storm';
    const frio = estaNoBiomaFrio();
    const bioma = frio ? 'frio' : (S.biomaConfirmado || obterBiomaMusical());

    // Se estamos saindo suavemente de outro bioma, termina apenas o compasso atual antes de trocar
    if (S.transicaoBiomaAtiva && !sangue && !tempestade) {
        if (S.cfgAtual && S.passo > 0) {
            const fSaida = fatorAmbiente() * 0.65;
            agendarBeat(S.cfgAtual, fSaida, noturno);
            return;
        }
        S.transicaoBiomaAtiva = false;
        S.barra = 0;
        S.passo = 0;
        S.repeticoesCiclo = 0;
        S.notaIdx = 0;
        S.cfgAtual = null;
        state.tocandoEsperanca = false;
        const stg = S.biomaStingerPendente;
        S.biomaStingerPendente = null;
        if (stg) {
            tocarStinger(stg);
            S.tProx = getAudioContext().currentTime + 1.8;
            return;
        }
        S.tProx = getAudioContext().currentTime + 0.9;
        return;
    }
    const luaId = (noturno && !sangue && state.currentMoon && state.currentMoon.id) ? state.currentMoon.id : '';

    let lista;
    let contexto;
    if (sangue) {
        lista = TRILHAS_SANGUE;
        contexto = 'sangue';
    } else if (frio) {
        lista = chuva ? TRILHAS_NEVASCA : (noturno ? TRILHAS_FRIO_NOITE : TRILHAS_FRIO_DIA);
        contexto = (chuva ? 'nevasca_' : 'frio_') + (noturno ? 'n' : 'd');
    } else if (tempestade) {
        lista = noturno ? TRILHAS_TEMPESTADE : TRILHAS_TEMPESTADE_DIA;
        contexto = 'tempestade_' + (noturno ? 'n' : 'd');
    } else if (chuva) {
        lista = noturno ? TRILHAS_NOITE : TRILHAS_CHUVA;
        contexto = 'chuva_' + (noturno ? 'n' : 'd');
    } else {
        lista = noturno ? TRILHAS_NOITE : TRILHAS_DIA;
        contexto = bioma + (noturno ? '_n' : '_d') + (luaId ? '_' + luaId : '');
    }

    const trocouContexto = verificarTransicaoMusical(contexto, 1.35);
    if (trocouContexto) {
        S.barra = 0;
        S.passo = 0;
        S.repeticoesCiclo = 0;
        S.cfgAtual = null;
    }

    const normal = !sangue && !chuva && !tempestade && !frio;
    if (!S.cfgAtual || S.passo === 0) {
        S.cfgAtual = escolherTrilha(lista, noturno, normal, bioma);
    }

    const f = fatorAmbiente();
    agendarBeat(S.cfgAtual, f, noturno);
    atualizarAcentoTempestade(f, false);
}