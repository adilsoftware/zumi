// 🎨 Minimapa (fundo cacheado + marcadores)
import { MAP, MOUNTAIN_COLOR, SAND_COLOR } from '../constants.js';
import { ajustarCor } from './utils.js';
import { ctx, state } from '../state.js';
import { desenharChipDia } from './hudStatus.js';
import { ehMeuOuDoCla, getMeuSocketId, otherPlayers } from '../../net/multiplayer.js';
import { getSnowBorderY, mapLayout, mountains } from '../../world/map.js';
import { raioPantano } from '../../../shared/world.js';
import { marcadoresBase, player } from '../../entities/player.js';

// Cache do fundo estático do minimapa
const MINIMAP_SIZE = 150;
const minimapBgCanvas = document.createElement('canvas');
minimapBgCanvas.width = MINIMAP_SIZE;
minimapBgCanvas.height = MINIMAP_SIZE;
const minimapBgCtx = minimapBgCanvas.getContext('2d');
let _mmSeed = null, _mmMtn = -1, _mmAguas = -1, _mmSz = -1, _mmAguasRef = null;

export function preAquecerMinimapa(sz = MINIMAP_SIZE) {
    const sc = sz / MAP;
    const curSeed = state.worldSeed || 0;
    const curMtn = mountains.length;
    const curAguas = mapLayout.aguas ? mapLayout.aguas.length : 0;
    if (curSeed !== _mmSeed || curMtn !== _mmMtn || curAguas !== _mmAguas || sz !== _mmSz || mapLayout.aguas !== _mmAguasRef) {
      _mmSeed = curSeed;
      _mmMtn = curMtn;
      _mmAguas = curAguas;
      _mmSz = sz;
      _mmAguasRef = mapLayout.aguas;
      if (minimapBgCanvas.width !== sz || minimapBgCanvas.height !== sz) {
        minimapBgCanvas.width = sz;
        minimapBgCanvas.height = sz;
      }
      minimapBgCtx.globalCompositeOperation = "source-over";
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
        minimapBgCtx.fillStyle = f.tipo === "campina"
          ? "rgba(176, 212, 72, 0.42)"
          : (f.tipo === "autumn" ? "rgba(196, 150, 56, 0.38)" : "rgba(8, 56, 30, 0.45)");
        minimapBgCtx.beginPath();
        minimapBgCtx.arc(f.x * sc, f.y * sc, f.r * 0.92 * sc, 0, Math.PI * 2);
        minimapBgCtx.fill();
      }
      // Pântanos (contorno orgânico + poças de lama)
      const ptsM = mapLayout.pantanos || [];
      for (let i = 0; i < ptsM.length; i++) {
        const p = ptsM[i];
        minimapBgCtx.fillStyle = "rgba(82, 88, 34, 0.85)";
        minimapBgCtx.beginPath();
        for (let k = 0; k < 48; k++) {
          const ang = (k / 48) * Math.PI * 2;
          const rp = raioPantano(p, ang) * sc;
          const px = p.x * sc + Math.cos(ang) * rp;
          const py = p.y * sc + Math.sin(ang) * rp;
          if (k === 0) minimapBgCtx.moveTo(px, py); else minimapBgCtx.lineTo(px, py);
        }
        minimapBgCtx.closePath();
        minimapBgCtx.fill();
        if (p.lamas) {
          minimapBgCtx.fillStyle = "rgba(44, 30, 12, 0.82)";
          for (let li = 0; li < p.lamas.length; li++) {
            const l = p.lamas[li];
            minimapBgCtx.beginPath();
            minimapBgCtx.arc(l.x * sc, l.y * sc, Math.max(1.2, l.r * sc), 0, Math.PI * 2);
            minimapBgCtx.fill();
          }
        }
      }
      // Camada do Bioma da Neve + sub-biomas do frio no topo do minimapa
      minimapBgCtx.fillStyle = "rgba(222, 240, 255, 0.94)";
      minimapBgCtx.beginPath();
      minimapBgCtx.moveTo(0, 0);
      minimapBgCtx.lineTo(sz, 0);
      for (let mx2 = sz; mx2 >= 0; mx2 -= 10) {
        minimapBgCtx.lineTo(mx2, getSnowBorderY((mx2 / sz) * MAP) * sc);
      }
      minimapBgCtx.closePath();
      minimapBgCtx.fill();
      const friosM = mapLayout.frios || [];
      if (friosM.length) {
        minimapBgCtx.save();
        minimapBgCtx.clip();
        for (let i = 0; i < friosM.length; i++) {
          const f = friosM[i];
          minimapBgCtx.fillStyle = f.tipo === "taiga" ? "rgba(38, 92, 98, 0.34)"
            : (f.tipo === "tundra" ? "rgba(150, 126, 72, 0.45)"
            : (f.tipo === "gelo" ? "rgba(92, 188, 232, 0.45)" : "rgba(200, 180, 84, 0.32)"));
          minimapBgCtx.beginPath();
          minimapBgCtx.arc(f.x * sc, f.y * sc, f.r * sc, 0, Math.PI * 2);
          minimapBgCtx.fill();
        }
        minimapBgCtx.restore();
      }
      const aguasM = mapLayout.aguas || [];
      minimapBgCtx.lineCap = "round";
      for (let i = 0; i < aguasM.length; i++) {
        const a = aguasM[i];
        if (a.frozen || !(a.sand > 0)) continue;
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
        const corAgua = a.frozen ? "#b7e3f7" : (a.swamp ? "#4f7048" : (a.cold ? "#4aa3cf" : "#3498db"));
        if (a.kind === "circle") {
          minimapBgCtx.fillStyle = corAgua;
          minimapBgCtx.beginPath();
          minimapBgCtx.arc(a.x * sc, a.y * sc, a.r * sc, 0, Math.PI * 2);
          minimapBgCtx.fill();
        } else {
          minimapBgCtx.strokeStyle = corAgua;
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
      for (let i = 0; i < aguasM.length; i++) {
        const a = aguasM[i];
        if (!a.canyon) continue;
        minimapBgCtx.strokeStyle = a.frozen ? "#b7e3f7" : "#4aa3cf";
        minimapBgCtx.lineWidth = Math.max(1.5, a.r * 2 * sc);
        minimapBgCtx.beginPath();
        minimapBgCtx.moveTo(a.x1 * sc, a.y1 * sc);
        minimapBgCtx.lineTo(a.x2 * sc, a.y2 * sc);
        minimapBgCtx.stroke();
      }
      // Recorta cantos arredondados uma única vez no cache (evita clip() todo frame)
      minimapBgCtx.globalCompositeOperation = "destination-in";
      minimapBgCtx.fillStyle = "#000000";
      minimapBgCtx.beginPath();
      minimapBgCtx.roundRect(0, 0, sz, sz, 10);
      minimapBgCtx.fill();
      minimapBgCtx.globalCompositeOperation = "source-over";
    }
}

export function desenharMinimapa(sPX, sPY, cWidth, p = 6, mostrarChip = true, sz = MINIMAP_SIZE) {
    const mx = cWidth - sz - p, my = p, sc = sz / MAP;
    ctx.save();

    if (sPX > mx - 24 && sPY < my + sz + 24) {
      ctx.globalAlpha = 0.25;
    }

    preAquecerMinimapa(sz);
    ctx.drawImage(minimapBgCanvas, mx, my, sz, sz);

    for (let mi = 0; mi < marcadoresBase.length; mi++) {
      const m = marcadoresBase[mi];
      if (!m.alive || !m.color || !ehMeuOuDoCla(m)) continue;
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.arc(mx + m.x * sc, my + m.y * sc, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    }
    const meuIdMapa = getMeuSocketId();
    for (let gi = state._staticResCount || 0; gi < state.resources.length; gi++) {
      const g = state.resources[gi];
      if (!g.alive || g.type !== "gravestone" || !g.hasLoot || g.ownerId !== meuIdMapa) continue;
      ctx.fillStyle = "#ecf0f1";
      ctx.strokeStyle = "#2c3e50"; ctx.lineWidth = 1.5;
      ctx.fillRect(mx + g.x * sc - 3.5, my + g.y * sc - 4.5, 7, 9);
      ctx.strokeRect(mx + g.x * sc - 3.5, my + g.y * sc - 4.5, 7, 9);
    }
    for (let zi = 0; zi < state.zombies.length; zi++) {
      const z = state.zombies[zi];
      if (!z.active || z.type !== "fire_boss") continue;
      ctx.fillStyle = "#ff6d00";
      ctx.beginPath(); ctx.arc(mx + z.x * sc, my + z.y * sc, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff59d"; ctx.lineWidth = 1.5; ctx.stroke();
    }
    for (const id in otherPlayers) {
      const op = otherPlayers[id];
      if (!op || op.dead || !op.clanId || !player.clanId || op.clanId !== player.clanId) continue;
      ctx.fillStyle = "#00e5ff";
      ctx.beginPath(); ctx.arc(mx + op.x * sc, my + op.y * sc, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    }
    // seta do jogador apontando para onde ele esta andando
    const mdxM = player.x - (player.oldX ?? player.x);
    const mdyM = player.y - (player.oldY ?? player.y);
    if (mdxM * mdxM + mdyM * mdyM > 0.09) {
      player._moveAngle = Math.atan2(mdyM, mdxM);
    }
    const angSeta = player._moveAngle !== undefined ? player._moveAngle : (player.angle || 0);
    ctx.save();
    ctx.translate(mx + player.x * sc, my + player.y * sc);
    ctx.rotate(angSeta);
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
    if (mostrarChip && mx - 130 > cWidth / 2 + 190) desenharChipDia(mx - 128, my, 120, 28);

    ctx.restore();
}
