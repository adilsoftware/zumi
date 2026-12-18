// 🎨 Tocas de coelho e ninhos de pássaro
import { birdNests, ctx, rabbitHoles } from '../state.js';

function desenharTufinhoToca(gx, gy) {
  ctx.beginPath();
  ctx.moveTo(gx, gy + 4); ctx.lineTo(gx - 2.5, gy - 2);
  ctx.moveTo(gx, gy + 4); ctx.lineTo(gx + 2.2, gy - 3);
  ctx.stroke();
}

function desenharOvoNinho(ox, oy) {
  ctx.fillStyle = "#fff8e7";
  ctx.strokeStyle = "#bcaaa4";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(ox, oy, 4.2, 5.4, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#a1887f";
  ctx.beginPath(); ctx.arc(ox - 1, oy - 1.5, 0.9, 0, Math.PI * 2); ctx.arc(ox + 1.2, oy + 1, 0.8, 0, Math.PI * 2); ctx.fill();
}

function desenharNinhoItem(n, cLeft, cTop, cWidth, cHeight) {
  if (n.x < cLeft - 80 || n.x > cLeft + cWidth + 80 ||
      n.y < cTop - 80 || n.y > cTop + cHeight + 80) return;
  const nx = n.x - cLeft, ny = n.y - cTop;
  const r = n.r || (n.kind === "caiman" ? 22 : 16);

  ctx.save();
  ctx.translate(nx, ny);

  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath(); ctx.ellipse(0, 3, r + 2, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();

  if (n.kind === "caiman") {
    // Monte de lama, capim do pântano e ovos grandes pintados de jacaré
    ctx.fillStyle = "#5c4a26"; ctx.strokeStyle = "#33260f"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.90, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#7a6d2e";
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r * 0.60, 0, 0, Math.PI * 2); ctx.fill();
    if (!n.hatched && n.eggs > 0) {
      const posOvos = n.eggs >= 3 ? [[-6, -2], [6, -2], [0, 5]] : (n.eggs === 2 ? [[-5, 0], [5, 1]] : [[0, 0]]);
      for (let i = 0; i < posOvos.length; i++) {
        const [ox, oy] = posOvos[i];
        ctx.fillStyle = "#ecead6"; ctx.strokeStyle = "#8c876c"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(ox, oy, 4.6, 6.2, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    if (n.hp !== undefined && n.maxHp && n.hp < n.maxHp) {
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(-16, -r - 10, 32, 4);
      ctx.fillStyle = "#e74c3c"; ctx.fillRect(-16, -r - 10, 32 * Math.max(0, n.hp / n.maxHp), 4);
    }
    ctx.restore();
    return;
  }

  ctx.fillStyle = "#6d4c41";
  ctx.strokeStyle = "#4e342e";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.strokeStyle = "#8d6e63";
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + (n.x % 5);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r * 0.65), Math.sin(a) * (r * 0.55));
    ctx.lineTo(Math.cos(a + 0.9) * (r * 1.05), Math.sin(a + 0.9) * (r * 0.88));
    ctx.stroke();
  }

  ctx.fillStyle = "#d7ccc8";
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.64, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();

  if (!n.hatched && n.eggs > 0) {
    if (n.eggs >= 2) {
      desenharOvoNinho(-4.2, -1);
      desenharOvoNinho(4.2, 1.5);
    } else {
      desenharOvoNinho(0, 0);
    }
  }
  ctx.restore();
}

export function desenharTocas(now, cLeft, cTop, cWidth, cHeight) {
  // 4. TOCAS E NINHOS NA CAMADA DO CHÃO (abaixo de jogador/árvores/animais)
  for (let i = 0; i < rabbitHoles.length; i++) {
    const h = rabbitHoles[i];
    if (h.x > cLeft - 100 && h.x < cLeft + cWidth + 100 &&
        h.y > cTop - 100 && h.y < cTop + cHeight + 100) {
      const hx = h.x - cLeft, hy = h.y - cTop;
      const r = h.r || 18;
      const sdH = Math.abs(Math.floor(h.x * 0.37 + h.y * 0.71));

      ctx.save();
      ctx.translate(hx, hy);

      // Sombra e terra cavada na frente da toca
      ctx.fillStyle = "rgba(0, 0, 0, 0.20)";
      ctx.beginPath(); ctx.ellipse(2, 6, r * 1.48, r * 0.96, 0, 0, Math.PI * 2); ctx.fill();

      // Monte de terra arqueado atrás da entrada
      ctx.fillStyle = "#795548";
      ctx.strokeStyle = "#4e342e";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 1, r * 1.38, r * 0.90, 0, Math.PI * 0.92, Math.PI * 2.08);
      ctx.quadraticCurveTo(0, r * 0.92, -r * 1.34, r * 0.22);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Borda de terra mais clara no topo do morrinho
      ctx.fillStyle = "#8d6e63";
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.34, r * 0.92, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Túnel escuro escavado
      ctx.fillStyle = "#18100c";
      ctx.strokeStyle = "#3e2723";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 3.5, r * 0.88, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // Sombra interna profunda
      ctx.fillStyle = "#0b0705";
      ctx.beginPath();
      ctx.ellipse(0, 2.5, r * 0.68, r * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();

      if (h.occupied) {
        // Coelho escondido espiando com orelhinhas e olhinhos brilhando no escuro
        ctx.fillStyle = "#6d4c41";
        ctx.beginPath();
        ctx.ellipse(-3.5, 1.5, 2.3, 4.4, -0.25, 0, Math.PI * 2);
        ctx.ellipse(3.5, 1.5, 2.3, 4.4, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffe082";
        ctx.beginPath();
        ctx.arc(-3.5, 4.2, 1.4, 0, Math.PI * 2);
        ctx.arc(3.5, 4.2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pedrinhas, torrões e tufinhos de grama na beira
      ctx.fillStyle = "#9e9e9e";
      ctx.strokeStyle = "#546e7a";
      ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const ang = (sdH % 5) * 0.4 + k * 1.55;
        const px = Math.cos(ang) * r * 1.18, py = 3 + Math.sin(ang) * r * 0.72;
        ctx.beginPath(); ctx.ellipse(px, py, 2.8, 1.9, ang, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = "#2e7d32";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      desenharTufinhoToca(-r * 1.05, -2);
      desenharTufinhoToca(r * 1.02, -3);

      const maxHp = h.maxHp || 800;
      const batida = Boolean(h._hitUntil && now < h._hitUntil);
      if (h.hp !== undefined && (batida || h.hp < maxHp * 0.40)) {
        const bw = 34, bh = 4;
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(-bw / 2, -r - 12, bw, bh);
        ctx.fillStyle = h.hp < maxHp * 0.25 ? "#e67e22" : "#a1887f";
        ctx.fillRect(-bw / 2, -r - 12, Math.max(0, (h.hp / maxHp) * bw), bh);
      }
      ctx.restore();
    }
  }
}

export function desenharNinhos(naArvore, cLeft, cTop, cWidth, cHeight) {
  for (let i = 0; i < birdNests.length; i++) {
    if (Boolean(birdNests[i].onTree) === naArvore) {
      desenharNinhoItem(birdNests[i], cLeft, cTop, cWidth, cHeight);
    }
  }
}
