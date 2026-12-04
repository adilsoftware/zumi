// 🎵 MÚSICA PROCEDURAL (sequenciador com baixo, arpejo, pad, melodia e percussão) + SONS AMBIENTE

import {
    iniciarDroneAmbiente, pararDroneAmbiente, tocarCantoDeGrilo, tocarPioPassaro, tocarCoruja,
    tocarInstrumento, tocarPercussao, getAudioContext,
    tocarStinger, atualizarSomTocha, atualizarSomRio, tocarSom, SONS, tocarSomZumbi,
    tocarSomTrovao, tocarRajadaVento, tocarSapo, tocarMorcego, tocarUivoLobo, tocarGalhoQuebrando, tocarCigarra, tocarSabia,
    tocarCoroDaManha, tocarBatimento, tocarOfegar, tocarBarriga, tocarTiritar, tocarAlertaProximidade,
    atualizarAbafoChuva, atualizarSomAbelhas, tocarBateAsas, tocarGoteiraCabana,
    iniciarVentoMenu, garantirVentoMenu, pararVentoMenu,
    tocarFarfalharFolhas, atualizarSomArco, atualizarSomArbustoQueimando, atualizarAmbienteCabana,
    atualizarAmbienteFrio, tocarSomChefe, atualizarSomLava
} from './sounds.js';
import { isInRiver } from '../world/map.js';

// 🍃 chame uma vez ao carregar a tela inicial: o vento calmo começa no primeiro clique/toque/tecla
export { iniciarVentoMenu };
import { DAY_DURATION } from '../core/constants.js';
import { bees, birds, bushes, jaguars, state } from '../core/state.js';
let ultPx = 0, ultPy = 0;

import { player } from '../entities/player.js';
import { getMeuSocketId } from '../net/multiplayer.js';

// ❄️ BIOMA DE FRIO
// Jeito 1: chame definirBiomaFrio(true/false) quando o jogador entrar/sair da neve.
// Jeito 2: deixe o nome do bioma em player.biome ou state.currentBiome ("neve", "gelo", "tundra", "frio", "snow"...).
// definirBiomaFrio(null) volta para a detecção automática.
let biomaFrioForcado = null;
export function definirBiomaFrio(valor) {
    biomaFrioForcado = (valor === null || valor === undefined) ? null : !!valor;
}
export function estaNoBiomaFrio() {
    if (biomaFrioForcado !== null) return biomaFrioForcado;
    const b = (player && player.biome) || state.currentBiome || state.biome || '';
    const nome = typeof b === 'string' ? b : (b.id || b.nome || b.name || '');
    return /fri[oa]|neve|nevad|gelo|gelad|tundra|snow|ice|cold|artic|ártic/i.test(String(nome));
}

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
                if (Math.random() < 0.4) setTimeout(tocarPioPassaro, 220);
            }
        }
        // novos sons do dia: vento leve, cigarras e sabiás
        if (Math.random() < 0.07) tocarRajadaVento(0.8);
        if (Math.random() < 0.025) tocarCigarra();
        if (Math.random() < 0.04) tocarSabia();
    }
}

// ───────────────────────── TEORIA MUSICAL ─────────────────────────
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// Ritmos de melodia: [passo (0-15), duração em passos]
const RITMOS_DIA = [
    [[0, 3], [3, 1], [4, 2], [6, 2], [8, 3], [11, 1], [12, 4]],
    [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
    [[2, 2], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]],
    [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]]
];
const RITMOS_NOITE = [
    [[0, 8], [8, 6]],
    [[4, 6], [12, 4]],
    [[0, 6], [8, 8]],
    [[2, 4], [8, 4], [12, 4]]
];

const RITMOS_CALMO = [
    [[0, 4], [4, 4], [8, 6]],
    [[2, 4], [6, 2], [8, 4], [12, 4]],
    [[0, 6], [8, 2], [10, 2], [12, 4]],
    [[0, 3], [4, 4], [10, 2], [12, 4]]
];

// 🌞 Trilhas do dia (cada uma: progressão de 4 acordes, baixo, arpejo, percussão)
const TRILHAS_DIA = [
    {
        nome: 'manha-solar', bpm: 108, raiz: 60, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.10,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 12: 0, 14: 7 }, baixoLen: 2,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'marimba',
        leadTipo: 'kalimba', leadCorte: 2400, padCorte: 900,
        kick: [0, 8, 10], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        ritmos: RITMOS_DIA, probMel: 0.92, harm: 0.5,
        extra: [{ tipo: 'hatAberto', passos: [14], vol: 0.03 }],
        fill: { tipo: 'clap', passos: [14, 15], vol: 0.07 },
        v: { lead: 0.20, arp: 0.07, baixo: 0.20, pad: 0.045, kick: 0.20, snare: 0.10, hat: 0.04 }
    },
    {
        nome: 'tarde-calma', bpm: 96, raiz: 57, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 3, q: [0, 4, 7] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 0, 8: 7, 12: 0 }, baixoLen: 3,
        arp: [0, 3, 6, 10, 12], arpTipo: 'kalimba',
        leadTipo: 'marimba', leadCorte: 2200, padCorte: 800,
        kick: [0, 10], snare: [8], hat: [4, 12], shaker: [2, 6, 10, 14],
        ritmos: RITMOS_DIA, probMel: 0.85, harm: 0.5,
        extra: [{ tipo: 'madeira', passos: [2, 10], vol: 0.04 }],
        v: { lead: 0.20, arp: 0.075, baixo: 0.19, pad: 0.05, kick: 0.17, snare: 0.08, hat: 0.035 }
    },
    {
        nome: 'aventura', bpm: 116, raiz: 55, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.12,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 7, 10: 0, 12: 12, 14: 7 }, baixoLen: 1.6,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'marimba',
        leadTipo: 'pluck', leadCorte: 1800, padCorte: 1000,
        kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        ritmos: RITMOS_DIA, probMel: 0.95, harm: 0.5,
        extra: [{ tipo: 'madeira', passos: [3, 11], vol: 0.05 }],
        fill: { tipo: 'tom', passos: [13, 14, 15], vol: 0.10 },
        v: { lead: 0.17, arp: 0.065, baixo: 0.20, pad: 0.04, kick: 0.22, snare: 0.11, hat: 0.04 }
    },
    {   // 🌴 percussão de bongô e conga, harpa e ocarina: clima de floresta viva
        nome: 'floresta-viva', bpm: 100, raiz: 62, escala: [0, 2, 4, 7, 9], swing: 0.08,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 0, 8: 7, 12: 0, 14: 7 }, baixoLen: 2.4,
        arp: [0, 3, 6, 8, 11, 14], arpTipo: 'harpa',
        leadTipo: 'ocarina', leadCorte: 2600, padCorte: 900,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'bongo', passos: [3, 7, 10, 15], vol: 0.07 }, { tipo: 'conga', passos: [4, 12], vol: 0.06 }],
        fill: { tipo: 'bongo', passos: [13, 14, 15], vol: 0.08 },
        ritmos: RITMOS_DIA, probMel: 0.88,
        v: { lead: 0.19, arp: 0.08, baixo: 0.18, pad: 0.045, kick: 0.16, snare: 0, hat: 0.035 }
    },
    {   // 🏞️ manhã calma à beira do rio
        nome: 'rio-sereno', bpm: 88, raiz: 65, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.05,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 5,
        arp: [0, 4, 8, 12], arpTipo: 'harpa',
        leadTipo: 'ocarina', leadCorte: 2400, padCorte: 800,
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [4, 12],
        extra: [{ tipo: 'madeira', passos: [6, 14], vol: 0.045 }],
        ritmos: RITMOS_CALMO, probMel: 0.82,
        v: { lead: 0.2, arp: 0.075, baixo: 0.17, pad: 0.05, kick: 0.12, snare: 0, hat: 0.03 }
    },
    {   // 🌾 savana dourada: pizzicato, flauta de pã, guizos e claves
        nome: 'savana-dourada', bpm: 112, raiz: 57, escala: [0, 2, 4, 7, 9], swing: 0.12,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 3: 0, 6: 7, 8: 0, 11: 0, 14: 7 }, baixoLen: 1.8,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'pizzicato',
        leadTipo: 'flautaPan', leadCorte: 2800, padCorte: 900,
        kick: [0, 6, 8], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        extra: [{ tipo: 'guizo', passos: [1, 5, 9, 13], vol: 0.035 }, { tipo: 'clave', passos: [3, 10], vol: 0.05 }],
        fill: { tipo: 'tribal', passos: [12, 13, 14, 15], vol: 0.09 },
        ritmos: RITMOS_DIA, probMel: 0.9,
        v: { lead: 0.19, arp: 0.075, baixo: 0.19, pad: 0.04, kick: 0.19, snare: 0.09, hat: 0.035 }
    },
    {   // 🪕 colina ensolarada: folk animado, baixo alternado raiz-quinta, banjo e madeirinhas
        nome: 'colina-ensolarada', bpm: 124, raiz: 60, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.1,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: 5, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 1.3,
        arp: [2, 6, 10, 14], arpTipo: 'pizzicato',
        leadTipo: 'pluck', leadCorte: 2200, padCorte: 1000, harm: 0.45,
        kick: [0, 8], snare: [4, 12], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'madeira', passos: [3, 7, 11, 15], vol: 0.045 }, { tipo: 'guizo', passos: [1, 9], vol: 0.03 }],
        fill: { tipo: 'clap', passos: [13, 14, 15], vol: 0.07 },
        ritmos: RITMOS_DIA, probMel: 0.95,
        v: { lead: 0.17, arp: 0.08, baixo: 0.2, pad: 0.035, kick: 0.18, snare: 0.09, hat: 0.035 }
    },
    {   // 🏖️ brisa do mar: mixolídio, harpa, flauta de pã e ondas de conga suave
        nome: 'brisa-do-mar', bpm: 92, raiz: 62, escala: [0, 2, 4, 5, 7, 9, 10], swing: 0.16,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -2, q: [0, 4, 7] }, { r: 5, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 5,
        arp: [0, 3, 6, 9, 12], arpTipo: 'harpa',
        leadTipo: 'flautaPan', leadCorte: 2600, padCorte: 850, harm: 0.4,
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'bongo', passos: [7, 15], vol: 0.04 }, { tipo: 'conga', passos: [4], vol: 0.04 }],
        ritmos: RITMOS_CALMO, probMel: 0.8,
        v: { lead: 0.2, arp: 0.07, baixo: 0.17, pad: 0.055, kick: 0.12, snare: 0, hat: 0.03 }
    },
    {   // 🌼 campina com orvalho: lídio luminoso, celesta e flauta de pã
        nome: 'campina-orvalho', bpm: 104, raiz: 65, escala: [0, 2, 4, 6, 7, 9, 11], swing: 0.1,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: 2, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 2, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 7, 8: 0, 14: 7 }, baixoLen: 2.5,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'celesta',
        leadTipo: 'flautaPan', leadCorte: 2800, padCorte: 950, harm: 0.35,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [12], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'madeira', passos: [4, 11], vol: 0.04 }],
        fill: { tipo: 'bongo', passos: [14, 15], vol: 0.06 },
        ritmos: RITMOS_DIA, probMel: 0.86,
        v: { lead: 0.18, arp: 0.045, baixo: 0.18, pad: 0.045, kick: 0.15, snare: 0.06, hat: 0.03 }
    },
    {   // 🌇 trilha do explorador: dórico, violão, marimba e tambores de caminhada
        nome: 'trilha-do-explorador', bpm: 102, raiz: 55, escala: [0, 2, 3, 5, 7, 9, 10], swing: 0.14,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: -2, q: [0, 4, 7] }, { r: 0, q: [0, 3, 7] }],
        baixo: { 0: 0, 3: 0, 8: 7, 11: 12 }, baixoLen: 2.2,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'violao',
        leadTipo: 'marimba', leadCorte: 2200, padCorte: 800, harm: 0.4,
        kick: [0, 7, 8], snare: [4, 12], hat: [], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        extra: [{ tipo: 'conga', passos: [6, 10, 14], vol: 0.05 }, { tipo: 'clave', passos: [2], vol: 0.035 }],
        fill: { tipo: 'tom', passos: [12, 14, 15], vol: 0.09 },
        ritmos: RITMOS_DIA, probMel: 0.9,
        v: { lead: 0.18, arp: 0.065, baixo: 0.19, pad: 0.04, kick: 0.18, snare: 0.08, hat: 0.035 }
    }
];

