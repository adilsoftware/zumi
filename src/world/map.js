// 🗺️ GERAÇÃO DO AMBIENTE ESTÁTICO DO MAPA (Suporte a Seed)
import { MAP, SAND_WIDTH, MOUNTAIN_COLOR } from '../core/constants.js';

export const rivers = [];
export const circularRiver = { type: "circle", x: MAP / 2, y: MAP / 2, r: 1500, color: "#3498db" };
export const mountains = [];
export const algae = [];

// 1. RIO CORTANDO O MAPA
rivers.push({ type: "rect", x: 0, y: MAP / 2 - 300, w: MAP, h: 600, color: "#3498db" });

// 2. FUNÇÕES DE COLISÃO COM ÁGUA E AREIA
export function isInRiver(x, y) {
    if (x > rivers[0].x && x < rivers[0].x + rivers[0].w && y > rivers[0].y && y < rivers[0].y + rivers[0].h) return true;
    if (Math.hypot(x - circularRiver.x, y - circularRiver.y) < circularRiver.r) return true;
    return false;
}

export function isInSand(x, y) {
    if (isInRiver(x, y)) return false;
    if (y > (rivers[0].y - SAND_WIDTH) && y < (rivers[0].y + rivers[0].h + SAND_WIDTH)) return true;
    const dist = Math.hypot(x - circularRiver.x, y - circularRiver.y);
    if (dist < circularRiver.r + SAND_WIDTH) return true;
    return false;
}

// 3. SPAWN SEGURO (Sem cair na água ou na montanha)
export function findSafeSpawn() {
    let spawnX, spawnY;
    let safe = false;
    let attempts = 0;

    while (!safe && attempts < 100) {
        attempts++;
        spawnX = Math.random() * MAP;
        spawnY = Math.random() * MAP;

        const inRiver = isInRiver(spawnX, spawnY);
        const inSand = isInSand(spawnX, spawnY);
        const inMountain = mountains.some(m => Math.hypot(spawnX - m.x, spawnY - m.y) < m.r + 60);
        
        if (!inRiver && !inSand && !inMountain) {
            safe = true;
        }
    }
    return { x: spawnX, y: spawnY };
}

// 4. CRIAÇÃO DE PEDRAS E OURO (Helper com seed)
function makeRock(x, y, radius, color, type = "stone", rng = Math.random) {
    const points = [];
    const n = 6 + Math.floor(rng() * 5);
    for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 / n) * i;
        const rad = radius * (0.7 + rng() * 0.6);
        points.push({ x: Math.cos(angle) * rad, y: Math.sin(angle) * rad });
    }
    return { x, y, r: radius, color, points, type, hp: 100, active: true, respawnTimer: 0 };
}

// 5. GERAÇÃO DAS MONTANHAS E ALGAS POR SEED
const M_RADIUS = 1875;
const mPos = [
    { x: M_RADIUS, y: M_RADIUS }, 
    { x: MAP - M_RADIUS, y: M_RADIUS }, 
    { x: M_RADIUS, y: MAP - M_RADIUS }, 
    { x: MAP - M_RADIUS, y: MAP - M_RADIUS }
];

function spawnAlgae(amount, rng = Math.random) {
    if (!rivers || rivers.length === 0) return;
    const coresAlgas = ["#1b5e20", "#2ecc71", "#16a085", "#0a3d1d", "#27ae60"];
    const r = rivers[0];

    for (let i = 0; i < amount; i++) {
        let clusterX = r.x + rng() * r.w;
        let clusterY = r.y + rng() * r.h;
        let numStalks = Math.floor(rng() * 3) + 1;

        let stalks = [];
        for (let j = 0; j < numStalks; j++) {
            stalks.push({
                offX: (rng() - 0.5) * 25,
                size: 30 + rng() * 40,
                width: 6 + rng() * 6,
                phase: rng() * Math.PI * 2,
                color: coresAlgas[Math.floor(rng() * coresAlgas.length)]
            });
        }
        algae.push({ x: clusterX, y: clusterY, stalks: stalks, speed: 0.002 + rng() * 0.002 });
    }
}

export function gerarAmbienteEstatico(rng = Math.random) {
    mountains.length = 0;
    algae.length = 0;

    mPos.forEach(pos => {
        const m = { x: pos.x, y: pos.y, r: M_RADIUS, color: MOUNTAIN_COLOR, goldRocks: [], stoneRocks: [], ironRocks: [] };
        for (let i = 0; i < 25; i++) {
            const a = rng() * Math.PI * 2;
            const d = m.r * (0.4 + rng() * 0.5);
            m.goldRocks.push(makeRock(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 25, "#FFD700", "gold", rng));

            const a2 = rng() * Math.PI * 2;
            const d2 = m.r * (0.4 + rng() * 0.5);
            m.stoneRocks.push(makeRock(m.x + Math.cos(a2) * d2, m.y + Math.sin(a2) * d2, 30, "#7f8c8d", "stone", rng));
        }
        mountains.push(m);
    });

    mountains.forEach(m => {
        for (let i = 0; i < 18; i++) {
            const a3 = rng() * Math.PI * 2;
            const d3 = m.r * (0.4 + rng() * 0.5);
            m.ironRocks.push(makeRock(m.x + Math.cos(a3) * d3, m.y + Math.sin(a3) * d3, 27, "#90a4ae", "iron", rng));
        }
    });

    spawnAlgae(150, rng);
}

// Gera uma prévia inicial para a câmera do menu
gerarAmbienteEstatico(Math.random);