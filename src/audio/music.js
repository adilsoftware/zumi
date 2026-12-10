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
    atualizarAmbienteFrio, tocarSomChefe, atualizarSomLava,
    tocarOncaFerida, tocarOncaMorte, tocarPassaroPegaAbelha, tocarItemRaro, tocarInventarioCheio,
    tocarSobreviveuLuaDeSangue, tocarMineracaoAutomatica
} from './sounds.js';
import { isInRiver } from '../world/map.js';

// 🍃 chame uma vez ao carregar a tela inicial: o vento calmo começa no primeiro clique/toque/tecla
export { iniciarVentoMenu };
import { DAY_DURATION } from '../core/constants.js';
import { bees, birds, bushes, jaguars, state, isLowPerf } from '../core/state.js';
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
                if (Math.random() < 0.4) setTimeout(() => { if (state.isGameStarted && !player.dead) tocarPioPassaro(); }, 220);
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
        contra: { tipo: 'flauta', oit: 12, vol: 0.045, notas: [[6, 1, 3], [10, 2, 5]] },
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
        contra: { tipo: 'violoncelo', oit: 0, vol: 0.045, notas: [[0, 2, 8], [8, 1, 8]] },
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
        contra: { tipo: 'coro', oit: 12, vol: 0.018, notas: [[4, 2, 11]] },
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
        contra: { tipo: 'kalimba', oit: 12, vol: 0.032, notas: [[5, 1, 2], [11, 2, 2], [13, 0, 3]] },
        extra: [{ tipo: 'madeira', passos: [3, 11], vol: 0.022 }],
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
        contra: { tipo: 'flautaPan', oit: 12, vol: 0.038, notas: [[6, 2, 9]] },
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

// ✨ TRILHAS NOVAS: com melodia composta (tema), em vez de sorteada
// cada compasso do tema: [passo 0-15, semitons acima da raiz + 1 oitava, duração em passos]
function melodiaEscrita(cfg) {
    const r = {};
    for (const [p, n, len] of cfg.tema[barra % cfg.tema.length]) r[p] = { m: cfg.raiz + 12 + n, len };
    return r;
}
const MAIOR = [0, 2, 4, 5, 7, 9, 11], MENOR = [0, 2, 3, 5, 7, 8, 10];
const ac = (r, ...q) => ({ r, q });

const FELIZ = {   // 😄 festa na clareira: saltitante, palmas e pizzicato
    nome: 'festa-na-clareira', bpm: 120, raiz: 55, escala: MAIOR, swing: 0.22,
    acordes: [ac(0, 0, 4, 7), ac(5, 0, 4, 7), ac(7, 0, 4, 7), ac(0, 0, 4, 7)],
    baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 1.6,
    arp: [2, 6, 10, 14], arpTipo: 'pizzicato', leadTipo: 'marimba', leadCorte: 2800, padCorte: 1100,
    kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [3, 7, 11, 15],
    extra: [{ tipo: 'pandeiro', passos: [6, 14], vol: 0.04 }], fill: { tipo: 'clap', passos: [10, 12, 14, 15], vol: 0.07 },
    tema: [
        [[0, 7, 2], [2, 12, 2], [4, 16, 3], [8, 14, 2], [10, 12, 2], [12, 7, 4]],
        [[0, 9, 2], [2, 12, 2], [4, 17, 3], [8, 16, 2], [10, 14, 2], [12, 12, 4]],
        [[0, 11, 2], [2, 14, 2], [4, 19, 3], [8, 17, 2], [10, 14, 2], [12, 11, 2], [14, 14, 2]],
        [[0, 12, 3], [3, 16, 1], [4, 19, 4], [8, 12, 8]]
    ],
    ritmos: RITMOS_DIA, probMel: 1, harm: 0.4,
    v: { lead: 0.19, arp: 0.075, baixo: 0.19, pad: 0.03, kick: 0.18, snare: 0.09, hat: 0.035 }
};
const AGITADA = {   // ⚡ disparada: rápida, baixo pulsando e bateria cheia
    nome: 'disparada', bpm: 146, raiz: 52, escala: MENOR, swing: 0,
    acordes: [ac(0, 0, 3, 7), ac(-4, 0, 4, 7), ac(3, 0, 4, 7), ac(-2, 0, 4, 7)],
    baixo: { 0: 0, 2: 12, 4: 0, 6: 12, 8: 0, 10: 12, 12: 0, 14: 12 }, baixoLen: 1.2,
    arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'pluck', leadTipo: 'flautaPan', leadCorte: 2600, padCorte: 900,
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
    fill: { tipo: 'tom', passos: [12, 13, 14, 15], vol: 0.1 },
    tema: [
        [[0, 12, 3], [3, 12, 3], [6, 15, 2], [8, 19, 4], [12, 17, 2], [14, 15, 2]],
        [[0, 12, 6], [6, 8, 2], [8, 15, 6], [14, 17, 2]],
        [[0, 19, 3], [3, 19, 3], [6, 22, 2], [8, 19, 4], [12, 15, 4]],
        [[0, 17, 4], [4, 14, 4], [8, 10, 2], [10, 14, 2], [12, 17, 4]]
    ],
    ritmos: RITMOS_DIA, probMel: 1,
    v: { lead: 0.16, arp: 0.065, baixo: 0.18, pad: 0.03, kick: 0.2, snare: 0.1, hat: 0.035 }
};
const TRISTE = {   // 😢 saudade do acampamento: violoncelo lento e violão
    nome: 'saudade-do-acampamento', bpm: 62, raiz: 57, escala: MENOR, swing: 0,
    acordes: [ac(0, 0, 3, 7), ac(5, 0, 3, 7), ac(-4, 0, 4, 7), ac(-5, 0, 4, 7)],
    baixo: { 0: 0 }, baixoLen: 13,
    arp: [0, 3, 6, 8, 11, 14], arpTipo: 'violao', leadTipo: 'violoncelo', leadCorte: 1100, padCorte: 600,
    kick: [], snare: [], hat: [], shaker: [],
    tema: [
        [[0, 7, 6], [6, 8, 2], [8, 7, 4], [12, 3, 4]],
        [[0, 5, 8], [8, 8, 4], [12, 12, 4]],
        [[0, 12, 6], [6, 10, 2], [8, 8, 8]],
        [[0, 7, 4], [4, 2, 4], [8, -1, 8]]
    ],
    ritmos: RITMOS_CALMO, probMel: 1,
    v: { lead: 0.17, arp: 0.07, baixo: 0.15, pad: 0.05, kick: 0, snare: 0, hat: 0.02 }
};
const CALMA = {   // 🍃 lago de vidro: celesta e harpa, sem bateria
    nome: 'lago-de-vidro', bpm: 66, raiz: 53, escala: [0, 2, 4, 6, 7, 9, 11], swing: 0,
    acordes: [ac(0, 0, 4, 7, 11), ac(2, 0, 4, 7), ac(-3, 0, 3, 7, 10), ac(0, 0, 4, 7, 11)],
    baixo: { 0: 0, 10: 7 }, baixoLen: 7,
    arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'harpa', leadTipo: 'celesta', leadCorte: 2600, padCorte: 750,
    kick: [], snare: [], hat: [], shaker: [],
    tema: [
        [[0, 16, 6], [8, 19, 4], [12, 23, 4]],
        [[0, 21, 8], [8, 18, 8]],
        [[0, 19, 4], [4, 16, 4], [8, 12, 8]],
        [[0, 14, 4], [4, 11, 4], [8, 12, 8]]
    ],
    ritmos: RITMOS_CALMO, probMel: 1,
    v: { lead: 0.13, arp: 0.055, baixo: 0.14, pad: 0.055, kick: 0, snare: 0, hat: 0.02 }
};
// entram logo no começo do rodízio, intercaladas com as antigas
TRILHAS_DIA.splice(1, 0, FELIZ);
TRILHAS_DIA.splice(3, 0, AGITADA);
TRILHAS_DIA.splice(5, 0, CALMA);
TRILHAS_NOITE.splice(1, 0, TRISTE);
TRILHAS_NOITE.splice(3, 0, { ...CALMA, nome: 'reflexo-da-lua', bpm: 56, raiz: 50, leadTipo: 'sinoVidro' });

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

// ═════════════════════ COLETÂNEA NOVA ═════════════════════
// prog: um acorde por compasso, "semitom+tipo" (M, m, M7, m7, 7, sus, dim)
// tema: compassos separados por "|", cada nota "passo:semitom:duração" (semitom acima da raiz + 1 oitava)
// comp: 12 = compasso de valsa (3 tempos); o normal é 16
const TIPOS = { M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], sus: [0, 5, 7], dim: [0, 3, 6] };
const DORICO = [0, 2, 3, 5, 7, 9, 10], MIXO = [0, 2, 4, 5, 7, 9, 10], LIDIO = [0, 2, 4, 6, 7, 9, 11], PENTA = [0, 2, 4, 7, 9], PENTAm = [0, 3, 5, 7, 10];
function criar(nome, bpm, raiz, escala, prog, tema, o = {}) {
    return {
        nome, bpm, raiz, escala, swing: 0,
        acordes: prog.split(' ').map(x => { const [, r, q] = x.match(/^(-?\d+)(.+)$/); return { r: Number(r), q: TIPOS[q] }; }),
        tema: tema.split('|').map(c => c.trim().split(/\s+/).filter(Boolean).map(n => n.split(':').map(Number))),
        baixo: {}, baixoLen: 2, arp: [], arpTipo: 'harpa', leadTipo: 'flauta', leadCorte: 2200, padCorte: 800,
        kick: [], snare: [], hat: [], shaker: [], ritmos: RITMOS_CALMO, probMel: 1,
        ...o,
        v: { lead: 0.18, arp: 0.065, baixo: 0.18, pad: 0, kick: 0.17, snare: 0.08, hat: 0.03, ...(o.v || {}) }
    };
}
const COLCHEIAS = [0, 2, 4, 6, 8, 10, 12, 14], VALSA = [4, 8], ESPACADO = [0, 6, 12];

const NOVAS_DIA = [
    // ── duos (2 instrumentos) ──
    criar('violao-e-flauta', 84, 55, MAIOR, '0M 5M -3m 7M', '0:7:6 6:9:2 8:12:8 | 0:9:4 4:12:4 8:17:8 | 0:16:6 6:12:2 8:9:8 | 0:11:4 4:14:4 8:7:8',
        { arp: COLCHEIAS, arpTipo: 'violao', leadTipo: 'flautaPan', v: { arp: 0.09 } }),
    criar('kalimba-na-rede', 72, 60, PENTA, '0M -3m 0M 7sus', '0:16:3 3:14:3 6:12:6 | 0:9:4 6:12:2 8:16:8 | 0:19:3 3:16:3 6:14:6 | 0:14:4 4:9:4 8:7:8',
        { baixo: { 0: 0, 8: 7 }, baixoLen: 6, leadTipo: 'kalimba' }),
    // ── trios (3 instrumentos) ──
    criar('trilha-do-riacho', 92, 57, MAIOR, '0M 7M -3m 5M', '0:4:4 4:7:4 8:12:4 12:11:4 | 0:11:6 6:7:2 8:14:8 | 0:12:4 4:9:4 8:4:8 | 0:5:4 4:9:4 8:12:8',
        { arp: COLCHEIAS, arpTipo: 'harpa', leadTipo: 'ocarina', baixo: { 0: 0, 8: 0 }, baixoLen: 6 }),
    criar('feira-da-vila', 112, 62, MIXO, '0M -2M 5M 0M', '0:7:2 2:7:2 4:12:2 6:10:2 8:7:4 12:4:4 | 0:5:2 2:5:2 4:10:4 8:14:4 12:10:4 | 0:9:2 2:12:2 4:17:4 8:16:2 10:14:2 12:12:4 | 0:12:4 4:7:4 8:12:8',
        { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, arp: [2, 6, 10, 14], arpTipo: 'violao', leadTipo: 'marimba', swing: 0.2 }),
    criar('valsa-das-flores', 108, 60, MAIOR, '0M -3m 5M 7M 0M 5M 7M 0M', '0:16:8 8:19:4 | 0:21:8 8:16:4 | 0:17:4 4:21:4 8:24:4 | 0:23:8 8:19:4 | 0:16:4 4:19:4 8:24:4 | 0:21:8 8:17:4 | 0:19:4 4:14:4 8:11:4 | 0:12:12',
        { comp: 12, baixo: { 0: 0 }, baixoLen: 4, arp: VALSA, arpTipo: 'pizzicato', leadTipo: 'celesta', leadCorte: 2800 }),
    // ── arranjos completos ──
    criar('passeio-de-carroca', 100, 53, MAIOR, '0M 0M 5M 7M', '0:0:2 2:4:2 4:7:4 8:9:2 10:7:2 12:4:4 | 0:7:4 4:12:4 8:7:8 | 0:9:2 2:9:2 4:12:4 8:17:4 12:12:4 | 0:14:4 4:11:4 8:7:8',
        { swing: 0.28, baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, arp: [2, 6, 10, 14], arpTipo: 'pluck', leadTipo: 'ocarina', kick: [0, 8], hat: [4, 12], extra: [{ tipo: 'madeira', passos: [6, 14], vol: 0.04 }], v: { pad: 0.025 } }),
    criar('expedicao', 118, 50, DORICO, '0m 5M 0m -2M', '0:12:6 6:14:2 8:15:4 12:19:4 | 0:21:8 8:17:8 | 0:19:4 4:15:4 8:12:4 12:14:4 | 0:14:6 6:10:2 8:17:8',
        { baixo: { 0: 0, 3: 0, 6: 0, 8: 7, 11: 7, 14: 7 }, arp: COLCHEIAS, arpTipo: 'pizzicato', leadTipo: 'metais', leadCorte: 1900, kick: [0, 8], snare: [4, 12], extra: [{ tipo: 'tribal', passos: [6, 7, 14], vol: 0.05 }], v: { lead: 0.12, pad: 0.025 } }),
    criar('pipa-no-ceu', 128, 58, LIDIO, '0M 2M 0M 7M', '0:7:3 3:11:3 6:12:2 8:16:8 | 0:18:3 3:14:3 6:9:2 8:14:8 | 0:19:4 4:16:4 8:12:4 12:16:4 | 0:14:4 4:11:4 8:7:4 12:11:4',
        { baixo: { 0: 0, 6: 0, 8: 7, 14: 7 }, arp: [0, 3, 6, 8, 11, 14], arpTipo: 'marimba', leadTipo: 'flauta', kick: [0, 8, 10], snare: [4, 12], shaker: COLCHEIAS, v: { pad: 0.025 } }),
    criar('correria-no-mato', 140, 52, PENTAm, '0m 3M 5m -2M', '0:12:2 2:15:2 4:17:2 6:19:2 8:22:4 12:19:4 | 0:19:3 3:15:3 6:10:2 8:15:8 | 0:17:2 2:17:2 4:19:4 8:24:4 12:17:4 | 0:22:4 4:17:4 8:12:8',
        { baixo: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 0, 10: 0, 12: 12, 14: 7 }, baixoLen: 1.2, leadTipo: 'pluck', leadCorte: 2200, kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], extra: [{ tipo: 'bongo', passos: [3, 7, 11, 15], vol: 0.06 }], v: { lead: 0.16 } }),
    // ── lentas ──
    criar('nuvens-passando', 54, 55, MAIOR, '0M7 5M7 -3m7 5M7', '0:11:8 8:14:8 | 0:16:12 12:12:4 | 0:12:8 8:7:8 | 0:9:16',
        { arp: ESPACADO, arpTipo: 'celesta', leadTipo: 'flauta', baixo: { 0: 0 }, baixoLen: 14, v: { lead: 0.14 } }),
    criar('sesta-na-sombra', 60, 62, PENTA, '0M -3m -5sus 0M', '0:4:6 6:7:2 8:9:8 | 0:12:8 8:9:8 | 0:7:4 4:2:4 8:-3:8 | 0:0:16',
        { arp: [0, 4, 8, 12], arpTipo: 'violao', leadTipo: 'ocarina', v: { arp: 0.085 } })
];