// 🌙 Trilhas da noite (lentas, sombrias, com sinos e pulso grave)
const TRILHAS_NOITE = [
    {
        nome: 'luar-sombrio', bpm: 72, raiz: 50, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 0 }, baixoLen: 7,
        arp: [0, 6, 10], arpTipo: 'sino',
        leadTipo: 'sino', leadCorte: 1800, padCorte: 650,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [4, 12],
        ritmos: RITMOS_NOITE, probMel: 0.65,
        v: { lead: 0.16, arp: 0.05, baixo: 0.20, pad: 0.06, kick: 0.16, snare: 0, hat: 0.03 }
    },
    {
        nome: 'pantano', bpm: 66, raiz: 57, escala: [0, 2, 3, 5, 7, 8, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 7,
        arp: [0, 4, 8, 12], arpTipo: 'sino',
        leadTipo: 'sino', leadCorte: 1600, padCorte: 600,
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [6, 14],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        v: { lead: 0.15, arp: 0.045, baixo: 0.20, pad: 0.06, kick: 0.15, snare: 0, hat: 0.03 }
    },
    {   // 🌫️ névoa fria: sinos esparsos e taiko distante
        nome: 'neblina', bpm: 62, raiz: 48, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0 }, baixoLen: 12,
        arp: [0, 7, 12], arpTipo: 'sino',
        leadTipo: 'ocarina', leadCorte: 1400, padCorte: 600,
        kick: [0, 10], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        ritmos: RITMOS_NOITE, probMel: 0.55,
        v: { lead: 0.15, arp: 0.045, baixo: 0.2, pad: 0.065, kick: 0.12, snare: 0, hat: 0.02 }
    },
    {   // 🕳️ cavernas: escala frígia, violoncelo grave e pulso tenso
        nome: 'cavernas', bpm: 84, raiz: 52, escala: [0, 1, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: 1, q: [0, 4, 7] }, { r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 0, 10: 1 }, baixoLen: 4,
        arp: [0, 5, 8, 13], arpTipo: 'sino',
        leadTipo: 'violoncelo', leadCorte: 700, padCorte: 600,
        kick: [0, 6, 10], kickTipo: 'taiko', snare: [12], hat: [], shaker: [3, 7, 11, 15],
        extra: [{ tipo: 'madeira', passos: [2, 9], vol: 0.05 }],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.18, arp: 0.05, baixo: 0.21, pad: 0.06, kick: 0.15, snare: 0.07, hat: 0.03 }
    },
    {   // 🔥 ritual: taiko, tambores tribais e harmônica de vidro
        nome: 'ritual', bpm: 76, raiz: 46, escala: [0, 1, 4, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7] }, { r: -5, q: [0, 3, 7] }],
        baixo: { 0: 0, 3: 0, 8: 0, 11: 7 }, baixoLen: 3,
        arp: [0, 5, 10], arpTipo: 'sinoVidro',
        leadTipo: 'flautaPan', leadCorte: 1800, padCorte: 600,
        kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'tribal', passos: [6, 14], vol: 0.07 }, { tipo: 'pandeiro', passos: [2, 10], vol: 0.04 }, { tipo: 'clave', passos: [4, 12], vol: 0.04 }],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        v: { lead: 0.16, arp: 0.055, baixo: 0.2, pad: 0.06, kick: 0.13, snare: 0, hat: 0.03 }
    },
    {   // 👻 sussurros: escala de tons inteiros, harmônica de vidro e ocarina, quase sem batida
        nome: 'sussurros', bpm: 56, raiz: 51, escala: [0, 2, 4, 6, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 4, 8] }, { r: 6, q: [0, 4, 8] }, { r: 2, q: [0, 4, 8] }, { r: -2, q: [0, 4, 8] }],
        baixo: { 0: 0 }, baixoLen: 14,
        arp: [0, 9], arpTipo: 'sinoVidro',
        leadTipo: 'ocarina', leadCorte: 1300, padCorte: 600,
        kick: [], snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'pandeiro', passos: [12], vol: 0.02 }],
        ritmos: RITMOS_NOITE, probMel: 0.5,
        v: { lead: 0.15, arp: 0.06, baixo: 0.18, pad: 0.075, kick: 0, snare: 0, hat: 0.02 }
    },
    {   // 🕵️ caçada noturna: furtivo, baixo seco, claves e taiko distante
        nome: 'cacada-noturna', bpm: 96, raiz: 50, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 3: 0, 6: 0, 8: 0, 11: 7, 14: 7 }, baixoLen: 1.4,
        arp: [2, 6, 10, 14], arpTipo: 'pizzicato',
        leadTipo: 'flautaPan', leadCorte: 1500, padCorte: 600, stab: [0],
        kick: [0, 6, 10], kickTipo: 'kickSuave', snare: [12], hat: [], shaker: [],
        extra: [{ tipo: 'clave', passos: [3, 11], vol: 0.05 }, { tipo: 'madeira', passos: [7, 15], vol: 0.04 }],
        ritmos: RITMOS_NOITE, probMel: 0.55,
        v: { lead: 0.16, arp: 0.065, baixo: 0.2, pad: 0.055, kick: 0.15, snare: 0.07, hat: 0.03 }
    },
    {   // ✨ vaga-lumes: celesta piscando sobre um pad morno, misteriosa mas bonita
        nome: 'vagalumes', bpm: 70, raiz: 53, escala: [0, 2, 3, 5, 7, 9, 10], swing: 0.06,
        acordes: [{ r: 0, q: [0, 3, 7, 10] }, { r: 5, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7, 11] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 10: 7 }, baixoLen: 7,
        arp: [0, 3, 7, 10, 13], arpTipo: 'celesta',
        leadTipo: 'ocarina', leadCorte: 1800, padCorte: 700,
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [4, 12],
        extra: [{ tipo: 'madeira', passos: [11], vol: 0.03 }],
        ritmos: RITMOS_CALMO, probMel: 0.65,
        v: { lead: 0.15, arp: 0.045, baixo: 0.18, pad: 0.06, kick: 0.11, snare: 0, hat: 0.025 }
    },
    {   // 🏕️ vigília no acampamento: violão solitário, violoncelo e tambor distante
        nome: 'vigilia', bpm: 74, raiz: 52, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0.08,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 3, q: [0, 4, 7] }, { r: -5, q: [0, 3, 7] }],
        baixo: { 0: 0, 8: 0 }, baixoLen: 7,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'violao',
        leadTipo: 'violoncelo', leadCorte: 900, padCorte: 600,
        kick: [0, 10], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.15, arp: 0.06, baixo: 0.18, pad: 0.05, kick: 0.09, snare: 0, hat: 0.02 }
    }
];

