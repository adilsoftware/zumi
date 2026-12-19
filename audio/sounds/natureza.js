// Bichos, drone, lua e vento do menu
import { abaOculta, calcularPosicional, comPosicao, ctxAudio, getAudioContext, getNoiseBuffer, getWhiteBuffer, musicAtivo, musicBus, rnd, sfxAtivo, volMul } from './nucleo.js';
import { glide, livre, ruido, saida, sino, tom } from './sintese.js';
import { SFX } from './registro.js';
import { prepararTrovoes } from './trovao.js';
import { state } from '../../core/state.js';
import { pararLoop, retomarLoop } from './loops.js';

// 🌙 SOM ATMOSFÉRICO DE ANÚNCIO DA LUA / LUA DE SANGUE
export function tocarSomLua(moonId, isBloodMoon = false) {
    if (!sfxAtivo() || abaOculta()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.005;
        if (isBloodMoon) {
            [110.0, 116.54, 164.81].forEach(freq => {
                tom(ctx, { t, tipo: 'sawtooth', f0: freq, dur: 2.4, vol: 0.12, atk: 0.5, rel: 1.0, rev: 0.5, filtro: { tipo: 'lowpass', f: 480, f1: 160 } });
            });
            tom(ctx, { t, f0: 55, dur: 2.4, vol: 0.3, atk: 0.8, rel: 1.0, rev: 0.3 });
            SFX["SINTETIZADOR_CORACAO"](ctx, t + 0.5);
            SFX["SINTETIZADOR_CORACAO"](ctx, t + 1.3);
            return;
        }

        if (moonId === "wolf") {
            // Uivo distante: glissando longo + vibrato + formantes + respiração
            const dur = 2.0;
            const osc = ctx.createOscillator();
            const harm = ctx.createOscillator();
            const lfo = ctx.createOscillator();
            const lfoG = ctx.createGain();
            const f = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(280, t);
            osc.frequency.linearRampToValueAtTime(465, t + 0.45);
            osc.frequency.linearRampToValueAtTime(420, t + 0.95);
            osc.frequency.exponentialRampToValueAtTime(220, t + 1.85);
            harm.type = 'sine';
            harm.frequency.setValueAtTime(560, t);
            harm.frequency.linearRampToValueAtTime(930, t + 0.45);
            harm.frequency.linearRampToValueAtTime(840, t + 0.95);
            harm.frequency.exponentialRampToValueAtTime(440, t + 1.85);
            lfo.frequency.setValueAtTime(5.5, t);
            lfoG.gain.setValueAtTime(7, t);
            lfo.connect(lfoG); lfoG.connect(osc.frequency);
            f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.Q.setValueAtTime(1.4, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.2 * volMul, t + 0.4);
            g.gain.setValueAtTime(0.2 * volMul, t + 1.2);
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            const hg = ctx.createGain();
            hg.gain.setValueAtTime(0.35, t);
            osc.connect(f); harm.connect(hg); hg.connect(f); f.connect(g);
            saida(ctx, g, 'sfx', 0.6, rnd(-0.4, 0.4));
            osc.onended = () => {
                osc.onended = null;
                try { osc.disconnect(); harm.disconnect(); lfo.disconnect(); lfoG.disconnect(); hg.disconnect(); f.disconnect(); g.disconnect(); } catch (e) {}
            };
            osc.start(t); harm.start(t); lfo.start(t);
            osc.stop(t + dur + 0.05); harm.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
            ruido(ctx, { t, dur, vol: 0.03, atk: 0.5, rev: 0.5, filtro: { tipo: 'bandpass', f: 1200, q: 1 } });
            return;
        }

        if (moonId === "black" || moonId === "cold") {
            [130.81, 155.56, 196.0].forEach((freq, i) => {
                tom(ctx, { t: t + i * 0.15, f0: freq, dur: 2.2, vol: 0.12, atk: 0.4, rel: 0.9, rev: 0.6, filtro: { tipo: 'lowpass', f: 900 } });
                tom(ctx, { t: t + i * 0.15, tipo: 'triangle', f0: freq * 2, dur: 2.0, vol: 0.03, atk: 0.5, rev: 0.6 });
            });
            return;
        }

        [293.66, 440.0, 523.25].forEach((freq, i) => {
            sino(ctx, t + i * 0.12, freq, 0.12, 1.5, 0.5);
        });
    } catch (e) {}
}

