// 🧭 Decide o que tocar agora
import './trilhas/index.js';
import { tocarInstrumento, tocarPercussao, getAudioContext } from '../sounds.js';
import { DAY_DURATION } from '../../core/constants.js';
import { state } from '../../core/state.js';
import { player } from '../../entities/player.js';
import { estaNoBiomaFrio } from './bioma.js';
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
import { TEMA_LAVA, TEMA_LAVA_FURIA, TEMA_SANGUE_CHEFE, TEMA_SANGUE_FURIA } from './trilhas/chefes.js';
import { ESP_BPM, ESP_COMPASSOS } from './trilhas/especiais.js';
import { S } from './estado.js';
import { FINAL_DESPEDIDA } from './trilhas/orquestradas.js';
import { escolherTrilha } from './selecao.js';
import { agendarBeat, agendarPerseguicao } from './sequenciador.js';

// 🕯️ tela de morte: toca "Última Fogueira" uma única vez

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
// Fade comum a todas as trilhas: some no fim do dia (anoitecer) e abaixa com chuva
function fatorAmbiente() {
    let fator = 1.0;
    if (state.isDay) {
        const tempoAnoitecer = DAY_DURATION - 20;
        if (state.worldTime >= tempoAnoitecer) {
            fator = Math.max(0.05, (DAY_DURATION - state.worldTime) / 20);
        }
    }
    if (state.isRaining) fator *= 0.8;
    if (S.hpBaixo) fator *= 0.72; // vida baixa: a música recua para o coração aparecer
    if (player.inCabin) fator *= 0.35; // dentro da cabana a trilha externa recua para o violão aparecer
    return fator;
}
function agendarEsperanca() {
    const c = ESP_COMPASSOS[S.notaIdx];
    const refrao = S.notaIdx >= 8;
    const sp = 60 / ESP_BPM / 4;
    const dur = sp * 16;
    // a música cresce devagar até o último refrão
    const f = fatorAmbiente() * (0.85 + 0.25 * (S.notaIdx / (ESP_COMPASSOS.length - 1)));

    // pad de cordas sob o compasso (no último, ressoa mais tempo)
    [c.raiz, c.raiz + 7, c.raiz + 12 + c.T].forEach(mm => {
        tocarInstrumento('pad', mtof(mm), 0.045 * f, dur * (c.final ? 2.4 : 1.05), true, 800, S.tProx);
    });
    // baixo: raiz no 1 e quinta no 3
    tocarInstrumento('baixo', mtof(c.raiz - 12), 0.17 * f, sp * 6, true, 700, S.tProx);
    tocarInstrumento('baixo', mtof(c.raiz - 5), 0.1 * f, sp * 5, true, 700, S.tProx + sp * 8);
    // violão em dedilhado (colcheias)
    const dedilhado = [12, 19, 12 + c.T, 24, 19, 12 + c.T, 19, 12 + c.T];
    dedilhado.forEach((off, k) => {
        tocarInstrumento('violao', mtof(c.raiz + off), (k % 4 === 0 ? 0.12 : 0.085) * f, sp * 3.6, true, 1700, S.tProx + k * 2 * sp);
    });
    // melodia: flauta de pã + ocarina (+ vidro uma oitava acima nas notas longas)
    c.mel.forEach(([passoN, nota, len]) => {
        const t = S.tProx + passoN * sp, d = len * sp * 1.05;
        tocarInstrumento('flautaPan', mtof(nota), 0.17 * f, d, true, 2400, t);
        tocarInstrumento('ocarina', mtof(nota), 0.065 * f, d, true, 2200, t + 0.02);
        if (len >= 6) tocarInstrumento('sinoVidro', mtof(nota + 12), (refrao ? 0.05 : 0.03) * f, d, true, 3000, t);
    });
    // refrão: faíscas de harpa e pulso suave de madeira
    if (refrao) {
        tocarInstrumento('harpa', mtof(c.raiz + 31), 0.05 * f, sp * 4, true, 2600, S.tProx + sp * 6);
        tocarInstrumento('harpa', mtof(c.raiz + 24 + c.T), 0.045 * f, sp * 4, true, 2600, S.tProx + sp * 14);
        tocarPercussao('madeira', 0.02 * f, S.tProx + sp * 6);
        tocarPercussao('madeira', 0.016 * f, S.tProx + sp * 14);
    }
    if (c.final) tocarInstrumento('sino', mtof(86), 0.07 * f, 3.2, true, 2000, S.tProx + 0.1);

    S.tProx += dur;
    S.notaIdx++;
    if (S.notaIdx >= ESP_COMPASSOS.length) {
        S.notaIdx = 0;
        state.tocandoEsperanca = false;
        S.tProx += 11 + Math.random() * 4; // silêncio depois do tema
    }
}
export function planejar(oncaAtiva) {
    // 0. CHEFE POR PERTO (prioridade máxima)
    if (S.chefeMusica) {
        state.estadoPerseguicao = "normal";
        state.tocandoEsperanca = false;
        const furia = S.chefeMusica.furia;
        const tema = S.chefeMusica.tipo === 'lava' ? (furia ? TEMA_LAVA_FURIA : TEMA_LAVA) : (furia ? TEMA_SANGUE_FURIA : TEMA_SANGUE_CHEFE);
        agendarBeat(tema, S.hpBaixo ? 0.8 : 1, false);
        return;
    }

    // 1. PERSEGUIÇÃO DA ONÇA (exclusivamente quando está caçando o JOGADOR)
    if (oncaAtiva) {
        if (state.estadoPerseguicao !== "cacando") {
            state.estadoPerseguicao = "cacando";
            state.fadeAcalmandoPasso = 0;
            state.tocandoEsperanca = false;
            S.chaseVar = Math.random() < 0.5 ? 0 : 1;
            S.notaIdx = 0;
            S.passo = 0;
        }
        agendarPerseguicao();
        return;
    }

    if (state.estadoPerseguicao === "cacando") {
        state.estadoPerseguicao = "acalmando";
        state.fadeAcalmandoPasso = 0;
    }

    if (state.estadoPerseguicao === "acalmando") {
        tocarInstrumento('triangle', 110.00, 0.16, 0.9, true, 550, S.tProx);
        tocarInstrumento('triangle', 98.00, 0.10, 0.9, true, 550, S.tProx + 0.32);
        tocarInstrumento('triangle', 82.41, 0.05, 0.9, true, 550, S.tProx + 0.74);
        tocarInstrumento('pad', mtof(38), 0.05, 2.2, true, 500, S.tProx);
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

    // 2. TEMA DE ESPERANÇA
    if (state.tocandoEsperanca) {
        agendarEsperanca();
        return;
    }

    // 3. TRILHA NORMAL (DIA OU NOITE)
    const sangue = !!state.isBloodMoon;
    const noturno = !state.isDay || sangue;
    const chuva = !!state.isRaining;
    let lista = noturno ? ((chuva && !sangue) ? TRILHAS_TEMPESTADE : TRILHAS_NOITE) : (chuva ? TRILHAS_CHUVA : TRILHAS_DIA);
    if (estaNoBiomaFrio()) lista = chuva ? TRILHAS_NEVASCA : (noturno ? TRILHAS_FRIO_NOITE : TRILHAS_FRIO_DIA);
    if (!S.cfgAtual || S.passo === 0) {
        const base = sangue ? TRILHAS_SANGUE : lista;
        S.cfgAtual = escolherTrilha(base, noturno, !sangue && !chuva && !estaNoBiomaFrio());
    }
    const cfg = S.cfgAtual;

    agendarBeat(cfg, fatorAmbiente(), noturno);
}
