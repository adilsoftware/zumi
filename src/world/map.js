// 🗺️ GERAÇÃO DO AMBIENTE ESTÁTICO DO MAPA (Suporte a Seed)
// A geometria e a geração moram em shared/world.js (o servidor usa o MESMO código).
// Aqui ficam só as cores, o desenho e o que é exclusivo do cliente.
import { MAP, MOUNTAIN_COLOR } from '../core/constants.js';
import { RIO_RETANGULO, RIO_CIRCULAR, isInRiver, isInSand, gerarMontanhas, gerarAlgas } from '../../shared/world.js';

export const rivers = [];
export const circularRiver = { type: "circle", x: RIO_CIRCULAR.x, y: RIO_CIRCULAR.y, r: RIO_CIRCULAR.r, color: "#3498db" };
export const mountains = [];
export const algae = [];

// 1. RIO CORTANDO O MAPA
rivers.push({ type: "rect", x: RIO_RETANGULO.x, y: RIO_RETANGULO.y, w: RIO_RETANGULO.w, h: RIO_RETANGULO.h, color: "#3498db" });

// 2. FUNÇÕES DE COLISÃO COM ÁGUA E AREIA (vêm do shared, iguais às do servidor)
export { isInRiver, isInSand };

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

// 4. PEDRA COM OS CAMPOS VISUAIS DO CLIENTE (os pontos do desenho vêm do shared)
function decorarPedra(p, cor) {
    return { x: p.x, y: p.y, r: p.r, color: cor, points: p.points, type: p.type, hp: 100, active: true, respawnTimer: 0 };
}

// 5. GERAÇÃO DAS MONTANHAS E ALGAS POR SEED
export function gerarAmbienteEstatico(rng = Math.random) {
    mountains.length = 0;
    algae.length = 0;

    gerarMontanhas(rng).forEach(m => {
        mountains.push({
            x: m.x, y: m.y, r: m.r, color: MOUNTAIN_COLOR,
            goldRocks: m.ouro.map(p => decorarPedra(p, "#FFD700")),
            stoneRocks: m.pedra.map(p => decorarPedra(p, "#7f8c8d")),
            ironRocks: m.ferro.map(p => decorarPedra(p, "#90a4ae"))
        });
    });

    gerarAlgas(rng).forEach(a => algae.push(a));
}

// Gera uma prévia inicial para a câmera do menu
gerarAmbienteEstatico(Math.random);
