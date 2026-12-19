// 🐆 Sons de onças, abelhas, pássaros e inventário
import {
    SONS,
    tocarSom,
    tocarSomOnca,
    tocarMordidaPeixe,
    atualizarSomAbelhas,
    tocarBateAsas,
    tocarOncaFerida,
    tocarOncaMorte,
    tocarPassaroPegaAbelha,
    tocarItemRaro,
    tocarInventarioCheio,
    tocarMineracaoAutomatica
} from '../../sounds.js';
import { bees, birds, fishes, jaguars, state } from '../../../core/state.js';
import { player } from '../../../entities/player.js';
import { estaNoBiomaFrio } from '../bioma.js';
import { S } from '../estado.js';

// ───────── SONS NOVOS DEDUZIDOS DO ESTADO DO JOGO ─────────
const oncasVistas = new Map(), abelhasVistas = new Map(), lobosVistos = new Map(), peixesVistos = new Map();
const _vistasSet = new Set(), _sumidas = [], _lobosMortos = [], _peixesSumidos = [];
let ultimaVozLobo = 0, ultimoFalcaoMs = 0, ultimaMordidaPeixeMs = 0, ultimoCoelhoAtaqueMs = 0, ultPlayerHpFauna = Infinity;
const _invMapA = new Map(), _invMapB = new Map();
let inventarioAntes = null, _invAtual = _invMapA, tinhaVaga = false;
// ouro comum fica de fora: o som dele é o da picareta (picareta_ouro)
const RARO = /diam|ruby|rubi|esmeralda|emerald|cristal|crystal|rar[oe]|lend[aá]ri|legend|boss|core|n[uú]cleo/i;
export function reiniciarNovosSons() {
    oncasVistas.clear(); abelhasVistas.clear(); lobosVistos.clear(); peixesVistos.clear();
    _invMapA.clear(); _invMapB.clear();
    inventarioAntes = null; tinhaVaga = false; S.houveLuaSangue = false;
    ultimoFalcaoMs = 0; ultimaMordidaPeixeMs = 0; ultimoCoelhoAtaqueMs = 0; ultPlayerHpFauna = Infinity;
}

