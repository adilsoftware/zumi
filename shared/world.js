// 🗺️ GERAÇÃO DO MUNDO PROCEDURAL POR SEED (servidor + cliente)
// Rios grandes (com areia ou terra), mini-rios em áreas de terra, montanhas e sub-biomas de floresta sortidos.
import { MAP, SAND_WIDTH, SNOW_BIOME_Y } from "./constants.js";
import { gridInsert, gridNearby } from "./grid.js";
import { criarPRNG } from "./seed.js";

export const RIO_RETANGULO = { x: 0, y: MAP / 2 - 320, w: MAP, h: 640 };
export const RIO_CIRCULAR = { x: MAP / 2, y: MAP / 2, r: 1700 };
export const RAIO_MONTANHA = 2150;
export const CORES_ALGAS = ["#1b5e20", "#2ecc71", "#16a085", "#0a3d1d", "#27ae60"];

function distPontoSegmentoSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) {
        const ex = px - x1, ey = py - y1;
        return ex * ex + ey * ey;
    }
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = px - (x1 + t * dx), ey = py - (y1 + t * dy);
    return ex * ex + ey * ey;
}

function distCentroFormaSq(a, x, y) {
    if (a.kind === "circle") {
        const dx = x - a.x, dy = y - a.y;
        return dx * dx + dy * dy;
    }
    return distPontoSegmentoSq(x, y, a.x1, a.y1, a.x2, a.y2);
}

function foraCaixaForma(a, x, y, reach) {
    if (a.kind === "circle") {
        return x < a.x - reach || x > a.x + reach || y < a.y - reach || y > a.y + reach;
    }
    const minX = (a.x1 < a.x2 ? a.x1 : a.x2) - reach;
    const maxX = (a.x1 > a.x2 ? a.x1 : a.x2) + reach;
    if (x < minX || x > maxX) return true;
    const minY = (a.y1 < a.y2 ? a.y1 : a.y2) - reach;
    const maxY = (a.y1 > a.y2 ? a.y1 : a.y2) + reach;
    return y < minY || y > maxY;
}

function distFormaAgua(a, x, y) {
    return Math.sqrt(distCentroFormaSq(a, x, y)) - a.r;
}

export function limiteNeveY(layout, x) {
    const p1 = layout?.snowP1 || 0;
    const p2 = layout?.snowP2 || 0;
    return SNOW_BIOME_Y + Math.sin(x * 0.00038 + p1) * 520 + Math.cos(x * 0.00105 + p2) * 260;
}

export function pontoNoBiomaFrio(layout, x, y) {
    return y < limiteNeveY(layout, x);
}

// ---------- 🐊 Pântano e 🌍 sub-biomas ----------
// Tudo aqui usa PRNGs próprios: lago, rios, montanhas e mini-rios da seed continuam onde estavam.
const FATOR_MAX_PANTANO = 1.28;

// Raio do pântano em uma direção (borda irregular, igual no servidor e no cliente)
export function raioPantano(p, ang) {
    return p.r * (1 + 0.14 * Math.sin(3 * ang + p.p1) + 0.09 * Math.sin(5 * ang + p.p2) + 0.05 * Math.sin(9 * ang + p.p3));
}

export function pontoEmPantano(layout, x, y, pad = 0) {
    const ps = layout?.pantanos;
    if (!ps) return false;
    for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        const dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy;
        const max = p.r * FATOR_MAX_PANTANO + pad;
        if (max <= 0 || d2 > max * max) continue;
        const lim = raioPantano(p, Math.atan2(dy, dx)) + pad;
        if (lim > 0 && d2 < lim * lim) return true;
    }
    return false;
}

function criarPantanos(seed, aguas, montanhas, yBase) {
    const rng = criarPRNG(String(seed ?? "default") + "_pantano_v1");
    const pantanos = [];
    for (let n = 0; n < 2; n++) {
        let melhor = null, melhorNota = Infinity;
        // Se não couber no tamanho cheio, tenta de novo menor
        for (let esc = 1; esc > 0.4 && !melhor; esc *= 0.82) {
            for (let t = 0; t < 500; t++) {
                const r = (3300 + rng() * 900) * esc;
                const R = r * FATOR_MAX_PANTANO;
                const minY = yBase + R * 0.9, maxY = MAP - R - 250;
                if (maxY <= minY) continue;
                const x = R + 250 + rng() * (MAP - 2 * R - 500);
                const y = minY + rng() * (maxY - minY);
                if (montanhas.some(m => Math.hypot(x - m.x, y - m.y) < m.r + r * 1.12 + 250)) continue;
                if (pantanos.some(o => Math.hypot(x - o.x, y - o.y) < (r + o.r) * FATOR_MAX_PANTANO + 1500)) continue;
                let nota = 0; // prefere longe de água com praia de areia
                for (const a of aguas) {
                    if (a.sand > 0 && distFormaAgua(a, x, y) - a.sand < R) nota += a.kind === "circle" ? 6 : 1;
                }
                if (nota < melhorNota) {
                    melhorNota = nota;
                    melhor = { x: Math.round(x), y: Math.round(y), r: Math.round(r), p1: 0, p2: 0, p3: 0 };
                }
            }
        }
        if (!melhor) continue;
        melhor.p1 = rng() * Math.PI * 2;
        melhor.p2 = rng() * Math.PI * 2;
        melhor.p3 = rng() * Math.PI * 2;
        pantanos.push(melhor);

        // Lagoa central com dois braços + poças espalhadas
        const k = melhor.r / 3600;
        const poca = (x, y, r) => aguas.push({ kind: "circle", x, y, r, sand: 0, big: false, swamp: true });
        poca(melhor.x, melhor.y, (680 + rng() * 220) * k);
        const a0 = rng() * Math.PI * 2;
        for (let b = 0; b < 2; b++) {
            const a = a0 + b * (2.3 + rng() * 1.3), comp = melhor.r * (0.48 + rng() * 0.18);
            aguas.push({
                kind: "cap", x1: melhor.x, y1: melhor.y,
                x2: melhor.x + Math.cos(a) * comp, y2: melhor.y + Math.sin(a) * comp,
                r: (210 + rng() * 80) * k, sand: 0, big: false, swamp: true
            });
        }
        const qtd = 14 + Math.floor(rng() * 6);
        for (let q = 0; q < qtd; q++) {
            const a = rng() * Math.PI * 2, d = melhor.r * (0.33 + rng() * 0.49);
            poca(melhor.x + Math.cos(a) * d, melhor.y + Math.sin(a) * d, (140 + rng() * 240) * k);
        }
    }
    return pantanos;
}

