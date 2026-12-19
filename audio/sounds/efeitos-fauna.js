// 🦫🐊 Sons da fauna do rio + mundo (capivara, jacaré, plantio, estruturas, raio, abelhas, ninho, toca)
// ⚙️ Todas as opções de síntese são criadas UMA vez aqui no módulo e reutilizadas (só t e f0 mudam),
//    porque tom/ruido/rosnar/glide leem o objeto de forma síncrona. Tocar um som não cria objetos de opções.
// Posição (volume por distância, pan por dx, low-pass) e sfxAtivo() já são tratados pelo tocarSom().
import { isLowPerf } from '../../core/state.js';
import { rnd } from './nucleo.js';
import { LIMITE_SOM_MS, SFX } from './registro.js';
import { glide, rosnar, ruido, tom } from './sintese.js';

const lp = (f, f1) => ({ tipo: 'lowpass', f, f1 });
const bp = (f, q, f1) => ({ tipo: 'bandpass', f, q, f1 });
const hp = (f) => ({ tipo: 'highpass', f });

function T(ctx, t, o) { o.t = t; tom(ctx, o); }
function R(ctx, t, o) { o.t = t; ruido(ctx, o); }
function G(ctx, t, o) { o.t = t; glide(ctx, o); }

function registrar(id, limiteMs, fn) {
    SFX[id] = fn;
    LIMITE_SOM_MS[id] = limiteMs;
}

// ───────────── 🦫 CAPIVARA ─────────────
const alarmeA = { pontos: [[0, 1900], [0.045, 3150], [0.13, 2650]], dur: 0.15, vol: 0.13, atk: 0.008, rev: 0.28 };
const alarmeH = { pontos: [[0, 3800], [0.045, 6300], [0.13, 5300]], dur: 0.12, vol: 0.022, atk: 0.008, rev: 0.28 };
const alarmeAr = { dur: 0.14, vol: 0.028, atk: 0.01, rev: 0.2, filtro: bp(2900, 7) };
registrar("FAUNA_CAPIVARA_ALARME", 450, (ctx, t) => {
    G(ctx, t, alarmeA); G(ctx, t, alarmeH); R(ctx, t, alarmeAr);
    G(ctx, t + 0.19, alarmeA); R(ctx, t + 0.19, alarmeAr);
});

const mastigaCrec = { branco: true, dur: 0.055, vol: 0.038, atk: 0.003, filtro: bp(2300, 1.6, 1200) };
const mastigaMand = { dur: 0.07, vol: 0.045, atk: 0.006, filtro: lp(620, 260) };
registrar("FAUNA_CAPIVARA_MASTIGA", 520, (ctx, t) => {
    for (let i = 0; i < 3; i++) {
        const k = t + i * rnd(0.13, 0.18);
        R(ctx, k, mastigaCrec); R(ctx, k + 0.025, mastigaMand);
    }
});

const chapCorpo = { dur: 0.3, vol: 0.065, atk: 0.025, rev: 0.15, filtro: bp(850, 0.8, 380) };
const chapGota = { f0: 500, f1: 950, glide: 0.05, dur: 0.075, vol: 0.028, atk: 0.006, rev: 0.2 };
registrar("FAUNA_CAPIVARA_CHAPINHA", 380, (ctx, t) => {
    R(ctx, t, chapCorpo);
    chapGota.f0 = rnd(380, 620); chapGota.f1 = chapGota.f0 * 1.9;
    T(ctx, t + rnd(0.07, 0.18), chapGota);
});

const capMorte = { tipo: 'triangle', pontos: [[0, 980], [0.09, 1250], [0.48, 390]], dur: 0.52, vol: 0.09, atk: 0.015, rev: 0.3, vib: { f: 11, p: 35 }, filtro: lp(2600) };
const capQueda = { dur: 0.26, vol: 0.09, atk: 0.008, filtro: lp(430, 110) };
registrar("FAUNA_CAPIVARA_MORTE", 250, (ctx, t) => {
    G(ctx, t, capMorte); R(ctx, t + 0.4, capQueda);
});

