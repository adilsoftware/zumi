// Trovão
import { isLowPerf } from '../../core/state.js';
import { abaOculta, getAudioContext, rnd, sfxAtivo, volMul } from './nucleo.js';
import { chuvaDentro } from './chuva.js';
import { saidaAoTerminar } from './sintese.js';

const trovoesCache = [null, null, null];

// ⚡ TROVÃO REALISTA (v3): simulação física do canal do raio, sintetizada amostra a amostra.
// Um raio é um canal tortuoso de quilômetros. Cada pedacinho dele explode ao mesmo tempo, mas o som de cada um
// chega em um instante diferente (343 m/s). A soma de milhares de ondas de choque ("ondas N") produz naturalmente
// o rasgo, o ESTRONDO, os estouros secundários e o rolar que se afasta. Por cima: golpe sub-grave, eco no relevo
// e o ar abafando os agudos conforme a distância.
// dist: 0 = muito perto (estalo violento) … 1 = muito longe (só o rolar grave e abafado)
function* etapasTrovao(ctx, dist) {
    const sr = ctx.sampleRate, R = Math.random, DOIS_PI = Math.PI * 2, SOM = 343;
    const perto = 1 - dist;
    const dur = (isLowPerf ? 4.8 : 7.5) + dist * (isLowPerf ? 1.4 : 2.5);
    const n = Math.floor(sr * dur);
    const buf = ctx.createBuffer(2, n, sr);
    const t0 = 0.2;                                   // instante em que a primeira frente de onda chega
    const kLP = (hz) => 1 - Math.exp(-DOIS_PI * Math.min(hz, sr * 0.45) / sr);

    // ---- 1. GEOMETRIA DO CANAL: tronco subindo, trecho dentro da nuvem e ramificações ----
    const D = 55 + Math.pow(dist, 1.5) * 4200;        // distância horizontal do ponto de impacto (m)
    const segs = [];                                   // [x, y, z, dx, dy, dz, força]
    const caminhar = (p, rumo, passos, tam, forca, guardar) => {
        let [x, y, z] = p, [vx, vy, vz] = rumo;
        for (let i = 0; i < passos; i++) {
            vx = vx * 0.72 + rumo[0] * 0.28 + (R() - 0.5) * 0.95;
            vy = vy * 0.72 + rumo[1] * 0.28 + (R() - 0.5) * 0.95;
            vz = vz * 0.72 + rumo[2] * 0.28 + (R() - 0.5) * 0.95;
            const m = Math.hypot(vx, vy, vz) || 1, ux = vx / m, uy = vy / m, uz = vz / m;
            segs.push([x + ux * tam / 2, y + uy * tam / 2, z + uz * tam / 2, ux, uy, uz, forca]);
            x += ux * tam; y += uy * tam; z += uz * tam;
            if (guardar && i % 37 === 20) guardar.push([x, y, z]);
        }
        return [x, y, z];
    };
    const nos = [];
    const topo = caminhar([D, 0, (R() - 0.5) * 60], [0, 1, 0], 270, 7, 1, nos);
    const ang = R() * DOIS_PI;
    caminhar(topo, [Math.cos(ang), 0.12, Math.sin(ang)], 190, 12, 0.7);          // canal horizontal na nuvem
    for (const p of nos) {
        const a = R() * DOIS_PI;
        caminhar(p, [Math.cos(a), R() * 0.9 - 0.35, Math.sin(a)], 18 + (R() * 45 | 0), 6, 0.28 + R() * 0.2);
    }

    // ---- 2. ONDAS N somadas em 4 faixas de distância (cada faixa recebe um filtro de absorção do ar) ----
    const LIMITES = [230, 750, 2000, Infinity];
    const CORTES = [9500, 3200, 1150, 430];
    // descargas de retorno: o mesmo canal "pisca" e estoura mais de uma vez
    const golpes = [{ t: 0, a: 1 }];
    let acum = 0;
    for (let k = 0, q = 1 + (R() * 3 | 0); k < q; k++) { acum += 0.05 + R() * 0.13; golpes.push({ t: acum, a: 0.3 + R() * 0.45 }); }

    const canais = [];
    for (let c = 0; c < 2; c++) {
        const faixas = LIMITES.map(() => new Float32Array(n));
        const ouvidoZ = c ? 0.12 : -0.12;
        let rMin = Infinity;
        for (const s of segs) { const r = Math.hypot(s[0], s[1], s[2]); if (r < rMin) rMin = r; }
        for (const s of segs) {
            const [x, y, z, ux, uy, uz, forca] = s;
            const r = Math.hypot(x, y - 1.7, z - ouvidoZ * 40);
            const cos = Math.abs((x * ux + y * uy + z * uz) / (Math.hypot(x, y, z) || 1));
            // o segmento visto "de lado" estoura muito mais forte que o visto "de ponta"
            const amp = forca * (0.12 + Math.pow(1 - cos, 1.6)) * Math.pow(rMin / Math.max(rMin, r), 1.25) * (0.5 + R());
            const atraso = Math.max(0, r - rMin) / SOM * 0.78;
            const T = 0.0032 + r * 0.0000075 + R() * 0.0018; // a onda se alonga (fica mais grave) com a distância
            const len = Math.max(4, Math.floor(T * sr));
            let b = 0; while (r > LIMITES[b]) b++;
            const saidaB = faixas[b];
            for (const g of golpes) {
                if (g.t > 0 && forca < 0.9) continue;          // só o tronco principal repete
                const i0 = Math.floor((t0 + atraso + g.t) * sr);
                for (let j = 0; j < len && i0 + j < n; j++) saidaB[i0 + j] += amp * g.a * (1 - 2 * j / len);
            }
        }
        const mix = new Float32Array(n), longe = new Float32Array(n);
        for (let b = 0; b < faixas.length; b++) {
            const d = faixas[b], k = kLP(CORTES[b] * (0.35 + 0.65 * perto));
            let a1 = 0, a2 = 0;
            for (let i = 0; i < n; i++) {
                a1 += k * (d[i] - a1); a2 += k * (a1 - a2);
                mix[i] += a2 * (b === 3 ? 1.35 : 1);
                if (b >= 2) longe[i] += Math.abs(a2); else longe[i] += Math.abs(a2) * 0.45;
            }
        }
        canais.push({ mix, longe });
        yield;
    }

    const picoDe = (d) => { let p = 1e-6; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > p) p = a; } return p; };
    const escalaMix = 1 / Math.max(picoDe(canais[0].mix), picoDe(canais[1].mix));

    // ---- 3. ESTALO INICIAL (somado igual nos dois ouvidos): chicotada + "KRA-KOOOM" ----
    const nC = Math.floor(sr * 1.6);
    const crk = new Float32Array(nC);
    {
        const kH = kLP(600), kT = kLP(95);
        const estouros = [{ t: 0, a: 1 }, { t: 0.018 + R() * 0.02, a: 0.75 }, { t: 0.07 + R() * 0.06, a: 0.9 }, { t: 0.2 + R() * 0.15, a: 0.45 }];
        let h = 0, l1 = 0, l2 = 0, fase = 0;
        for (let i = 0; i < nC; i++) {
            const t = i / sr, w = R() * 2 - 1;
            h += kH * (w - h);
            l1 += kT * (w - l1); l2 += kT * (l1 - l2);
            let seco = 0, peso = 0;
            for (const e of estouros) {
                const te = t - e.t;
                if (te < 0) continue;
                seco += e.a * (Math.exp(-te / 0.012) * 1.5 + Math.exp(-te / 0.085) * 0.32);
                peso += e.a * Math.min(1, te / 0.006) * Math.exp(-te / 0.28);
            }
            // golpe sub-grave que cai de ~75 Hz para ~28 Hz (o que se sente no peito)
            const tb = Math.max(0, t - 0.012);
            fase += DOIS_PI * (28 + 50 * Math.exp(-tb / 0.18)) / sr;
            const sub = Math.sin(fase) * Math.min(1, tb / 0.015) * Math.exp(-tb / 0.42);
            crk[i] = (w - h) * seco * 0.8 * perto + l2 / Math.sqrt(kT) * peso * 1.5 + sub * 0.75;
        }
    }
    const ganhoCrack = Math.pow(perto, 1.8) * 1.25;
    const iC = Math.floor(t0 * sr);

    // ---- 4. MONTAGEM: canal + textura rasgada + retumbo que segue a geometria + ecos do relevo ----
    for (let c = 0; c < 2; c++) {
        const { mix, longe } = canais[c];
        const out = buf.getChannelData(c);
        const escalaLonge = 1 / picoDe(longe);
        const kSeg = kLP(5), kR = kLP(75 + 70 * perto), kTx = kLP(900 + 2600 * perto), kTxB = kLP(180), kLead = kLP(1500);
        let env1 = 0, env2 = 0, rap = 0, r1 = 0, r2 = 0, x1 = 0, x2 = 0, hl = 0, flut = 1, alvo = 1, prox = 0;
        const seco = new Float32Array(n);
        const sqrtKR = Math.sqrt(kR);
        for (let i = 0; i < n; i++) {
            const t = i / sr, w = R() * 2 - 1, m = mix[i] * escalaMix, e = longe[i] * escalaLonge;
            env1 += kSeg * (e - env1); env2 += kSeg * (env1 - env2);
            rap += (Math.abs(m) - rap) * (Math.abs(m) > rap ? 0.2 : 0.004);
            if (t >= prox) { alvo = 0.45 + R() * 1.1; prox = t + 0.05 + R() * 0.16; }
            flut += (alvo - flut) * 0.0009;
            // retumbo grave
            r1 += kR * (w - r1); r2 += kR * (r1 - r2);
            const cauda = t > t0 ? Math.min(1, (t - t0) / 0.15) * Math.exp(-(t - t0) / (2.3 + dist * 1.3)) : 0;
            const retumbo = r2 / sqrtKR * (env2 * 3.2 + cauda * 0.55) * flut * 0.62;
            // textura de ar rasgando, colada nas ondas
            x1 += kTx * (w - x1); x2 += kTxB * (w - x2);
            const rasgo = (x1 - x2) * rap * (1.1 + 1.6 * perto);
            let v = m * 1.35 + rasgo + retumbo;
            const ic = i - iC;
            if (ic >= 0 && ic < nC) v += crk[ic] * ganhoCrack;
            // chiado e cliques do líder logo antes do estalo (só quando é perto)
            if (perto > 0.55 && i < iC) {
                const p = i / iC;
                hl += kLead * (w - hl);
                v += (w - hl) * (p * p * p * 0.07 + (R() < 0.0012 ? 0.5 * p : 0)) * perto;
            }
            seco[i] = v;
            if ((i & 65535) === 65535) yield;
        }
        yield;
        // ecos em morros, árvores e nuvens: cópias atrasadas e escurecidas, diferentes em cada ouvido
        out.set(seco);
        for (let k = 0; k < 5; k++) {
            const atraso = Math.floor((0.16 + k * 0.34 + R() * 0.3) * sr);
            const g = (0.42 - k * 0.062) * (0.7 + R() * 0.6);
            const kE = kLP(850 - k * 130);
            let a1 = 0, a2 = 0;
            for (let i = atraso; i < n; i++) { a1 += kE * (seco[i - atraso] - a1); a2 += kE * (a1 - a2); out[i] += a2 * g * 1.4; }
            yield;
        }
    }

    // ---- 5. acabamento: remove DC/infrassom, saturação suave (dá "peso") e normaliza ----
    let pico = 1e-6;
    for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c), a = Math.exp(-DOIS_PI * 22 / sr);
        let xa = 0, ya = 0;
        for (let i = 0; i < n; i++) { const x = d[i]; ya = a * (ya + x - xa); xa = x; d[i] = ya; const m = Math.abs(ya); if (m > pico) pico = m; }
        yield;
    }
    const drive = (2.1 + perto * 0.9) / pico;
    let pico2 = 1e-6;
    for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        const kAr = kLP(650 + 17000 * perto * perto); // o ar abafa também os agudos criados pela saturação
        let f1 = 0, f2 = 0;
        for (let i = 0; i < n; i++) {
            const tx = d[i] * drive;
            const tx2 = tx * tx;
            const th = tx > 3 ? 1 : (tx < -3 ? -1 : tx * (27 + tx2) / (27 + 9 * tx2));
            f1 += kAr * (th - f1); f2 += kAr * (f1 - f2);
            d[i] = f2 * Math.min(1, i / (sr * 0.004), (n - i) / (sr * 1.4));
            const m = Math.abs(d[i]); if (m > pico2) pico2 = m;
            if ((i & 131071) === 131071) yield;
        }
        yield;
    }
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= 0.98 / pico2; }
    return buf;
}

