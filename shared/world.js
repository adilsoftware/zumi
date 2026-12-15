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

export function criarLayoutMundo(seed = 123456) {
    const rng = criarPRNG(seed != null ? String(seed) + "_layout_v3" : "default_layout_v3");
    const snowP1 = rng() * Math.PI * 2;
    const snowP2 = rng() * Math.PI * 2;
    const aguas = [];
    const yBase = SNOW_BIOME_Y + 1200; // região temperada (abaixo do bioma da neve)

    // 1. Lago grande (sempre com praia de areia) na região temperada
    const lago = {
        kind: "circle",
        x: 13500 + rng() * 11000,
        y: yBase + 6500 + rng() * 9000,
        r: 1300 + rng() * 550,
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
            const px = xIni + (xFim - xIni) * t + (rng() - 0.5) * 3200 * jitter;
            const py = yIni + (yFim - yIni) * t + (rng() - 0.5) * 3000 * jitter;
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

    const r1yEsq = yBase + 4500 + rng() * 14000;
    const r1yDir = yBase + 4500 + rng() * 14000;
    criarCadeiaRio(0, r1yEsq, MAP, r1yDir, 5, 260 + rng() * 65, SAND_WIDTH, true);

    const r2xTop = 8500 + rng() * 21000;
    const r2xBot = 8500 + rng() * 21000;
    const r2Sand = rng() < 0.45 ? SAND_WIDTH : 0;
    criarCadeiaRio(r2xTop, yBase - 150, r2xBot, MAP, 5, 225 + rng() * 60, r2Sand, true);

    // 3. 5 Montanhas temperadas + 2 Montanhas Geladas no Bioma da Neve (ricas em Diamante & Carvão)
    const montanhas = [];
    const quadTemp = [
        [2000, 12500, yBase + 1500, yBase + 11500],
        [25500, 35800, yBase + 1500, yBase + 11500],
        [2000, 12500, 26500, 35800],
        [25500, 35800, 26500, 35800],
        [13500, 24500, yBase + 3000, 34500]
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
        [3500, 15500, 2200, 5600],
        [22500, 34500, 2200, 5600]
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
            const fr = 3600 + rng() * 2300;
            const sobrepoe = florestas.some(f => Math.hypot(fx - f.x, fy - f.y) < (fr + f.r) * 0.55);
            if (!sobrepoe || t === 24) {
                florestas.push({ x: fx, y: fy, r: fr, tipo: tiposFl[i] });
                break;
            }
        }
    }

    return { aguas, montanhas, florestas, snowP1, snowP2 };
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
    const aguas = layout.aguas;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        if (a.r <= 0 || foraCaixaForma(a, x, y, a.r)) continue;
        if (distCentroFormaSq(a, x, y) < a.r * a.r) return true;
    }
    return false;
}

export function pontoEmAreia(layout, x, y) {
    const aguas = layout.aguas;
    let naAreia = false;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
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

export function pontoAleatorioNaAgua(rng, layout, somenteGrandes = false) {
    const aguas = layout.aguas;
    let tot = 0, primeiro = null;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        if (somenteGrandes && !a.big) continue;
        if (!primeiro) primeiro = a;
        tot += pesoFormaAgua(a);
    }
    let esc = primeiro || aguas[0];
    if (primeiro) {
        let r = rng() * tot;
        for (let i = 0; i < aguas.length; i++) {
            const a = aguas[i];
            if (somenteGrandes && !a.big) continue;
            r -= pesoFormaAgua(a);
            if (r <= 0) { esc = a; break; }
        }
    } else {
        let r = rng() * aguas.length;
        for (let i = 0; i < aguas.length; i++) {
            r -= 1;
            if (r <= 0) { esc = aguas[i]; break; }
        }
    }
    if (esc.kind === "circle") {
        const ang = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * Math.max(10, esc.r - 35);
        return { x: esc.x + Math.cos(ang) * d, y: esc.y + Math.sin(ang) * d, big: esc.big };
    }
    const t = rng();
    const ang = rng() * Math.PI * 2;
    const off = Math.sqrt(rng()) * Math.max(10, esc.r - 30);
    return {
        x: esc.x1 + (esc.x2 - esc.x1) * t + Math.cos(ang) * off,
        y: esc.y1 + (esc.y2 - esc.y1) * t + Math.sin(ang) * off,
        big: esc.big
    };
}