// 🌬️ DRONE AMBIENTE (Dia: vento leve + quinta suave | Noite: vento grave + pad sombrio)
let droneMaster = null, droneNos = [];

export function iniciarDroneAmbiente(modo = "day") {
    if (!musicAtivo()) return;
    const ctx = getAudioContext();
    try {
        pararDroneAmbiente();
        const t = ctx.currentTime;
        const noite = modo === "night";
        const nos = [];

        droneMaster = ctx.createGain();
        droneMaster.gain.setValueAtTime(0.0001, t);
        droneMaster.gain.linearRampToValueAtTime(1, t + 2.4);
        droneMaster.connect(musicBus);

        // Vento
        const vento = ctx.createBufferSource();
        vento.buffer = getNoiseBuffer(ctx);
        vento.loop = true;
        const ventoF = ctx.createBiquadFilter();
        ventoF.type = noite ? 'lowpass' : 'bandpass';
        ventoF.frequency.setValueAtTime(noite ? 230 : 440, t);
        if (!noite) ventoF.Q.setValueAtTime(0.9, t);
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.11, t);
        const lfoG = ctx.createGain();
        lfoG.gain.setValueAtTime(noite ? 65 : 130, t);
        lfo.connect(lfoG); lfoG.connect(ventoF.frequency);
        const ventoG = ctx.createGain();
        ventoG.gain.setValueAtTime(noite ? 0.05 : 0.035, t);
        vento.connect(ventoF); ventoF.connect(ventoG); ventoG.connect(droneMaster);
        vento.start(t); lfo.start(t);
        nos.push(vento, ventoF, lfo, lfoG, ventoG);

        // Camadas tonais
        const tonais = noite
            ? [{ f: 73.42, v: 0.024 }, { f: 110.0, v: 0.01 }, { f: 36.71, v: 0.02 }]
            : [{ f: 261.63, v: 0.005 }, { f: 392.0, v: 0.004 }];
        tonais.forEach((c, i) => {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(c.f, t);
            const og = ctx.createGain();
            og.gain.setValueAtTime(c.v, t);
            // respiração lenta
            const tl = ctx.createOscillator();
            tl.frequency.setValueAtTime(0.06 + i * 0.037, t);
            const tg = ctx.createGain();
            tg.gain.setValueAtTime(c.v * 0.45, t);
            tl.connect(tg); tg.connect(og.gain);
            o.connect(og); og.connect(droneMaster);
            o.start(t); tl.start(t);
            nos.push(o, og, tl, tg);
        });

        // Brilho fantasma agudo na noite
        if (noite) {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(1174.66, t);
            const og = ctx.createGain();
            og.gain.setValueAtTime(0.0015, t);
            const tl = ctx.createOscillator();
            tl.frequency.setValueAtTime(0.07, t);
            const tg = ctx.createGain();
            tg.gain.setValueAtTime(0.0015, t);
            tl.connect(tg); tg.connect(og.gain);
            o.connect(og); og.connect(droneMaster);
            o.start(t); tl.start(t);
            nos.push(o, og, tl, tg);
        }

        droneNos = nos;
    } catch (e) {}
}

export function pararDroneAmbiente() {
    const m = droneMaster, nos = droneNos;
    droneMaster = null;
    droneNos = [];
    if (!m) return;
    try {
        if (ctxAudio && ctxAudio.state === 'running') {
            const t = ctxAudio.currentTime;
            m.gain.cancelScheduledValues(t);
            m.gain.setValueAtTime(Math.max(0.0001, m.gain.value), t);
            m.gain.linearRampToValueAtTime(0.0001, t + 1.2);
        }
    } catch (e) {}
    setTimeout(() => {
        for (const n of nos) {
            try { n.stop?.(); } catch (e) {}
            try { n.disconnect(); } catch (e) {}
        }
        try { m.disconnect(); } catch (e) {}
    }, 1300);
}

