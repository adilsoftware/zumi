// 🌍 CONSTANTES DO MUNDO E REGRAS FIXAS
// O que o servidor também usa mora em shared/constants.js (fonte única). Aqui ficam só as coisas visuais/de interface.
export {
  MAP, SAND_WIDTH, SAFE_SPAWN_DIST, ZOMBIE_SPREAD_DIST,
  DAY_DURATION, NIGHT_DURATION, BLOOD_MOON_DURATION, BLOOD_MOON_CHANCE
} from '../../shared/constants.js';

export const SAND_COLOR = "#e3d3a3";
export const MOUNTAIN_COLOR = "#4a4a4a";

// Resolução de referência (16:9)
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const HOTBAR_SIZE = 7;
