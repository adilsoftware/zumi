// ❄️ Detecção do bioma de frio
import { state } from '../../core/state.js';
import { player } from '../../entities/player.js';

// ❄️ BIOMA DE FRIO
// Jeito 1: chame definirBiomaFrio(true/false) quando o jogador entrar/sair da neve.
// Jeito 2: deixe o nome do bioma em player.biome ou state.currentBiome ("neve", "gelo", "tundra", "frio", "snow"...).
// definirBiomaFrio(null) volta para a detecção automática.
let biomaFrioForcado = null;
export function definirBiomaFrio(valor) {
    biomaFrioForcado = (valor === null || valor === undefined) ? null : !!valor;
}
export function estaNoBiomaFrio() {
    if (biomaFrioForcado !== null) return biomaFrioForcado;
    const b = (player && player.biome) || state.currentBiome || state.biome || '';
    const nome = typeof b === 'string' ? b : (b.id || b.nome || b.name || '');
    return /fri[oa]|neve|nevad|gelo|gelad|tundra|snow|ice|cold|artic|ártic/i.test(String(nome));
}