// ───────────── 🐊 JACARÉ ─────────────
const sibAr = { branco: true, dur: 0.72, vol: 0.085, atk: 0.16, rel: 0.25, rev: 0.12, filtro: bp(3300, 1.1, 1700) };
const sibPeito = { dur: 0.75, vol: 0.14, atk: 0.2, rel: 0.25, rev: 0.12, filtro: lp(520, 230) };
const sibGarganta = { dur: 0.75, f: 58, vol: 0.19, corte: 520, pulso: 19, rev: 0.12 };
registrar("FAUNA_JACARE_SIBILO", 500, (ctx, t) => {
    R(ctx, t, sibAr); R(ctx, t, sibPeito); rosnar(ctx, t, sibGarganta);
});

const clac = { branco: true, dur: 0.05, vol: 0.19, atk: 0.001, rev: 0.12, filtro: bp(1900, 1.3, 700) };
const osso = { tipo: 'triangle', f0: 310, f1: 85, glide: 0.07, dur: 0.12, vol: 0.14, atk: 0.001, rev: 0.12 };
const peso = { f0: 105, f1: 34, glide: 0.22, dur: 0.4, vol: 0.34, atk: 0.003, rev: 0.16 };
const terraPo = { dur: 0.32, vol: 0.17, atk: 0.006, rev: 0.12, filtro: lp(950, 150) };
registrar("FAUNA_JACARE_MORDIDA_TERRA", 180, (ctx, t) => {
    R(ctx, t, clac); T(ctx, t, osso); T(ctx, t + 0.012, peso); R(ctx, t + 0.025, terraPo);
});

const aguaJato = { branco: true, dur: 0.55, vol: 0.14, atk: 0.018, rev: 0.28, filtro: bp(2400, 0.6, 620) };
const aguaMassa = { dur: 0.75, vol: 0.21, atk: 0.035, rev: 0.28, filtro: lp(1300, 210) };
const bolha = { f0: 240, f1: 620, glide: 0.065, dur: 0.095, vol: 0.045, atk: 0.008, rev: 0.25 };
registrar("FAUNA_JACARE_MORDIDA_AGUA", 180, (ctx, t) => {
    R(ctx, t, clac); T(ctx, t + 0.012, peso); R(ctx, t + 0.015, aguaJato); R(ctx, t + 0.03, aguaMassa);
    const nBolhas = isLowPerf ? 2 : 4;
    for (let i = 0; i < nBolhas; i++) {
        bolha.f0 = rnd(170, 360); bolha.f1 = bolha.f0 * rnd(2, 2.8);
        T(ctx, t + 0.25 + i * rnd(0.08, 0.14), bolha);
    }
});

const giroAgua = { dur: 0.6, vol: 0.19, atk: 0.12, rev: 0.25, filtro: bp(520, 0.7, 1250) };
const giroEspuma = { branco: true, dur: 0.45, vol: 0.055, atk: 0.1, rev: 0.25, filtro: bp(3100, 0.7, 1500) };
registrar("FAUNA_JACARE_GIRO", 500, (ctx, t) => {
    R(ctx, t, giroAgua); R(ctx, t + 0.06, giroEspuma);
    bolha.f0 = rnd(150, 290); bolha.f1 = bolha.f0 * 2.4;
    T(ctx, t + 0.3, bolha);
});

const rugidoA = { dur: 1.75, f: 47, vol: 0.34, corte: 620, pulso: 16, rev: 0.32 };
const rugidoB = { dur: 1.25, f: 63, vol: 0.19, corte: 780, pulso: 22, rev: 0.32 };
const rugidoSub = { pontos: [[0, 41], [0.55, 58], [1.7, 31]], dur: 1.75, vol: 0.2, atk: 0.25, rel: 0.6, rev: 0.15, vib: { f: 14, p: 5 } };
const rugidoAgua = { dur: 1.5, vol: 0.085, atk: 0.4, rev: 0.3, filtro: bp(360, 1.2, 780) };
registrar("FAUNA_JACARE_RUGIDO", 1200, (ctx, t) => {
    rosnar(ctx, t, rugidoA); rosnar(ctx, t + 0.28, rugidoB);
    G(ctx, t, rugidoSub); R(ctx, t + 0.15, rugidoAgua);
});

const jacMorteVoz = { dur: 1.4, f: 70, vol: 0.27, corte: 700, pulso: 12, rev: 0.28 };
const jacMorteQueda = { f0: 82, f1: 29, glide: 0.35, dur: 0.6, vol: 0.27, atk: 0.006, rev: 0.2 };
const jacMorteAr = { dur: 0.9, vol: 0.1, atk: 0.1, rev: 0.25, filtro: lp(900, 140) };
registrar("FAUNA_JACARE_MORTE", 300, (ctx, t) => {
    rosnar(ctx, t, jacMorteVoz); T(ctx, t + 0.9, jacMorteQueda); R(ctx, t + 0.9, jacMorteAr);
});

