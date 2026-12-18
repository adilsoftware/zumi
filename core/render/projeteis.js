// 🎨 Dardos/cusparadas dos zumbis e flechas
import { arrows, ctx, zombieSpits } from '../state.js';
import { desenharFlecha } from '../../ui/drawings.js';

export function desenharProjeteis(cLeft, cTop, cWidth, cHeight) {
  // 8. PROJÉTEIS (Dardos tóxicos do Cuspidor) E PARTÍCULAS
  for (let i = 0; i < zombieSpits.length; i++) {
    const s = zombieSpits[i];
    const sx = s.x - cLeft, sy = s.y - cTop;
    if (sx < -40 || sx > cWidth + 40 || sy < -40 || sy > cHeight + 40) continue;

    const ang = Math.atan2(s.vy, s.vx);
    const corPonta = s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71");
    const corBrilho = s.isFire ? "rgba(255, 87, 34, 0.30)" : (s.isRadioactive ? "rgba(118, 255, 3, 0.32)" : "rgba(46, 204, 113, 0.28)");
    
    if (!s.isDart) {
      const corBola = (s.isFire && s.isRadioactive) ? "#76ff03" : (s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71"));
      const rad = (s.isFire || s.isRadioactive) ? 7.5 : 6;
      const a0 = ctx.globalAlpha;
      ctx.globalAlpha = a0 * 0.28;
      ctx.fillStyle = s.isFire ? "#ff5722" : corBola;
      ctx.beginPath(); ctx.arc(sx, sy, rad * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a0;
      ctx.fillStyle = corBola;
      ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
      if (s.isFire && s.isRadioactive) { ctx.strokeStyle = "#ff5722"; ctx.lineWidth = 2.5; ctx.stroke(); }
      continue;
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);

    // Aura atrás do dardo + rastro de vento
    ctx.fillStyle = corBrilho;
    ctx.beginPath(); ctx.ellipse(2, 0, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = corBrilho;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-10, 0); ctx.stroke();

    // Penas traseiras do dardo
    ctx.fillStyle = s.isRadioactive ? "#ccff90" : (s.isFire ? "#ffcc80" : "#a5d6a7");
    ctx.beginPath();
    ctx.moveTo(-8, 0); ctx.lineTo(-14, -4.5); ctx.lineTo(-10, 0); ctx.lineTo(-14, 4.5);
    ctx.closePath(); ctx.fill();

    // Haste do dardo
    ctx.fillStyle = "#3e2723";
    ctx.fillRect(-10, -1.6, 15, 3.2);

    // Ponta afiada banhada em veneno/fogo
    ctx.fillStyle = corPonta;
    ctx.strokeStyle = (s.isFire && s.isRadioactive) ? "#ff5722" : "#1b5e20";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(3, -4.2); ctx.lineTo(5, 0); ctx.lineTo(3, 4.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.restore();
  }

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    const ax = a.x - cLeft, ay = a.y - cTop;
    if (ax < -70 || ax > cWidth + 70 || ay < -70 || ay > cHeight + 70) continue;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a.angle);

    // rastro de vento atrás da flecha (sem alocar gradiente todo frame)
    {
      ctx.strokeStyle = "rgba(255,255,255,0.26)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(-18, 0); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-46, -4); ctx.lineTo(-20, -3); ctx.moveTo(-46, 4); ctx.lineTo(-20, 3); ctx.stroke();
    }
    desenharFlecha(ctx);

    ctx.restore();
  }
}