// ❄️ BIOMA DE FRIO — dia: cristais, celesta e guizos sobre pad gelado
const TRILHAS_FRIO_DIA = [
    {
        nome: 'tundra-cristalina', bpm: 84, raiz: 64, escala: [0, 2, 4, 6, 7, 9, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 4, 7, 11] }, { r: -3, q: [0, 3, 7, 10] }, { r: -7, q: [0, 4, 7, 11] }, { r: 2, q: [0, 4, 7] }],
        baixo: { 0: 0, 10: 7 }, baixoLen: 7,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'cristal',
        leadTipo: 'celesta', leadCorte: 3200, padCorte: 1500, padTipo: 'padGelo',
        kick: [0], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'sininhos', passos: [4, 12], vol: 0.03 }, { tipo: 'neve', passos: [2, 6, 10, 14], vol: 0.025 }],
        ritmos: RITMOS_CALMO, probMel: 0.85,
        v: { lead: 0.14, arp: 0.038, baixo: 0.15, pad: 0.04, kick: 0.1, snare: 0, hat: 0.02 }
    },
    {   // 🛷 trenó: mais animada, guizos marcando o passo na neve
        nome: 'passos-na-neve', bpm: 100, raiz: 62, escala: [0, 2, 3, 5, 7, 9, 10], swing: 0.08,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7, 11] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 2,
        arp: [0, 3, 6, 8, 11, 14], arpTipo: 'celesta',
        leadTipo: 'cristal', leadCorte: 3200, padCorte: 1400, padTipo: 'padGelo',
        kick: [0, 8], kickTipo: 'kickSuave', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'sininhos', passos: [0, 4, 8, 12], vol: 0.032 }, { tipo: 'neve', passos: [2, 6, 10, 14], vol: 0.045 }, { tipo: 'gelo', passos: [7, 15], vol: 0.03 }],
        fill: { tipo: 'sininhos', passos: [13, 14, 15], vol: 0.03 },
        ritmos: RITMOS_DIA, probMel: 0.82,
        v: { lead: 0.1, arp: 0.05, baixo: 0.17, pad: 0.035, kick: 0.13, snare: 0, hat: 0.02 }
    }
];

// 🌌 BIOMA DE FRIO — noite: aurora boreal, sinos distantes e quase nenhuma batida
const TRILHAS_FRIO_NOITE = [
    {
        nome: 'aurora-boreal', bpm: 60, raiz: 57, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7, 14] }, { r: -4, q: [0, 4, 7, 11] }, { r: 3, q: [0, 4, 7, 14] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0 }, baixoLen: 14,
        arp: [0, 3, 6, 10, 13], arpTipo: 'cristal',
        leadTipo: 'sinoGelo', leadCorte: 2600, padCorte: 1200, padTipo: 'padGelo',
        kick: [], snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'gelo', passos: [11], vol: 0.022 }],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.11, arp: 0.036, baixo: 0.16, pad: 0.048, kick: 0, snare: 0, hat: 0.02 }
    },
    {   // 🧊 lago congelado: tensa, taiko abafado e cristais esparsos
        nome: 'lago-congelado', bpm: 66, raiz: 52, escala: [0, 2, 3, 5, 7, 8, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7, 11] }, { r: 5, q: [0, 3, 7] }, { r: -5, q: [0, 4, 7] }],
        baixo: { 0: 0, 8: 0 }, baixoLen: 7,
        arp: [0, 7, 10], arpTipo: 'sinoGelo',
        leadTipo: 'cristal', leadCorte: 2200, padCorte: 1000, padTipo: 'padGelo',
        kick: [0, 3], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'gelo', passos: [6, 14], vol: 0.025 }, { tipo: 'neve', passos: [12], vol: 0.03 }],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        v: { lead: 0.12, arp: 0.04, baixo: 0.18, pad: 0.048, kick: 0.09, snare: 0, hat: 0.02 }
    }
];

// 🌨️ BIOMA DE FRIO + chuva/neve forte: nevasca
const TRILHAS_NEVASCA = [
    {
        nome: 'nevasca', bpm: 72, raiz: 49, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: 1, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7] }, { r: -2, q: [0, 3, 7] }],
        baixo: { 0: 0, 6: 0, 8: 0 }, baixoLen: 5,
        arp: [0, 4, 8, 12], arpTipo: 'cristal',
        leadTipo: 'violoncelo', leadCorte: 800, padCorte: 900, padTipo: 'padGelo',
        kick: [0, 8, 11], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'neve', passos: [2, 6, 10, 14], vol: 0.05 }, { tipo: 'sininhos', passos: [12], vol: 0.018 }],
        ritmos: RITMOS_NOITE, probMel: 0.7,
        v: { lead: 0.16, arp: 0.034, baixo: 0.2, pad: 0.055, kick: 0.13, snare: 0, hat: 0.02 }
    }
];

// ⛈️ Trilhas de tempestade (noite + chuva): graves, taiko distante e vidro
const TRILHAS_TEMPESTADE = [
    {
        nome: 'tempestade', bpm: 68, raiz: 47, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -2, q: [0, 4, 7] }, { r: -4, q: [0, 4, 7] }, { r: -5, q: [0, 3, 7] }],
        baixo: { 0: 0, 8: 0, 12: 7 }, baixoLen: 6,
        arp: [0, 4, 8, 12], arpTipo: 'sinoVidro',
        leadTipo: 'violoncelo', leadCorte: 650, padCorte: 600,
        kick: [0, 8], kickTipo: 'taiko', snare: [], hat: [], shaker: [2, 6, 10, 14],
        extra: [{ tipo: 'tribal', passos: [6, 14], vol: 0.06 }],
        ritmos: RITMOS_NOITE, probMel: 0.65,
        v: { lead: 0.17, arp: 0.05, baixo: 0.21, pad: 0.07, kick: 0.14, snare: 0, hat: 0.03 }
    },
    {
        nome: 'trovoada-distante', bpm: 58, raiz: 50, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7, 10] }, { r: -4, q: [0, 4, 7, 11] }, { r: 5, q: [0, 3, 7, 10] }, { r: 3, q: [0, 4, 7] }],
        baixo: { 0: 0 }, baixoLen: 14,
        arp: [0, 7, 12], arpTipo: 'sinoVidro',
        leadTipo: 'flautaPan', leadCorte: 1500, padCorte: 600,
        kick: [0], kickTipo: 'taiko', snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'tribal', passos: [8], vol: 0.04 }],
        ritmos: RITMOS_NOITE, probMel: 0.6,
        v: { lead: 0.15, arp: 0.05, baixo: 0.2, pad: 0.07, kick: 0.1, snare: 0, hat: 0.02 }
    }
];

// 🌧️ Trilhas de chuva (só de dia; a noite mantém as trilhas noturnas)
const TRILHAS_CHUVA = [
    {
        nome: 'chuva-suave', bpm: 70, raiz: 55, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0,
        acordes: [{ r: 0, q: [0, 4, 7, 11] }, { r: -3, q: [0, 3, 7, 10] }, { r: 5, q: [0, 4, 7, 11] }, { r: 7, q: [0, 4, 7, 10] }],
        baixo: { 0: 0, 8: 7 }, baixoLen: 6,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'harpa',
        leadTipo: 'ocarina', leadCorte: 2200, padCorte: 700,
        kick: [], snare: [], hat: [], shaker: [],
        extra: [{ tipo: 'madeira', passos: [6, 14], vol: 0.035 }],
        ritmos: RITMOS_CALMO, probMel: 0.75,
        v: { lead: 0.17, arp: 0.055, baixo: 0.17, pad: 0.06, kick: 0, snare: 0, hat: 0.02 }
    },
    {
        nome: 'garoa-melancolica', bpm: 60, raiz: 52, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 5, q: [0, 3, 7] }, { r: 7, q: [0, 4, 7, 10] }],
        baixo: { 0: 0 }, baixoLen: 12,
        arp: [0, 6, 12], arpTipo: 'kalimba',
        leadTipo: 'sino', leadCorte: 1800, padCorte: 650,
        kick: [], snare: [], hat: [], shaker: [],
        ritmos: RITMOS_CALMO, probMel: 0.7,
        v: { lead: 0.15, arp: 0.06, baixo: 0.17, pad: 0.065, kick: 0, snare: 0, hat: 0.02 }
    }
];