// ───────────── 🌱 PLANTIO E COLHEITA ─────────────
const semTerra = { dur: 0.19, vol: 0.085, atk: 0.012, filtro: lp(820, 230) };
const semGrao = { branco: true, dur: 0.05, vol: 0.025, atk: 0.003, filtro: bp(2700, 1.4) };
registrar("MUNDO_SEMENTE", 120, (ctx, t) => {
    R(ctx, t, semTerra); R(ctx, t + 0.09, semGrao); R(ctx, t + 0.16, semTerra);
});

const colFolha = { branco: true, dur: 0.22, vol: 0.052, atk: 0.035, filtro: bp(3600, 0.9, 1900) };
const colTalo = { tipo: 'triangle', f0: 740, f1: 260, glide: 0.04, dur: 0.07, vol: 0.075, atk: 0.001 };
const colPop = { f0: 520, f1: 880, glide: 0.07, dur: 0.14, vol: 0.06, atk: 0.006, rev: 0.2 };
registrar("MUNDO_COLHEITA", 140, (ctx, t) => {
    R(ctx, t, colFolha); T(ctx, t + 0.1, colTalo); T(ctx, t + 0.15, colPop);
});

const prontaA = { f0: 784, dur: 0.38, vol: 0.038, atk: 0.012, rev: 0.45 };
const prontaB = { f0: 1175, dur: 0.48, vol: 0.031, atk: 0.012, rev: 0.45 };
registrar("MUNDO_PLANTA_PRONTA", 700, (ctx, t) => {
    T(ctx, t, prontaA); T(ctx, t + 0.13, prontaB);
});

// ───────────── 🪵 ESTRUTURA LEVANDO DANO ─────────────
const danoToc = { tipo: 'triangle', f0: 190, f1: 72, glide: 0.09, dur: 0.17, vol: 0.14, atk: 0.002, rev: 0.1 };
const danoLasca = { branco: true, dur: 0.11, vol: 0.075, atk: 0.002, filtro: bp(1650, 1.2, 720) };
const danoRange = { tipo: 'sawtooth', f0: 150, f1: 105, dur: 0.24, vol: 0.023, atk: 0.04, filtro: bp(690, 4) };
registrar("MUNDO_ESTRUTURA_DANO", 130, (ctx, t) => {
    danoToc.f0 = rnd(165, 220);
    T(ctx, t, danoToc); R(ctx, t, danoLasca); T(ctx, t + 0.05, danoRange);
});

// ───────────── ⚡ ESTALO DO RAIO (soma com o trovão que já existe) ─────────────
const raioChicote = { branco: true, dur: 0.13, vol: 0.27, atk: 0.001, rev: 0.3, filtro: hp(1700) };
const raioZap = { tipo: 'sawtooth', f0: 2600, f1: 120, glide: 0.2, dur: 0.27, vol: 0.075, atk: 0.001, rev: 0.25, filtro: lp(4800, 600) };
const raioFaisca = { branco: true, dur: 0.045, vol: 0.085, atk: 0.001, rev: 0.2, filtro: bp(4700, 2) };
const raioChao = { f0: 130, f1: 33, glide: 0.3, dur: 0.55, vol: 0.27, atk: 0.003, rev: 0.25 };
registrar("MUNDO_RAIO_ESTALO", 220, (ctx, t) => {
    R(ctx, t, raioChicote); T(ctx, t, raioZap); T(ctx, t + 0.02, raioChao);
    const nFaiscas = isLowPerf ? 2 : 4;
    for (let i = 0; i < nFaiscas; i++) R(ctx, t + 0.12 + i * rnd(0.055, 0.12), raioFaisca);
});

// ───────────── 💨 FOGO SE APAGANDO ─────────────
const apagaChiado = { branco: true, dur: 0.85, vol: 0.075, atk: 0.025, rev: 0.18, filtro: bp(5200, 0.7, 1500) };
const apagaVapor = { dur: 0.65, vol: 0.055, atk: 0.08, rev: 0.18, filtro: lp(1500, 320) };
registrar("MUNDO_FOGO_APAGA", 450, (ctx, t) => {
    R(ctx, t, apagaChiado); R(ctx, t + 0.08, apagaVapor);
});

