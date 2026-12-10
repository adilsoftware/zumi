// 🎨 HUD do computador: botões do topo, status e minimapa
import { criarCanvas } from './utils.js';
import { ctx, isMobile, state } from '../state.js';
import { desenharHUDBarras, desenharHUDRecursos } from './hudStatus.js';
import { desenharMinimapa } from './minimapa.js';
import { mouse } from '../../ui/input.js';
import { player } from '../../entities/player.js';

function criarBotaoHUD(w, h, cor, tipo) {
  const cv = criarCanvas(w * 2, h * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);

  // Fundo escuro translúcido em degradê
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(32,40,54,0.92)");
  grad.addColorStop(1, "rgba(12,15,22,0.94)");
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, 10); g.fill();

  g.save();
  g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, 10); g.clip();
  // Faixa colorida lateral esquerda + brilho suave embaixo
  g.fillStyle = cor;
  g.fillRect(0.5, 6, 3.5, h - 12);
  const brilho = g.createLinearGradient(0, h * 0.45, 0, h);
  brilho.addColorStop(0, "rgba(255,255,255,0)");
  brilho.addColorStop(1, cor.replace("1)", "0.18)"));
  g.fillStyle = brilho; g.fillRect(0, 0, w, h);
  g.restore();

  g.strokeStyle = "rgba(255,255,255,0.16)"; g.lineWidth = 1.2;
  g.beginPath(); g.roundRect(0.6, 0.6, w - 1.2, h - 1.2, 10); g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(10, 1.8); g.lineTo(w - 10, 1.8); g.stroke();

  // Ícone vetorial nítido (sem emoji serrilhado)
  const ix = 18, iy = h / 2;
  g.fillStyle = cor.replace("1)", "0.16)");
  g.beginPath(); g.arc(ix, iy, 10, 0, Math.PI * 2); g.fill();
  if (tipo === "cfg") {
    g.save();
    g.translate(ix, iy);
    g.strokeStyle = "#2ecc71";
    g.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k;
      g.beginPath();
      g.moveTo(Math.cos(a) * 4.2, Math.sin(a) * 4.2);
      g.lineTo(Math.cos(a) * 6.8, Math.sin(a) * 6.8);
      g.stroke();
    }
    g.fillStyle = "#16202e";
    g.beginPath(); g.arc(0, 0, 4.4, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = "#2ecc71";
    g.beginPath(); g.arc(0, 0, 1.7, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (tipo === "cla") {
    g.save();
    g.translate(ix, iy);
    g.fillStyle = "rgba(52,152,219,0.28)";
    g.strokeStyle = "#5dade2";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, -6.5); g.lineTo(5.8, -4.2); g.lineTo(5.8, 0.5);
    g.quadraticCurveTo(5.8, 5.2, 0, 7.2);
    g.quadraticCurveTo(-5.8, 5.2, -5.8, 0.5);
    g.lineTo(-5.8, -4.2); g.closePath();
    g.fill(); g.stroke();
    g.restore();
  }
  return cv;
}
const botaoConfigCanvas = criarBotaoHUD(160, 40, "rgba(46, 204, 113, 1)", "cfg");
const botaoClaCanvas = criarBotaoHUD(95, 40, "rgba(52, 152, 219, 1)", "cla");

export function desenharHUDPC(now, cLeft, cTop, cWidth, cHeight) {
  // 11. HUD PC
  if (state.isGameStarted && !player.dead && !isMobile) {
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    if (!state.craftingOpen && !state.inventoryOpen) {
      ctx.save();
      const hoverCfg = mouse.x >= 20 && mouse.x <= 180 && mouse.y >= 25 && mouse.y <= 65;
      const hoverCla = mouse.x >= 190 && mouse.x <= 285 && mouse.y >= 25 && mouse.y <= 65;

      // Botão Configuração
      ctx.drawImage(botaoConfigCanvas, 20, 25, 160, 40);
      if (hoverCfg) {
        ctx.strokeStyle = "rgba(46, 204, 113, 0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(20.8, 25.8, 158.4, 38.4, 10); ctx.stroke();
      }
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#eef3f7"; ctx.font = "bold 11px 'Segoe UI', Arial";
      ctx.fillText("CONFIGURAÇÃO", 56, 45.5);

      // Botão Clã + pílula [K]
      ctx.drawImage(botaoClaCanvas, 190, 25, 95, 40);
      if (hoverCla) {
        ctx.strokeStyle = "rgba(93, 173, 226, 0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(190.8, 25.8, 93.4, 38.4, 10); ctx.stroke();
      }
      ctx.fillStyle = "#eef3f7"; ctx.font = "bold 11.5px 'Segoe UI', Arial";
      ctx.fillText("CLÃ", 223, 45.5);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(256, 36, 21, 18, 5); ctx.fill(); ctx.stroke();
      ctx.textAlign = "center"; ctx.fillStyle = "#9fd6ff"; ctx.font = "bold 10px 'Segoe UI', Arial";
      ctx.fillText("K", 266.5, 45.5);

      ctx.restore();
    }

    const sPX = player.x - cLeft;
    const sPY = player.y - cTop;
    ctx.save();
    if (sPX < 240 && sPY < 270) {
      ctx.globalAlpha = 0.25;
    }

    desenharHUDRecursos(now);
    desenharHUDBarras(now);
    ctx.restore();
    desenharMinimapa(sPX, sPY, cWidth);
    ctx.restore();
  }
}
