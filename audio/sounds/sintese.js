// Ferramentas de síntese (tom, ruído, sino, rosnado...)
import { isLowPerf } from '../../core/state.js';
import { abaOculta, entradaReverb, getNoiseBuffer, getWhiteBuffer, musicBus, panGlobal, posLP, sfxBus, volMul } from './nucleo.js';

// ⚙️ só em aparelhos fracos: camadas curtíssimas e quase inaudíveis são puladas ou simplificadas
const camadaInaudivel = (vol, dur) => isLowPerf && dur <= 0.08 && vol < 0.01;
const camadaLeve = (vol, dur) => isLowPerf && dur <= 0.12 && vol < 0.05;

export function saida(ctx, node, canal, rev = 0, pan = 0, leve = false) {
    let n = node;
    if (posLP > 0 && !leve) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = posLP;
        n.connect(lp);
        n = lp;
    }
    if (Math.abs(pan) >= 0.02 && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        n.connect(p);
        n = p;
    }
    const dry = canal === 'music' ? musicBus : sfxBus;
    n.connect(dry);
    if (rev > 0 && !isLowPerf) {
        const s = ctx.createGain();
        s.gain.value = rev;
        n.connect(s);
        s.connect(entradaReverb(ctx, canal));
    }
}

function ligarUmFiltro(ctx, ult, fl, t, dur) {
    const f = ctx.createBiquadFilter();
    f.type = fl.tipo || 'lowpass';
    f.frequency.setValueAtTime(Math.max(20, fl.f), t);
    if (fl.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, fl.f1), t + dur);
    f.Q.setValueAtTime(fl.q ?? 0.7, t);
    ult.connect(f);
    return f;
}

function aplicarFiltros(ctx, ult, o, t, dur) {
    if (o.filtros) {
        for (let i = 0; i < o.filtros.length; i++) ult = ligarUmFiltro(ctx, ult, o.filtros[i], t, dur);
    } else if (o.filtro) {
        ult = ligarUmFiltro(ctx, ult, o.filtro, t, dur);
    }
    return ult;
}

// Oscilador com envelope, filtros, vibrato, pan e send de reverb
export function tom(ctx, o) {
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.02, o.dur ?? 0.2);
    let vol = Math.max(0.0002, (o.vol ?? 0.2) * volMul);
    if (abaOculta() || camadaInaudivel(vol, dur)) return;
    const leve = camadaLeve(vol, dur);
    let pan = (o.pan ?? 0) + panGlobal;
    if (leve && Math.abs(pan) >= 0.02) { vol *= 0.707; pan = 0; } // sem panner, compensando o volume
    const atk = Math.min(o.atk ?? 0.004, dur * 0.6);
    const src = ctx.createOscillator();
    src.type = o.tipo ?? 'sine';
    src.frequency.setValueAtTime(Math.max(1, o.f0), t);
    if (o.f1 && o.f1 !== o.f0) {
        src.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + (o.glide ?? dur));
    }
    if (o.detune) src.detune.setValueAtTime(o.detune, t);
    if (o.vib) {
        const l = ctx.createOscillator();
        const lg = ctx.createGain();
        l.frequency.setValueAtTime(o.vib.f, t);
        lg.gain.setValueAtTime(o.vib.p, t);
        l.connect(lg);
        lg.connect(src.frequency);
        l.start(t);
        l.stop(t + dur + 0.05);
    }
    const ult = aplicarFiltros(ctx, src, o, t, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) {
        const h = Math.max(t + atk, t + dur - o.rel);
        g.gain.setValueAtTime(vol, h);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);
    saida(ctx, g, o.canal ?? 'sfx', o.rev ?? 0, pan, leve);
    src.start(t);
    src.stop(t + dur + 0.05);
}

// Ruído filtrado com envelope (rosa por padrão, branco com branco:true)
export function ruido(ctx, o) {
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.02, o.dur ?? 0.2);
    let vol = Math.max(0.0002, (o.vol ?? 0.2) * volMul);
    if (abaOculta() || camadaInaudivel(vol, dur)) return;
    const leve = camadaLeve(vol, dur);
    let pan = (o.pan ?? 0) + panGlobal;
    if (leve && Math.abs(pan) >= 0.02) { vol *= 0.707; pan = 0; } // sem panner, compensando o volume
    const atk = Math.min(o.atk ?? 0.004, dur * 0.6);
    const src = ctx.createBufferSource();
    src.buffer = o.branco ? getWhiteBuffer(ctx) : getNoiseBuffer(ctx);
    src.loop = true;
    if (o.rate) src.playbackRate.setValueAtTime(o.rate, t);
    const ult = aplicarFiltros(ctx, src, o, t, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) {
        const h = Math.max(t + atk, t + dur - o.rel);
        g.gain.setValueAtTime(vol, h);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);
    saida(ctx, g, o.canal ?? 'sfx', o.rev ?? 0, pan, leve);
    src.start(t, Math.random() * 0.8);
    src.stop(t + dur + 0.05);
}

// Sino cristalino (fundamental + parciais inarmônicos)
export function sino(ctx, t, f, vol, dur, rev = 0.3, canal = 'sfx') {
    tom(ctx, { t, canal, f0: f, dur, vol, atk: 0.004, rev });
    tom(ctx, { t, canal, f0: f * 2.76, dur: dur * 0.4, vol: vol * 0.28, atk: 0.002, rev });
    tom(ctx, { t, canal, f0: f * 5.4, dur: dur * 0.2, vol: vol * 0.1, atk: 0.002, rev });
}

