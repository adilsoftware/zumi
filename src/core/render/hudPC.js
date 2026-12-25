// 🎨 HUD do computador: botões do topo, status e minimapa
import { criarCanvas } from './utils.js';
import { canvas, ctx, isMobile, state } from '../state.js';
import { desenharHUDBarras, desenharHUDRecursos } from './hudStatus.js';
import { desenharMinimapa } from './minimapa.js';
import { mouse } from '../../ui/input.js';
import { player } from '../../entities/player.js';
import { getWorldZoom } from '../camera.js';
import { t, getLanguage } from '../../lang/i18n.js';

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

  // Ícone vetorial nítido (sem emoji serrilhado) + texto/atalho já pré-renderizados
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

    g.textAlign = "left"; g.textBaseline = "middle";
    g.fillStyle = "#eef3f7";
    const txtCfg = t("ui.settings.title").toUpperCase();
    let fsCfg = 11;
    do {
      g.font = "bold " + fsCfg + "px 'Segoe UI', Arial";
      fsCfg -= 0.5;
    } while (36 + g.measureText(txtCfg).width > w - 8 && fsCfg >= 7.5);
    g.fillText(txtCfg, 36, 20.5);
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

    g.textAlign = "left"; g.textBaseline = "middle";
    g.fillStyle = "#eef3f7";
    const txtCla = t("ui.hud.clan").toUpperCase();
    let fsCla = 11.5, twCla = 0;
    do {
      g.font = "bold " + fsCla + "px 'Segoe UI', Arial";
      twCla = g.measureText(txtCla).width;
      fsCla -= 0.5;
    } while (33 + twCla + 6 + 21 > w - 4 && fsCla >= 7.5);
    g.fillText(txtCla, 33, 20.5);
    const kx = Math.max(66, 33 + twCla + 6);
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.strokeStyle = "rgba(255,255,255,0.28)"; g.lineWidth = 1;
    g.beginPath(); g.roundRect(kx, 11, 21, 18, 5); g.fill(); g.stroke();
    g.textAlign = "center"; g.fillStyle = "#9fd6ff"; g.font = "bold 10px 'Segoe UI', Arial";
    g.fillText("K", kx + 10.5, 20.5);
  }
  return cv;
}

let botaoConfigCanvas = null;
let botaoClaCanvas = null;
let _btnHudLang = null;

function obterBotoesHUD() {
  const lang = getLanguage();
  if (_btnHudLang !== lang || !botaoConfigCanvas) {
    _btnHudLang = lang;
    botaoConfigCanvas = criarBotaoHUD(160, 40, "rgba(46, 204, 113, 1)", "cfg");
    botaoClaCanvas = criarBotaoHUD(95, 40, "rgba(52, 152, 219, 1)", "cla");
  }
}

let _hudRect = null, _hudRectAt = -9999, _hudRectW = 0, _hudRectH = 0;

export function desenharHUDPC(now, cLeft, cTop, cWidth, cHeight) {
  // 11. HUD PC
  if (state.isGameStarted && !player.dead && !isMobile) {
    obterBotoesHUD();
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    if (!state.craftingOpen && !state.inventoryOpen) {
      if (!_hudRect || now - _hudRectAt > 250 || _hudRectW !== cWidth || _hudRectH !== cHeight) {
        _hudRect = canvas.getBoundingClientRect();
        _hudRectAt = now;
        _hudRectW = cWidth;
        _hudRectH = cHeight;
      }
      const rect = _hudRect;
      const mx = (mouse.x - rect.left) * (rect.width > 0 ? cWidth / rect.width : 1);
      const my = (mouse.y - rect.top) * (rect.height > 0 ? cHeight / rect.height : 1);
      const hoverCfg = mx >= 20 && mx <= 180 && my >= 25 && my <= 65;
      const hoverCla = mx >= 190 && mx <= 285 && my >= 25 && my <= 65;

      ctx.drawImage(botaoConfigCanvas, 20, 25, 160, 40);
      if (hoverCfg) {
        ctx.strokeStyle = "rgba(46, 204, 113, 0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(20.8, 25.8, 158.4, 38.4, 10); ctx.stroke();
      }

      ctx.drawImage(botaoClaCanvas, 190, 25, 95, 40);
      if (hoverCla) {
        ctx.strokeStyle = "rgba(93, 173, 226, 0.9)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(190.8, 25.8, 93.4, 38.4, 10); ctx.stroke();
      }
    }

    const zoom = getWorldZoom(cWidth, cHeight);
    const sPX = (player.x - cLeft) * zoom;
    const sPY = (player.y - cTop) * zoom;
    ctx.save();
    if (sPX < 250 && sPY < 350) {
      ctx.globalAlpha = 0.25;
    }

    desenharHUDRecursos(now);
    desenharHUDBarras(now);
    ctx.restore();
    desenharMinimapa(sPX, sPY, cWidth);
    ctx.restore();
  }
}
