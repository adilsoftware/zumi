// 🎮 ENTRADAS: teclado, mouse, toque (mobile) e controle (Gamepad)

import { SONS, getAudioContext, tocarSom } from '../audio/sounds.js';
import { HOTBAR_SIZE } from '../core/constants.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { isInRiver } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { canvas, gpBotoesAnteriores, isMobile, state } from '../core/state.js';
import { CONSUMIVEIS, ESTRUTURAS_BASE, alternarCasaco, calcularPosicaoEstrutura, camX, camY, cancelarPescaria, colocarEstruturaBase, corPicker, droparItemArrastado, droparItemDaMao, fecharAtaques, gastarDoInventario, pescaGame, pescaPuxar, player, resetPesca, tentarComerFruta } from '../entities/player.js';
import { getMobileHudLayout, hintSystem } from './hud.js';
import { MENU_TOGGLE_COOLDOWN, abrirPainelConfig, bauMaisProximo, checkCraftClick, fecharInventario, getCraftItemPos, getDisplayRecipes, getInvLayout, getTakeAllBtnRect, handleChestSlotClick, handleSlotMovement, pegarTudoDoBau, renascerNaCama, selecionarCorMarker, solicitarAberturaBau, tentarAbrirBau, getCraftTotalPages, transferirSlotRapido, tratarCliqueSeletorCor, tryCraft } from './menus.js';
import { abrirChat, abrirPainelCla, enviarEstrutura, estaOfflineMultiplayer, fecharPainelCla, gerarIdEstrutura, getMeuSocketId } from '../net/multiplayer.js';
import { alternarRadioTatico, confirmarSelecaoRadio, enviarAcaoRadioPorIndice, estaRadioAberto, fecharRadioTatico, moverSelecaoRadio, trocarCategoriaRadio } from './radio.js';
import { t } from '../lang/i18n.js';

export let touchMove = { active:false, id:null, startX:0, startY:0, dx:0, dy:0 };
export let touchAim  = { active:false, id:null, startX:0, startY:0, dx:0, dy:0 };
export let joystick = { radius: 55, knobRadius: 22 };
let touchBuildTap = { startX: 0, startY: 0, time: 0, ativo: false };
const _gpBtns = [];

// Cache da área do canvas na tela para evitar reflow em touchmove / mousemove / menus
const _rectCache = { left: 0, top: 0, width: 1, height: 1, sx: 1, sy: 1, dirty: true };
export function invalidarRectCache() { _rectCache.dirty = true; }
export function getCachedCanvasRect() {
    if (_rectCache.dirty || _rectCache.width <= 1) {
        const r = canvas.getBoundingClientRect();
        _rectCache.left = r.left;
        _rectCache.top = r.top;
        _rectCache.width = r.width || 1;
        _rectCache.height = r.height || 1;
        _rectCache.sx = canvas.width / _rectCache.width;
        _rectCache.sy = canvas.height / _rectCache.height;
        _rectCache.dirty = false;
    }
    return _rectCache;
}
window.addEventListener("resize", invalidarRectCache);
window.addEventListener("orientationchange", invalidarRectCache);
window.addEventListener("focus", invalidarRectCache);