function criarSubBiomas(seed, yBase, florestas) {
    const rng = criarPRNG(String(seed ?? "default") + "_subbiomas_v1");
    // Bioma do frio: taiga, tundra, campo de gelo e bétulas, 2 manchas de cada, embaralhadas
    const tipos = ["taiga", "tundra", "gelo", "betulas", "taiga", "tundra", "gelo", "betulas"];
    for (let i = tipos.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = tipos[i]; tipos[i] = tipos[j]; tipos[j] = tmp;
    }
    const frios = [];
    for (let i = 0; i < 8; i++) {
        frios.push({
            x: (i % 4 + 0.25 + rng() * 0.5) * MAP / 4,
            y: ((i >> 2) + 0.25 + rng() * 0.5) * SNOW_BIOME_Y / 2,
            r: (MAP / 8) * (0.85 + rng() * 0.3),
            tipo: tipos[i]
        });
    }
    // Região temperada: campinas floridas
    for (let i = 0; i < 3; i++) {
        florestas.push({
            x: 3500 + rng() * (MAP - 7000),
            y: yBase + 2500 + rng() * (MAP - yBase - 6000),
            r: 2700 + rng() * 1400,
            tipo: "campina"
        });
    }
    return frios;
}

// "swamp" | "taiga" | "tundra" | "gelo" | "betulas" | "snow" | "classic" | "autumn" | "deep" | "campina"
export function subBiomaNoPonto(layout, x, y) {
    if (pontoNoBiomaFrio(layout, x, y)) {
        const fs = layout.frios;
        let melhor = "snow", md2 = Infinity;
        if (fs) for (let i = 0; i < fs.length; i++) {
            const f = fs[i];
            const dx = x - f.x, dy = y - f.y, d2 = dx * dx + dy * dy;
            if (d2 < f.r * f.r && d2 < md2) { md2 = d2; melhor = f.tipo; }
        }
        return melhor;
    }
    if (pontoEmPantano(layout, x, y)) return "swamp";
    return tipoFlorestaNoPonto(layout, x, y);
}

