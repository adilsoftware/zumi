// Sons do jogador (passos, corpo, arco, pesca)
import { isLowPerf } from '../../core/state.js';
import { isInFrozenRiver, isInMud, isInSwamp, mountains } from '../../world/map.js';

function estaNaPedraMontanha(px, py) {
    for (let i = 0; i < mountains.length; i++) {
        const m = mountains[i];
        const dx = px - m.x, dy = py - m.y;
        if (Math.abs(dx) < m.r && Math.abs(dy) < m.r && dx * dx + dy * dy < m.r * m.r) return true;
    }
    return false;
}
import { getAudioContext, rnd, sfxAtivo } from './nucleo.js';
import { cdSons, glide, livre, ruido, tom } from './sintese.js';
import { player } from '../../entities/player.js';
import { tocarSom } from './tocar.js';
import { SONS } from './catalogo.js';

// 🎣 MOLINETE DA PESCA
let ultimoMolineteAt = 0;
export function tocarSomMolinete(tensao = 0.5, forcar = false) {
    if (!sfxAtivo()) return;
    const agora = Date.now();
    const intervalo = forcar ? 45 : Math.max(95, 220 - tensao * 110);
    if (agora - ultimoMolineteAt < intervalo) return;
    ultimoMolineteAt = agora;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        const ten = Math.max(0, Math.min(1, tensao));
        tom(ctx, { t, tipo: 'triangle', f0: 850 + ten * 750, dur: 0.03, vol: forcar ? 0.09 : 0.045, atk: 0.003 });
        ruido(ctx, { t, branco: true, dur: 0.02, vol: forcar ? 0.05 : 0.025, filtro: { tipo: 'bandpass', f: 3200, q: 2 } });
    } catch (e) {}
}

// 👣 PASSOS E ÁGUA (alternando esquerda/direita, com variação)
let stepCooldown = 0, ladoPasso = 1, bolhaCooldown = 0;

// 🫧 Bolhas de quem nada (várias bolhinhas subindo)
export function tocarSomBolhas(intens = 1) {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.003;
        const n = 2 + ((Math.random() * 3) | 0);
        let a = t;
        for (let i = 0; i < n; i++) {
            const f = rnd(380, 720);
            tom(ctx, { t: a, f0: f, f1: f * rnd(1.8, 2.6), glide: 0.07, dur: 0.1, vol: 0.07 * intens, atk: 0.004, pan: rnd(-0.3, 0.3), rev: 0.12 });
            a += rnd(0.04, 0.11);
        }
        ruido(ctx, { t, branco: true, dur: 0.18, vol: 0.03 * intens, atk: 0.01, rev: 0.1, filtro: { tipo: 'bandpass', f: 2500, f1: 1400, q: 1.5 } });
    } catch (e) {}
}