export function selecionarSlotHotbar(novoSlot) {
    const slotAntigo = state.activeSlot;
    const alvo = ((novoSlot % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
    state.activeSlot = alvo;
    const itemNoSlot = player.slots[alvo];
    const armaAnterior = player.weapon;
    player.weapon = getWeaponIndexFromKey(itemNoSlot ? itemNoSlot.id : "hand");
    if (slotAntigo !== alvo) {
        if ((ehVaraEquipada(armaAnterior) || state.isFishing || pescaGame.ativa) && !ehVaraEquipada()) {
            resetPesca(true);
        }
        fecharAtaques();
        player.bowCharge = 0;
    }
    tocarSom(SONS.selecionar);
}

function ehVaraEquipada(armaIdx = player.weapon) {
    return weapons[armaIdx]?.style === "fishing_rod";
}

function alternarTochaCorpo() {
    if (!player.slots.some(s => s && s.id === "torch")) {
        hintSystem.show(t("ui.alerts.noTorch"), "alert");
        return;
    }
    if (player.accessory === "torch") {
        player.accessory = null;
        hintSystem.show(t("ui.alerts.torchUnequipped"), "tip");
        tocarSom(SONS.selecionar);
    } else {
        player.accessory = "torch";
        hintSystem.show(t("ui.alerts.torchEquipped"), "tip");
        tocarSom(SONS.tocha_equipar);
    }
}

function rotacionarEstruturaAtual(comAviso = false) {
    if (state.placingStructure === "wall_wood") {
        const passos = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        const idx = passos.findIndex(a => Math.abs(a - state.currentStructureAngle) < 0.1);
        const prox = (idx + 1) % 4;
        state.currentStructureAngle = passos[prox];
        tocarSom(SONS.selecionar);
        if (comAviso) {
            const chaves = ["ui.alerts.fenceUp", "ui.alerts.fenceRight", "ui.alerts.fenceDown", "ui.alerts.fenceLeft"];
            hintSystem.show(t(chaves[prox]), "tip");
        }
        return true;
    }
    if (state.placingStructure === "gate_wood") {
        state.currentStructureAngle = (Math.abs(state.currentStructureAngle) < 0.1) ? Math.PI / 2 : 0;
        tocarSom(SONS.selecionar);
        if (comAviso) {
            hintSystem.show(t(Math.abs(state.currentStructureAngle) < 0.1 ? "ui.alerts.gateHorizontal" : "ui.alerts.gateVertical"), "tip");
        }
        return true;
    }
    return false;
}

function tratarCliqueGradeInventario(px, py, shiftRapido = false) {
    const btnTake = getTakeAllBtnRect();
    if (btnTake && px >= btnTake.x && px <= btnTake.x + btnTake.w && py >= btnTake.y && py <= btnTake.y + btnTake.h) {
        pegarTudoDoBau();
        return true;
    }
    const centerX = canvas.width / 2;
    const Linv = getInvLayout();
    const slotSize = Linv.S, gap = Linv.g, gridStartY = Linv.backY;
    const startX_M = centerX - (5 * (slotSize + gap)) / 2;

    if (Linv.chestOn) {
        const len = Linv.chestLen || 10;
        for (let i = 0; i < len; i++) {
            const cx = startX_M + (i % 5) * (slotSize + gap);
            const cy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
            if (px >= cx && px <= cx + slotSize && py >= cy && py <= cy + slotSize) {
                if (shiftRapido) transferirSlotRapido("chest", i);
                else handleChestSlotClick(i);
                return true;
            }
        }
    }
    for (let i = 0; i < 20; i++) {
        const sx = startX_M + (i % 5) * (slotSize + gap);
        const sy = gridStartY + Math.floor(i / 5) * (slotSize + gap);
        if (px >= sx && px <= sx + slotSize && py >= sy && py <= sy + slotSize) {
            if (shiftRapido && Linv.chestOn) transferirSlotRapido("bag", i + 7);
            else handleSlotMovement(i + 7);
            return true;
        }
    }
    const hs = 75, hg = 12, tw = (7 * hs) + (6 * hg);
    const hx_start = (canvas.width - tw) / 2, hy_start = canvas.height - 95;
    for (let i = 0; i < 7; i++) {
        const sx = hx_start + i * (hs + hg);
        if (px >= sx && px <= sx + hs && py >= hy_start && py <= hy_start + hs) {
            if (shiftRapido && Linv.chestOn) transferirSlotRapido("hotbar", i);
            else handleSlotMovement(i);
            return true;
        }
    }
    return false;
}

function lancarAnzolEm(wx, wy, maxDist) {
    const dx = wx - player.x, dy = wy - player.y;
    const distFinal = Math.min(Math.hypot(dx, dy), maxDist);
    const anguloLancar = Math.atan2(dy, dx);
    const finalX = player.x + Math.cos(anguloLancar) * distFinal;
    const finalY = player.y + Math.sin(anguloLancar) * distFinal;
    if (!isInRiver(finalX, finalY)) return false;
    player.angle = anguloLancar;
    player.anzolDestX = finalX;
    player.anzolDestY = finalY;
    player.attacking = true;
    player.atkTimer = (weapons[player.weapon]?.speed || 800);
    tocarSom(SONS.agua_anzol, { x: finalX, y: finalY });
    return true;
}

function tentarConstruirEstrutura(rawX, rawY, maxDist = Infinity) {
    if (estaOfflineMultiplayer()) {
        hintSystem.show(t("ui.msg.noConnectionBuild"), "alert");
        tocarSom(SONS.erro);
        return false;
    }
    const tipo = state.placingStructure;
    const posEst = calcularPosicaoEstrutura(tipo, rawX, rawY, state.currentStructureAngle);
    const posX = posEst.x, posY = posEst.y;

    if (posEst.naAgua) {
        hintSystem.show(t((tipo === "campfire" || tipo === "campfire_coal") ? "ui.alerts.noCampfireWater" : "ui.alerts.noBuildWater"), "alert");
        tocarSom(SONS.erro);
        return false;
    }
    if (posEst.bloqueado) {
        hintSystem.show(t("ui.alerts.spaceBlocked"), "alert");
        tocarSom(SONS.erro);
        return false;
    }
    if (Math.hypot(posX - player.x, posY - player.y) > maxDist) return false;

    if (tipo === "campfire" || tipo === "campfire_coal") {
        const ehCarvao = tipo === "campfire_coal";
        const novaFogueira = {
            type: tipo, x: posX, y: posY,
            r: ehCarvao ? 32 : 30,
            hp: ehCarvao ? 650 : 420,
            maxHp: ehCarvao ? 650 : 420,
            alive: true, fuel: ehCarvao ? 2000 : 1000, id: gerarIdEstrutura()
        };
        state.resources.push(novaFogueira);
        SpatialGrid.insertStatic(novaFogueira);
        enviarEstrutura(novaFogueira);
    } else if (tipo === "wall_wood") {
        const novaCerca = {
            type: "wall_wood", x: posX, y: posY,
            r: 24, hp: 400, maxHp: 400, alive: true,
            angle: state.currentStructureAngle, id: gerarIdEstrutura()
        };
        state.resources.push(novaCerca);
        SpatialGrid.insertStatic(novaCerca);
        enviarEstrutura(novaCerca);
    } else if (tipo === "gate_wood") {
        const novoPortao = {
            type: "gate_wood", x: posX, y: posY,
            r: 24, hp: 450, maxHp: 450, alive: true,
            angle: state.currentStructureAngle, id: gerarIdEstrutura(),
            ownerId: getMeuSocketId(), clanId: player.clanId || null
        };
        state.resources.push(novoPortao);
        SpatialGrid.insertStatic(novoPortao);
        enviarEstrutura(novoPortao);
    } else if (ESTRUTURAS_BASE.includes(tipo)) {
        colocarEstruturaBase(tipo, posX, posY);
    }

    gastarDoInventario(tipo, 1);
    if (tipo === "campfire" || tipo === "campfire_coal") state._placedCampfire = true;
    tocarSom((tipo === "campfire" || tipo === "campfire_coal") ? SONS.fogueira_colocar : SONS.carpintaria, { x: posX, y: posY });

    const itemAindaNaMao = player.slots[state.activeSlot];
    if (!itemAindaNaMao || itemAindaNaMao.id !== tipo) {
        state.placingStructure = null;
    }
    return true;
}

if(isMobile){
  canvas.addEventListener("touchstart", e => {
    getAudioContext();
    if (!state.isGameStarted || player.dead) return;
    e.preventDefault();
    const rect = getCachedCanvasRect();
    const scaleX = rect.sx;
    const scaleY = rect.sy;

    for (const toque of e.changedTouches) {
      const tx = (toque.clientX - rect.left) * scaleX;
      const ty = (toque.clientY - rect.top) * scaleY;

      if (corPicker.ativo) { tratarCliqueSeletorCor(tx, ty); continue; }

      const tbTouch = getMobileHudLayout().topBtns;
      const tocouBotao = (b) => tx >= b.x && tx <= b.x + b.w && ty >= b.y && ty <= b.y + b.h;
      if (tocouBotao(tbTouch.config)) {
          fecharRadioTatico();
          abrirPainelConfig();
          tocarSom(SONS.selecionar);
          continue;
      }
      if (tocouBotao(tbTouch.chat)) {
          fecharRadioTatico();
          abrirChat(keys, mouse);
          tocarSom(SONS.selecionar);
          continue;
      }
      if (tocouBotao(tbTouch.clan)) {
          fecharRadioTatico();
          abrirPainelCla();
          tocarSom(SONS.selecionar);
          continue;
      }
      if (tocouBotao(tbTouch.radio)) {
          alternarRadioTatico();
          tocarSom(SONS.selecionar);
          continue;
      }

      if (!state.inventoryOpen && !state.craftingOpen && ehVaraEquipada() && pescaGame.ativa &&
          tx > canvas.width * 0.5 && ty < canvas.height - 95) {
          pescaPuxar();
          continue;
      }

      if (state.inventoryOpen) {
          if (tx >= 14 && tx <= 184 && ty >= 14 && ty <= 82) {
              fecharInventario();
              tocarSom(SONS.selecionar);
              continue;
          }
          if (player.draggingItem && tx >= canvas.width - 196 && tx <= canvas.width - 18 && ty >= 18 && ty <= 76) {
              droparItemArrastado();
              continue;
          }
          tratarCliqueGradeInventario(tx, ty);
          continue;
      }

      if (state.craftingOpen) {
          if (tx >= 14 && tx <= 184 && ty >= 14 && ty <= 82) {
              state.craftingOpen = false;
              tocarSom(SONS.selecionar);
              continue;
          }
          const arrowX = canvas.width - 65, arrowY = canvas.height / 2;
          if (Math.hypot(tx - arrowX, ty - arrowY) <= 60) {
              state.craftPage = (state.craftPage + 1) % getCraftTotalPages();
              tocarSom(SONS.selecionar);
              continue;
          }
          const displayKeys = getDisplayRecipes();
          for (let i = 0; i < displayKeys.length; i++) {
              const pos = getCraftItemPos(i);
              if (tx >= pos.x && tx <= pos.x + pos.w && ty >= pos.y && ty <= pos.y + pos.h) {
                  tryCraft(displayKeys[i]);
                  break;
              }
          }
          continue;
      }

      const itemAtivoTouch = player.slots[state.activeSlot];
      const eatBtnSize = 95, eatBtnX = canvas.width - 150, eatBtnY = canvas.height - 310;
      if (itemAtivoTouch && CONSUMIVEIS.includes(itemAtivoTouch.id) &&
          tx >= eatBtnX && tx <= eatBtnX + eatBtnSize && ty >= eatBtnY && ty <= eatBtnY + eatBtnSize) {
          tentarComerFruta();
          continue;
      }

      const hotbarTotalW_T = 7 * 75 + 6 * 12;
      const hotbarStartX_T = (canvas.width - hotbarTotalW_T) / 2;
      const spCX = Math.round(hotbarStartX_T + hotbarTotalW_T + 22) + 37.5;
      const trCX = Math.round(hotbarStartX_T - 96) + 37.5;

      if (Math.hypot(tx - spCX, ty - (canvas.height - 95 + 37.5)) <= 40) {
          state.mobileSprint = !state.mobileSprint;
          tocarSom(SONS.selecionar);
          continue;
      }

      if (player.slots.some(s => s && s.id === "torch") &&
          Math.hypot(tx - trCX, ty - (canvas.height - 95 + 37.5)) <= 40) {
          alternarTochaCorpo();
          continue;
      }

      if (player.slots.some(s => s && s.id === "winter_coat") &&
          Math.hypot(tx - trCX, ty - (canvas.height - 185 + 37.5)) <= 40) {
          alternarCasaco();
          continue;
      }

      const bw = 150, bh = 70, bx = (canvas.width / 2) - 155, by = 15;
      if (tx >= bx && tx <= bx + bw && ty >= by && ty <= by + bh) {
          if (Date.now() - state.lastMenuToggleTime >= MENU_TOGGLE_COOLDOWN) {
              state.lastMenuToggleTime = Date.now();
              state.craftingOpen = true;
              fecharAtaques();
          }
          continue;
      }

      const dropX_T = canvas.width >= 1140 ? Math.round((canvas.width / 2) - 265) : 20;
      const dropY_T = canvas.width >= 1140 ? 18 : 172;
      if (player.slots[state.activeSlot] && tx >= dropX_T && tx <= dropX_T + 96 && ty >= dropY_T && ty <= dropY_T + 64) {
          droparItemDaMao(state.activeSlot, false);
          continue;
      }

      const bw_i = 150, bh_i = 70, bx_i = (canvas.width / 2) + 5, by_i = 15;
      if (tx >= bx_i && tx <= bx_i + bw_i && ty >= by_i && ty <= by_i + bh_i) {
          if (Date.now() - state.lastMenuToggleTime >= MENU_TOGGLE_COOLDOWN) {
              state.lastMenuToggleTime = Date.now();
              const bauPerto = state.placingStructure ? null : bauMaisProximo();
              if (bauPerto) {
                  solicitarAberturaBau(bauPerto);
              } else {
                  state.inventoryOpen = true;
                  fecharAtaques();
              }
          }
          continue;
      }

      if (ty >= canvas.height - 95) {
          const slotSize = 75, gap = 12, totalW = (7 * slotSize) + (6 * gap);
          const startX = (canvas.width - totalW) / 2;
          let tocouSlot = false;
          for (let i = 0; i < 7; i++) {
              let sx = startX + i * (slotSize + gap);
              if (tx >= sx && tx <= sx + slotSize) {
                  selecionarSlotHotbar(i);
                  tocouSlot = true;
                  break;
              }
          }
          if (tocouSlot) continue;
      }

      if (state.placingStructure === "wall_wood" || state.placingStructure === "gate_wood") {
          const rotBtnX = canvas.width - 240, rotBtnY = canvas.height - 310, rotBtnSize = 75;
          if (tx >= rotBtnX && tx <= rotBtnX + rotBtnSize && ty >= rotBtnY && ty <= rotBtnY + rotBtnSize) {
              rotacionarEstruturaAtual(false);
              continue;
          }
      }

      if (tentarAbrirBau(tx + camX(), ty + camY())) continue;

      touchBuildTap.startX = tx;
      touchBuildTap.startY = ty;
      touchBuildTap.time = Date.now();
      touchBuildTap.ativo = true;

      if (tx < canvas.width / 2) {
          if (!touchMove.active) {
              touchMove.active = true; touchMove.id = toque.identifier;
              touchMove.startX = tx; touchMove.startY = ty;
              touchMove.dx = 0; touchMove.dy = 0;
          }
      } else {
          touchAim.active = true; touchAim.id = toque.identifier;
          touchAim.startX = tx; touchAim.startY = ty;
          touchAim.dx = 0; touchAim.dy = 0;
          touchAim.touchStartTime = Date.now();
          state.touchAttack = true;
          if (ehVaraEquipada()) {
              touchAim.fishingTargetX = tx;
              touchAim.fishingTargetY = ty;
          }
      }
    }
  }, { passive: false });

 canvas.addEventListener("touchmove", e => {
    if (!state.isGameStarted) return;
    e.preventDefault();
    const rect = getCachedCanvasRect();
    const scaleX = rect.sx;
    const scaleY = rect.sy;

    for (const toque of e.changedTouches) {
        const tx = (toque.clientX - rect.left) * scaleX;
        const ty = (toque.clientY - rect.top) * scaleY;

        if (toque.identifier === touchMove.id) {
            touchMove.dx = tx - touchMove.startX;
            touchMove.dy = ty - touchMove.startY;
        }
        if (toque.identifier === touchAim.id) {
            touchAim.dx = tx - touchAim.startX;
            touchAim.dy = ty - touchAim.startY;
            if (Math.hypot(touchAim.dx, touchAim.dy) > 4) {
                player.angle = Math.atan2(touchAim.dy, touchAim.dx);
            }
            state.touchAttack = true;
        }
    }
  }, { passive: false });

canvas.addEventListener("touchend", e => {
    if (!state.isGameStarted) return;
    e.preventDefault();
    for (const toque of e.changedTouches) {
        if (touchBuildTap.ativo && state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
            const rect = getCachedCanvasRect();
            const endX = (toque.clientX - rect.left) * rect.sx;
            const endY = (toque.clientY - rect.top) * rect.sy;
            const distMovida = Math.hypot(endX - touchBuildTap.startX, endY - touchBuildTap.startY);
            const tempoToque = Date.now() - touchBuildTap.time;

            if (distMovida < 30 && tempoToque < 300) {
                const spawnDist = 55;
                tentarConstruirEstrutura(
                    player.x + Math.cos(player.angle) * spawnDist,
                    player.y + Math.sin(player.angle) * spawnDist
                );
            }
        }
        touchBuildTap.ativo = false;
        if (toque.identifier === touchMove.id) {
            touchMove.active = false; touchMove.id = null; touchMove.dx = 0; touchMove.dy = 0;
        }
        if (toque.identifier === touchAim.id) {
            const duracaoToque = Date.now() - (touchAim.touchStartTime || 0);
            const arrastou = Math.hypot(touchAim.dx, touchAim.dy) > 10;
            if (ehVaraEquipada() && !state.isFishing && touchAim.fishingTargetX !== undefined) {
                if (duracaoToque < 350 && !estaOfflineMultiplayer()) {
                    lancarAnzolEm(touchAim.fishingTargetX + camX(), touchAim.fishingTargetY + camY(), 220);
                }
            }
            touchAim.active = false; touchAim.id = null; touchAim.dx = 0; touchAim.dy = 0;
            if (arrastou || duracaoToque >= 90) {
                state.touchAttack = false;
            } else {
                setTimeout(() => { if (!touchAim.active) state.touchAttack = false; }, 60);
            }
        }
    }
  }, { passive: false });
  
  canvas.addEventListener("touchcancel", () => {
      touchMove.active = false; touchMove.dx = 0; touchMove.dy = 0;
      touchAim.active = false; touchAim.dx = 0; touchAim.dy = 0;
      touchBuildTap.ativo = false;
      state.touchAttack = false;
  });
  window.addEventListener("blur", () => {
      touchMove.active = false; touchMove.dx = 0; touchMove.dy = 0;
      touchAim.active = false; touchAim.dx = 0; touchAim.dy = 0;
      touchBuildTap.ativo = false;
      state.touchAttack = false;
  });
}
export const gpCursorPos = { x: 640, y: 360, ativo: false };
export const gpFocus = {
    ativo: false,
    craftIdx: 0,
    invZone: "bag", // "chest" | "bag" | "hotbar" | "drop"
    invIndex: 7,
    colorIdx: 0,
    _navKey: null,
    _nextAt: 0
};
export const keys = {}, mouse = { x: 0, y: 0, down: false };
export function lerGamepad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    let pad = null;
    for (let i = 0; i < pads.length; i++) {
        if (pads[i]) { pad = pads[i]; break; }
    }
    if (!pad || !pad.connected) return null;

    const deadzone = 0.18;
    const ax = v => Math.abs(v) < deadzone ? 0 : v;
    const moveX = ax(pad.axes[0] || 0), moveY = ax(pad.axes[1] || 0);
    const aimX = ax(pad.axes[2] || 0), aimY = ax(pad.axes[3] || 0);
    _gpBtns.length = pad.buttons.length;
    for (let i = 0; i < pad.buttons.length; i++) {
        const b = pad.buttons[i];
        _gpBtns[i] = Boolean(b.pressed || b.value > 0.5);
    }
    const botoes = _gpBtns;
    const anteriores = gpBotoesAnteriores[pad.index] || [];
    const apertouAgora = (i) => Boolean(botoes[i] && !anteriores[i]);

    const resultado = {
        moveX, moveY, aimX, aimY,
        atacar: botoes[7] || botoes[0],
        colocarEstrutura: apertouAgora(7) || apertouAgora(0),
        comer: apertouAgora(2), // Quadrado / X(Xbox)
        tocha: apertouAgora(6), // L2 / LT
        abrirMochila: apertouAgora(3),
        radio: apertouAgora(8), // Select / Back
        cima: apertouAgora(12),
        baixo: apertouAgora(13),
        esquerda: apertouAgora(14),
        direita: apertouAgora(15),
        segCima: Boolean(botoes[12]),
        segBaixo: Boolean(botoes[13]),
        segEsquerda: Boolean(botoes[14]),
        segDireita: Boolean(botoes[15]),
        confirmar: apertouAgora(0),
        voltar: apertouAgora(1),
        abrirCrafting: apertouAgora(9),
        slotAnterior: apertouAgora(4),
        proximoSlot: apertouAgora(5),
        correr: botoes[10],
        casacoR3: apertouAgora(11)
    };
    gpBotoesAnteriores[pad.index] = botoes.slice();
    return resultado;
}

onkeydown = e => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") {
      if (e.key === "Escape") fecharPainelCla();
      return;
  }
  const painelClaAberto = document.getElementById("clanPanel")?.style.display === "flex";
  if (painelClaAberto) {
      if (e.key === "Escape" || e.key.toLowerCase() === "k") {
          e.preventDefault();
          fecharPainelCla();
      }
      return;
  }
  if (e.key === "Enter" && state.isGameStarted && !player.dead && !state.inventoryOpen && !state.craftingOpen) {
      e.preventDefault();
      abrirChat(keys, mouse);
      return;
  }
  if (e.key === "Enter" && state.bedRespawnDisponivel && player.dead) { e.preventDefault(); renascerNaCama(); return; }
  if (!state.isGameStarted || player.dead) return;

  if (["space", "arrowup", "arrowdown", "arrowleft", "arrowright", "tab"].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }
  if (e.repeat) return;

  const k = e.key.toLowerCase();
  keys[k] = true;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys.shift = true;

  if (k === "k") {
      const painelCla = document.getElementById("clanPanel");
      if (painelCla && painelCla.style.display === "flex") fecharPainelCla();
      else abrirPainelCla();
      return;
  }
  if (e.key === "Escape") {
      fecharPainelCla();
      fecharRadioTatico();
  }
  if (corPicker.ativo) return;

  if (k === "t") {
      if (state.configPanel && state.configPanel.style.display === "flex") return;
      if (!state.inventoryOpen && !state.craftingOpen) {
          alternarRadioTatico();
          tocarSom(SONS.selecionar);
      }
      return;
  }

  if (estaRadioAberto()) {
      if (k === "tab") {
          trocarCategoriaRadio(e.shiftKey ? -1 : 1);
          return;
      }
      const numRadio = e.code.startsWith("Digit")
          ? parseInt(e.code.replace("Digit", ""))
          : (e.code.startsWith("Numpad") ? parseInt(e.code.replace("Numpad", "")) : null);
      if (numRadio >= 1 && numRadio <= 6) {
          enviarAcaoRadioPorIndice(numRadio - 1);
          return;
      }
  }

  if (k === "f") {
      alternarTochaCorpo();
      return;
  }

  if (k === "c") {
      if (state.configPanel && state.configPanel.style.display === "flex") return;
      if (Date.now() - state.lastMenuToggleTime < MENU_TOGGLE_COOLDOWN) return;
      state.lastMenuToggleTime = Date.now();
      state.craftingOpen = !state.craftingOpen;
      if (state.craftingOpen) {
          fecharInventario();
          fecharAtaques();
      }
  }

  if (k === "e") {
      if (state.configPanel && state.configPanel.style.display === "flex") return;
      if (Date.now() - state.lastMenuToggleTime < MENU_TOGGLE_COOLDOWN) return;
      state.lastMenuToggleTime = Date.now();
      if (state.inventoryOpen) {
          fecharInventario();
      } else {
          state.inventoryOpen = true;
          state.craftingOpen = false;
          fecharAtaques();
      }
  }

  if (k === "r") {
      rotacionarEstruturaAtual(true);
  }

  if (k === "v" && !state.inventoryOpen && !state.craftingOpen) {
      alternarCasaco();
      return;
  }

  if (k === "g" && !state.inventoryOpen && !state.craftingOpen) {
      droparItemDaMao(state.activeSlot, e.shiftKey);
      return;
  }

  if (k === "e" && (state.isFishing || pescaGame.ativa)) cancelarPescaria();

  const numKey = e.code.startsWith("Digit")
      ? parseInt(e.code.replace("Digit", ""))
      : (e.code.startsWith("Numpad") ? parseInt(e.code.replace("Numpad", "")) : null);

  if (numKey >= 1 && numKey <= 7) {
      selecionarSlotHotbar(numKey - 1);
  }
};