const NOVAS_NOITE = [
    // ── duos ──
    criar('piano-de-estrelas', 58, 57, MENOR, '0m -4M 3M -2M', '0:12:6 6:15:2 8:19:8 | 0:20:8 8:15:8 | 0:19:4 4:15:4 8:10:8 | 0:14:8 8:10:8',
        { arp: [0, 4, 8, 12], arpTipo: 'harpa', leadTipo: 'celesta', leadCorte: 2400 }),
    criar('violoncelo-solitario', 50, 50, MENOR, '0m 5m -4M -5M', '0:7:8 8:12:8 | 0:8:12 12:5:4 | 0:3:8 8:8:8 | 0:7:8 8:2:8',
        { baixo: { 0: 0 }, baixoLen: 15, leadTipo: 'violoncelo', leadCorte: 1100 }),
    criar('caixinha-de-musica', 76, 64, MAIOR, '0M 7M -3m 5M', '0:16:4 4:12:4 8:7:4 | 0:14:4 4:11:4 8:7:4 | 0:12:4 4:9:4 8:16:4 | 0:17:4 4:16:4 8:12:4',
        { comp: 12, arp: VALSA, arpTipo: 'kalimba', leadTipo: 'sinoVidro', leadCorte: 3000, v: { lead: 0.13, arp: 0.055 } }),
    // ── trios ──
    criar('fogueira-baixa', 64, 52, MENOR, '0m -2M -4M -2M', '0:7:6 6:10:2 8:12:8 | 0:10:8 8:5:8 | 0:8:4 4:12:4 8:15:8 | 0:14:6 6:12:2 8:10:8',
        { arp: [0, 3, 6, 8, 11, 14], arpTipo: 'violao', leadTipo: 'ocarina', baixo: { 0: 0 }, baixoLen: 12, v: { arp: 0.08 } }),
    criar('luar-no-lago', 56, 53, LIDIO, '0M7 2M -3m7 0M7', '0:11:8 8:7:8 | 0:6:4 4:9:4 8:14:8 | 0:12:8 8:16:8 | 0:11:16',
        { arp: COLCHEIAS, arpTipo: 'harpa', leadTipo: 'flautaPan', v: { arp: 0.05, pad: 0.05 } }),
    criar('valsa-da-coruja', 84, 55, MENOR, '0m 5m 7M 0m', '0:12:6 6:15:2 8:19:4 | 0:17:8 8:20:4 | 0:19:4 4:14:4 8:11:4 | 0:12:12',
        { escala: [0, 2, 3, 5, 7, 8, 10, 11], comp: 12, baixo: { 0: 0 }, baixoLen: 4, arp: VALSA, arpTipo: 'pizzicato', leadTipo: 'violoncelo', leadCorte: 1200 }),
    // ── atmosféricas e tensas ──
    criar('bruma-lilas', 48, 48, DORICO, '0m7 5M 0m7 -2M', '0:10:16 | 0:9:8 8:5:8 | 0:7:12 12:3:4 | 0:5:16',
        { leadTipo: 'coro', leadCorte: 1100, arp: [6, 14], arpTipo: 'sino', v: { lead: 0.09, arp: 0.04, pad: 0.05 } }),
    criar('olhos-no-escuro', 88, 49, MENOR, '0m 0m -4M -5m', '4:7:4 12:8:4 | 0:7:6 8:3:8 | 4:8:4 12:12:4 | 0:10:8 8:7:8',
        { baixo: { 0: 0, 3: 0, 8: 0, 11: 0 }, arp: [2, 6, 10, 14], arpTipo: 'pizzicato', leadTipo: 'violoncelo', kick: [0, 10], kickTipo: 'kickSuave', extra: [{ tipo: 'clave', passos: [7], vol: 0.03 }], ritmos: RITMOS_NOITE, v: { pad: 0.035 } }),
    criar('vigia-da-cerca', 104, 54, PENTAm, '0m 0m 5m 3M', '0:12:4 6:10:2 8:7:8 | 0:5:2 2:7:2 4:12:8 | 0:17:4 6:15:2 8:12:8 | 0:15:4 4:10:4 8:7:8',
        { baixo: { 0: 0, 6: 0, 8: 0, 14: -2 }, leadTipo: 'ocarina', kick: [0, 8], kickTipo: 'taiko', shaker: [4, 12], extra: [{ tipo: 'tribal', passos: [3, 11, 14], vol: 0.05 }], v: { lead: 0.16, pad: 0.03, kick: 0.12 } }),
    criar('carta-pra-casa', 66, 58, MAIOR, '0M -1m -3m 5M 0M -5M 5M 7sus', '0:7:8 8:4:8 | 0:6:4 4:11:4 8:14:8 | 0:12:8 8:9:8 | 0:5:4 4:9:4 8:12:8 | 0:16:8 8:12:8 | 0:11:12 12:7:4 | 0:9:8 8:5:8 | 0:7:16',
        { arp: COLCHEIAS, arpTipo: 'violao', leadTipo: 'violoncelo', leadCorte: 1300, v: { arp: 0.075 } })
];

const NOVAS_CHUVA = [
    criar('gotas-na-folha', 68, 60, PENTA, '0M -3m 0M -5sus', '0:16:4 6:19:2 8:21:8 | 0:12:8 8:16:8 | 0:19:4 4:16:4 8:14:8 | 0:14:4 4:9:4 8:7:8',
        { arp: [0, 3, 6, 9, 12], arpTipo: 'marimba', leadTipo: 'celesta', v: { lead: 0.14, arp: 0.05 } }),
    criar('janela-embacada', 52, 56, MENOR, '0m -4M 5m 7m', '0:7:8 8:3:8 | 0:8:12 12:12:4 | 0:8:8 8:5:8 | 0:7:8 8:2:8',
        { leadTipo: 'violoncelo', arp: ESPACADO, arpTipo: 'harpa', leadCorte: 1000 })
];

const NOVAS_FRIO = [
    criar('primeira-neve', 62, 65, MAIOR, '0M7 -3m7 5M7 7sus', '0:11:8 8:7:8 | 0:12:8 8:4:8 | 0:9:4 4:12:4 8:16:8 | 0:14:16',
        { arp: [0, 4, 8, 12], arpTipo: 'cristal', leadTipo: 'celesta', v: { lead: 0.13, arp: 0.045 } }),
    criar('trenó', 106, 57, DORICO, '0m 5M -2M 0m', '0:12:2 2:12:2 4:15:4 8:19:8 | 0:21:4 4:17:4 8:14:8 | 0:17:4 4:14:4 8:10:8 | 0:12:16',
        { comp: 16, baixo: { 0: 0, 8: 7 }, baixoLen: 4, arp: COLCHEIAS, arpTipo: 'pizzicato', leadTipo: 'sinoGelo', shaker: COLCHEIAS, extra: [{ tipo: 'sininhos', passos: [0, 8], vol: 0.03 }], v: { lead: 0.13 } })
];

TRILHAS_DIA.push(...NOVAS_DIA);
TRILHAS_NOITE.push(...NOVAS_NOITE);
TRILHAS_CHUVA.push(...NOVAS_CHUVA);
TRILHAS_FRIO_DIA.push(NOVAS_FRIO[1]);
TRILHAS_FRIO_NOITE.push(NOVAS_FRIO[0]);

// 🔀 cada partida sorteia a ordem; todas as músicas da lista tocam antes de alguma repetir
const ordens = new Map();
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

// ═════════════════════ GRANDE COLETÂNEA: 45 TRILHAS ORQUESTRADAS ═════════════════════
// Cada uma soma: melodia + dobra (2º instrumento na melodia) + arpejo + camadas extras + baixo + pad + percussão.
// A 1ª passada é mais leve; na 2ª entram a dobra e a última camada, para a música crescer.
const P = (tipo, passos, vol) => ({ tipo, passos, vol });
const GROOVES = {
    nada:    { baixo: { 0: 0 }, baixoLen: 13 },
    sereno:  { baixo: { 0: 0, 8: 7 }, baixoLen: 6, extra: [P('madeira', [12], 0.025)] },
    passeio: { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 2, kick: [0, 8], hat: [4, 12], shaker: [2, 6, 10, 14], swing: 0.18 },
    danca:   { baixo: { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 14: 7 }, baixoLen: 1.8, kick: [0, 6, 8], snare: [4, 12], shaker: [1, 3, 5, 7, 9, 11, 13, 15], extra: [P('pandeiro', [2, 10, 14], 0.035)] },
    marcha:  { baixo: { 0: 0, 4: 0, 8: 7, 12: 7 }, baixoLen: 2.5, kick: [0, 8], snare: [4, 12, 14], extra: [P('tom', [7], 0.05)] },
    tribal:  { baixo: { 0: 0, 3: 0, 6: 0, 10: 7, 12: 0 }, baixoLen: 2, kick: [0, 10], kickTipo: 'kickSuave', shaker: [2, 6, 10, 14], extra: [P('tribal', [3, 6, 11], 0.06), P('conga', [8, 14, 15], 0.05)] },
    rio:     { baixo: { 0: 0, 6: 7, 8: 12 }, baixoLen: 4, shaker: [2, 6, 10, 14], extra: [P('bongo', [4, 11, 12], 0.045)], swing: 0.12 },
    valsa:   { comp: 12, baixo: { 0: 0 }, baixoLen: 4, extra: [P('madeira', [4, 8], 0.03)] },
    epico:   { baixo: { 0: 0, 2: 0, 6: 0, 8: 0, 10: 0, 14: 7 }, baixoLen: 1.8, kick: [0, 3, 8, 11], kickTipo: 'taiko', snare: [4, 12], extra: [P('tribal', [6, 7, 14], 0.07)], fill: P('tom', [12, 13, 14, 15], 0.1) },
    neve:    { baixo: { 0: 0, 10: 7 }, baixoLen: 7, extra: [P('sininhos', [0], 0.025), P('neve', [4, 12], 0.03)] },
    pulso:   { baixo: { 0: 0, 3: 0, 8: 0, 11: 1 }, baixoLen: 3, kick: [0, 2, 8, 10], kickTipo: 'kickSuave', extra: [P('sinoGrave', [0], 0.03)] }
};
const ARPS = { col: COLCHEIAS, valsa: VALSA, esp: ESPACADO, sinc: [0, 3, 6, 10, 12], contra: [2, 6, 10, 14], quatro: [0, 4, 8, 12], nao: [] };
// camada: "instrumento passos grau(0-2) oitava(semitons) duração volume"
const camada = txt => { const [tipo, passos, grau, oit, len, vol] = txt.split(' '); return { tipo, passos: passos.split(',').map(Number), grau: +grau, oit: +oit, len: +len, vol: +vol }; };
function faixa(nome, bpm, raiz, escala, prog, groove, lead, dobra, arp, camadas, tema, o = {}) {
    const [arpTipo, padrao] = arp.split(' ');
    const [dTipo, dOit, dVol] = dobra.split(' ');
    return criar(nome, bpm, raiz, escala, prog, tema, {
        ...GROOVES[groove], leadTipo: lead, arpTipo, arp: ARPS[padrao],
        dobra: { tipo: dTipo, oit: +dOit, vol: +dVol }, camadas: camadas.map(camada),
        ...o, v: { lead: 0.15, arp: 0.05, baixo: 0.16, pad: 0.028, kick: 0.15, snare: 0.07, hat: 0.028, ...(o.v || {}) }
    });
}
const HARM = [0, 2, 3, 5, 7, 8, 11], FRIGIO = [0, 1, 3, 5, 7, 8, 10], FRIGIO_DOM = [0, 1, 4, 5, 7, 8, 10], LOCRIO = [0, 1, 3, 5, 6, 8, 10];

// 🌞 DIA — FLORESTA CLÁSSICA & EXPLORAÇÃO (10)
const DIA_CLASSICAS = [
    faixa('abertura-da-floresta', 96, 60, MAIOR, '0M 7M -3m 5M', 'sereno', 'flauta', 'violoncelo -12 0.4', 'harpa col', ['pizzicato 0,8 0 12 2 0.05', 'celesta 12 2 24 4 0.035'],
        '0:7:4 4:12:4 8:16:8 | 0:14:6 6:11:2 8:7:8 | 0:12:4 4:16:4 8:21:8 | 0:17:4 4:21:4 8:12:8'),
    faixa('minueto-dos-cervos', 112, 55, MAIOR, '0M 5M 7M 0M', 'valsa', 'flautaPan', 'celesta 12 0.35', 'pizzicato valsa', ['violoncelo 0 0 0 11 0.05', 'harpa 6,10 1 24 2 0.035'],
        '0:12:4 4:16:2 6:14:2 8:12:4 | 0:17:4 4:21:4 8:17:4 | 0:19:4 4:14:2 6:11:2 8:7:4 | 0:12:8 8:16:4'),
    faixa('desbravadores', 116, 53, MIXO, '0M -2M 5M 0M', 'marcha', 'metais', 'flauta 12 0.45', 'pluck contra', ['violoncelo 0,8 0 0 7 0.045', 'marimba 2,10 2 24 2 0.04'],
        '0:7:3 3:7:1 4:12:4 8:16:6 14:14:2 | 0:14:4 4:10:4 8:5:8 | 0:9:3 3:12:1 4:17:4 8:21:8 | 0:19:4 4:16:4 8:12:8', { v: { lead: 0.11 } }),
    faixa('orvalho-da-manha', 80, 62, LIDIO, '0M7 2M 0M7 -3m7', 'sereno', 'celesta', 'flauta -12 0.5', 'harpa col', ['sinoVidro 6 2 24 6 0.025', 'violoncelo 0 0 0 15 0.04'],
        '0:11:6 6:16:2 8:19:8 | 0:18:8 8:14:4 12:9:4 | 0:16:4 4:11:4 8:7:8 | 0:12:6 6:16:2 8:9:8'),
    faixa('mapa-novo', 124, 57, MAIOR, '0M 5M -3m 7M', 'passeio', 'ocarina', 'marimba 0 0.5', 'violao col', ['pizzicato 4,12 1 12 2 0.045', 'sino 0 2 24 8 0.025'],
        '0:4:2 2:7:2 4:12:4 8:11:2 10:9:2 12:7:4 | 0:9:4 4:12:4 8:17:8 | 0:16:2 2:12:2 4:9:4 8:12:4 12:16:4 | 0:14:6 6:11:2 8:7:8'),
    faixa('trote-na-relva', 132, 50, MAIOR, '0M 0M 5M 7M', 'danca', 'marimba', 'flautaPan 0 0.55', 'pluck sinc', ['kalimba 2,6,10,14 2 24 2 0.035', 'metais 0 0 12 6 0.025'],
        '0:12:2 2:12:2 4:16:2 6:19:2 8:16:4 12:12:4 | 0:14:2 2:16:2 4:19:4 8:23:4 12:19:4 | 0:21:4 4:17:4 8:12:2 10:17:2 12:21:4 | 0:19:4 4:14:4 8:11:2 10:14:2 12:19:4'),
    faixa('canone-das-arvores', 72, 62, MAIOR, '0M 7M -3m -8m 5M 0M 5M 7M', 'nada', 'violoncelo', 'flauta 12 0.55', 'violao col', ['harpa 4,12 2 12 4 0.04', 'celesta 8 1 24 8 0.025'],
        '0:16:8 8:12:8 | 0:14:8 8:11:8 | 0:12:8 8:9:8 | 0:11:8 8:7:8 | 0:9:8 8:5:8 | 0:7:8 8:4:8 | 0:9:8 8:12:8 | 0:14:8 8:11:8'),
    faixa('clareira-dourada', 90, 58, MAIOR, '0M -3m 2m 7M', 'passeio', 'flauta', 'ocarina -12 0.4', 'kalimba sinc', ['violoncelo 0 1 0 14 0.04', 'sinoVidro 10 2 24 4 0.025'],
        '0:19:6 6:16:2 8:12:8 | 0:21:4 4:16:4 8:12:4 12:9:4 | 0:17:6 6:14:2 8:9:8 | 0:11:4 4:14:4 8:19:8'),
    faixa('gaita-do-viajante', 104, 55, DORICO, '0m 5M 0m 7m', 'rio', 'ocarina', 'violoncelo -12 0.35', 'violao col', ['marimba 6,14 2 12 2 0.04', 'flautaPan 8 1 24 8 0.025'],
        '0:7:4 4:10:2 6:12:2 8:15:8 | 0:17:4 4:14:4 8:9:8 | 0:15:2 2:14:2 4:12:4 8:7:8 | 0:14:4 4:10:4 8:7:8'),
    faixa('hino-do-meio-dia', 108, 48, MAIOR, '0M 5M 7M -3m 5M 0M 7sus 7M', 'marcha', 'metais', 'coro 0 0.45', 'harpa col', ['violoncelo 0,8 0 12 7 0.045', 'sino 0 0 36 10 0.025'],
        '0:12:6 6:14:2 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:14:4 4:19:4 8:23:8 | 0:21:8 8:16:8 | 0:17:4 4:21:4 8:24:8 | 0:19:8 8:16:8 | 0:19:8 8:12:8 | 0:14:8 8:11:8', { v: { lead: 0.1, pad: 0.025 } })
];