// naCabana (opcional): passe player.inCabin para passos de tábua de madeira
// naNeve (opcional): true no bioma de frio, para passos rangendo na neve
export function atualizarSomPassos(andando, naAgua, correndo, naAreia, dt = 1, naCabana = false, naNeve = false, furtivo, naLama) {
    acompanharCorrida(!!(andando && correndo));
    const sorrateiro = !correndo && !naAgua && !naCabana &&
        !!(furtivo ?? (player?.hidden || player?.sneaking || player?.crouching || player?.agachado || player?.furtivo));
    if (!andando || !sfxAtivo()) {
        stepCooldown = Math.min(stepCooldown, 8);
        return;
    }
    const temPos = Boolean(player && Number.isFinite(player.x) && Number.isFinite(player.y));
    const noGelo = !naAgua && !naCabana && temPos && isInFrozenRiver(player.x, player.y);
    const emLama = !naAgua && !naCabana && !noGelo && !naNeve && Boolean(naLama ?? (temPos && isInMud(player.x, player.y)));
    const naPedra = !naAgua && !naCabana && !noGelo && !emLama && temPos && estaNaPedraMontanha(player.x, player.y);
    const noPantano = !naAgua && !naCabana && !noGelo && !emLama && !naPedra && !naAreia && !naNeve && temPos && isInSwamp(player.x, player.y, 0);
    if (naAgua) {
        bolhaCooldown -= dt;
        if (bolhaCooldown <= 0) {
            bolhaCooldown = rnd(35, 85);
            if (Math.random() < 0.7) tocarSomBolhas(correndo ? 1.2 : 1);
        }
    }
    stepCooldown -= dt;
    if (stepCooldown > 0) return;
    stepCooldown = (naAgua || emLama) ? (correndo ? 14 : 20) : (correndo ? 11 : 17);
    if (sorrateiro) {
        stepCooldown = 27; // passos mais espaçados
        ladoPasso *= -1;
        tocarSom(SONS.passo_furtivo, { pan: ladoPasso * 0.08, vol: naNeve ? 1.15 : 1 });
        return;
    }

    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.003;
        ladoPasso *= -1;
        const pan = ladoPasso * 0.07;
        const v = rnd(0.85, 1.15);
        if (naAgua) {
            ruido(ctx, { t, branco: true, dur: 0.16, vol: 0.12 * v, atk: 0.01, pan, rev: 0.12, filtro: { tipo: 'bandpass', f: rnd(800, 1100), f1: 420, q: 1.3 } });
            tom(ctx, { t: t + 0.01, f0: rnd(300, 420), f1: rnd(120, 160), dur: 0.07, vol: 0.05, pan });
        } else if (naCabana) {
            // 🪵 tábua de madeira: baque oco + rangido curto
            tom(ctx, { t, tipo: 'triangle', f0: rnd(150, 190), f1: 80, dur: 0.09, vol: 0.12 * v, pan, rev: 0.08 });
            ruido(ctx, { t, dur: 0.05, vol: 0.07 * v, pan, filtro: { tipo: 'lowpass', f: rnd(700, 950) } });
            if (Math.random() < 0.18) tom(ctx, { t: t + 0.03, tipo: 'sawtooth', f0: rnd(280, 380), f1: rnd(200, 260), dur: 0.1, vol: 0.02, pan, filtro: { tipo: 'bandpass', f: 520, q: 4 } });
        } else if (noGelo) {
            // Rio congelado: batida seca e deslize cristalino no gelo duro
            tom(ctx, { t, tipo: 'triangle', f0: rnd(1450, 1850), f1: 720, dur: 0.04, vol: 0.08 * v, atk: 0.001, pan, rev: 0.12 });
            ruido(ctx, { t, branco: true, dur: 0.075, vol: 0.065 * v, atk: 0.006, pan, filtro: { tipo: 'bandpass', f: rnd(2600, 3800), f1: 1600, q: 1.5 } });
        } else if (emLama) {
            // Lama do pantano: passo umido e pegajoso
            ruido(ctx, { t, dur: 0.14, vol: 0.13 * v, atk: 0.015, pan, rev: 0.1, filtro: { tipo: 'bandpass', f: rnd(320, 480), f1: 880, q: 1.8 } });
            tom(ctx, { t: t + 0.04, f0: rnd(140, 190), f1: rnd(260, 360), glide: 0.08, dur: 0.09, vol: 0.055 * v, atk: 0.005, pan });
        } else if (naNeve) {
            const qtdNeve = isLowPerf ? 2 : 4;
            for (let i = 0; i < qtdNeve; i++) {
                ruido(ctx, { t: t + i * rnd(0.012, 0.022), branco: true, dur: 0.028, vol: 0.1 * v * (1 - i * 0.15), atk: 0.003, pan, filtro: { tipo: 'bandpass', f: rnd(1300, 3200), q: 1.6 } });
            }
            ruido(ctx, { t, dur: 0.11, vol: 0.13 * v, atk: 0.012, pan, filtro: { tipo: 'lowpass', f: 620, f1: 260 } });
        } else if (naPedra) {
            // Passo seco em pedra de montanha + cascalho
            tom(ctx, { t, tipo: 'triangle', f0: rnd(240, 320), f1: 110, dur: 0.045, vol: 0.09 * v, atk: 0.001, pan });
            ruido(ctx, { t, branco: true, dur: 0.04, vol: 0.075 * v, atk: 0.001, pan, filtro: { tipo: 'bandpass', f: rnd(1800, 2800), q: 1.3 } });
            if (Math.random() < 0.25) ruido(ctx, { t: t + 0.03, branco: true, dur: 0.015, vol: 0.04 * v, pan, filtro: { tipo: 'highpass', f: 3500 } });
        } else if (naAreia) {
            ruido(ctx, { t, branco: true, dur: 0.09, vol: 0.07 * v, atk: 0.008, pan, filtro: { tipo: 'bandpass', f: rnd(1500, 2000), q: 0.9 } });
            ruido(ctx, { t, dur: 0.05, vol: 0.05 * v, pan, filtro: { tipo: 'lowpass', f: 380 } });
        } else if (noPantano) {
            // Terra umida e encharcada do pantano
            ruido(ctx, { t, dur: 0.09, vol: 0.12 * v, atk: 0.01, pan, filtro: { tipo: 'lowpass', f: rnd(380, 520) } });
            ruido(ctx, { t: t + 0.015, branco: true, dur: 0.06, vol: 0.04 * v, atk: 0.008, pan, filtro: { tipo: 'bandpass', f: rnd(650, 950), f1: 420, q: 1.6 } });
            tom(ctx, { t, f0: rnd(85, 115), f1: 52, dur: 0.07, vol: 0.06 * v, pan });
        } else {
            ruido(ctx, { t, dur: 0.06, vol: 0.11 * v, pan, filtro: { tipo: 'lowpass', f: rnd(320, 460) } });
            ruido(ctx, { t: t + 0.01, branco: true, dur: 0.05, vol: 0.025 * v, pan, filtro: { tipo: 'bandpass', f: rnd(2400, 3400), q: 0.8 } });
            tom(ctx, { t, f0: rnd(95, 120), f1: 55, dur: 0.06, vol: 0.06 * v, pan });
        }
    } catch (e) {}
}