// 🦗 GRILOS (dois grilos em estéreo, com pulsos de canto)
export function tocarCantoDeGrilo() {
    if (!sfxAtivo() || abaOculta()) return;
    const ctx = getAudioContext();
    try {
        const tempo = ctx.currentTime;
        const grilo = (atraso, volume, pan) => {
            const t0 = tempo + atraso;
            const duracaoBurst = 1.0 + Math.random() * 0.8;
            const freqBase = 4100 + Math.random() * 600;

            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freqBase, t0);

            const filtro = ctx.createBiquadFilter();
            filtro.type = 'bandpass';
            filtro.frequency.setValueAtTime(freqBase, t0);
            filtro.Q.setValueAtTime(12, t0);

            const ganhoBurst = ctx.createGain();
            ganhoBurst.gain.setValueAtTime(0, t0);
            ganhoBurst.gain.linearRampToValueAtTime(volume, t0 + 0.1);
            ganhoBurst.gain.setValueAtTime(volume, t0 + duracaoBurst - 0.1);
            ganhoBurst.gain.linearRampToValueAtTime(0, t0 + duracaoBurst);

            const modulador = ctx.createOscillator();
            modulador.type = 'sawtooth';
            modulador.frequency.setValueAtTime(32 + Math.random() * 12, t0);
            const ganhoMod = ctx.createGain();
            ganhoMod.gain.setValueAtTime(0.5, t0);
            const ganhoPulso = ctx.createGain();
            ganhoPulso.gain.setValueAtTime(0.5, t0);
            modulador.connect(ganhoMod);
            ganhoMod.connect(ganhoPulso.gain);

            osc.connect(filtro);
            filtro.connect(ganhoPulso);
            ganhoPulso.connect(ganhoBurst);
            saida(ctx, ganhoBurst, 'sfx', 0.12, pan);
            osc.onended = () => {
                osc.onended = null;
                try { osc.disconnect(); modulador.disconnect(); ganhoMod.disconnect(); ganhoPulso.disconnect(); filtro.disconnect(); ganhoBurst.disconnect(); } catch (e) {}
            };

            osc.start(t0); modulador.start(t0);
            osc.stop(t0 + duracaoBurst); modulador.stop(t0 + duracaoBurst);
        };
        const p = rnd(-0.8, 0.8);
        grilo(0, 0.02, p);
        if (Math.random() < 0.6) grilo(0.25 + Math.random() * 0.4, 0.012, -p);
    } catch (e) {}
}

// 🐦 PÁSSAROS (três cantos diferentes: pio, trinado e "bem-te-vi")
export function tocarPioPassaro() {
    if (!sfxAtivo() || abaOculta()) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.01;
        const pan = rnd(-0.8, 0.8);
        const base = 2300 + Math.random() * 900;
        const tipo = Math.random();
        const nota = (atraso, f0, f1, dur, vol = 0.03) =>
            tom(ctx, { t: t + atraso, f0, f1, dur, vol, atk: 0.012, pan, rev: 0.25, filtro: { tipo: 'lowpass', f: 4200 } });

        if (tipo < 0.4) {
            nota(0, base, base * 1.25, 0.07);
            nota(0.09, base * 1.25, base * 0.85, 0.1);
        } else if (tipo < 0.7) {
            for (let i = 0; i < 6; i++) {
                nota(i * 0.05, i % 2 ? base * 1.12 : base, i % 2 ? base : base * 1.12, 0.04, 0.022);
            }
        } else {
            nota(0, base * 0.9, base * 0.8, 0.13, 0.035);
            nota(0.17, base * 1.0, base * 0.95, 0.09, 0.03);
            nota(0.3, base * 0.95, base * 1.35, 0.2, 0.035);
        }
    } catch (e) {}
}

// 🦉 CORUJA (dois "hu-uu" distantes à noite)
let ultimaCoruja = 0;
const COOLDOWN_CORUJA_MS = 45000; // intervalo mínimo entre pios de coruja
export function tocarCoruja() {
    if (!sfxAtivo() || abaOculta()) return;
    const agora = Date.now();
    if (agora - ultimaCoruja < COOLDOWN_CORUJA_MS) return;
    ultimaCoruja = agora;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime + 0.01;
        const pan = rnd(-0.7, 0.7);
        const f = rnd(380, 450);
        tom(ctx, { t, f0: f, f1: f * 0.9, dur: 0.35, vol: 0.06, atk: 0.07, pan, rev: 0.55, filtro: { tipo: 'lowpass', f: 900 } });
        tom(ctx, { t, tipo: 'triangle', f0: f * 2, f1: f * 1.8, dur: 0.3, vol: 0.012, atk: 0.07, pan, rev: 0.55 });
        tom(ctx, { t: t + 0.55, f0: f * 0.95, f1: f * 0.78, dur: 0.55, vol: 0.06, atk: 0.08, pan, rev: 0.55, filtro: { tipo: 'lowpass', f: 850 } });
    } catch (e) {}
}

