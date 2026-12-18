// 🎨 Fogueiras, cercas, portões, cabanas, camas, baús e lápides
import { ctx, isLowPerf, isMobile, state } from '../state.js';
import { desenharArvore, desenharPalmeira } from './vegetacao.js';
import { desenharCercaCorpo, desenharFogueiraTroncos, desenharLapide } from '../../ui/drawings.js';
import { desenharBau, desenharCabana, desenharCama, desenharPortaoCorpo } from './estruturas-desenho.js';
import { desenharChamaFogueira, desenharSombraSuave, emberSprite, flickerFogo, smokeSprite, warmGlowCanvas } from './sprites.js';
import { player } from '../../entities/player.js';
import { podeAtravessarPortao } from '../../net/multiplayer.js';
import { desenharBarraVida, rndSeed } from './utils.js';

const _tagWidthCache = new Map();
const _emUso = new Map();
const chaveDe = (res) => res.id || `${Math.round(res.x)}|${Math.round(res.y)}`;

// Chame quando OUTRO jogador abrir/usar um baú (ex.: ao receber o evento da rede)
export function sinalizarBauEmUso(res, duracaoMs = 1200) {
  if (!res) return;
  _emUso.set(chaveDe(res), Date.now() + duracaoMs);
}

// Aproxima o valor atual do alvo (0 ou 1) no próprio objeto (zero Map leak/GC)
function animarAbertura(res, alvo, now, duracaoMs) {
  if (res._abT === undefined) { res._abV = alvo; res._abT = now; return alvo; }
  const passo = Math.min(100, Math.max(0, now - res._abT)) / duracaoMs;
  res._abT = now;
  res._abV = alvo > res._abV ? Math.min(alvo, res._abV + passo) : Math.max(alvo, res._abV - passo);
  return res._abV;
}

function bauAberto(res) {
  const souEu = state.activeChest && (
    (res.id && state.activeChest.id === res.id) ||
    (state.activeChest.x === res.x && state.activeChest.y === res.y)
  );
  if (souEu) return true;
  if (res.aberto) return true;
  if (_emUso.size === 0) return false;
  const k = chaveDe(res);
  const expira = _emUso.get(k);
  if (!expira) return false;
  if (expira > Date.now()) return true;
  _emUso.delete(k);
  return false;
}

function desenharTagInteracao(y, txt, corTexto = "#ffffff", corBorda = null, pad = 12) {
  ctx.font = "bold 11px Arial";
  let tw = _tagWidthCache.get(txt);
  if (tw === undefined) {
    tw = ctx.measureText(txt).width + pad;
    _tagWidthCache.set(txt, tw);
  }
  ctx.fillStyle = corBorda ? "rgba(0,0,0,0.78)" : "rgba(0,0,0,0.72)";
  ctx.beginPath(); ctx.roundRect(-tw / 2, y, tw, corBorda ? 18 : 17, 6); ctx.fill();
  if (corBorda) {
    ctx.strokeStyle = corBorda; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.fillStyle = corTexto;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(txt, 0, y + (corBorda ? 9 : 8.5));
  ctx.textBaseline = "alphabetic";
}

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

  desenharChamaFogueira(rx, ry, pulo, bal, escF, ehCarvao);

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

  desenharBarraVida(ctx, ry - 32, 34, 5, res.hp, res.maxHp || 420, "#2ecc71", rx);
}

function desenharCerca(rx, ry, res) {
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(res.angle || 0);

  desenharCercaCorpo(ctx, res.maxHp ? Math.max(0, 1 - res.hp / res.maxHp) : 0);

  if (res.hp < res.maxHp) {
    ctx.rotate(-(res.angle || 0));
    desenharBarraVida(ctx, -35, 34, 5, res.hp, res.maxHp, "#2ecc71");
  }
  ctx.restore();
}

function desenharPortao(rx, ry, res, now) {
  const pdx = player.x - res.x, pdy = player.y - res.y;
  const perto = Math.abs(pdx) < 80 && Math.abs(pdy) < 80 && (pdx * pdx + pdy * pdy < 6400);
  const aberto = (perto && podeAtravessarPortao(res)) || Boolean(res.aberto);
  const abertura = animarAbertura(res, aberto ? 1 : 0, now, 420);
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(res.angle || 0);

  desenharPortaoCorpo(ctx, abertura);

  if (res.hp < res.maxHp) {
    ctx.rotate(-(res.angle || 0));
    desenharBarraVida(ctx, -30, 34, 5, res.hp, res.maxHp, "#2ecc71");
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
        desenharPortao(rx, ry, obj, now);
      } else if (rType === "cabin" || rType === "bed") {
        ctx.save();
        ctx.translate(rx, ry);
        if (rType === "cabin") desenharCabana(ctx, now, !state.isDay);
        else desenharCama(ctx, now);
        desenharBarraVida(ctx, (rType === "cabin") ? -78 : -40, 44, 5, obj.hp, obj.maxHp, "#2ecc71");
        ctx.restore();
      } else if (rType === "chest") {
        ctx.save();
        ctx.translate(rx, ry);
        const cdx = player.x - obj.x, cdy = player.y - obj.y;
        const perto = cdx * cdx + cdy * cdy < 11025;
        const t = animarAbertura(obj, bauAberto(obj) ? 1 : 0, now, 380);
        desenharBau(ctx, t * t * (3 - 2 * t));
        desenharBarraVida(ctx, -34, 44, 5, obj.hp, obj.maxHp, "#2ecc71");

        if (!state.inventoryOpen && !state.placingStructure) {
          if (perto) {
            const txt = state.gpState ? "APERTE Y/△ · ABRIR" : (isMobile ? "TOQUE P/ ABRIR" : "CLIQUE P/ ABRIR");
            desenharTagInteracao(-52, txt);
          }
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
        if (obj.hasLoot && !state.inventoryOpen && !state.placingStructure) {
          const ldx = player.x - obj.x, ldy = player.y - obj.y;
          if (Math.abs(ldx) < 110 && Math.abs(ldy) < 110 && ldx * ldx + ldy * ldy < 12100) {
            const txt = state.gpState ? "APERTE Y/△ · PEGAR ITENS" : (isMobile ? "TOQUE P/ PEGAR ITENS" : "CLIQUE P/ PEGAR ITENS");
            desenharTagInteracao(-54, txt, "#f1c40f", "rgba(241,196,15,0.65)", 14);
          }
        }
        ctx.restore();
      }
}