const DIST_FAIXAS = [0.1, 0.42, 0.8];
const trovaoPronto = (ctx, f) => trovoesCache[f] && trovoesCache[f].sampleRate === ctx.sampleRate;
function trovaoDaFaixa(ctx, faixa) {
    if (!trovaoPronto(ctx, faixa)) {
        const it = etapasTrovao(ctx, DIST_FAIXAS[faixa]);
        let r = it.next();
        while (!r.done) r = it.next();
        trovoesCache[faixa] = r.value;
    }
    return trovoesCache[faixa];
}

// ⚡ Pré-gera os trovões em pedacinhos (várias etapas curtas), para o primeiro raio não travar o jogo.
// iniciarSomChuva() já chama sozinho; se quiser, chame também na tela de carregamento.
let preparandoTrovoes = false;
export function prepararTrovoes() {
    if (preparandoTrovoes || !sfxAtivo()) return;
    preparandoTrovoes = true;
    let f = 0, it = null;
    const agendar = () => {
        if (typeof window !== 'undefined' && window.requestIdleCallback) window.requestIdleCallback(passo, { timeout: 2500 });
        else setTimeout(passo, 80);
    };
    const passo = () => {
        try {
            const ctx = getAudioContext();
            while (!it && f < DIST_FAIXAS.length && trovaoPronto(ctx, f)) f++;
            if (f >= DIST_FAIXAS.length) { preparandoTrovoes = false; return; }
            if (!it) it = etapasTrovao(ctx, DIST_FAIXAS[f]);
            const r = it.next();
            if (r.done) { if (!trovaoPronto(ctx, f)) trovoesCache[f] = r.value; it = null; f++; }
        } catch (e) { preparandoTrovoes = false; return; }
        agendar();
    };
    agendar();
}

