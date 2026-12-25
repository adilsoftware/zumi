// 🎥 CONTROLE DA CÂMERA DO JOGO
import { MAP } from './constants.js';

// ---------- Utilitários ----------

// Troca NaN, Infinity, undefined, texto etc. por um valor seguro
const num = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);

// Maior posição que a câmera pode ter em um eixo (0 se a tela for maior que o mapa)
const maxCam = (viewSize) => Math.max(0, MAP - Math.max(0, num(viewSize)));

// Limita a câmera entre 0 e MAP - tamanhoDaTela
const clampCam = (pos, viewSize) => Math.max(0, Math.min(num(pos), maxCam(viewSize)));

// Posição desejada em um eixo, já limitada ao mapa
function targetCam(playerPos, viewSize, isGameStarted, menuPos, offset = 0) {
    if (!isGameStarted) return clampCam(menuPos, viewSize);
    return clampCam(num(playerPos) - num(viewSize) / 2 + offset, viewSize);
}

// ---------- API original (compatível) ----------

export function getCamX(playerX, canvasWidth, isGameStarted, menuCamX) {
    return targetCam(playerX, canvasWidth, isGameStarted, menuCamX);
}

export function getCamY(playerY, canvasHeight, isGameStarted, menuCamY) {
    return targetCam(playerY, canvasHeight, isGameStarted, menuCamY);
}

const REF_WORLD_AREA = 1280 * 720;
export function getWorldZoom(canvasWidth, canvasHeight) {
    const w = num(canvasWidth, 1280);
    const h = num(canvasHeight, 720);
    if (w <= 0 || h <= 0) return 1;
    const z = Math.sqrt((w * h) / REF_WORLD_AREA);
    return z < 0.65 ? 0.65 : (z > 3.2 ? 3.2 : z);
}

// ---------- Câmera avançada (opcional) ----------

const MAX_DT = 0.1;           // evita saltos quando a aba volta do segundo plano
const MAX_SHAKE = 30;         // tremor máximo, em pixels
const LOOK_SCREEN_LIMIT = 0.15; // look-ahead nunca passa de 15% do menor lado da tela

// Fração a percorrer neste frame; independe do FPS. time <= 0 = instantâneo
const smoothFactor = (dt, time) => (time > 0 ? 1 - Math.exp(-dt / time) : 1);

export function createCamera({
    smoothTime = 0.1,     // segundos; maior = mais suave, 0 = sem suavização
    maxLag = 120,         // atraso máximo da câmera em relação ao alvo, em pixels
    lookAhead = 0,        // distância em pixels; 0 = desligado
    lookAheadTime = 0.3,  // suavização do look-ahead, em segundos
} = {}) {
    const lagLimit = Math.max(0, num(maxLag, 120));
    const lookDistance = Math.max(0, num(lookAhead));

    // Posição base (sem tremor) e deslocamento do look-ahead
    let baseX = 0, baseY = 0, lookX = 0, lookY = 0;
    let needsSnap = true;
    let wasStarted = false;

    // Estado do tremor
    let shakePower = 0, shakeDuration = 0, shakeLeft = 0, shakeClock = 0;

    // Intensidade atual do tremor, com queda suave até zero
    const shakeAmplitude = () =>
        shakeLeft > 0 ? shakePower * (shakeLeft / shakeDuration) ** 2 : 0;

    // Segue o alvo suavemente, sem se afastar mais que lagLimit
    function follow(current, target, t) {
        const next = current + (target - current) * t;
        return Math.max(target - lagLimit, Math.min(next, target + lagLimit));
    }

    // Soma o tremor sem mostrar área fora do mapa
    function withShake(base, offset, viewSize) {
        const max = maxCam(viewSize);
        // Mapa menor que a tela: a borda já está visível, então treme livremente
        if (max === 0) return offset;
        return Math.max(0, Math.min(base + offset, max));
    }

    const camera = {
        // Posição final: use estes valores para desenhar e converter o mouse
        x: 0,
        y: 0,

        // Inicia um tremor. Um tremor fraco não substitui um mais forte
        shake(intensity = 8, duration = 0.25) {
            const power = Math.min(MAX_SHAKE, Math.max(0, num(intensity)));
            const time = Math.max(0, num(duration));
            if (power === 0 || time === 0 || power < shakeAmplitude()) return;
            shakePower = power;
            shakeDuration = shakeLeft = time;
            shakeClock = 0;
        },

        // Faz o próximo update ir direto ao alvo (respawn, teleporte, reinício)
        snap() {
            needsSnap = true;
            lookX = lookY = 0;
            shakeLeft = 0;
            shakeClock = 0;
        },

        // dt em SEGUNDOS. Chame uma vez por frame, antes de desenhar
        update(dt, {
            playerX, playerY,
            canvasWidth, canvasHeight,
            isGameStarted = true,
            menuCamX, menuCamY,
            angle,          // mira em radianos (tem prioridade)
            moveX, moveY,   // ou direção do movimento
        } = {}) {
            const step = Math.max(0, Math.min(num(dt), MAX_DT));

            // Entrar ou sair do menu não deve "arrastar" a câmera pelo mapa
            if (isGameStarted !== wasStarted) camera.snap();
            wasStarted = isGameStarted;

            if (!isGameStarted) {
                camera.x = baseX = getCamX(playerX, canvasWidth, false, menuCamX);
                camera.y = baseY = getCamY(playerY, canvasHeight, false, menuCamY);
                shakeLeft = 0;
                return camera;
            }

            // Look-ahead: direção unitária, ou zero se o jogador está parado
            let dirX = 0, dirY = 0;
            if (Number.isFinite(angle)) {
                dirX = Math.cos(angle);
                dirY = Math.sin(angle);
            } else {
                const mx = num(moveX), my = num(moveY);
                const length = Math.hypot(mx, my);
                if (length > 0) {
                    dirX = mx / length;
                    dirY = my / length;
                }
            }
            const distance = Math.min(
                lookDistance,
                Math.max(0, Math.min(num(canvasWidth), num(canvasHeight))) * LOOK_SCREEN_LIMIT,
            );
            const lookT = smoothFactor(step, lookAheadTime);
            lookX += (dirX * distance - lookX) * lookT;
            lookY += (dirY * distance - lookY) * lookT;

            // Jogador com posição inválida: a câmera fica onde está
            const targetX = Number.isFinite(playerX)
                ? targetCam(playerX, canvasWidth, true, 0, lookX) : baseX;
            const targetY = Number.isFinite(playerY)
                ? targetCam(playerY, canvasHeight, true, 0, lookY) : baseY;

            const t = needsSnap ? 1 : smoothFactor(step, smoothTime);
            baseX = clampCam(needsSnap ? targetX : follow(baseX, targetX, t), canvasWidth);
            baseY = clampCam(needsSnap ? targetY : follow(baseY, targetY, t), canvasHeight);
            needsSnap = false;

            // Tremor determinístico: ondas com frequências diferentes em X e Y
            shakeLeft = Math.max(0, shakeLeft - step);
            shakeClock += step;
            const amplitude = shakeAmplitude();
            camera.x = withShake(baseX, Math.sin(shakeClock * 91) * amplitude, canvasWidth);
            camera.y = withShake(baseY, Math.sin(shakeClock * 117 + 1.7) * amplitude, canvasHeight);

            return camera;
        },
    };

    return camera;
}