export function criarLayoutMundo(seed = 123456) {
    const rng = criarPRNG(seed != null ? String(seed) + "_layout_v3" : "default_layout_v3");
    const snowP1 = rng() * Math.PI * 2;
    const snowP2 = rng() * Math.PI * 2;
    const aguas = [];
    const yBase = SNOW_BIOME_Y + 1200; // região temperada (abaixo do bioma da neve)

    // 1. Lago grande (sempre com praia de areia) na região temperada
    const lago = {
        kind: "circle",
        x: MAP * 0.35 + rng() * (MAP * 0.30),
        y: yBase + (MAP - yBase) * 0.22 + rng() * ((MAP - yBase) * 0.28),
        r: 1400 + rng() * 550,
        sand: SAND_WIDTH,
        big: true
    };
    aguas.push(lago);

    // 2. 2 Rios Grandes sinuosos na região temperada
    const criarCadeiaRio = (xIni, yIni, xFim, yFim, segs, raio, sand, big) => {
        const pts = [];
        for (let i = 0; i <= segs; i++) {
            const t = i / segs;
            const jitter = (i === 0 || i === segs) ? 0 : 1;
            const px = xIni + (xFim - xIni) * t + (rng() - 0.5) * 3600 * jitter;
            const py = yIni + (yFim - yIni) * t + (rng() - 0.5) * 3400 * jitter;
            pts.push({
                x: Math.max(400, Math.min(MAP - 400, px)),
                y: Math.max(yBase - 200, Math.min(MAP - 400, py))
            });
        }
        for (let i = 0; i < segs; i++) {
            aguas.push({
                kind: "cap",
                x1: pts[i].x, y1: pts[i].y,
                x2: pts[i + 1].x, y2: pts[i + 1].y,
                r: raio,
                sand,
                big
            });
        }
    };

    const faixaRioY = Math.max(2000, MAP - yBase - 9000);
    const r1yEsq = yBase + 4500 + rng() * faixaRioY;
    const r1yDir = yBase + 4500 + rng() * faixaRioY;
    criarCadeiaRio(0, r1yEsq, MAP, r1yDir, 5, 260 + rng() * 65, SAND_WIDTH, true);

    const r2xTop = MAP * 0.22 + rng() * (MAP * 0.56);
    const r2xBot = MAP * 0.22 + rng() * (MAP * 0.56);
    const r2Sand = rng() < 0.45 ? SAND_WIDTH : 0;
    criarCadeiaRio(r2xTop, yBase - 150, r2xBot, MAP, 5, 225 + rng() * 60, r2Sand, true);

    // 3. 5 Montanhas temperadas + 2 Montanhas Geladas no Bioma da Neve (ricas em Diamante & Carvão)
    const montanhas = [];
    const hTemp = MAP - yBase;
    const quadTemp = [
        [2200, MAP * 0.33, yBase + 1600, yBase + hTemp * 0.42],
        [MAP * 0.67, MAP - 2200, yBase + 1600, yBase + hTemp * 0.42],
        [2200, MAP * 0.33, yBase + hTemp * 0.58, MAP - 2200],
        [MAP * 0.67, MAP - 2200, yBase + hTemp * 0.58, MAP - 2200],
        [MAP * 0.35, MAP * 0.65, yBase + 3200, MAP - 3500]
    ];
    for (let q = 0; q < quadTemp.length; q++) {
        const [x0, x1, y0, y1] = quadTemp[q];
        const r = q === 4 ? (1450 + rng() * 400) : (1750 + rng() * 520);
        for (let t = 0; t < 45; t++) {
            const mx = x0 + rng() * (x1 - x0);
            const my = y0 + rng() * (y1 - y0);
            const pertoLago = Math.hypot(mx - lago.x, my - lago.y) < r + lago.r + 1200;
            const pertoAgua = aguas.some(a => distFormaAgua(a, mx, my) < r + (a.sand || 0) + 550);
            const pertoMont = montanhas.some(m => Math.hypot(mx - m.x, my - m.y) < r + m.r + 1700);
            if (!pertoLago && !pertoAgua && !pertoMont) {
                montanhas.push({ x: Math.round(mx), y: Math.round(my), r: Math.round(r), cold: false });
                break;
            }
        }
    }

    const quadNeve = [
        [MAP * 0.09, MAP * 0.41, SNOW_BIOME_Y * 0.27, SNOW_BIOME_Y * 0.68],
        [MAP * 0.59, MAP * 0.91, SNOW_BIOME_Y * 0.27, SNOW_BIOME_Y * 0.68]
    ];
    for (let q = 0; q < quadNeve.length; q++) {
        const [x0, x1, y0, y1] = quadNeve[q];
        const r = 1650 + rng() * 450;
        const mx = x0 + rng() * (x1 - x0);
        const my = y0 + rng() * (y1 - y0);
        montanhas.push({ x: Math.round(mx), y: Math.round(my), r: Math.round(r), cold: true });
    }

    // 4. 10 Mini-rios em áreas de terra na região temperada (sem areia)
    const bigAguas = aguas.filter(a => a.big);
    let miniCriados = 0;
    for (let t = 0; t < 180 && miniCriados < 10; t++) {
        let sx, sy;
        if (miniCriados < 5 && bigAguas.length > 0) {
            const base = bigAguas[Math.floor(rng() * bigAguas.length)];
            const bx = base.kind === "circle" ? base.x : (base.x1 + base.x2) * 0.5;
            const by = base.kind === "circle" ? base.y : (base.y1 + base.y2) * 0.5;
            const ang = rng() * Math.PI * 2;
            const dist = (base.r || 260) + 650 + rng() * 2600;
            sx = bx + Math.cos(ang) * dist;
            sy = by + Math.sin(ang) * dist;
        } else {
            sx = 2200 + rng() * (MAP - 4400);
            sy = yBase + 1500 + rng() * (MAP - yBase - 3500);
        }
        if (sx < 1600 || sx > MAP - 1600 || sy < yBase + 600 || sy > MAP - 1600) continue;
        const angRio = rng() * Math.PI * 2;
        const len1 = 440 + rng() * 520;
        const len2 = 440 + rng() * 520;
        const mx = sx + Math.cos(angRio) * len1;
        const my = sy + Math.sin(angRio) * len1;
        const ex = mx + Math.cos(angRio + (rng() - 0.5) * 1.1) * len2;
        const ey = my + Math.sin(angRio + (rng() - 0.5) * 1.1) * len2;
        const rMini = 88 + rng() * 38;
        const bateMontOuNeve = [sx, mx, ex].some((px, idx) => {
            const py = [sy, my, ey][idx];
            return py < yBase || montanhas.some(m => Math.hypot(px - m.x, py - m.y) < m.r + rMini + 260);
        });
        if (bateMontOuNeve) continue;
        aguas.push({ kind: "cap", x1: sx, y1: sy, x2: mx, y2: my, r: rMini, sand: 0, big: false });
        aguas.push({ kind: "cap", x1: mx, y1: my, x2: ex, y2: ey, r: rMini, sand: 0, big: false });
        miniCriados++;
    }

    // 5. Sub-biomas dentro da própria floresta temperada (Clássica, Bosque Outonal e Mata Profunda)
    const florestas = [];
    const tiposFl = ["autumn", "deep", "autumn", "deep", "classic", "classic"];
    for (let i = 0; i < tiposFl.length; i++) {
        for (let t = 0; t < 25; t++) {
            const fx = 2800 + rng() * (MAP - 5600);
            const fy = yBase + 1500 + rng() * (MAP - yBase - 4000);
            const fr = 4200 + rng() * 2600;
            const sobrepoe = florestas.some(f => Math.hypot(fx - f.x, fy - f.y) < (fr + f.r) * 0.55);
            if (!sobrepoe || t === 24) {
                florestas.push({ x: fx, y: fy, r: fr, tipo: tiposFl[i] });
                break;
            }
        }
    }

    // 6. Sub-biomas do frio + campinas, pântanos, lama e rios/trechos congelados no bioma do frio
    const frios = criarSubBiomas(seed, yBase, florestas);
    const pantanos = criarPantanos(seed, aguas, montanhas, yBase);
    criarLamaPantano(seed, pantanos, aguas);
    criarAguasFrias(seed, aguas, montanhas, { snowP1, snowP2 });

    return { aguas, montanhas, florestas, frios, pantanos, snowP1, snowP2 };
}

