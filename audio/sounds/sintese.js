// Ferramentas de sintese: controle de polifonia (zero GC) e limpeza obrigatoria com disconnect()
import { isLowPerf } from '../../core/state.js';
import {
    abaOculta,
    entradaReverb,
    getMusicDestino,
    getNoiseBuffer,
    getWhiteBuffer,
    panGlobal,
    posLP,
    sfxBus,
    volMul
} from './nucleo.js';

// ───────────────────────── CONTROLE DE POLIFONIA (ZERO GC) ─────────────────────────
// Prioridades: 1 = ornamental (arp, hat, shaker, dobra), 2 = pad/acompanhamento, 3 = essencial (lead, baixo, kick, snare, stinger)
const MAX_SLOTS_MUSIC = 32;
const MAX_SLOTS_SFX = 32;
const _musicEnd = new Float64Array(MAX_SLOTS_MUSIC);
const _sfxEnd = new Float64Array(MAX_SLOTS_SFX);
let _musicCursor = 0;
let _sfxCursor = 0;
export let vozPrioridade = 2;

export function setVozPrioridade(p) {
    const ant = vozPrioridade;
    vozPrioridade = p;
    return ant;
}

export function contarVozesMusica(t) {
    let cont = 0;
    for (let i = 0; i < MAX_SLOTS_MUSIC; i++) {
        if (_musicEnd[i] > t) cont++;
    }
    return cont;
}

export function musicaPressaoAlta(t) {
    const softCap = isLowPerf ? 7 : 15;
    return contarVozesMusica(t) >= softCap;
}

function podeAgendarMusica(t, dur, prio) {
    const hardCap = isLowPerf ? 12 : 24;
    const ativas = contarVozesMusica(t);
    if (ativas >= hardCap + 4) return false;
    if (ativas >= hardCap && prio < 3) return false;
    _musicEnd[_musicCursor] = t + dur + 0.04;
    _musicCursor = (_musicCursor + 1) & 31;
    return true;
}

function podeAgendarSfx(t, dur, vol) {
    let ativas = 0;
    for (let i = 0; i < MAX_SLOTS_SFX; i++) {
        if (_sfxEnd[i] > t) ativas++;
    }
    const softCap = isLowPerf ? 10 : 22;
    const hardCap = isLowPerf ? 15 : 30;
    if (ativas >= hardCap) return false;
    if (ativas >= softCap && vol < 0.08) return false;
    _sfxEnd[_sfxCursor] = t + dur + 0.04;
    _sfxCursor = (_sfxCursor + 1) & 31;
    return true;
}

// Camadas curtissimas e quase inaudiveis em aparelhos fracos
const camadaInaudivel = (vol, dur) => isLowPerf && dur <= 0.08 && vol < 0.01;
const camadaLeve = (vol, dur) => isLowPerf && dur <= 0.12 && vol < 0.05;

// Scratch de retorno de saida para evitar alocacao de objeto por nota
let _outLP = null, _outPan = null, _outRev = null;

function conectarSaida(ctx, node, canal, rev, pan, leve) {
    _outLP = null;
    _outPan = null;
    _outRev = null;
    let n = node;
    if (posLP > 0 && !leve) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = posLP;
        n.connect(lp);
        n = lp;
        _outLP = lp;
    }
    if (Math.abs(pan) >= 0.02 && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        n.connect(p);
        n = p;
        _outPan = p;
    }
    const dry = canal === 'music' ? getMusicDestino() : sfxBus;
    n.connect(dry);
    if (rev > 0 && !isLowPerf) {
        const s = ctx.createGain();
        s.gain.value = rev;
        n.connect(s);
        s.connect(entradaReverb(ctx, canal));
        _outRev = s;
    }
}

// Mantida para compatibilidade com loops.js, natureza.js e ambiente.js
export function saida(ctx, node, canal, rev = 0, pan = 0, leve = false) {
    conectarSaida(ctx, node, canal, rev, pan, leve);
}