// 🩸 LUA DE SANGUE: música exclusiva (escala frígia/diminuta, batida de coração, cello e stabs dissonantes)
const TRILHA_LUA_SANGUE = {
    sangue: true, nome: 'lua-de-sangue', bpm: 80, raiz: 45, escala: [0, 1, 3, 5, 6, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 3, 6] }, { r: 1, q: [0, 3, 7] }, { r: -2, q: [0, 3, 6] }, { r: 6, q: [0, 3, 6] }],
    baixo: { 0: 0, 3: 0, 8: 0, 11: 1, 14: 0 }, baixoLen: 4,
    arp: [0, 3, 6, 10, 14], arpTipo: 'sino',
    leadTipo: 'violoncelo', leadCorte: 750, padCorte: 600,
    kick: [0, 2, 8, 10], kickTipo: 'kickSuave', snare: [4, 12], hat: [], shaker: [6, 14],
    stab: [0],
    ritmos: RITMOS_NOITE, probMel: 0.8,
    v: { lead: 0.2, arp: 0.05, baixo: 0.22, pad: 0.07, kick: 0.24, snare: 0.1, hat: 0.03 }
};

const TRILHA_LUA_RUBRA = {   // 🩸 segunda trilha da Lua de Sangue: frígio dominante, taiko pesado e violoncelo
    sangue: true, nome: 'lua-rubra', bpm: 92, raiz: 43, escala: [0, 1, 4, 5, 7, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 4, 7] }, { r: 1, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }, { r: -2, q: [0, 3, 7] }],
    baixo: { 0: 0, 2: 0, 3: 0, 6: 0, 8: 0, 10: 1, 11: 0, 14: 1 }, baixoLen: 2,
    arp: [0, 3, 6, 10, 14], arpTipo: 'sinoVidro',
    leadTipo: 'violoncelo', leadCorte: 750, padCorte: 600,
    kick: [0, 2, 8, 10], kickTipo: 'taiko', snare: [4, 12], hat: [], shaker: [],
    stab: [0],
    extra: [{ tipo: 'tribal', passos: [6, 14], vol: 0.08 }, { tipo: 'pandeiro', passos: [3, 11], vol: 0.04 }],
    ritmos: RITMOS_NOITE, probMel: 0.85,
    v: { lead: 0.2, arp: 0.055, baixo: 0.22, pad: 0.07, kick: 0.2, snare: 0.1, hat: 0.03 }
};
const TRILHAS_SANGUE = [TRILHA_LUA_SANGUE, TRILHA_LUA_RUBRA];

// ⚔️ TEMAS DOS CHEFES: entram quando o chefe está perto; na fase 2 (menos de 50% de vida) ficam mais rápidos e cheios
// "sangue: true" = sem pausa entre repetições
const TEMA_LAVA = {
    sangue: true, nome: 'coracao-de-magma', bpm: 128, raiz: 50, escala: [0, 1, 4, 5, 7, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 4, 7] }, { r: 1, q: [0, 4, 7] }, { r: 0, q: [0, 4, 7] }, { r: -2, q: [0, 3, 7] }],
    baixo: { 0: 0, 2: 0, 3: 0, 6: 0, 8: 0, 10: 0, 11: 1, 14: -2 }, baixoLen: 1.5,
    arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'pizzicato',
    leadTipo: 'metais', leadCorte: 1700, padCorte: 700, stab: [0],
    kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [4, 12], hat: [], shaker: [2, 6, 10, 14],
    extra: [{ tipo: 'bigorna', passos: [4, 12], vol: 0.05 }, { tipo: 'tribal', passos: [6, 7, 14], vol: 0.08 }],
    fill: { tipo: 'tom', passos: [12, 13, 14, 15], vol: 0.12 },
    ritmos: RITMOS_DIA, probMel: 0.9,
    v: { lead: 0.13, arp: 0.065, baixo: 0.2, pad: 0.04, kick: 0.19, snare: 0.1, hat: 0.03 }
};
const TEMA_LAVA_FURIA = {
    ...TEMA_LAVA, nome: 'erupcao', bpm: 148, harm: 0.5,
    kick: [0, 2, 4, 6, 8, 10, 12, 14],
    extra: [...TEMA_LAVA.extra, { tipo: 'hat', passos: [1, 3, 5, 7, 9, 11, 13, 15], vol: 0.035 }, { tipo: 'bigorna', passos: [10], vol: 0.04 }]
};
const TEMA_SANGUE_CHEFE = {
    sangue: true, nome: 'colosso-de-sangue', bpm: 100, raiz: 45, escala: [0, 1, 3, 5, 6, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 3, 7] }, { r: 6, q: [0, 3, 6] }, { r: 1, q: [0, 4, 7] }, { r: -1, q: [0, 3, 6] }],
    baixo: { 0: 0, 3: 0, 6: 0, 8: 0, 11: 0, 14: 1 }, baixoLen: 2.5,
    arp: [0, 3, 6, 8, 11, 14], arpTipo: 'violoncelo',
    leadTipo: 'metais', leadCorte: 1400, padCorte: 1000, padTipo: 'coro', stab: [0],
    kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [12], hat: [], shaker: [],
    extra: [{ tipo: 'sinoGrave', passos: [0], vol: 0.035 }, { tipo: 'tribal', passos: [6, 14], vol: 0.09 }],
    fill: { tipo: 'tom', passos: [13, 14, 15], vol: 0.12 },
    ritmos: RITMOS_NOITE, probMel: 0.9,
    v: { lead: 0.14, arp: 0.05, baixo: 0.21, pad: 0.026, kick: 0.2, snare: 0.1, hat: 0.03 }
};
const TEMA_SANGUE_FURIA = {
    ...TEMA_SANGUE_CHEFE, nome: 'furia-escarlate', bpm: 120, harm: 0.5, ritmos: RITMOS_DIA,
    kick: [0, 2, 3, 6, 8, 10, 11, 14], snare: [4, 12],
    extra: [...TEMA_SANGUE_CHEFE.extra, { tipo: 'bigorna', passos: [4, 12], vol: 0.035 }, { tipo: 'hat', passos: [2, 6, 10, 14], vol: 0.035 }]
};

// 🌿 TEMA RARO DE ESPERANÇA — "Clareira": Ré maior, 76 bpm, 16 compassos (~50 s).
// Estrofe (8 compassos): violão em dedilhado + melodia de flauta de pã dobrada por ocarina.
// Refrão (8 compassos): entram harpa, harmônica de vidro e pulso de madeira; fecha em Ré longo com um sino.
// Cada compasso: raiz (MIDI grave), T = terça (4 maior / 3 menor) e a melodia [passo 0-15, nota MIDI, duração em passos].
const ESP_BPM = 76;
const ESP_COMPASSOS = [
    { raiz: 50, T: 4, mel: [[0, 66, 4], [4, 69, 4], [8, 74, 6], [14, 73, 2]] },                   // D
    { raiz: 45, T: 4, mel: [[0, 71, 4], [4, 69, 4], [8, 73, 8]] },                                // A
    { raiz: 47, T: 3, mel: [[0, 71, 4], [4, 74, 4], [8, 73, 4], [12, 71, 4]] },                   // Bm
    { raiz: 43, T: 4, mel: [[0, 67, 6], [6, 71, 2], [8, 74, 8]] },                                // G
    { raiz: 50, T: 4, mel: [[0, 78, 4], [4, 76, 4], [8, 74, 4], [12, 73, 2], [14, 71, 2]] },      // D
    { raiz: 45, T: 4, mel: [[0, 69, 8], [8, 73, 4], [12, 76, 4]] },                               // A
    { raiz: 43, T: 4, mel: [[0, 74, 6], [6, 71, 2], [8, 67, 4], [12, 71, 4]] },                   // G
    { raiz: 45, T: 4, mel: [[0, 73, 8], [8, 69, 8]] },                                            // A
    { raiz: 47, T: 3, mel: [[0, 74, 4], [4, 78, 4], [8, 76, 6], [14, 74, 2]] },                   // Bm  (refrão)
    { raiz: 43, T: 4, mel: [[0, 79, 4], [4, 76, 4], [8, 74, 8]] },                                // G
    { raiz: 50, T: 4, mel: [[0, 78, 6], [6, 74, 2], [8, 81, 8]] },                                // D
    { raiz: 45, T: 4, mel: [[0, 76, 4], [4, 73, 4], [8, 69, 8]] },                                // A
    { raiz: 47, T: 3, mel: [[0, 74, 6], [6, 71, 2], [8, 74, 4], [12, 78, 4]] },                   // Bm
    { raiz: 43, T: 4, mel: [[0, 79, 6], [6, 78, 2], [8, 76, 4], [12, 74, 4]] },                   // G
    { raiz: 45, T: 4, mel: [[0, 73, 4], [4, 76, 4], [8, 73, 4], [12, 71, 2], [14, 69, 2]] },      // A
    { raiz: 50, T: 4, mel: [[0, 74, 16]], final: true }                                           // D (resolução)
];

