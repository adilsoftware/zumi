// 🧟 INIMIGOS: os zumbis agora vivem no mundo compartilhado (shared/sim/worldSim.js).
// Aqui sobrou só o multiplicador da fase da lua usado por dano/render no cliente.

import { state } from '../core/state.js';

export function luaMult(prop) {
  return (state.currentMoon && state.currentMoon[prop] !== undefined) ? state.currentMoon[prop] : 1;
}