// Conecta a saida e desconecta todos os nos efemeros quando src.onended dispara (zero alocacoes)
export function saidaAoTerminar(ctx, src, node, canal, rev = 0, pan = 0, e1 = null, e2 = null, e3 = null, e4 = null) {
    conectarSaida(ctx, node, canal, rev, pan, false);
    const outLP = _outLP, outPan = _outPan, outRev = _outRev;
    src.onended = () => {
        src.onended = null;
        try { src.disconnect(); } catch (e) {}
        try { node.disconnect(); } catch (e) {}
        if (e1) { try { e1.disconnect(); } catch (e) {} }
        if (e2) { try { e2.disconnect(); } catch (e) {} }
        if (e3) { try { e3.disconnect(); } catch (e) {} }
        if (e4) { try { e4.disconnect(); } catch (e) {} }
        if (outLP) { try { outLP.disconnect(); } catch (e) {} }
        if (outPan) { try { outPan.disconnect(); } catch (e) {} }
        if (outRev) { try { outRev.disconnect(); } catch (e) {} }
    };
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

let _flt1 = null, _flt2 = null;
function aplicarFiltrosSemGC(ctx, src, o, t, dur) {
    _flt1 = null;
    _flt2 = null;
    let ult = src;
    if (o.filtros) {
        const arr = o.filtros;
        if (arr.length > 0) { _flt1 = ligarUmFiltro(ctx, ult, arr[0], t, dur); ult = _flt1; }
        if (arr.length > 1) { _flt2 = ligarUmFiltro(ctx, ult, arr[1], t, dur); ult = _flt2; }
    } else if (o.filtro) {
        _flt1 = ligarUmFiltro(ctx, ult, o.filtro, t, dur);
        ult = _flt1;
    }
    return ult;
}

// Oscilador com envelope, filtros, vibrato, pan, reverb e limpeza em onended
export function tom(ctx, o) {
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.02, o.dur ?? 0.2);
    const canal = o.canal ?? 'sfx';
    let vol = Math.max(0.0002, (o.vol ?? 0.2) * volMul);
    if (abaOculta() || camadaInaudivel(vol, dur)) return;
    if (canal === 'music') {
        if (!podeAgendarMusica(t, dur, o.prio ?? vozPrioridade)) return;
    } else if (!podeAgendarSfx(t, dur, vol)) return;

    const leve = camadaLeve(vol, dur);
    let pan = (o.pan ?? 0) + panGlobal;
    if (leve && Math.abs(pan) >= 0.02) { vol *= 0.707; pan = 0; }
    const atk = Math.min(o.atk ?? 0.004, dur * 0.6);

    const src = ctx.createOscillator();
    src.type = o.tipo ?? 'sine';
    src.frequency.setValueAtTime(Math.max(1, o.f0), t);
    if (o.f1 && o.f1 !== o.f0) {
        src.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + (o.glide ?? dur));
    }
    if (o.detune) src.detune.setValueAtTime(o.detune, t);

    let l = null, lg = null;
    if (o.vib) {
        l = ctx.createOscillator();
        lg = ctx.createGain();
        l.frequency.setValueAtTime(o.vib.f, t);
        lg.gain.setValueAtTime(o.vib.p, t);
        l.connect(lg);
        lg.connect(src.frequency);
        l.start(t);
        l.stop(t + dur + 0.05);
    }

    const ult = aplicarFiltrosSemGC(ctx, src, o, t, dur);
    const f1 = _flt1, f2 = _flt2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) {
        const h = Math.max(t + atk, t + dur - o.rel);
        g.gain.setValueAtTime(vol, h);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);

    conectarSaida(ctx, g, canal, o.rev ?? 0, pan, leve);
    const lp = _outLP, p = _outPan, revG = _outRev;

    src.onended = () => {
        src.onended = null;
        try { src.disconnect(); } catch (e) {}
        if (l) { try { l.disconnect(); } catch (e) {} }
        if (lg) { try { lg.disconnect(); } catch (e) {} }
        if (f1) { try { f1.disconnect(); } catch (e) {} }
        if (f2) { try { f2.disconnect(); } catch (e) {} }
        try { g.disconnect(); } catch (e) {}
        if (lp) { try { lp.disconnect(); } catch (e) {} }
        if (p) { try { p.disconnect(); } catch (e) {} }
        if (revG) { try { revG.disconnect(); } catch (e) {} }
    };

    src.start(t);
    src.stop(t + dur + 0.05);
}

