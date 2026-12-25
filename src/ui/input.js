// 🎮 ENTRADAS: teclado, mouse, toque (mobile) e controle (Gamepad)

import { SONS, getAudioContext, tocarSom } from '../audio/sounds.js';
import { HOTBAR_SIZE } from '../core/constants.js';
import { getWorldZoom } from '../core/camera.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { isInRiver } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { canvas, gpBotoesAnteriores, isMobile, state } from '../core/state.js';
import { CONSUMIVEIS, ESTRUTURAS_BASE, alternarCasaco, calcularPosicaoEstrutura, camX, camY, cancelarPescaria, colocarEstruturaBase, corPicker, droparItemArrastado, droparItemDaMao, fecharAtaques, gastarDoInventario, pescaGame, pescaPuxar, player, resetPesca, tentarComerFruta } from '../entities/player.js';
import { getHotbarLayout, getMobileHudLayout, hintSystem } from './hud.js';
import { MENU_TOGGLE_COOLDOWN, abrirPainelConfig, acionarBotaoDividir, bauMaisProximo, checkCraftClick, dividirSlotMetade, fecharInventario, getDisplayRecipes, getInvLayout, getSplitBtnRect, getTakeAllBtnRect, handleChestSlotClick, handleSlotMovement, isSplitMode, pegarTudoDoBau, renascerNaCama, resetSplitMode, selecionarCorMarker, solicitarAberturaBau, tentarAbrirBau, getCraftTotalPages, transferirSlotRapido, tratarCliqueSeletorCor, tryCraft } from './menus.js';
import { abrirChat, abrirPainelCla, enviarEstrutura, estaOfflineMultiplayer, fecharPainelCla, gerarIdEstrutura, getMeuSocketId } from '../net/multiplayer.js';
import { alternarRadioTatico, confirmarSelecaoRadio, enviarAcaoRadioPorIndice, estaRadioAberto, fecharRadioTatico, moverSelecaoRadio, trocarCategoriaRadio } from './radio.js';
import { t } from '../lang/i18n.js';

