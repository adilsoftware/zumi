// 🎨 Minimapa (fundo cacheado + marcadores)
import { MAP, MOUNTAIN_COLOR, SAND_COLOR } from '../constants.js';
import { ajustarCor } from './utils.js';
import { ctx, state } from '../state.js';
import { desenharChipDia } from './hudStatus.js';
import { getMeuSocketId, otherPlayers } from '../../net/multiplayer.js';
import { getSnowBorderY, mapLayout, mountains } from '../../world/map.js';
import { marcadoresBase, player } from '../../entities/player.js';

// Cache do fundo estático do minimapa
const MINIMAP_SIZE = 150;
const minimapBgCanvas = document.createElement('canvas');
minimapBgCanvas.width = MINIMAP_SIZE;
minimapBgCanvas.height = MINIMAP_SIZE;
const minimapBgCtx = minimapBgCanvas.getContext('2d');
let minimapCacheKey = "";

export function desenharMinimapa(sPX, sPY, cWidth) {
  const otherList = Object.values(otherPlayers);
    // MINIMAPA (fundo estático cacheado + marcadores dinâmicos)
    const sz = MINIMAP_SIZE, p = 6, mx = cWidth - sz - p, my = p, sc = sz / MAP;
    ctx.save();

    if (sPX > cWidth - 180 && sPY < 180) {
      ctx.globalAlpha = 0.25;
    }

    const cacheKey = `${state.worldSeed || 0}|${mountains.length}|${mapLayout.aguas.length}`;
    if (cacheKey !== minimapCacheKey) {
      minimapCacheKey = cacheKey;
      minimapBgCtx.clearRect(0, 0, sz, sz);
      // fundo escuro translúcido + tom de grama e manchas das florestas
      minimapBgCtx.fillStyle = "rgba(6, 14, 10, 0.72)";
      minimapBgCtx.fillRect(0, 0, sz, sz);
      const gGrama = minimapBgCtx.createLinearGradient(0, 0, sz, sz);
      gGrama.addColorStop(0, "rgba(72, 150, 84, 0.42)");
      gGrama.addColorStop(1, "rgba(34, 96, 52, 0.42)");
      minimapBgCtx.fillStyle = gGrama;
      minimapBgCtx.fillRect(0, 0, sz, sz);
      const flsM = mapLayout.florestas || [];
      for (let i = 0; i < flsM.length; i++) {
        const f = flsM[i];
        if (f.tipo === "classic") continue;
        minimapBgCtx.fillStyle = f.tipo === "autumn" ? "rgba(196, 150, 56, 0.35)" : "rgba(8, 56, 30, 0.45)";
        minimapBgCtx.beginPath();
        minimapBgCtx.arc(f.x * sc, f.y * sc, f.r * 0.92 * sc, 0, Math.PI * 2);
        minimapBgCtx.fill();
      }
      // Camada do Bioma da Neve no topo do minimapa
      minimapBgCtx.fillStyle = "rgba(222, 240, 255, 0.92)";
      minimapBgCtx.beginPath();
      minimapBgCtx.moveTo(0, 0);
      minimapBgCtx.lineTo(sz, 0);
      for (let mx2 = sz; mx2 >= 0; mx2 -= 10) {
        minimapBgCtx.lineTo(mx2, getSnowBorderY((mx2 / sz) * MAP) * sc);
      }
      minimapBgCtx.closePath();
      minimapBgCtx.fill();
      const aguasM = mapLayout.aguas || [];
      minimapBgCtx.lineCap = "round";
      for (let i = 0; i < aguasM.length; i++) {
        const a = aguasM[i];
        if (!(a.sand > 0)) continue;
        if (a.kind === "circle") {
          minimapBgCtx.fillStyle = SAND_COLOR;
          minimapBgCtx.beginPath();
          minimapBgCtx.arc(a.x * sc, a.y * sc, (a.r + a.sand) * sc, 0, Math.PI * 2);
          minimapBgCtx.fill();
        } else {
          minimapBgCtx.strokeStyle = SAND_COLOR;
          minimapBgCtx.lineWidth = (a.r + a.sand) * 2 * sc;
          minimapBgCtx.beginPath();
          minimapBgCtx.moveTo(a.x1 * sc, a.y1 * sc);
          minimapBgCtx.lineTo(a.x2 * sc, a.y2 * sc);
          minimapBgCtx.stroke();
        }
      }
      for (let i = 0; i < aguasM.length; i++) {
        const a = aguasM[i];
        if (a.kind === "circle") {
          minimapBgCtx.fillStyle = "#3498db";
          minimapBgCtx.beginPath();
          minimapBgCtx.arc(a.x * sc, a.y * sc, a.r * sc, 0, Math.PI * 2);
          minimapBgCtx.fill();
        } else {
          minimapBgCtx.strokeStyle = "#3498db";
          minimapBgCtx.lineWidth = Math.max(1.5, a.r * 2 * sc);
          minimapBgCtx.beginPath();
          minimapBgCtx.moveTo(a.x1 * sc, a.y1 * sc);
          minimapBgCtx.lineTo(a.x2 * sc, a.y2 * sc);
          minimapBgCtx.stroke();
        }
      }
      for (let i = 0; i < mountains.length; i++) {
        const m = mountains[i];
        const corM = m.color || MOUNTAIN_COLOR;
        // base com contorno + platô interno mais claro (lembra o relevo do jogo)
        minimapBgCtx.fillStyle = ajustarCor(corM, -0.14);
        minimapBgCtx.strokeStyle = ajustarCor(corM, -0.4);
        minimapBgCtx.lineWidth = 1;
        minimapBgCtx.beginPath();
        minimapBgCtx.arc(m.x * sc, m.y * sc, m.r * sc, 0, Math.PI * 2);
        minimapBgCtx.fill(); minimapBgCtx.stroke();
        minimapBgCtx.fillStyle = ajustarCor(corM, 0.18);
        minimapBgCtx.beginPath();
        minimapBgCtx.arc((m.x - m.r * 0.05) * sc, (m.y - m.r * 0.06) * sc, m.r * 0.52 * sc, 0, Math.PI * 2);
        minimapBgCtx.fill();
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mx, my, sz, sz, 10);
    ctx.clip();
    ctx.drawImage(minimapBgCanvas, mx, my);
    ctx.restore();

    marcadoresBase.forEach(m => {
      if (!m.alive || !m.color) return;
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.arc(mx + m.x * sc, my + m.y * sc, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    });
    const meuIdMapa = getMeuSocketId();
    for (let gi = state._staticResCount || 0; gi < state.resources.length; gi++) {
      const g = state.resources[gi];
      if (!g.alive || g.type !== "gravestone" || !g.hasLoot || g.ownerId !== meuIdMapa) continue;
      ctx.fillStyle = "#ecf0f1";
      ctx.strokeStyle = "#2c3e50"; ctx.lineWidth = 1.5;
      ctx.fillRect(mx + g.x * sc - 3.5, my + g.y * sc - 4.5, 7, 9);
      ctx.strokeRect(mx + g.x * sc - 3.5, my + g.y * sc - 4.5, 7, 9);
    }
    state.zombies.forEach(z => {
      if (!z.active || z.type !== "fire_boss") return;
      ctx.fillStyle = "#ff6d00";
      ctx.beginPath(); ctx.arc(mx + z.x * sc, my + z.y * sc, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff59d"; ctx.lineWidth = 1.5; ctx.stroke();
    });
    for (let oi = 0; oi < otherList.length; oi++) {
      const op = otherList[oi];
      if (!op.dead && op.clanId && player.clanId && op.clanId === player.clanId) {
        ctx.fillStyle = "#00e5ff";
        ctx.beginPath(); ctx.arc(mx + op.x * sc, my + op.y * sc, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    // seta do jogador apontando para onde ele olha
    ctx.save();
    ctx.translate(mx + player.x * sc, my + player.y * sc);
    ctx.rotate(player.angle || 0);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(0,0,0,0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // moldura do minimapa
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(mx, my, sz, sz, 10); ctx.stroke();

    // chip "DIA N" ao lado do minimapa (só se couber sem encostar no banner central)
    if (mx - 130 > cWidth / 2 + 190) desenharChipDia(mx - 128, my, 120, 28);

    ctx.restore();
}