// ───────────── 🐝 ENXAME ATACANDO ─────────────
const zumA = { tipo: 'sawtooth', pontos: [[0, 175], [0.55, 292], [1.1, 215]], dur: 1.15, vol: 0.065, atk: 0.22, rel: 0.4, vib: { f: 24, p: 17 }, filtro: bp(690, 1.8) };
const zumB = { tipo: 'sawtooth', pontos: [[0, 224], [0.45, 345], [1.0, 255]], dur: 1.05, vol: 0.048, atk: 0.28, rel: 0.35, vib: { f: 31, p: 21 }, filtro: bp(880, 2) };
const zumAsas = { branco: true, dur: 0.95, vol: 0.02, atk: 0.25, filtro: bp(3300, 1.2) };
registrar("MUNDO_ABELHA_ENXAME", 900, (ctx, t) => {
    G(ctx, t, zumA); G(ctx, t + 0.06, zumB); R(ctx, t, zumAsas);
});

// ───────────── 🥚 NINHO E 🕳️ TOCA DESTRUÍDOS ─────────────
const cascaEstalo = { branco: true, dur: 0.04, vol: 0.085, atk: 0.001, filtro: bp(3900, 2.2) };
const galhos = { dur: 0.28, vol: 0.09, atk: 0.008, filtro: bp(1250, 0.9, 480) };
registrar("MUNDO_NINHO_QUEBRA", 200, (ctx, t) => {
    R(ctx, t, galhos); R(ctx, t + 0.04, cascaEstalo); R(ctx, t + 0.12, cascaEstalo); R(ctx, t + 0.17, cascaEstalo);
});

const tocaBaque = { f0: 115, f1: 38, glide: 0.28, dur: 0.48, vol: 0.21, atk: 0.008, rev: 0.15 };
const tocaTerra = { dur: 0.72, vol: 0.15, atk: 0.035, rev: 0.15, filtro: lp(760, 130) };
const tocaTorrao = { branco: true, dur: 0.07, vol: 0.045, atk: 0.003, filtro: bp(1500, 1.2) };
registrar("MUNDO_TOCA_DESABA", 250, (ctx, t) => {
    T(ctx, t, tocaBaque); R(ctx, t, tocaTerra);
    for (let i = 0; i < 3; i++) R(ctx, t + 0.22 + i * rnd(0.1, 0.17), tocaTorrao);
});

// ───────────── LOBO (rosnado de matilha, mordida e morte) ─────────────
const loboRosnado = { dur: 0.65, f: 112, vol: 0.2, corte: 1250, pulso: 31, rev: 0.18 };
const loboSopro = { dur: 0.5, vol: 0.08, atk: 0.1, rev: 0.15, filtro: bp(650, 1.3) };
registrar("FAUNA_LOBO_ROSNADO", 750, (ctx, t) => {
    loboRosnado.f = rnd(102, 126);
    rosnar(ctx, t, loboRosnado);
    R(ctx, t + 0.05, loboSopro);
});

const loboEstalo = { branco: true, dur: 0.035, vol: 0.18, atk: 0.001, rev: 0.1, filtro: bp(2300, 1.3, 900) };
const loboDente = { tipo: 'triangle', f0: 260, f1: 78, glide: 0.06, dur: 0.1, vol: 0.18, atk: 0.001 };
const loboBaque = { f0: 118, f1: 48, dur: 0.11, vol: 0.22, atk: 0.003 };
registrar("FAUNA_LOBO_MORDIDA", 160, (ctx, t) => {
    R(ctx, t, loboEstalo);
    T(ctx, t, loboDente);
    T(ctx, t + 0.01, loboBaque);
});

const loboGanido = { tipo: 'triangle', pontos: [[0, 560], [0.09, 680], [0.46, 210]], dur: 0.5, vol: 0.16, atk: 0.01, rev: 0.28, vib: { f: 15, p: 18 }, filtro: lp(2000) };
const loboQueda = { dur: 0.24, vol: 0.11, atk: 0.008, filtro: lp(480, 120) };
registrar("FAUNA_LOBO_MORTE", 300, (ctx, t) => {
    G(ctx, t, loboGanido);
    R(ctx, t + 0.35, loboQueda);
});

