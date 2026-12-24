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
import { criarCanvas, desenharBarraVida } from './utils.js';
import { drawPlayer, player } from '../../entities/player.js';
import { t } from '../../lang/i18n.js';

const depthSortList = [];
export const visibleCampfires = [];
const _cmpY = (a, b) => a.y - b.y;
const _resCellCache = new Map();
const _bushCellCache = new Map();
let _resGridRef = null, _resGridSize = -1;
let _bushGridRef = null, _bushGridSize = -1;

function obterCelulaGrid(grid, cache, cx, cy) {
  const k = (cx + 2048) * 4096 + (cy + 2048);
  let cell = cache.get(k);
  if (cell === undefined) {
    cell = grid.get(cx + "," + cy) || null;
    cache.set(k, cell);
  }
  return cell;
}
const TIPOS_ORDENADOS = new Set([
  "tree", "palm", "campfire", "campfire_coal",
  "wall_wood", "gate_wood", "cabin", "bed", "chest", "gravestone"
]);

// Códigos numéricos (comparação de inteiro é mais barata que string no loop de desenho)
const DS_ARBUSTO = 1, DS_RECURSO = 2, DS_DROP = 3, DS_PLAYER = 4, DS_OUTRO = 5,
  DS_ZUMBI = 6, DS_ANIMAL = 7, DS_ONCA = 8, DS_LOBO = 9, DS_POCAO = 10;

// --- Nome do jogador local: strokeText + fillText por frame é caro, então vira sprite cacheado ---
const NOME_ESC = 2; // desenha em 2x para ficar nítido em telas de alta densidade
const NOME_ALTURA = 24;
const NOME_BASE_Y = 17;
let _medidor = null;
let _nomeSprite = null, _nomeSpriteTxt = null, _nomeSpriteW = 0;

function spriteNome(txt) {
  if (_nomeSprite && _nomeSpriteTxt === txt) return _nomeSprite;
  if (!_medidor) _medidor = criarCanvas(1, 1).getContext('2d');
  _medidor.font = "bold 13px Arial";
  const w = Math.ceil(_medidor.measureText(txt).width) + 10;
  const c = criarCanvas(w * NOME_ESC, NOME_ALTURA * NOME_ESC);
  const g = c.getContext('2d');
  g.scale(NOME_ESC, NOME_ESC);
  g.font = "bold 13px Arial";
  g.textAlign = "center";
  g.lineJoin = "round";
  g.lineWidth = 3;
  g.strokeStyle = "rgba(0, 0, 0, 0.75)";
  g.fillStyle = "#ffffff";
  g.strokeText(txt, w / 2, NOME_BASE_Y);
  g.fillText(txt, w / 2, NOME_BASE_Y);
  _nomeSprite = c;
  _nomeSpriteTxt = txt;
  _nomeSpriteW = w;
  return c;
}

function processarRecursoCena(res, cLeft, cTop, cRight, cBottom, isNight, now) {
  if (!res.alive) return;
  const rType = res.type;
  const fogueira = rType === "campfire" || rType === "campfire_coal";
  const rx = res.x, ry = res.y;

  if (isNight && fogueira &&
      rx > cLeft - 760 && rx < cRight + 760 &&
      ry > cTop - 760 && ry < cBottom + 760) {
    visibleCampfires.push(res);
  }

  const margem = fogueira ? 250 : 120;
  if (rx < cLeft - margem || rx > cRight + margem ||
      ry < cTop - margem || ry > cBottom + margem) return;

  if (rType === "stick") {
    desenharGraveto(res, cLeft, cTop);
  } else if (rType === "base_marker") {
    ctx.save();
    ctx.translate(rx - cLeft, ry - cTop);
    desenharMarcadorBase(ctx, res.color);
    desenharBarraVida(ctx, -40, 34, 5, res.hp, res.maxHp || 100, "#2ecc71");
    ctx.restore();
  } else if (rType === "dropped_item" && res.item) {
    res._ds = DS_DROP;
    depthSortList.push(res);
  } else if (rType === "loot_bag") {
    desenharSacolaLoot(res, cLeft, cTop);
  } else if (rType === "plantacao") {
    desenharPlantacao(res, now, cLeft, cTop);
  } else if (TIPOS_ORDENADOS.has(rType)) {
    res._ds = DS_RECURSO;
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
    if (player._ntName !== player.name || player._ntTag !== player.clanTag) {
      player._ntName = player.name;
      player._ntTag = player.clanTag;
      player._nomeTag = nomeComTag(player.name, player.clanTag);
    }
    const spr = spriteNome(player._nomeTag);
    ctx.drawImage(spr, px - _nomeSpriteW / 2, py - 34 - NOME_BASE_Y, _nomeSpriteW, NOME_ALTURA);
    if (player.chatTimer > 0 && (player.chatRadioCode || player.chatText)) {
      const balaoTxt = player.chatRadioCode ? t("ui.radio.actions." + player.chatRadioCode) : player.chatText;
      desenharBalaoFala(ctx, px, py - 50, balaoTxt);
    }
  }
}

// Adiciona à lista de profundidade as entidades de um array que estejam na tela (margem m)
function coletarVisiveis(lista, ds, vivo, cLeft, cTop, cRight, cBottom, m) {
  const x0 = cLeft - m, x1 = cRight + m, y0 = cTop - m, y1 = cBottom + m;
  for (let i = 0; i < lista.length; i++) {
    const e = lista[i];
    if (vivo === 1 && !e.alive) continue;
    if (vivo === 2 && !e.active) continue;
    if (vivo === 3 && (!e.alive || e.isInHole)) continue;
    if (e.x > x0 && e.x < x1 && e.y > y0 && e.y < y1) {
      e._ds = ds;
      depthSortList.push(e);
    }
  }
}

