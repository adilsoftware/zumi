// 🎨 Itens soltos no chão e sacolas de loot
import { ctx, isMobile, state } from '../state.js';
import { desenharSacola, drawItemPreview } from '../../ui/drawings.js';
import { desenharSombraSuave } from './sprites.js';
import { player } from '../../entities/player.js';

export function desenharItemSolto(res, now, cLeft, cTop) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      const bob = Math.sin(now * 0.005 + res.x) * 2.5;
      desenharSombraSuave(rx, ry + 11, 26, 11, 0.72);
      ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
      ctx.beginPath(); ctx.ellipse(rx, ry + 8, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      drawItemPreview(ctx, rx, ry + bob, res.item.id, 0.82);
      if (res.item.count > 1) {
        ctx.save();
        ctx.font = "bold 11px Arial";
        if (res._cntVal !== res.item.count) {
          res._cntVal = res.item.count;
          res._cntTxt = `x${res.item.count}`;
          res._cntW = ctx.measureText(res._cntTxt).width + 8;
        }
        const txt = res._cntTxt, w = res._cntW;
        ctx.fillStyle = "rgba(0,0,0,0.68)";
        ctx.beginPath(); ctx.roundRect(rx + 4, ry + 2, w, 15, 5); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, rx + 4 + w / 2, ry + 9.5);
        ctx.restore();
      }
}

const _sacolaTwCache = new Map();

export function desenharSacolaLoot(res, cLeft, cTop) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      ctx.save();
      ctx.translate(rx, ry);
      desenharSacola(ctx);
      if (!state.inventoryOpen && !state.placingStructure) {
        const dx = player.x - res.x, dy = player.y - res.y;
        if (Math.abs(dx) < 105 && Math.abs(dy) < 105 && dx * dx + dy * dy < 11025) {
          const txt = state.gpState ? "APERTE Y/△ · PEGAR" : (isMobile ? "TOQUE P/ PEGAR ITENS" : "CLIQUE P/ PEGAR ITENS");
          ctx.font = "bold 11px Arial";
          let tw = _sacolaTwCache.get(txt);
          if (tw === undefined) {
            tw = ctx.measureText(txt).width + 12;
            _sacolaTwCache.set(txt, tw);
          }
          ctx.fillStyle = "rgba(0,0,0,0.72)";
          ctx.beginPath(); ctx.roundRect(-tw / 2, -36, tw, 17, 6); ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(txt, 0, -27.5);
          ctx.textBaseline = "alphabetic";
        }
      }
      ctx.restore();
}