// ───────────── PANTERA NEGRA MINI-BOSS & DENTE-DE-SABRE (5+ variacoes) ─────────────
const PANTERA_FREQS = [58, 63, 54, 68, 60, 52];
const PANTERA_PULSOS = [20, 24, 18, 26, 22, 19];
const panteraRosn = { dur: 1.15, f: 60, vol: 0.44, corte: 780, pulso: 22, rev: 0.35 };
const panteraSub = { f0: 76, f1: 36, glide: 0.9, dur: 1.1, vol: 0.28, atk: 0.08, rel: 0.45, rev: 0.25 };
const panteraSopro = { branco: true, dur: 0.55, vol: 0.14, atk: 0.04, rev: 0.25, filtro: bp(2200, 1.3, 680) };
registrar("FAUNA_PANTERA_RUGIDO", 1100, (ctx, t) => {
    const idx = (Math.random() * PANTERA_FREQS.length) | 0;
    panteraRosn.f = PANTERA_FREQS[idx] * rnd(0.96, 1.04);
    panteraRosn.pulso = PANTERA_PULSOS[idx];
    rosnar(ctx, t, panteraRosn);
    T(ctx, t, panteraSub);
    R(ctx, t + 0.06, panteraSopro);
});

const panteraBaque = { f0: 110, f1: 42, glide: 0.14, dur: 0.2, vol: 0.38, atk: 0.003 };
const panteraGarra = { branco: true, dur: 0.12, vol: 0.24, atk: 0.002, rev: 0.15, filtro: bp(3400, 1.2, 1100) };
const panteraCort = { tipo: 'sawtooth', f0: 620, f1: 190, glide: 0.1, dur: 0.13, vol: 0.12, atk: 0.002, filtro: lp(1400) };
registrar("FAUNA_PANTERA_GARRA", 180, (ctx, t) => {
    T(ctx, t, panteraBaque);
    R(ctx, t, panteraGarra);
    T(ctx, t, panteraCort);
    if (!isLowPerf) R(ctx, t + 0.055, panteraGarra);
});

const SABRE_FREQS = [74, 82, 69, 86, 78, 71];
const SABRE_PULSOS = [17, 21, 16, 23, 19, 18];
const sabreRosn = { dur: 1.25, f: 76, vol: 0.42, corte: 1750, pulso: 18, rev: 0.4 };
const sabreGrito = { tipo: 'sawtooth', pontos: [[0, 185], [0.18, 295], [1.1, 88]], dur: 1.15, vol: 0.12, atk: 0.06, rel: 0.5, rev: 0.35, vib: { f: 11, p: 14 }, filtro: bp(820, 1.8, 360) };
const sabreAr = { branco: true, dur: 0.7, vol: 0.09, atk: 0.1, rev: 0.35, filtro: bp(2900, 1.2, 1100) };
registrar("FAUNA_SABRE_RUGIDO", 1100, (ctx, t) => {
    const idx = (Math.random() * SABRE_FREQS.length) | 0;
    sabreRosn.f = SABRE_FREQS[idx] * rnd(0.96, 1.04);
    sabreRosn.pulso = SABRE_PULSOS[idx];
    rosnar(ctx, t, sabreRosn);
    G(ctx, t + 0.04, sabreGrito);
    R(ctx, t + 0.08, sabreAr);
});

// ───────────── PEIXE ELETRICO & PEIXE-ESPINHO DO PANTANO ─────────────
const peixeArc = { tipo: 'sawtooth', f0: 240, f1: 140, glide: 0.22, dur: 0.26, vol: 0.18, atk: 0.002, vib: { f: 58, p: 190 }, rev: 0.2, filtro: bp(1600, 2.2, 700) };
const peixeZap = { branco: true, dur: 0.055, vol: 0.22, atk: 0.001, rev: 0.2, filtro: hp(2600) };
const peixeSub = { f0: 115, f1: 48, glide: 0.16, dur: 0.22, vol: 0.24, atk: 0.003 };
registrar("FAUNA_PEIXE_CHOQUE", 350, (ctx, t) => {
    T(ctx, t, peixeArc);
    R(ctx, t, peixeZap);
    T(ctx, t, peixeSub);
    const nZ = isLowPerf ? 1 : 3;
    for (let i = 1; i <= nZ; i++) R(ctx, t + i * rnd(0.045, 0.075), peixeZap);
});