// 🐆 RITMO DE PERSEGUIÇÃO DA ONÇA (notas MIDI por passo de 1/16)
const CHASE_BPM = 150;
const CHASE_BAIXO = { 0: 45, 2: 45, 4: 45, 6: 50, 7: 50, 8: 52, 9: 50, 10: 48, 12: 43, 14: 43 };
// variação B (sorteada a cada perseguição): mais sincopada, com toms
const CHASE_BAIXO_B = { 0: 45, 3: 45, 6: 48, 8: 50, 10: 52, 11: 50, 12: 47, 14: 43 };
let chaseVar = 0;

// ───────────────────────── SEQUENCIADOR ─────────────────────────
let musicaIdx = 0, barra = 0, passo = 0, repeticoesCiclo = 0, notaIdx = 0;
let tProx = 0;            // tempo de áudio do próximo beat a agendar
let melodiaBar = {};      // melodia gerada para o compasso atual
let arpK = 0, ultimoM = null, ultimoDia = null;
let cfgAtual = null;      // trilha em uso (só muda no início de um compasso)
let zumbisPerto = 0, zumbiMaisPerto = Infinity;
let hpBaixo = false, proxCoracao = 0, ultimaChuva = null;      // quantos zumbis ativos estão a menos de 500px (tensão dinâmica)

function perto(arr, ref) {
    return arr.reduce((a, b) => (Math.abs(b - ref) < Math.abs(a - ref) ? b : a));
}

// Gera uma melodia nova a cada compasso: começa/termina em notas do acorde, anda por graus conjuntos
function gerarMelodia(cfg, ac) {
    if (Math.random() > cfg.probMel) return {};
    const ritmo = cfg.ritmos[(Math.random() * cfg.ritmos.length) | 0];
    const pool = [];
    for (let o = 0; o < 3; o++) {
        for (const d of cfg.escala) pool.push(cfg.raiz + 12 + o * 12 + d);
    }
    pool.sort((a, b) => a - b);
    const lo = cfg.raiz + 12, hi = cfg.raiz + 31;
    const faixa = pool.filter(m => m >= lo && m <= hi);
    const pcs = ac.q.map(x => (ac.r + x + 120) % 12);
    const tonsAcorde = faixa.filter(m => pcs.includes((m - cfg.raiz + 120) % 12));
    if (!tonsAcorde.length) return {};

    const resultado = {};
    let atual = perto(tonsAcorde, ultimoM ?? cfg.raiz + 19);
    ritmo.forEach(([step, len], k) => {
        let m;
        if (k === 0) {
            m = atual;
        } else if (k === ritmo.length - 1 || Math.random() < 0.3) {
            m = perto(tonsAcorde, atual + (Math.random() < 0.5 ? -2 : 2));
        } else {
            const delta = [-2, -1, -1, 1, 1, 2][(Math.random() * 6) | 0];
            const pi = Math.max(0, Math.min(faixa.length - 1, faixa.indexOf(atual) + delta));
            m = faixa[pi];
        }
        atual = m;
        if (k > 0 && Math.random() < 0.12) return; // pausa ocasional
        resultado[step] = { m, len };
    });
    ultimoM = atual;
    return resultado;
}

// segunda voz: nota da própria escala a uma terça/quarta/quinta acima da melodia
function harmonizar(cfg, nota) {
    for (const d of [4, 3, 5, 7]) {
        const pc = (((nota + d - cfg.raiz) % 12) + 12) % 12;
        if (cfg.escala.includes(pc)) return nota + d;
    }
    return null;
}

function agendarBeat(cfg, fator, noturno) {
    const sp = 60 / cfg.bpm / 4; // duração de 1/16
    const ac = cfg.acordes[barra % cfg.acordes.length];
    const v = cfg.v;

    if (passo === 0) {
        melodiaBar = gerarMelodia(cfg, ac);
        arpK = 0;
        const durBar = sp * 16 * 1.08;
        ac.q.forEach(q => {
            tocarInstrumento(cfg.padTipo || 'pad', mtof(cfg.raiz + ac.r + q), v.pad * fator, durBar, true, cfg.padCorte, tProx);
        });
        if (noturno) {
            tocarInstrumento(cfg.padTipo || 'pad', mtof(cfg.raiz + ac.r + 12), v.pad * 0.5 * fator, durBar, true, cfg.padCorte * 1.4, tProx);
        }
    }

    const ARP_TONS = [0, 1, 2, 1];
    for (let s = 0; s < 4; s++) {
        const i = passo + s;
        const t = tProx + s * sp + ((i % 2 === 1) ? sp * (cfg.swing || 0) : 0);

        // Baixo
        const off = cfg.baixo[i];
        if (off !== undefined) {
            tocarInstrumento('baixo', mtof(cfg.raiz - 12 + ac.r + off), v.baixo * fator, sp * (cfg.baixoLen || 2), true, 900, t);
        }

        // Arpejo
        if (cfg.arp.includes(i)) {
            const idx = ARP_TONS[arpK % ARP_TONS.length];
            const oit = (arpK % 8 >= 4) ? 12 : 0;
            tocarInstrumento(cfg.arpTipo, mtof(cfg.raiz + 12 + ac.r + ac.q[idx] + oit), v.arp * fator, sp * 3, true, 2200, t);
            arpK++;
        }

        // Melodia
        const n = melodiaBar[i];
        if (n) {
            tocarInstrumento(cfg.leadTipo, mtof(n.m), v.lead * fator, n.len * sp * 1.1, true, cfg.leadCorte, t);
            if (cfg.harm) {
                const hm = harmonizar(cfg, n.m);
                if (hm) tocarInstrumento(cfg.leadTipo, mtof(hm), v.lead * cfg.harm * fator, n.len * sp * 1.05, true, cfg.leadCorte, t + 0.012);
            }
        }

        // Percussão
        if (cfg.kick.includes(i)) tocarPercussao(cfg.kickTipo || 'kick', v.kick * fator, t);
        if (cfg.snare.length && cfg.snare.includes(i)) tocarPercussao(noturno ? 'snare' : 'clap', v.snare * fator, t);
        if (cfg.hat.length && cfg.hat.includes(i)) tocarPercussao('hat', v.hat * fator, t);
        if (cfg.shaker.includes(i)) tocarPercussao('shaker', v.hat * 0.55 * fator, t);

        // Percussões extras da trilha (bongô, conga, madeira...)
        if (cfg.extra) {
            for (const e of cfg.extra) {
                if (e.passos.includes(i)) tocarPercussao(e.tipo, e.vol * fator, t);
            }
        }
        // Virada de bateria no último compasso do ciclo
        if (cfg.fill && barra === cfg.acordes.length - 1 && cfg.fill.passos.includes(i)) {
            tocarPercussao(cfg.fill.tipo, cfg.fill.vol * fator, t);
        }
        // 🧟 Tensão dinâmica: perto de uma horda à noite entra um batimento cardíaco grave
        if (noturno && zumbisPerto >= 3) {
            const inten = Math.min(1, (zumbisPerto - 2) / 6);
            if (i === 0 || i === 3 || i === 8 || i === 11) tocarPercussao('kickSuave', (0.09 + 0.12 * inten) * fator, t);
            if (i === 0 && inten > 0.5 && barra % 2 === 0) {
                tocarInstrumento('stab', mtof(cfg.raiz + ac.r), 0.06 * inten * fator, sp * 3, true, 1600, t);
            }
        }

        // Stabs dissonantes (Lua de Sangue): a cada dois compassos
        if (cfg.stab && cfg.stab.includes(i) && barra % 2 === 0) {
            tocarInstrumento('stab', mtof(cfg.raiz + 12 + ac.r), 0.1 * fator, sp * 4, true, 1800, t);
        }
    }

    passo += 4;
    tProx += sp * 4;

    if (passo >= 16) {
        passo = 0;
        barra++;
        if (barra >= cfg.acordes.length) {
            barra = 0;
            repeticoesCiclo++;
            if (repeticoesCiclo >= 2) {
                repeticoesCiclo = 0;
                musicaIdx++;
                if (!cfg.sangue) {
                    if (!estaNoBiomaFrio() && Math.random() < 0.10) state.tocandoEsperanca = true;
                    // pausa entre músicas (o drone ambiente continua)
                    tProx += noturno ? 7 + Math.random() * 4 : 4 + Math.random() * 3;
                }
            }
        }
    }
}

function agendarPerseguicao() {
    const sp = 60 / CHASE_BPM / 4;
    for (let s = 0; s < 4; s++) {
        const i = passo + s;
        const t = tProx + s * sp;

        const b = (chaseVar ? CHASE_BAIXO_B : CHASE_BAIXO)[i];
        if (b !== undefined) tocarInstrumento('sawtooth', mtof(b), 0.22, sp * 1.7, true, 800, t);

        if (i % 4 === 0) tocarPercussao('kick', 0.26, t);
        if (chaseVar && (i === 6 || i === 14)) tocarPercussao('tom', 0.1, t);
        if (i === 10) tocarPercussao('kick', 0.18, t);
        if (i === 4 || i === 12) tocarPercussao('snare', 0.12, t);
        if (i % 2 === 0) tocarPercussao('hat', 0.045, t);
        else tocarPercussao('shaker', 0.02, t);

        // Stabs dissonantes para tensão
        if (i === 0 && barra % 2 === 0) tocarInstrumento('stab', mtof(57), 0.12, sp * 3, true, 2200, t);
        if (i === 8 && barra % 2 === 1) tocarInstrumento('stab', mtof(56), 0.12, sp * 3, true, 2200, t);
    }
    passo += 4;
    tProx += sp * 4;
    if (passo >= 16) {
        passo = 0;
        barra = (barra + 1) % 4;
    }
    state.passoPerseguicao++;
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
    if (hpBaixo) fator *= 0.72; // vida baixa: a música recua para o coração aparecer
    if (player.inCabin) fator *= 0.35; // dentro da cabana a trilha externa recua para o violão aparecer
    return fator;
}