function criarLamaPantano(seed, pantanos, aguas) {
    if (!pantanos || pantanos.length === 0) return;
    const rng = criarPRNG(String(seed ?? "default") + "_lama_v1");
    const p = pantanos[0]; // sempre o primeiro pântano tem o lamaçal principal
    p.lamas = [];
    for (let t = 0; t < 260 && p.lamas.length < 18; t++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * p.r * 0.82;
        const x = Math.round(p.x + Math.cos(a) * d);
        const y = Math.round(p.y + Math.sin(a) * d);
        const r = Math.round(85 + rng() * 115);
        const emAgua = aguas.some(ag => !ag.frozen && distFormaAgua(ag, x, y) < r * 0.35);
        if (emAgua) continue;
        if (p.lamas.some(l => Math.hypot(l.x - x, l.y - y) < (l.r + r) * 0.72)) continue;
        p.lamas.push({ x, y, r, rot: Number((rng() * Math.PI).toFixed(2)) });
    }
}

export function pontoEmLama(layout, x, y) {
    const ps = layout?.pantanos;
    if (!ps) return false;
    for (let i = 0; i < ps.length; i++) {
        const ls = ps[i].lamas;
        if (!ls) continue;
        for (let k = 0; k < ls.length; k++) {
            const l = ls[k];
            const dx = x - l.x, dy = y - l.y;
            if (Math.abs(dx) < l.r && Math.abs(dy) < l.r && dx * dx + dy * dy < l.r * l.r) return true;
        }
    }
    return false;
}

function criarAguasFrias(seed, aguas, montanhas, layoutBase) {
    const rng = criarPRNG(String(seed ?? "default") + "_rio_frio_v1");
    const limY = (x) => limiteNeveY(layoutBase, x);

    // 1. Lago glacial aberto no Bioma do Frio
    for (let t = 0; t < 80; t++) {
        const lx = MAP * 0.12 + rng() * (MAP * 0.76);
        const ly = 1400 + rng() * Math.max(1200, SNOW_BIOME_Y - 3400);
        const lr = 500 + rng() * 280;
        if (ly + lr + 200 >= limY(lx)) continue;
        if (montanhas.some(m => Math.hypot(lx - m.x, ly - m.y) < m.r + lr + 380)) continue;
        aguas.push({ kind: "circle", x: Math.round(lx), y: Math.round(ly), r: Math.round(lr), sand: 0, big: true, cold: true, frozen: false });
        break;
    }

    // 2. Rio frio alternando água gelada aberta e trechos congelados (pontes naturais de gelo)
    const xIni = 1200 + rng() * (MAP * 0.09);
    const xFim = MAP - (1200 + rng() * (MAP * 0.09));
    const yBaseFrio = SNOW_BIOME_Y * 0.32 + rng() * (SNOW_BIOME_Y * 0.34);
    const segs = 6;
    const rRioFrio = Math.round(145 + rng() * 45);
    const pts = [];
    for (let i = 0; i <= segs; i++) {
        const tt = i / segs;
        let px = xIni + (xFim - xIni) * tt + (i > 0 && i < segs ? (rng() - 0.5) * 1600 : 0);
        let py = Math.max(750, Math.min(limY(px) - 550, yBaseFrio + (rng() - 0.5) * 2200));
        for (let mi = 0; mi < montanhas.length; mi++) {
            const m = montanhas[mi];
            const d = Math.hypot(px - m.x, py - m.y);
            const minD = m.r + rRioFrio + 180;
            if (d < minD && d > 0) {
                px = m.x + ((px - m.x) / d) * minD;
                py = m.y + ((py - m.y) / d) * minD;
            }
        }
        pts.push({ x: Math.round(px), y: Math.round(py) });
    }
    // Às vezes (45%) o rio frio corta pelo meio de uma montanha gelada formando um cânion!
    const friasM = montanhas.filter(m => m.cold);
    const montanhaCanion = (friasM.length > 0 && rng() < 0.45)
        ? friasM[Math.floor(rng() * friasM.length)]
        : null;

    if (montanhaCanion) {
        const angC = (rng() - 0.5) * 0.9;
        const distC = montanhaCanion.r + 750;
        const cx1 = Math.round(Math.max(600, Math.min(MAP - 600, montanhaCanion.x - Math.cos(angC) * distC)));
        const cy1 = Math.round(Math.max(700, Math.min(limY(cx1) - 450, montanhaCanion.y - Math.sin(angC) * distC)));
        const cx2 = Math.round(Math.max(600, Math.min(MAP - 600, montanhaCanion.x + Math.cos(angC) * distC)));
        const cy2 = Math.round(Math.max(700, Math.min(limY(cx2) - 450, montanhaCanion.y + Math.sin(angC) * distC)));
        const congeladoCanion = rng() < 0.35;
        aguas.push({
            kind: "cap",
            x1: cx1, y1: cy1, x2: cx2, y2: cy2,
            r: Math.round(135 + rng() * 35),
            sand: 0, big: !congeladoCanion, cold: true, frozen: congeladoCanion, canyon: true
        });
    }

    for (let i = 0; i < segs; i++) {
        // Os rios frios normais desviam das montanhas pelo contorno
        const pA = pts[i], pB = pts[i + 1];
        for (let mi = 0; mi < montanhas.length; mi++) {
            const m = montanhas[mi];
            const limM = m.r + rRioFrio + 140;
            if (distPontoSegmentoSq(m.x, m.y, pA.x, pA.y, pB.x, pB.y) < limM * limM) {
                const mx = (pA.x + pB.x) * 0.5, my = (pA.y + pB.y) * 0.5;
                const angM = Math.atan2(my - m.y, mx - m.x);
                const nx = Math.round(m.x + Math.cos(angM) * (limM + 180));
                const ny = Math.round(Math.max(700, Math.min(limY(nx) - 450, m.y + Math.sin(angM) * (limM + 180))));
                pts.splice(i + 1, 0, { x: nx, y: ny });
                break;
            }
        }
    }
    for (let i = 0; i < pts.length - 1; i++) {
        const frozen = (i % 2 === 1);
        aguas.push({
            kind: "cap",
            x1: pts[i].x, y1: pts[i].y,
            x2: pts[i + 1].x, y2: pts[i + 1].y,
            r: rRioFrio, sand: 0, big: !frozen, cold: true, frozen
        });
    }

    // 3. Rio congelado menor no extremo norte
    const fx1 = MAP * 0.18 + rng() * (MAP * 0.37);
    const fy1 = 800 + rng() * 1500;
    const ang = (rng() - 0.5) * 0.8;
    const len = 2400 + rng() * 1200;
    const fx2 = Math.max(800, Math.min(MAP - 800, fx1 + Math.cos(ang) * len));
    const fy2 = Math.max(700, Math.min(limY(fx2) - 400, fy1 + Math.sin(ang) * len));
    if (!montanhas.some(m => distPontoSegmentoSq(m.x, m.y, fx1, fy1, fx2, fy2) < (m.r + 220) * (m.r + 220))) {
        aguas.push({
            kind: "cap",
            x1: Math.round(fx1), y1: Math.round(fy1),
            x2: Math.round(fx2), y2: Math.round(fy2),
            r: Math.round(115 + rng() * 35), sand: 0, big: false, cold: true, frozen: true
        });
    }
}