const espInfla = { f0: 160, f1: 490, glide: 0.16, dur: 0.2, vol: 0.18, atk: 0.015, rev: 0.15 };
const espChiado = { branco: true, dur: 0.26, vol: 0.14, atk: 0.02, rev: 0.2, filtro: bp(3400, 1.5, 1700) };
const espAgulha = { tipo: 'triangle', f0: 2400, f1: 1300, dur: 0.035, vol: 0.07, atk: 0.001 };
registrar("FAUNA_PEIXE_ESPINHOS", 450, (ctx, t) => {
    T(ctx, t, espInfla);
    R(ctx, t + 0.04, espChiado);
    T(ctx, t + 0.08, espAgulha);
    if (!isLowPerf) T(ctx, t + 0.14, espAgulha);
});

// ───────────── COELHO AGRESSIVO, FALCAO & MARTIM-PESCADOR ─────────────
const coeGrito = { tipo: 'sawtooth', pontos: [[0, 920], [0.04, 1520], [0.14, 780]], dur: 0.16, vol: 0.15, atk: 0.004, vib: { f: 38, p: 90 }, filtro: bp(1600, 2.2) };
const coeDente = { branco: true, dur: 0.028, vol: 0.2, atk: 0.001, filtro: bp(3200, 1.6) };
const coeEstalo = { tipo: 'square', f0: 1350, f1: 580, dur: 0.03, vol: 0.11, atk: 0.001 };
registrar("FAUNA_COELHO_ATAQUE", 260, (ctx, t) => {
    G(ctx, t, coeGrito);
    R(ctx, t + 0.04, coeDente);
    T(ctx, t + 0.04, coeEstalo);
    if (!isLowPerf) { R(ctx, t + 0.11, coeDente); T(ctx, t + 0.11, coeEstalo); }
});

const falcaoGrito = { pontos: [[0, 3300], [0.1, 3650], [0.42, 2050]], dur: 0.45, vol: 0.15, atk: 0.015, rev: 0.35, vib: { f: 18, p: 65 } };
const falcaoVento = { dur: 0.35, vol: 0.13, atk: 0.04, rev: 0.2, filtro: bp(1600, 0.9, 650) };
registrar("FAUNA_FALCAO_RASANTE", 900, (ctx, t) => {
    G(ctx, t, falcaoGrito);
    R(ctx, t + 0.05, falcaoVento);
});

const martSplash = { branco: true, dur: 0.28, vol: 0.19, atk: 0.008, rev: 0.28, filtro: bp(2200, 0.9, 620) };
const martPlop = { f0: 660, f1: 155, glide: 0.08, dur: 0.13, vol: 0.2, atk: 0.003, rev: 0.25 };
const martBico = { branco: true, dur: 0.02, vol: 0.18, atk: 0.001, filtro: bp(3400, 2) };
registrar("FAUNA_MARTIM_PESCA", 500, (ctx, t) => {
    R(ctx, t, martSplash);
    T(ctx, t, martPlop);
    T(ctx, t + 0.06, martBico);
});

// ───────────── FRUTAS, MEL & RADIO TATICO ─────────────
const mirtiloPop = { f0: 520, f1: 790, glide: 0.04, dur: 0.065, vol: 0.13, atk: 0.003 };
const mirtiloSuco = { branco: true, dur: 0.06, vol: 0.09, atk: 0.004, filtro: bp(1500, 1.8, 720) };
registrar("NOVO_COMER_MIRTILO", 120, (ctx, t) => {
    mirtiloPop.f0 = rnd(480, 580); mirtiloPop.f1 = mirtiloPop.f0 * 1.5;
    T(ctx, t, mirtiloPop); R(ctx, t + 0.02, mirtiloSuco);
    T(ctx, t + 0.11, mirtiloPop); R(ctx, t + 0.12, mirtiloSuco);
});

const crocanteA = { branco: true, dur: 0.065, vol: 0.2, atk: 0.002, filtro: bp(2700, 1.3, 1100) };
const crocanteB = { f0: 360, f1: 210, dur: 0.075, vol: 0.15, atk: 0.003 };
registrar("NOVO_COMER_CROCANTE", 120, (ctx, t) => {
    R(ctx, t, crocanteA); T(ctx, t, crocanteB);
    R(ctx, t + 0.14, crocanteA); T(ctx, t + 0.14, crocanteB);
});