function agendarEsperanca() {
    const c = ESP_COMPASSOS[notaIdx];
    const refrao = notaIdx >= 8;
    const sp = 60 / ESP_BPM / 4;
    const dur = sp * 16;
    // a música cresce devagar até o último refrão
    const f = fatorAmbiente() * (0.85 + 0.25 * (notaIdx / (ESP_COMPASSOS.length - 1)));

    // pad de cordas sob o compasso (no último, ressoa mais tempo)
    [c.raiz, c.raiz + 7, c.raiz + 12 + c.T].forEach(mm => {
        tocarInstrumento('pad', mtof(mm), 0.045 * f, dur * (c.final ? 2.4 : 1.05), true, 800, tProx);
    });
    // baixo: raiz no 1 e quinta no 3
    tocarInstrumento('baixo', mtof(c.raiz - 12), 0.17 * f, sp * 6, true, 700, tProx);
    tocarInstrumento('baixo', mtof(c.raiz - 5), 0.1 * f, sp * 5, true, 700, tProx + sp * 8);
    // violão em dedilhado (colcheias)
    const dedilhado = [12, 19, 12 + c.T, 24, 19, 12 + c.T, 19, 12 + c.T];
    dedilhado.forEach((off, k) => {
        tocarInstrumento('violao', mtof(c.raiz + off), (k % 4 === 0 ? 0.12 : 0.085) * f, sp * 3.6, true, 1700, tProx + k * 2 * sp);
    });
    // melodia: flauta de pã + ocarina (+ vidro uma oitava acima nas notas longas)
    c.mel.forEach(([passoN, nota, len]) => {
        const t = tProx + passoN * sp, d = len * sp * 1.05;
        tocarInstrumento('flautaPan', mtof(nota), 0.17 * f, d, true, 2400, t);
        tocarInstrumento('ocarina', mtof(nota), 0.065 * f, d, true, 2200, t + 0.02);
        if (len >= 6) tocarInstrumento('sinoVidro', mtof(nota + 12), (refrao ? 0.05 : 0.03) * f, d, true, 3000, t);
    });
    // refrão: faíscas de harpa e pulso suave de madeira
    if (refrao) {
        tocarInstrumento('harpa', mtof(c.raiz + 31), 0.05 * f, sp * 4, true, 2600, tProx + sp * 6);
        tocarInstrumento('harpa', mtof(c.raiz + 24 + c.T), 0.045 * f, sp * 4, true, 2600, tProx + sp * 14);
        tocarPercussao('madeira', 0.02 * f, tProx + sp * 6);
        tocarPercussao('madeira', 0.016 * f, tProx + sp * 14);
    }
    if (c.final) tocarInstrumento('sino', mtof(86), 0.07 * f, 3.2, true, 2000, tProx + 0.1);

    tProx += dur;
    notaIdx++;
    if (notaIdx >= ESP_COMPASSOS.length) {
        notaIdx = 0;
        state.tocandoEsperanca = false;
        tProx += 11 + Math.random() * 4; // silêncio depois do tema
    }
}

