// 🎵 MÚSICA PROCEDURAL (sequenciador com baixo, arpejo, pad, melodia e percussão) + SONS AMBIENTE

import {
    iniciarDroneAmbiente, pararDroneAmbiente, tocarCantoDeGrilo, tocarPioPassaro, tocarCoruja,
    tocarInstrumento, tocarPercussao, getAudioContext,
    tocarStinger, atualizarSomTocha, atualizarSomRio, tocarSom, SONS, tocarSomZumbi
} from './sounds.js';
import { DAY_DURATION } from '../core/constants.js';
import { jaguars, state } from '../core/state.js';
import { player } from '../entities/player.js';
import { getMeuSocketId } from '../net/multiplayer.js';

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
    if (Math.random() < 0.008) {
        tocarCantoDeGrilo();
    }
    // coruja: o cooldown mínimo (45 s) é garantido dentro de tocarCoruja; some na Lua de Sangue
    if (!state.isBloodMoon && Math.random() < 0.0004) {
        tocarCoruja();
    }
}

export function gerenciarSonsDiurnos(passouUmSegundo) {
    if (!state.isGameStarted || player.dead || !state.isDay || state.isRaining) return;
    if (passouUmSegundo) {
        state.passaroSoundTimer++;
        if (state.passaroSoundTimer >= 12) {
            state.passaroSoundTimer = 0;
            if (Math.random() < 0.7) {
                tocarPioPassaro();
                if (Math.random() < 0.4) setTimeout(tocarPioPassaro, 220);
            }
        }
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

// 🌞 Trilhas do dia (cada uma: progressão de 4 acordes, baixo, arpejo, percussão)
const TRILHAS_DIA = [
    {
        nome: 'manha-solar', bpm: 108, raiz: 60, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.10,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 12: 0, 14: 7 }, baixoLen: 2,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'marimba',
        leadTipo: 'kalimba', leadCorte: 2400, padCorte: 900,
        kick: [0, 8, 10], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        ritmos: RITMOS_DIA, probMel: 0.92,
        v: { lead: 0.20, arp: 0.07, baixo: 0.20, pad: 0.045, kick: 0.20, snare: 0.10, hat: 0.04 }
    },
    {
        nome: 'tarde-calma', bpm: 96, raiz: 57, escala: [0, 2, 3, 5, 7, 8, 10], swing: 0,
        acordes: [{ r: 0, q: [0, 3, 7] }, { r: -4, q: [0, 4, 7] }, { r: 3, q: [0, 4, 7] }, { r: -2, q: [0, 4, 7] }],
        baixo: { 0: 0, 6: 0, 8: 7, 12: 0 }, baixoLen: 3,
        arp: [0, 3, 6, 10, 12], arpTipo: 'kalimba',
        leadTipo: 'marimba', leadCorte: 2200, padCorte: 800,
        kick: [0, 10], snare: [8], hat: [4, 12], shaker: [2, 6, 10, 14],
        ritmos: RITMOS_DIA, probMel: 0.85,
        v: { lead: 0.20, arp: 0.075, baixo: 0.19, pad: 0.05, kick: 0.17, snare: 0.08, hat: 0.035 }
    },
    {
        nome: 'aventura', bpm: 116, raiz: 55, escala: [0, 2, 4, 5, 7, 9, 11], swing: 0.12,
        acordes: [{ r: 0, q: [0, 4, 7] }, { r: -3, q: [0, 3, 7] }, { r: 5, q: [0, 4, 7] }, { r: 7, q: [0, 4, 7] }],
        baixo: { 0: 0, 2: 0, 4: 12, 6: 0, 8: 7, 10: 0, 12: 12, 14: 7 }, baixoLen: 1.6,
        arp: [0, 2, 4, 6, 8, 10, 12, 14], arpTipo: 'marimba',
        leadTipo: 'pluck', leadCorte: 1800, padCorte: 1000,
        kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], shaker: [1, 3, 5, 7, 9, 11, 13, 15],
        ritmos: RITMOS_DIA, probMel: 0.95,
        v: { lead: 0.17, arp: 0.065, baixo: 0.20, pad: 0.04, kick: 0.22, snare: 0.11, hat: 0.04 }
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
    }
];

// 🩸 LUA DE SANGUE: música exclusiva (escala frígia/diminuta, batida de coração, cello e stabs dissonantes)
const TRILHA_LUA_SANGUE = {
    nome: 'lua-de-sangue', bpm: 80, raiz: 45, escala: [0, 1, 3, 5, 6, 8, 10], swing: 0,
    acordes: [{ r: 0, q: [0, 3, 6] }, { r: 1, q: [0, 3, 7] }, { r: -2, q: [0, 3, 6] }, { r: 6, q: [0, 3, 6] }],
    baixo: { 0: 0, 3: 0, 8: 0, 11: 1, 14: 0 }, baixoLen: 4,
    arp: [0, 3, 6, 10, 14], arpTipo: 'sino',
    leadTipo: 'violoncelo', leadCorte: 750, padCorte: 600,
    kick: [0, 2, 8, 10], kickTipo: 'kickSuave', snare: [4, 12], hat: [], shaker: [6, 14],
    stab: [0],
    ritmos: RITMOS_NOITE, probMel: 0.8,
    v: { lead: 0.2, arp: 0.05, baixo: 0.22, pad: 0.07, kick: 0.24, snare: 0.1, hat: 0.03 }
};

