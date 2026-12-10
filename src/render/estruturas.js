// 🎨 Fogueiras, cercas, portões, cabanas, camas, baús e lápides
import { ctx, isLowPerf, isMobile, state } from '../state.js';
import { desenharArvore, desenharPalmeira } from './vegetacao.js';
import { desenharBau, desenharCabana, desenharCama, desenharCercaCorpo, desenharFogueiraTroncos, desenharLapide, desenharPortaoCorpo } from '../../ui/drawings.js';
import { desenharGotaChama, desenharSombraSuave, emberSprite, flickerFogo, smokeSprite, warmGlowCanvas } from './sprites.js';
import { player } from '../../entities/player.js';
import { podeAtravessarPortao } from '../../net/multiplayer.js';
import { rndSeed } from './utils.js';

function desenharFogueira(rx, ry, res, now) {
  const ehCarvao = res.type === "campfire_coal";
  const escF = ehCarvao ? 1.25 : 1.0;
  desenharSombraSuave(rx + 4, ry + 8, 74 * escF, 28 * escF, 0.7);

  ctx.save();
  ctx.translate(rx, ry);
  desenharFogueiraTroncos(ctx, ehCarvao);
  ctx.restore();

  const pulo = 3.5 + Math.sin(now * 0.018 + res.x) * 2.2 + Math.cos(now * 0.031 + res.y) * 1.3;
  const bal = Math.sin(now * 0.006 + res.x) * 3 + Math.sin(now * 0.013 + res.y) * 1.5;

  const aHalo = ctx.globalAlpha;
  ctx.globalAlpha = aHalo * (state.isDay ? 0.35 : (ehCarvao ? 0.75 : 0.6)) * flickerFogo(now, res.x, res.y);
  const haloSz = 92 * escF;
  ctx.drawImage(warmGlowCanvas, rx - haloSz / 2, ry - haloSz / 2, haloSz, haloSz);
  ctx.globalAlpha = aHalo;

  desenharGotaChama(rx, ry + 2, (15 + pulo * 0.5) * escF, (30 + pulo * 2.4) * escF, bal, "#e65100");
  desenharGotaChama(rx + bal * 0.2, ry + 2, (11 + pulo * 0.4) * escF, (24 + pulo * 1.9) * escF, bal * 0.8, "#ff9800");
  desenharGotaChama(rx + bal * 0.3, ry + 2, (6.5 + pulo * 0.25) * escF, (15 + pulo * 1.2) * escF, bal * 0.6, ehCarvao ? "#fff9c4" : "#ffe082");

  if (!state.isDay) {
    // Brasas redondas subindo e sumindo (fade), cada uma com seu ciclo
    const n = isLowPerf ? 4 : 8;
    const aOld = ctx.globalAlpha;
    for (let j = 0; j < n; j++) {
      const ciclo = 1400 + (j % 3) * 350;
      const t = ((now + j * 437 + res.x * 3) % ciclo) / ciclo;
      const sd = rndSeed(res.x * 0.01 + j * 7.1);
      const bx = rx + (sd - 0.5) * 20 + Math.sin(t * 6 + j) * (6 + t * 10);
      const by = ry - 10 - t * (46 + sd * 30);
      const sz = (3.4 - 2.4 * t) * (0.7 + sd * 0.6) * 2.4;
      ctx.globalAlpha = aOld * Math.pow(1 - t, 1.4);
      ctx.drawImage(emberSprite, bx - sz, by - sz, sz * 2, sz * 2);
    }
    ctx.globalAlpha = aOld;
  } else if (!isLowPerf) {
    // De dia: fios de fumaça cinza subindo devagar
    const aOld = ctx.globalAlpha;
    for (let k = 0; k < 3; k++) {
      const t = ((now * 0.00028 + k / 3 + res.x * 0.001) % 1);
      const sz = 12 + t * 26;
      ctx.globalAlpha = aOld * (1 - t) * 0.5;
      ctx.drawImage(smokeSprite, rx + Math.sin(t * 5 + k) * 8 + t * 6 - sz / 2, ry - 30 - t * 58 - sz / 2, sz, sz);
    }
    ctx.globalAlpha = aOld;
  }

  const maxHp = res.maxHp || 420;
  if (res.hp < maxHp) {
    const barW = 34, barH = 5;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(rx - barW / 2, ry - 32, barW, barH);
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(rx - barW / 2, ry - 32, (res.hp / maxHp) * barW, barH);
  }
}

function desenharCerca(rx, ry, res) {
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(res.angle || 0);

  desenharCercaCorpo(ctx, res.maxHp ? Math.max(0, 1 - res.hp / res.maxHp) : 0);

  if (res.hp < res.maxHp) {
    ctx.rotate(-(res.angle || 0));
    const barW = 34, barH = 5;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(-barW / 2, -35, barW, barH);
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-barW / 2, -35, (res.hp / res.maxHp) * barW, barH);
  }
  ctx.restore();
}