function planejar(oncaAtiva) {
    // 0. CHEFE POR PERTO (prioridade máxima)
    if (chefeMusica) {
        state.estadoPerseguicao = "normal";
        state.tocandoEsperanca = false;
        const furia = chefeMusica.furia;
        const tema = chefeMusica.tipo === 'lava' ? (furia ? TEMA_LAVA_FURIA : TEMA_LAVA) : (furia ? TEMA_SANGUE_FURIA : TEMA_SANGUE_CHEFE);
        agendarBeat(tema, hpBaixo ? 0.8 : 1, false);
        return;
    }

    // 1. PERSEGUIÇÃO DA ONÇA (exclusivamente quando está caçando o JOGADOR)
    if (oncaAtiva) {
        if (state.estadoPerseguicao !== "cacando") {
            state.estadoPerseguicao = "cacando";
            state.fadeAcalmandoPasso = 0;
            state.tocandoEsperanca = false;
            chaseVar = Math.random() < 0.5 ? 0 : 1;
            notaIdx = 0;
            passo = 0;
        }
        agendarPerseguicao();
        return;
    }

    if (state.estadoPerseguicao === "cacando") {
        state.estadoPerseguicao = "acalmando";
        state.fadeAcalmandoPasso = 0;
    }

    if (state.estadoPerseguicao === "acalmando") {
        const finais = [
            { f: 110.00, vol: 0.16, at: 0 },
            { f: 98.00, vol: 0.10, at: 0.32 },
            { f: 82.41, vol: 0.05, at: 0.74 }
        ];
        finais.forEach(n => tocarInstrumento('triangle', n.f, n.vol, 0.9, true, 550, tProx + n.at));
        tocarInstrumento('pad', mtof(38), 0.05, 2.2, true, 500, tProx);
        state.fadeAcalmandoPasso = finais.length;
        tProx += 1.4;
        state.estadoPerseguicao = "cooldown";
        state.timerCooldownOnca = Date.now() + 5000;
        return;
    }

    if (state.estadoPerseguicao === "cooldown") {
        if (Date.now() < state.timerCooldownOnca) {
            tProx += 0.4;
            return;
        }
        state.estadoPerseguicao = "normal";
        state.passoPerseguicao = 0;
        passo = 0;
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
    if (!cfgAtual || passo === 0) {
        cfgAtual = sangue ? TRILHAS_SANGUE[musicaIdx % TRILHAS_SANGUE.length] : lista[musicaIdx % lista.length];
    }
    const cfg = cfgAtual;

    agendarBeat(cfg, fatorAmbiente(), noturno);
}

// ───────── AMBIENTE DETECTADO PELO ESTADO DO JOGO (roda a cada tick) ─────────
const rndM = (a, b) => a + Math.random() * (b - a);

// mesma regra do update.js: arma 6 (tocha) ou acessório "torch", e a tocha precisa estar na mochila
function segurandoTocha() {
    try {
        if (!(player.weapon === 6 || player.accessory === "torch")) return false;
        return Array.isArray(player.slots) && player.slots.some(sl => sl && sl.id === "torch");
    } catch (e) {
        return false;
    }
}

function tipoZumbi(z) {
    const s = String(z.type ?? '').toLowerCase();
    if (z.mutation === "radioactive") return 'radioativo';
    if (s === 'fire_boss') return 'lava';
    if (s === 'blood') return 'sangue';
    if (s === 'brute') return 'brute';
    if (s === 'spitter') return 'spitter';
    if (s === 'bomber') return 'bomber';
    return 'normal'; // normal, runner, blood
}

const vozesZumbi = new Map(); // chave -> { x, y, tipo, d, prox }
let ultimaVozZumbi = 0, zumbiIniciado = false, mordeuAntes = false;

function gerenciarZumbis(agoraMs) {
    const px = Number(player.x), py = Number(player.y);
    const lista = state.zombies;
    if (!Array.isArray(lista) || !Number.isFinite(px) || !Number.isFinite(py)) {
        zumbisPerto = 0; zumbiMaisPerto = Infinity;
        vozesZumbi.clear();
        zumbiIniciado = false;
        chefeMusica = null;
        atualizarSomLava(false);
        return;
    }
    const vistos = new Set();
    let lava = null, alvoMusica = null;
    let cont = 0, minD = Infinity;
    for (const z of lista) {
        if (!z || !z.active) continue; // zumbis inativos ficam no array: contam como mortos/ausentes
        const x = Number(z.x), y = Number(z.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        const chave = z.id ?? z;
        vistos.add(chave);
        const tipo = tipoZumbi(z);
        let reg = vozesZumbi.get(chave);
        const novo = !reg;
        if (!reg) {
            reg = { prox: agoraMs + rndM(500, 4500) };
            vozesZumbi.set(chave, reg);
        }
        reg.x = x; reg.y = y; reg.tipo = tipo;
        reg.d = Math.hypot(x - px, y - py);
        if (reg.d < 500) cont++;
        if (reg.d < minD) minD = reg.d;
        if (ehChefe(tipo)) {
            gerenciarChefe(z, reg, novo, agoraMs);
            if (tipo === 'lava' && (!lava || reg.d < lava.d)) lava = reg;
            // música: entra quando chega perto e só sai quando se afasta bem (não fica ligando e desligando)
            const jaTocando = chefeMusica && chefeMusica.chave === chave;
            const limite = tipo === 'lava' ? (jaTocando ? 1400 : 950) : (jaTocando ? 1000 : 650);
            if (reg.d < limite) {
                const peso = (tipo === 'lava' ? 0 : 5000) + reg.d - (jaTocando ? 150 : 0);
                if (!alvoMusica || peso < alvoMusica.peso) alvoMusica = { chave, tipo, furia: reg.furia, peso };
            }
            continue;
        }
        // zumbi que surgiu colado no chefe de lava = invocação
        if (novo && zumbiIniciado && String(z.mutation) === 'fire') {
            for (const r of vozesZumbi.values()) {
                if (r.tipo === 'lava' && Math.hypot(r.x - x, r.y - y) < 180) { tocarSomChefe('lava', 'invocar', r.x, r.y); break; }
            }
        }
        if (reg.d < 750 && agoraMs >= reg.prox && agoraMs - ultimaVozZumbi > 250) {
            ultimaVozZumbi = agoraMs;
            tocarSomZumbi(tipo, x, y, 'voz');
            reg.prox = agoraMs + (tipo === 'brute' ? rndM(4500, 9000) : tipo === 'normal' ? rndM(5000, 11000) : rndM(3500, 8000));
        }
    }
    zumbisPerto = cont; zumbiMaisPerto = minD;
    // zumbis que sumiram da lista (ou foram marcados como mortos) perto do jogador = morte
    const mortos = [];
    for (const [chave, reg] of vozesZumbi) {
        if (!vistos.has(chave)) {
            vozesZumbi.delete(chave);
            if (ehChefe(reg.tipo)) {
                // longe demais = só sumiu do mapa; perto (ou com a música tocando) = morreu
                if (reg.d < 1800) {
                    tocarSomChefe(reg.tipo, 'morte', reg.x, reg.y);
                    if (chefeMusica && chefeMusica.chave === chave) chefeDerrotado = true;
                }
                continue;
            }
            if (reg.d < 650) mortos.push(reg);
        }
    }
    // reset em massa (reiniciar partida, trocar de mundo) não toca nada
    if (zumbiIniciado && mortos.length <= 6) {
        mortos.slice(0, 3).forEach(r => tocarSomZumbi(r.tipo, r.x, r.y, 'morte'));
    }
    zumbiIniciado = true;
    chefeMusica = alvoMusica;
    atualizarSomLava(!!lava, lava ? lava.d : Infinity, lava ? lava.x - px : 0);
}

// ───────── CHEFES: sons deduzidos do estado do zumbi (funciona no singleplayer e no multiplayer) ─────────
const ehChefe = tipo => tipo === 'lava' || tipo === 'sangue';
let chefeMusica = null, chefeDerrotado = false, ultimaChegadaSangue = 0;

function gerenciarChefe(z, reg, novo, agoraMs) {
    const t = reg.tipo;
    const hp = Number(z.hp), max = Number(z.maxHp) || hp || 1;
    const ataque = Number(z.attackProgress) || 0;
    if (novo) {
        Object.assign(reg, { hp, ataque, px: reg.x, py: reg.y, andado: 0, dorEm: 0, vaporEm: 0, furia: Number.isFinite(hp) && hp / max < 0.5 });
        reg.prox = agoraMs + rndM(3500, 6000);
        if (t === 'lava') {
            // nasce no ponto do raio: ouve-se de longe, mais baixo quanto mais distante
            if (zumbiIniciado && reg.d < 2400) tocarSomChefe('lava', 'chegada', undefined, undefined, Math.max(0.3, 1 - reg.d / 2600));
        } else if (agoraMs - ultimaChegadaSangue > 90000) {
            // primeiro colosso da Lua de Sangue: anúncio para o mapa todo (os seguintes não repetem)
            ultimaChegadaSangue = agoraMs;
            tocarSomChefe('sangue', 'chegada', undefined, undefined, 0.85);
        }
        return;
    }
    // passos: um a cada tantos pixels andados
    const passo = Math.hypot(reg.x - reg.px, reg.y - reg.py);
    reg.px = reg.x; reg.py = reg.y;
    if (passo < 120) reg.andado += passo; // ignora teletransporte/correção de rede
    if (reg.andado >= (t === 'lava' ? 62 : 54)) {
        reg.andado = 0;
        tocarSomChefe(t, 'passo', reg.x, reg.y);
    }
    // golpe: attackProgress volta ao máximo quando o chefe ataca
    if (ataque - reg.ataque > 0.4) tocarSomChefe(t, 'ataque', reg.x, reg.y);
    reg.ataque = ataque;
    // água e chuva no chefe de lava
    const molhado = t === 'lava' && (isInRiver(reg.x, reg.y) || !!state.isRaining);
    if (molhado && agoraMs >= reg.vaporEm) {
        const noRio = isInRiver(reg.x, reg.y);
        tocarSomChefe('lava', 'vapor', reg.x, reg.y, noRio ? 1 : 0.6);
        reg.vaporEm = agoraMs + (noRio ? rndM(1200, 1900) : rndM(3000, 5500));
    }
    // dano e fase de fúria
    if (Number.isFinite(hp)) {
        const perdeu = reg.hp - hp;
        // a chuva e o sol tiram pouca vida de cada vez: só golpes de verdade fazem o chefe gritar
        if (perdeu > (t === 'lava' ? 20 : 6) && agoraMs >= reg.dorEm) {
            tocarSomChefe(t, 'dor', reg.x, reg.y);
            reg.dorEm = agoraMs + rndM(500, 900);
        }
        reg.hp = hp;
        if (!reg.furia && hp > 0 && hp / max < 0.5) {
            reg.furia = true;
            tocarSomChefe(t, 'furia', reg.x, reg.y);
        }
    }
    if (reg.d < 1100 && agoraMs >= reg.prox) {
        tocarSomChefe(t, 'voz', reg.x, reg.y);
        reg.prox = agoraMs + rndM(4000, 8000);
    }
}

function gerenciarAmbiente(agoraMs) {
    atualizarSomTocha(segurandoTocha());

    // alerta quando o peixe morde o anzol (só na borda de subida)
    const morde = !!(state.isFishing && state.fishBite);
    if (morde && !mordeuAntes) tocarSom(SONS.pesca_mordeu);
    mordeuAntes = morde;

    gerenciarZumbis(agoraMs);
    gerenciarCabana();
    gerenciarAbelhas();
    gerenciarBandos();
    const mexendo = Math.hypot(player.x - ultPx, player.y - ultPy) > 0.3;
    ultPx = player.x; ultPy = player.y;
    if (player.hidden && !player.inCabin && mexendo) tocarFarfalharFolhas(1);

    atualizarAmbienteCabana(!!player.inCabin);
    atualizarSomArco(player.bowCharge, 1);

    let minDBush = Infinity, dxBush = 0;
    if (state.bushGrid && state.bushGrid.size > 0) {
        const cx0 = Math.floor((player.x - 420) / 500), cx1 = Math.floor((player.x + 420) / 500);
        const cy0 = Math.floor((player.y - 420) / 500), cy1 = Math.floor((player.y + 420) / 500);
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cy = cy0; cy <= cy1; cy++) {
                const cell = state.bushGrid.get(`${cx},${cy}`);
                if (!cell) continue;
                for (let k = 0; k < cell.length; k++) {
                    const b = cell[k];
                    if (!b.burning) continue;
                    const d = Math.hypot(b.x - player.x, b.y - player.y);
                    if (d < minDBush) { minDBush = d; dxBush = b.x - player.x; }
                }
            }
        }
    } else {
        for (let i = 0; i < bushes.length; i++) {
            const b = bushes[i];
            if (!b.burning) continue;
            const d = Math.hypot(b.x - player.x, b.y - player.y);
            if (d < minDBush) { minDBush = d; dxBush = b.x - player.x; }
        }
    }
    atualizarSomArbustoQueimando(minDBush < Infinity, minDBush, dxBush);
    if (zumbiMaisPerto < 130 && !chefeMusica) tocarAlertaProximidade();

    // 🫀 sons do corpo: coração (vida baixa), ofegar (exausto), barriga (fome), tiritar (frio)
    const hp = Number(player.hp), maxHp = Number(player.maxHp) || 100;
    hpBaixo = Number.isFinite(hp) && hp / maxHp < 0.3;
    if (hpBaixo && agoraMs >= proxCoracao) {
        const r = Math.max(0, hp / maxHp);
        tocarBatimento(Math.min(1.3, 0.5 + (0.3 - r) / 0.3 * 0.8));
        proxCoracao = agoraMs + 520 + r * 1400;
    }
    if (player.exhausted) tocarOfegar();
    const maxFood = Number(player.maxFood) || 100;
    if (Number(player.food) / maxFood < 0.15 && Math.random() < 0.0015) tocarBarriga();
    if (Number(player.temp) < 25 && Math.random() < 0.02) tocarTiritar();
    // ❄️ vento uivante, cristais e gelo trincando no bioma de frio
    const frio = estaNoBiomaFrio();
    atualizarAmbienteFrio(frio, !!state.isRaining, !!player.inCabin);
    // vento forte durante a chuva
    if (state.isRaining && Math.random() < 0.004) tocarRajadaVento(1.5);
    // trovões distantes de ambiente (os raios com clarão continuam vindo do jogo)
    if (state.isRaining && Math.random() < 0.0012) tocarSomTrovao(0.78 + Math.random() * 0.22, 0.5);
}