// 🌿 TEMA RARO DE ESPERANÇA (ESTILO GREEN HELL) — f: Hz, d: duração (s), w: espera (ms)
const TRILHA_ESPERANCA = [
    { f: 293.66, d: 0.9, w: 750 },
    { f: 349.23, d: 0.8, w: 750 },
    { f: 440.00, d: 1.5, w: 1400 },
    { f: 523.25, d: 0.9, w: 750 },
    { f: 440.00, d: 0.8, w: 750 },
    { f: 392.00, d: 0.8, w: 750 },
    { f: 440.00, d: 1.8, w: 1600 },

    { f: 392.00, d: 0.9, w: 750 },
    { f: 349.23, d: 0.8, w: 750 },
    { f: 329.63, d: 1.2, w: 1100 },
    { f: 293.66, d: 1.6, w: 1400 },
    { f: 261.63, d: 1.1, w: 900 },
    { f: 293.66, d: 3.2, w: 2800 },

    { f: 349.23, d: 0.9, w: 750 },
    { f: 392.00, d: 0.8, w: 750 },
    { f: 440.00, d: 1.2, w: 1100 },
    { f: 523.25, d: 1.1, w: 900 },
    { f: 587.33, d: 1.8, w: 1600 },
    { f: 523.25, d: 1.2, w: 1100 },
    { f: 440.00, d: 1.5, w: 1300 },
    { f: 392.00, d: 1.4, w: 1200 },
    { f: 293.66, d: 3.8, w: 3400 }
];
// Acordes de pad sob o tema de esperança (índice da nota onde entram)
const PADS_ESPERANCA = {
    0: { notas: [50, 57, 62], dur: 6.9 },
    7: { notas: [46, 53, 58], dur: 7.9 },
    13: { notas: [53, 57, 60], dur: 12.3 }
};

// 🐆 RITMO DE PERSEGUIÇÃO DA ONÇA (notas MIDI por passo de 1/16)
const CHASE_BPM = 150;
const CHASE_BAIXO = { 0: 45, 2: 45, 4: 45, 6: 50, 7: 50, 8: 52, 9: 50, 10: 48, 12: 43, 14: 43 };

// ───────────────────────── SEQUENCIADOR ─────────────────────────
let musicaIdx = 0, barra = 0, passo = 0, repeticoesCiclo = 0, notaIdx = 0;
let tProx = 0;            // tempo de áudio do próximo beat a agendar
let melodiaBar = {};      // melodia gerada para o compasso atual
let arpK = 0, ultimoM = null, ultimoDia = null;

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

