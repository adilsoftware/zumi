// 🦫🐊 Sons da fauna do rio + mundo (capivara, jacaré, plantio, estruturas, raio, abelhas, ninho, toca)
// ⚙️ Todas as opções de síntese são criadas UMA vez aqui no módulo e reutilizadas (só t e f0 mudam),
//    porque tom/ruido/rosnar/glide leem o objeto de forma síncrona. Tocar um som não cria objetos de opções.
// Posição (volume por distância, pan por dx, low-pass) e sfxAtivo() já são tratados pelo tocarSom().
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
    for (let i = 0; i < 4; i++) {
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
    for (let i = 0; i < 4; i++) R(ctx, t + 0.12 + i * rnd(0.055, 0.12), raioFaisca);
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
