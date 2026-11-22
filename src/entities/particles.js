// ✨ PARTÍCULAS E EXPLOSÕES

import { ctx, particles, state } from '../core/state.js';
import { camX, camY } from './player.js';

// --- FUNÇÃO DE PARTÍCULAS ATUALIZADA (SANGUE E ÁGUA) ---
export function createParticles(x, y, color, count = 6, speedMult = 1, forceAngle = null, isOrganic = false, isWater = false) {
  for (let i = 0; i < count; i++) {
    let angle;
    if (forceAngle !== null) {
        angle = forceAngle + (Math.random() - 0.5) * 1.2;
    } else {
        angle = Math.random() * Math.PI * 2;
    }

    const speed = (Math.random() * 3.5 + 1.5) * speedMult;
    
    if (particles.length < 1000) {
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - (isOrganic ? (Math.random() * 1.5) : (isWater ? 0 : Math.random() * 2)), 
            gravity: (isOrganic) ? 0.12 : (isWater ? 0 : 0.18), // Sangue cai de forma mais leve que madeira/pedra
            r: (isWater) ? (Math.random() * 4 + 2) : ((isOrganic) ? (Math.random() * 3.5 + 1.5) : (Math.random() * 3 + 1.5)),
            w: (isOrganic || isWater) ? null : Math.random() * 7 + 3,  // Shards retangulares apenas para minérios/madeira
            h: (isOrganic || isWater) ? null : Math.random() * 3 + 1.5, 
            angle: Math.random() * Math.PI * 2,
            spin: (isOrganic || isWater) ? null : (Math.random() - 0.5) * 0.25, 
            life: (isWater) ? (30 + Math.random() * 10) : ((isOrganic) ? (15 + Math.random() * 10) : (20 + Math.random() * 15)),
            color: color,
            isOrganic: isOrganic,
            isWater: isWater
        });
    }
  }
}
export function drawExplosoes() {
    for (let i = 0; i < state.explosions.length; i++) {
        const e = state.explosions[i];
        const p = 1 - e.life / e.max;
        const sx = e.x - camX(), sy = e.y - camY();
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        const rr = e.r * (0.4 + 0.6 * p);
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr);
        g.addColorStop(0, "rgba(255,240,150,0.9)");
        g.addColorStop(0.5, "rgba(255,120,30,0.6)");
        g.addColorStop(1, "rgba(255,60,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,200,100,0.9)";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(sx, sy, e.r * p, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }
    for (let i = 0; i < state.toxicClouds.length; i++) {
        const tc = state.toxicClouds[i];
        const sx = tc.x - camX(), sy = tc.y - camY();
        const alpha = Math.max(0.15, Math.min(0.85, tc.life / 45));
        const pulse = Math.sin(Date.now() * 0.008 + i) * 6;
        ctx.save();
        ctx.globalAlpha = alpha;
        const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, tc.r + pulse);
        g.addColorStop(0, "rgba(118, 255, 3, 0.42)");
        g.addColorStop(0.6, "rgba(56, 176, 0, 0.28)");
        g.addColorStop(1, "rgba(56, 176, 0, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, tc.r + pulse, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(118, 255, 3, 0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }
}
