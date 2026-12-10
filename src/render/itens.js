// 🎨 Itens soltos no chão e sacolas de loot
import { ctx, isMobile, state } from '../state.js';
import { desenharSacola, drawItemPreview } from '../../ui/drawings.js';
import { desenharSombraSuave } from './sprites.js';
import { player } from '../../entities/player.js';

export function desenharItemSolto(res, now, cLeft, cTop) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      const bob = Math.sin(now * 0.005 + res.x) * 2.5;
      desenharSombraSuave(rx, ry + 11, 24, 10, 0.55);
      drawItemPreview(ctx, rx, ry + bob, res.item.id, 0.82);
      if (res.item.count > 1) {
        ctx.save();
        ctx.font = "bold 11px Arial";
        const txt = `x${res.item.count}`;
        const w = ctx.measureText(txt).width + 8;
        ctx.fillStyle = "rgba(0,0,0,0.68)";
        ctx.beginPath(); ctx.roundRect(rx + 4, ry + 2, w, 15, 5); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, rx + 4 + w / 2, ry + 9.5);
        ctx.restore();
      }
}

export function desenharSacolaLoot(res, cLeft, cTop) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      ctx.save();
      ctx.translate(rx, ry);
      desenharSacola(ctx);
      if (!state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - res.x, player.y - res.y) < 105) {
        const txt = state.gpState ? "APERTE Y/△ · PEGAR" : (isMobile ? "TOQUE P/ PEGAR ITENS" : "CLIQUE P/ PEGAR ITENS");
        ctx.font = "bold 11px Arial";
        const tw = ctx.measureText(txt).width + 12;
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        ctx.beginPath(); ctx.roundRect(-tw / 2, -36, tw, 17, 6); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, 0, -27.5);
        ctx.textBaseline = "alphabetic";
      }
      ctx.restore();
}