// 🐆 Rosnado felino: som grave "pulsado" (a garganta vibrando ~25-30 vezes por segundo) + sopro pelos dentes
export function rosnar(ctx, t, { dur = 0.8, f = 92, vol = 0.25, corte = 900, pulso = 27, rev = 0.15 } = {}) {
    if (abaOculta()) return;
    const src = ctx.createOscillator(), src2 = ctx.createOscillator(), sopro = ctx.createBufferSource();
    src.type = 'sawtooth'; src2.type = 'sawtooth';
    sopro.buffer = getNoiseBuffer(ctx); sopro.loop = true;
    [[src, 1], [src2, 1.013]].forEach(([o, m]) => {
        o.frequency.setValueAtTime(f * m * 0.85, t);
        o.frequency.linearRampToValueAtTime(f * m * 1.18, t + dur * 0.35);
        o.frequency.exponentialRampToValueAtTime(f * m * 0.68, t + dur);
    });
    const soproG = ctx.createGain(); soproG.gain.value = 0.9;
    const mix = ctx.createGain(); mix.gain.value = 0.5;
    src.connect(mix); src2.connect(mix); sopro.connect(soproG); soproG.connect(mix);
    // pulsação da garganta, levemente irregular
    const am = ctx.createGain(); am.gain.value = 0.55;
    const lfo = ctx.createOscillator(); lfo.type = 'triangle';
    lfo.frequency.setValueAtTime(pulso * 0.85, t);
    lfo.frequency.linearRampToValueAtTime(pulso * 1.15, t + dur * 0.5);
    lfo.frequency.linearRampToValueAtTime(pulso * 0.7, t + dur);
    const lg = ctx.createGain(); lg.gain.value = 0.45;
    lfo.connect(lg); lg.connect(am.gain);
    mix.connect(am);
    const env = ctx.createGain();
    const v = Math.max(0.0002, vol * volMul);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(v, t + dur * 0.22);
    env.gain.setValueAtTime(v, t + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // dois formantes (boca/peito) + low-pass geral
    [[230, 2.2, 1.5], [620, 3, 1.0], [1500, 4, 0.35]].forEach(([ff, q, g]) => {
        if (ff > corte * 1.5) return;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q;
        const bg = ctx.createGain(); bg.gain.value = g;
        am.connect(bp); bp.connect(bg); bg.connect(env);
    });
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = corte;
    env.connect(lp);
    saida(ctx, lp, 'sfx', rev, panGlobal);
    [src, src2, lfo].forEach(o => { o.start(t); o.stop(t + dur + 0.05); });
    sopro.start(t, Math.random()); sopro.stop(t + dur + 0.05);
}
export const pancada = (ctx, t, vol, f = 95) => {
    tom(ctx, { t, f0: f, f1: f * 0.3, glide: 0.2, dur: 0.38, vol, atk: 0.004, rev: 0.2 });
    ruido(ctx, { t, dur: 0.18, vol: vol * 0.55, atk: 0.002, rev: 0.15, filtro: { tipo: 'lowpass', f: 520, f1: 120 } });
};

// 🪈 FLAUTA SUAVE (usada nos stingers e como instrumento)
export function flauta(ctx, t, f, vol, dur, rev = 0.5, canal = 'music') {
    const atk = Math.min(0.14, dur * 0.3);
    tom(ctx, { t, canal, f0: f, dur, vol, atk, rel: dur * 0.5, vib: { f: 5, p: f * 0.004 }, rev, filtro: { tipo: 'lowpass', f: 3600 } });
    tom(ctx, { t, canal, tipo: 'triangle', f0: f * 2, dur: dur * 0.8, vol: vol * 0.1, atk, rev });
    ruido(ctx, { t, canal, dur: dur * 0.6, vol: vol * 0.07, atk: 0.1, rev, filtro: { tipo: 'bandpass', f: f * 2, q: 6 } });
}

// ───────────────────────── NOVOS SONS: AMBIENTE E CORPO ─────────────────────────
export const cdSons = {};
export function livre(nome, ms) {
    const a = Date.now();
    if (cdSons[nome] && a - cdSons[nome] < ms) return false;
    cdSons[nome] = a;
    return true;
}
// Oscilador com várias paradas de frequência: pontos [[segundos, Hz], ...] em ordem crescente
export function glide(ctx, o) {
    if (abaOculta()) return;
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.05, o.dur);
    const vol = Math.max(0.0002, (o.vol ?? 0.1) * volMul);
    const atk = Math.min(o.atk ?? 0.02, dur * 0.6);
    const src = ctx.createOscillator();
    src.type = o.tipo ?? 'sine';
    const pts = o.pontos;
    src.frequency.setValueAtTime(Math.max(1, pts[0][1]), t + pts[0][0]);
    for (let k = 1; k < pts.length; k++) src.frequency.exponentialRampToValueAtTime(Math.max(1, pts[k][1]), t + pts[k][0]);
    if (o.vib) {
        const l = ctx.createOscillator(), lg = ctx.createGain();
        l.frequency.setValueAtTime(o.vib.f, t);
        lg.gain.setValueAtTime(o.vib.p, t);
        l.connect(lg); lg.connect(src.frequency);
        l.start(t); l.stop(t + dur + 0.05);
    }
    const ult = aplicarFiltros(ctx, src, o, t, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) g.gain.setValueAtTime(vol, Math.max(t + atk, t + dur - o.rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);
    saida(ctx, g, o.canal ?? 'sfx', o.rev ?? 0, (o.pan ?? 0) + panGlobal);
    src.start(t);
    src.stop(t + dur + 0.05);
}
