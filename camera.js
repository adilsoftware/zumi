// 🎥 CONTROLE DA CÂMERA DO JOGO
import { MAP } from './constants.js';

export function getCamX(playerX, canvasWidth, isGameStarted, menuCamX) {
    if (!isGameStarted) {
        return Math.max(0, Math.min(menuCamX, MAP - canvasWidth));
    }
    return Math.max(0, Math.min(playerX - canvasWidth / 2, MAP - canvasWidth));
}

export function getCamY(playerY, canvasHeight, isGameStarted, menuCamY) {
    if (!isGameStarted) {
        return Math.max(0, Math.min(menuCamY, MAP - canvasHeight));
    }
    return Math.max(0, Math.min(playerY - canvasHeight / 2, MAP - canvasHeight));
}