// distancia: 0 (em cima de você) … 1 (muito longe). Sem argumento, sorteia (a maioria dos raios cai perto/médio).
// volume: multiplicador extra (ex.: trovões distantes de ambiente tocam mais baixo).
// atraso (opcional, segundos): tempo entre o clarão e o som, como na vida real. Padrão 0.
export function tocarSomTrovao(distancia, volume = 1, atraso = 0) {
    if (!sfxAtivo() || abaOculta()) return;
    const ctx = getAudioContext();
    try {
        const dist = (typeof distancia === 'number')
            ? Math.max(0, Math.min(1, distancia))
            : 0.02 + Math.pow(Math.random(), 1.6) * 0.65;
        const perto = 1 - dist;
        const faixa = dist < 0.30 ? 0 : (dist < 0.65 ? 1 : 2);
        const src = ctx.createBufferSource();
        src.buffer = trovaoDaFaixa(ctx, faixa);
        src.playbackRate.value = rnd(0.9, 1.08);
        // o ar absorve os agudos com a distância (de perto o estalo passa inteiro)
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = (1800 + 18000 * perto * perto) * (chuvaDentro ? 0.22 : 1); // dentro da cabana o trovão chega abafado
        const g = ctx.createGain();
        g.gain.value = (0.7 + 0.65 * perto) * volume * volMul * (chuvaDentro ? 0.7 : 1);   // alto: o compressor do master segura os picos
        src.connect(lp); lp.connect(g);
        const pan = rnd(-0.35, 0.35);
        saidaAoTerminar(ctx, src, g, 'sfx', 0.12 + 0.28 * dist, pan, lp);
        src.start(ctx.currentTime + Math.max(0, Number(atraso) || 0));
    } catch (e) {}
}