export let touchMove = { active:false, id:null, startX:0, startY:0, dx:0, dy:0 };
export let touchAim  = { active:false, id:null, startX:0, startY:0, dx:0, dy:0, tapUntil:0 };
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
window.addEventListener("zumi_canvas_resized", invalidarRectCache);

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
        resetSplitMode();
        pegarTudoDoBau();
        return true;
    }
    const btnSplit = getSplitBtnRect();
    if (btnSplit && px >= btnSplit.x && px <= btnSplit.x + btnSplit.w && py >= btnSplit.y && py <= btnSplit.y + btnSplit.h) {
        acionarBotaoDividir();
        return true;
    }
    const centerX = canvas.width / 2;
    const Linv = getInvLayout();
    const slotSize = Linv.S, gap = Linv.g, gridStartY = Linv.backY;
    const startX_M = centerX - (5 * (slotSize + gap)) / 2;
    const dividindo = isSplitMode();

    if (Linv.chestOn) {
        const len = Linv.chestLen || 10;
        for (let i = 0; i < len; i++) {
            const cx = startX_M + (i % 5) * (slotSize + gap);
            const cy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
            if (px >= cx && px <= cx + slotSize && py >= cy && py <= cy + slotSize) {
                if (dividindo) dividirSlotMetade("chest", i);
                else if (shiftRapido) transferirSlotRapido("chest", i);
                else handleChestSlotClick(i);
                return true;
            }
        }
    }
    for (let i = 0; i < 20; i++) {
        const sx = startX_M + (i % 5) * (slotSize + gap);
        const sy = gridStartY + Math.floor(i / 5) * (slotSize + gap);
        if (px >= sx && px <= sx + slotSize && py >= sy && py <= sy + slotSize) {
            if (dividindo) dividirSlotMetade("bag", i + 7);
            else if (shiftRapido && Linv.chestOn) transferirSlotRapido("bag", i + 7);
            else handleSlotMovement(i + 7);
            return true;
        }
    }
    const hb = getHotbarLayout();
    for (let i = 0; i < hb.count; i++) {
        const sx = hb.startX + i * (hb.slotSize + hb.gap);
        if (px >= sx && px <= sx + hb.slotSize && py >= hb.y && py <= hb.y + hb.slotSize) {
            if (dividindo) dividirSlotMetade("hotbar", i);
            else if (shiftRapido && Linv.chestOn) transferirSlotRapido("hotbar", i);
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

      const mobLayout = getMobileHudLayout();
      const tbTouch = mobLayout.topBtns;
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
          tx > canvas.width * 0.5 && ty < mobLayout.hotbar.y) {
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
          checkCraftClick(tx, ty);
          continue;
      }

      const itemAtivoTouch = player.slots[state.activeSlot];
      if (itemAtivoTouch && CONSUMIVEIS.includes(itemAtivoTouch.id) &&
          Math.hypot(tx - mobLayout.eat.cx, ty - mobLayout.eat.cy) <= mobLayout.eat.r + 6) {
          tentarComerFruta();
          continue;
      }

      if (Math.hypot(tx - mobLayout.sprint.cx, ty - mobLayout.sprint.cy) <= mobLayout.sprint.r + 6) {
          state.mobileSprint = !state.mobileSprint;
          tocarSom(SONS.selecionar);
          continue;
      }

      if (player.slots.some(s => s && s.id === "torch") &&
          Math.hypot(tx - mobLayout.torch.cx, ty - mobLayout.torch.cy) <= mobLayout.torch.r + 6) {
          alternarTochaCorpo();
          continue;
      }

      if (player.slots.some(s => s && s.id === "winter_coat") &&
          Math.hypot(tx - mobLayout.coat.cx, ty - mobLayout.coat.cy) <= mobLayout.coat.r + 6) {
          alternarCasaco();
          continue;
      }

      if (tocouBotao(mobLayout.craft)) {
          if (Date.now() - state.lastMenuToggleTime >= MENU_TOGGLE_COOLDOWN) {
              state.lastMenuToggleTime = Date.now();
              state.craftingOpen = true;
              fecharAtaques();
          }
          continue;
      }

      if (player.slots[state.activeSlot] && tocouBotao(mobLayout.drop)) {
          droparItemDaMao(state.activeSlot, false);
          continue;
      }

      if (tocouBotao(mobLayout.inv)) {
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

      const hbTouch = mobLayout.hotbar;
      if (ty >= hbTouch.y && ty <= hbTouch.y + hbTouch.slotSize) {
          let tocouSlot = false;
          for (let i = 0; i < hbTouch.count; i++) {
              const sx = hbTouch.startX + i * (hbTouch.slotSize + hbTouch.gap);
              if (tx >= sx && tx <= sx + hbTouch.slotSize) {
                  selecionarSlotHotbar(i);
                  tocouSlot = true;
                  break;
              }
          }
          if (tocouSlot) continue;
      }

      if (state.placingStructure === "wall_wood" || state.placingStructure === "gate_wood") {
          if (Math.hypot(tx - mobLayout.rotate.cx, ty - mobLayout.rotate.cy) <= mobLayout.rotate.r + 6) {
              rotacionarEstruturaAtual(false);
              continue;
          }
      }

      const zoomT = getWorldZoom(canvas.width, canvas.height);
      if (tentarAbrirBau(tx / zoomT + camX(), ty / zoomT + camY())) continue;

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
      } else if (!touchAim.active) {
          touchAim.active = true; touchAim.id = toque.identifier;
          touchAim.startX = tx; touchAim.startY = ty;
          touchAim.dx = 0; touchAim.dy = 0;
          touchAim.touchStartTime = Date.now();
          touchAim.tapUntil = 0;
          if (!state.placingStructure) state.touchAttack = true;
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
            if (!state.placingStructure) state.touchAttack = true;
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
                    const zoomEnd = getWorldZoom(canvas.width, canvas.height);
                    lancarAnzolEm(touchAim.fishingTargetX / zoomEnd + camX(), touchAim.fishingTargetY / zoomEnd + camY(), 220);
                }
            }
            touchAim.active = false; touchAim.id = null; touchAim.dx = 0; touchAim.dy = 0;
            if (arrastou || duracaoToque >= 90 || state.placingStructure) {
                state.touchAttack = false;
                touchAim.tapUntil = 0;
            } else {
                touchAim.tapUntil = Date.now() + 60;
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
const _gpResult = {
    moveX: 0, moveY: 0, aimX: 0, aimY: 0,
    atacar: false, colocarEstrutura: false, comer: false, tocha: false,
    abrirMochila: false, radio: false,
    cima: false, baixo: false, esquerda: false, direita: false,
    segCima: false, segBaixo: false, segEsquerda: false, segDireita: false,
    confirmar: false, voltar: false, abrirCrafting: false,
    slotAnterior: false, proximoSlot: false, correr: false, casacoR3: false
};

export function lerGamepad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    let pad = null;
    for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (p && p.connected && p.buttons && p.buttons.length > 0) { pad = p; break; }
    }
    if (!pad) return null;

    const deadzone = 0.18;
    const ax = (v) => Math.abs(v) < deadzone ? 0 : v;
    const nBtns = pad.buttons.length;
    _gpBtns.length = nBtns;
    for (let i = 0; i < nBtns; i++) {
        const b = pad.buttons[i];
        _gpBtns[i] = Boolean(b.pressed || b.value > 0.5);
    }
    let anteriores = gpBotoesAnteriores[pad.index];
    if (!anteriores) {
        anteriores = [];
        gpBotoesAnteriores[pad.index] = anteriores;
    }

    _gpResult.moveX = ax(pad.axes[0] || 0);
    _gpResult.moveY = ax(pad.axes[1] || 0);
    _gpResult.aimX = ax(pad.axes[2] || 0);
    _gpResult.aimY = ax(pad.axes[3] || 0);
    _gpResult.atacar = Boolean(_gpBtns[7] || _gpBtns[0]);
    _gpResult.colocarEstrutura = Boolean((_gpBtns[7] && !anteriores[7]) || (_gpBtns[0] && !anteriores[0]));
    _gpResult.comer = Boolean(_gpBtns[2] && !anteriores[2]);
    _gpResult.tocha = Boolean(_gpBtns[6] && !anteriores[6]);
    _gpResult.abrirMochila = Boolean(_gpBtns[3] && !anteriores[3]);
    _gpResult.radio = Boolean(_gpBtns[8] && !anteriores[8]);
    _gpResult.cima = Boolean(_gpBtns[12] && !anteriores[12]);
    _gpResult.baixo = Boolean(_gpBtns[13] && !anteriores[13]);
    _gpResult.esquerda = Boolean(_gpBtns[14] && !anteriores[14]);
    _gpResult.direita = Boolean(_gpBtns[15] && !anteriores[15]);
    _gpResult.segCima = Boolean(_gpBtns[12]);
    _gpResult.segBaixo = Boolean(_gpBtns[13]);
    _gpResult.segEsquerda = Boolean(_gpBtns[14]);
    _gpResult.segDireita = Boolean(_gpBtns[15]);
    _gpResult.confirmar = Boolean(_gpBtns[0] && !anteriores[0]);
    _gpResult.voltar = Boolean(_gpBtns[1] && !anteriores[1]);
    _gpResult.abrirCrafting = Boolean(_gpBtns[9] && !anteriores[9]);
    _gpResult.slotAnterior = Boolean(_gpBtns[4] && !anteriores[4]);
    _gpResult.proximoSlot = Boolean(_gpBtns[5] && !anteriores[5]);
    _gpResult.correr = Boolean(_gpBtns[10]);
    _gpResult.casacoR3 = Boolean(_gpBtns[11] && !anteriores[11]);

    anteriores.length = nBtns;
    for (let i = 0; i < nBtns; i++) anteriores[i] = _gpBtns[i];
    return _gpResult;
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
      if (state.configPanel && state.configPanel.style.display === "flex" && state.closeConfigBtn) {
          state.closeConfigBtn.click();
      }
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
    if (!state.isGameStarted || player.dead || state.chatOpen || state.craftingOpen || corPicker.ativo) return;
    const rect = getCachedCanvasRect();
    const mx = (e.clientX - rect.left) * rect.sx;
    const my = (e.clientY - rect.top) * rect.sy;

    if (state.inventoryOpen) {
        if (player.draggingItem) return;
        const centerX = canvas.width / 2;
        const Linv = getInvLayout();
        const slotSize = Linv.S, gap = Linv.g, gridStartY = Linv.backY;
        const startX_M = centerX - (5 * (slotSize + gap)) / 2;
        if (Linv.chestOn) {
            const len = Linv.chestLen || 10;
            for (let i = 0; i < len; i++) {
                const cx = startX_M + (i % 5) * (slotSize + gap);
                const cy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
                if (mx >= cx && mx <= cx + slotSize && my >= cy && my <= cy + slotSize) {
                    const cItem = state.activeChest && state.activeChest.slots[i];
                    if (cItem && cItem.count > 1) dividirSlotMetade("chest", i);
                    return;
                }
            }
        }
        for (let i = 0; i < 20; i++) {
            const sx = startX_M + (i % 5) * (slotSize + gap);
            const sy = gridStartY + Math.floor(i / 5) * (slotSize + gap);
            if (mx >= sx && mx <= sx + slotSize && my >= sy && my <= sy + slotSize) {
                if (!usarOuComerNoSlot(i + 7)) {
                    const sItem = player.slots[i + 7];
                    if (sItem && sItem.count > 1) dividirSlotMetade("bag", i + 7);
                }
                return;
            }
        }
        const hbInv = getHotbarLayout();
        for (let i = 0; i < hbInv.count; i++) {
            const sx = hbInv.startX + i * (hbInv.slotSize + hbInv.gap);
            if (mx >= sx && mx <= sx + hbInv.slotSize && my >= hbInv.y && my <= hbInv.y + hbInv.slotSize) {
                if (!usarOuComerNoSlot(i)) {
                    const hItem = player.slots[i];
                    if (hItem && hItem.count > 1) dividirSlotMetade("hotbar", i);
                }
                return;
            }
        }
        return;
    }

    const hb = getHotbarLayout();
    if (my >= hb.y && my <= hb.y + hb.slotSize) {
        for (let i = 0; i < hb.count; i++) {
            const sx = hb.startX + i * (hb.slotSize + hb.gap);
            if (mx >= sx && mx <= sx + hb.slotSize) {
                usarOuComerNoSlot(i);
                return;
            }
        }
    }
    usarOuComerNoSlot(state.activeSlot);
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

    const hbMouse = getHotbarLayout();
    if (my >= hbMouse.y && my <= hbMouse.y + hbMouse.slotSize && !state.craftingOpen && !state.inventoryOpen) {
        for (let i = 0; i < hbMouse.count; i++) {
            const sx = hbMouse.startX + i * (hbMouse.slotSize + hbMouse.gap);
            if (mx >= sx && mx <= sx + hbMouse.slotSize) {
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

    const zoomM = getWorldZoom(canvas.width, canvas.height);
    const wxM = mx / zoomM + camX();
    const wyM = my / zoomM + camY();

    if (tentarAbrirBau(wxM, wyM)) return;

    if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
        if (tentarConstruirEstrutura(wxM, wyM, 220)) return;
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
            if (!lancarAnzolEm(wxM, wyM, 250)) {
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
const _navDir = { dx: 0, dy: 0 };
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
        gpFocus._navKey = -1;
        return null;
    }
    const agora = performance.now();
    const key = (dx + 1) * 3 + (dy + 1);
    _navDir.dx = dx;
    _navDir.dy = dy;
    if (gpFocus._navKey !== key) {
        gpFocus._navKey = key;
        gpFocus._nextAt = agora + 280;
        return _navDir;
    }
    if (agora >= gpFocus._nextAt) {
        gpFocus._nextAt = agora + 135;
        return _navDir;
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

    if (gpFocus.invZone === "split") {
        if (dx > 0) {
            gpFocus.invZone = chestOn ? "chest" : "bag";
            gpFocus.invIndex = chestOn ? 0 : 7;
            tocarSom(SONS.selecionar);
        } else if (dy > 0) {
            gpFocus.invZone = "bag";
            gpFocus.invIndex = 7;
            tocarSom(SONS.selecionar);
        }
        return;
    }

    if (gpFocus.invZone === "chest") {
        const len = chestLen;
        let idx = Math.max(0, Math.min(len - 1, gpFocus.invIndex));
        let row = Math.floor(idx / 5), col = idx % 5;
        if (dx !== 0) {
            if (dx < 0 && col === 0) {
                gpFocus.invZone = "split";
                tocarSom(SONS.selecionar);
                return;
            }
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
            if (dx < 0 && col === 0) {
                gpFocus.invZone = "split";
                tocarSom(SONS.selecionar);
                return;
            }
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
            const cols = 4;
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
                    resetSplitMode();
                    droparItemArrastado();
                } else if (gpFocus.invZone === "split") {
                    acionarBotaoDividir();
                } else if (gpFocus.invZone === "chest" && state.activeChest) {
                    if (isSplitMode()) dividirSlotMetade("chest", gpFocus.invIndex);
                    else handleChestSlotClick(gpFocus.invIndex);
                } else if (gpFocus.invZone === "bag" || gpFocus.invZone === "hotbar") {
                    if (isSplitMode()) dividirSlotMetade(gpFocus.invZone, gpFocus.invIndex);
                    else handleSlotMovement(gpFocus.invIndex);
                }
            }
            // L1 no Inventário/Baú: Dividir pilha pela metade direto
            if (gp.slotAnterior) {
                if (player.draggingItem) {
                    acionarBotaoDividir();
                } else if (gpFocus.invZone === "chest" || gpFocus.invZone === "bag" || gpFocus.invZone === "hotbar") {
                    dividirSlotMetade(gpFocus.invZone, gpFocus.invIndex);
                } else {
                    acionarBotaoDividir();
                }
            }
            // R1 no Baú/Lápide: Pegar Tudo rápido
            if (gp.proximoSlot && state.activeChest) {
                resetSplitMode();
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
        if (state.isFishing || pescaGame.ativa) {
            cancelarPescaria();
        } else if (!rotacionarEstruturaAtual(true) && player.slots.some(s => s && s.id === "winter_coat")) {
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