window.addEventListener("contextmenu", e => {
    e.preventDefault();
    if (!state.isGameStarted || player.dead || state.chatOpen) return;
    const itemAtivo = player.slots[state.activeSlot];
    if (!state.inventoryOpen && !state.craftingOpen && itemAtivo) {
        if (itemAtivo.id === "winter_coat") alternarCasaco();
        else if (CONSUMIVEIS.includes(itemAtivo.id)) tentarComerFruta();
    }
});

onkeyup = e => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") keys.shift = false;
};

if(!isMobile){
  onmousemove = e => { mouse.x = e.clientX; mouse.y = e.clientY; gpCursorPos.ativo = false; };
  onmouseup = () => { mouse.down = false; };
}

canvas.addEventListener("mousedown", e => {
    if (!state.isGameStarted || player.dead || state.chatOpen) return;
    if (e.button === 2) return;

    const rect = getCachedCanvasRect();
    const mx = (e.clientX - rect.left) * rect.sx;
    const my = (e.clientY - rect.top) * rect.sy;

    if (corPicker.ativo) { tratarCliqueSeletorCor(mx, my); return; }

    if (my >= canvas.height - 95 && !state.craftingOpen && !state.inventoryOpen) {
        const slotSize = 75, gap = 12;
        const totalW = (HOTBAR_SIZE * slotSize) + ((HOTBAR_SIZE - 1) * gap);
        const startX = (canvas.width - totalW) / 2;

        for (let i = 0; i < HOTBAR_SIZE; i++) {
            let sx = startX + i * (slotSize + gap);
            if (mx >= sx && mx <= sx + slotSize) {
                selecionarSlotHotbar(i);
                return;
            }
        }
        fecharAtaques();
        return;
    }

    if (state.isGameStarted && !isMobile && !state.inventoryOpen && !state.craftingOpen) {
        if (mx >= 20 && mx <= 180 && my >= 25 && my <= 65) {
            e.stopPropagation();
            tocarSom(SONS.selecionar);
            abrirPainelConfig();
            fecharAtaques();
            return;
        }
        if (mx >= 190 && mx <= 285 && my >= 25 && my <= 65) {
            e.stopPropagation();
            tocarSom(SONS.selecionar);
            abrirPainelCla();
            fecharAtaques();
            return;
        }
    }

    if (state.craftingOpen) {
        checkCraftClick(mx, my);
        return;
    }

    if (state.inventoryOpen) {
        if (player.draggingItem && mx >= canvas.width - 196 && mx <= canvas.width - 18 && my >= 18 && my <= 76) {
            droparItemArrastado();
            return;
        }
        if (tratarCliqueGradeInventario(mx, my, Boolean(e.shiftKey))) return;
        if (player.draggingItem) droparItemArrastado();
        return;
    }

    if (tentarAbrirBau(mx + camX(), my + camY())) return;

    if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
        if (tentarConstruirEstrutura(mx + camX(), my + camY(), 220)) return;
    } else {
        if (ehVaraEquipada()) {
            mouse.down = false;
            if (estaOfflineMultiplayer()) {
                hintSystem.show(t("ui.msg.noConnectionFish"), "alert");
                tocarSom(SONS.erro);
                return;
            }
            if (pescaGame.ativa) { pescaPuxar(); return; }
            if (state.isFishing || player.attacking) return;
            if (!lancarAnzolEm(mx + camX(), my + camY(), 250)) {
                resetPesca(true);
            }
            return;
        } else {
            mouse.down = true;
        }
    }
});