let layoutAtivo = criarLayoutMundo(123456);
export const MONTANHAS = layoutAtivo.montanhas;

export function setLayoutAtivo(layout) {
    if (!layout) return;
    layoutAtivo = layout;
    MONTANHAS.length = 0;
    for (let i = 0; i < layout.montanhas.length; i++) MONTANHAS.push(layout.montanhas[i]);
}

export function pontoEmAgua(layout, x, y) {
    if (pontoEmRioCongelado(layout, x, y)) return false;
    const aguas = layout.aguas;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        if (a.frozen || a.r <= 0 || foraCaixaForma(a, x, y, a.r)) continue;
        if (distCentroFormaSq(a, x, y) < a.r * a.r) return true;
    }
    return false;
}

export function pontoEmRioCongelado(layout, x, y) {
    const aguas = layout.aguas;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        if (!a.frozen || a.r <= 0 || foraCaixaForma(a, x, y, a.r)) continue;
        if (distCentroFormaSq(a, x, y) < a.r * a.r) return true;
    }
    return false;
}

export function pontoEmAreia(layout, x, y) {
    const aguas = layout.aguas;
    let naAreia = false;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        if (a.frozen) continue;
        const r = a.r;
        const sand = (!naAreia && a.sand > 0) ? a.sand : 0;
        const reach = r + sand;
        if (reach <= 0 || foraCaixaForma(a, x, y, reach)) continue;
        const d2 = distCentroFormaSq(a, x, y);
        if (r > 0 && d2 < r * r) return false;
        if (sand > 0 && d2 < reach * reach) naAreia = true;
    }
    return naAreia;
}

export function pontoEmMontanha(layout, x, y, pad = 20) {
    const ms = layout.montanhas;
    for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        const rad = m.r + pad;
        if (rad <= 0) continue;
        const dx = x - m.x, dy = y - m.y;
        if (dx * dx + dy * dy < rad * rad) return true;
    }
    return false;
}

export function distanciaAguaLayout(layout, x, y) {
    const aguas = layout.aguas;
    let minD = Infinity;
    for (let i = 0; i < aguas.length; i++) {
        if (aguas[i].frozen) continue;
        const d = distFormaAgua(aguas[i], x, y);
        if (d <= 0) return 0;
        if (d < minD) minD = d;
    }
    return minD;
}

export function tipoFlorestaNoPonto(layout, x, y) {
    const fls = layout.florestas;
    if (!fls) return "classic";
    let melhor = "classic", md2 = Infinity;
    for (let i = 0; i < fls.length; i++) {
        const f = fls[i];
        const dx = x - f.x, dy = y - f.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < f.r * f.r && d2 < md2) { md2 = d2; melhor = f.tipo; }
    }
    return melhor;
}

function pesoFormaAgua(a) {
    return a.kind === "circle"
        ? Math.PI * a.r * a.r
        : Math.hypot(a.x2 - a.x1, a.y2 - a.y1) * a.r * 2;
}

export function pontoAleatorioNaAgua(rng, layout, filtro = false) {
    const aguas = layout.aguas;
    const aceita = (a) => {
        if (a.frozen) return false;
        if (filtro === true) return Boolean(a.big);
        if (filtro === "cold") return Boolean(a.cold);
        if (filtro === "swamp") return Boolean(a.swamp);
        return true;
    };
    let tot = 0, primeiro = null;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        if (!aceita(a)) continue;
        if (!primeiro) primeiro = a;
        tot += pesoFormaAgua(a);
    }
    let esc = primeiro;
    if (!esc) {
        for (let i = 0; i < aguas.length; i++) {
            if (!aguas[i].frozen) { esc = aguas[i]; break; }
        }
        esc = esc || aguas[0];
    } else {
        let r = rng() * tot;
        for (let i = 0; i < aguas.length; i++) {
            const a = aguas[i];
            if (!aceita(a)) continue;
            r -= pesoFormaAgua(a);
            if (r <= 0) { esc = a; break; }
        }
    }
    for (let tent = 0; tent < 12; tent++) {
        let px, py;
        if (esc.kind === "circle") {
            const ang = rng() * Math.PI * 2;
            const d = Math.sqrt(rng()) * Math.max(10, esc.r - 35);
            px = esc.x + Math.cos(ang) * d;
            py = esc.y + Math.sin(ang) * d;
        } else {
            const t = rng();
            const ang = rng() * Math.PI * 2;
            const off = Math.sqrt(rng()) * Math.max(10, esc.r - 30);
            px = esc.x1 + (esc.x2 - esc.x1) * t + Math.cos(ang) * off;
            py = esc.y1 + (esc.y2 - esc.y1) * t + Math.sin(ang) * off;
        }
        if (!pontoEmRioCongelado(layout, px, py) || tent === 11) {
            return { x: px, y: py, big: esc.big, cold: Boolean(esc.cold), swamp: Boolean(esc.swamp) };
        }
    }
}