// 🍂🌲 SUB-BIOMAS: BOSQUE OUTONAL (4) & MATA PROFUNDA (4)
const OUTONO_DIA = [
    faixa('folhas-de-cobre', 86, 57, DORICO, '0m -2M 3M 5M', 'sereno', 'violoncelo', 'ocarina 12 0.45', 'violao col', ['marimba 6,14 2 12 2 0.04', 'harpa 12 1 24 4 0.03'],
        '0:7:6 6:9:2 8:12:8 | 0:10:8 8:5:8 | 0:7:4 4:10:4 8:15:8 | 0:14:6 6:12:2 8:9:8'),
    faixa('colheita-de-outono', 102, 53, MIXO, '0M 5M -2M 0M', 'valsa', 'ocarina', 'violoncelo -12 0.4', 'violao valsa', ['pizzicato 2,10 2 12 2 0.04', 'kalimba 6 1 24 4 0.03'],
        '0:7:4 4:12:4 8:16:4 | 0:17:8 8:12:4 | 0:14:4 4:10:4 8:5:4 | 0:12:12')
];
const OUTONO_NOITE = [
    faixa('vento-nas-folhas-secas', 62, 52, MENOR, '0m 5m -4M -2M', 'nada', 'flautaPan', 'violoncelo -12 0.45', 'harpa sinc', ['kalimba 8 2 24 4 0.025', 'sino 0 0 24 12 0.02'],
        '0:12:8 8:7:8 | 0:8:8 8:5:4 12:12:4 | 0:15:8 8:8:8 | 0:10:12 12:14:4'),
    faixa('lanterna-de-abobora', 78, 50, HARM, '0m 5m 7M 0m', 'valsa', 'celesta', 'violoncelo -12 0.4', 'pizzicato valsa', ['ocarina 0 2 12 10 0.025', 'sinoVidro 10 1 24 2 0.02'],
        '0:12:4 4:15:4 8:19:4 | 0:20:6 6:17:2 8:12:4 | 0:11:4 4:14:4 8:19:4 | 0:12:12')
];
const MATA_DIA = [
    faixa('coracao-da-mata', 94, 50, PENTAm, '0m 0m 3M -2M', 'tribal', 'flautaPan', 'marimba -12 0.5', 'kalimba col', ['ocarina 8 2 12 6 0.03', 'violoncelo 0 0 0 14 0.04'],
        '0:12:3 3:15:3 6:17:2 8:19:8 | 4:22:4 8:19:4 12:15:4 | 0:15:3 3:19:3 6:22:2 8:19:8 | 0:17:6 6:15:2 8:10:8'),
    faixa('cipos-e-sombras', 110, 47, DORICO, '0m 5M 0m -2M', 'tribal', 'marimba', 'ocarina 0 0.5', 'pizzicato sinc', ['flautaPan 12 2 24 4 0.03', 'violoncelo 0,8 0 0 6 0.04'],
        '0:12:2 3:15:2 6:12:2 8:19:4 12:17:4 | 0:21:3 3:17:3 6:14:2 8:9:8 | 0:15:2 3:14:2 6:12:2 8:7:8 | 0:10:3 3:14:3 6:17:2 8:14:8')
];
const MATA_NOITE = [
    faixa('raizes-antigas', 56, 45, FRIGIO, '0m 1M 0m -2m', 'tribal', 'violoncelo', 'coro 12 0.3', 'kalimba esp', ['flautaPan 8 2 24 8 0.025', 'sinoGelo 14 0 36 2 0.012'],
        '0:12:8 8:15:8 | 0:13:12 12:8:4 | 0:7:8 8:12:8 | 0:10:8 8:5:8', { v: { pad: 0.04 } }),
    faixa('olhar-da-onca', 84, 48, MENOR, '0m -4M 5m 7m', 'tribal', 'ocarina', 'violoncelo -12 0.5', 'pizzicato contra', ['marimba 3,11 1 12 2 0.035', 'stab 0 0 12 3 0.02'],
        '4:7:4 8:12:6 14:10:2 | 0:8:8 8:15:8 | 4:12:4 8:8:6 14:5:2 | 0:14:6 6:10:2 8:7:8')
];

// 🏞️🎣⛰️ RIOS GRANDES, PESCA & MONTANHAS (7)
const RIOS = [
    faixa('correnteza', 100, 55, MAIOR, '0M 5M 0M 7M', 'rio', 'flauta', 'marimba 0 0.4', 'harpa col', ['kalimba 1,5,9,13 2 24 2 0.025', 'violoncelo 0 0 0 14 0.04'],
        '0:12:4 4:14:2 6:16:2 8:19:8 | 0:21:4 4:19:2 6:17:2 8:12:8 | 0:16:4 4:12:2 6:7:2 8:12:8 | 0:14:4 4:19:4 8:11:8'),
    faixa('ponte-sobre-as-aguas', 76, 60, LIDIO, '0M7 2M -3m7 2M', 'sereno', 'ocarina', 'celesta 12 0.35', 'harpa col', ['sinoVidro 4,12 2 24 3 0.022', 'violoncelo 0 1 0 15 0.04'],
        '0:7:8 8:11:8 | 0:14:6 6:18:2 8:14:8 | 0:16:8 8:12:4 12:9:4 | 0:6:8 8:9:8'),
    faixa('isca-paciente', 66, 57, PENTA, '0M -3m 0M -5sus', 'rio', 'kalimba', 'flautaPan -12 0.35', 'violao quatro', ['marimba 6,14 2 12 2 0.03', 'celesta 10 1 24 4 0.022'],
        '0:16:4 6:14:2 8:12:8 | 0:9:6 6:12:2 8:16:8 | 4:19:4 8:16:4 12:14:4 | 0:14:6 6:9:2 8:7:8'),
    faixa('tarde-de-pescaria', 92, 53, MAIOR, '0M -3m 5M 7M', 'passeio', 'violao', 'ocarina 0 0.45', 'pluck contra', ['marimba 0,10 2 24 2 0.03', 'violoncelo 0 0 12 12 0.03'],
        '0:7:3 3:9:3 6:12:2 8:16:8 | 0:12:4 4:9:4 8:4:8 | 0:5:3 3:9:3 6:12:2 8:17:8 | 0:14:4 4:11:4 8:7:8', { v: { lead: 0.17 } })
];
const MONTANHAS = [
    faixa('pico-nevoento', 64, 50, MIXO, '0M -2M 5M 0M', 'nada', 'metais', 'coro 12 0.35', 'harpa esp', ['violoncelo 0 0 0 15 0.045', 'sino 8 2 24 8 0.025'],
        '0:7:12 12:12:4 | 0:14:8 8:10:8 | 0:12:8 8:17:8 | 0:16:8 8:12:8', { v: { lead: 0.09, pad: 0.035 } }),
    faixa('trilha-das-aguias', 112, 52, LIDIO, '0M 2M 7M 0M', 'marcha', 'flauta', 'metais -12 0.35', 'pizzicato col', ['violoncelo 0,8 0 0 6 0.04', 'sino 0 2 24 6 0.025'],
        '0:12:6 6:19:2 8:16:4 12:19:4 | 0:18:8 8:21:4 12:18:4 | 0:19:4 4:23:4 8:26:8 | 0:24:6 6:19:2 8:12:8'),
    faixa('eco-no-desfiladeiro', 70, 47, DORICO, '0m 3M 5M 0m', 'sereno', 'flautaPan', 'ocarina 0 0.3', 'sino esp', ['coro 0 0 12 14 0.025', 'violoncelo 8 2 0 8 0.035'],
        '0:12:6 8:12:2 12:19:4 | 0:15:6 8:15:2 12:10:4 | 0:17:6 8:17:2 12:21:4 | 0:19:8 8:12:8')
];

// 🌙🌧️ NOITE, CLIMAS & SOBREVIVÊNCIA (12)
const NOITES = [
    faixa('constelacoes', 58, 57, LIDIO, '0M7 2M 0M7 -3m7', 'nada', 'celesta', 'flautaPan -12 0.35', 'harpa col', ['sinoVidro 6,14 2 24 4 0.02', 'violoncelo 0 0 0 15 0.04'],
        '0:11:8 8:19:8 | 0:18:12 12:14:4 | 0:16:8 8:23:8 | 0:21:8 8:16:8'),
    faixa('turno-de-guarda', 92, 50, MENOR, '0m -4M -2M 0m', 'marcha', 'violoncelo', 'ocarina 12 0.4', 'pizzicato col', ['metais 0 0 12 6 0.022', 'sino 12 2 24 4 0.02'],
        '0:12:4 4:12:2 6:14:2 8:15:8 | 0:20:6 6:19:2 8:15:8 | 0:17:4 4:14:4 8:10:8 | 0:12:8 8:7:8'),
    faixa('brasas-e-historias', 68, 55, MAIOR, '0M 5M -3m 7M', 'sereno', 'ocarina', 'violoncelo -12 0.45', 'violao col', ['kalimba 12 2 24 4 0.03', 'celesta 6 1 24 4 0.02'],
        '0:4:6 6:7:2 8:12:8 | 0:9:6 6:12:2 8:17:8 | 0:16:6 6:12:2 8:9:8 | 0:11:8 8:7:8'),
    faixa('passos-no-breu', 82, 47, HARM, '0m 0m 5m 7M', 'pulso', 'violoncelo', 'coro 12 0.3', 'pizzicato sinc', ['celesta 14 2 24 2 0.025', 'flautaPan 8 1 12 8 0.022'],
        '4:7:4 8:8:8 | 0:7:4 4:3:4 8:0:8 | 4:8:4 8:12:8 | 0:11:12 12:7:4'),
    faixa('amanha-a-gente-ve', 74, 53, MAIOR, '0M -1m -3m -5M 5M 0M 2m 7sus', 'sereno', 'flauta', 'violoncelo -12 0.45', 'violao col', ['harpa 8 2 24 8 0.025', 'celesta 12 0 24 4 0.022'],
        '0:7:8 8:12:8 | 0:11:8 8:6:8 | 0:9:8 8:12:8 | 0:7:12 12:2:4 | 0:9:8 8:17:8 | 0:16:8 8:12:8 | 0:14:8 8:9:8 | 0:12:8 8:14:8')
];
const CHUVAS = [
    faixa('telhado-de-zinco', 78, 58, MAIOR, '0M7 -3m7 2m7 77', 'sereno', 'celesta', 'ocarina -12 0.4', 'marimba sinc', ['harpa 2,10 2 24 3 0.025', 'violoncelo 0 0 0 14 0.035'],
        '0:11:6 6:12:2 8:16:8 | 0:12:8 8:7:8 | 0:9:4 4:12:4 8:17:8 | 0:14:6 6:11:2 8:17:8'),
    faixa('poca-dagua', 98, 53, PENTA, '0M 0M -3m -5sus', 'rio', 'marimba', 'flautaPan 0 0.4', 'pizzicato col', ['kalimba 3,11 2 24 2 0.03', 'celesta 8 1 24 6 0.02'],
        '0:16:2 3:14:2 6:12:2 8:19:8 | 0:21:4 4:19:4 8:16:8 | 0:12:2 3:16:2 6:19:2 8:21:8 | 0:19:4 4:14:4 8:9:8'),
    faixa('saudade-molhada', 56, 52, MENOR, '0m 5m -2M 3M', 'nada', 'violoncelo', 'flauta 12 0.35', 'harpa col', ['sino 8 2 24 8 0.018', 'violao 0,8 0 12 6 0.035'],
        '0:15:8 8:12:8 | 0:17:12 12:8:4 | 0:14:8 8:10:8 | 0:15:8 8:7:8')
];
const TEMPESTADES = [
    faixa('ceu-partido', 108, 45, MENOR, '0m -4M -2M 7M', 'epico', 'metais', 'violoncelo -12 0.45', 'pizzicato col', ['coro 0 0 12 14 0.025', 'sino 0 2 24 8 0.02'],
        '0:12:6 6:15:2 8:19:8 | 0:20:6 6:15:2 8:12:8 | 0:17:4 4:14:4 8:22:8 | 0:19:8 8:14:8', { escala: HARM.concat(10), v: { lead: 0.1 } }),
    faixa('abrigo-contra-o-vento', 66, 48, DORICO, '0m 5M -2M 0m', 'pulso', 'violoncelo', 'ocarina 12 0.35', 'violao col', ['coro 8 2 12 8 0.022', 'celesta 12 1 24 4 0.02'],
        '0:7:8 8:12:8 | 0:9:8 8:5:8 | 0:10:8 8:14:8 | 0:12:12 12:7:4')
];
const NEVASCAS = [
    faixa('branco-sem-fim', 54, 49, MENOR, '0m -4M 3M -2M', 'neve', 'flautaPan', 'violoncelo -12 0.45', 'cristal esp', ['padGelo 0 0 12 15 0.025', 'sinoGelo 8 2 24 6 0.015'],
        '0:12:12 12:14:4 | 0:15:8 8:8:8 | 0:10:8 8:15:8 | 0:14:16'),
    faixa('marcha-na-nevasca', 90, 52, HARM, '0m 5m 7M 0m', 'marcha', 'violoncelo', 'sinoGelo 12 0.2', 'pizzicato col', ['padGelo 0 0 12 14 0.02', 'cristal 14 2 24 2 0.025'],
        '0:12:4 4:15:4 8:19:8 | 0:20:4 4:17:4 8:12:8 | 0:11:4 4:14:4 8:19:8 | 0:15:6 6:14:2 8:12:8')
];

// 🩸 LUA DE SANGUE (3)
const SANGUES = [
    faixa('mare-vermelha', 96, 45, FRIGIO, '0m 1M 0m -2m', 'epico', 'violoncelo', 'coro 12 0.35', 'sino sinc', ['metais 0 0 12 5 0.025', 'stab 8 2 12 3 0.025'],
        '0:12:6 6:13:2 8:12:8 | 0:13:4 4:17:4 8:20:8 | 0:19:6 6:15:2 8:12:8 | 0:10:4 4:13:4 8:17:8'),
    faixa('lobos-escarlates', 118, 43, FRIGIO_DOM, '0M 1M -2m 0M', 'epico', 'metais', 'violoncelo -12 0.45', 'pizzicato col', ['coro 0 1 12 12 0.022', 'sinoVidro 6,14 2 24 2 0.018'],
        '0:12:2 2:13:2 4:16:4 8:19:4 12:16:4 | 0:17:4 4:20:4 8:13:8 | 0:17:2 2:13:2 4:10:4 8:17:8 | 0:16:6 6:13:2 8:12:8', { v: { lead: 0.1 } }),
    faixa('ritual-escarlate', 72, 41, LOCRIO, '0dim 1M 0dim 6M', 'pulso', 'coro', 'violoncelo -12 0.6', 'violoncelo sinc', ['sino 4,12 2 24 3 0.025', 'metais 0 0 12 8 0.018'],
        '0:12:8 8:15:8 | 0:13:12 12:17:4 | 0:18:8 8:15:8 | 0:18:8 8:13:8', { v: { lead: 0.09, pad: 0.04 } })
];
SANGUES.forEach(c => { c.sangue = true; });

// ❄️ FRIO (3)
const FRIOS_DIA = [
    faixa('espelho-de-gelo', 88, 62, MAIOR, '0M -3m 5M 7M', 'neve', 'celesta', 'flauta -12 0.45', 'cristal col', ['pizzicato 0,8 0 0 2 0.045', 'sinoGelo 12 2 24 4 0.015'],
        '0:16:4 4:12:4 8:7:8 | 0:9:4 4:12:4 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:14:4 4:11:4 8:7:8')
];
const FRIOS_NOITE = [
    faixa('ceu-de-aurora', 60, 57, LIDIO, '0M7 2M -3m7 0M7', 'neve', 'sinoGelo', 'coro 0 0.5', 'harpa col', ['padGelo 0 1 12 15 0.022', 'cristal 6,14 2 24 4 0.02'],
        '0:11:8 8:16:8 | 0:18:8 8:21:8 | 0:19:12 12:16:4 | 0:11:16', { v: { lead: 0.11 } }),
    faixa('cabana-sob-a-neve', 72, 55, MAIOR, '0M 5M 2m 7sus', 'valsa', 'ocarina', 'celesta 12 0.35', 'violao valsa', ['violoncelo 0 0 0 11 0.04', 'cristal 10 2 24 2 0.02'],
        '0:7:4 4:12:4 8:16:4 | 0:17:8 8:12:4 | 0:14:4 4:9:4 8:5:4 | 0:12:8 8:14:4')
];

// 🏁 FINAIS (2): vitória sobre a Lua de Sangue e a tela de morte
const FINAL_VITORIA = faixa('amanhecer-dos-sobreviventes', 84, 50, MAIOR, '0M 7M -3m 5M 0M 5M 7sus 0M', 'marcha', 'metais', 'flauta 12 0.5', 'harpa col', ['coro 0 0 12 14 0.028', 'sino 0 2 24 10 0.025', 'violoncelo 8 1 0 8 0.04'],
    '0:7:4 4:12:4 8:16:8 | 0:19:6 6:14:2 8:11:8 | 0:12:4 4:16:4 8:21:8 | 0:17:8 8:21:8 | 0:19:4 4:24:4 8:28:8 | 0:29:6 6:24:2 8:21:8 | 0:19:8 8:14:8 | 0:12:16', { v: { lead: 0.11 } });
const FINAL_DESPEDIDA = faixa('ultima-fogueira', 58, 57, MENOR, '0m -4M 3M -2M 5m 0m -5M 0m', 'nada', 'violoncelo', 'flautaPan 12 0.3', 'violao col', ['harpa 8 2 24 8 0.022', 'coro 0 0 12 15 0.018'],
    '0:7:8 8:12:8 | 0:15:8 8:12:8 | 0:10:8 8:7:8 | 0:5:8 8:10:8 | 0:8:8 8:5:8 | 0:7:8 8:3:8 | 0:2:8 8:-1:8 | 0:0:16');