window.addEventListener("wheel", (e) => {
    if (e.ctrlKey) e.preventDefault();
}, { passive: false });

window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && (e.key === "+" || e.key === "-" || e.key === "=" || e.key === "0")) {
        e.preventDefault();
    }
});
function lerDirecaoNavegacaoGP(gp) {
    let dx = 0, dy = 0;
    if (gp.segEsquerda || gp.moveX < -0.52 || gp.aimX < -0.52) dx = -1;
    else if (gp.segDireita || gp.moveX > 0.52 || gp.aimX > 0.52) dx = 1;
    if (gp.segCima || gp.moveY < -0.52 || gp.aimY < -0.52) dy = -1;
    else if (gp.segBaixo || gp.moveY > 0.52 || gp.aimY > 0.52) dy = 1;

    // Prioriza o eixo mais forte no analógico (evita saltos diagonais indesejados)
    if (dx !== 0 && dy !== 0 && !gp.segEsquerda && !gp.segDireita && !gp.segCima && !gp.segBaixo) {
        const ax = Math.max(Math.abs(gp.moveX), Math.abs(gp.aimX));
        const ay = Math.max(Math.abs(gp.moveY), Math.abs(gp.aimY));
        if (ax >= ay) dy = 0; else dx = 0;
    }

    if (dx === 0 && dy === 0) {
        gpFocus._navKey = null;
        return null;
    }
    const agora = performance.now();
    const key = dx + "," + dy;
    if (gpFocus._navKey !== key) {
        gpFocus._navKey = key;
        gpFocus._nextAt = agora + 280;
        return { dx, dy };
    }
    if (agora >= gpFocus._nextAt) {
        gpFocus._nextAt = agora + 135;
        return { dx, dy };
    }
    return null;
}

