// Utilitários de loops ambiente
import { ctxAudio, getNoiseBuffer, getWhiteBuffer } from './nucleo.js';

// ───────────── LOOPS AMBIENTE GENÉRICOS (rio e tocha) ─────────────
export function pararLoop(l, aoLimpar) {
    if (!l || l.parando) return;
    if (!ctxAudio || ctxAudio.state !== 'running') {
        for (const n of l.nos) { try { n.stop?.(); } catch (e) {} try { n.disconnect(); } catch (e) {} }
        aoLimpar();
        return;
    }
    l.parando = true;
    const tk = ++l.token;
    try {
        const t = ctxAudio.currentTime;
        l.gains.forEach(g => g.gain.setTargetAtTime(0.0001, t, 0.18));
    } catch (e) {}
    setTimeout(() => {
        if (tk !== l.token) return;
        for (const n of l.nos) {
            try { n.stop?.(); } catch (e) {}
            try { n.disconnect(); } catch (e) {}
        }
        aoLimpar();
    }, 1000);
}

export function retomarLoop(l) {
    if (l.parando) { l.token++; l.parando = false; }
}

export function fonteLoop(ctx, l, branco, offset, ...filtros) {
    const src = ctx.createBufferSource();
    src.buffer = branco ? getWhiteBuffer(ctx) : getNoiseBuffer(ctx);
    src.loop = true;
    let ult = src;
    l.nos.push(src);
    for (const fl of filtros) {
        const f = ctx.createBiquadFilter();
        f.type = fl.tipo;
        f.frequency.value = fl.f;
        f.Q.value = fl.q ?? 0.7;
        ult.connect(f);
        ult = f;
        l.nos.push(f);
    }
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    ult.connect(g);
    l.nos.push(g);
    l.gains.push(g);
    src.start(0, offset);
    return g;
}

export function lfoLoop(ctx, l, freq, alvoGain) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = freq;
    const lg = ctx.createGain();
    lg.gain.value = 0;
    lfo.connect(lg);
    lg.connect(alvoGain.gain);
    lfo.start();
    l.nos.push(lfo, lg);
    return lg;
}
