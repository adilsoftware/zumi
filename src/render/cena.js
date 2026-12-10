// 🎨 Recursos do mapa e entidades ordenados por profundidade (eixo Y)
import { bushes, ctx, jaguars, state } from '../state.js';
import { desenharArbusto, desenharGraveto, desenharPlantacao } from './vegetacao.js';
import { desenharBalaoFala, desenharOutroJogador, nomeComTag, otherPlayers } from '../../net/multiplayer.js';
import { desenharCoelho } from './animais.js';
import { desenharItemSolto, desenharSacolaLoot } from './itens.js';
import { desenharLobo, desenharOnca } from './predadores.js';
import { desenharMarcadorBase } from '../../ui/drawings.js';
import { desenharRecursoOrdenado } from './estruturas.js';
import { desenharZumbi } from './zumbis.js';
import { drawPlayer, player } from '../../entities/player.js';

const depthSortList = [];
export const visibleCampfires = [];

function desenharJogadorLocal(cLeft, cTop) {
      const px = player.x - cLeft;
      const py = player.y - cTop;
      if (!player.dead) {
        drawPlayer(ctx, px, py, player.angle, player.hidden);
      }
      if (player.chatTimer > 0) player.chatTimer -= state.dt;
      if (state.isGameStarted && !player.dead && !player.hidden) {
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
        ctx.lineWidth = 3;
        ctx.font = "bold 13px Arial";
        ctx.textAlign = "center";
        const nomeLocal = nomeComTag(player.name, player.clanTag);
        ctx.strokeText(nomeLocal, px, py - 34);
        ctx.fillText(nomeLocal, px, py - 34);
        ctx.restore();
        if (player.chatText && player.chatTimer > 0) {
          desenharBalaoFala(ctx, px, py - 50, player.chatText);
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

  const processarRecurso = (res) => {
    if (!res.alive) return;
    const rType = res.type;

    if (isNight && (rType === "campfire" || rType === "campfire_coal") &&
        res.x > cLeft - 760 && res.x < cLeft + cWidth + 760 &&
        res.y > cTop - 760 && res.y < cTop + cHeight + 760) {
      visibleCampfires.push(res);
    }

    const margem = (rType === "campfire") ? 250 : viewMargin;
    if (res.x < cLeft - margem || res.x > cLeft + cWidth + margem ||
        res.y < cTop - margem || res.y > cTop + cHeight + margem) return;

    if (rType === "stick") {
      desenharGraveto(res, cLeft, cTop);
    } else if (rType === "base_marker") {
      ctx.save();
      ctx.translate(res.x - cLeft, res.y - cTop);
      desenharMarcadorBase(ctx, res.color);
      ctx.restore();
    } else if (rType === "dropped_item" && res.item) {
      desenharItemSolto(res, now, cLeft, cTop);
    } else if (rType === "loot_bag") {
      desenharSacolaLoot(res, cLeft, cTop);
    } else if (rType === "plantacao") {
      desenharPlantacao(res, now, cLeft, cTop);
    } else if (
      rType === "tree" ||
      rType === "palm" ||
      rType === "campfire" ||
      rType === "campfire_coal" ||
      rType === "wall_wood" ||
      rType === "gate_wood" ||
      rType === "cabin" ||
      rType === "bed" ||
      rType === "chest" ||
      rType === "gravestone"
    ) {
      res._ds = 'res';
      depthSortList.push(res);
    }
  };

  if (state.mapResGrid && state.mapResGrid.size > 0 && state._staticResCount !== undefined) {
    const rx0 = Math.floor(minX / 500), rx1 = Math.floor(maxX / 500);
    const ry0 = Math.floor(minY / 500), ry1 = Math.floor(maxY / 500);
    for (let cx = rx0; cx <= rx1; cx++) {
      for (let cy = ry0; cy <= ry1; cy++) {
        const cell = state.mapResGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) processarRecurso(cell[k]);
      }
    }
    for (let i = state._staticResCount; i < state.resources.length; i++) {
      processarRecurso(state.resources[i]);
    }
  } else {
    for (let i = 0; i < state.resources.length; i++) processarRecurso(state.resources[i]);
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

  const otherList = Object.values(otherPlayers);
  for (let i = 0; i < otherList.length; i++) {
    const op = otherList[i];
    if (op.dead || op.hidden) continue;
    if (op.x > minX && op.x < maxX && op.y > minY && op.y < maxY) {
      op._ds = 'op';
      depthSortList.push(op);
    }
  }

  for (let i = 0; i < state.zombies.length; i++) {
    const z = state.zombies[i];
    if (!z.active) continue;
    if (z.x > cLeft - 100 && z.x < cLeft + cWidth + 100 &&
        z.y > cTop - 100 && z.y < cTop + cHeight + 100) {
      z._ds = 'z';
      depthSortList.push(z);
    }
  }

  for (let i = 0; i < state.animals.length; i++) {
    const a = state.animals[i];
    if (!a.alive || a.isInHole) continue;
    if (a.x > cLeft - 100 && a.x < cLeft + cWidth + 100 &&
        a.y > cTop - 100 && a.y < cTop + cHeight + 100) {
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

  depthSortList.sort((a, b) => a.y - b.y);
  for (let i = 0; i < depthSortList.length; i++) {
    const obj = depthSortList[i];
    const ds = obj._ds;

    if (ds === 'b') {
      desenharArbusto(obj, now, cLeft, cTop);
    } else if (ds === 'res') {
      desenharRecursoOrdenado(obj, now, cLeft, cTop);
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
    }
  }
}