TRILHAS_DIA.push(...DIA_CLASSICAS);
TRILHAS_NOITE.push(...NOITES);
TRILHAS_CHUVA.push(...CHUVAS);
TRILHAS_TEMPESTADE.push(...TEMPESTADES);
TRILHAS_NEVASCA.push(...NEVASCAS);
TRILHAS_FRIO_DIA.push(...FRIOS_DIA);
TRILHAS_FRIO_NOITE.push(...FRIOS_NOITE);
TRILHAS_SANGUE.push(...SANGUES);

// ═════════════════════ VOLTA AO MUNDO: +50 TRILHAS DE ESTILOS DIFERENTES ═════════════════════
// comp: 12 = valsa ou compasso composto (jiga, blues); 20 = cinco tempos
Object.assign(GROOVES, {
    baiao:    { baixo: { 0: 0, 3: 0, 6: 7, 8: 0, 11: 0, 14: 7 }, baixoLen: 2, kick: [0, 3, 8, 11], shaker: [0, 2, 4, 6, 8, 10, 12, 14], extra: [P('guizo', [6, 14], 0.04), P('clap', [4, 12], 0.025)] },
    samba:    { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 3, kick: [4, 12], shaker: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], extra: [P('pandeiro', [0, 3, 7, 10], 0.045), P('clave', [2, 5, 8, 11, 14], 0.022)], swing: 0.14 },
    bossa:    { baixo: { 0: 0, 6: 7, 8: 7, 14: 0 }, baixoLen: 3.5, shaker: [0, 2, 4, 6, 8, 10, 12, 14], extra: [P('clave', [0, 3, 6, 10, 12], 0.025)] },
    maracatu: { baixo: { 0: 0, 7: 0, 10: 7 }, baixoLen: 3, kick: [0, 3, 7, 10, 12], kickTipo: 'taiko', snare: [2, 6, 14, 15], extra: [P('bigorna', [0, 4, 8, 12], 0.025)] },
    frevo:    { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 2, kick: [0, 8], snare: [2, 6, 7, 10, 14, 15], hat: [4, 12] },
    tango:    { baixo: { 0: 0, 4: 0, 8: 7, 12: 0, 14: 7 }, baixoLen: 1.5, kick: [0, 4, 8, 12], kickTipo: 'kickSuave', snare: [14, 15] },
    flamenco: { baixo: { 0: 0, 6: 0, 10: 7 }, baixoLen: 3, extra: [P('clap', [3, 6, 8, 10], 0.05), P('clave', [0, 12], 0.035), P('conga', [14, 15], 0.045)] },
    jiga:     { comp: 12, baixo: { 0: 0, 6: 7 }, baixoLen: 4, kick: [0, 6], extra: [P('pandeiro', [3, 9], 0.045), P('madeira', [2, 5, 8, 11], 0.025)] },
    blues:    { comp: 12, baixo: { 0: 0, 3: 4, 6: 7, 9: 9 }, baixoLen: 2.4, kick: [0, 6], snare: [3, 9], hat: [0, 2, 3, 5, 6, 8, 9, 11] },
    reggae:   { baixo: { 0: 0, 3: 0, 10: 7, 12: 4 }, baixoLen: 2.5, kick: [8], extra: [P('madeira', [4, 8, 12], 0.04), P('hat', [2, 6, 10, 14], 0.03)], swing: 0.2 },
    deserto:  { baixo: { 0: 0, 8: 0 }, baixoLen: 6, kick: [0, 8], kickTipo: 'kickSuave', extra: [P('bongo', [3, 6, 10, 11], 0.055), P('pandeiro', [14], 0.04)] },
    andes:    { baixo: { 0: 0, 4: 7, 8: 0, 12: 7 }, baixoLen: 3, kick: [0, 8], kickTipo: 'kickSuave', shaker: [2, 3, 6, 7, 10, 11, 14, 15] },
    faroeste: { baixo: { 0: 0, 8: 7 }, baixoLen: 2, extra: [P('madeira', [0, 3, 4, 8, 11, 12], 0.035), P('bongo', [6, 14], 0.03)] },
    cinco:    { comp: 20, baixo: { 0: 0, 6: 7, 12: 0, 16: 7 }, baixoLen: 3.5, kick: [0, 12], snare: [6, 16], shaker: [2, 4, 8, 10, 14, 18] },
    forja:    { baixo: { 0: 0, 4: 0, 8: 0, 12: 7 }, baixoLen: 2, kick: [0, 8], kickTipo: 'taiko', extra: [P('bigorna', [4, 10, 12], 0.05), P('tom', [14], 0.06)] },
    acao:     { baixo: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 0, 10: 0, 12: 12, 14: 10 }, baixoLen: 1.2, kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 5, 9, 13] },
    quebrado: { baixo: { 0: 0, 3: 0, 7: 10, 10: 7, 13: 0 }, baixoLen: 1.8, kick: [0, 7, 10], snare: [4, 13], hat: [0, 2, 6, 8, 11, 14] },
    ninar:    { comp: 12, baixo: { 0: 0 }, baixoLen: 10 }
});
const JIGA = [0, 2, 3, 5, 6, 8, 9, 11], ARABE = [0, 1, 4, 5, 7, 8, 11], JAPAO = [0, 1, 5, 7, 8], BLUES = [0, 3, 4, 5, 6, 7, 10], CIGANA = [0, 2, 3, 6, 7, 8, 11], INTEIROS = [0, 2, 4, 6, 8, 10];
TIPOS.aug = [0, 4, 8];
Object.assign(ARPS, { jiga: JIGA, tres: [0, 3, 6, 9], reg: [2, 6, 10, 14], cinco: [0, 4, 6, 10, 12, 16], baiao: [2, 6, 7, 10, 14, 15], todos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] });

// 🇧🇷 RITMOS BRASILEIROS (10)
const BRASIL = [
    faixa('baiao-da-estrada', 108, 55, MIXO, '0M 0M 5M 0M', 'baiao', 'flautaPan', 'ocarina 0 0.4', 'violao baiao', ['triangle 2,10 2 24 1 0.015', 'pizzicato 4,12 1 12 2 0.04'],
        '0:7:2 2:10:2 4:12:2 6:10:2 8:7:3 11:4:5 | 0:7:2 2:10:2 4:12:4 8:16:2 10:14:2 12:12:4 | 0:9:2 2:12:2 4:17:3 7:16:1 8:14:2 10:12:2 12:9:4 | 0:10:3 3:7:3 6:4:2 8:0:8'),
    faixa('xote-da-colheita', 82, 53, MAIOR, '0M 5M 7M 0M', 'baiao', 'ocarina', 'violoncelo -12 0.3', 'violao contra', ['marimba 6,14 2 24 2 0.025', 'flauta 8 1 12 8 0.02'],
        '0:12:6 6:16:2 8:19:4 12:16:4 | 0:17:3 3:21:3 6:17:2 8:12:8 | 0:14:6 6:19:2 8:23:4 12:19:4 | 0:16:4 4:14:4 8:12:8', { swing: 0.22 }),
    faixa('samba-do-riacho', 98, 50, MAIOR, '0M -3m7 2m7 77', 'samba', 'flauta', 'marimba 0 0.35', 'violao sinc', ['kalimba 7,15 2 24 1 0.025', 'violoncelo 0 0 0 7 0.025'],
        '2:16:1 3:19:3 6:16:2 8:12:2 11:14:3 14:16:2 | 2:12:1 3:16:3 6:19:4 11:16:5 | 2:17:1 3:14:3 6:9:2 8:14:2 11:17:3 14:21:2 | 0:19:3 3:17:3 6:14:4 11:11:5'),
    faixa('bossa-do-entardecer', 76, 53, MAIOR, '0M7 2m7 77 0M7', 'bossa', 'flautaPan', 'celesta 12 0.25', 'violao sinc', ['violoncelo 0 1 0 14 0.03', 'harpa 12 2 24 4 0.02'],
        '3:11:3 6:12:4 10:11:6 | 3:9:3 6:12:4 10:17:6 | 3:17:3 6:14:4 10:11:6 | 0:16:6 6:12:2 8:7:8'),
    faixa('chorinho-ligeiro', 112, 57, MENOR, '0m 5m 77 0m', 'samba', 'flauta', 'violao -12 0.35', 'pluck contra', ['marimba 0,8 2 12 2 0.03', 'pizzicato 12 1 24 2 0.025'],
        '0:12:1 1:11:1 2:12:2 4:15:2 6:19:2 8:15:1 9:14:1 10:12:2 12:7:4 | 0:17:1 1:15:1 2:17:2 4:20:2 6:24:2 8:20:2 10:17:2 12:12:4 | 0:14:1 1:12:1 2:14:2 4:17:2 6:20:2 8:17:2 10:14:2 12:11:4 | 0:12:2 2:15:2 4:19:2 6:24:2 8:12:8', { escala: HARM.concat(10) }),
    faixa('maracatu-da-fogueira', 94, 48, MIXO, '0M 0M -2M 0M', 'maracatu', 'metais', 'coro 0 0.35', 'marimba quatro', ['flautaPan 8 2 24 4 0.025', 'violoncelo 0 0 0 14 0.025'],
        '0:12:3 3:12:3 6:16:2 8:19:8 | 2:19:2 4:16:2 7:12:3 10:16:6 | 0:14:3 3:14:3 6:17:2 8:10:8 | 0:16:4 4:12:4 8:12:8', { v: { lead: 0.09 } }),
    faixa('modinha-ao-luar', 62, 52, HARM, '0m 5m 77 0m', 'valsa', 'violoncelo', 'flautaPan 12 0.25', 'violao valsa', ['celesta 8 2 24 4 0.018', 'harpa 6 1 12 6 0.025'],
        '0:7:4 4:12:4 8:15:4 | 0:17:6 6:15:2 8:12:4 | 0:14:4 4:11:4 8:8:4 | 0:7:12'),
    faixa('frevo-dos-passaros', 138, 58, MAIOR, '0M 5M 7M 0M', 'frevo', 'metais', 'flauta 12 0.35', 'pizzicato col', ['marimba 3,11 2 24 1 0.025', 'violoncelo 0,8 0 0 4 0.025'],
        '2:7:1 3:12:1 4:16:2 6:19:2 8:16:2 10:12:2 12:19:4 | 2:9:1 3:12:1 4:17:2 6:21:2 8:17:2 10:12:2 12:21:4 | 2:11:1 3:14:1 4:19:2 6:23:2 8:26:4 12:23:4 | 0:24:2 2:19:2 4:16:2 6:12:2 8:12:8', { v: { lead: 0.09 } }),
    faixa('ciranda-na-praia', 86, 60, MAIOR, '0M 7M 5M 0M', 'andes', 'ocarina', 'coro 0 0.2', 'kalimba col', ['violao 4,12 2 12 3 0.035', 'sino 0 0 24 6 0.015'],
        '0:4:4 4:4:4 8:7:4 12:9:4 | 0:11:8 8:7:8 | 0:9:4 4:9:4 8:12:4 12:9:4 | 0:7:4 4:4:4 8:0:8'),
    faixa('viola-caipira', 90, 52, MAIOR, '0M 5M 0M 77', 'passeio', 'violao', 'violao 4 0.55', 'pluck sinc', ['ocarina 8 2 12 8 0.022', 'violoncelo 0 0 0 14 0.025'],
        '0:12:3 3:14:3 6:16:2 8:12:4 12:7:4 | 0:17:3 3:16:3 6:12:2 8:9:8 | 0:7:3 3:12:3 6:16:2 8:19:8 | 0:17:4 4:14:4 8:11:4 12:14:4', { v: { lead: 0.17 } })
];

// 🌍 PELO MUNDO (10)
const MUNDO = [
    faixa('tango-da-meia-noite', 104, 50, HARM, '0m 5m 7M 0m', 'tango', 'violoncelo', 'metais 12 0.2', 'pizzicato quatro', ['violoncelo 0,8 1 12 3 0.025', 'sino 12 2 24 4 0.012'],
        '0:7:6 6:8:1 7:7:1 8:12:4 12:15:4 | 0:17:6 6:15:2 8:12:8 | 0:14:3 3:11:3 6:8:2 8:7:4 12:11:4 | 0:12:4 4:7:4 8:12:2 10:0:6'),
    faixa('patio-flamenco', 100, 52, FRIGIO_DOM, '0M 1M 0M -2m', 'flamenco', 'violao', 'violoncelo -12 0.25', 'pluck sinc', ['pizzicato 3,9 2 24 2 0.025', 'flautaPan 8 1 12 8 0.018'],
        '0:12:2 2:13:2 4:16:2 6:13:2 8:12:8 | 0:13:2 2:17:2 4:20:4 8:17:2 10:13:6 | 0:19:3 3:17:1 4:16:4 8:13:2 10:12:6 | 0:17:2 2:13:2 4:10:4 8:12:8', { v: { lead: 0.18 } }),
    faixa('jiga-do-trevo', 116, 62, DORICO, '0m -2M 0m 5M', 'jiga', 'flauta', 'violao -12 0.3', 'harpa tres', ['pizzicato 6 2 12 3 0.03', 'violoncelo 0 0 -12 11 0.025'],
        '0:12:2 2:14:1 3:15:2 5:14:1 6:12:2 8:7:1 9:12:3 | 0:10:2 2:14:1 3:17:2 5:14:1 6:10:2 8:5:1 9:10:3 | 0:15:2 2:17:1 3:19:2 5:17:1 6:15:2 8:14:1 9:12:3 | 0:17:2 2:14:1 3:9:3 6:12:6'),
    faixa('blues-do-pantano', 66, 45, BLUES, '07 57 07 77', 'blues', 'ocarina', 'violoncelo -12 0.35', 'violao tres', ['metais 3,9 2 12 1 0.016', 'kalimba 11 1 24 1 0.02'],
        '0:12:2 2:15:1 3:16:3 6:19:2 8:16:1 9:12:3 | 0:17:3 3:15:2 5:12:1 6:9:6 | 0:19:2 2:18:1 3:17:3 6:15:3 9:12:3 | 0:14:3 3:11:3 6:7:6'),
    faixa('reggae-da-rede', 74, 55, MAIOR, '0M 5M -3m 7M', 'reggae', 'marimba', 'flauta 0 0.3', 'pluck reg', ['violao 2,10 1 12 1 0.03', 'sino 8 2 24 6 0.012'],
        '3:7:3 6:12:4 12:16:4 | 3:9:3 6:12:2 8:17:8 | 3:16:3 6:12:4 12:9:4 | 0:11:3 3:14:3 6:7:10'),
    faixa('jardim-do-oriente', 68, 57, JAPAO, '0sus 5m 0sus 1M', 'nada', 'flautaPan', 'kalimba 12 0.3', 'harpa sinc', ['sinoGrave 0 0 12 12 0.015', 'sinoVidro 8 2 24 4 0.015'],
        '0:12:6 6:13:2 8:19:8 | 0:17:4 4:13:4 8:12:8 | 0:19:8 8:20:4 12:12:4 | 0:13:12 12:17:4', { extra: [P('madeira', [12, 15], 0.025)] }),
    faixa('caravana-do-deserto', 92, 50, ARABE, '0M 1M 0M 5m', 'deserto', 'ocarina', 'violoncelo -12 0.4', 'pizzicato sinc', ['coro 0 0 12 15 0.018', 'sino 6 2 24 2 0.014'],
        '0:12:3 3:13:1 4:16:4 8:17:2 10:16:2 12:13:4 | 0:13:6 6:17:2 8:20:8 | 0:19:2 2:20:2 4:19:2 6:17:2 8:16:8 | 0:17:4 4:13:4 8:12:8', { escala: ARABE.concat(10) }),
    faixa('flautas-dos-andes', 96, 52, PENTAm, '0m 3M -2M 0m', 'andes', 'flautaPan', 'flautaPan 7 0.3', 'violao todos', ['pizzicato 0,8 0 12 2 0.025', 'ocarina 8 2 24 8 0.015'],
        '0:12:2 2:15:2 4:19:4 8:22:2 10:19:2 12:15:4 | 0:19:6 6:22:2 8:15:8 | 0:17:2 2:14:2 4:10:4 8:17:2 10:22:6 | 0:19:4 4:15:4 8:12:8', { v: { arp: 0.035 } }),
    faixa('duelo-ao-por-do-sol', 72, 45, MENOR, '0m -4M -2M 7M', 'faroeste', 'ocarina', 'coro 0 0.25', 'violao col', ['metais 0 0 12 6 0.015', 'sino 12 2 24 4 0.012'],
        '0:19:1 1:24:1 2:19:6 8:15:8 | 0:20:1 1:24:1 2:20:6 8:12:8 | 0:17:4 4:14:4 8:10:4 12:14:4 | 0:11:12 12:7:4', { escala: HARM.concat(10), v: { lead: 0.17 } }),
    faixa('acampamento-cigano', 120, 55, CIGANA, '0m 7M 0m 77', 'danca', 'violoncelo', 'flauta 12 0.3', 'pluck contra', ['pizzicato 0,8 0 12 2 0.035', 'marimba 6,14 2 24 1 0.02'],
        '0:12:2 2:14:2 4:15:2 6:18:2 8:19:4 12:15:4 | 0:19:3 3:20:1 4:19:4 8:14:8 | 0:24:2 2:23:2 4:20:2 6:19:2 8:18:4 12:15:4 | 0:14:3 3:11:3 6:14:2 8:19:8', { escala: CIGANA.concat(5, 10) })
];