// ❤️ Batimento cardíaco (vida baixa): "tum-tum" grave
export function tocarBatimento(intens = 1) {
    if (!sfxAtivo()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        tom(ctx, { t, f0: 64, f1: 44, glide: 0.12, dur: 0.2, vol: 0.42 * intens, atk: 0.005 });
        tom(ctx, { t: t + 0.19, f0: 56, f1: 40, glide: 0.1, dur: 0.16, vol: 0.3 * intens, atk: 0.005 });
        ruido(ctx, { t, dur: 0.1, vol: 0.05 * intens, filtro: { tipo: 'lowpass', f: 200 } });
    } catch (e) {}
}

// 😮‍💨 Respiração ofegante (exausto)
export function tocarOfegar() {
    if (!sfxAtivo() || !livre('ofegar', 1300)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        ruido(ctx, { t, dur: 0.55, vol: 0.045, atk: 0.2, rev: 0.1, filtro: { tipo: 'bandpass', f: 1000, f1: 1500, q: 0.8 } });
        ruido(ctx, { t: t + 0.62, dur: 0.5, vol: 0.04, atk: 0.05, rev: 0.1, filtro: { tipo: 'bandpass', f: 1400, f1: 700, q: 0.8 } });
    } catch (e) {}
}

// 🍖 Barriga roncando (fome)
export function tocarBarriga() {
    if (!sfxAtivo() || !livre('barriga', 25000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        glide(ctx, { t, pontos: [[0, 95], [0.35, 70], [0.7, 110], [1.1, 60]], tipo: 'sawtooth', dur: 1.2, vol: 0.04, atk: 0.1, vib: { f: 9, p: 6 }, rev: 0.1, filtro: { tipo: 'lowpass', f: 260, q: 2 } });
        ruido(ctx, { t, dur: 1.0, vol: 0.03, atk: 0.2, filtro: { tipo: 'lowpass', f: 300 } });
    } catch (e) {}
}

// 🥶 Dentes batendo de frio
export function tocarTiritar() {
    if (!sfxAtivo() || !livre('tiritar', 9000)) return;
    const ctx = getAudioContext();
    try {
        let t = ctx.currentTime;
        const n = isLowPerf ? 5 : (9 + Math.floor(rnd(0, 5)));
        for (let i = 0; i < n; i++) {
            ruido(ctx, { t, branco: true, dur: 0.02, vol: 0.035, atk: 0.001, filtro: { tipo: 'bandpass', f: 2600, q: 3 } });
            t += rnd(0.04, 0.07);
        }
    } catch (e) {}
}

// 🚨 Alerta sutil quando um zumbi encosta em você
export function tocarAlertaProximidade() {
    if (!sfxAtivo() || !livre('alertaProx', 9000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime;
        tom(ctx, { t, f0: 98, f1: 82, dur: 0.7, vol: 0.1, atk: 0.15, rel: 0.4, rev: 0.2 });
        tom(ctx, { t, tipo: 'sawtooth', f0: 155, f1: 146, dur: 0.6, vol: 0.035, atk: 0.12, rev: 0.2, filtro: { tipo: 'lowpass', f: 500 } });
    } catch (e) {}
}

// 🍃 FARFALHAR DE FOLHAS: jogador escondido (player.hidden) e se mexendo no arbusto. Tem cooldown próprio (~240 ms).
export function tocarFarfalharFolhas(intens = 1) {
    if (!sfxAtivo() || !livre('farfalhar', 240)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.2, 0.2);
        const n = isLowPerf ? 2 : (2 + ((Math.random() * 3) | 0));
        for (let i = 0; i < n; i++) {
            ruido(ctx, { t: t + i * rnd(0.03, 0.07), branco: true, dur: rnd(0.07, 0.14), vol: 0.07 * intens * rnd(0.7, 1.1), atk: 0.012, pan, rev: 0.08, filtro: { tipo: 'bandpass', f: rnd(2200, 3800), f1: rnd(1200, 2000), q: 0.7 } });
        }
        ruido(ctx, { t, dur: 0.18, vol: 0.035 * intens, atk: 0.03, pan, filtro: { tipo: 'bandpass', f: 700, q: 0.9 } });
        if (Math.random() < 0.25) tom(ctx, { t: t + 0.05, tipo: 'triangle', f0: rnd(1800, 2600), f1: 900, dur: 0.02, vol: 0.015 * intens, pan }); // gravetinho estalando
    } catch (e) {}
}

// 🏹 ARCO PUXANDO: chame todo tick com player.bowCharge. O rangido da corda fica mais agudo, forte e rápido
// conforme a carga; ao chegar no máximo toca um "clique" de arco totalmente tensionado.
// maxCarga = valor de bowCharge quando está 100% carregado (use 1 se já for 0..1).
let arcoUltimoT = 0, arcoCheio = false;
export function atualizarSomArco(carga, maxCarga = 1) {
    const c = Math.max(0, Math.min(1, (Number(carga) || 0) / (Number(maxCarga) || 1)));
    if (c <= 0.02 || !sfxAtivo()) { arcoCheio = false; return; }
    const ag = performance.now();
    if (ag - arcoUltimoT >= 190 - c * 110) {
        arcoUltimoT = ag;
        const ctx = getAudioContext();
        try {
            const t = ctx.currentTime, f = 130 + c * 260;
            tom(ctx, { t, tipo: 'triangle', f0: f, f1: f * 1.1, dur: 0.1, vol: 0.035 + c * 0.05, atk: 0.02, filtro: { tipo: 'bandpass', f: 420 + c * 520, q: 4 } });
            ruido(ctx, { t, dur: 0.08, vol: 0.015 + c * 0.025, atk: 0.02, filtro: { tipo: 'bandpass', f: 900 + c * 1200, q: 3 } });
        } catch (e) {}
    }
    if (c >= 0.98 && !arcoCheio) {
        arcoCheio = true;
        const ctx = getAudioContext();
        try {
            const t = ctx.currentTime;
            tom(ctx, { t, f0: 880, f1: 820, dur: 0.14, vol: 0.05, atk: 0.003, rev: 0.15 });
            tom(ctx, { t, tipo: 'triangle', f0: 1500, f1: 1100, dur: 0.04, vol: 0.06, atk: 0.001 });
        } catch (e) {}
    }
    if (c < 0.9) arcoCheio = false;
}

// 🏃 mede o tempo correndo; ao parar depois de 2,5 s ou mais, o personagem ofega
let correuDesde = 0, ultimoCorrendo = 0;
function acompanharCorrida(correndo) {
    const agora = performance.now();
    if (correndo) {
        if (!correuDesde || agora - ultimoCorrendo > 600) correuDesde = agora;
        ultimoCorrendo = agora;
    } else if (correuDesde) {
        if (ultimoCorrendo - correuDesde >= 2500 && agora - ultimoCorrendo < 600 && !player?.dead) {
            tocarSom(SONS.ofegar_corrida);
            cdSons.ofegar = Date.now() + 2500; // não sobrepõe o ofegar de exaustão
        }
        correuDesde = 0;
    }
}