function usarOuComerNoSlot(slotIdx) {
    const item = player.slots[slotIdx];
    if (!item) return false;
    if (item.id === "winter_coat") { alternarCasaco(); return true; }
    if (item.id === "torch") { alternarTochaCorpo(); return true; }
    if (!CONSUMIVEIS.includes(item.id)) return false;

    const prevSlot = state.activeSlot;
    if (slotIdx < HOTBAR_SIZE) {
        state.activeSlot = slotIdx;
        tentarComerFruta();
        state.activeSlot = prevSlot;
    } else {
        const tmp = player.slots[prevSlot];
        player.slots[prevSlot] = item;
        player.slots[slotIdx] = tmp;
        tentarComerFruta();
        const posConsumo = player.slots[prevSlot];
        player.slots[prevSlot] = player.slots[slotIdx];
        player.slots[slotIdx] = posConsumo;
    }
    return true;
}

function navegarInventarioGP(dx, dy) {
    const chestOn = Boolean(state.activeChest && state.activeChest.alive);
    const chestLen = chestOn ? (state.activeChest.slots ? state.activeChest.slots.length : 10) : 0;
    if (gpFocus.invZone === "chest" && !chestOn) {
        gpFocus.invZone = "bag"; gpFocus.invIndex = 7;
    }
    if (gpFocus.invZone === "drop" && !player.draggingItem) {
        gpFocus.invZone = chestOn ? "chest" : "bag";
        gpFocus.invIndex = chestOn ? 0 : 7;
    }

    if (gpFocus.invZone === "drop") {
        if (dx < 0 || dy > 0) {
            gpFocus.invZone = chestOn ? "chest" : "bag";
            gpFocus.invIndex = chestOn ? Math.min(4, chestLen - 1) : 11;
            tocarSom(SONS.selecionar);
        }
        return;
    }

    if (gpFocus.invZone === "chest") {
        const len = chestLen;
        let idx = Math.max(0, Math.min(len - 1, gpFocus.invIndex));
        let row = Math.floor(idx / 5), col = idx % 5;
        if (dx !== 0) {
            if (dx > 0 && col === 4 && player.draggingItem) {
                gpFocus.invZone = "drop";
                tocarSom(SONS.selecionar);
                return;
            }
            const prox = idx + dx;
            if (prox >= 0 && prox < len) gpFocus.invIndex = prox;
        }
        if (dy !== 0) {
            if (dy > 0) {
                const prox = idx + 5;
                if (prox < len) gpFocus.invIndex = prox;
                else { gpFocus.invZone = "bag"; gpFocus.invIndex = 7 + col; }
            } else {
                const prox = idx - 5;
                if (prox >= 0) gpFocus.invIndex = prox;
            }
        }
    } else if (gpFocus.invZone === "bag") {
        const local = Math.max(0, Math.min(19, gpFocus.invIndex - 7));
        const row = Math.floor(local / 5), col = local % 5;
        if (dx !== 0) {
            if (dx > 0 && col === 4 && row === 0 && player.draggingItem) {
                gpFocus.invZone = "drop";
                tocarSom(SONS.selecionar);
                return;
            }
            const ncol = Math.max(0, Math.min(4, col + dx));
            gpFocus.invIndex = 7 + row * 5 + ncol;
        }
        if (dy !== 0) {
            const nrow = row + dy;
            if (nrow < 0) {
                if (chestOn) {
                    const lastChestRow = Math.floor((chestLen - 1) / 5);
                    gpFocus.invZone = "chest";
                    gpFocus.invIndex = Math.min(chestLen - 1, lastChestRow * 5 + col);
                } else if (player.draggingItem) {
                    gpFocus.invZone = "drop";
                }
            } else if (nrow > 3) {
                gpFocus.invZone = "hotbar";
                gpFocus.invIndex = col + 1;
            } else {
                gpFocus.invIndex = 7 + nrow * 5 + col;
            }
        }
    } else if (gpFocus.invZone === "hotbar") {
        let idx = Math.max(0, Math.min(HOTBAR_SIZE - 1, gpFocus.invIndex));
        if (dx !== 0) {
            gpFocus.invIndex = (idx + dx + HOTBAR_SIZE) % HOTBAR_SIZE;
        }
        if (dy < 0) {
            gpFocus.invZone = "bag";
            const col = Math.min(4, Math.max(0, idx - 1));
            gpFocus.invIndex = 7 + 15 + col;
        }
    }
    tocarSom(SONS.selecionar);
}