// 🏰 FANTASIA E LENDAS (10)
const FANTASIA = [
    faixa('taverna-do-javali', 104, 57, DORICO, '0m 5M -2M 0m', 'jiga', 'ocarina', 'violoncelo -12 0.35', 'violao tres', ['marimba 6 2 12 3 0.03', 'flauta 9 1 24 3 0.015'],
        '0:7:3 3:12:3 6:15:2 8:14:1 9:12:3 | 0:9:3 3:14:3 6:17:3 9:14:3 | 0:10:2 2:12:1 3:14:3 6:17:6 | 0:15:3 3:14:3 6:12:6'),
    faixa('patio-do-castelo', 78, 50, MAIOR, '0M 5M 0M 7M -3m 5M 7sus 0M', 'sereno', 'metais', 'flauta 12 0.3', 'harpa quatro', ['violoncelo 0 1 0 14 0.03', 'sino 0 2 24 6 0.012'],
        '0:12:4 4:12:2 6:14:2 8:16:8 | 0:17:6 6:16:2 8:12:8 | 0:16:4 4:19:4 8:24:8 | 0:23:8 8:19:8 | 0:21:4 4:19:4 8:16:8 | 0:17:4 4:21:4 8:24:8 | 0:19:6 6:14:2 8:19:8 | 0:12:16', { v: { lead: 0.09 } }),
    faixa('danca-das-fadas', 126, 65, LIDIO, '0M 2M 0M 7M', 'jiga', 'celesta', 'flauta -12 0.3', 'pizzicato jiga', ['sinoVidro 0 0 24 6 0.015', 'harpa 6 2 12 5 0.02'],
        '0:16:1 2:18:1 3:19:3 6:23:2 8:19:1 9:16:3 | 0:18:1 2:21:1 3:26:3 6:21:6 | 0:19:2 2:16:1 3:12:3 6:16:3 9:19:3 | 0:23:3 3:21:3 6:19:6', { v: { lead: 0.12 } }),
    faixa('passos-de-duende', 96, 53, INTEIROS, '0aug 2aug 0aug -2aug', 'quebrado', 'marimba', 'pizzicato -12 0.4', 'kalimba contra', ['ocarina 8 2 12 4 0.018', 'sino 15 1 24 1 0.012'],
        '0:12:1 2:14:1 3:16:2 7:20:2 10:16:2 13:12:3 | 0:14:2 3:18:2 7:22:3 10:18:6 | 0:20:1 2:16:1 3:12:2 7:16:2 10:20:2 13:24:3 | 0:22:3 4:18:3 7:14:9'),
    faixa('forja-dos-anoes', 88, 43, MENOR, '0m 0m -4M -2M', 'forja', 'coro', 'violoncelo -12 0.5', 'violoncelo quatro', ['metais 0 0 12 4 0.018', 'marimba 6,14 2 24 1 0.02'],
        '0:12:4 4:12:2 6:14:2 8:15:4 12:12:4 | 0:19:6 6:15:2 8:12:8 | 0:20:4 4:20:2 6:19:2 8:15:8 | 0:17:4 4:14:4 8:10:8', { v: { lead: 0.1 } }),
    faixa('juramento-do-cavaleiro', 100, 48, MAIOR, '0M -5M -3m 5M', 'marcha', 'violoncelo', 'metais 12 0.25', 'pizzicato col', ['coro 0 0 12 14 0.018', 'sino 0 2 24 4 0.012'],
        '0:7:3 3:7:1 4:12:8 12:14:4 | 0:16:6 6:14:2 8:11:8 | 0:12:3 3:12:1 4:16:8 12:19:4 | 0:17:8 8:21:8'),
    faixa('canto-do-bardo', 84, 55, MIXO, '0M -2M -3m 5M', 'valsa', 'flauta', 'ocarina -5 0.25', 'violao jiga', ['harpa 6 2 24 5 0.02', 'violoncelo 0 0 0 11 0.025'],
        '0:12:6 6:14:2 8:16:4 | 0:17:4 4:14:4 8:10:4 | 0:16:6 6:12:2 8:9:4 | 0:12:4 4:9:4 8:5:4'),
    faixa('ruinas-esquecidas', 56, 47, FRIGIO, '0m 1M -4M 0m', 'cinco', 'flautaPan', 'coro -12 0.25', 'sino cinco', ['violoncelo 0 0 0 19 0.03', 'cristal 14 2 24 4 0.012'],
        '0:12:8 8:13:4 12:19:8 | 0:17:12 12:13:8 | 0:20:8 8:15:4 12:12:8 | 0:19:12 12:12:8'),
    faixa('templo-submerso', 52, 49, LIDIO, '0M7 2M 6dim 0M7', 'nada', 'sinoVidro', 'coro -12 0.4', 'harpa todos', ['padGelo 0 1 12 15 0.018', 'sinoGelo 10 2 24 6 0.01'],
        '0:11:8 8:18:8 | 0:21:12 12:14:4 | 0:12:8 8:18:8 | 0:19:16', { escala: [0, 2, 4, 6, 7, 9, 10, 11], v: { lead: 0.11, arp: 0.03 } }),
    faixa('asas-do-dragao', 132, 45, HARM, '0m -4M 5m 7M', 'epico', 'metais', 'coro 0 0.4', 'pizzicato todos', ['violoncelo 0,8 0 12 6 0.03', 'sino 0 2 24 6 0.012'],
        '0:12:6 6:14:2 8:15:4 12:19:4 | 0:20:12 12:15:4 | 0:17:4 4:20:4 8:24:8 | 0:23:8 8:19:4 12:14:4', { v: { lead: 0.09, arp: 0.035 } })
];

// 🌌 NOITES CALMAS E EMOCIONANTES (10)
const SERENAS = [
    faixa('cantiga-de-ninar', 60, 60, MAIOR, '0M 5M 7M 0M', 'ninar', 'celesta', 'flautaPan -12 0.25', 'harpa jiga', ['violoncelo 0 1 0 11 0.025', 'sinoVidro 6 2 24 5 0.012'],
        '0:16:6 6:19:3 9:16:3 | 0:17:6 6:21:6 | 0:19:3 3:17:3 6:14:6 | 0:12:12', { v: { lead: 0.12 } }),
    faixa('rio-de-estrelas', 70, 54, MAIOR, '0M7 -3m7 2m7 77', 'bossa', 'celesta', 'ocarina -12 0.25', 'harpa col', ['violoncelo 0 0 0 14 0.025', 'sinoVidro 12 2 24 4 0.012'],
        '3:19:3 6:23:4 10:19:6 | 3:16:3 6:19:4 10:12:6 | 3:17:3 6:21:4 10:14:6 | 0:17:8 8:11:8', { v: { lead: 0.12 } }),
    faixa('promessa-ao-amanhecer', 64, 57, MENOR, '0m 3M -2M 5m -4M 3M 5m 7M', 'sereno', 'violoncelo', 'flauta 12 0.3', 'violao col', ['harpa 8 2 24 8 0.018', 'coro 0 0 12 15 0.012'],
        '0:12:8 8:15:8 | 0:19:12 12:15:4 | 0:17:8 8:14:8 | 0:12:6 6:14:2 8:17:8 | 0:20:8 8:15:8 | 0:19:8 8:22:8 | 0:20:8 8:17:8 | 0:19:8 8:11:8', { escala: HARM.concat(10) }),
    faixa('vale-adormecido', 46, 53, PENTA, '0M -3m -5sus 0M', 'nada', 'flautaPan', 'violoncelo -12 0.3', 'kalimba esp', ['coro 0 1 12 15 0.012', 'celesta 10 2 24 6 0.012'],
        '0:16:12 12:14:4 | 0:12:16 | 0:14:8 8:19:8 | 0:16:16'),
    faixa('relogio-do-sotao', 60, 62, HARM, '0m 5m 7M 0m', 'cinco', 'sinoVidro', 'celesta -12 0.35', 'kalimba cinco', ['violoncelo 0 0 -12 19 0.025', 'pizzicato 12 1 0 4 0.025'],
        '0:19:4 4:15:4 8:12:4 12:15:8 | 0:20:4 4:17:4 8:12:4 12:17:8 | 0:19:4 4:14:4 8:11:4 12:8:8 | 0:12:12 12:7:8', { v: { lead: 0.1 } }),
    faixa('memorias-do-lar', 68, 55, MAIOR, '0M -1m -3m 5M', 'valsa', 'violoncelo', 'celesta 12 0.2', 'violao valsa', ['harpa 6 2 24 6 0.018', 'flauta 8 1 12 4 0.015'],
        '0:16:8 8:12:4 | 0:14:4 4:18:4 8:11:4 | 0:12:8 8:16:4 | 0:17:4 4:12:4 8:9:4', { escala: MAIOR.concat(6) }),
    faixa('mar-de-vagalumes', 80, 58, LIDIO, '0M 2M -3m 7M', 'rio', 'kalimba', 'sinoVidro 12 0.2', 'marimba col', ['flautaPan 0 1 12 12 0.015', 'violoncelo 0 0 0 14 0.025'],
        '0:7:2 3:11:3 6:12:2 8:16:8 | 0:18:3 3:14:3 6:9:10 | 4:12:4 8:16:2 10:21:6 | 0:19:4 4:14:4 8:11:8'),
    faixa('inverno-do-viajante', 58, 51, MENOR, '0m -4M 5m 7M', 'neve', 'violoncelo', 'sinoGelo 12 0.15', 'cristal sinc', ['padGelo 0 0 12 15 0.016', 'flautaPan 8 2 12 8 0.015'],
        '0:15:8 8:19:8 | 0:20:12 12:15:4 | 0:17:8 8:12:8 | 0:14:8 8:11:8', { escala: HARM.concat(10) }),
    faixa('flocos-dancantes', 100, 63, MAIOR, '0M 5M 2m 7M', 'valsa', 'celesta', 'sinoGelo 0 0.2', 'pizzicato valsa', ['cristal 2,10 2 24 2 0.014', 'violoncelo 0 0 -12 11 0.02'],
        '0:16:2 2:19:2 4:24:4 8:19:4 | 0:17:2 2:21:2 4:24:4 8:21:4 | 0:14:2 2:17:2 4:21:4 8:17:4 | 0:19:4 4:14:4 8:11:4', { v: { lead: 0.11 } }),
    faixa('chuva-de-verao', 88, 56, MAIOR, '0M7 5M7 -3m7 77', 'bossa', 'marimba', 'flauta 0 0.25', 'harpa contra', ['violao 0,8 0 12 4 0.03', 'celesta 14 2 24 2 0.014'],
        '0:11:3 3:12:3 6:16:4 12:19:4 | 0:16:3 3:17:3 6:21:10 | 0:19:3 3:16:3 6:12:4 12:9:4 | 0:11:6 6:14:2 8:17:8')
];

// 🏃 AÇÃO E SOBREVIVÊNCIA (10)
const ACAO = [
    faixa('fuga-pela-ponte', 144, 50, MENOR, '0m 0m -4M -2M', 'acao', 'pluck', 'metais 12 0.2', 'pizzicato todos', ['violoncelo 0,8 0 12 6 0.025', 'stab 0 0 12 2 0.014'],
        '0:12:2 3:12:2 6:15:2 8:14:2 10:12:2 12:19:4 | 0:12:2 3:12:2 6:15:2 8:19:2 10:20:2 12:19:4 | 0:20:3 3:19:3 6:15:2 8:12:8 | 0:17:2 2:14:2 4:10:4 8:22:8', { v: { arp: 0.03 } }),
    faixa('saque-relampago', 128, 52, DORICO, '0m 5M 0m 3M', 'quebrado', 'marimba', 'pluck -12 0.4', 'violao contra', ['flautaPan 7,13 2 12 2 0.025', 'sino 0 0 24 4 0.012'],
        '0:19:2 3:17:2 7:15:3 10:12:2 13:14:3 | 0:21:2 3:17:2 7:14:3 10:9:6 | 0:12:2 3:15:2 7:19:3 10:22:2 13:19:3 | 0:19:3 4:22:3 7:15:9'),
    faixa('horda-no-horizonte', 112, 45, FRIGIO, '0m 1M 0m -2m', 'forja', 'violoncelo', 'metais 0 0.25', 'pizzicato sinc', ['coro 0 0 12 14 0.014', 'stab 8 2 12 2 0.012'],
        '0:12:2 2:12:2 4:13:4 8:12:8 | 0:13:2 2:13:2 4:17:4 8:20:8 | 0:19:4 4:15:4 8:13:2 10:12:6 | 0:10:4 4:13:4 8:17:4 12:13:4'),
    faixa('construindo-o-forte', 118, 55, MAIOR, '0M 7M 5M 7M', 'forja', 'marimba', 'ocarina 0 0.35', 'violao col', ['pizzicato 2,10 2 12 2 0.03', 'metais 0 0 0 6 0.012'],
        '0:12:4 4:7:2 6:12:2 8:16:4 12:12:4 | 0:14:4 4:11:2 6:14:2 8:19:8 | 0:17:4 4:12:2 6:17:2 8:21:4 12:17:4 | 0:19:2 2:19:2 4:14:4 8:11:8'),
    faixa('galope-na-campina', 150, 52, MIXO, '0M -2M 5M 0M', 'faroeste', 'ocarina', 'metais 0 0.2', 'pluck col', ['violoncelo 0,8 0 0 4 0.025', 'flauta 8 2 24 6 0.014'],
        '0:12:3 3:12:1 4:16:2 6:19:2 8:24:8 | 0:22:3 3:17:1 4:14:4 8:10:8 | 0:17:3 3:17:1 4:21:2 6:24:2 8:21:8 | 0:19:4 4:16:4 8:12:8', { kick: [0, 3, 4, 8, 11, 12] }),
    faixa('alerta-no-pantano', 90, 44, LOCRIO, '0dim 1M 0dim -2m', 'deserto', 'ocarina', 'violoncelo -12 0.4', 'kalimba sinc', ['coro 0 1 12 14 0.014', 'pizzicato 15 2 24 1 0.02'],
        '4:12:2 6:13:2 8:18:8 | 0:17:4 4:13:4 8:20:8 | 4:18:2 6:15:2 8:12:8 | 0:13:6 6:17:2 8:10:8'),
    faixa('cinco-contra-a-noite', 108, 48, DORICO, '0m -2M 5M 0m', 'cinco', 'violoncelo', 'flauta 12 0.3', 'pizzicato cinco', ['metais 0 0 12 5 0.014', 'marimba 8,18 2 24 2 0.02'],
        '0:12:4 4:15:2 6:19:6 12:17:4 16:15:4 | 0:14:4 4:17:2 6:22:6 12:17:8 | 0:21:4 4:17:2 6:14:6 12:9:4 16:14:4 | 0:12:6 6:7:6 12:12:8'),
    faixa('caca-ao-tesouro', 122, 57, LIDIO, '0M 2M -3m 2M', 'danca', 'flauta', 'celesta 12 0.2', 'pizzicato sinc', ['marimba 0,8 0 12 2 0.03', 'metais 14 2 0 2 0.012'],
        '0:7:2 2:11:2 4:12:2 7:18:4 11:16:5 | 0:9:2 2:14:2 4:18:2 7:21:9 | 0:12:2 2:16:2 4:21:3 7:19:4 11:16:5 | 0:18:3 3:14:3 6:9:2 8:14:8'),
    faixa('ultimo-suprimento', 98, 46, MENOR, '0m 3M -4M 7M', 'quebrado', 'flautaPan', 'violoncelo -12 0.45', 'violao todos', ['sino 7 2 24 3 0.012', 'coro 0 0 12 14 0.012'],
        '0:12:7 7:15:3 10:19:6 | 0:22:7 7:19:3 10:15:6 | 0:20:7 7:15:3 10:12:6 | 0:11:4 4:14:3 7:19:9', { escala: HARM.concat(10), v: { arp: 0.03 } }),
    faixa('vitoria-no-curral', 130, 60, MAIOR, '0M 5M 7M 0M', 'frevo', 'ocarina', 'marimba 12 0.35', 'violao contra', ['metais 0 0 0 3 0.015', 'sino 12 2 24 4 0.012'],
        '0:7:2 2:7:2 4:12:4 8:16:2 10:16:2 12:19:4 | 0:17:2 2:21:2 4:24:4 8:21:8 | 0:23:2 2:19:2 4:14:4 8:19:2 10:23:6 | 0:24:6 6:19:2 8:12:8')
];