export function isInRiver(x, y) { return pontoEmAgua(layoutAtivo, x, y); }
export function isInFrozenRiver(x, y) { return pontoEmRioCongelado(layoutAtivo, x, y); }
export function isInSand(x, y) { return pontoEmAreia(layoutAtivo, x, y); }
export function inMountain(x, y, pad = 20) { return pontoEmMontanha(layoutAtivo, x, y, pad); }
export function distanciaAgua(x, y) { return distanciaAguaLayout(layoutAtivo, x, y); }
export function isInColdBiome(x, y) { return pontoNoBiomaFrio(layoutAtivo, x, y); }
export function isInSwamp(x, y, pad = 0) { return pontoEmPantano(layoutAtivo, x, y, pad); }
export function isInMud(x, y) { return pontoEmLama(layoutAtivo, x, y); }
export function getSnowBorderY(x) { return limiteNeveY(layoutAtivo, x); }

// ---------- Geração ----------
function criarPedra(x, y, raio, tipo, rng) {
    const points = [];
    const n = 6 + Math.floor(rng() * 5);
    for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 / n) * i;
        const rad = raio * (0.7 + rng() * 0.6);
        points.push({ x: Math.cos(angle) * rad, y: Math.sin(angle) * rad });
    }
    return { type: tipo, x, y, r: raio, points };
}

// Os vértices de uma pedra chegam a 1.3x o raio (ver criarPedra).
const ALCANCE_PEDRA = 1.3;
const FOLGA_PEDRAS = 8;
const ANGULO_AUREO = Math.PI * (3 - Math.sqrt(5));

function localLivre(ocupadas, x, y, raio) {
    for (let i = 0; i < ocupadas.length; i++) {
        const o = ocupadas[i];
        const min = (raio + o.r) * ALCANCE_PEDRA + FOLGA_PEDRAS;
        const dx = x - o.x, dy = y - o.y;
        if (dx * dx + dy * dy < min * min) return false;
    }
    return true;
}

// Se a pedra caiu em cima de outra, procura um lugar livre no mesmo anel da montanha.
// Não consome o rng: o resto do mundo gerado pela mesma seed não muda de lugar.
function afastarPedra(pedra, ocupadas, m, angulo, u) {
    for (let k = 1; k <= 200 && !localLivre(ocupadas, pedra.x, pedra.y, pedra.r); k++) {
        const a = angulo + k * ANGULO_AUREO;
        const d = m.r * (0.30 + ((u + k * 0.618034) % 1) * 0.60);
        pedra.x = m.x + Math.cos(a) * d;
        pedra.y = m.y + Math.sin(a) * d;
    }
    ocupadas.push(pedra);
}

export function gerarMontanhas(rng, layout = layoutAtivo) {
    const montanhas = layout.montanhas.map(m => ({
        x: m.x, y: m.y, r: m.r, cold: Boolean(m.cold),
        ouro: [], pedra: [], ferro: [], carvao: [], diamante: []
    }));
    // Todas as pedras de cada montanha, de qualquer tipo
    const ocupadas = montanhas.map(() => []);
    const addRocks = (i, lista, quantidade, raio, tipo) => {
        const m = montanhas[i];
        for (let n = 0; n < quantidade; n++) {
            const a = rng() * Math.PI * 2;
            const u = rng();
            const d = m.r * (0.30 + u * 0.60);
            const pedra = criarPedra(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, raio, tipo, rng);
            afastarPedra(pedra, ocupadas[i], m, a, u);
            lista.push(pedra);
        }
    };

    montanhas.forEach((m, i) => {
        addRocks(i, m.ouro, m.cold ? 10 : (m.r < 1700 ? 20 : 28), 25, "gold");
        addRocks(i, m.pedra, m.cold ? 18 : (m.r < 1700 ? 20 : 28), 30, "stone");
    });
    montanhas.forEach((m, i) => {
        addRocks(i, m.ferro, m.cold ? 18 : (m.r < 1700 ? 15 : 22), 27, "iron");
        addRocks(i, m.carvao, m.cold ? 24 : 20, 25, "coal");
        addRocks(i, m.diamante, m.cold ? 15 : 2, 23, "diamond");
    });
    // Remove minérios que cairiam dentro de um cânion glacial
    const foraDaAgua = (p) => !pontoEmAgua(layout, p.x, p.y) && !pontoEmRioCongelado(layout, p.x, p.y);
    for (let i = 0; i < montanhas.length; i++) {
        const m = montanhas[i];
        m.ouro = m.ouro.filter(foraDaAgua);
        m.pedra = m.pedra.filter(foraDaAgua);
        m.ferro = m.ferro.filter(foraDaAgua);
        m.carvao = m.carvao.filter(foraDaAgua);
        m.diamante = m.diamante.filter(foraDaAgua);
    }
    return montanhas;
}