export function isInRiver(x, y) { return pontoEmAgua(layoutAtivo, x, y); }
export function isInSand(x, y) { return pontoEmAreia(layoutAtivo, x, y); }
export function inMountain(x, y, pad = 20) { return pontoEmMontanha(layoutAtivo, x, y, pad); }
export function distanciaAgua(x, y) { return distanciaAguaLayout(layoutAtivo, x, y); }
export function isInColdBiome(x, y) { return pontoNoBiomaFrio(layoutAtivo, x, y); }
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

    for (let i = 0; i < 16500; i++) {
        const x = rng() * MAP, y = rng() * MAP;
        // Testes do mais barato ao mais caro
        if (dentroMontanha(x, y) || pertoDe(gridPerto, x, y, limProprio)) continue;
        if (!pontoEmAgua(layout, x, y) && !pontoEmAreia(layout, x, y)) {
            const naNeve = pontoNoBiomaFrio(layout, x, y);
            const subBioma = naNeve ? "snow" : tipoFlorestaNoPonto(layout, x, y);
            const probArvore = naNeve ? 0.56 : (subBioma === "deep" ? 0.58 : (subBioma === "autumn" ? 0.46 : 0.50));

            if (rng() < probArvore) {
                const grande = rng() > (naNeve ? 0.42 : (subBioma === "deep" ? 0.55 : 0.70));
                const tipoRoll = rng();
                const hasHive = !naNeve && !grande && tipoRoll < (subBioma === "autumn" ? 0.08 : 0.06);
                const hasFlowers = !naNeve && !hasHive && tipoRoll < (subBioma === "autumn" ? 0.24 : 0.18);
                let corArv = grande ? "#1b5e20" : "#2ecc71";
                if (naNeve) {
                    corArv = grande ? "#255e55" : "#327a6c";
                } else if (subBioma === "autumn") {
                    const tonsOut = ["#d4882a", "#c96a26", "#7a9a32"];
                    corArv = grande ? "#9a5a18" : tonsOut[Math.floor(rng() * tonsOut.length)];
                } else if (subBioma === "deep") {
                    corArv = grande ? "#0f4c3a" : "#136f4a";
                }
                const arv = { type: "tree", x, y, r: grande ? 75 : 54, grande, snowy: naNeve, color: corArv, subBioma, hasHive, hasFlowers };
                arvores.push(arv);
                gridInsert(gridPerto, { x, y, lim: naNeve ? 175 : (subBioma === "deep" ? 148 : 160) });
                gridInsert(gridArvores, arv);

                const paletaF = subBioma === "autumn" ? CORES_FLORES_OUTONO : CORES_FLORES;
                if (hasHive) {
                    espalharFlores(arv, 5 + Math.floor(rng() * 12), 14, 78, 3.5, 2.8, paletaF, true);
                } else if (hasFlowers) {
                    espalharFlores(arv, 2 + Math.floor(rng() * 4), 10, 42, 3, 2.5, paletaF, false);
                }
            } else {
                const rand = rng();
                let variante = "red";
                if (naNeve) {
                    if (rand < 0.74) variante = "snow";
                    else if (rand < 0.92) variante = "none";
                    else if (rand < 0.96) variante = "red";
                    else if (rand < 0.98) variante = "pepper";
                    else variante = "grape";
                } else if (subBioma === "autumn") {
                    if (rand < 0.25) variante = "none";
                    else if (rand < 0.42) variante = "leafy";
                    else if (rand < 0.62) variante = "flowered";
                    else if (rand < 0.72) variante = "pepper";
                    else if (rand < 0.80) variante = "grape";
                } else if (subBioma === "deep") {
                    if (rand < 0.28) variante = "none";
                    else if (rand < 0.52) variante = "mossy";
                    else if (rand < 0.66) variante = "leafy";
                    else if (rand < 0.75) variante = "grape";
                    else if (rand < 0.82) variante = "red";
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
    for (let i = 0; i < 3200; i++) {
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

    for (let i = 0; i < 800; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        if (dentroMontanha(x, y) || pontoEmAgua(layout, x, y) || pontoEmAreia(layout, x, y)) continue;
        if (!pertoDe(gridArvores, x, y, limFixo)) gravetos.push({ type: "stick", x, y, r: 10 });
    }

    for (let i = 0; i < 1300; i++) {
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