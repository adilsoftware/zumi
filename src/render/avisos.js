// 🎨 Barra do boss de fogo e selo da Lua de Sangue
import { ctx, state } from '../state.js';
import { player } from '../../entities/player.js';

export function desenharAvisosTopo(cWidth) {
  // 🔥 Barra de vida laranja do Zumbi de Fogo (Boss) no topo da tela
  if (state.isGameStarted && !player.dead) {
    const fireBoss = state.zombies.find(z => z.active && z.type === "fire_boss");
    if (fireBoss) {
      const bw = Math.min(420, cWidth - 60), bh = 18;
      const bx = (cWidth - bw) / 2;
      const by = state.isBloodMoon ? 114 : 46;
      const frac = Math.max(0, Math.min(1, fireBoss.hp / (fireBoss.maxHp || 3500)));

      ctx.save();
      ctx.fillStyle = "rgba(15, 10, 8, 0.82)";
      ctx.strokeStyle = "#ff6d00";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(bx - 8, by - 22, bw + 16, bh + 30, 10); ctx.fill(); ctx.stroke();

      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffb74d"; ctx.font = "bold 12px 'Segoe UI', Arial";
      ctx.fillText(`ZUMBI DE FOGO · ${Math.ceil(fireBoss.hp)} / ${fireBoss.maxHp}`, cWidth / 2, by - 10);

      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
      if (frac > 0) {
        const gf = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gf.addColorStop(0, "#e65100"); gf.addColorStop(0.5, "#ff6d00"); gf.addColorStop(1, "#ffab00");
        ctx.fillStyle = gf;
        ctx.beginPath(); ctx.roundRect(bx, by, Math.max(12, bw * frac), bh, 8); ctx.fill();
      }
      ctx.restore();
    }
  }
  if (state.isBloodMoon && !state.isDay && state.isGameStarted && !player.dead) {
    ctx.save();
    const txt = "🩸 LUA DE SANGUE";
    ctx.font = "bold 16px 'Segoe UI', Arial";
    const w = ctx.measureText(txt).width + 26;
    ctx.fillStyle = "rgba(30, 0, 0, 0.72)";
    ctx.beginPath(); ctx.roundRect(cWidth / 2 - w / 2, 10, w, 28, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255, 50, 50, 0.65)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#ff4d4d"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(txt, cWidth / 2, 24.5);
    ctx.restore();
  }
}
