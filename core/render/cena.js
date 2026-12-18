// 🎨 Recursos do mapa e entidades ordenados por profundidade (eixo Y)
import { bushes, ctx, jaguars, state } from '../state.js';
import { desenharArbusto, desenharGraveto, desenharPlantacao } from './vegetacao.js';
import { desenharBalaoFala, desenharOutroJogador, nomeComTag, otherPlayers } from '../../net/multiplayer.js';
import { desenharCoelho } from './animais.js';
import { desenharItemSolto, desenharSacolaLoot } from './itens.js';
import { desenharLobo, desenharOnca } from './predadores.js';
import { desenharMarcadorBase } from '../../ui/drawings.js';
import { desenharRecursoOrdenado } from './estruturas.js';
import { desenharPocao, desenharZumbi } from './zumbis.js';
import { desenharBarraVida } from './utils.js';
import { drawPlayer, player } from '../../entities/player.js';
import { t } from '../../lang/i18n.js';

const depthSortList = [];
export const visibleCampfires = [];
const _cmpY = (a, b) => a.y - b.y;
const TIPOS_ORDENADOS = new Set([
  "tree", "palm", "campfire", "campfire_coal",
  "wall_wood", "gate_wood", "cabin", "bed", "chest", "gravestone"
]);

function processarRecursoCena(res, now, cLeft, cTop, cWidth, cHeight, isNight) {
  if (!res.alive) return;
  const rType = res.type;

  if (isNight && (rType === "campfire" || rType === "campfire_coal") &&
      res.x > cLeft - 760 && res.x < cLeft + cWidth + 760 &&
      res.y > cTop - 760 && res.y < cTop + cHeight + 760) {
    visibleCampfires.push(res);
  }

  const margem = (rType === "campfire" || rType === "campfire_coal") ? 250 : 120;
  if (res.x < cLeft - margem || res.x > cLeft + cWidth + margem ||
      res.y < cTop - margem || res.y > cTop + cHeight + margem) return;

  if (rType === "stick") {
    desenharGraveto(res, cLeft, cTop);
  } else if (rType === "base_marker") {
    ctx.save();
    ctx.translate(res.x - cLeft, res.y - cTop);
    desenharMarcadorBase(ctx, res.color);
    desenharBarraVida(ctx, -40, 34, 5, res.hp, res.maxHp || 100, "#2ecc71");
    ctx.restore();
  } else if (rType === "dropped_item" && res.item) {
    res._ds = 'drop';
    depthSortList.push(res);
  } else if (rType === "loot_bag") {
    desenharSacolaLoot(res, cLeft, cTop);
  } else if (rType === "plantacao") {
    desenharPlantacao(res, now, cLeft, cTop);
  } else if (TIPOS_ORDENADOS.has(rType)) {
    res._ds = 'res';
    depthSortList.push(res);
  }
}

function desenharJogadorLocal(cLeft, cTop) {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      if (!player.dead) {
        drawPlayer(ctx, px, py, player.angle, player.hidden);
      }
      if (player.chatTimer > 0) player.chatTimer -= Math.min(state.dt || 0, 4);
      if (state.isGameStarted && !player.dead && !player.hidden) {
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
        ctx.lineWidth = 3;
        ctx.font = "bold 13px Arial";
        ctx.textAlign = "center";
        if (player._ntName !== player.name || player._ntTag !== player.clanTag) {
          player._ntName = player.name;
          player._ntTag = player.clanTag;
          player._nomeTag = nomeComTag(player.name, player.clanTag);
        }
        ctx.strokeText(player._nomeTag, px, py - 34);
        ctx.fillText(player._nomeTag, px, py - 34);
        ctx.restore();
        if (player.chatTimer > 0 && (player.chatRadioCode || player.chatText)) {
          const balaoTxt = player.chatRadioCode ? t("ui.radio.actions." + player.chatRadioCode) : player.chatText;
          desenharBalaoFala(ctx, px, py - 50, balaoTxt);
        }
      }
}

