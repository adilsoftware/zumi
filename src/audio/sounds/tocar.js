// tocarSom, mineração e atalhos
import { SONS } from './catalogo.js';
import { abaOculta, calcularPosicional, comPosicao, getAudioContext, musicAtivo, sfxAtivo } from './nucleo.js';
import { LIMITE_SOM_MS, SFX } from './registro.js';
import './efeitos-base.js';
import './efeitos-mundo.js';
import './efeitos-chefes.js';
import './efeitos-novos.js';
import './efeitos-fauna.js';

const ultimoTocado = {};
const SONS_DE_MUSICA = new Set(["MUSICA_NOITE_LIGA", "MUSICA_NOITE_DESLIGA"]);
const _posScratch = { vol: 1, pan: 0, lp: 0 };

// 🐆 Atalhos posicionais para as Etapas E2/E3 (x, y = posição da onça / do arbusto)
export function tocarOncaComendo(x, y) {
    tocarSom(SONS.mordida_comer, { x, y, alcance: 850 });
}
export function tocarRosnadoArbusto(x, y) {
    tocarSom(SONS.rosnado_arbusto, { x, y, alcance: 750 });
}

// opcoes opcionais: { vol: 0..1.5, pan: -1..1 } (ex.: som posicional)
export function tocarSom(som, opcoes) {
    if (!som || abaOculta()) return;
    // os avisos de música seguem o volume/botão de MÚSICA; o resto segue o de efeitos
    if (!(SONS_DE_MUSICA.has(som) ? musicAtivo() : sfxAtivo())) return;
    if (som === SONS.picareta) {
        // ⛏️ com { material: 'diamante' | 'carvao' | 'ferro' | 'ouro' | 'pedra' } troca o timbre da batida
        const mat = nomeMaterial(opcoes?.material);
        if (mat) { ultimaMineracaoDireta = performance.now(); som = SONS['picareta_' + mat]; }
        else ultimaPicaretada = performance.now();
    }
    const fn = SFX[som];
    if (!fn) return;
    const agora = performance.now();
    if (agora - (ultimoTocado[som] ?? -1e9) < (LIMITE_SOM_MS[som] ?? 28)) return;
    ultimoTocado[som] = agora;

    let pVol = 1;
    let pPan = opcoes?.pan ?? 0;
    let pLp = 0;
    if (opcoes && Number.isFinite(opcoes.x) && Number.isFinite(opcoes.y)) {
        const pos = calcularPosicional(opcoes.x, opcoes.y, opcoes.alcance);
        if (!pos || pos.vol < 0.015) return;
        pVol = pos.vol;
        pPan = pos.pan;
        pLp = pos.lp;
    }
    _posScratch.vol = (opcoes?.vol ?? 1) * pVol;
    _posScratch.pan = pPan;
    _posScratch.lp = pLp;
    const ctx = getAudioContext();
    comPosicao(_posScratch, () => {
        try {
            fn(ctx, ctx.currentTime + 0.005);
        } catch (e) {}
    });
}

// 🐟 Atalho: mordida de peixe predador na posição do peixe (use quando o dano vier de fromFish)
export function tocarMordidaPeixe(x, y) {
    tocarSom(SONS.peixe_mordida, { x, y, alcance: 800 });
}

// ⛏️ MINERAÇÃO POR MATERIAL
let ultimaPicaretada = -1e9, ultimaMineracaoDireta = -1e9;
const VALIDADE_MINERACAO_DIRETA_MS = 1500;
export function nomeMaterial(nome) {
    const s = String(nome ?? '').toLowerCase();
    if (/diam/.test(s)) return 'diamante';
    if (/coal|carv/.test(s)) return 'carvao';
    if (/gold|ouro/.test(s)) return 'ouro';
    if (/iron|ferro/.test(s)) return 'ferro';
    if (/stone|pedra|rock/.test(s)) return 'pedra';
    return null;
}
// chame no golpe da picareta: tocarMineracao(tipoDoMinerio, x, y)
export function tocarMineracao(material, x, y) {
    ultimaMineracaoDireta = performance.now();
    tocarSom(SONS['picareta_' + (nomeMaterial(material) || 'pedra')], { x, y, alcance: 800 });
}
// reserva automática: se o jogo só toca a picareta genérica, o timbre do material soa quando o minério entra no inventário
export function tocarMineracaoAutomatica(material) {
    const mat = nomeMaterial(material);
    const agora = performance.now();
    if (!mat || agora - ultimaMineracaoDireta < VALIDADE_MINERACAO_DIRETA_MS || agora - ultimaPicaretada > 700) return false;
    tocarSom(SONS['picareta_' + mat]);
    return true;
}

// 🔊 Atalhos (x, y opcionais = som posicional)
const noMundo = (id, x, y, alcance) => tocarSom(id, { x, y, alcance });
export const tocarCoelhoMastigando = (x, y) => noMundo(SONS.coelho_mastigando, x, y, 600);
export const tocarCoelhoCavando = (x, y) => noMundo(SONS.coelho_cavando, x, y, 650);
export const tocarCoelhoSusto = (x, y) => noMundo(SONS.coelho_susto, x, y, 600);
export const tocarPassaroPegaAbelha = (x, y) => noMundo(SONS.passaro_pega_abelha, x, y, 750);
export const tocarMarteloReparo = (x, y) => noMundo(SONS.martelo_reparo, x, y, 800);
export const tocarOncaFerida = (x, y) => noMundo(SONS.onca_ferida, x, y, 1100);
export const tocarOncaMorte = (x, y) => noMundo(SONS.onca_morte, x, y, 1200);
export const tocarItemRaro = () => tocarSom(SONS.item_raro);
export const tocarInventarioCheio = () => tocarSom(SONS.inventario_cheio);
export const tocarSobreviveuLuaDeSangue = () => tocarSom(SONS.sobreviveu_lua);
