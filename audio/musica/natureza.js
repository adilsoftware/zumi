// 🌿 Drones e sons de natureza (dia e noite)
import {
    iniciarDroneAmbiente,
    pararDroneAmbiente,
    tocarCantoDeGrilo,
    tocarPioPassaro,
    tocarCoruja,
    tocarRajadaVento,
    tocarSapo,
    tocarMorcego,
    tocarUivoLobo,
    tocarGalhoQuebrando,
    tocarCigarra,
    tocarSabia
} from '../sounds.js';
import { state } from '../../core/state.js';
import { player } from '../../entities/player.js';
import { estaNoBiomaFrio } from './bioma.js';

export function iniciarDroneDiurno() {
    iniciarDroneAmbiente("day");
}
export function pararDroneDiurno() {
    pararDroneAmbiente();
}
export function iniciarDroneNoturno() {
    iniciarDroneAmbiente("night");
}
export function pararDroneNoturno() {
    pararDroneAmbiente();
}
export function gerenciarSonsNoturnos() {
    if (!state.isGameStarted || player.dead || state.isDay || state.isRaining) return;
    if (player.inCabin && Math.random() < 0.7) return; // dentro da cabana os sons de fora chegam bem menos
    if (estaNoBiomaFrio()) { // no gelo não há grilos, sapos nem morcegos: só lobos, coruja e galhos
        if (!state.isBloodMoon && Math.random() < 0.0004) tocarCoruja();
        if (!state.isBloodMoon && Math.random() < 0.00035) tocarUivoLobo();
        if (Math.random() < 0.0004) tocarGalhoQuebrando();
        return;
    }
    if (Math.random() < 0.008) {
        tocarCantoDeGrilo();
    }
    // coruja: o cooldown mínimo (45 s) é garantido dentro de tocarCoruja; some na Lua de Sangue
    if (!state.isBloodMoon && Math.random() < 0.0004) {
        tocarCoruja();
    }
    // novos sons da noite: vento, sapos, morcegos, galhos e lobos (mais lobos na Lua do Lobo)
    if (Math.random() < 0.0014) tocarRajadaVento(1.2);
    if (!state.isBloodMoon) {
        if (Math.random() < 0.0010) tocarSapo();
        if (Math.random() < 0.0006) tocarMorcego();
        const lobo = /lobo/i.test(String((state.currentMoon && state.currentMoon.nome) || ''));
        if (Math.random() < (lobo ? 0.0007 : 0.00012)) tocarUivoLobo();
    }
    if (Math.random() < 0.0004) tocarGalhoQuebrando();
}
export function gerenciarSonsDiurnos(passouUmSegundo) {
    if (!state.isGameStarted || player.dead || !state.isDay || state.isRaining) return;
    if (player.inCabin && Math.random() < 0.7) return; // idem: abrigo isola o som externo
    if (estaNoBiomaFrio()) { // dia gelado: silêncio de neve, só galhos estalando com o peso do gelo
        if (passouUmSegundo && Math.random() < 0.02) tocarGalhoQuebrando();
        return;
    }
    if (passouUmSegundo) {
        state.passaroSoundTimer++;
        if (state.passaroSoundTimer >= 12) {
            state.passaroSoundTimer = 0;
            if (Math.random() < 0.7) {
                tocarPioPassaro();
                if (Math.random() < 0.4) setTimeout(() => { if (state.isGameStarted && !player.dead) tocarPioPassaro(); }, 220);
            }
        }
        // novos sons do dia: vento leve, cigarras e sabiás
        if (Math.random() < 0.07) tocarRajadaVento(0.8);
        if (Math.random() < 0.025) tocarCigarra();
        if (Math.random() < 0.04) tocarSabia();
    }
}
