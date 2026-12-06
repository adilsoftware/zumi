// 🗺️ GERAÇÃO DO MUNDO PROCEDURAL POR SEED (servidor + cliente)
// Rios grandes (com areia ou terra), mini-rios em áreas de terra, montanhas e sub-biomas de floresta sortidos.
import { MAP, SAND_WIDTH } from "./constants.js";
import { gridInsert, gridNearby } from "./grid.js";
import { criarPRNG } from "./seed.js";

export const RIO_RETANGULO = { x: 0, y: MAP / 2 - 320, w: MAP, h: 640 };
export const RIO_CIRCULAR = { x: MAP / 2, y: MAP / 2, r: 1700 };
export const RAIO_MONTANHA = 2150;
export const CORES_ALGAS = ["#1b5e20", "#2ecc71", "#16a085", "#0a3d1d", "#27ae60"];

function distPontoSegmento(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function distFormaAgua(a, x, y) {
    return a.kind === "circle"
        ? Math.hypot(x - a.x, y - a.y) - a.r
        : distPontoSegmento(x, y, a.x1, a.y1, a.x2, a.y2) - a.r;
}

export function criarLayoutMundo(seed = 123456) {
    const rng = criarPRNG(seed != null ? String(seed) + "_layout_v2" : "default_layout_v2");
    const aguas = [];

    // 1. Lago grande (sempre com praia de areia) perto da região central
    const lago = {
        kind: "circle",
        x: 11500 + rng() * 7000,
        y: 11500 + rng() * 7000,
        r: 1200 + rng() * 520,
        sand: SAND_WIDTH,
        big: true
    };
    aguas.push(lago);

    // 2. 2 Rios Grandes sinuosos (um com praia de areia; outro com areia ou margem de terra)
    const criarCadeiaRio = (xIni, yIni, xFim, yFim, segs, raio, sand, big) => {
        const pts = [];
        for (let i = 0; i <= segs; i++) {
            const t = i / segs;
            const jitter = (i === 0 || i === segs) ? 0 : 1;
            const px = xIni + (xFim - xIni) * t + (rng() - 0.5) * 2800 * jitter;
            const py = yIni + (yFim - yIni) * t + (rng() - 0.5) * 2800 * jitter;
            pts.push({
                x: Math.max(400, Math.min(MAP - 400, px)),
                y: Math.max(400, Math.min(MAP - 400, py))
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

    // Rio principal 1 (cruza horizontalmente passando perto do lago, com praia de areia)
    const r1yEsq = 9000 + rng() * 12000;
    const r1yDir = 9000 + rng() * 12000;
    criarCadeiaRio(0, r1yEsq, MAP, r1yDir, 5, 250 + rng() * 65, SAND_WIDTH, true);

    // Rio principal 2 (cruza verticalmente/diagonal; 55% com margem de terra e 45% com areia)
    const r2xTop = 7500 + rng() * 15000;
    const r2xBot = 7500 + rng() * 15000;
    const r2Sand = rng() < 0.45 ? SAND_WIDTH : 0;
    criarCadeiaRio(r2xTop, 0, r2xBot, MAP, 5, 220 + rng() * 60, r2Sand, true);

    // 3. 5 Montanhas sortidas (fora da água, com distância segura entre si)
    const montanhas = [];
    const quadrantes = [
        [1800, 9500, 1800, 9500],
        [20500, 28200, 1800, 9500],
        [1800, 9500, 20500, 28200],
        [20500, 28200, 20500, 28200],
        [9500, 20500, 2200, 27800]
    ];
    for (let q = 0; q < quadrantes.length; q++) {
        const [x0, x1, y0, y1] = quadrantes[q];
        const r = q === 4 ? (1350 + rng() * 380) : (1700 + rng() * 520);
        let escolhido = null;
        for (let t = 0; t < 45; t++) {
            const mx = x0 + rng() * (x1 - x0);
            const my = y0 + rng() * (y1 - y0);
            const pertoLago = Math.hypot(mx - lago.x, my - lago.y) < r + lago.r + 1200;
            const pertoAgua = aguas.some(a => distFormaAgua(a, mx, my) < r + (a.sand || 0) + 520);
            const pertoMont = montanhas.some(m => Math.hypot(mx - m.x, my - m.y) < r + m.r + 1600);
            if (!pertoLago && !pertoAgua && !pertoMont) {
                escolhido = { x: Math.round(mx), y: Math.round(my), r: Math.round(r) };
                break;
            }
        }
        if (escolhido) montanhas.push(escolhido);
    }

    // 4. 9 Mini-rios (riachos pequenos em áreas de terra, sem areia, ligados ou próximos às regiões férteis)
    const bigAguas = aguas.filter(a => a.big);
    let miniCriados = 0;
    for (let t = 0; t < 160 && miniCriados < 9; t++) {
        let sx, sy;
        if (miniCriados < 5 && bigAguas.length > 0) {
            // 5 mini-rios próximos/ramificando dos rios grandes
            const base = bigAguas[Math.floor(rng() * bigAguas.length)];
            const bx = base.kind === "circle" ? base.x : (base.x1 + base.x2) * 0.5;
            const by = base.kind === "circle" ? base.y : (base.y1 + base.y2) * 0.5;
            const ang = rng() * Math.PI * 2;
            const dist = (base.r || 260) + 600 + rng() * 2400;
            sx = bx + Math.cos(ang) * dist;
            sy = by + Math.sin(ang) * dist;
        } else {
            // 4 mini-rios mais afastados para água não ficar longe em nenhuma ponta do mapa
            sx = 2200 + rng() * (MAP - 4400);
            sy = 2200 + rng() * (MAP - 4400);
        }
        if (sx < 1400 || sx > MAP - 1400 || sy < 1400 || sy > MAP - 1400) continue;
        const angRio = rng() * Math.PI * 2;
        const len1 = 420 + rng() * 480;
        const len2 = 420 + rng() * 480;
        const mx = sx + Math.cos(angRio) * len1;
        const my = sy + Math.sin(angRio) * len1;
        const ex = mx + Math.cos(angRio + (rng() - 0.5) * 1.1) * len2;
        const ey = my + Math.sin(angRio + (rng() - 0.5) * 1.1) * len2;
        const rMini = 85 + rng() * 38;
        const bateMont = [sx, mx, ex].some((px, idx) => {
            const py = [sy, my, ey][idx];
            return montanhas.some(m => Math.hypot(px - m.x, py - m.y) < m.r + rMini + 260);
        });
        if (bateMont) continue;
        aguas.push({ kind: "cap", x1: sx, y1: sy, x2: mx, y2: my, r: rMini, sand: 0, big: false });
        aguas.push({ kind: "cap", x1: mx, y1: my, x2: ex, y2: ey, r: rMini, sand: 0, big: false });
        miniCriados++;
    }

    // 5. Sub-biomas dentro da própria floresta (Clássica, Bosque Outonal e Mata Profunda)
    const florestas = [];
    const tiposFl = ["autumn", "deep", "autumn", "deep", "classic", "classic"];
    for (let i = 0; i < tiposFl.length; i++) {
        for (let t = 0; t < 25; t++) {
            const fx = 2500 + rng() * (MAP - 5000);
            const fy = 2500 + rng() * (MAP - 5000);
            const fr = 3200 + rng() * 2100;
            const sobrepoe = florestas.some(f => Math.hypot(fx - f.x, fy - f.y) < (fr + f.r) * 0.55);
            if (!sobrepoe || t === 24) {
                florestas.push({ x: fx, y: fy, r: fr, tipo: tiposFl[i] });
                break;
            }
        }
    }

    return { aguas, montanhas, florestas };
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
        if (distFormaAgua(aguas[i], x, y) < 0) return true;
    }
    return false;
}

export function pontoEmAreia(layout, x, y) {
    const aguas = layout.aguas;
    let naAreia = false;
    for (let i = 0; i < aguas.length; i++) {
        const a = aguas[i];
        const d = distFormaAgua(a, x, y);
        if (d < 0) return false;
        if (a.sand > 0 && d < a.sand) naAreia = true;
    }
    return naAreia;
}

export function pontoEmMontanha(layout, x, y, pad = 20) {
    const ms = layout.montanhas;
    for (let i = 0; i < ms.length; i++) {
        if (Math.hypot(x - ms[i].x, y - ms[i].y) < ms[i].r + pad) return true;
    }
    return false;
}

export function distanciaAguaLayout(layout, x, y) {
    const aguas = layout.aguas;
    let minD = Infinity;
    for (let i = 0; i < aguas.length; i++) {
        const d = Math.max(0, distFormaAgua(aguas[i], x, y));
        if (d < minD) minD = d;
    }
    return minD;
}

export function tipoFlorestaNoPonto(layout, x, y) {
    const fls = layout.florestas || [];
    let melhor = "classic", md = Infinity;
    for (let i = 0; i < fls.length; i++) {
        const f = fls[i];
        const d = Math.hypot(x - f.x, y - f.y);
        if (d < f.r && d < md) { md = d; melhor = f.tipo; }
    }
    return melhor;
}

export function pontoAleatorioNaAgua(rng, layout, somenteGrandes = false) {
    const cand = [];
    for (let i = 0; i < layout.aguas.length; i++) {
        const a = layout.aguas[i];
        if (somenteGrandes && !a.big) continue;
        if (!somenteGrandes || a.big) {
            const peso = a.kind === "circle"
                ? Math.PI * a.r * a.r
                : Math.hypot(a.x2 - a.x1, a.y2 - a.y1) * a.r * 2;
            cand.push({ a, peso });
        }
    }
    const lista = cand.length > 0 ? cand : layout.aguas.map(a => ({ a, peso: 1 }));
    let tot = 0;
    for (let i = 0; i < lista.length; i++) tot += lista[i].peso;
    let r = rng() * tot, esc = lista[0].a;
    for (let i = 0; i < lista.length; i++) {
        r -= lista[i].peso;
        if (r <= 0) { esc = lista[i].a; break; }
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

export function gerarMontanhas(rng, layout = layoutAtivo) {
    const montanhas = layout.montanhas.map(m => ({ x: m.x, y: m.y, r: m.r, ouro: [], pedra: [], ferro: [] }));
    montanhas.forEach(m => {
        const qtd = m.r < 1700 ? 22 : 30;
        for (let i = 0; i < qtd; i++) {
            const a = rng() * Math.PI * 2;
            const d = m.r * (0.35 + rng() * 0.55);
            m.ouro.push(criarPedra(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 25, "gold", rng));

            const a2 = rng() * Math.PI * 2;
            const d2 = m.r * (0.35 + rng() * 0.55);
            m.pedra.push(criarPedra(m.x + Math.cos(a2) * d2, m.y + Math.sin(a2) * d2, 30, "stone", rng));
        }
    });
    montanhas.forEach(m => {
        const qtdF = m.r < 1700 ? 16 : 22;
        for (let i = 0; i < qtdF; i++) {
            const a3 = rng() * Math.PI * 2;
            const d3 = m.r * (0.35 + rng() * 0.55);
            m.ferro.push(criarPedra(m.x + Math.cos(a3) * d3, m.y + Math.sin(a3) * d3, 27, "iron", rng));
        }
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
    const dentroMontanha = (x, y) => montanhas.some(m => Math.hypot(x - m.x, y - m.y) < m.r);
    const gridPerto = new Map();
    const gridArvores = new Map();

    for (let i = 0; i < 12600; i++) {
        const x = rng() * MAP, y = rng() * MAP;
        const inM = dentroMontanha(x, y);
        let tooClose = false;
        const perto = gridNearby(gridPerto, x, y);
        for (let k = 0; k < perto.length; k++) {
            if (Math.hypot(x - perto[k].x, y - perto[k].y) < perto[k].lim) { tooClose = true; break; }
        }
        if (!pontoEmAgua(layout, x, y) && !pontoEmAreia(layout, x, y) && !inM && !tooClose) {
            const subBioma = tipoFlorestaNoPonto(layout, x, y);
            const probArvore = subBioma === "deep" ? 0.58 : (subBioma === "autumn" ? 0.46 : 0.50);

            if (rng() < probArvore) {
                const grande = rng() > (subBioma === "deep" ? 0.55 : 0.70);
                const tipoRoll = rng();
                const hasHive = !grande && tipoRoll < (subBioma === "autumn" ? 0.08 : 0.06);
                const hasFlowers = !hasHive && tipoRoll < (subBioma === "autumn" ? 0.24 : 0.18);
                let corArv = grande ? "#1b5e20" : "#2ecc71";
                if (subBioma === "autumn") {
                    const tonsOut = ["#d4882a", "#c96a26", "#7a9a32"];
                    corArv = grande ? "#9a5a18" : tonsOut[Math.floor(rng() * tonsOut.length)];
                } else if (subBioma === "deep") {
                    corArv = grande ? "#0f4c3a" : "#136f4a";
                }
                const arv = { type: "tree", x, y, r: grande ? 75 : 54, grande, color: corArv, subBioma, hasHive, hasFlowers };
                arvores.push(arv);
                gridInsert(gridPerto, { x, y, lim: subBioma === "deep" ? 148 : 160 });
                gridInsert(gridArvores, arv);

                const paletaF = subBioma === "autumn" ? CORES_FLORES_OUTONO : CORES_FLORES;
                if (hasHive) {
                    const qtdFlores = 5 + Math.floor(rng() * 12);
                    for (let f = 0; f < qtdFlores; f++) {
                        const a = rng() * Math.PI * 2;
                        const d = arv.r + 14 + rng() * 78;
                        const fx = Math.max(40, Math.min(MAP - 40, x + Math.cos(a) * d));
                        const fy = Math.max(40, Math.min(MAP - 40, y + Math.sin(a) * d));
                        if (!pontoEmAgua(layout, fx, fy) && !dentroMontanha(fx, fy)) {
                            flores.push({
                                x: fx, y: fy,
                                color: paletaF[Math.floor(rng() * paletaF.length)],
                                size: 3.5 + rng() * 2.8,
                                nearHive: true
                            });
                        }
                    }
                } else if (hasFlowers) {
                    const qtdF = 2 + Math.floor(rng() * 4);
                    for (let f = 0; f < qtdF; f++) {
                        const a = rng() * Math.PI * 2;
                        const d = arv.r + 10 + rng() * 42;
                        const fx = Math.max(40, Math.min(MAP - 40, x + Math.cos(a) * d));
                        const fy = Math.max(40, Math.min(MAP - 40, y + Math.sin(a) * d));
                        if (!pontoEmAgua(layout, fx, fy) && !dentroMontanha(fx, fy)) {
                            flores.push({
                                x: fx, y: fy,
                                color: paletaF[Math.floor(rng() * paletaF.length)],
                                size: 3 + rng() * 2.5
                            });
                        }
                    }
                }
            } else {
                const rand = rng();
                let variante = "red";
                if (subBioma === "autumn") {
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
            const pertoP = gridNearby(gridPalmas, x, y);
            if (!pertoP.some(p => Math.hypot(x - p.x, y - p.y) < 80)) {
                const palma = { type: "palm", x, y, r: 35, colR: 20 };
                palmeiras.push(palma);
                gridInsert(gridPalmas, palma);
            }
        }
    }

    for (let i = 0; i < 800; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        const inM = dentroMontanha(x, y);
        const naAgua = pontoEmAgua(layout, x, y) || pontoEmAreia(layout, x, y);
        let sobArvore = false;
        const pertoA = gridNearby(gridArvores, x, y);
        for (let k = 0; k < pertoA.length; k++) {
            if (Math.hypot(x - pertoA[k].x, y - pertoA[k].y) < 80) { sobArvore = true; break; }
        }
        if (!naAgua && !inM && !sobArvore) gravetos.push({ type: "stick", x, y, r: 10 });
    }

    for (let i = 0; i < 1100; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        if (pontoEmAgua(layout, x, y) || pontoEmAreia(layout, x, y) || dentroMontanha(x, y)) continue;
        const sobArv = gridNearby(gridArvores, x, y).some(a => Math.hypot(x - a.x, y - a.y) < 80);
        if (!sobArv) {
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
    const algas = gerarAlgas(rng, 220, layout);
    const flora = gerarFlora(rng, montanhas, layout);

    const recursos = [];
    montanhas.forEach(m => {
        m.ouro.forEach(p => recursos.push(p));
        m.pedra.forEach(p => recursos.push(p));
        m.ferro.forEach(p => recursos.push(p));
    });
    flora.arvores.forEach(p => recursos.push(p));
    flora.palmeiras.forEach(p => recursos.push(p));
    flora.gravetos.forEach(p => recursos.push(p));
    recursos.forEach((r, i) => { r.mapIdx = i; });

    return { layout, montanhas, algas, arbustos: flora.arbustos, recursos, flores: flora.flores };
}