// Ruido filtrado com envelope e limpeza em onended
export function ruido(ctx, o) {
    const t = o.t ?? ctx.currentTime;
    const dur = Math.max(0.02, o.dur ?? 0.2);
    const canal = o.canal ?? 'sfx';
    let vol = Math.max(0.0002, (o.vol ?? 0.2) * volMul);
    if (abaOculta() || camadaInaudivel(vol, dur)) return;
    if (canal === 'music') {
        if (!podeAgendarMusica(t, dur, o.prio ?? vozPrioridade)) return;
    } else if (!podeAgendarSfx(t, dur, vol)) return;

    const leve = camadaLeve(vol, dur);
    let pan = (o.pan ?? 0) + panGlobal;
    if (leve && Math.abs(pan) >= 0.02) { vol *= 0.707; pan = 0; }
    const atk = Math.min(o.atk ?? 0.004, dur * 0.6);

    const src = ctx.createBufferSource();
    src.buffer = o.branco ? getWhiteBuffer(ctx) : getNoiseBuffer(ctx);
    src.loop = true;
    if (o.rate) src.playbackRate.setValueAtTime(o.rate, t);

    const ult = aplicarFiltrosSemGC(ctx, src, o, t, dur);
    const f1 = _flt1, f2 = _flt2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) {
        const h = Math.max(t + atk, t + dur - o.rel);
        g.gain.setValueAtTime(vol, h);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);

    conectarSaida(ctx, g, canal, o.rev ?? 0, pan, leve);
    const lp = _outLP, p = _outPan, revG = _outRev;

    src.onended = () => {
        src.onended = null;
        try { src.disconnect(); } catch (e) {}
        if (f1) { try { f1.disconnect(); } catch (e) {} }
        if (f2) { try { f2.disconnect(); } catch (e) {} }
        try { g.disconnect(); } catch (e) {}
        if (lp) { try { lp.disconnect(); } catch (e) {} }
        if (p) { try { p.disconnect(); } catch (e) {} }
        if (revG) { try { revG.disconnect(); } catch (e) {} }
    };

    src.start(t, Math.random() * 0.8);
    src.stop(t + dur + 0.05);
}

// Sino cristalino (fundamental + parciais inarmonicos)
export function sino(ctx, t, f, vol, dur, rev = 0.3, canal = 'sfx') {
    tom(ctx, { t, canal, f0: f, dur, vol, atk: 0.004, rev });
    if (canal !== 'music' || !musicaPressaoAlta(t)) {
        tom(ctx, { t, canal, f0: f * 2.76, dur: dur * 0.4, vol: vol * 0.28, atk: 0.002, rev, prio: 1 });
        tom(ctx, { t, canal, f0: f * 5.4, dur: dur * 0.2, vol: vol * 0.1, atk: 0.002, rev, prio: 1 });
    }
}

// Rosnado felino com limpeza em onended e sem alocacoes temporarias
export function rosnar(ctx, t, { dur = 0.8, f = 92, vol = 0.25, corte = 900, pulso = 27, rev = 0.15 } = {}) {
    if (abaOculta()) return;
    const src = ctx.createOscillator(), src2 = ctx.createOscillator(), sopro = ctx.createBufferSource();
    src.type = 'sawtooth'; src2.type = 'sawtooth';
    sopro.buffer = getNoiseBuffer(ctx); sopro.loop = true;

    src.frequency.setValueAtTime(f * 0.85, t);
    src.frequency.linearRampToValueAtTime(f * 1.18, t + dur * 0.35);
    src.frequency.exponentialRampToValueAtTime(f * 0.68, t + dur);

    src2.frequency.setValueAtTime(f * 1.013 * 0.85, t);
    src2.frequency.linearRampToValueAtTime(f * 1.013 * 1.18, t + dur * 0.35);
    src2.frequency.exponentialRampToValueAtTime(f * 1.013 * 0.68, t + dur);

    const soproG = ctx.createGain(); soproG.gain.value = 0.9;
    const mix = ctx.createGain(); mix.gain.value = 0.5;
    src.connect(mix); src2.connect(mix); sopro.connect(soproG); soproG.connect(mix);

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

    const bp1 = ctx.createBiquadFilter(); bp1.type = 'bandpass'; bp1.frequency.value = 230; bp1.Q.value = 2.2;
    const bg1 = ctx.createGain(); bg1.gain.value = 1.5;
    am.connect(bp1); bp1.connect(bg1); bg1.connect(env);

    const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 620; bp2.Q.value = 3;
    const bg2 = ctx.createGain(); bg2.gain.value = 1.0;
    am.connect(bp2); bp2.connect(bg2); bg2.connect(env);

    let bp3 = null, bg3 = null;
    if (1500 <= corte * 1.5) {
        bp3 = ctx.createBiquadFilter(); bp3.type = 'bandpass'; bp3.frequency.value = 1500; bp3.Q.value = 4;
        bg3 = ctx.createGain(); bg3.gain.value = 0.35;
        am.connect(bp3); bp3.connect(bg3); bg3.connect(env);
    }

    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = corte;
    env.connect(lp);
    conectarSaida(ctx, lp, 'sfx', rev, panGlobal, false);
    const outLP = _outLP, outPan = _outPan, outRev = _outRev;

    src.onended = () => {
        src.onended = null;
        try { src.disconnect(); src2.disconnect(); sopro.disconnect(); lfo.disconnect(); } catch (e) {}
        try { soproG.disconnect(); mix.disconnect(); am.disconnect(); lg.disconnect(); env.disconnect(); } catch (e) {}
        try { bp1.disconnect(); bg1.disconnect(); bp2.disconnect(); bg2.disconnect(); lp.disconnect(); } catch (e) {}
        if (bp3) { try { bp3.disconnect(); bg3.disconnect(); } catch (e) {} }
        if (outLP) { try { outLP.disconnect(); } catch (e) {} }
        if (outPan) { try { outPan.disconnect(); } catch (e) {} }
        if (outRev) { try { outRev.disconnect(); } catch (e) {} }
    };

    src.start(t); src2.start(t); lfo.start(t);
    src.stop(t + dur + 0.05); src2.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    sopro.start(t, Math.random()); sopro.stop(t + dur + 0.05);
}

