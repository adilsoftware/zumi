// 🌧️ Sons de ambiente, corpo e cabana
import {
    atualizarSomTocha,
    tocarSom,
    SONS,
    tocarSomTrovao,
    tocarRajadaVento,
    tocarBatimento,
    tocarOfegar,
    tocarBarriga,
    tocarTiritar,
    tocarAlertaProximidade,
    atualizarAbafoChuva,
    tocarGoteiraCabana,
    tocarFarfalharFolhas,
    atualizarSomArco,
    atualizarSomArbustoQueimando,
    atualizarAmbienteCabana,
    atualizarAmbienteFrio
} from '../../sounds.js';
import { bushes, state } from '../../../core/state.js';
import { S } from '../estado.js';
import { player } from '../../../entities/player.js';
import { estaNoBiomaFrio } from '../bioma.js';
import {
    gerenciarOncas,
    gerenciarLobos,
    gerenciarCacaAbelhas,
    gerenciarInventario,
    gerenciarAbelhas,
    gerenciarBandos,
    gerenciarPeixesECoelhos
} from './fauna.js';
import { gerenciarZumbis } from './zumbis.js';

// ───────── AMBIENTE DETECTADO PELO ESTADO DO JOGO (roda a cada tick) ─────────
export const rndM = (a, b) => a + Math.random() * (b - a);
// mesma regra do update.js: arma 6 (tocha) ou acessório "torch", e a tocha precisa estar na mochila
function segurandoTocha() {
    try {
        if (!(player.weapon === 6 || player.accessory === "torch")) return false;
        const slots = player.slots;
        if (!Array.isArray(slots)) return false;
        for (let i = 0; i < slots.length; i++) {
            const sl = slots[i];
            if (sl && sl.id === "torch") return true;
        }
        return false;
    } catch (e) {
        return false;
    }
}
export function gerenciarAmbiente(agoraMs) {
    atualizarSomTocha(segurandoTocha());
    gerenciarOncas(agoraMs);
    gerenciarLobos(agoraMs);
    gerenciarCacaAbelhas();
    gerenciarInventario();

    // alerta quando o peixe morde o anzol (só na borda de subida)
    const morde = !!(state.isFishing && state.fishBite);
    if (morde && !S.mordeuAntes) tocarSom(SONS.pesca_mordeu);
    S.mordeuAntes = morde;

    gerenciarZumbis(agoraMs);
    gerenciarCabana();
    gerenciarAbelhas();
    gerenciarBandos(agoraMs);
    gerenciarPeixesECoelhos(agoraMs);
    const dPx = player.x - S.ultPx, dPy = player.y - S.ultPy;
    const mexendo = (dPx * dPx + dPy * dPy) > 0.09;
    S.ultPx = player.x; S.ultPy = player.y;
    if (player.hidden && !player.inCabin && mexendo) tocarFarfalharFolhas(1);

    atualizarAmbienteCabana(!!player.inCabin);
    atualizarSomArco(player.bowCharge, 1);

    let minD2Bush = Infinity, dxBush = 0;
    if (state.bushGrid && state.bushGrid.size > 0) {
        const cx0 = Math.floor((player.x - 420) / 500), cx1 = Math.floor((player.x + 420) / 500);
        const cy0 = Math.floor((player.y - 420) / 500), cy1 = Math.floor((player.y + 420) / 500);
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cy = cy0; cy <= cy1; cy++) {
                const cell = state.bushGrid.get(`${cx},${cy}`);
                if (!cell) continue;
                for (let k = 0; k < cell.length; k++) {
                    const b = cell[k];
                    if (!b.burning) continue;
                    const bdx = b.x - player.x, bdy = b.y - player.y;
                    const d2 = bdx * bdx + bdy * bdy;
                    if (d2 < minD2Bush) { minD2Bush = d2; dxBush = bdx; }
                }
            }
        }
    } else {
        for (let i = 0; i < bushes.length; i++) {
            const b = bushes[i];
            if (!b.burning) continue;
            const bdx = b.x - player.x, bdy = b.y - player.y;
            const d2 = bdx * bdx + bdy * bdy;
            if (d2 < minD2Bush) { minD2Bush = d2; dxBush = bdx; }
        }
    }
    const minDBush = minD2Bush < Infinity ? Math.sqrt(minD2Bush) : Infinity;
    atualizarSomArbustoQueimando(minDBush < Infinity, minDBush, dxBush);
    if (S.zumbiMaisPerto < 130 && !S.chefeMusica) tocarAlertaProximidade();

    // 🫀 sons do corpo: coração (vida baixa), ofegar (exausto), barriga (fome), tiritar (frio)
    const hp = Number(player.hp), maxHp = Number(player.maxHp) || 100;
    S.hpBaixo = Number.isFinite(hp) && hp / maxHp < 0.3;
    if (S.hpBaixo && agoraMs >= S.proxCoracao) {
        const r = Math.max(0, hp / maxHp);
        tocarBatimento(Math.min(1.3, 0.5 + (0.3 - r) / 0.3 * 0.8));
        S.proxCoracao = agoraMs + 520 + r * 1400;
    }
    if (player.exhausted) tocarOfegar();
    const maxFood = Number(player.maxFood) || 100;
    if (Number(player.food) / maxFood < 0.15 && Math.random() < 0.0015) tocarBarriga();
    if (Number(player.temp) < 25 && Math.random() < 0.02) tocarTiritar();
    // ❄️ vento uivante, cristais e gelo trincando no bioma de frio
    const frio = estaNoBiomaFrio();
    atualizarAmbienteFrio(frio, !!state.isRaining, !!player.inCabin);
    // vento forte durante a chuva
    if (state.isRaining && Math.random() < 0.004) tocarRajadaVento(1.5);
    // trovões distantes de ambiente (os raios com clarão continuam vindo do jogo)
    if (state.isRaining && Math.random() < 0.0012) tocarSomTrovao(0.78 + Math.random() * 0.22, 0.5);
}
// 🏠 CABANA: chuva abafada, goteira/telhado e som da porta ao entrar/sair

function gerenciarCabana() {
    const dentro = !!player.inCabin;
    atualizarAbafoChuva(dentro);
    if (S.estavaNaCabana !== null && dentro !== S.estavaNaCabana) tocarSom(SONS.porta_cabana);
    S.estavaNaCabana = dentro;
    if (dentro && state.isRaining && Math.random() < 0.012) tocarGoteiraCabana();
}