export function desenharCena(now, cLeft, cTop, cWidth, cHeight) {
  // 5. PASSADA ÚNICA EM state.resources:
  depthSortList.length = 0;
  visibleCampfires.length = 0;

  const cRight = cLeft + cWidth;
  const cBottom = cTop + cHeight;
  const viewMargin = 120;
  const minX = cLeft - viewMargin;
  const maxX = cRight + viewMargin;
  const minY = cTop - viewMargin;
  const maxY = cBottom + viewMargin;
  const isNight = !state.isDay;

  if (state.mapResGrid && state.mapResGrid.size > 0 && state._staticResCount !== undefined) {
    if (_resGridRef !== state.mapResGrid || _resGridSize !== state.mapResGrid.size) {
      _resGridRef = state.mapResGrid;
      _resGridSize = state.mapResGrid.size;
      _resCellCache.clear();
    }
    const rx0 = Math.floor(minX / 500), rx1 = Math.floor(maxX / 500);
    const ry0 = Math.floor(minY / 500), ry1 = Math.floor(maxY / 500);
    for (let cx = rx0; cx <= rx1; cx++) {
      for (let cy = ry0; cy <= ry1; cy++) {
        const cell = obterCelulaGrid(state.mapResGrid, _resCellCache, cx, cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) processarRecursoCena(cell[k], cLeft, cTop, cRight, cBottom, isNight, now);
      }
    }
    const recursos = state.resources;
    for (let i = state._staticResCount; i < recursos.length; i++) {
      processarRecursoCena(recursos[i], cLeft, cTop, cRight, cBottom, isNight, now);
    }
  } else {
    const recursos = state.resources;
    for (let i = 0; i < recursos.length; i++) processarRecursoCena(recursos[i], cLeft, cTop, cRight, cBottom, isNight, now);
  }

  // 6. POPULA E ORDENA O depthSortList POR Y (Árvores, Arbustos, Estruturas, Jogadores, Zumbis, Coelhos, Onças)
  if (state.bushGrid && state.bushGrid.size > 0) {
    if (_bushGridRef !== state.bushGrid || _bushGridSize !== state.bushGrid.size) {
      _bushGridRef = state.bushGrid;
      _bushGridSize = state.bushGrid.size;
      _bushCellCache.clear();
    }
    const bx0 = Math.floor(minX / 500), bx1 = Math.floor(maxX / 500);
    const by0 = Math.floor(minY / 500), by1 = Math.floor(maxY / 500);
    for (let cx = bx0; cx <= bx1; cx++) {
      for (let cy = by0; cy <= by1; cy++) {
        const cell = obterCelulaGrid(state.bushGrid, _bushCellCache, cx, cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) {
          const b = cell[k];
          if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
            b._ds = DS_ARBUSTO; depthSortList.push(b);
          }
        }
      }
    }
  } else {
    for (let i = 0; i < bushes.length; i++) {
      const b = bushes[i];
      if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
        b._ds = DS_ARBUSTO; depthSortList.push(b);
      }
    }
  }
  if (state.isGameStarted) {
    player._ds = DS_PLAYER;
    depthSortList.push(player);
  }

  for (const id in otherPlayers) {
    const op = otherPlayers[id];
    if (!op || op.dead || op.hidden) continue;
    if (op.x > minX && op.x < maxX && op.y > minY && op.y < maxY) {
      op._ds = DS_OUTRO;
      depthSortList.push(op);
    }
  }

  coletarVisiveis(state.zombies, DS_ZUMBI, 2, cLeft, cTop, cRight, cBottom, 180);
  coletarVisiveis(state.animals, DS_ANIMAL, 3, cLeft, cTop, cRight, cBottom, 160);
  coletarVisiveis(jaguars, DS_ONCA, 1, cLeft, cTop, cRight, cBottom, 150);
  coletarVisiveis(state.wolves, DS_LOBO, 1, cLeft, cTop, cRight, cBottom, 120);
  if (state.pocoes) coletarVisiveis(state.pocoes, DS_POCAO, 0, cLeft, cTop, cRight, cBottom, 120);

  depthSortList.sort(_cmpY);
  for (let i = 0; i < depthSortList.length; i++) {
    const obj = depthSortList[i];
    switch (obj._ds) {
      case DS_ARBUSTO: desenharArbusto(obj, now, cLeft, cTop); break;
      case DS_RECURSO: desenharRecursoOrdenado(obj, now, cLeft, cTop); break;
      case DS_DROP: desenharItemSolto(obj, now, cLeft, cTop); break;
      case DS_PLAYER: desenharJogadorLocal(cLeft, cTop); break;
      case DS_OUTRO: desenharOutroJogador(ctx, cLeft, cTop, obj); break;
      case DS_ZUMBI: desenharZumbi(obj.x - cLeft, obj.y - cTop, obj, now); break;
      case DS_ANIMAL: desenharCoelho(obj.x - cLeft, obj.y - cTop, obj, now); break;
      case DS_ONCA: desenharOnca(obj.x - cLeft, obj.y - cTop, obj, now); break;
      case DS_LOBO: desenharLobo(obj.x - cLeft, obj.y - cTop, obj, now); break;
      case DS_POCAO: desenharPocao(obj.x - cLeft, obj.y - cTop, obj, now); break;
    }
  }
}
