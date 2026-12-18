// 🐆 Sons de onças, abelhas, pássaros e inventário
import {
    atualizarSomAbelhas,
    tocarBateAsas,
    tocarOncaFerida,
    tocarOncaMorte,
    tocarPassaroPegaAbelha,
    tocarItemRaro,
    tocarInventarioCheio,
    tocarMineracaoAutomatica
} from '../../sounds.js';
import { bees, birds, jaguars, state } from '../../../core/state.js';
import { player } from '../../../entities/player.js';
import { estaNoBiomaFrio } from '../bioma.js';
import { S } from '../estado.js';

// ───────── SONS NOVOS DEDUZIDOS DO ESTADO DO JOGO ─────────
const oncasVistas = new Map(), abelhasVistas = new Map();
const _vistasSet = new Set(), _sumidas = [];
const _invMapA = new Map(), _invMapB = new Map();
let inventarioAntes = null, _invAtual = _invMapA, tinhaVaga = false;
// ouro comum fica de fora: o som dele é o da picareta (picareta_ouro)
const RARO = /diam|ruby|rubi|esmeralda|emerald|cristal|crystal|rar[oe]|lend[aá]ri|legend|boss|core|n[uú]cleo/i;
export function reiniciarNovosSons() {
    oncasVistas.clear(); abelhasVistas.clear();
    _invMapA.clear(); _invMapB.clear();
    inventarioAntes = null; tinhaVaga = false; S.houveLuaSangue = false;
}
// 🐆 ferida (menos de 15% de vida) e morte
export function gerenciarOncas(agoraMs) {
    _vistasSet.clear();
    for (let i = 0; i < jaguars.length; i++) {
        const j = jaguars[i];
        if (!j) continue;
        const k = j.id ?? j;
        _vistasSet.add(k);
        const hp = Number(j.hp);
        let r = oncasVistas.get(k);
        if (!r) { r = { viva: !!j.alive, max: 0, hp, prox: 0, x: j.x, y: j.y }; oncasVistas.set(k, r); }
        r.max = Math.max(r.max, Number(j.maxHp) || 0, hp || 0);
        const x = Number(j.x), y = Number(j.y);
        const djx = x - r.x, djy = y - r.y;
        const andou = (djx * djx + djy * djy) > 0.25;
        if (r.viva && !j.alive) tocarOncaMorte(x, y);
        else if (j.alive && hp > 0 && hp / r.max < 0.15 && agoraMs >= r.prox && (andou || hp < r.hp)) {
            tocarOncaFerida(x, y);
            r.prox = agoraMs + 2200 + Math.random() * 1500;
        }
        r.viva = !!j.alive; r.hp = hp; r.x = x; r.y = y;
    }
    for (const [k, r] of oncasVistas) {
        if (_vistasSet.has(k)) continue;
        if (r.viva && r.hp / r.max < 0.15) tocarOncaMorte(r.x, r.y); // sumiu da lista já quase morta
        oncasVistas.delete(k);
    }
}
// 🐦🐝 abelha que some bem ao lado de um pássaro = foi apanhada
export function gerenciarCacaAbelhas() {
    _vistasSet.clear();
    for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        if (!b || b.active === false || b.alive === false) continue;
        const k = b.id ?? b;
        _vistasSet.add(k);
        let pos = abelhasVistas.get(k);
        if (!pos) { pos = { x: 0, y: 0 }; abelhasVistas.set(k, pos); }
        pos.x = Number(b.x); pos.y = Number(b.y);
    }
    _sumidas.length = 0;
    for (const [k, p] of abelhasVistas) if (!_vistasSet.has(k)) { _sumidas.push(p); abelhasVistas.delete(k); }
    if (_sumidas.length > 3) return; // lista recriada: não é caçada
    for (let i = 0; i < _sumidas.length; i++) {
        const p = _sumidas[i];
        for (let j = 0; j < birds.length; j++) {
            const a = birds[j];
            if (a && a.active !== false && (a.x - p.x) * (a.x - p.x) + (a.y - p.y) * (a.y - p.y) < 1600) {
                tocarPassaroPegaAbelha(p.x, p.y);
                break;
            }
        }
    }
}
// 🎒 item raro, inventário cheio e timbre do minério
export function gerenciarInventario() {
    const slots = player.slots;
    if (!Array.isArray(slots)) return;
    const agora = _invAtual;
    agora.clear();
    let vagas = 0;
    for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (!s || !s.id) { vagas++; continue; }
        agora.set(s.id, (agora.get(s.id) || 0) + (Number(s.count ?? s.qty ?? s.amount ?? s.quantity ?? 1) || 0));
    }
    if (inventarioAntes) {
        let raro = false;
        for (const [id, n] of agora) {
            if (n <= (inventarioAntes.get(id) || 0)) continue;
            tocarMineracaoAutomatica(id);
            if (!inventarioAntes.has(id) && RARO.test(String(id))) raro = true; // só quando entra um item que não estava na mochila
        }
        if (raro) tocarItemRaro();
        if (tinhaVaga && vagas === 0) tocarInventarioCheio();
    }
    inventarioAntes = agora;
    _invAtual = (agora === _invMapA) ? _invMapB : _invMapA;
    tinhaVaga = vagas > 0;
}
// 🐝 ABELHAS: usa a lista `bees` importada de state.js
export function gerenciarAbelhas() {
    const px = Number(player.x), py = Number(player.y);
    let minD2 = 380 * 380, minD = Infinity, dx = 0; // 380 = alcance do zumbido
    if (Number.isFinite(px) && Number.isFinite(py)) {
        for (let i = 0; i < bees.length; i++) {
            const b = bees[i];
            if (!b) continue;
            const ex = Number(b.x) - px, ey = Number(b.y) - py;
            const d2 = ex * ex + ey * ey;
            if (d2 < minD2) { minD2 = d2; dx = ex; } // NaN nunca passa
        }
        if (minD2 < 380 * 380) minD = Math.sqrt(minD2);
    }
    // abelhas só zumbem de dia, sem chuva, fora da cabana e fora do frio
    const ativo = state.isDay && !state.isRaining && !player.inCabin && !estaNoBiomaFrio();
    atualizarSomAbelhas(ativo, minD, dx);
}
// 🪽 BANDOS: usa a lista `birds` de state.js e detecta quando pousados decolam rápido (worldSim)
export const estadoPassaros = new Map();
function passaroAssustado(b) {
    return Boolean(b.active && !b.resting && b.speed >= (b.maxSpeed || 1.5) * 1.8);
}
export function gerenciarBandos() {
    let novos = 0, cx = 0, cy = 0;
    _vistasSet.clear();
    for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (!b || !b.active) continue;
        const chave = b.id ?? b;
        _vistasSet.add(chave);
        const voa = passaroAssustado(b);
        const antes = estadoPassaros.get(chave);
        estadoPassaros.set(chave, voa);
        const x = Number(b.x), y = Number(b.y);
        if (voa && antes === false && Number.isFinite(x) && Number.isFinite(y)) {
            const dx = x - Number(player.x), dy = y - Number(player.y);
            if (dx * dx + dy * dy > 810000) continue; // fora do alcance do bater de asas
            novos++; cx += x; cy += y;
        }
    }
    for (const chave of estadoPassaros.keys()) if (!_vistasSet.has(chave)) estadoPassaros.delete(chave);
    if (novos >= 2) tocarBateAsas(cx / novos, cy / novos, novos);
}
