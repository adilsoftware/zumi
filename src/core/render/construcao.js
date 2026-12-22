// 🎨 Fantasma (pré-visualização) da estrutura sendo construída
import { ESTRUTURAS_BASE, calcularPosicaoEstrutura, player } from '../../entities/player.js';
import { canvas, ctx, isMobile, state } from '../state.js';
import { desenharBau, desenharCabana, desenharCama, desenharCercaCorpo, desenharFogueiraTroncos, desenharMarcadorBase, desenharPortaoCorpo } from '../../ui/drawings.js';
import { desenharChamaFogueira } from './sprites.js';
import { mouse } from '../../ui/input.js';

export function desenharFantasmaConstrucao(now, cLeft, cTop, cWidth, cHeight) {
  // 🟢 SELETOR TRANSPARENTE (FANTASMA DA ESTRUTURA NO CURSOR OU FRENTE DO JOGADOR)
  if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
    ctx.save();
    let rawScreenX, rawScreenY;
    if (isMobile) {
      rawScreenX = (player.x + Math.cos(player.angle) * 55) - cLeft;
      rawScreenY = (player.y + Math.sin(player.angle) * 55) - cTop;
    } else {
      const rect = canvas.getBoundingClientRect();
      const scaleX = rect.width > 0 ? cWidth / rect.width : 1;
      const scaleY = rect.height > 0 ? cHeight / rect.height : 1;
      rawScreenX = (mouse.x - rect.left) * scaleX;
      rawScreenY = (mouse.y - rect.top) * scaleY;
    }

    const posEst = calcularPosicaoEstrutura(
      state.placingStructure,
      rawScreenX + cLeft,
      rawScreenY + cTop,
      state.currentStructureAngle
    );
    const ghostX = posEst.x - cLeft;
    const ghostY = posEst.y - cTop;
    const dxAlc = posEst.x - player.x, dyAlc = posEst.y - player.y;
    const foraAlcance = !isMobile && (dxAlc * dxAlc + dyAlc * dyAlc > 48400);
    const podeConstruir = posEst.valido && !foraAlcance;

    if (posEst.encaixada && podeConstruir) {
      ctx.strokeStyle = "rgba(46, 204, 113, 0.85)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(ghostX, ghostY, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.globalAlpha = podeConstruir ? 0.50 : 0.35;

    if (state.placingStructure === "campfire" || state.placingStructure === "campfire_coal") {
      // Fantasma idêntico à fogueira real: troncos + chamas em gota + círculo de calor
      const ehCarvao = state.placingStructure === "campfire_coal";
      const escF = ehCarvao ? 1.25 : 1.0;
      ctx.save();
      ctx.translate(ghostX, ghostY);
      desenharFogueiraTroncos(ctx, ehCarvao);
      ctx.restore();
      const pF = 3 + Math.sin(now * 0.016) * 2;
      const bF = Math.sin(now * 0.006) * 3;
      desenharChamaFogueira(ghostX, ghostY, pF, bF, escF, ehCarvao);
      ctx.strokeStyle = "rgba(255, 183, 77, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 6]);
      ctx.beginPath(); ctx.arc(ghostX, ghostY, 60 * escF, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    } else if (state.placingStructure === "wall_wood") {
      ctx.save();
      ctx.translate(ghostX, ghostY);
      ctx.rotate(state.currentStructureAngle);

      desenharCercaCorpo(ctx, 0);

      ctx.restore();
    } else if (state.placingStructure === "gate_wood") {
      // Fantasma próprio do portão (2 postes laterais, folha central, maçaneta e arco de abertura)
      ctx.save();
      ctx.translate(ghostX, ghostY);
      ctx.rotate(state.currentStructureAngle);

      desenharPortaoCorpo(ctx, 0);

      ctx.strokeStyle = "#2ecc71";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(-16, 0, 32, -1.3, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    } else if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
      ctx.save();
      ctx.translate(ghostX, ghostY);
      if (state.placingStructure === "base_marker") desenharMarcadorBase(ctx, "#bdc3c7");
      else if (state.placingStructure === "cabin") desenharCabana(ctx, now, !state.isDay);
      else if (state.placingStructure === "chest") desenharBau(ctx, 0);
      else desenharCama(ctx, now);
      ctx.restore();
    }

    if (!podeConstruir) {
      const rAviso = state.placingStructure === "cabin" ? 56 : 30;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "rgba(231, 76, 60, 0.35)";
      ctx.strokeStyle = "#e74c3c";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ghostX, ghostY, rAviso, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.lineCap = "round";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ghostX - 9, ghostY - 9); ctx.lineTo(ghostX + 9, ghostY + 9);
      ctx.moveTo(ghostX + 9, ghostY - 9); ctx.lineTo(ghostX - 9, ghostY + 9);
      ctx.stroke();
    }

    ctx.restore();
  }
}