function agendarBeat(cfg, fator, noturno) {
    const sp = 60 / cfg.bpm / 4; // duração de 1/16
    const ac = cfg.acordes[barra % cfg.acordes.length];
    const v = cfg.v;

    if (passo === 0) {
        melodiaBar = gerarMelodia(cfg, ac);
        arpK = 0;
        const durBar = sp * 16 * 1.08;
        ac.q.forEach(q => {
            tocarInstrumento('pad', mtof(cfg.raiz + ac.r + q), v.pad * fator, durBar, true, cfg.padCorte, tProx);
        });
        if (noturno) {
            tocarInstrumento('pad', mtof(cfg.raiz + ac.r + 12), v.pad * 0.5 * fator, durBar, true, cfg.padCorte * 1.4, tProx);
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
        }

        // Percussão
        if (cfg.kick.includes(i)) tocarPercussao(cfg.kickTipo || 'kick', v.kick * fator, t);
        if (cfg.snare.length && cfg.snare.includes(i)) tocarPercussao(noturno ? 'snare' : 'clap', v.snare * fator, t);
        if (cfg.hat.length && cfg.hat.includes(i)) tocarPercussao('hat', v.hat * fator, t);
        if (cfg.shaker.includes(i)) tocarPercussao('shaker', v.hat * 0.55 * fator, t);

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
                if (cfg.nome !== 'lua-de-sangue') {
                    if (Math.random() < 0.10) state.tocandoEsperanca = true;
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

        const b = CHASE_BAIXO[i];
        if (b !== undefined) tocarInstrumento('sawtooth', mtof(b), 0.22, sp * 1.7, true, 800, t);

        if (i % 4 === 0) tocarPercussao('kick', 0.26, t);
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
    return fator;
}

function agendarEsperanca() {
    const item = TRILHA_ESPERANCA[notaIdx];
    const pad = PADS_ESPERANCA[notaIdx];
    const fator = fatorAmbiente();
    if (pad) {
        pad.notas.forEach(m => tocarInstrumento('pad', mtof(m), 0.05 * fator, pad.dur, true, 800, tProx));
    }
    tocarInstrumento('violao', item.f, 0.24 * fator, item.d, true, 1500, tProx);
    tProx += item.w / 1000;
    notaIdx++;

    if (notaIdx >= TRILHA_ESPERANCA.length) {
        notaIdx = 0;
        state.tocandoEsperanca = false;
        tProx += 10 + Math.random() * 4; // silêncio após o tema
    }
}

function planejar(oncaAtiva) {
    // 1. PERSEGUIÇÃO DA ONÇA (exclusivamente quando está caçando o JOGADOR)
    if (oncaAtiva) {
        if (state.estadoPerseguicao !== "cacando") {
            state.estadoPerseguicao = "cacando";
            state.fadeAcalmandoPasso = 0;
            state.tocandoEsperanca = false;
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
    const lista = noturno ? TRILHAS_NOITE : TRILHAS_DIA;
    const cfg = sangue ? TRILHA_LUA_SANGUE : lista[musicaIdx % lista.length];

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
        vozesZumbi.clear();
        zumbiIniciado = false;
        return;
    }
    const vistos = new Set();
    for (const z of lista) {
        if (!z || !z.active) continue; // zumbis inativos ficam no array: contam como mortos/ausentes
        const x = Number(z.x), y = Number(z.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        const chave = z.id ?? z;
        vistos.add(chave);
        const tipo = tipoZumbi(z);
        let reg = vozesZumbi.get(chave);
        if (!reg) {
            reg = { prox: agoraMs + rndM(500, 4500) };
            vozesZumbi.set(chave, reg);
        }
        reg.x = x; reg.y = y; reg.tipo = tipo;
        reg.d = Math.hypot(x - px, y - py);
        if (reg.d < 750 && agoraMs >= reg.prox && agoraMs - ultimaVozZumbi > 250) {
            ultimaVozZumbi = agoraMs;
            tocarSomZumbi(tipo, x, y, 'voz');
            reg.prox = agoraMs + (tipo === 'brute' ? rndM(4500, 9000) : tipo === 'normal' ? rndM(5000, 11000) : rndM(3500, 8000));
        }
    }
    // zumbis que sumiram da lista (ou foram marcados como mortos) perto do jogador = morte
    const mortos = [];
    for (const [chave, reg] of vozesZumbi) {
        if (!vistos.has(chave)) {
            vozesZumbi.delete(chave);
            if (reg.d < 650) mortos.push(reg);
        }
    }
    // reset em massa (reiniciar partida, trocar de mundo) não toca nada
    if (zumbiIniciado && mortos.length <= 6) {
        mortos.slice(0, 3).forEach(r => tocarSomZumbi(r.tipo, r.x, r.y, 'morte'));
    }
    zumbiIniciado = true;
}

function gerenciarAmbiente(agoraMs) {
    atualizarSomTocha(segurandoTocha());

    // alerta quando o peixe morde o anzol (só na borda de subida)
    const morde = !!(state.isFishing && state.fishBite);
    if (morde && !mordeuAntes) tocarSom(SONS.pesca_mordeu);
    mordeuAntes = morde;

    gerenciarZumbis(agoraMs);
}

let ultimoSangue = false;

function tick() {
    let proximo = 60;
    try {
        if (!state.isGameStarted || player.dead) {
            tProx = 0;
            proximo = 500;
            atualizarSomTocha(false);
            atualizarSomRio(false);
            vozesZumbi.clear();
            zumbiIniciado = false;
            mordeuAntes = false;
            ultimoDia = null;
        } else {
            const ctx = getAudioContext();
            const agora = ctx.currentTime;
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
                if ((mudouDia || mudouSangue) && !onca && state.estadoPerseguicao === "normal") {
                    barra = 0; passo = 0; repeticoesCiclo = 0; notaIdx = 0;
                    state.tocandoEsperanca = false;
                    if (mudouDia) {
                        musicaIdx++;
                        // na entrada da Lua de Sangue não toca a flauta calma do anoitecer
                        const stinger = state.isDay ? 'amanhecer' : (sangue ? null : 'anoitecer');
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
    state.estadoPerseguicao = "normal";
    state.passoPerseguicao = 0;
    state.fadeAcalmandoPasso = 0;
    state.tocandoEsperanca = false;
    tick();
}

export function pararMusicaProcedural() {
    pararDroneAmbiente();
    atualizarSomTocha(false);
    if (state.melodiaInterval) {
        clearTimeout(state.melodiaInterval);
        state.melodiaInterval = null;
    }
}