// 🏠 CABANA: chuva abafada, goteira/telhado e som da porta ao entrar/sair
let estavaNaCabana = null;
function gerenciarCabana() {
    const dentro = !!player.inCabin;
    atualizarAbafoChuva(dentro);
    if (estavaNaCabana !== null && dentro !== estavaNaCabana) tocarSom(SONS.porta_cabana);
    estavaNaCabana = dentro;
    if (dentro && state.isRaining && Math.random() < 0.012) tocarGoteiraCabana();
}

// 🐝 ABELHAS: usa a lista `bees` importada de state.js
function gerenciarAbelhas() {
    const px = Number(player.x), py = Number(player.y);
    let minD = Infinity, dx = 0;
    if (Number.isFinite(px) && Number.isFinite(py)) {
        for (let i = 0; i < bees.length; i++) {
            const b = bees[i];
            if (!b) continue;
            const x = Number(b.x), y = Number(b.y);
            if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
            const d = Math.hypot(x - px, y - py);
            if (d < minD) { minD = d; dx = x - px; }
        }
    }
    // abelhas só zumbem de dia, sem chuva, fora da cabana e fora do frio
    const ativo = state.isDay && !state.isRaining && !player.inCabin && !estaNoBiomaFrio();
    atualizarSomAbelhas(ativo, minD, dx);
}

// 🪽 BANDOS: usa a lista `birds` de state.js e detecta quando pousados decolam rápido (worldSim)
const estadoPassaros = new Map();
function passaroAssustado(b) {
    return Boolean(b.active && !b.resting && b.speed >= (b.maxSpeed || 1.5) * 1.8);
}
function gerenciarBandos() {
    let novos = 0, cx = 0, cy = 0;
    const vistos = new Set();
    for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (!b || !b.active) continue;
        const chave = b.id ?? b;
        vistos.add(chave);
        const voa = passaroAssustado(b);
        const antes = estadoPassaros.get(chave);
        estadoPassaros.set(chave, voa);
        const x = Number(b.x), y = Number(b.y);
        if (voa && antes === false && Number.isFinite(x) && Number.isFinite(y)) { novos++; cx += x; cy += y; }
    }
    for (const chave of estadoPassaros.keys()) if (!vistos.has(chave)) estadoPassaros.delete(chave);
    if (novos >= 2) tocarBateAsas(cx / novos, cy / novos, novos);
}

let ultimoSangue = false;
let ultimoFrio = null;
let chefeAnterior = null;

function tick() {
    let proximo = 60;
    try {
        if (!state.isGameStarted || player.dead) {
            tProx = 0;
            proximo = 500;
            atualizarSomTocha(false);
            atualizarSomRio(false);
            atualizarSomAbelhas(false);
            atualizarAmbienteCabana(false);
            atualizarSomArbustoQueimando(false);
            atualizarSomArco(0);
            atualizarAmbienteFrio(false);
            atualizarSomLava(false);
            chefeMusica = null; chefeAnterior = null; chefeDerrotado = false; ultimaChegadaSangue = 0;
            ultimoFrio = null;
            estavaNaCabana = null;
            estadoPassaros.clear();
            if (!state.isGameStarted) garantirVentoMenu(); // menu inicial: ventinho de floresta (após o 1º clique)
            vozesZumbi.clear();
            zumbiIniciado = false;
            mordeuAntes = false;
            ultimoDia = null;
        } else {
            const ctx = getAudioContext();
            const agora = ctx.currentTime;
            pararVentoMenu(); // partida em andamento: o vento do menu sai de cena
            gerenciarAmbiente(Date.now());

            const meuId = getMeuSocketId();
            const onca = jaguars.some(j => j.alive && (j.chasingPlayerId === meuId || j.cp === meuId));

            // Detecta transições (sempre atualiza os marcadores, mesmo com música desligada)
            const sangue = !!state.isBloodMoon;
            if (ultimoDia === null) { ultimoDia = state.isDay; ultimoSangue = sangue; }
            const mudouDia = state.isDay !== ultimoDia;
            const mudouSangue = sangue !== ultimoSangue;
            ultimoDia = state.isDay;
            ultimoSangue = sangue;
            if (mudouDia && state.isDay) setTimeout(() => tocarCoroDaManha(), 3200);
            const chuvaAgora = !!state.isRaining;
            if (ultimaChuva === null) ultimaChuva = chuvaAgora;
            if (chuvaAgora !== ultimaChuva) {
                ultimaChuva = chuvaAgora;
                if (!onca) tocarStinger(chuvaAgora ? 'chuva_inicio' : 'chuva_fim');
            }

            // ❄️ entrou ou saiu do bioma de frio: troca a trilha na hora, com um toque de transição
            const frio = estaNoBiomaFrio();
            if (ultimoFrio === null) ultimoFrio = frio;
            const mudouFrio = frio !== ultimoFrio;
            ultimoFrio = frio;

            if (!state.musicEnabled) {
                tProx = 0;
                proximo = 200;
            } else {
                if (tProx === 0 || tProx < agora - 0.15) {
                    tProx = agora + 0.06;
                    passo = 0;
                }

                // Reage rápido à onça mesmo durante pausas longas
                if (onca && state.estadoPerseguicao !== "cacando" && tProx > agora + 0.5) {
                    tProx = agora + 0.05;
                    passo = 0;
                    state.tocandoEsperanca = false;
                    notaIdx = 0;
                }

                // Troca dia/noite ou início/fim da Lua de Sangue: stinger + música nova
                if ((mudouDia || mudouSangue) && !chefeMusica && !onca && state.estadoPerseguicao === "normal") {
                    barra = 0; passo = 0; repeticoesCiclo = 0; notaIdx = 0;
                    state.tocandoEsperanca = false;
                    if (mudouDia) {
                        musicaIdx++;
                        // na entrada da Lua de Sangue não toca a flauta calma do anoitecer
                        const stinger = state.isDay ? (Math.random() < 0.5 ? 'amanhecer2' : 'amanhecer') : (sangue ? null : (Math.random() < 0.5 ? 'anoitecer2' : 'anoitecer'));
                        if (stinger) {
                            tocarStinger(stinger);
                            tProx = agora + 3.0; // deixa o stinger respirar antes da trilha
                        } else {
                            tProx = Math.min(tProx, agora + 0.8);
                        }
                    } else {
                        tProx = Math.min(tProx, agora + 0.8);
                    }
                }

                // ⚔️ começo e fim da luta contra um chefe
                const chefeAgora = chefeMusica ? chefeMusica.tipo : null;
                if (chefeAgora !== chefeAnterior) {
                    barra = 0; passo = 0; repeticoesCiclo = 0; notaIdx = 0;
                    cfgAtual = null;
                    state.tocandoEsperanca = false;
                    state.estadoPerseguicao = "normal";
                    if (chefeAgora) {
                        tocarStinger('boss_' + chefeAgora);
                        tProx = agora + 1.1;
                    } else if (chefeDerrotado) {
                        tocarStinger('boss_vitoria');
                        tProx = agora + 5.0;
                    } else {
                        tProx = Math.min(tProx, agora + 1.5);
                    }
                    chefeAnterior = chefeAgora;
                }
                chefeDerrotado = false;

                if (mudouFrio && !chefeMusica && !onca && !sangue && state.estadoPerseguicao === "normal") {
                    barra = 0; passo = 0; repeticoesCiclo = 0; notaIdx = 0;
                    state.tocandoEsperanca = false;
                    tocarStinger(frio ? 'frio_entrar' : 'frio_sair');
                    tProx = agora + 2.2;
                }

                let n = 0;
                while (tProx < agora + 0.35 && n++ < 8) planejar(onca);
            }
        }
    } catch (e) {}
    state.melodiaInterval = setTimeout(tick, proximo);
}

export function iniciarMusicaProcedural() {
    if (state.melodiaInterval) return;
    musicaIdx = 0; barra = 0; passo = 0; repeticoesCiclo = 0; notaIdx = 0;
    tProx = 0; melodiaBar = {}; arpK = 0; ultimoM = null; ultimoDia = null; ultimoSangue = false;
    cfgAtual = null; ultimoFrio = null; chefeMusica = null; chefeAnterior = null; chefeDerrotado = false; ultimaChegadaSangue = 0; zumbisPerto = 0; zumbiMaisPerto = Infinity; hpBaixo = false; proxCoracao = 0; ultimaChuva = null;
    state.estadoPerseguicao = "normal";
    state.passoPerseguicao = 0;
    state.fadeAcalmandoPasso = 0;
    state.tocandoEsperanca = false;
    tick();
}

export function pararMusicaProcedural() {
    pararDroneAmbiente();
    atualizarSomTocha(false);
    atualizarAmbienteFrio(false);
    atualizarSomLava(false);
    if (state.melodiaInterval) {
        clearTimeout(state.melodiaInterval);
        state.melodiaInterval = null;
    }
}