export function desenharCena(now, cLeft, cTop, cWidth, cHeight) {
  // 5. PASSADA ÚNICA EM state.resources:
depthSortList.length = 0;
  visibleCampfires.length = 0;

  const viewMargin = 120;
  const minX = cLeft - viewMargin;
  const maxX = cLeft + cWidth + viewMargin;
  const minY = cTop - viewMargin;
  const maxY = cTop + cHeight + viewMargin;
  const isNight = !state.isDay;

  if (state.mapResGrid && state.mapResGrid.size > 0 && state._staticResCount !== undefined) {
    const rx0 = Math.floor(minX / 500), rx1 = Math.floor(maxX / 500);
    const ry0 = Math.floor(minY / 500), ry1 = Math.floor(maxY / 500);
    for (let cx = rx0; cx <= rx1; cx++) {
      for (let cy = ry0; cy <= ry1; cy++) {
        const cell = state.mapResGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) processarRecursoCena(cell[k], now, cLeft, cTop, cWidth, cHeight, isNight);
      }
    }
    for (let i = state._staticResCount; i < state.resources.length; i++) {
      processarRecursoCena(state.resources[i], now, cLeft, cTop, cWidth, cHeight, isNight);
    }
  } else {
    for (let i = 0; i < state.resources.length; i++) processarRecursoCena(state.resources[i], now, cLeft, cTop, cWidth, cHeight, isNight);
  }

  // 6. POPULA E ORDENA O depthSortList POR Y (Árvores, Arbustos, Estruturas, Jogadores, Zumbis, Coelhos, Onças)
  if (state.bushGrid && state.bushGrid.size > 0) {
    const bx0 = Math.floor(minX / 500), bx1 = Math.floor(maxX / 500);
    const by0 = Math.floor(minY / 500), by1 = Math.floor(maxY / 500);
    for (let cx = bx0; cx <= bx1; cx++) {
      for (let cy = by0; cy <= by1; cy++) {
        const cell = state.bushGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) {
          const b = cell[k];
          if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
            b._ds = 'b'; depthSortList.push(b);
          }
        }
      }
    }
  } else {
    for (let i = 0; i < bushes.length; i++) {
      const b = bushes[i];
      if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
        b._ds = 'b'; depthSortList.push(b);
      }
    }
  }
  if (state.isGameStarted) {
    player._ds = 'p';
    depthSortList.push(player);
  }

  for (const id in otherPlayers) {
    const op = otherPlayers[id];
    if (!op || op.dead || op.hidden) continue;
    if (op.x > minX && op.x < maxX && op.y > minY && op.y < maxY) {
      op._ds = 'op';
      depthSortList.push(op);
    }
  }

  for (let i = 0; i < state.zombies.length; i++) {
    const z = state.zombies[i];
    if (!z.active) continue;
    if (z.x > cLeft - 180 && z.x < cLeft + cWidth + 180 &&
        z.y > cTop - 180 && z.y < cTop + cHeight + 180) {
      z._ds = 'z';
      depthSortList.push(z);
    }
  }

  for (let i = 0; i < state.animals.length; i++) {
    const a = state.animals[i];
    if (!a.alive || a.isInHole) continue;
    if (a.x > cLeft - 160 && a.x < cLeft + cWidth + 160 &&
        a.y > cTop - 160 && a.y < cTop + cHeight + 160) {
      a._ds = 'a';
      depthSortList.push(a);
    }
  }

  for (let i = 0; i < jaguars.length; i++) {
    const j = jaguars[i];
    if (!j.alive) continue;
    if (j.x > cLeft - 150 && j.x < cLeft + cWidth + 150 &&
        j.y > cTop - 150 && j.y < cTop + cHeight + 150) {
      j._ds = 'j';
      depthSortList.push(j);
    }
  }

  for (let i = 0; i < state.wolves.length; i++) {
    const w = state.wolves[i];
    if (!w.alive) continue;
    if (w.x > cLeft - 120 && w.x < cLeft + cWidth + 120 &&
        w.y > cTop - 120 && w.y < cTop + cHeight + 120) {
      w._ds = 'w';
      depthSortList.push(w);
    }
  }

  if (state.pocoes) {
    for (let i = 0; i < state.pocoes.length; i++) {
      const pc = state.pocoes[i];
      if (pc.x > cLeft - 120 && pc.x < cLeft + cWidth + 120 &&
          pc.y > cTop - 120 && pc.y < cTop + cHeight + 120) {
        pc._ds = 'pc';
        depthSortList.push(pc);
      }
    }
  }

  depthSortList.sort(_cmpY);
  for (let i = 0; i < depthSortList.length; i++) {
    const obj = depthSortList[i];
    const ds = obj._ds;

    if (ds === 'b') {
      desenharArbusto(obj, now, cLeft, cTop);
    } else if (ds === 'res') {
      desenharRecursoOrdenado(obj, now, cLeft, cTop);
    } else if (ds === 'drop') {
      desenharItemSolto(obj, now, cLeft, cTop);
    } else if (ds === 'p') {
      desenharJogadorLocal(cLeft, cTop);
    } else if (ds === 'op') {
      desenharOutroJogador(ctx, cLeft, cTop, obj);
    } else if (ds === 'z') {
      desenharZumbi(obj.x - cLeft, obj.y - cTop, obj, now);
    } else if (ds === 'a') {
      desenharCoelho(obj.x - cLeft, obj.y - cTop, obj, now);
    } else if (ds === 'j') {
      desenharOnca(obj.x - cLeft, obj.y - cTop, obj, now);
    } else if (ds === 'w') {
      desenharLobo(obj.x - cLeft, obj.y - cTop, obj, now);
    } else if (ds === 'pc') {
      desenharPocao(obj.x - cLeft, obj.y - cTop, obj, now);
    }
  }
}