// distribuição pelos momentos do jogo
const porNome = (lista, nomes) => lista.filter(c => nomes.includes(c.nome));
const NOTURNAS_EXTRA = ['modinha-ao-luar', 'tango-da-meia-noite', 'blues-do-pantano', 'jardim-do-oriente', 'ruinas-esquecidas', 'templo-submerso', 'forja-dos-anoes', 'horda-no-horizonte', 'alerta-no-pantano', 'cinco-contra-a-noite', 'ultimo-suprimento', 'cantiga-de-ninar', 'rio-de-estrelas', 'promessa-ao-amanhecer', 'vale-adormecido', 'relogio-do-sotao', 'memorias-do-lar', 'mar-de-vagalumes'];
const TODAS_VOLTA = [...BRASIL, ...MUNDO, ...FANTASIA, ...SERENAS, ...ACAO];
const FRIAS_EXTRA = ['inverno-do-viajante', 'flocos-dancantes'];
TRILHAS_NOITE.push(...porNome(TODAS_VOLTA, NOTURNAS_EXTRA));
TRILHAS_CHUVA.push(...porNome(TODAS_VOLTA, ['chuva-de-verao']));
TRILHAS_FRIO_NOITE.push(...porNome(TODAS_VOLTA, ['inverno-do-viajante']));
TRILHAS_FRIO_DIA.push(...porNome(TODAS_VOLTA, ['flocos-dancantes']));
TRILHAS_DIA.push(...TODAS_VOLTA.filter(c => ![...NOTURNAS_EXTRA, ...FRIAS_EXTRA, 'chuva-de-verao'].includes(c.nome)));

