// 🗺️ GERAÇÃO DO MUNDO (servidor + cliente)
// ATENÇÃO: a ORDEM das chamadas a rng() define o mapa. Mexer na ordem muda o mundo de todo mundo.
// Ordem: pedras (ouro+pedra por montanha) -> ferro -> algas -> árvores/arbustos -> palmeiras -> gravetos.
import { MAP, SAND_WIDTH } from "./constants.js";
import { gridInsert, gridNearby } from "./grid.js";

// ---------- Geometria fixa do mapa (30.000 x 30.000) ----------
export const RIO_RETANGULO = { x: 0, y: MAP / 2 - 320, w: MAP, h: 640 };
export const RIO_CIRCULAR = { x: MAP / 2, y: MAP / 2, r: 1700 };
export const RAIO_MONTANHA = 2150;
export const MONTANHAS = [
    { x: RAIO_MONTANHA, y: RAIO_MONTANHA, r: RAIO_MONTANHA },
    { x: MAP - RAIO_MONTANHA, y: RAIO_MONTANHA, r: RAIO_MONTANHA },
    { x: RAIO_MONTANHA, y: MAP - RAIO_MONTANHA, r: RAIO_MONTANHA },
    { x: MAP - RAIO_MONTANHA, y: MAP - RAIO_MONTANHA, r: RAIO_MONTANHA }
];
export const CORES_ALGAS = ["#1b5e20", "#2ecc71", "#16a085", "#0a3d1d", "#27ae60"];

export function isInRiver(x, y) {
    const r = RIO_RETANGULO;
    if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return true;
    if (Math.hypot(x - RIO_CIRCULAR.x, y - RIO_CIRCULAR.y) < RIO_CIRCULAR.r) return true;
    return false;
}

export function isInSand(x, y) {
    if (isInRiver(x, y)) return false;
    const r = RIO_RETANGULO;
    if (y > (r.y - SAND_WIDTH) && y < (r.y + r.h + SAND_WIDTH)) return true;
    if (Math.hypot(x - RIO_CIRCULAR.x, y - RIO_CIRCULAR.y) < RIO_CIRCULAR.r + SAND_WIDTH) return true;
    return false;
}

export function inMountain(x, y, pad = 20) {
    return MONTANHAS.some(m => Math.hypot(x - m.x, y - m.y) < m.r + pad);
}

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

// Ouro e pedra (intercalados por montanha) e depois o ferro de todas as montanhas.
export function gerarMontanhas(rng) {
    const montanhas = MONTANHAS.map(m => ({ x: m.x, y: m.y, r: m.r, ouro: [], pedra: [], ferro: [] }));
    montanhas.forEach(m => {
        for (let i = 0; i < 33; i++) {
            const a = rng() * Math.PI * 2;
            const d = m.r * (0.35 + rng() * 0.55);
            m.ouro.push(criarPedra(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 25, "gold", rng));

            const a2 = rng() * Math.PI * 2;
            const d2 = m.r * (0.35 + rng() * 0.55);
            m.pedra.push(criarPedra(m.x + Math.cos(a2) * d2, m.y + Math.sin(a2) * d2, 30, "stone", rng));
        }
    });
    montanhas.forEach(m => {
        for (let i = 0; i < 24; i++) {
            const a3 = rng() * Math.PI * 2;
            const d3 = m.r * (0.35 + rng() * 0.55);
            m.ferro.push(criarPedra(m.x + Math.cos(a3) * d3, m.y + Math.sin(a3) * d3, 27, "iron", rng));
        }
    });
    return montanhas;
}

export function gerarAlgas(rng, quantidade = 200) {
    const r = RIO_RETANGULO;
    const algas = [];
    for (let i = 0; i < quantidade; i++) {
        const x = r.x + rng() * r.w;
        const y = r.y + rng() * r.h;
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
        algas.push({ x, y, stalks, speed: 0.002 + rng() * 0.002 });
    }
    return algas;
}

// Árvores, arbustos, palmeiras e gravetos. Precisa de "montanhas" só pela posição e raio.
export function gerarFlora(rng, montanhas) {
    const arvores = [], arbustos = [], palmeiras = [], gravetos = [];
    const dentroMontanha = (x, y) => montanhas.some(m => Math.hypot(x - m.x, y - m.y) < m.r);
    const gridPerto = new Map();   // árvores (lim 160) e arbustos (lim 140)
    const gridArvores = new Map(); // só árvores (para os gravetos)

    for (let i = 0; i < 12600; i++) {
        const x = rng() * MAP, y = rng() * MAP;
        const inM = dentroMontanha(x, y);
        let tooClose = false;
        const perto = gridNearby(gridPerto, x, y);
        for (let k = 0; k < perto.length; k++) {
            if (Math.hypot(x - perto[k].x, y - perto[k].y) < perto[k].lim) { tooClose = true; break; }
        }
        if (!isInRiver(x, y) && !isInSand(x, y) && !inM && !tooClose) {
            if (rng() < 0.50) {
                const grande = rng() > 0.7;
                const arv = { type: "tree", x, y, r: grande ? 75 : 54, grande };
                arvores.push(arv);
                gridInsert(gridPerto, { x, y, lim: 160 });
                gridInsert(gridArvores, arv);
            } else {
                const rand = rng();
                let variante = "red";
                if (rand < 0.65) variante = "none";
                else if (rand < 0.72) variante = "grape";
                else if (rand < 0.79) variante = "pepper";
                arbustos.push({ x, y, r: 40, variante });
                gridInsert(gridPerto, { x, y, lim: 140 });
            }
        }
    }

    const gridPalmas = new Map();
    for (let i = 0; i < 3200; i++) {
        const x = rng() * MAP;
        const y = rng() * MAP;
        if (isInSand(x, y)) {
            const pertoP = gridNearby(gridPalmas, x, y);
            if (!pertoP.some(p => Math.hypot(x - p.x, y - p.y) < 80)) {
                // r = raio de golpe/colheita; colR = raio de colisão (o tronco)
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
        const naAgua = isInRiver(x, y) || isInSand(x, y);
        let sobArvore = false;
        const pertoA = gridNearby(gridArvores, x, y);
        for (let k = 0; k < pertoA.length; k++) {
            if (Math.hypot(x - pertoA[k].x, y - pertoA[k].y) < 80) { sobArvore = true; break; }
        }
        if (!naAgua && !inM && !sobArvore) gravetos.push({ type: "stick", x, y, r: 10 });
    }

    return { arvores, arbustos, palmeiras, gravetos };
}

// Mundo completo. "recursos" vem na ordem que define o mapIdx de cada recurso:
// pedras por montanha (ouro, pedra, ferro) -> árvores -> palmeiras -> gravetos.
export function gerarMundo(rng) {
    const montanhas = gerarMontanhas(rng);
    const algas = gerarAlgas(rng);
    const flora = gerarFlora(rng, montanhas);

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

    return { montanhas, algas, arbustos: flora.arbustos, recursos };
}