export function gerarAlgas(rng, quantidade = 220, layout = layoutAtivo) {
    const algas = [];
    for (let i = 0; i < quantidade; i++) {
        const pos = pontoAleatorioNaAgua(rng, layout, false);
        const numStalks = Math.floor(rng() * 3) + 1;
        const stalks = [];
        for (let j = 0; j < numStalks; j++) {
            stalks.push({
                offX: (rng() - 0.5) * 25,
                size: 30 + rng() * 40,
                width: 6 + rng() * 6,
                phase: rng() * Math.PI * 2,
                color: CORES_ALGAS[Math.floor(rng() * CORES_ALGAS.length)]
            });
        }
        algas.push({ x: pos.x, y: pos.y, stalks, speed: 0.002 + rng() * 0.002 });
    }
    return algas;
}

const CORES_FLORES = ["#ff5252", "#a29bfe", "#fdcb6e", "#ff7eb6", "#74b9ff", "#ffffff"];
const CORES_FLORES_OUTONO = ["#fdcb6e", "#ff7675", "#e17055", "#ffeaa7", "#ffffff"];

// dens = fração dos pontos sorteados que vira planta; arvore = chance de ser árvore; lim = espaçamento
const FLORA_SUB = {
    classic: { dens: 1,    arvore: 0.50, lim: 160, grande: 0.70, cores: ["#1b5e20", "#2ecc71"] },
    autumn:  { dens: 1,    arvore: 0.46, lim: 160, grande: 0.70, cores: null },
    deep:    { dens: 1,    arvore: 0.58, lim: 148, grande: 0.55, cores: ["#0f4c3a", "#136f4a"] },
    campina: { dens: 0.55, arvore: 0.14, lim: 205, grande: 0.88, cores: ["#3c7d22", "#7bc043"] },
    swamp:   { dens: 0.85, arvore: 0.38, lim: 180, grande: 0.55, cores: ["#34451b", "#566b27"] },
    snow:    { dens: 1,    arvore: 0.56, lim: 175, grande: 0.42, cores: ["#255e55", "#327a6c"] },
    taiga:   { dens: 1,    arvore: 0.78, lim: 145, grande: 0.28, cores: ["#173f3b", "#1f5650"] },
    tundra:  { dens: 0.38, arvore: 0.12, lim: 205, grande: 0.85, cores: ["#56624a", "#6f7a5c"] },
    gelo:    { dens: 0.14, arvore: 0.07, lim: 260, grande: 0.75, cores: ["#5f8f9c", "#7fb0ba"] },
    betulas: { dens: 0.80, arvore: 0.52, lim: 185, grande: 0.80, cores: ["#8a9a3c", "#c2bd55"] }
};

