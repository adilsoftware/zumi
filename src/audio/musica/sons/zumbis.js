// 🧟 Sons de zumbis e chefes
import { tocarSomZumbi, tocarSomChefe, atualizarSomLava } from '../../sounds.js';
import { isInRiver } from '../../../world/map.js';
import { state } from '../../../core/state.js';
import { player } from '../../../entities/player.js';
import { S } from '../estado.js';
import { rndM } from './ambiente.js';

function tipoZumbi(z) {
    if (z.mutation === "radioactive") return 'radioativo';
    const s = z.type;
    if (s === 'fire_boss') return 'lava';
    if (s === 'blood') return 'sangue';
    if (s === 'brute') return 'brute';
    if (s === 'spitter') return 'spitter';
    if (s === 'bomber') return 'bomber';
    return 'normal'; // normal, runner, healer
}
export const vozesZumbi = new Map(); // chave -> { x, y, tipo, d, prox }
const _zVistos = new Set(), _zMortos = [];
let ultimaVozZumbi = 0;
// além deste raio nenhum som ou música de zumbi/chefe reage (maior limite usado: chegada do chefe de lava)
const RAIO_ZUMBI = 2400, RAIO_ZUMBI2 = RAIO_ZUMBI * RAIO_ZUMBI;
export function gerenciarZumbis(agoraMs) {
    const px = Number(player.x), py = Number(player.y);
    const lista = state.zombies;
    if (!Array.isArray(lista) || !Number.isFinite(px) || !Number.isFinite(py)) {
        S.zumbisPerto = 0; S.zumbiMaisPerto = Infinity;
        vozesZumbi.clear();
        S.zumbiIniciado = false;
        S.chefeMusica = null;
        atualizarSomLava(false);
        return;
    }
    _zVistos.clear();
    let lava = null, alvoMusica = null;
    let cont = 0, minD = Infinity;
    for (let i = 0; i < lista.length; i++) {
        const z = lista[i];
        if (!z || !z.active) continue; // zumbis inativos ficam no array: contam como mortos/ausentes
        const x = Number(z.x), y = Number(z.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        const chave = z.id ?? z;
        _zVistos.add(chave);
        const tipo = tipoZumbi(z);
        let reg = vozesZumbi.get(chave);
        const novo = !reg;
        if (!reg) {
            reg = { prox: agoraMs + rndM(500, 4500) };
            vozesZumbi.set(chave, reg);
        }
        reg.x = x; reg.y = y; reg.tipo = tipo;
        const dx = x - px, dy = y - py;
        const d2 = dx * dx + dy * dy;
        reg.d = d2 < RAIO_ZUMBI2 ? Math.sqrt(d2) : Infinity;
        if (reg.d < 500) cont++;
        if (reg.d < minD) minD = reg.d;
        if (ehChefe(tipo)) {
            gerenciarChefe(z, reg, novo, agoraMs);
            if (tipo === 'lava' && (!lava || reg.d < lava.d)) lava = reg;
            // música: entra quando chega perto e só sai quando se afasta bem (não fica ligando e desligando)
            const jaTocando = S.chefeMusica && S.chefeMusica.chave === chave;
            const limite = tipo === 'lava' ? (jaTocando ? 1400 : 950) : (jaTocando ? 1000 : 650);
            if (reg.d < limite) {
                const peso = (tipo === 'lava' ? 0 : 5000) + reg.d - (jaTocando ? 150 : 0);
                if (!alvoMusica || peso < alvoMusica.peso) alvoMusica = { chave, tipo, furia: reg.furia, peso };
            }
            continue;
        }
        // zumbi que surgiu colado no chefe de lava = invocação
        if (novo && S.zumbiIniciado && String(z.mutation) === 'fire') {
            for (const r of vozesZumbi.values()) {
                if (r.tipo === 'lava' && (r.x - x) * (r.x - x) + (r.y - y) * (r.y - y) < 180 * 180) { tocarSomChefe('lava', 'invocar', r.x, r.y); break; }
            }
        }
        if (reg.d < 750 && agoraMs >= reg.prox && agoraMs - ultimaVozZumbi > 250) {
            ultimaVozZumbi = agoraMs;
            tocarSomZumbi(tipo, x, y, 'voz');
            reg.prox = agoraMs + (tipo === 'brute' ? rndM(4500, 9000) : tipo === 'normal' ? rndM(5000, 11000) : rndM(3500, 8000));
        }
    }
    S.zumbisPerto = cont; S.zumbiMaisPerto = minD;
    // zumbis que sumiram da lista (ou foram marcados como mortos) perto do jogador = morte
    _zMortos.length = 0;
    for (const [chave, reg] of vozesZumbi) {
        if (!_zVistos.has(chave)) {
            vozesZumbi.delete(chave);
            if (ehChefe(reg.tipo)) {
                // longe demais = só sumiu do mapa; perto (ou com a música tocando) = morreu
                if (reg.d < 1800) {
                    tocarSomChefe(reg.tipo, 'morte', reg.x, reg.y);
                    if (S.chefeMusica && S.chefeMusica.chave === chave) S.chefeDerrotado = true;
                }
                continue;
            }
            if (reg.d < 650) _zMortos.push(reg);
        }
    }
    // reset em massa (reiniciar partida, trocar de mundo) não toca nada
    if (S.zumbiIniciado && _zMortos.length <= 6) {
        const lim = Math.min(3, _zMortos.length);
        for (let i = 0; i < lim; i++) {
            const r = _zMortos[i];
            tocarSomZumbi(r.tipo, r.x, r.y, 'morte');
        }
    }
    S.zumbiIniciado = true;
    S.chefeMusica = alvoMusica;
    atualizarSomLava(!!lava, lava ? lava.d : Infinity, lava ? lava.x - px : 0);
}
// ───────── CHEFES: sons deduzidos do estado do zumbi (funciona no singleplayer e no multiplayer) ─────────
const ehChefe = tipo => tipo === 'lava' || tipo === 'sangue';

function gerenciarChefe(z, reg, novo, agoraMs) {
    const t = reg.tipo;
    const hp = Number(z.hp), max = Number(z.maxHp) || hp || 1;
    const ataque = Number(z.attackProgress) || 0;
    if (novo) {
        reg.hp = hp;
        reg.ataque = ataque;
        reg.px = reg.x;
        reg.py = reg.y;
        reg.andado = 0;
        reg.dorEm = 0;
        reg.vaporEm = 0;
        reg.furia = Number.isFinite(hp) && hp / max < 0.5;
        reg.prox = agoraMs + rndM(3500, 6000);
        if (t === 'lava') {
            // nasce no ponto do raio: ouve-se de longe, mais baixo quanto mais distante
            if (S.zumbiIniciado && reg.d < 2400) tocarSomChefe('lava', 'chegada', undefined, undefined, Math.max(0.3, 1 - reg.d / 2600));
        } else if (agoraMs - S.ultimaChegadaSangue > 90000) {
            // primeiro colosso da Lua de Sangue: anúncio para o mapa todo (os seguintes não repetem)
            S.ultimaChegadaSangue = agoraMs;
            tocarSomChefe('sangue', 'chegada', undefined, undefined, 0.85);
        }
        return;
    }
    // passos: um a cada tantos pixels andados
    const dpx = reg.x - reg.px, dpy = reg.y - reg.py;
    const passo = Math.sqrt(dpx * dpx + dpy * dpy);
    reg.px = reg.x; reg.py = reg.y;
    if (passo < 120) reg.andado += passo; // ignora teletransporte/correção de rede
    if (reg.andado >= (t === 'lava' ? 62 : 54)) {
        reg.andado = 0;
        tocarSomChefe(t, 'passo', reg.x, reg.y);
    }
    // golpe: attackProgress volta ao máximo quando o chefe ataca
    if (ataque - reg.ataque > 0.4) tocarSomChefe(t, 'ataque', reg.x, reg.y);
    reg.ataque = ataque;
    // água e chuva no chefe de lava
    const molhado = t === 'lava' && (isInRiver(reg.x, reg.y) || !!state.isRaining);
    if (molhado && agoraMs >= reg.vaporEm) {
        const noRio = isInRiver(reg.x, reg.y);
        tocarSomChefe('lava', 'vapor', reg.x, reg.y, noRio ? 1 : 0.6);
        reg.vaporEm = agoraMs + (noRio ? rndM(1200, 1900) : rndM(3000, 5500));
    }
    // dano e fase de fúria
    if (Number.isFinite(hp)) {
        const perdeu = reg.hp - hp;
        // a chuva e o sol tiram pouca vida de cada vez: só golpes de verdade fazem o chefe gritar
        if (perdeu > (t === 'lava' ? 20 : 6) && agoraMs >= reg.dorEm) {
            tocarSomChefe(t, 'dor', reg.x, reg.y);
            reg.dorEm = agoraMs + rndM(500, 900);
        }
        reg.hp = hp;
        if (!reg.furia && hp > 0 && hp / max < 0.5) {
            reg.furia = true;
            tocarSomChefe(t, 'furia', reg.x, reg.y);
        }
    }
    if (reg.d < 1100 && agoraMs >= reg.prox) {
        tocarSomChefe(t, 'voz', reg.x, reg.y);
        reg.prox = agoraMs + rndM(4000, 8000);
    }
}
