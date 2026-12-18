// 🗺️ GERAÇÃO DO AMBIENTE ESTÁTICO DO MAPA (Suporte a Seed)
// A geometria e a geração moram em shared/world.js (o servidor usa o MESMO código).
import { MAP, MOUNTAIN_COLOR } from '../core/constants.js';
import {
    RIO_RETANGULO, RIO_CIRCULAR, isInRiver, isInFrozenRiver, isInSand, isInColdBiome, isInSwamp, isInMud, getSnowBorderY,
    criarLayoutMundo, setLayoutAtivo, gerarMontanhas, gerarAlgas, pontoAleatorioNaAgua
} from '../../shared/world.js';
import { criarPRNG } from '../core/seed.js';

export const rivers = [];
export const circularRiver = { type: "circle", x: RIO_CIRCULAR.x, y: RIO_CIRCULAR.y, r: RIO_CIRCULAR.r, color: "#3498db" };
export const mapLayout = { aguas: [], montanhas: [], florestas: [], frios: [], pantanos: [] };
export const waterDecor = [];
export const mountains = [];
export const algae = [];

rivers.push({ type: "rect", x: RIO_RETANGULO.x, y: RIO_RETANGULO.y, w: RIO_RETANGULO.w, h: RIO_RETANGULO.h, color: "#3498db" });

export { isInRiver, isInFrozenRiver, isInSand, isInColdBiome, isInSwamp, isInMud, getSnowBorderY };

export function findSafeSpawn() {
    let spawnX = MAP / 2, spawnY = MAP * 0.58;
    const yMin = Math.round(getSnowBorderY(MAP * 0.5) + 1000);
    const ySpan = Math.max(1000, MAP - yMin - 1000);
    for (let attempts = 0; attempts < 160; attempts++) {
        spawnX = 900 + Math.random() * (MAP - 1800);
        spawnY = yMin + Math.random() * ySpan;
        if (isInColdBiome(spawnX, spawnY) || isInSwamp(spawnX, spawnY, 300)) continue;
        const inRiver = isInRiver(spawnX, spawnY);
        const inSand = isInSand(spawnX, spawnY);
        const inM = mountains.some(m => Math.hypot(spawnX - m.x, spawnY - m.y) < m.r + 60);
        if (!inRiver && !inSand && !inM) break;
    }
    return { x: spawnX, y: spawnY };
}

function decorarPedras(pedras = [], cor) {
    return pedras.map(p => ({ x: p.x, y: p.y, r: p.r, color: cor, points: p.points, type: p.type, hp: 100, active: true, respawnTimer: 0 }));
}

export function gerarAmbienteEstatico(rng = Math.random, seed = null) {
    const layout = criarLayoutMundo(seed);
    setLayoutAtivo(layout);
    mapLayout.aguas = layout.aguas;
    mapLayout.montanhas = layout.montanhas;
    mapLayout.florestas = layout.florestas;
    mapLayout.frios = layout.frios;
    mapLayout.pantanos = layout.pantanos;
    mapLayout.snowP1 = layout.snowP1;
    mapLayout.snowP2 = layout.snowP2;

    const lago = layout.aguas.find(a => a.kind === "circle");
    if (lago) {
        circularRiver.x = lago.x;
        circularRiver.y = lago.y;
        circularRiver.r = lago.r;
    }

    mountains.length = 0;
    algae.length = 0;

    gerarMontanhas(rng, layout).forEach(m => {
        mountains.push({
            x: m.x, y: m.y, r: m.r, cold: Boolean(m.cold),
            color: m.cold ? "#78909c" : MOUNTAIN_COLOR,
            goldRocks: decorarPedras(m.ouro, "#FFD700"),
            stoneRocks: decorarPedras(m.pedra, "#7f8c8d"),
            ironRocks: decorarPedras(m.ferro, "#90a4ae"),
            coalRocks: decorarPedras(m.carvao, "#2c3138"),
            diamondRocks: decorarPedras(m.diamante, "#00e5ff")
        });
    });

    gerarAlgas(rng, 240, layout).forEach(a => algae.push(a));

    const rngAgua = seed != null ? criarPRNG(String(seed) + "_water") : Math.random;
    waterDecor.length = 0;
    for (let i = 0; i < 240; i++) {
        const posW = pontoAleatorioNaAgua(rngAgua, layout, false);
        const tipo = rngAgua() < 0.42 ? "lily" : "sub_rock";
        waterDecor.push({
            x: posW.x, y: posW.y,
            type: tipo,
            r: tipo === "lily" ? (12 + rngAgua() * 10) : (6 + rngAgua() * 9),
            angle: rngAgua() * Math.PI * 2,
            hasFlower: tipo === "lily" && rngAgua() < 0.45,
            flowerColor: rngAgua() < 0.6 ? "#ff80ab" : "#fff9c4"
        });
    }
}

gerarAmbienteEstatico(Math.random);