export function gerarFlora(rng, montanhas, layout = layoutAtivo) {
    const arvores = [], arbustos = [], palmeiras = [], gravetos = [], flores = [];
    const areaMontanhas = { montanhas };
    const dentroMontanha = (x, y) => pontoEmMontanha(areaMontanhas, x, y, 0);
    const gridPerto = new Map();
    const gridArvores = new Map();
    const pertoDe = (grid, x, y, raioDe) => {
        const perto = gridNearby(grid, x, y);
        for (let k = 0; k < perto.length; k++) {
            const dx = x - perto[k].x, dy = y - perto[k].y, lim = raioDe(perto[k]);
            if (dx * dx + dy * dy < lim * lim) return true;
        }
        return false;
    };
    const limProprio = o => o.lim;
    const limFixo = () => 80;

    // Canteiro de flores ao redor de uma árvore
    const espalharFlores = (arv, quantidade, distMin, distVar, tamMin, tamVar, paleta, nearHive) => {
        for (let f = 0; f < quantidade; f++) {
            const a = rng() * Math.PI * 2;
            const d = arv.r + distMin + rng() * distVar;
            const fx = Math.max(40, Math.min(MAP - 40, arv.x + Math.cos(a) * d));
            const fy = Math.max(40, Math.min(MAP - 40, arv.y + Math.sin(a) * d));
            if (pontoEmAgua(layout, fx, fy) || dentroMontanha(fx, fy)) continue;
            const flor = {
                x: fx, y: fy,
                color: paleta[Math.floor(rng() * paleta.length)],
                size: tamMin + rng() * tamVar
            };
            if (nearHive) flor.nearHive = true;
            flores.push(flor);
        }
    };

    for (let i = 0; i < 22000; i++) {
        const x = rng() * MAP, y = rng() * MAP;
        // Testes do mais barato ao mais caro
        if (dentroMontanha(x, y) || pertoDe(gridPerto, x, y, limProprio)) continue;
        if (!pontoEmAgua(layout, x, y) && !pontoEmRioCongelado(layout, x, y) && !pontoEmAreia(layout, x, y)) {
            const naNeve = pontoNoBiomaFrio(layout, x, y);
            const subBioma = subBiomaNoPonto(layout, x, y);
            const cfg = FLORA_SUB[subBioma] || FLORA_SUB.classic;
            if (cfg.dens < 1 && rng() > cfg.dens) continue;
            const pantano = subBioma === "swamp";

            if (rng() < cfg.arvore) {
                const grande = rng() > cfg.grande;
                const tipoRoll = rng();
                const temMel = !naNeve && !pantano;
                const hasHive = temMel && !grande && tipoRoll < (subBioma === "autumn" ? 0.13 : 0.10);
                const hasFlowers = temMel && !hasHive && tipoRoll < (subBioma === "autumn" || subBioma === "campina" ? 0.36 : 0.28);
                const hasApples = temMel && !grande && !hasHive && tipoRoll >= 0.72;
                let corArv;
                if (subBioma === "autumn") {
                    const tonsOut = ["#d4882a", "#c96a26", "#7a9a32"];
                    corArv = grande ? "#9a5a18" : tonsOut[Math.floor(rng() * tonsOut.length)];
                } else {
                    corArv = cfg.cores[grande ? 0 : 1];
                }
                const arv = { type: "tree", x, y, r: grande ? 75 : 54, grande, snowy: naNeve, color: corArv, subBioma, hasHive, hasFlowers, hasApples };
                arvores.push(arv);
                gridInsert(gridPerto, { x, y, lim: cfg.lim });
                gridInsert(gridArvores, arv);

                const paletaF = subBioma === "autumn" ? CORES_FLORES_OUTONO : CORES_FLORES;
                if (hasHive) {
                    espalharFlores(arv, 5 + Math.floor(rng() * 12), 14, 78, 3.5, 2.8, paletaF, true);
                } else if (hasFlowers) {
                    espalharFlores(arv, 2 + Math.floor(rng() * 4), 10, 42, 3, 2.5, paletaF, false);
                }
            } else {
                const rand = rng();
                let variante = "blueberry";
                if (naNeve) {
                    if (rand < 0.74) variante = "snow";
                    else if (rand < 0.92) variante = "none";
                    else if (rand < 0.96) variante = "blueberry";
                    else if (rand < 0.98) variante = "pepper";
                    else variante = "grape";
                } else if (subBioma === "autumn") {
                    if (rand < 0.25) variante = "none";
                    else if (rand < 0.42) variante = "leafy";
                    else if (rand < 0.62) variante = "flowered";
                    else if (rand < 0.72) variante = "pepper";
                    else if (rand < 0.80) variante = "grape";
                } else if (pantano) {
                    if (rand < 0.45) variante = "none";
                    else if (rand < 0.78) variante = "mossy";
                    else variante = "leafy";
                } else if (subBioma === "campina") {
                    if (rand < 0.15) variante = "none";
                    else if (rand < 0.30) variante = "leafy";
                    else if (rand < 0.80) variante = "flowered";
                    else if (rand < 0.90) variante = "grape";
                } else if (subBioma === "deep") {
                    if (rand < 0.28) variante = "none";
                    else if (rand < 0.52) variante = "mossy";
                    else if (rand < 0.66) variante = "leafy";
                    else if (rand < 0.75) variante = "grape";
                    else if (rand < 0.82) variante = "blueberry";
                } else {
                    if (rand < 0.30) variante = "none";
                    else if (rand < 0.44) variante = "leafy";
                    else if (rand < 0.56) variante = "mossy";
                    else if (rand < 0.66) variante = "flowered";
                    else if (rand < 0.73) variante = "grape";
                    else if (rand < 0.80) variante = "pepper";
                }
                arbustos.push({ x, y, r: 40, variante });
                gridInsert(gridPerto, { x, y, lim: 140 });
            }
        }
    }

    const gridPalmas = new Map();
    for (let i = 0; i < 3800; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        if (pontoEmAreia(layout, x, y)) {
            if (!pertoDe(gridPalmas, x, y, limFixo)) {
                const palma = { type: "palm", x, y, r: 35, colR: 20 };
                palmeiras.push(palma);
                gridInsert(gridPalmas, palma);
            }
        }
    }

    for (let i = 0; i < 1000; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        if (dentroMontanha(x, y) || pontoEmAgua(layout, x, y) || pontoEmAreia(layout, x, y)) continue;
        if (!pertoDe(gridArvores, x, y, limFixo)) gravetos.push({ type: "stick", x, y, r: 10 });
    }

    for (let i = 0; i < 1650; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        if (pontoNoBiomaFrio(layout, x, y) || pontoEmAgua(layout, x, y) || pontoEmAreia(layout, x, y) || dentroMontanha(x, y)) continue;
        if (!pertoDe(gridArvores, x, y, limFixo)) {
            const subB = tipoFlorestaNoPonto(layout, x, y);
            const paletaF = subB === "autumn" ? CORES_FLORES_OUTONO : CORES_FLORES;
            flores.push({
                x, y,
                color: paletaF[Math.floor(rng() * paletaF.length)],
                size: 3 + rng() * 3
            });
        }
    }

    // Tapete extra de flores nas campinas
    const fls = layout.florestas || [];
    for (let i = 0; i < fls.length; i++) {
        const f = fls[i];
        if (f.tipo !== "campina") continue;
        for (let n = 0; n < 520; n++) {
            const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * f.r;
            const x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d;
            if (x < 40 || y < 40 || x > MAP - 40 || y > MAP - 40) continue;
            if (subBiomaNoPonto(layout, x, y) !== "campina") continue;
            if (pontoEmAgua(layout, x, y) || pontoEmAreia(layout, x, y) || dentroMontanha(x, y) || pertoDe(gridArvores, x, y, limFixo)) continue;
            flores.push({ x, y, color: CORES_FLORES[Math.floor(rng() * CORES_FLORES.length)], size: 3 + rng() * 3.5 });
        }
    }

    return { arvores, arbustos, palmeiras, gravetos, flores };
}

export function gerarMundo(rng, seed = null) {
    const layout = criarLayoutMundo(seed);
    const montanhas = gerarMontanhas(rng, layout);
    const algas = gerarAlgas(rng, 240, layout);
    const flora = gerarFlora(rng, montanhas, layout);

    const recursos = [];
    montanhas.forEach(m => {
        m.ouro.forEach(p => recursos.push(p));
        m.pedra.forEach(p => recursos.push(p));
        m.ferro.forEach(p => recursos.push(p));
        m.carvao.forEach(p => recursos.push(p));
        m.diamante.forEach(p => recursos.push(p));
    });
    flora.arvores.forEach(p => recursos.push(p));
    flora.palmeiras.forEach(p => recursos.push(p));
    flora.gravetos.forEach(p => recursos.push(p));
    recursos.forEach((r, i) => { r.mapIdx = i; });

    return { layout, montanhas, algas, arbustos: flora.arbustos, recursos, flores: flora.flores };
}