// 🌬️ Rajada de vento: sopro grave que cresce e some + folhas farfalhando
export function tocarRajadaVento(intens = 1) {
    if (!sfxAtivo() || abaOculta() || !livre('vento', 9000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, d = rnd(2.2, 4.4), pan = rnd(-0.6, 0.6), f = rnd(260, 520);
        ruido(ctx, { t, dur: d, vol: 0.05 * intens, atk: d * 0.45, rev: 0.3, pan, filtro: { tipo: 'bandpass', f, f1: f * rnd(1.5, 2.4), q: 0.7 } });
        ruido(ctx, { t: t + 0.2, dur: d * 0.8, vol: 0.022 * intens, atk: d * 0.4, rev: 0.4, pan, branco: true, filtro: { tipo: 'highpass', f: 2200 } });
    } catch (e) {}
}

// 🐸 Sapo: duas sequências de pulsos graves ("rrrib… rrrib")
export function tocarSapo() {
    if (!sfxAtivo() || abaOculta() || !livre('sapo', 14000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.8, 0.8), base = rnd(170, 250);
        for (let r = 0; r < 2; r++) {
            const t1 = t + r * rnd(0.55, 0.8), n = 4 + Math.floor(rnd(0, 3));
            for (let i = 0; i < n; i++) {
                tom(ctx, { t: t1 + i * 0.058, tipo: 'sawtooth', f0: base * (1 + i * 0.05), f1: base * (0.95 + i * 0.05), dur: 0.05, vol: 0.05, atk: 0.004, pan, rev: 0.3, filtro: { tipo: 'lowpass', f: 900, q: 2 } });
            }
        }
    } catch (e) {}
}

// 🦇 Morcego: chirros agudos curtos descendo
export function tocarMorcego() {
    if (!sfxAtivo() || abaOculta() || !livre('morcego', 25000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.8, 0.8), n = 4 + Math.floor(rnd(0, 3));
        for (let i = 0; i < n; i++) {
            tom(ctx, { t: t + i * 0.09, f0: rnd(5200, 7000), f1: 3000, dur: 0.035, vol: 0.014, atk: 0.003, pan, rev: 0.3 });
        }
        ruido(ctx, { t, dur: 0.5, vol: 0.012, atk: 0.1, pan, rev: 0.2, filtro: { tipo: 'bandpass', f: 1500, q: 1 } });
    } catch (e) {}
}

// 🐺 Uivo de lobo distante (com resposta mais longe)
export function tocarUivoLobo() {
    if (!sfxAtivo() || abaOculta() || !livre('lobo', 60000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.7, 0.7), k = rnd(0.9, 1.15);
        const uivo = (t0, esc, vol, p) => {
            const pts = [[0, 300 * esc], [0.9, 520 * esc], [1.9, 500 * esc], [3.7, 290 * esc]];
            glide(ctx, { t: t0, pontos: pts, dur: 3.8, vol, atk: 0.5, rel: 1.5, rev: 0.7, pan: p, vib: { f: 5.5, p: 3 * esc }, filtro: { tipo: 'lowpass', f: 1700 } });
            glide(ctx, { t: t0, pontos: pts.map(([a, f]) => [a, f * 2]), dur: 3.8, vol: vol * 0.22, atk: 0.6, rel: 1.5, rev: 0.7, pan: p, filtro: { tipo: 'lowpass', f: 2400 } });
            ruido(ctx, { t: t0, dur: 3.2, vol: vol * 0.15, atk: 0.6, rev: 0.6, pan: p, filtro: { tipo: 'bandpass', f: 900, q: 2 } });
        };
        uivo(t, k, 0.07, pan);
        uivo(t + rnd(2.2, 4), k * 1.18, 0.035, -pan);
    } catch (e) {}
}

// 🌿 Galho quebrando ao longe
export function tocarGalhoQuebrando() {
    if (!sfxAtivo() || abaOculta() || !livre('galho', 20000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.9, 0.9);
        ruido(ctx, { t, branco: true, dur: 0.05, vol: 0.07, atk: 0.001, pan, rev: 0.4, filtro: { tipo: 'bandpass', f: rnd(2000, 3200), q: 1.2 } });
        tom(ctx, { t, tipo: 'triangle', f0: 900, f1: 380, dur: 0.06, vol: 0.05, atk: 0.001, pan, rev: 0.4 });
        ruido(ctx, { t: t + 0.07, dur: 0.35, vol: 0.02, atk: 0.05, pan, rev: 0.4, filtro: { tipo: 'bandpass', f: 1200, q: 0.8 } });
    } catch (e) {}
}

// 🦗 Cigarra: zumbido agudo com modulação rápida (dia)
export function tocarCigarra() {
    if (!sfxAtivo() || abaOculta() || !livre('cigarra', 40000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, d = rnd(2.5, 4.2), f = rnd(4300, 5200), pan = rnd(-0.8, 0.8);
        const src = ctx.createOscillator(); src.type = 'square'; src.frequency.value = f;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6;
        const am = ctx.createGain(); am.gain.value = 0.5;
        const lfo = ctx.createOscillator(); lfo.frequency.value = rnd(38, 52);
        const lg = ctx.createGain(); lg.gain.value = 0.5;
        lfo.connect(lg); lg.connect(am.gain);
        const env = ctx.createGain();
        const v = 0.02 * volMul;
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(v, t + 0.7);
        env.gain.setValueAtTime(v, t + d - 0.8);
        env.gain.exponentialRampToValueAtTime(0.0001, t + d);
        src.connect(bp); bp.connect(am); am.connect(env);
        saida(ctx, env, 'sfx', 0.2, pan);
        src.onended = () => {
            src.onended = null;
            try { src.disconnect(); lfo.disconnect(); lg.disconnect(); bp.disconnect(); am.disconnect(); env.disconnect(); } catch (e) {}
        };
        src.start(t); lfo.start(t); src.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
    } catch (e) {}
}

// 🐦 Sabiá: frase curta de assobios que sobem e descem (diferente do pio simples)
export function tocarSabia(forcar = false) {
    if (!sfxAtivo() || abaOculta()) return;
    if (!forcar && !livre('sabia', 25000)) return;
    const ctx = getAudioContext();
    try {
        const t = ctx.currentTime, pan = rnd(-0.8, 0.8), n = 3 + Math.floor(rnd(0, 4));
        let f = rnd(1900, 2900), ti = t;
        for (let i = 0; i < n; i++) {
            const sobe = Math.random() < 0.5;
            glide(ctx, { t: ti, pontos: [[0, f], [0.1, sobe ? f * 1.35 : f * 0.75]], dur: 0.12, vol: 0.03, atk: 0.01, pan, rev: 0.35 });
            f = Math.max(1500, Math.min(3600, f * rnd(0.9, 1.12)));
            ti += rnd(0.15, 0.22);
        }
    } catch (e) {}
}

// 🌅 Coro dos pássaros ao amanhecer
export function tocarCoroDaManha() {
    if (!sfxAtivo() || abaOculta()) return;
    for (let i = 0; i < 7; i++) {
        setTimeout(() => {
            if (abaOculta() || !sfxAtivo()) return;
            if (Math.random() < 0.5) tocarSabia(true); else tocarPioPassaro();
        }, i * rnd(300, 700) + Math.random() * 400);
    }
}

// 🪽 BATER DE ASAS: bando de pássaros se assusta e decola. x, y = centro do bando (posicional); qtd = nº de aves.
export function tocarBateAsas(x, y, qtd = 8) {
    if (!sfxAtivo() || !livre('asas', 700)) return;
    const pos = Number.isFinite(x) && Number.isFinite(y) ? calcularPosicional(x, y, 900) : { vol: 1, pan: 0, lp: 0 };
    if (!pos || pos.vol < 0.02) return;
    const ctx = getAudioContext();
    comPosicao(pos, () => {
        try {
            const t = ctx.currentTime + 0.005;
            const aves = Math.max(2, Math.min(16, Number(qtd) || 6));
            const batidas = Math.min(30, 8 + aves * 2);
            for (let i = 0; i < batidas; i++) {
                const a = Math.pow(Math.random(), 0.8) * 0.95; // mais batidas no começo da decolagem
                const p = rnd(-0.35, 0.35);
                const f = rnd(1400, 2600);
                ruido(ctx, { t: t + a, dur: rnd(0.045, 0.085), vol: 0.055 * (1 - a * 0.6), atk: 0.008, pan: p, rev: 0.2, filtro: { tipo: 'bandpass', f, f1: f * 0.5, q: 0.9 } });
                if (i % 3 === 0) tom(ctx, { t: t + a, f0: rnd(110, 170), f1: 70, dur: 0.05, vol: 0.03, pan: p });
            }
            // alguns piados assustados
            for (let k = 0; k < 3; k++) {
                tom(ctx, { t: t + rnd(0, 0.4), f0: rnd(2600, 3600), f1: rnd(1800, 2400), dur: 0.07, vol: 0.02, atk: 0.005, pan: rnd(-0.5, 0.5), rev: 0.25 });
            }
        } catch (e) {}
    });
}

// 🍃 VENTINHO CALMO DE FLORESTA NO MENU INICIAL
// Chame iniciarVentoMenu() uma vez ao carregar a tela inicial: ele espera o 1º clique/toque/tecla
// (o navegador só libera áudio após um gesto) e então começa o vento de fundo.
// garantirVentoMenu()/pararVentoMenu() são chamados pelo music.js conforme o jogo começa/termina.
let ventoMenu = null, ventoMenuTimer = null, ventoMenuArmado = false, ventoMenuInteragiu = false;

export function iniciarVentoMenu() {
    if (ventoMenuArmado) return;
    ventoMenuArmado = true;
    const eventos = ['pointerdown', 'touchstart', 'keydown'];
    const gesto = () => {
        eventos.forEach(ev => window.removeEventListener(ev, gesto, true));
        ventoMenuInteragiu = true;
        garantirVentoMenu();
        // ⚡ deixa os trovões prontos aos poucos depois que a entrada no mundo estabilizar
        setTimeout(prepararTrovoes, 2200);
    };
    eventos.forEach(ev => window.addEventListener(ev, gesto, true));
}

export function garantirVentoMenu() {
    if (!ventoMenuInteragiu || state.isGameStarted) return;
    const comVento = musicAtivo();   // o vento contínuo sai pelo canal de música
    const comBichos = sfxAtivo();    // rajadas e pássaros são efeitos
    if (!comBichos) pararTimerVentoMenu();
    if (!comVento && ventoMenu) pararLoop(ventoMenu, () => { ventoMenu = null; });
    if (!comVento && !comBichos) return;
    const ctx = getAudioContext();
    try {
        if (comVento && (!ventoMenu || ventoMenu.parando)) {
            const t = ctx.currentTime;
            if (ventoMenu) {
                retomarLoop(ventoMenu);
            } else {
                const l = { nos: [], gains: [], parando: false, token: 0 };
                const camada = (buf, filtroTipo, f, q, lfoHz, lfoProf) => {
                    const src = ctx.createBufferSource();
                    src.buffer = buf;
                    src.loop = true;
                    const fl = ctx.createBiquadFilter();
                    fl.type = filtroTipo;
                    fl.frequency.value = f;
                    fl.Q.value = q;
                    const g = ctx.createGain();
                    g.gain.value = 0.0001;
                    const lfo = ctx.createOscillator();
                    lfo.frequency.value = lfoHz;
                    const lg = ctx.createGain();
                    lg.gain.value = lfoProf;
                    lfo.connect(lg); lg.connect(fl.frequency);
                    src.connect(fl); fl.connect(g);
                    saida(ctx, g, 'music', 0.2, 0);
                    src.start(0, Math.random());
                    lfo.start();
                    l.nos.push(src, fl, g, lfo, lg);
                    l.gains.push(g);
                    return g;
                };
                // corpo grave e lento do vento + folhas farfalhando bem de leve
                l.corpo = camada(getNoiseBuffer(ctx), 'lowpass', 300, 0.6, 0.07, 110);
                l.folhas = camada(getWhiteBuffer(ctx), 'bandpass', 2400, 0.5, 0.11, 700);
                ventoMenu = l;
            }
            // entra devagar (≈ 3 s) para não assustar
            ventoMenu.corpo.gain.setTargetAtTime(0.05, t, 1.2);
            ventoMenu.folhas.gain.setTargetAtTime(0.0035, t, 1.2);
        }
        if (comBichos && !ventoMenuTimer) {
            ventoMenuTimer = setInterval(() => {
                if (state.isGameStarted) { pararVentoMenu(); return; }
                if (!sfxAtivo()) { pararTimerVentoMenu(); return; }
                if (Math.random() < 0.3) tocarRajadaVento(0.5);
                if (Math.random() < 0.2) tocarPioPassaro();
            }, 5000);
        }
    } catch (e) {}
}

function pararTimerVentoMenu() {
    if (ventoMenuTimer) { clearInterval(ventoMenuTimer); ventoMenuTimer = null; }
}

export function pararVentoMenu() {
    pararTimerVentoMenu();
    if (ventoMenu) pararLoop(ventoMenu, () => { ventoMenu = null; });
}