const melCera = { branco: true, dur: 0.09, vol: 0.12, atk: 0.008, filtro: bp(1100, 1.8, 520) };
const melDoce = { f0: 290, f1: 420, glide: 0.06, dur: 0.1, vol: 0.12, atk: 0.008 };
registrar("NOVO_COMER_MEL", 150, (ctx, t) => {
    R(ctx, t, melCera); T(ctx, t, melDoce);
    R(ctx, t + 0.16, melCera); T(ctx, t + 0.17, melDoce);
});

const radioChiado = { branco: true, dur: 0.045, vol: 0.05, atk: 0.002, filtro: bp(2400, 1.6) };
const radioBeepA = { f0: 1480, dur: 0.055, vol: 0.08, atk: 0.003 };
const radioBeepB = { f0: 1975, dur: 0.07, vol: 0.08, atk: 0.003 };
registrar("NOVO_RADIO_PING", 120, (ctx, t) => {
    R(ctx, t, radioChiado);
    T(ctx, t + 0.015, radioBeepA);
    T(ctx, t + 0.075, radioBeepB);
});

// ───────────── SAPO DO PANTANO ─────────────
const sapoPulso = { tipo: 'sawtooth', f0: 185, f1: 245, glide: 0.04, dur: 0.055, vol: 0.085, atk: 0.004, rev: 0.25, filtro: bp(460, 2.2) };
const sapoCorpo = { f0: 185, f1: 230, dur: 0.05, vol: 0.06, atk: 0.004, rev: 0.2 };
registrar("FAUNA_SAPO_COAXO", 450, (ctx, t) => {
    const base = rnd(165, 225);
    const n1 = isLowPerf ? 2 : 3;
    for (let i = 0; i < n1; i++) {
        sapoPulso.f0 = base * (1 + i * 0.06);
        sapoPulso.f1 = sapoPulso.f0 * 1.28;
        sapoCorpo.f0 = sapoPulso.f0;
        sapoCorpo.f1 = sapoPulso.f1;
        T(ctx, t + i * 0.06, sapoPulso);
        T(ctx, t + i * 0.06, sapoCorpo);
    }
    if (!isLowPerf) {
        for (let i = 0; i < 2; i++) {
            sapoPulso.f0 = base * (1.08 + i * 0.06);
            sapoPulso.f1 = sapoPulso.f0 * 1.3;
            T(ctx, t + 0.28 + i * 0.06, sapoPulso);
        }
    }
});

const sapoPlop = { f0: 540, f1: 195, glide: 0.055, dur: 0.095, vol: 0.14, atk: 0.002, rev: 0.22 };
const sapoSplash = { branco: true, dur: 0.18, vol: 0.09, atk: 0.005, rev: 0.22, filtro: bp(1850, 0.9, 580) };
const sapoBolha = { f0: 260, f1: 640, glide: 0.05, dur: 0.075, vol: 0.04, atk: 0.005, rev: 0.2 };
registrar("FAUNA_SAPO_MERGULHO", 260, (ctx, t) => {
    sapoPlop.f0 = rnd(490, 610);
    T(ctx, t, sapoPlop);
    R(ctx, t + 0.01, sapoSplash);
    if (!isLowPerf) {
        sapoBolha.f0 = rnd(230, 320);
        sapoBolha.f1 = sapoBolha.f0 * 2.4;
        T(ctx, t + 0.09, sapoBolha);
    }
});

// ───────────── NOVOS SONS RECOMENDADOS (zero-GC) ─────────────
const sapoAcido = { branco: true, dur: 0.22, vol: 0.14, atk: 0.004, rev: 0.2, filtro: bp(3200, 1.8, 1200) };
const sapoPic = { tipo: 'sawtooth', f0: 980, f1: 320, glide: 0.1, dur: 0.14, vol: 0.11, atk: 0.002 };
registrar("FAUNA_SAPO_VENENO", 220, (ctx, t) => {
    R(ctx, t, sapoAcido);
    T(ctx, t, sapoPic);
});

const cabBaque = { f0: 145, f1: 42, glide: 0.12, dur: 0.18, vol: 0.34, atk: 0.002, rev: 0.15 };
const cabGrunhido = { tipo: 'sawtooth', f0: 210, f1: 135, dur: 0.16, vol: 0.16, atk: 0.008, filtro: lp(680) };
registrar("FAUNA_CAPIVARA_CABECADA", 240, (ctx, t) => {
    T(ctx, t, cabBaque);
    T(ctx, t, cabGrunhido);
});