export function atualizarControleMenusEAcoes(gp, dt) {
    if (!gp) {
        gpCursorPos.ativo = false;
        gpFocus.ativo = false;
        return;
    }

    // 1. Rádio Tático no Gamepad (navegação por índice + L1/R1 para categorias)
    if (estaRadioAberto()) {
        gpCursorPos.ativo = false;
        gpFocus.ativo = true;
        const dir = lerDirecaoNavegacaoGP(gp);
        if (dir) moverSelecaoRadio(dir.dx, dir.dy);
        if (gp.proximoSlot || gp.slotAnterior) {
            trocarCategoriaRadio(gp.proximoSlot ? 1 : -1);
        }
        if (gp.confirmar) confirmarSelecaoRadio();
        if (gp.voltar || gp.radio) {
            fecharRadioTatico();
            tocarSom(SONS.selecionar);
        }
        return;
    }

    // 2. Navegação por índice em Seletor de Cor / Crafting / Inventário + Baú
    if (corPicker.ativo || state.craftingOpen || state.inventoryOpen) {
        gpCursorPos.ativo = false;
        gpFocus.ativo = true;
        const dir = lerDirecaoNavegacaoGP(gp);

        if (corPicker.ativo) {
            if (dir && dir.dx !== 0) {
                gpFocus.colorIdx = (gpFocus.colorIdx + dir.dx + 5) % 5;
                tocarSom(SONS.selecionar);
            }
            if (gp.confirmar) selecionarCorMarker(gpFocus.colorIdx);
            return;
        }

        if (state.craftingOpen) {
            const displayKeys = getDisplayRecipes();
            const total = displayKeys.length;
            const cols = isMobile ? 2 : 4;
            if (gpFocus.craftIdx >= total) gpFocus.craftIdx = Math.max(0, total - 1);

            if (dir && total > 0) {
                let prox = gpFocus.craftIdx + dir.dx + dir.dy * cols;
                if (prox < 0) prox = 0;
                if (prox >= total) prox = total - 1;
                if (prox !== gpFocus.craftIdx) {
                    gpFocus.craftIdx = prox;
                    tocarSom(SONS.selecionar);
                }
            }
            if (gp.proximoSlot || gp.slotAnterior) {
                const totalPages = getCraftTotalPages();
                state.craftPage = gp.proximoSlot
                    ? (state.craftPage + 1) % totalPages
                    : (state.craftPage - 1 + totalPages) % totalPages;
                gpFocus.craftIdx = 0;
                tocarSom(SONS.selecionar);
            }
            if (gp.confirmar && displayKeys[gpFocus.craftIdx]) {
                tryCraft(displayKeys[gpFocus.craftIdx]);
            }
            if (gp.voltar) {
                state.craftingOpen = false;
                tocarSom(SONS.selecionar);
            }
            return;
        }

        if (state.inventoryOpen) {
            if (state.activeChest && gpFocus.invZone === "bag" && gpFocus._lastChestId !== state.activeChest.id) {
                gpFocus.invZone = "chest";
                gpFocus.invIndex = 0;
                gpFocus._lastChestId = state.activeChest.id;
            } else if (!state.activeChest) {
                gpFocus._lastChestId = null;
                if (gpFocus.invZone === "chest") { gpFocus.invZone = "bag"; gpFocus.invIndex = 7; }
            }

            if (dir) navegarInventarioGP(dir.dx, dir.dy);

            if (gp.confirmar) {
                if (gpFocus.invZone === "drop") {
                    droparItemArrastado();
                } else if (gpFocus.invZone === "chest" && state.activeChest) {
                    handleChestSlotClick(gpFocus.invIndex);
                } else if (gpFocus.invZone === "bag" || gpFocus.invZone === "hotbar") {
                    handleSlotMovement(gpFocus.invIndex);
                }
            }
            // R1 no Baú/Lápide: Pegar Tudo rápido
            if (gp.proximoSlot && state.activeChest) {
                pegarTudoDoBau();
            }
            // Quadrado / X(Xbox): joga item segurado, transfere rápido se baú aberto, ou come/usa item focado
            if (gp.comer) {
                if (player.draggingItem) {
                    droparItemArrastado();
                } else if (state.activeChest && (gpFocus.invZone === "chest" || gpFocus.invZone === "bag" || gpFocus.invZone === "hotbar")) {
                    transferirSlotRapido(gpFocus.invZone, gpFocus.invIndex);
                } else if (gpFocus.invZone === "bag" || gpFocus.invZone === "hotbar") {
                    usarOuComerNoSlot(gpFocus.invIndex);
                }
            }
            if (gp.voltar) {
                fecharInventario();
                tocarSom(SONS.selecionar);
            }
            return;
        }
    }

    gpCursorPos.ativo = false;
    gpFocus.ativo = false;

    // 3. Rádio Tático (Select/Back ou D-Pad Cima)
    if (gp.radio || gp.cima) {
        alternarRadioTatico(true);
        tocarSom(SONS.selecionar);
        return;
    }

    // 4. Atalhos de corpo/estrutura no D-Pad e L2/R3
    if (gp.tocha || gp.esquerda) {
        alternarTochaCorpo();
    }
    if (gp.baixo || gp.casacoR3) {
        alternarCasaco();
    }
    if (gp.direita) {
        rotacionarEstruturaAtual(true);
    }
    if (gp.voltar) {
        if (!rotacionarEstruturaAtual(true) && player.slots.some(s => s && s.id === "winter_coat")) {
            alternarCasaco();
        }
    }

    // 5. Comer ou Vestir Casaco (Quadrado / X)
    if (gp.comer) {
        const itemAtual = player.slots[state.activeSlot];
        if (itemAtual && itemAtual.id === "winter_coat") {
            alternarCasaco();
        } else if (itemAtual && CONSUMIVEIS.includes(itemAtual.id)) {
            tentarComerFruta();
        } else {
            for (let i = 0; i < HOTBAR_SIZE; i++) {
                if (player.slots[i] && CONSUMIVEIS.includes(player.slots[i].id)) {
                    const prev = state.activeSlot;
                    state.activeSlot = i;
                    tentarComerFruta();
                    if (player.slots[prev]) state.activeSlot = prev;
                    break;
                }
            }
        }
    }

    // 6. Colocar estrutura na frente do player com R2 ou A/X
    if (state.placingStructure && gp.colocarEstrutura) {
        tentarConstruirEstrutura(
            player.x + Math.cos(player.angle) * 55,
            player.y + Math.sin(player.angle) * 55
        );
        fecharAtaques();
    }
    // 7. Pescar com a Vara no controle (R2 ou A/X)
    if (ehVaraEquipada() && gp.colocarEstrutura) {
        if (estaOfflineMultiplayer()) {
            hintSystem.show(t("ui.msg.noConnectionFish"), "alert");
            tocarSom(SONS.erro);
            return;
        }
        if (pescaGame.ativa) {
            pescaPuxar();
        } else if (!state.isFishing && !player.attacking) {
            lancarAnzolEm(player.x + Math.cos(player.angle) * 140, player.y + Math.sin(player.angle) * 140, 140);
        }
    }
}