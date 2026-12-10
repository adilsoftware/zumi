// 🎨 Fantasma (pré-visualização) da estrutura sendo construída
import { ESTRUTURAS_BASE, calcularPosicaoEstrutura, player } from '../../entities/player.js';
import { canvas, ctx, isMobile, state } from '../state.js';
import { desenharBau, desenharCabana, desenharCama, desenharCercaCorpo, desenharFogueiraTroncos, desenharMarcadorBase, desenharPortaoCorpo } from '../../ui/drawings.js';
import { desenharGotaChama } from './sprites.js';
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
      const scaleX = cWidth / rect.width;
      const scaleY = cHeight / rect.height;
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
    const foraAlcance = !isMobile && Math.hypot(posEst.x - player.x, posEst.y - player.y) > 220;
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

    if (state.placingStructure === "campfire") {
      // Fantasma idêntico à fogueira real: troncos + chamas em gota + brilho no chão + círculo de calor
      ctx.save();
      ctx.translate(ghostX, ghostY);
      desenharFogueiraTroncos(ctx);
      ctx.restore();
      const pF = 3 + Math.sin(now * 0.016) * 2;
      const bF = Math.sin(now * 0.006) * 3;
      desenharGotaChama(ghostX, ghostY + 2, 15 + pF * 0.5, 30 + pF * 2.4, bF, "#e65100");
      desenharGotaChama(ghostX + bF * 0.2, ghostY + 2, 11 + pF * 0.4, 24 + pF * 1.9, bF * 0.8, "#ff9800");
      desenharGotaChama(ghostX + bF * 0.3, ghostY + 2, 6.5 + pF * 0.25, 15 + pF * 1.2, bF * 0.6, "#ffe082");
      ctx.strokeStyle = "rgba(255, 183, 77, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 6]);
      ctx.beginPath(); ctx.arc(ghostX, ghostY, 60, 0, Math.PI * 2); ctx.stroke();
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

      desenharPortaoCorpo(ctx, false);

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
      else if (state.placingStructure === "cabin") desenharCabana(ctx);
      else if (state.placingStructure === "chest") desenharBau(ctx);
      else desenharCama(ctx);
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