const uivoAtkA = { tipo: 'triangle', pontos: [[0, 290], [0.22, 490], [0.75, 450], [1.25, 250]], dur: 1.3, vol: 0.22, atk: 0.16, rel: 0.45, rev: 0.45, vib: { f: 5.5, p: 6 }, filtro: lp(1500) };
const uivoAtkAr = { dur: 1.1, vol: 0.04, atk: 0.2, rev: 0.35, filtro: bp(950, 1.6) };
registrar("FAUNA_LOBO_UIVO_ATAQUE", 2200, (ctx, t) => {
    G(ctx, t, uivoAtkA);
    R(ctx, t + 0.05, uivoAtkAr);
});

const ovoEstalo = { branco: true, dur: 0.032, vol: 0.09, atk: 0.001, filtro: bp(3800, 2.2) };
const ovoPio = { f0: 2500, f1: 3100, glide: 0.04, dur: 0.065, vol: 0.06, atk: 0.004, rev: 0.2 };
registrar("MUNDO_NINHO_ECLOSAO", 500, (ctx, t) => {
    R(ctx, t, ovoEstalo);
    R(ctx, t + 0.09, ovoEstalo);
    T(ctx, t + 0.15, ovoPio);
});

const pocaoVidro = { branco: true, dur: 0.09, vol: 0.17, atk: 0.001, rev: 0.22, filtro: hp(2600) };
const pocaoSino = { tipo: 'triangle', f0: 2200, f1: 1450, dur: 0.08, vol: 0.08, atk: 0.001 };
const pocaoBolha = { f0: 420, f1: 980, glide: 0.06, dur: 0.09, vol: 0.09, atk: 0.005, rev: 0.2 };
registrar("ZUMBI_POCAO_QUEBRA", 220, (ctx, t) => {
    R(ctx, t, pocaoVidro);
    T(ctx, t, pocaoSino);
    T(ctx, t + 0.04, pocaoBolha);
    if (!isLowPerf) T(ctx, t + 0.11, pocaoBolha);
});

const liderOrdem = { dur: 0.62, f: 92, vol: 0.30, corte: 1100, pulso: 24, rev: 0.25 };
const liderGrito = { tipo: 'sawtooth', pontos: [[0, 145], [0.14, 210], [0.55, 115]], dur: 0.58, vol: 0.15, atk: 0.03, rev: 0.25, filtro: bp(620, 1.5) };
registrar("ZUMBI_LIDER_ORDEM", 900, (ctx, t) => {
    rosnar(ctx, t, liderOrdem);
    G(ctx, t, liderGrito);
});

const emergeTerra = { dur: 0.45, vol: 0.16, atk: 0.04, rev: 0.18, filtro: lp(640, 180) };
const emergePedra = { branco: true, dur: 0.18, vol: 0.08, atk: 0.01, filtro: bp(1600, 1.1) };
registrar("ZUMBI_EMERGE", 400, (ctx, t) => {
    R(ctx, t, emergeTerra);
    R(ctx, t + 0.08, emergePedra);
});

const constBaque = { tipo: 'triangle', f0: 210, f1: 88, glide: 0.06, dur: 0.12, vol: 0.20, atk: 0.002 };
const constPrego = { f0: 980, f1: 520, dur: 0.045, vol: 0.11, atk: 0.001 };
registrar("MUNDO_CONSTRUIR_MADEIRA", 100, (ctx, t) => {
    T(ctx, t, constBaque);
    T(ctx, t + 0.055, constPrego);
});

const casacoPele = { dur: 0.28, vol: 0.12, atk: 0.04, rel: 0.12, filtro: bp(1100, 0.9, 650) };
const casacoFivela = { tipo: 'triangle', f0: 620, f1: 880, dur: 0.06, vol: 0.07, atk: 0.004 };
registrar("JOGADOR_CASACO_VESTIR", 180, (ctx, t) => {
    R(ctx, t, casacoPele);
    T(ctx, t + 0.12, casacoFivela);
});

const morteSub = { f0: 92, f1: 41, glide: 0.9, dur: 1.1, vol: 0.28, atk: 0.02, rel: 0.5, rev: 0.4 };
const morteCorte = { branco: true, dur: 0.22, vol: 0.16, atk: 0.003, rev: 0.35, filtro: bp(2200, 1.0, 520) };
registrar("UI_MORTE_RARA", 1200, (ctx, t) => {
    T(ctx, t, morteSub);
    R(ctx, t, morteCorte);
});