function desenharPortao(rx, ry, res) {
  const aberto = podeAtravessarPortao(res) && Math.hypot(player.x - res.x, player.y - res.y) < 80;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(res.angle || 0);

  desenharPortaoCorpo(ctx, aberto);

  if (res.hp < res.maxHp) {
    ctx.rotate(-(res.angle || 0));
    const barW = 34, barH = 5;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(-barW / 2, -30, barW, barH);
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-barW / 2, -30, (res.hp / res.maxHp) * barW, barH);
  }
  ctx.restore();
}

export function desenharRecursoOrdenado(obj, now, cLeft, cTop) {
      const rx = obj.x - cLeft;
      const ry = obj.y - cTop;
      const rType = obj.type;

      // sombras suaves das estruturas (árvore, palmeira e fogueira cuidam das próprias)
      if (rType === "wall_wood") {
        const horiz = Math.abs(Math.sin(obj.angle || 0)) < 0.1;
        if (horiz) desenharSombraSuave(rx + 4, ry + 14, 58, 16, 0.75);
        else desenharSombraSuave(rx + 6, ry + 4, 22, 56, 0.75);
      }
      else if (rType === "gate_wood") desenharSombraSuave(rx + 6, ry + 12, 62, 16, 0.75);
      else if (rType === "cabin") desenharSombraSuave(rx + 10, ry + 30, 132, 46, 0.85);
      else if (rType === "bed") desenharSombraSuave(rx + 4, ry + 16, 72, 26, 0.8);
      else if (rType === "chest") desenharSombraSuave(rx + 3, ry + 13, 48, 17, 0.8);

      if (rType === "tree") {
        desenharArvore(rx, ry, obj, now);
      } else if (rType === "palm") {
        desenharPalmeira(rx, ry, obj, now);
      } else if (rType === "campfire" || rType === "campfire_coal") {
        desenharFogueira(rx, ry, obj, now);
      } else if (rType === "wall_wood") {
        desenharCerca(rx, ry, obj);
      } else if (rType === "gate_wood") {
        desenharPortao(rx, ry, obj);
      } else if (rType === "cabin" || rType === "bed") {
        ctx.save();
        ctx.translate(rx, ry);
        if (rType === "cabin") desenharCabana(ctx);
        else desenharCama(ctx);

        if (obj.hp < obj.maxHp) {
          const barW = 44, barH = 5, barY = (rType === "cabin") ? -78 : -40;
          ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
          ctx.fillRect(-barW / 2, barY, barW, barH);
          ctx.fillStyle = "#2ecc71";
          ctx.fillRect(-barW / 2, barY, (obj.hp / obj.maxHp) * barW, barH);
        }
        ctx.restore();
      } else if (rType === "chest") {
        ctx.save();
        ctx.translate(rx, ry);
        desenharBau(ctx);

        if (obj.hp < obj.maxHp) {
          const barW = 44, barH = 5, barY = -34;
          ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
          ctx.fillRect(-barW / 2, barY, barW, barH);
          ctx.fillStyle = "#2ecc71";
          ctx.fillRect(-barW / 2, barY, (obj.hp / obj.maxHp) * barW, barH);
        }

        if (!state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - obj.x, player.y - obj.y) < 105) {
          const txt = state.gpState ? "APERTE Y/△ · ABRIR" : (isMobile ? "TOQUE P/ ABRIR" : "CLIQUE P/ ABRIR");
          ctx.font = "bold 11px Arial";
          const tw = ctx.measureText(txt).width + 12;
          ctx.fillStyle = "rgba(0,0,0,0.72)";
          ctx.beginPath(); ctx.roundRect(-tw / 2, -52, tw, 17, 6); ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(txt, 0, -43.5);
          ctx.textBaseline = "alphabetic";
        }
        ctx.restore();
      } else if (rType === "gravestone") {
        ctx.save();
        ctx.translate(rx, ry);
        desenharSombraSuave(2, 13, 38, 14, 0.7);
        desenharLapide(ctx);
        if (obj.ownerName) {
          ctx.fillStyle = "#ecf0f1";
          ctx.strokeStyle = "rgba(0,0,0,0.8)";
          ctx.lineWidth = 3;
          ctx.font = "bold 11px Arial";
          ctx.textAlign = "center";
          ctx.strokeText(obj.ownerName, 0, -28);
          ctx.fillText(obj.ownerName, 0, -28);
        }
        if (obj.hasLoot && !state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - obj.x, player.y - obj.y) < 110) {
          const txt = state.gpState ? "APERTE Y/△ · PEGAR ITENS" : (isMobile ? "TOQUE P/ PEGAR ITENS" : "CLIQUE P/ PEGAR ITENS");
          ctx.font = "bold 11px Arial";
          const tw = ctx.measureText(txt).width + 14;
          ctx.fillStyle = "rgba(0,0,0,0.78)";
          ctx.beginPath(); ctx.roundRect(-tw / 2, -54, tw, 18, 6); ctx.fill();
          ctx.strokeStyle = "rgba(241,196,15,0.65)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = "#f1c40f";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(txt, 0, -45);
          ctx.textBaseline = "alphabetic";
        }
        ctx.restore();
      }
}
