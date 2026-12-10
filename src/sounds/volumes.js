// Atualização de volumes
import { aplicarVolumesNosBuses, ctxAudio } from './nucleo.js';
import { state } from '../../core/state.js';
import { garantirVentoMenu } from './natureza.js';
import { pararSomChuva } from './chuva.js';
import { atualizarAmbienteCabana, atualizarAmbienteFrio, atualizarSomAbelhas, atualizarSomArbustoQueimando, atualizarSomFogueira, atualizarSomLava, atualizarSomRio, atualizarSomTocha } from './ambiente.js';

export function atualizarVolumesAudio() {
    if (!ctxAudio) {
        if (!state.isGameStarted) garantirVentoMenu();
        return;
    }
    const sVol = aplicarVolumesNosBuses();
    if (sVol <= 0.001) {
        pararSomChuva();
        atualizarSomFogueira(false, Infinity);
        atualizarSomRio(false);
        atualizarSomTocha(false);
        atualizarAmbienteFrio(false);
        atualizarSomLava(false);
        atualizarSomAbelhas(false);
        atualizarSomArbustoQueimando(false);
        atualizarAmbienteCabana(false);
    }
    if (!state.isGameStarted) garantirVentoMenu(); // no menu, liga/desliga o vento conforme as opções
}