export function gerenciarLobos(agoraMs) {
    const lista = state.wolves;
    if (!Array.isArray(lista)) return;
    const px = Number(player && player.x), py = Number(player && player.y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    _vistasSet.clear();

    for (let i = 0; i < lista.length; i++) {
        const w = lista[i];
        if (!w || w.alive === false) continue;
        const k = w.id ?? w;
        _vistasSet.add(k);
        const x = Number(w.x), y = Number(w.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        const dx = x - px, dy = y - py;
        const d2 = dx * dx + dy * dy;
        let reg = lobosVistos.get(k);
        if (!reg) {
            reg = { atk: 0, prox: agoraMs + 800 + Math.random() * 2400, x, y, d2 };
            lobosVistos.set(k, reg);
        }
        const atk = Number(w.atk) || 0;
        if (d2 < 850 * 850) {
            if (atk > 0.65 && reg.atk <= 0.65) {
                tocarSom(SONS.lobo_mordida, { x, y, alcance: 850 });
            } else if (w.mode && w.mode !== 'patrol' && w.mode !== 'flee' && agoraMs >= reg.prox && agoraMs - ultimaVozLobo > 450) {
                ultimaVozLobo = agoraMs;
                reg.prox = agoraMs + 3400 + Math.random() * 3400;
                tocarSom(SONS.lobo_rosnado, { x, y, alcance: 900, vol: (w.isAlpha || w.al) ? 1.05 : 0.85 });
            }
        }
        reg.atk = atk; reg.x = x; reg.y = y; reg.d2 = d2;
    }

    _lobosMortos.length = 0;
    for (const [k, r] of lobosVistos) {
        if (!_vistasSet.has(k)) {
            lobosVistos.delete(k);
            if (r.d2 < 850 * 850) _lobosMortos.push(r);
        }
    }
    if (_lobosMortos.length <= 4) {
        for (let i = 0; i < _lobosMortos.length; i++) {
            tocarSom(SONS.lobo_morte, { x: _lobosMortos[i].x, y: _lobosMortos[i].y, alcance: 900 });
        }
    }
}
// 🐆 ferida (menos de 15% de vida) e morte
export function gerenciarOncas(agoraMs) {
    _vistasSet.clear();
    for (let i = 0; i < jaguars.length; i++) {
        const j = jaguars[i];
        if (!j) continue;
        const k = j.id ?? j;
        _vistasSet.add(k);
        const viva = j.alive !== false;
        const hp = Number(j.hp);
        const mode = j.mode || 'wander';
        const furia = Boolean(j.furious || j.fr);
        const atk = Number(j.atk) || 0;
        let r = oncasVistas.get(k);
        if (!r) { r = { viva, max: 0, hp, prox: 0, x: j.x, y: j.y, mode, furia, atk }; oncasVistas.set(k, r); }
        r.max = Math.max(r.max, Number(j.maxHp) || 0, hp || 0);
        const x = Number(j.x), y = Number(j.y);
        const djx = x - r.x, djy = y - r.y;
        const andou = (djx * djx + djy * djy) > 0.25;
        const ehPantera = Boolean(j.isBlackMiniBoss || j.mb);
        const ehSabre = Boolean(j.isSabertooth || j.st);

        if (r.viva && !viva) {
            tocarOncaMorte(x, y);
        } else if (viva) {
            if ((furia && !r.furia) || (mode === 'serious' && r.mode !== 'serious')) {
                tocarSomOnca(ehPantera ? 'rugido_pantera' : (ehSabre ? 'rugido_sabre' : 'rugido'), x, y);
            }
            if (ehPantera && atk > 0.65 && r.atk <= 0.65) {
                tocarSomOnca('garra_pantera', x, y);
            }
            if (hp > 0 && hp / r.max < 0.15 && agoraMs >= r.prox && (andou || hp < r.hp)) {
                tocarOncaFerida(x, y);
                r.prox = agoraMs + 2200 + Math.random() * 1500;
            }
        }
        r.viva = viva; r.hp = hp; r.x = x; r.y = y; r.mode = mode; r.furia = furia; r.atk = atk;
    }
    for (const [k, r] of oncasVistas) {
        if (_vistasSet.has(k)) continue;
        if (r.viva && r.hp / r.max < 0.15) tocarOncaMorte(r.x, r.y);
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
export function gerenciarBandos(agoraMs = Date.now()) {
    let novos = 0, cx = 0, cy = 0;
    const px = Number(player.x), py = Number(player.y);
    const frio = estaNoBiomaFrio();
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
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        const dx = x - px, dy = y - py;
        const d2 = dx * dx + dy * dy;

        // Falcao em rasante (f1 === 4, fora do frio e f2 !== 1, velocidade > 2.15x)
        const gn = b.genes || b.gn;
        const sp = Number(b.speed ?? b.sp) || 0;
        const ms = Number(b.maxSpeed ?? b.ms) || 1.5;
        if (!frio && gn && gn.f1 === 4 && gn.f2 !== 1 && sp >= ms * 2.15 && d2 < 722500 && agoraMs - ultimoFalcaoMs >= 2200) {
            ultimoFalcaoMs = agoraMs;
            tocarSom(SONS.falcao_rasante, { x, y, alcance: 900 });
        }

        if (voa && antes === false && d2 <= 810000) {
            novos++; cx += x; cy += y;
        }
    }
    for (const chave of estadoPassaros.keys()) if (!_vistasSet.has(chave)) estadoPassaros.delete(chave);
    if (novos >= 2) tocarBateAsas(cx / novos, cy / novos, novos);
}

// Peixe eletrico, peixe-espinho, peixe feroz, martim-pescador pescando e coelho agressivo
export function gerenciarPeixesECoelhos(agoraMs) {
    const px = Number(player && player.x), py = Number(player && player.y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    const hpAtual = Number(player && player.hp) || 0;
    const perdeuHp = hpAtual < ultPlayerHpFauna - 0.5;
    ultPlayerHpFauna = hpAtual;

    // 1. Peixes
    if (Array.isArray(fishes)) {
        _vistasSet.clear();
        for (let i = 0; i < fishes.length; i++) {
            const f = fishes[i];
            if (!f || f.alive === false) continue;
            const k = f.id ?? f;
            _vistasSet.add(k);
            const x = Number(f.x), y = Number(f.y);
            if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
            const dx = x - px, dy = y - py;
            const d2 = dx * dx + dy * dy;

            let reg = peixesVistos.get(k);
            const choque = Boolean(f.sh || (f.shockUntil && f.shockUntil > agoraMs));
            const espinho = Boolean(f.sk || f.spiked);
            if (!reg) {
                reg = { x, y, choque, espinho };
                peixesVistos.set(k, reg);
            }
            if (choque && !reg.choque && d2 < 902500) {
                tocarSom(SONS.peixe_choque, { x, y, alcance: 950 });
            }
            if (espinho && !reg.espinho && d2 < 722500) {
                tocarSom(SONS.peixe_espinhos, { x, y, alcance: 850 });
            }
            if ((f.ag || f.aggro) && d2 < 3600 && (perdeuHp || (player && player.hitTimer > 0)) && agoraMs - ultimaMordidaPeixeMs >= 650) {
                ultimaMordidaPeixeMs = agoraMs;
                tocarMordidaPeixe(x, y);
            }
            reg.x = x; reg.y = y; reg.choque = choque; reg.espinho = espinho;
        }
        _peixesSumidos.length = 0;
        for (const [k, r] of peixesVistos) {
            if (!_vistasSet.has(k)) {
                _peixesSumidos.push(r);
                peixesVistos.delete(k);
            }
        }
        if (_peixesSumidos.length > 0 && _peixesSumidos.length <= 3) {
            for (let i = 0; i < _peixesSumidos.length; i++) {
                const p = _peixesSumidos[i];
                const pdx = p.x - px, pdy = p.y - py;
                if (pdx * pdx + pdy * pdy > 810000) continue;
                for (let j = 0; j < birds.length; j++) {
                    const a = birds[j];
                    if (!a || !a.active || a.resting || a.rs) continue;
                    const gn = a.genes || a.gn;
                    const f1 = gn ? gn.f1 : -1;
                    if (f1 !== 2 && f1 !== 3 && !a.hovering && !a.hv) continue;
                    const ax = Number(a.x) - p.x, ay = Number(a.y) - p.y;
                    if (ax * ax + ay * ay < 4900) {
                        tocarSom(SONS.martim_pesca, { x: p.x, y: p.y, alcance: 900 });
                        break;
                    }
                }
            }
        }
    }

    // 2. Coelho agressivo atacando
    const animais = state.animals;
    if (Array.isArray(animais) && (perdeuHp || (player && player.hitTimer > 0)) && agoraMs - ultimoCoelhoAtaqueMs >= 500) {
        for (let i = 0; i < animais.length; i++) {
            const a = animais[i];
            if (!a || a.alive === false || a.isInHole || a.h) continue;
            if (typeof a.id === 'string' && (a.id.startsWith('cap_') || a.id.startsWith('jac_') || a.id.startsWith('sap_'))) continue;
            if (!a.run && !a.aggroPid) continue;
            const dx = Number(a.x) - px, dy = Number(a.y) - py;
            if (dx * dx + dy * dy < 4225) {
                ultimoCoelhoAtaqueMs = agoraMs;
                tocarSom(SONS.coelho_ataque, { x: Number(a.x), y: Number(a.y), alcance: 650 });
                break;
            }
        }
    }
}