export const pancada = (ctx, t, vol, f = 95) => {
    tom(ctx, { t, f0: f, f1: f * 0.3, glide: 0.2, dur: 0.38, vol, atk: 0.004, rev: 0.2 });
    ruido(ctx, { t, dur: 0.18, vol: vol * 0.55, atk: 0.002, rev: 0.15, filtro: { tipo: 'lowpass', f: 520, f1: 120 } });
};

// Flauta suave
export function flauta(ctx, t, f, vol, dur, rev = 0.5, canal = 'music') {
    const atk = Math.min(0.14, dur * 0.3);
    tom(ctx, { t, canal, f0: f, dur, vol, atk, rel: dur * 0.5, vib: { f: 5, p: f * 0.004 }, rev, filtro: { tipo: 'lowpass', f: 3600 } });
    if (canal !== 'music' || !musicaPressaoAlta(t)) {
        tom(ctx, { t, canal, tipo: 'triangle', f0: f * 2, dur: dur * 0.8, vol: vol * 0.1, atk, rev, prio: 1 });
        ruido(ctx, { t, canal, dur: dur * 0.6, vol: vol * 0.07, atk: 0.1, rev, filtro: { tipo: 'bandpass', f: f * 2, q: 6 }, prio: 1 });
    }
}

export const cdSons = {};
export function livre(nome, ms) {
    const a = Date.now();
    if (cdSons[nome] && a - cdSons[nome] < ms) return false;
    cdSons[nome] = a;
    return true;
}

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

    let l = null, lg = null;
    if (o.vib) {
        l = ctx.createOscillator(); lg = ctx.createGain();
        l.frequency.setValueAtTime(o.vib.f, t);
        lg.gain.setValueAtTime(o.vib.p, t);
        l.connect(lg); lg.connect(src.frequency);
        l.start(t); l.stop(t + dur + 0.05);
    }

    const ult = aplicarFiltrosSemGC(ctx, src, o, t, dur);
    const f1 = _flt1, f2 = _flt2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.rel) g.gain.setValueAtTime(vol, Math.max(t + atk, t + dur - o.rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ult.connect(g);
    conectarSaida(ctx, g, o.canal ?? 'sfx', o.rev ?? 0, (o.pan ?? 0) + panGlobal, false);
    const lp = _outLP, p = _outPan, revG = _outRev;

    src.onended = () => {
        src.onended = null;
        try { src.disconnect(); } catch (e) {}
        if (l) { try { l.disconnect(); } catch (e) {} }
        if (lg) { try { lg.disconnect(); } catch (e) {} }
        if (f1) { try { f1.disconnect(); } catch (e) {} }
        if (f2) { try { f2.disconnect(); } catch (e) {} }
        try { g.disconnect(); } catch (e) {}
        if (lp) { try { lp.disconnect(); } catch (e) {} }
        if (p) { try { p.disconnect(); } catch (e) {} }
        if (revG) { try { revG.disconnect(); } catch (e) {} }
    };

    src.start(t);
    src.stop(t + dur + 0.05);
}