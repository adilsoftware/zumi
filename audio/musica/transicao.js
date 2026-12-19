// Orquestracao de crossfades sem estalos e acentuacao dinamica de tempestade com raios
import { alternarDeckMusica, baixarDeckAtual, getAudioContext, musicAtivo } from '../sounds/nucleo.js';
import { tocarInstrumento, tocarPercussao } from '../sounds.js';
import { setVozPrioridade } from '../sounds/sintese.js';
import { weatherState } from '../../world/weather.js';
import { mtof } from './teoria.js';

let contextoAnterior = null;
let flashAnterior = 0;
let ultimoAcentoRaioMs = 0;

export function resetarTransicaoMusical() {
    contextoAnterior = null;
    flashAnterior = 0;
    ultimoAcentoRaioMs = 0;
}

// Alterna entre Deck A e Deck B apenas quando o contexto musical principal muda
export function iniciarFadeOutSaida(duracaoSeg = 1.8) {
    baixarDeckAtual(duracaoSeg);
}

export function verificarTransicaoMusical(contextoAtual, fadeSeg = 1.4) {
    if (!contextoAtual) return false;
    if (contextoAnterior === null) {
        contextoAnterior = contextoAtual;
        return false;
    }
    if (contextoAtual === contextoAnterior) return false;
    contextoAnterior = contextoAtual;
    alternarDeckMusica(fadeSeg);
    return true;
}

// Acento musical dinamico sincronizado com os raios da tempestade
export function atualizarAcentoTempestade(fator = 1.0, emCombate = false) {
    const flash = Number(weatherState && weatherState.lightningFlash) || 0;
    const bordaSubida = flash > 0.72 && flashAnterior <= 0.72;
    flashAnterior = flash;

    if (!bordaSubida || weatherState.current !== 'storm' || !musicAtivo()) return;
    const agoraMs = Date.now();
    if (agoraMs - ultimoAcentoRaioMs < 2400) return;
    ultimoAcentoRaioMs = agoraMs;

    const ctx = getAudioContext();
    const t = ctx.currentTime + 0.02;
    const prevPrio = setVozPrioridade(3);
    try {
        const vol = Math.max(0.04, 0.14 * fator);
        tocarPercussao('trovao', vol, t);
        if (!emCombate) {
            tocarInstrumento('sinoVidro', mtof(76), 0.055 * fator, 2.1, true, 2600, t + 0.06);
            tocarInstrumento('stab', mtof(52), 0.065 * fator, 0.45, true, 1300, t + 0.04);
        }
    } catch (e) {
    } finally {
        setVozPrioridade(prevPrio);
    }
}