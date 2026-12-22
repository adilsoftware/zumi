// Itens soltos no chao e sacolas de loot
import { ctx, isLowPerf, isMobile, state } from '../state.js';
import { desenharSacola, drawItemPreview } from '../../ui/drawings.js';
import { desenharSombraSuave } from './sprites.js';
import { player } from '../../entities/player.js';

const TAU = Math.PI * 2;

// Brilho suave criado uma unica vez (offscreen) e reutilizado por todos os itens e sacolas
let _brilho = null;
function brilhoSprite() {
  if (_brilho) return _brilho;
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, "rgba(255, 244, 200, 0.9)");
  gr.addColorStop(0.4, "rgba(255, 220, 130, 0.35)");
  gr.addColorStop(1, "rgba(255, 200, 100, 0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 48, 48);
  _brilho = c;
  return c;
}

export function desenharItemSolto(res, now, cLeft, cTop) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      const bob = Math.sin(now * 0.005 + res.x) * 2.5;
      // 0 = item no ponto mais baixo, 1 = no ponto mais alto (sombra encolhe e clareia)
      const alt = (2.5 - bob) / 5;
      const encolhe = 1 - alt * 0.16;
      desenharSombraSuave(rx, ry + 11, 26 * encolhe, 11 * encolhe, 0.72 - alt * 0.14);
      ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
      ctx.beginPath(); ctx.ellipse(rx, ry + 8, 13 * encolhe, 6.5 * encolhe, 0, 0, TAU); ctx.fill();

      // Brilho sutil pulsando atras do item
      const a0 = ctx.globalAlpha;
      const pulso = 0.5 + 0.5 * Math.sin(now * 0.003 + res.x * 0.7);
      ctx.globalAlpha = a0 * (0.2 + 0.2 * pulso);
      ctx.drawImage(brilhoSprite(), rx - 20, ry + bob - 20, 40, 40);
      ctx.globalAlpha = a0;

      drawItemPreview(ctx, rx, ry + bob, res.item.id, 0.82);

      // Cintilado em cruz que aparece de tempos em tempos
      if (!isLowPerf) {
        const ciclo = (now * 0.0012 + res.x * 0.013) % 1;
        if (ciclo < 0.18) {
          const k = Math.sin((ciclo / 0.18) * Math.PI);
          const sx = rx + 8, sy = ry + bob - 9, s = 1.5 + k * 3.5;
          ctx.fillStyle = "#fffbe0";
          ctx.globalAlpha = a0 * k;
          ctx.fillRect(sx - s, sy - 0.6, s * 2, 1.2);
          ctx.fillRect(sx - 0.6, sy - s, 1.2, s * 2);
          ctx.globalAlpha = a0;
        }
      }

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
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, rx + 4 + w / 2, ry + 9.5);
        ctx.restore();
      }
}

const _sacolaTwCache = new Map();

// O parametro now e opcional: chamadas antigas (res, cLeft, cTop) continuam funcionando
export function desenharSacolaLoot(res, cLeft, cTop, now = performance.now()) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      ctx.save();
      ctx.translate(rx, ry);

      let perto = false;
      let dx = 0, dy = 0;
      if (!state.inventoryOpen && !state.placingStructure) {
        dx = player.x - res.x; dy = player.y - res.y;
        perto = Math.abs(dx) < 105 && Math.abs(dy) < 105 && dx * dx + dy * dy < 11025;
      }

      // Sombra no chao
      desenharSombraSuave(0, 10, 30, 12, 0.7);

      // Brilho quente atras da sacola (mais forte quando o jogador esta perto)
      const a0 = ctx.globalAlpha;
      const pulso = 0.5 + 0.5 * Math.sin(now * 0.004 + res.x * 0.01);
      const forca = perto ? 0.55 : 0.2;
      ctx.globalAlpha = a0 * (forca + 0.2 * pulso);
      const tam = perto ? 64 : 48;
      ctx.drawImage(brilhoSprite(), -tam / 2, -tam / 2 - 2, tam, tam);
      ctx.globalAlpha = a0;

      // Respiracao leve de volume (achata e estica de leve)
      const resp = Math.sin(now * 0.002 + res.x * 0.01);
      ctx.save();
      ctx.scale(1 + resp * 0.015, 1 - resp * 0.02);
      desenharSacola(ctx);
      ctx.restore();

      // Anel de destaque quando da pra pegar
      if (perto && !isLowPerf) {
        ctx.strokeStyle = "rgba(255, 236, 170, 0.5)";
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = a0 * (0.35 + 0.35 * pulso);
        ctx.beginPath(); ctx.ellipse(0, 9, 19 + pulso * 3, 8 + pulso * 1.5, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = a0;
      }

      // Cintilado no topo da sacola
      if (!isLowPerf) {
        const ciclo = (now * 0.0009 + res.x * 0.011) % 1;
        if (ciclo < 0.16) {
          const k = Math.sin((ciclo / 0.16) * Math.PI);
          const s = 1.5 + k * 3.2;
          ctx.fillStyle = "#fffbe0";
          ctx.globalAlpha = a0 * k;
          ctx.fillRect(7 - s, -12 - 0.6, s * 2, 1.2);
          ctx.fillRect(7 - 0.6, -12 - s, 1.2, s * 2);
          ctx.globalAlpha = a0;
        }
      }

      if (perto) {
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
      ctx.restore();
}