// ═════════════════════ OBRAS: 6 COMPOSIÇÕES COMPLETAS ═════════════════════
// Diferente das outras trilhas: têm começo, desenvolvimento, clímax e final.
// Acordes por nome (D, Bm, A/C#, Gmaj7...). Melodias por nota:duração em semicolcheias ("F#5:4", "r:2" = pausa).
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function nota(txt) {
    const [, l, ac, o] = txt.match(/^([A-G])([#b]?)(\d)$/);
    return (Number(o) + 1) * 12 + SEMI[l] + (ac === '#' ? 1 : ac === 'b' ? -1 : 0);
}
const QUALIDADE = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], dim: [0, 3, 6] };
function acorde(txt) {
    const [corpo, baixo] = txt.split('/');
    const [, l, ac, q] = corpo.match(/^([A-G])([#b]?)(.*)$/);
    const raiz = (SEMI[l] + (ac === '#' ? 1 : ac === 'b' ? -1 : 0) + 12) % 12;
    const bx = baixo ? (SEMI[baixo[0]] + (baixo[1] === '#' ? 1 : baixo[1] === 'b' ? -1 : 0) + 12) % 12 : raiz;
    return { raiz, baixo: bx, pcs: QUALIDADE[q].map(x => (raiz + x) % 12) };
}
function frases(txt) {
    if (!txt) return [];
    return txt.split('|').map(c => {
        let p = 0;
        const notas = [];
        for (const x of c.trim().split(/\s+/)) {
            const [n, d] = x.split(':');
            if (n !== 'r') notas.push({ p, m: nota(n), len: Number(d) });
            p += Number(d);
        }
        notas.total = p;
        return notas;
    });
}
// desenhos de acompanhamento: [passo, voz do acorde (0 = mais grave), duração]
const DESENHOS = {
    nada: [],
    dedilhado: [[0, 0, 6], [2, 2, 4], [4, 3, 4], [6, 4, 4], [8, 1, 6], [10, 3, 4], [12, 4, 4], [14, 3, 2]],
    harpejo: [[0, 0, 8], [2, 1, 6], [4, 2, 6], [6, 3, 6], [8, 4, 6], [10, 5, 4], [12, 3, 4], [14, 2, 2]],
    calmo: [[0, 0, 12], [4, 2, 8], [8, 3, 8], [12, 4, 4]],
    valsa: [[4, 1, 3], [4, 2, 3], [4, 3, 3], [8, 1, 3], [8, 2, 3], [8, 3, 3]],
    valsaFluida: [[0, 0, 4], [2, 2, 4], [4, 3, 4], [6, 4, 4], [8, 3, 4], [10, 2, 2]],
    marcha: [[0, 0, 2], [2, 2, 2], [4, 3, 2], [6, 2, 2], [8, 1, 2], [10, 3, 2], [12, 4, 2], [14, 3, 2]],
    ostinato: [[0, 0, 2], [2, 3, 2], [3, 3, 1], [4, 1, 2], [6, 3, 2], [8, 0, 2], [10, 4, 2], [11, 4, 1], [12, 3, 2], [14, 1, 2]]
};
// percussão por intensidade: [instrumento, passos, volume]
const BATERIAS = {
    nada: [],
    leve: [['shaker', [4, 12], 0.022], ['madeira', [8], 0.022]],
    media: [['kickSuave', [0, 8], 0.1], ['shaker', [2, 6, 10, 14], 0.025], ['madeira', [4, 12], 0.03]],
    cheia: [['kick', [0, 8, 10], 0.12], ['clap', [4, 12], 0.05], ['hat', [2, 6, 10, 14], 0.022], ['shaker', [1, 5, 9, 13], 0.018], ['pandeiro', [7, 15], 0.022]],
    valsaLeve: [['madeira', [4, 8], 0.02]],
    valsaCheia: [['kickSuave', [0], 0.1], ['shaker', [4, 8], 0.028], ['pandeiro', [10], 0.02]],
    guerra: [['taiko', [0, 3, 8, 11], 0.13], ['tribal', [6, 7, 14], 0.05], ['snare', [4, 12], 0.05]],
    pulsar: [['kickSuave', [0, 3], 0.14], ['sinoGrave', [0], 0.018]]
};
function obra(nome, bpm, compasso, secoes) {
    const compassos = [];
    for (const s of secoes) {
        const acs = s.acordes.split(/\s+/).map(acorde), mel = frases(s.mel), contra = frases(s.contra);
        acs.forEach((ac, i) => compassos.push({ ac, s, i, n: acs.length, mel: mel[i] || [], contra: contra[i] || [] }));
    }
    return { nome, bpm, comp: compasso, compassos, acordes: compassos.map(c => c.ac), vezes: 1 };
}
// condução de vozes: cada nota do acorde vai para a oitava mais próxima do centro anterior (sem saltos)
function vozes(ac, centro) {
    return ac.pcs.map(pc => { let m = pc; while (m < centro - 6) m += 12; return m; }).sort((a, b) => a - b);
}
function escada(ac) { // vozes abertas para o acompanhamento
    const r = [];
    let m = 48 + ac.baixo;
    r.push(m);
    while (r.length < 6) { m++; if (ac.pcs.includes(m % 12)) r.push(m); }
    return r;
}
function linhaBaixo(estilo, ac, prox, comp) {
    const r = 36 + ac.baixo, q = r + ((ac.pcs[2] - ac.baixo + 12) % 12), t = r + ((ac.pcs[1] - ac.baixo + 12) % 12);
    const alvo = 36 + prox.baixo, passagem = alvo === r ? q : alvo + (alvo > r ? -1 : 1); // nota que conduz ao próximo acorde
    if (estilo === 'longo') return [[0, r, comp]];
    if (estilo === 'andante') return [[0, r, 7], [8, q, 5], [14, passagem, 2]];
    if (estilo === 'caminha') return [[0, r, 4], [4, t, 4], [8, q, 4], [12, passagem, 4]];
    if (estilo === 'valsa') return [[0, r, 8], [8, passagem, 4]];
    if (estilo === 'pulso') return [0, 2, 4, 6, 8, 10, 12, 14].map(p => [p, p === 14 ? passagem : (p % 8 === 6 ? r + 12 : r), 1.7]);
    return [];
}
function agendarObra(cfg, fator) {
    const idx = barra % cfg.compassos.length, c = cfg.compassos[idx], s = c.s, comp = cfg.comp;
    const restam = cfg.compassos.length - idx;
    const sp = 60 / cfg.bpm / 4 * (restam === 1 ? 1.45 : restam === 2 ? 1.12 : 1); // o final desacelera
    const [d0, d1] = s.din;
    const din = (d0 + (d1 - d0) * (c.i / Math.max(1, c.n - 1))) * fator; // crescendo/diminuendo da seção
    const h = () => (Math.random() - 0.5) * 0.012, v = x => x * din * (0.93 + Math.random() * 0.14); // toque humano
    const toca = (inst, m, vol, len, t, corte = 2400) => tocarInstrumento(inst, mtof(m), v(vol), len * sp, true, corte, Math.max(tProx, t + h()));
    const prox = cfg.compassos[(idx + 1) % cfg.compassos.length].ac;
    if (passo === 0 && s.pad) {
        vozes(c.ac, 62).forEach(m => tocarInstrumento(s.pad, mtof(m), (s.padVol ?? 0.026) * din, comp * sp * (restam === 1 ? 2.2 : 1.12), true, 950, tProx));
    }
    for (let k = 0; k < 4; k++) {
        const i = passo + k, t = tProx + k * sp;
        if (restam === 1) {
            if (i === 0) escada(c.ac).forEach((m, j) => toca(s.acomp || 'harpa', m, 0.055, comp * 1.8, t + j * 0.07)); // acorde final rolado
        } else {
            for (const [p, voz, len] of DESENHOS[s.desenho || 'nada']) {
                if (p === i) toca(s.acomp, escada(c.ac)[voz], (s.acompVol ?? 0.06) * (i === 0 ? 1.15 : 0.92), len, t + (s.desenho === 'valsa' ? (voz - 1) * 0.014 : 0));
            }
        }
        for (const [p, m, len] of linhaBaixo(s.baixo, c.ac, prox, comp)) {
            if (p === i) toca('baixo', m, s.baixoVol ?? 0.14, restam === 1 ? comp * 1.6 : len, t, 750);
        }
        for (const n of c.mel) {
            if (n.p !== i) continue;
            const len = n.len * (restam === 1 ? 1.8 : 1.08);
            toca(s.lead, n.m, s.leadVol ?? 0.16, len, t, s.corte || 2400);
            if (s.dobra) toca(s.dobra[0], n.m + s.dobra[1], (s.leadVol ?? 0.16) * s.dobra[2], len, t + 0.018, 2200);
        }
        for (const n of c.contra) if (n.p === i) toca(s.voz2, n.m, s.voz2Vol ?? 0.075, n.len * (restam === 1 ? 1.8 : 1.08), t, 1500);
        if (restam > 1) {
            for (const [inst, passos, vol] of BATERIAS[s.bat || 'nada']) if (passos.includes(i)) tocarPercussao(inst, v(vol), t);
            if (s.virada && c.i === c.n - 1 && (i === comp - 4 || i === comp - 2 || i === comp - 1)) tocarPercussao(s.virada, v(0.06), t);
        }
        if (i === 0 && c.i === 0 && s.brilho) toca(s.brilho, escada(c.ac)[5] + 12, 0.03, comp, t, 3500);
    }
    return sp;
}

// ───── 1. O PRIMEIRO AMANHECER (dia) — flauta sobre violão, cresce até a orquestra ─────
const A1 = 'F#5:6 E5:2 D5:4 A4:4 | C#5:6 D5:2 E5:8 | D5:6 C#5:2 B4:4 F#4:4 | G4:4 B4:4 D5:8 | F#5:6 G5:2 A5:4 F#5:4 | E5:6 F#5:2 E5:4 C#5:4 | D5:4 B4:4 G4:4 B4:4 | A4:8 C#5:4 E5:4';
const B1 = 'D5:4 G5:4 B5:6 A5:2 | A5:6 F#5:2 D5:8 | G5:4 F#5:4 E5:4 D5:4 | C#5:8 A4:4 C#5:4 | D5:4 G5:4 B5:4 D6:4 | C#6:6 B5:2 A5:8 | B5:4 A5:4 G5:4 E5:4 | E5:8 C#5:8';
const OBRA_AMANHECER = obra('o-primeiro-amanhecer', 84, 16, [
    { acordes: 'D Dmaj7 Gmaj7 Asus4', desenho: 'harpejo', acomp: 'violao', pad: 'pad', din: [0.6, 0.85], brilho: 'sinoVidro' },
    { acordes: 'D A/C# Bm G D A G A', mel: A1, lead: 'flautaPan', desenho: 'dedilhado', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.82, 0.95] },
    { acordes: 'D A/C# Bm G D A G A', mel: A1, lead: 'flauta', dobra: ['ocarina', 0, 0.3], voz2: 'violoncelo', contra: 'A3:16 | A3:8 C#4:8 | D4:16 | D4:8 B3:8 | A3:16 | C#4:16 | B3:8 D4:8 | C#4:16', desenho: 'dedilhado', acomp: 'violao', baixo: 'andante', bat: 'leve', pad: 'pad', din: [0.9, 1.05], virada: 'madeira' },
    { acordes: 'G D/F# Em A G D/F# Em A', mel: B1, lead: 'violoncelo', corte: 1700, voz2: 'celesta', voz2Vol: 0.04, contra: 'r:8 D6:4 B5:4 | r:8 A5:4 F#5:4 | r:8 B5:4 G5:4 | r:8 E5:4 A5:4 | r:8 D6:4 B5:4 | r:8 A5:4 D6:4 | r:8 G5:4 B5:4 | r:8 A5:4 C#6:4', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', bat: 'media', pad: 'pad', din: [0.85, 1.05], virada: 'tom', brilho: 'sino' },
    { acordes: 'D A/C# Bm G D A G A', mel: A1, lead: 'metais', leadVol: 0.085, corte: 2000, dobra: ['flauta', 12, 0.9], voz2: 'violoncelo', voz2Vol: 0.09, contra: 'D4:8 F#4:8 | E4:8 A4:8 | F#4:8 D4:8 | G4:8 B4:8 | A4:8 F#4:8 | E4:8 C#4:8 | D4:8 G4:8 | E4:8 A4:8', desenho: 'marcha', acomp: 'pizzicato', baixo: 'caminha', bat: 'cheia', pad: 'coro', padVol: 0.02, din: [1.0, 1.1], virada: 'tom', brilho: 'sino' },
    { acordes: 'G A D D', mel: 'B4:4 D5:4 G5:8 | A5:8 E5:4 C#5:4 | D5:16 | D5:16', lead: 'flautaPan', desenho: 'calmo', acomp: 'harpa', baixo: 'longo', pad: 'pad', din: [0.85, 0.55] }
]);

// ───── 2. VALSA DO LAGO SERENO (dia) ─────
const A2 = 'A4:4 C5:4 F5:4 | E5:8 C5:4 | D5:4 F5:4 A5:4 | G5:8 E5:4 | F5:4 D5:4 Bb4:4 | C5:8 A4:4 | Bb4:4 D5:4 G5:4 | E5:8 G5:4';
const B2 = 'A5:6 G5:2 F5:4 | F5:6 E5:2 D5:4 | D5:4 F5:4 Bb5:4 | A5:8 F5:4 | G5:6 F5:2 E5:4 | F5:4 A5:4 D6:4 | C6:4 Bb5:4 G5:4 | E5:12';
const OBRA_VALSA = obra('valsa-do-lago-sereno', 104, 12, [
    { acordes: 'F Fmaj7 Bbadd9 C7', desenho: 'valsaFluida', acomp: 'harpa', din: [0.65, 0.85], brilho: 'sinoVidro' },
    { acordes: 'F C/E Dm C Bb F/A Gm C7', mel: A2, lead: 'celesta', desenho: 'valsa', acomp: 'violao', acompVol: 0.045, baixo: 'valsa', pad: 'pad', din: [0.8, 0.95] },
    { acordes: 'F C/E Dm C Bb F/A Gm C7', mel: A2, lead: 'flauta', voz2: 'violoncelo', contra: 'C4:12 | C4:8 E4:4 | F4:12 | E4:12 | D4:12 | C4:8 F4:4 | D4:12 | E4:8 Bb3:4', desenho: 'valsa', acomp: 'pizzicato', baixo: 'valsa', bat: 'valsaLeve', pad: 'pad', din: [0.9, 1.05] },
    { acordes: 'Dm Bbmaj7 Bb F/A C Dm Gm7 C7', mel: B2, lead: 'violoncelo', corte: 1600, voz2: 'celesta', voz2Vol: 0.035, contra: 'r:4 D6:4 A5:4 | r:4 A5:4 F5:4 | r:4 F5:4 D6:4 | r:4 C6:4 A5:4 | r:4 E5:4 C6:4 | r:4 A5:4 F5:4 | r:4 D6:4 F5:4 | r:4 G5:4 Bb5:4', desenho: 'valsaFluida', acomp: 'harpa', baixo: 'valsa', pad: 'pad', din: [0.85, 1.05], virada: 'madeira' },
    { acordes: 'F C/E Dm C Bb F/A Gm C7', mel: A2, lead: 'flauta', leadVol: 0.15, dobra: ['sinoVidro', 12, 0.3], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'F4:8 A4:4 | G4:12 | A4:8 F4:4 | G4:8 C4:4 | F4:12 | A4:8 F4:4 | G4:8 Bb4:4 | G4:8 E4:4', desenho: 'valsa', acomp: 'violao', baixo: 'valsa', bat: 'valsaCheia', pad: 'coro', padVol: 0.018, din: [1.0, 1.1], brilho: 'sino' },
    { acordes: 'Bb C7 F F', mel: 'D5:4 F5:4 D5:4 | E5:8 G5:4 | F5:12 | F5:12', lead: 'celesta', desenho: 'valsaFluida', acomp: 'harpa', baixo: 'valsa', pad: 'pad', din: [0.85, 0.55] }
]);

// ───── 3. CAMINHOS DA SERRA (dia, aventura) ─────
const A3 = 'D5:3 D5:1 G5:4 F#5:2 E5:2 D5:4 | E5:6 C5:2 G4:8 | B4:3 C5:1 D5:4 G5:4 B5:4 | A5:8 F#5:4 D5:4 | E5:3 F#5:1 G5:4 B5:4 G5:4 | E5:6 G5:2 C6:8 | B5:4 A5:4 G5:4 D5:4 | F#5:8 A5:8';
const B3 = 'B5:8 G5:4 E5:4 | F#5:6 D5:2 B4:8 | C5:4 E5:4 G5:4 C6:4 | B5:8 D5:8 | E5:4 G5:4 B5:8 | D6:6 B5:2 F#5:8 | E6:4 D6:4 C6:4 G5:4 | A5:8 F#5:4 A5:4';
const OBRA_SERRA = obra('caminhos-da-serra', 108, 16, [
    { acordes: 'G G C D', desenho: 'marcha', acomp: 'pizzicato', baixo: 'andante', bat: 'leve', din: [0.65, 0.95], virada: 'tom' },
    { acordes: 'G C G D Em C G D', mel: A3, lead: 'ocarina', desenho: 'dedilhado', acomp: 'violao', baixo: 'andante', bat: 'media', pad: 'pad', din: [0.9, 1.0], virada: 'madeira' },
    { acordes: 'G C G D Em C G D', mel: A3, lead: 'flauta', dobra: ['marimba', 0, 0.45], voz2: 'violoncelo', contra: 'B3:8 D4:8 | C4:8 E4:8 | D4:16 | D4:8 A3:8 | G3:8 B3:8 | C4:16 | D4:8 B3:8 | A3:8 D4:8', desenho: 'marcha', acomp: 'pizzicato', baixo: 'caminha', bat: 'cheia', pad: 'pad', din: [0.95, 1.05], virada: 'tom' },
    { acordes: 'Em Bm C G Em Bm C D', mel: B3, lead: 'violoncelo', corte: 1800, voz2: 'flautaPan', voz2Vol: 0.05, contra: 'r:8 B5:8 | r:8 F#5:8 | r:8 E5:8 | r:8 G5:8 | r:8 E5:8 | r:8 B5:8 | r:8 G5:8 | r:8 D5:8', desenho: 'harpejo', acomp: 'harpa', baixo: 'longo', bat: 'leve', pad: 'coro', padVol: 0.02, din: [0.75, 1.05], virada: 'tom', brilho: 'sinoVidro' },
    { acordes: 'G C G D Em C G D', mel: A3, lead: 'metais', leadVol: 0.09, dobra: ['flauta', 12, 0.85], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'G4:8 B4:8 | G4:8 C5:8 | B4:8 G4:8 | A4:8 F#4:8 | G4:8 E4:8 | E4:8 G4:8 | D4:8 G4:8 | F#4:8 A4:8', desenho: 'marcha', acomp: 'pluck', acompVol: 0.045, baixo: 'caminha', bat: 'cheia', pad: 'pad', din: [1.02, 1.12], virada: 'tom', brilho: 'sino' },
    { acordes: 'C D G G', mel: 'E5:4 G5:4 C6:8 | A5:8 F#5:8 | G5:16 | G5:16', lead: 'ocarina', desenho: 'harpejo', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.95, 0.65] }
]);

// ───── 4. CANÇÃO DA FOGUEIRA (noite) — íntima: violão, violoncelo e flauta ─────
const A4 = 'E5:6 D5:2 C5:4 A4:4 | B4:6 C5:2 B4:4 G4:4 | A4:6 B4:2 C5:4 F5:4 | E5:12 r:4 | D5:6 E5:2 F5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | B4:4 C5:4 D5:4 B4:4 | G#4:8 B4:8';
const B4 = 'G5:8 E5:4 C5:4 | D5:6 E5:2 G5:8 | A5:8 F5:4 C5:4 | E5:6 G5:2 C6:8 | A5:6 G5:2 F5:4 D5:4 | G5:6 E5:2 B4:8 | C5:4 D5:4 F5:4 A5:4 | G#5:8 E5:8';
const OBRA_FOGUEIRA = obra('cancao-da-fogueira', 70, 16, [
    { acordes: 'Am Am Fmaj7 E', desenho: 'dedilhado', acomp: 'violao', din: [0.65, 0.85] },
    { acordes: 'Am G F C/E Dm Am E E7', mel: A4, lead: 'violoncelo', leadVol: 0.17, corte: 1500, desenho: 'dedilhado', acomp: 'violao', din: [0.82, 0.95] },
    { acordes: 'Am G F C/E Dm Am E E7', mel: A4, lead: 'flautaPan', voz2: 'violoncelo', voz2Vol: 0.085, contra: 'C4:16 | B3:16 | A3:8 C4:8 | C4:8 G3:8 | F3:8 A3:8 | E3:8 C4:8 | B3:16 | B3:8 D4:8', desenho: 'dedilhado', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.9, 1.0] },
    { acordes: 'C G/B F C Dm Em F E', mel: B4, lead: 'flauta', dobra: ['ocarina', -12, 0.4], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'E4:8 G4:8 | D4:16 | C4:8 F4:8 | E4:16 | F4:8 D4:8 | B3:8 E4:8 | A3:8 C4:8 | B3:8 G#3:8', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', bat: 'leve', pad: 'pad', padVol: 0.032, din: [0.95, 1.1], brilho: 'sinoVidro' },
    { acordes: 'Am G F C/E Dm Am E Am', mel: 'E5:6 D5:2 C5:4 A4:4 | B4:6 C5:2 B4:4 G4:4 | A4:6 B4:2 C5:4 F5:4 | E5:12 r:4 | D5:6 E5:2 F5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | B4:8 G#4:8 | A4:16', lead: 'violoncelo', corte: 1400, voz2: 'celesta', voz2Vol: 0.028, contra: 'r:8 A5:8 | r:8 D5:8 | r:8 A5:8 | r:12 G5:4 | r:8 A5:8 | r:8 E5:8 | r:8 B5:8 | E5:16', desenho: 'calmo', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.88, 0.55] }
]);

// ───── 5. SOB O CÉU DE INVERNO (frio e noite) ─────
const A5 = 'B4:8 E5:4 G5:4 | G5:6 F#5:2 E5:8 | D5:8 G5:4 B5:4 | A5:12 F#5:4 | G5:8 E5:4 B4:4 | C5:6 E5:2 G5:8 | F#5:8 E5:4 C5:4 | D#5:8 F#5:8';
const OBRA_INVERNO = obra('sob-o-ceu-de-inverno', 64, 16, [
    { acordes: 'Emadd9 Cmaj7 Emadd9 Cmaj7', desenho: 'calmo', acomp: 'cristal', acompVol: 0.035, pad: 'padGelo', din: [0.6, 0.85], brilho: 'sinoGelo' },
    { acordes: 'Em Cmaj7 G D Em C Am B7', mel: A5, lead: 'celesta', leadVol: 0.12, desenho: 'calmo', acomp: 'harpa', baixo: 'longo', pad: 'padGelo', din: [0.8, 0.95] },
    { acordes: 'Em Cmaj7 G D Em C Am B7', mel: A5, lead: 'violoncelo', corte: 1500, voz2: 'celesta', voz2Vol: 0.035, contra: 'r:8 G5:4 B5:4 | r:8 B5:4 G5:4 | r:8 D6:4 B5:4 | r:8 D6:4 A5:4 | r:8 B5:4 E6:4 | r:8 E6:4 C6:4 | r:8 C6:4 A5:4 | r:8 B5:4 F#5:4', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', pad: 'pad', din: [0.92, 1.05] },
    { acordes: 'C D Bm Em C D B7 B7', mel: 'E5:4 G5:4 C6:8 | D6:6 C6:2 A5:8 | B5:6 A5:2 F#5:4 D5:4 | G5:12 B5:4 | C6:4 B5:4 G5:4 E5:4 | F#5:4 A5:4 D6:8 | D#6:12 B5:4 | B5:16', lead: 'flauta', dobra: ['sinoGelo', 12, 0.1], voz2: 'violoncelo', voz2Vol: 0.09, contra: 'G3:8 C4:8 | A3:8 D4:8 | D4:16 | B3:8 E4:8 | E4:16 | D4:8 F#4:8 | D#4:16 | F#4:8 A3:8', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', bat: 'leve', pad: 'coro', padVol: 0.025, din: [0.98, 1.12], virada: 'sininhos', brilho: 'sinoGelo' },
    { acordes: 'Em Cmaj7 Am B7 Em Em', mel: 'B4:8 E5:4 G5:4 | G5:6 F#5:2 E5:8 | C5:8 E5:8 | D#5:8 F#5:8 | E5:16 | E5:16', lead: 'celesta', leadVol: 0.12, desenho: 'calmo', acomp: 'cristal', acompVol: 0.032, baixo: 'longo', pad: 'padGelo', din: [0.85, 0.5] }
]);

// ───── 6. A ÚLTIMA MURALHA (Lua de Sangue) ─────
const A6 = 'D5:6 E5:2 F5:4 A5:4 | Bb5:8 A5:4 F5:4 | G5:6 A5:2 Bb5:4 D6:4 | C#6:8 A5:8 | D6:6 C6:2 A5:4 F5:4 | F5:4 G5:4 Bb5:8 | G5:4 F5:4 E5:4 D5:4 | C#5:8 E5:8';
const B6 = 'F5:8 A5:8 | G5:8 E5:4 C5:4 | D5:6 F5:2 A5:8 | Bb5:8 D6:8 | C6:8 A5:4 F5:4 | E5:6 G5:2 C6:8 | D6:4 Bb5:4 G5:4 D5:4 | E5:8 C#6:8';
const OBRA_MURALHA = obra('a-ultima-muralha', 100, 16, [
    { acordes: 'Dm Dm Bb A', desenho: 'ostinato', acomp: 'violoncelo', acompVol: 0.05, bat: 'pulsar', din: [0.6, 1.0], virada: 'taiko' },
    { acordes: 'Dm Bb Gm A Dm Bb Gm A', mel: A6, lead: 'violoncelo', leadVol: 0.18, corte: 1800, desenho: 'ostinato', acomp: 'pizzicato', baixo: 'andante', bat: 'pulsar', pad: 'pad', din: [0.85, 1.0], virada: 'tom' },
    { acordes: 'Dm Bb Gm A Dm Bb Gm A', mel: A6, lead: 'metais', leadVol: 0.09, voz2: 'violoncelo', voz2Vol: 0.085, contra: 'A3:8 D4:8 | D4:8 F4:8 | D4:16 | E4:8 C#4:8 | F4:8 A4:8 | D4:16 | Bb3:8 D4:8 | A3:8 C#4:8', desenho: 'ostinato', acomp: 'pizzicato', baixo: 'pulso', baixoVol: 0.11, bat: 'guerra', pad: 'pad', din: [0.9, 1.0], virada: 'taiko' },
    { acordes: 'F C Dm Bb F C Gm A', mel: B6, lead: 'flauta', dobra: ['coro', -12, 0.45], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'C4:8 F4:8 | E4:16 | F4:8 D4:8 | F4:16 | A4:8 C4:8 | G4:8 E4:8 | D4:16 | C#4:16', desenho: 'harpejo', acomp: 'harpa', baixo: 'longo', pad: 'coro', padVol: 0.025, din: [0.65, 1.05], virada: 'taiko', brilho: 'sino' },
    { acordes: 'Dm Bb Gm A Dm Bb Gm A', mel: A6, lead: 'metais', leadVol: 0.095, dobra: ['coro', 0, 0.6], voz2: 'violoncelo', voz2Vol: 0.09, contra: 'F4:4 A4:4 D4:8 | D4:4 F4:4 Bb4:8 | G4:4 Bb4:4 D4:8 | E4:4 A4:4 C#4:8 | A4:4 F4:4 D4:8 | Bb4:4 F4:4 D4:8 | D4:4 G4:4 Bb4:8 | A4:8 C#5:8', desenho: 'ostinato', acomp: 'pluck', acompVol: 0.04, baixo: 'pulso', baixoVol: 0.11, bat: 'guerra', pad: 'pad', din: [1.0, 1.1], virada: 'taiko', brilho: 'sinoGrave' },
    { acordes: 'Bb A Dm Dm', mel: 'D6:8 Bb5:8 | C#6:8 E5:8 | D5:16 | D5:16', lead: 'violoncelo', corte: 1600, desenho: 'calmo', acomp: 'harpa', baixo: 'longo', bat: 'pulsar', pad: 'coro', din: [0.95, 0.6] }
]);
OBRA_MURALHA.sangue = true;

const OBRAS_DIA = [OBRA_AMANHECER, OBRA_VALSA, OBRA_SERRA];
const OBRAS_NOITE = [OBRA_FOGUEIRA, OBRA_INVERNO];
TRILHAS_SANGUE.unshift(OBRA_MURALHA);
TRILHAS_FRIO_NOITE.push(OBRA_INVERNO);

// ───────── REGIÕES: escolhem a coletânea de acordo com o lugar ─────────
// definirRegiaoMusical('outono' | 'mata' | 'rio' | 'montanha') força uma região; null volta ao automático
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
        for (const [dx, dy] of [[0, 0], [170, 0], [-170, 0], [0, 170], [0, -170]]) {
            if (isInRiver(player.x + dx, player.y + dy)) return 'rio';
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
const misturas = new Map(); // mantém a mesma lista (e a mesma ordem sorteada) durante a partida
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
let baseAtual = null, pedirVitoria = false;
function escolherTrilha(base, noturno, normal) {
    const inicio = barra === 0 && repeticoesCiclo === 0;
    // troca só no começo de uma música, ou na hora se mudou o período/clima
    if (cfgAtual && !inicio && base === baseAtual) return cfgAtual;
    if (cfgAtual && base !== baseAtual) { barra = 0; repeticoesCiclo = 0; } // música nova sempre do começo
    baseAtual = base;
    if (pedirVitoria && !noturno) { pedirVitoria = false; return FINAL_VITORIA; }
    // ⭐ uma a cada três músicas é uma das obras completas (inclusive a primeira da partida)
    if (normal && musicaIdx % 3 === 0) {
        const obras = embaralhada(noturno ? OBRAS_NOITE : OBRAS_DIA);
        return obras[(musicaIdx / 3) % obras.length];
    }
    const lista = normal ? listaDaRegiao(base, noturno) : base;
    if (base === TRILHAS_SANGUE && !ordens.has(base)) { embaralhada(base); const o = ordens.get(base); o.splice(o.indexOf(OBRA_MURALHA), 1); o.splice(musicaIdx % base.length, 0, OBRA_MURALHA); }
    return embaralhada(lista)[musicaIdx % lista.length];
}

// 🕯️ tela de morte: toca "Última Fogueira" uma única vez
let barrasMorte = 0;
function tocarDespedida() {
    if (!state.musicEnabled || barrasMorte >= FINAL_DESPEDIDA.acordes.length) return false;
    const agora = getAudioContext().currentTime;
    if (barrasMorte === 0 && passo !== 0) passo = 0;
    if (barrasMorte === 0) { barra = 0; passo = 0; repeticoesCiclo = 0; }
    if (tProx < agora - 0.15) tProx = agora + (barrasMorte === 0 ? 1.2 : 0.06);
    let n = 0;
    while (tProx < agora + 0.35 && barrasMorte < FINAL_DESPEDIDA.acordes.length && n++ < 8) {
        agendarBeat(FINAL_DESPEDIDA, 1, false);
        if (passo === 0) barrasMorte++;
    }
    return true;
}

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

let motivo = null; // ideia musical da trilha atual: ritmo + desenho, repetida e respondida

// desenho do motivo em graus da escala: quase sempre grau conjunto, no máximo um salto, sempre voltando ao centro
function criarMotivo(cfg) {
    const ritmo = cfg.ritmos[(Math.random() * cfg.ritmos.length) | 0];
    const contorno = [0];
    let grau = 0, saltou = false;
    let direcao = Math.random() < 0.65 ? 1 : -1;
    for (let k = 1; k < ritmo.length; k++) {
        if (k === Math.ceil(ritmo.length / 2) || Math.abs(grau) >= 3) direcao = grau > 0 ? -1 : 1;
        let delta = direcao;
        if (!saltou && Math.random() < 0.2) { delta = direcao * 2; saltou = true; }
        else if (Math.random() < 0.12) delta = 0;
        grau += delta;
        contorno.push(grau);
    }
    return { nome: cfg.nome, ritmo, contorno, ativo: true };
}

// Compassos pares fazem a PERGUNTA (terminam em suspenso); ímpares dão a RESPOSTA (repousam na fundamental)
function gerarMelodia(cfg, ac) {
    const pergunta = barra % 2 === 0;
    if (!motivo || motivo.nome !== cfg.nome) {
        motivo = criarMotivo(cfg);
        motivo.ativo = Math.random() <= cfg.probMel;
    } else if (pergunta) {
        motivo.ativo = Math.random() <= cfg.probMel; // a frase inteira toca ou descansa
    }
    if (!motivo.ativo) return {};

    const lo = cfg.raiz + 12, hi = cfg.raiz + 31;
    const notas = [];
    for (let o = 0; o < 2; o++) {
        for (const d of cfg.escala) {
            const m = cfg.raiz + 12 + o * 12 + d;
            if (m >= lo && m <= hi) notas.push(m);
        }
    }
    notas.sort((a, b) => a - b);
    const pcDe = m => (m - cfg.raiz + 120) % 12;
    const pcs = ac.q.map(x => (ac.r + x + 120) % 12);
    const tonsAcorde = notas.filter(m => pcs.includes(pcDe(m)));
    if (!tonsAcorde.length) return {};

    const base = notas.indexOf(perto(tonsAcorde, cfg.raiz + 19));
    const pcFund = (ac.r + 120) % 12;
    const fundamentais = tonsAcorde.filter(m => pcDe(m) === pcFund);
    const suspensas = tonsAcorde.filter(m => pcDe(m) !== pcFund);

    const resultado = {};
    const total = motivo.ritmo.length;
    let atual = notas[base];
    motivo.ritmo.forEach(([step, len], k) => {
        const idx = Math.max(0, Math.min(notas.length - 1, base + motivo.contorno[k]));
        let m = notas[idx];
        let dur = len;
        if (k === total - 1) {
            const alvos = pergunta ? suspensas : fundamentais;
            m = perto(alvos.length ? alvos : tonsAcorde, atual);
            if (!pergunta) dur = Math.max(len, 16 - step); // a resposta respira
        } else if (step % 8 === 0) {
            m = perto(tonsAcorde, m); // tempo forte apoiado no acorde
        } else if (!pergunta && k === total - 2) {
            // nota de passagem: prepara a chegada na fundamental por grau conjunto
            const alvo = perto(fundamentais.length ? fundamentais : tonsAcorde, atual);
            const i = notas.indexOf(alvo);
            m = notas[i + 1 < notas.length ? i + 1 : i - 1] ?? alvo;
        }
        atual = m;
        resultado[step] = { m, len: dur };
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

// 🥁 dinâmica natural: tempo 1 mais forte, tempo 3 em seguida, contratempos mais leves, com micro-variação
function acento(i) {
    const base = i === 0 ? 1.12 : i === 8 ? 1.05 : i % 4 === 0 ? 0.98 : i % 2 === 0 ? 0.9 : 0.8;
    return base * (0.95 + Math.random() * 0.1);
}
// leve imprecisão de quem toca (±5 ms); nunca antes do beat que está sendo agendado
const humano = t => Math.max(tProx, t + (Math.random() - 0.5) * 0.01);
// timbres que ficam estridentes no registro agudo
const AGUDOS = ['cristal', 'sinoVidro', 'sinoGelo', 'celesta', 'sino'];

function agendarBeat(cfg, fator, noturno) {
    if (cfg.compassos) { avancar(cfg, agendarObra(cfg, fator), noturno); return; }
    const sp = 60 / cfg.bpm / 4; // duração de 1/16
    const ac = cfg.acordes[barra % cfg.acordes.length];
    const v = cfg.v;

    if (passo === 0) {
        melodiaBar = cfg.tema ? melodiaEscrita(cfg) : gerarMelodia(cfg, ac);
        arpK = 0;
        const durBar = sp * (cfg.comp || 16) * 1.08;
        if (v.pad > 0) ac.q.forEach(q => {
            let m = cfg.raiz + ac.r + q;
            if (m < 50) m += 12; // abaixo disso o acorde embola com o baixo
            tocarInstrumento(cfg.padTipo || 'pad', mtof(m), v.pad * fator * Math.min(1, 3.3 / ac.q.length), durBar, true, cfg.padCorte, tProx);
        });
        if (noturno && v.pad > 0) {
            tocarInstrumento(cfg.padTipo || 'pad', mtof(cfg.raiz + ac.r + 12), v.pad * 0.5 * fator, durBar, true, cfg.padCorte * 1.4, tProx);
        }
    }

    const ARP_TONS = [0, 1, 2, 1];
    for (let s = 0; s < 4; s++) {
        const i = passo + s;
        const t = tProx + s * sp + ((i % 2 === 1) ? sp * (cfg.swing || 0) : 0);
        const ac1 = acento(i);
        const bumbo = cfg.kick.includes(i);

        // Baixo
        const off = cfg.baixo[i];
        if (off !== undefined) {
            let mb = cfg.raiz - 12 + ac.r + off;
            if (mb < 33) mb += 12;
            const abre = !bumbo ? 1 : cfg.kickTipo === 'taiko' ? 0.8 : 0.88; // cede espaço ao bumbo
            tocarInstrumento('baixo', mtof(mb), v.baixo * fator * abre * (0.5 + ac1 * 0.5), sp * (cfg.baixoLen || 2), true, 800, t);
        }

        // Arpejo
        if (cfg.arp.includes(i)) {
            const idx = ARP_TONS[arpK % ARP_TONS.length];
            const oit = (arpK % 8 >= 4) ? 12 : 0;
            let ma = cfg.raiz + 12 + ac.r + ac.q[idx] + oit;
            const agudo = AGUDOS.includes(cfg.arpTipo);
            if (agudo && ma > 88) ma -= 12;
            tocarInstrumento(cfg.arpTipo, mtof(ma), v.arp * fator * ac1 * (agudo ? 0.88 : 1), sp * 3, true, 2200, humano(t));
            arpK++;
        }

        // Melodia
        const n = melodiaBar[i];
        const tm = n ? humano(t) : t;
        const vm = 0.45 + ac1 * 0.55; // a melodia acentua com mais delicadeza
        if (n) {
            tocarInstrumento(cfg.leadTipo, mtof(n.m), v.lead * fator * vm, n.len * sp * 1.1, true, cfg.leadCorte, tm);
            if (cfg.harm) {
                const hm = harmonizar(cfg, n.m);
                if (hm) tocarInstrumento(cfg.leadTipo, mtof(hm), v.lead * cfg.harm * fator * vm * 0.85, n.len * sp * 1.05, true, cfg.leadCorte, tm + 0.012);
            }
        }

        // 🎻 Dobra da melodia e camadas extras (aparelhos fracos ficam só com a 1ª camada)
        const cheio = repeticoesCiclo > 0 && !isLowPerf;
        if (n && cfg.dobra && cheio) {
            tocarInstrumento(cfg.dobra.tipo, mtof(n.m + cfg.dobra.oit), v.lead * cfg.dobra.vol * fator * vm, n.len * sp * 1.05, true, cfg.leadCorte, tm + 0.014);
        }
        if (cfg.camadas) {
            cfg.camadas.forEach((c, k) => {
                if (!c.passos.includes(i) || (k > 0 && (isLowPerf || (k === cfg.camadas.length - 1 && !cheio)))) return;
                tocarInstrumento(c.tipo, mtof(cfg.raiz + ac.r + ac.q[c.grau] + c.oit), c.vol * fator * ac1, c.len * sp, true, 2000, humano(t));
            });
        }

        // 🎼 Contramelodia: entra só nos compassos de resposta (aparelhos fracos pulam)
        if (cfg.contra && !isLowPerf && barra % 2 === 1) {
            for (const [p, grau, len] of cfg.contra.notas) {
                if (p === i) tocarInstrumento(cfg.contra.tipo, mtof(cfg.raiz + ac.r + ac.q[grau] + cfg.contra.oit), cfg.contra.vol * fator, len * sp, true, 1800, humano(t));
            }
        }

        // Percussão
        if (cfg.kick.includes(i)) tocarPercussao(cfg.kickTipo || 'kick', v.kick * fator * (i === 0 ? 1.08 : 0.94), t);
        if (cfg.snare.length && cfg.snare.includes(i)) tocarPercussao(noturno ? 'snare' : 'clap', v.snare * fator * (0.95 + Math.random() * 0.1), t);
        if (cfg.hat.length && cfg.hat.includes(i)) tocarPercussao('hat', v.hat * fator * ac1, humano(t));
        if (cfg.shaker.includes(i)) tocarPercussao('shaker', v.hat * 0.55 * fator * ac1, humano(t));

        // Percussões extras da trilha (bongô, conga, madeira...)
        if (cfg.extra) {
            for (const e of cfg.extra) {
                if (e.passos.includes(i)) tocarPercussao(e.tipo, e.vol * fator * ac1, humano(t));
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

    avancar(cfg, sp, noturno);
}

function avancar(cfg, sp, noturno) {
    passo += 4;
    tProx += sp * 4;

    if (passo >= (cfg.comp || 16)) {
        passo = 0;
        barra++;
        if (barra >= cfg.acordes.length) {
            barra = 0;
            repeticoesCiclo++;
            if (repeticoesCiclo >= (cfg.vezes || 2)) {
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
        const base = sangue ? TRILHAS_SANGUE : lista;
        cfgAtual = escolherTrilha(base, noturno, !sangue && !chuva && !estaNoBiomaFrio());
    }
    const cfg = cfgAtual;

    agendarBeat(cfg, fatorAmbiente(), noturno);
}

// ───────── SONS NOVOS DEDUZIDOS DO ESTADO DO JOGO ─────────
const oncasVistas = new Map(), abelhasVistas = new Map();
let inventarioAntes = null, tinhaVaga = false, houveLuaSangue = false;
// ouro comum fica de fora: o som dele é o da picareta (picareta_ouro)
const RARO = /diam|ruby|rubi|esmeralda|emerald|cristal|crystal|rar[oe]|lend[aá]ri|legend|boss|core|n[uú]cleo/i;

function reiniciarNovosSons() {
    oncasVistas.clear(); abelhasVistas.clear();
    inventarioAntes = null; tinhaVaga = false; houveLuaSangue = false;
}

// 🐆 ferida (menos de 15% de vida) e morte
function gerenciarOncas(agoraMs) {
    const vistas = new Set();
    for (const j of jaguars) {
        if (!j) continue;
        const k = j.id ?? j;
        vistas.add(k);
        const hp = Number(j.hp);
        let r = oncasVistas.get(k);
        if (!r) { r = { viva: !!j.alive, max: 0, hp, prox: 0, x: j.x, y: j.y }; oncasVistas.set(k, r); }
        r.max = Math.max(r.max, Number(j.maxHp) || 0, hp || 0);
        const x = Number(j.x), y = Number(j.y);
        const andou = Math.hypot(x - r.x, y - r.y) > 0.5;
        if (r.viva && !j.alive) tocarOncaMorte(x, y);
        else if (j.alive && hp > 0 && hp / r.max < 0.15 && agoraMs >= r.prox && (andou || hp < r.hp)) {
            tocarOncaFerida(x, y);
            r.prox = agoraMs + 2200 + Math.random() * 1500;
        }
        Object.assign(r, { viva: !!j.alive, hp, x, y });
    }
    for (const [k, r] of oncasVistas) {
        if (vistas.has(k)) continue;
        if (r.viva && r.hp / r.max < 0.15) tocarOncaMorte(r.x, r.y); // sumiu da lista já quase morta
        oncasVistas.delete(k);
    }
}

// 🐦🐝 abelha que some bem ao lado de um pássaro = foi apanhada
function gerenciarCacaAbelhas() {
    const vistas = new Set();
    for (const b of bees) {
        if (!b || b.active === false || b.alive === false) continue;
        const k = b.id ?? b;
        vistas.add(k);
        abelhasVistas.set(k, { x: Number(b.x), y: Number(b.y) });
    }
    const sumidas = [];
    for (const [k, p] of abelhasVistas) if (!vistas.has(k)) { sumidas.push(p); abelhasVistas.delete(k); }
    if (sumidas.length > 3) return; // lista recriada: não é caçada
    for (const p of sumidas) {
        if (birds.some(a => a && a.active !== false && (a.x - p.x) * (a.x - p.x) + (a.y - p.y) * (a.y - p.y) < 40 * 40)) tocarPassaroPegaAbelha(p.x, p.y);
    }
}

// 🎒 item raro, inventário cheio e timbre do minério
function gerenciarInventario() {
    const slots = player.slots;
    if (!Array.isArray(slots)) return;
    const agora = new Map();
    let vagas = 0;
    for (const s of slots) {
        if (!s || !s.id) { vagas++; continue; }
        agora.set(s.id, (agora.get(s.id) || 0) + (Number(s.count ?? s.qty ?? s.amount ?? s.quantity ?? 1) || 0));
    }
    if (inventarioAntes) {
        let raro = false;
        for (const [id, n] of agora) {
            if (n <= (inventarioAntes.get(id) || 0)) continue;
            tocarMineracaoAutomatica(id);
            if (!inventarioAntes.has(id) && RARO.test(String(id))) raro = true; // só quando entra um item que não estava na mochila
        }
        if (raro) tocarItemRaro();
        if (tinhaVaga && vagas === 0) tocarInventarioCheio();
    }
    inventarioAntes = agora;
    tinhaVaga = vagas > 0;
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

// além deste raio nenhum som ou música de zumbi/chefe reage (maior limite usado: chegada do chefe de lava)
const RAIO_ZUMBI = 2400, RAIO_ZUMBI2 = RAIO_ZUMBI * RAIO_ZUMBI;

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
        const dx = x - px, dy = y - py;
        const d2 = dx * dx + dy * dy;
        reg.d = d2 < RAIO_ZUMBI2 ? Math.hypot(dx, dy) : Infinity;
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
                if (r.tipo === 'lava' && (r.x - x) * (r.x - x) + (r.y - y) * (r.y - y) < 180 * 180) { tocarSomChefe('lava', 'invocar', r.x, r.y); break; }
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
    gerenciarOncas(agoraMs);
    gerenciarCacaAbelhas();
    gerenciarInventario();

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
    let minD2 = 380 * 380, minD = Infinity, dx = 0; // 380 = alcance do zumbido
    if (Number.isFinite(px) && Number.isFinite(py)) {
        for (let i = 0; i < bees.length; i++) {
            const b = bees[i];
            if (!b) continue;
            const ex = Number(b.x) - px, ey = Number(b.y) - py;
            const d2 = ex * ex + ey * ey;
            if (d2 < minD2) { minD2 = d2; dx = ex; } // NaN nunca passa
        }
        if (minD2 < 380 * 380) minD = Math.sqrt(minD2);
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
        if (voa && antes === false && Number.isFinite(x) && Number.isFinite(y)) {
            const dx = x - Number(player.x), dy = y - Number(player.y);
            if (dx * dx + dy * dy > 900 * 900) continue; // fora do alcance do bater de asas
            novos++; cx += x; cy += y;
        }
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
            if (state.isGameStarted && player.dead && tocarDespedida()) {
                proximo = 60;
            } else {
                tProx = 0;
                proximo = 500;
            }
            cfgAtual = null; pedirVitoria = false;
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
            reiniciarNovosSons();
            if (!state.isGameStarted) garantirVentoMenu(); // menu inicial: ventinho de floresta (após o 1º clique)
            vozesZumbi.clear();
            zumbiIniciado = false;
            mordeuAntes = false;
            ultimoDia = null;
        } else {
            if (barrasMorte > 0) { barrasMorte = 0; barra = 0; passo = 0; repeticoesCiclo = 0; tProx = 0; }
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
            // 🌅 sobreviveu à Lua de Sangue: comemora quando o dia chega
            if (sangue) houveLuaSangue = true;
            const venceuLua = houveLuaSangue && state.isDay && !sangue;
            if (venceuLua) { houveLuaSangue = false; pedirVitoria = true; cfgAtual = null; tocarSobreviveuLuaDeSangue(); }
            if (mudouDia && state.isDay) setTimeout(() => { if (state.isGameStarted && !player.dead) tocarCoroDaManha(); }, venceuLua ? 5500 : 3200);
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
                        if (venceuLua) {
                            tProx = agora + 6.0; // a fanfarra da vitória toca sozinha
                        } else if (stinger) {
                            tocarStinger(stinger);
                            tProx = agora + 3.0; // deixa o stinger respirar antes da trilha
                        } else {
                            tProx = Math.min(tProx, agora + 0.8);
                        }
                    } else {
                        tProx = venceuLua ? agora + 6.0 : Math.min(tProx, agora + 0.8);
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
    reiniciarNovosSons();
    ordens.clear(); misturas.clear(); baseAtual = null; pedirVitoria = false; barrasMorte = 0;
    tProx = 0; melodiaBar = {}; arpK = 0; ultimoM = null; motivo = null; ultimoDia = null; ultimoSangue = false;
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