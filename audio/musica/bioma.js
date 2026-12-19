// Deteccao unificada de biomas musicais com cache leve (zero GC)
import { state } from '../../core/state.js';
import { player } from '../../entities/player.js';
import { isInColdBiome, isInRiver, isInSwamp, mapLayout, mountains } from '../../world/map.js';

const OFFSETS_RIO_X = [0, 170, -170, 0, 0];
const OFFSETS_RIO_Y = [0, 0, 0, 170, -170];

let biomaFrioForcado = null;
let cacheBioma = 'floresta';
let cacheX = NaN;
let cacheY = NaN;
let cacheAt = 0;

export function definirBiomaFrio(valor) {
    biomaFrioForcado = (valor === null || valor === undefined) ? null : Boolean(valor);
    cacheAt = 0;
}

export function reiniciarCacheBioma() {
    cacheX = NaN;
    cacheY = NaN;
    cacheAt = 0;
    cacheBioma = 'floresta';
}

export function estaNoBiomaFrio() {
    if (biomaFrioForcado !== null) return biomaFrioForcado;
    const px = Number(player && player.x);
    const py = Number(player && player.y);
    if (Number.isFinite(px) && Number.isFinite(py) && isInColdBiome(px, py)) return true;
    const b = (player && player.biome) || state.currentBiome || state.biome || '';
    if (!b) return false;
    const nome = typeof b === 'string' ? b : (b.id || b.nome || b.name || '');
    return /fri[oa]|neve|nevad|gelo|gelad|tundra|snow|ice|cold|artic|ártic/i.test(String(nome));
}

export function estaNoBiomaPantano() {
    return obterBiomaMusical() === 'pantano';
}

export function estaNoBiomaFloresta() {
    const b = obterBiomaMusical();
    return b === 'floresta' || b === 'outono' || b === 'mata' || b === 'campina';
}

function pertoDeMontanha(px, py) {
    for (let i = 0; i < mountains.length; i++) {
        const m = mountains[i];
        const dx = px - m.x;
        const dy = py - m.y;
        const lim = m.r + 160;
        if (Math.abs(dx) < lim && Math.abs(dy) < lim && dx * dx + dy * dy < lim * lim) return true;
    }
    return false;
}

function pertoDeRio(px, py) {
    if (state.isFishing) return true;
    for (let i = 0; i < 5; i++) {
        if (isInRiver(px + OFFSETS_RIO_X[i], py + OFFSETS_RIO_Y[i])) return true;
    }
    return false;
}

function tipoFlorestaCoordenada(px, py) {
    const fls = mapLayout && mapLayout.florestas;
    if (!fls || fls.length === 0) return 'floresta';
    let melhor = 'classic';
    let md2 = Infinity;
    for (let i = 0; i < fls.length; i++) {
        const f = fls[i];
        const dx = px - f.x;
        const dy = py - f.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < f.r * f.r && d2 < md2) {
            md2 = d2;
            melhor = f.tipo;
        }
    }
    if (melhor === 'autumn') return 'outono';
    if (melhor === 'deep') return 'mata';
    if (melhor === 'campina') return 'campina';
    return 'floresta';
}

export function obterBiomaMusical(agoraMs = Date.now()) {
    if (biomaFrioForcado === true) return 'frio';
    const px = Number(player && player.x);
    const py = Number(player && player.y);

    if (
        cacheAt > 0 &&
        agoraMs - cacheAt < 240 &&
        Number.isFinite(px) &&
        Math.abs(px - cacheX) < 36 &&
        Math.abs(py - cacheY) < 36
    ) {
        return cacheBioma;
    }

    let resultado = 'floresta';
    if (!Number.isFinite(px) || !Number.isFinite(py)) {
        resultado = estaNoBiomaFrio() ? 'frio' : 'floresta';
    } else if (biomaFrioForcado !== false && isInColdBiome(px, py)) {
        resultado = 'frio';
    } else if (isInSwamp(px, py, 0)) {
        resultado = 'pantano';
    } else if (pertoDeMontanha(px, py)) {
        resultado = 'montanha';
    } else if (pertoDeRio(px, py)) {
        resultado = 'rio';
    } else {
        resultado = tipoFlorestaCoordenada(px, py);
    }

    cacheBioma = resultado;
    cacheX = px;
    cacheY = py;
    cacheAt = agoraMs;
    return resultado;
}