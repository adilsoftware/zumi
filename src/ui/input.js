// 🎮 ENTRADAS: teclado, mouse, toque (mobile) e controle (Gamepad)

import { SONS, getAudioContext, tocarSom } from '../audio/sounds.js';
import { HOTBAR_SIZE } from '../core/constants.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { isInRiver } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { canvas, gpBotoesAnteriores, isMobile, state } from '../core/state.js';
import { ESTRUTURAS_BASE, calcularPosicaoEstrutura, camX, camY, cancelarPescaria, colocarEstruturaBase, corPicker, droparItemArrastado, droparItemDaMao, fecharAtaques, gastarDoInventario, pescaGame, pescaPuxar, player, resetPesca, tentarComerFruta } from '../entities/player.js';
import { hintSystem } from './hud.js';
import { MENU_TOGGLE_COOLDOWN, abrirPainelConfig, checkCraftClick, fecharInventario, getCraftItemPos, getDisplayRecipes, getInvLayout, handleChestSlotClick, handleSlotMovement, renascerNaCama, tentarAbrirBau, getCraftTotalPages, tratarCliqueSeletorCor, tryCraft } from './menus.js';
import { abrirChat, abrirPainelCla, enviarEstrutura, fecharPainelCla, gerarIdEstrutura, getMeuSocketId } from '../net/multiplayer.js';

export let touchMove = { active:false, id:null, startX:0, startY:0, dx:0, dy:0 };
export let touchAim  = { active:false, id:null, startX:0, startY:0, dx:0, dy:0 };
export let joystick = { radius: 55, knobRadius: 22 };
let touchBuildTap = { startX: 0, startY: 0, time: 0 };

if(isMobile){
  canvas.addEventListener("touchstart", e => {
    getAudioContext();
    if (!state.isGameStarted || player.dead) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    for (const t of e.changedTouches) {
      const tx = (t.clientX - rect.left) * scaleX;
      const ty = (t.clientY - rect.top) * scaleY;

      if (corPicker.ativo) { tratarCliqueSeletorCor(tx, ty); continue; }

      const cfgX = canvas.width - 240, cfgY = 15, cfgW = 60, cfgH = 60;
      if (tx >= cfgX && tx <= cfgX + cfgW && ty >= cfgY && ty <= cfgY + cfgH) {
          abrirPainelConfig();
          tocarSom(SONS.selecionar);
          continue;
      }

      const chatX = canvas.width - 310, chatY = 15, chatW = 60, chatH = 60;
      if (tx >= chatX && tx <= chatX + chatW && ty >= chatY && ty <= chatY + chatH) {
          abrirChat(keys, mouse);
          tocarSom(SONS.selecionar);
          continue;
      }

      const clanX = canvas.width - 380, clanY = 15, clanW = 60, clanH = 60;
      if (tx >= clanX && tx <= clanX + clanW && ty >= clanY && ty <= clanY + clanH) {
          abrirPainelCla();
          tocarSom(SONS.selecionar);
          continue;
      }

      if (!state.inventoryOpen && !state.craftingOpen && player.weapon === 7 && pescaGame.ativa &&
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

          const centerX = canvas.width / 2;
          const Linv = getInvLayout();
          const slotSize = Linv.S, gap = Linv.g, gridStartY = Linv.backY;
          const startX_M = centerX - (5 * (slotSize + gap)) / 2;
          let clicouSlot = false;

          if (Linv.chestOn) {
              for (let i = 0; i < (Linv.chestLen || 10); i++) {
                  const cx = startX_M + (i % 5) * (slotSize + gap);
                  const cy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
                  if (tx >= cx && tx <= cx + slotSize && ty >= cy && ty <= cy + slotSize) {
                      handleChestSlotClick(i);
                      clicouSlot = true;
                      break;
                  }
              }
          }
          for (let i = 0; i < 20 && !clicouSlot; i++) {
              let idx = i + 7;
              let sx = startX_M + (i % 5) * (slotSize + gap);
              let sy = gridStartY + Math.floor(i / 5) * (slotSize + gap);
              if (tx >= sx && tx <= sx + slotSize && ty >= sy && ty <= sy + slotSize) {
                  handleSlotMovement(idx);
                  clicouSlot = true;
                  break;
              }
          }
          if (!clicouSlot) {
              const hs = 75, hg = 12, tw = (7 * hs) + (6 * hg);
              const hx_start = (canvas.width - tw) / 2, hy_start = canvas.height - 95;
              for (let i = 0; i < 7; i++) {
                  let sx = hx_start + i * (hs + hg);
                  if (tx >= sx && tx <= sx + hs && ty >= hy_start && ty <= hy_start + hs) {
                      handleSlotMovement(i);
                      break;
                  }
              }
          }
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
      const consumiveisTouch = ["apple", "grape", "pepper", "meat", "small_meat", "fish", "coconut"];
      const eatBtnSize = 95, eatBtnX = canvas.width - 150, eatBtnY = canvas.height - 310;
      if (itemAtivoTouch && consumiveisTouch.includes(itemAtivoTouch.id) &&
          tx >= eatBtnX && tx <= eatBtnX + eatBtnSize && ty >= eatBtnY && ty <= eatBtnY + eatBtnSize) {
          tentarComerFruta();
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

      if (player.slots[state.activeSlot] && tx >= 375 && tx <= 471 && ty >= 18 && ty <= 82) {
          droparItemDaMao(state.activeSlot, false);
          continue;
      }

      const bw_i = 150, bh_i = 70, bx_i = (canvas.width / 2) + 5, by_i = 15;
      if (tx >= bx_i && tx <= bx_i + bw_i && ty >= by_i && ty <= by_i + bh_i) {
          if (Date.now() - state.lastMenuToggleTime >= MENU_TOGGLE_COOLDOWN) {
              state.lastMenuToggleTime = Date.now();
              state.inventoryOpen = true;
              fecharAtaques();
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
                  state.activeSlot = i;
                  const itemNoSlot = player.slots[state.activeSlot];
                  player.weapon = getWeaponIndexFromKey(itemNoSlot ? itemNoSlot.id : "hand");
                  tocarSom(SONS.selecionar);
                  tocouSlot = true;
                  break;
              }
          }
          if (tocouSlot) continue;
      }

      if (state.placingStructure === "wall_wood" || state.placingStructure === "gate_wood") {
          const rotBtnX = canvas.width - 240, rotBtnY = canvas.height - 310, rotBtnSize = 75;
          if (tx >= rotBtnX && tx <= rotBtnX + rotBtnSize && ty >= rotBtnY && ty <= rotBtnY + rotBtnSize) {
              if (state.placingStructure === "wall_wood") {
                  const passos = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
                  const idx = passos.findIndex(a => Math.abs(a - state.currentStructureAngle) < 0.1);
                  state.currentStructureAngle = passos[(idx + 1) % 4];
              } else {
                  state.currentStructureAngle = (Math.abs(state.currentStructureAngle) < 0.1) ? Math.PI / 2 : 0;
              }
              tocarSom(SONS.selecionar);
              continue;
          }
      }

      if (tentarAbrirBau(tx + camX(), ty + camY())) continue;

      touchBuildTap.startX = tx;
      touchBuildTap.startY = ty;
      touchBuildTap.time = Date.now();

      if (tx < canvas.width / 2) {
          if (!touchMove.active) {
              touchMove.active = true; touchMove.id = t.identifier;
              touchMove.startX = tx; touchMove.startY = ty;
              touchMove.dx = 0; touchMove.dy = 0;
          }
      } else {
          touchAim.active = true; touchAim.id = t.identifier;
          touchAim.startX = tx; touchAim.startY = ty;
          touchAim.dx = 0; touchAim.dy = 0;
          state.touchAttack = true;
          if (player.weapon === 7) {
              touchAim.fishingTargetX = tx;
              touchAim.fishingTargetY = ty;
              touchAim.touchStartTime = Date.now();
          }
      }
    }
  }, { passive: false });

 canvas.addEventListener("touchmove", e => {
    if (!state.isGameStarted) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    for (const t of e.changedTouches) {
        const tx = (t.clientX - rect.left) * scaleX;
        const ty = (t.clientY - rect.top) * scaleY;

        if (t.identifier === touchMove.id) {
            touchMove.dx = tx - touchMove.startX;
            touchMove.dy = ty - touchMove.startY;
        }
        if (t.identifier === touchAim.id) {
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
    for (const t of e.changedTouches) {
        if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;
            const endX = (t.clientX - rect.left) * scaleX;
            const endY = (t.clientY - rect.top) * scaleY;
            const distMovida = Math.hypot(endX - touchBuildTap.startX, endY - touchBuildTap.startY);
            const tempoToque = Date.now() - touchBuildTap.time;

            if (distMovida < 30 && tempoToque < 300) {
                const spawnDist = 55;
                const rawX = player.x + Math.cos(player.angle) * spawnDist;
                const rawY = player.y + Math.sin(player.angle) * spawnDist;
                const posEst = calcularPosicaoEstrutura(state.placingStructure, rawX, rawY, state.currentStructureAngle);
                const posX = posEst.x, posY = posEst.y;

                if (posEst.naAgua) {
                    hintSystem.show(state.placingStructure === "campfire" ? "NÃO É POSSÍVEL ACENDER FOGUEIRA NA ÁGUA!" : "NÃO É POSSÍVEL CONSTRUIR NA ÁGUA!", "alert");
                    tocarSom(SONS.erro);
                } else if (posEst.bloqueado) {
                    hintSystem.show("ESPAÇO BLOQUEADO POR OUTRO OBJETO!", "alert");
                    tocarSom(SONS.erro);
                } else {
                    if (state.placingStructure === "campfire") {
                        const novaFogueira = {
                            type: "campfire", x: posX, y: posY,
                            r: 30, hp: 420, maxHp: 420, alive: true, fuel: 1000, id: gerarIdEstrutura()
                        };
                        state.resources.push(novaFogueira);
                        SpatialGrid.insertStatic(novaFogueira);
                        enviarEstrutura(novaFogueira);
                    } else if (state.placingStructure === "wall_wood") {
                        const novaCerca = {
                            type: "wall_wood", x: posX, y: posY,
                            r: 24, hp: 400, maxHp: 400, alive: true,
                            angle: state.currentStructureAngle, id: gerarIdEstrutura()
                        };
                        state.resources.push(novaCerca);
                        SpatialGrid.insertStatic(novaCerca);
                        enviarEstrutura(novaCerca);
                    } else if (state.placingStructure === "gate_wood") {
                        const novoPortao = {
                            type: "gate_wood", x: posX, y: posY,
                            r: 24, hp: 450, maxHp: 450, alive: true,
                            angle: state.currentStructureAngle, id: gerarIdEstrutura(),
                            ownerId: getMeuSocketId(), clanId: player.clanId || null
                        };
                        state.resources.push(novoPortao);
                        SpatialGrid.insertStatic(novoPortao);
                        enviarEstrutura(novoPortao);
                    } else if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
                        colocarEstruturaBase(state.placingStructure, posX, posY);
                    }

                    gastarDoInventario(state.placingStructure, 1);
                    tocarSom(state.placingStructure === "campfire" ? SONS.fogueira_colocar : SONS.carpintaria, { x: posX, y: posY });

                    const itemAindaNaMao = player.slots[state.activeSlot];
                    if (!itemAindaNaMao || itemAindaNaMao.id !== state.placingStructure) {
                        state.placingStructure = null;
                    }
                }
            }
        }
        if (t.identifier === touchMove.id) {
            touchMove.active = false; touchMove.id = null; touchMove.dx = 0; touchMove.dy = 0;
        }
        if (t.identifier === touchAim.id) {
            if (player.weapon === 7 && !state.isFishing && touchAim.fishingTargetX !== undefined) {
                const duracaoToque = Date.now() - (touchAim.touchStartTime || 0);
                if (duracaoToque < 350) {
                    const worldTouchX = touchAim.fishingTargetX + camX();
                    const worldTouchY = touchAim.fishingTargetY + camY();
                    const dx = worldTouchX - player.x, dy = worldTouchY - player.y;
                    const distFinal = Math.min(Math.hypot(dx, dy), 220);
                    const anguloLancar = Math.atan2(dy, dx);
                    const finalX = player.x + Math.cos(anguloLancar) * distFinal;
                    const finalY = player.y + Math.sin(anguloLancar) * distFinal;
                    if (isInRiver(finalX, finalY)) {
                        player.angle = anguloLancar;
                        player.anzolDestX = finalX; player.anzolDestY = finalY;
                        player.attacking = true; player.atkTimer = weapons[7].speed;
                        tocarSom(SONS.agua_anzol, { x: finalX, y: finalY });
                    }
                }
            }
            touchAim.active = false; touchAim.id = null; touchAim.dx = 0; touchAim.dy = 0;
            setTimeout(() => { if (!touchAim.active) state.touchAttack = false; }, 120);
        }
    }
  }, { passive: false });
  
  canvas.addEventListener("touchcancel", () => {
      touchMove.active = false; touchMove.dx = 0; touchMove.dy = 0;
      touchAim.active = false; touchAim.dx = 0; touchAim.dy = 0;
      state.touchAttack = false;
  });
  window.addEventListener("blur", () => {
      touchMove.active = false; touchMove.dx = 0; touchMove.dy = 0;
      touchAim.active = false; touchAim.dx = 0; touchAim.dy = 0;
      state.touchAttack = false;
  });
}
export const gpCursorPos = { x: 640, y: 360, ativo: false };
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
    const botoes = pad.buttons.map(b => (b.pressed || b.value > 0.5));
    const anteriores = gpBotoesAnteriores[pad.index] || [];
    const apertouAgora = (i) => botoes[i] && !anteriores[i];

    const resultado = {
moveX, moveY, aimX, aimY,
atacar: botoes[7] || botoes[0],
colocarEstrutura: apertouAgora(7) || apertouAgora(0),
comer: apertouAgora(2) || apertouAgora(6), // Quadrado / X(Xbox) ou L2
abrirMochila: apertouAgora(3),
cima: apertouAgora(12),
baixo: apertouAgora(13),
esquerda: apertouAgora(14),
direita: apertouAgora(15),
confirmar: apertouAgora(0),
voltar: apertouAgora(1),
abrirCrafting: apertouAgora(9),
slotAnterior: apertouAgora(4),
proximoSlot: apertouAgora(5)
};
    gpBotoesAnteriores[pad.index] = botoes;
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
  }

if (k === "f") {
      const temTocha = player.slots.some(s => s && s.id === "torch");
      if (temTocha) {
          if (player.accessory === "torch") {
              player.accessory = null;
              hintSystem.show("TOCHA DESEQUIPADA DO CORPO", "tip");
              tocarSom(SONS.selecionar);
          } else {
              player.accessory = "torch";
              hintSystem.show("TOCHA EQUIPADA NO CORPO! (Mão livre)", "tip");
              tocarSom(SONS.tocha_equipar);
          }
      } else {
          hintSystem.show("VOCÊ NÃO TEM UMA TOCHA NA MOCHILA!", "alert");
      }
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
          state.placingCampfire = false;
          fecharAtaques();
      }
  }

  if (k === "r") {
      if (state.placingStructure === "wall_wood") {
          const passos = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
          const nomes = ["ESPINHOS P/ CIMA", "ESPINHOS P/ DIREITA", "ESPINHOS P/ BAIXO", "ESPINHOS P/ ESQUERDA"];
          const idx = passos.findIndex(a => Math.abs(a - state.currentStructureAngle) < 0.1);
          const prox = (idx + 1) % 4;
          state.currentStructureAngle = passos[prox];
          tocarSom(SONS.selecionar);
          hintSystem.show(`CERCA: ${nomes[prox]}`, "tip");
      } else if (state.placingStructure === "gate_wood") {
          state.currentStructureAngle = (Math.abs(state.currentStructureAngle) < 0.1) ? Math.PI / 2 : 0;
          tocarSom(SONS.selecionar);
          hintSystem.show(Math.abs(state.currentStructureAngle) < 0.1 ? "PORTÃO: HORIZONTAL" : "PORTÃO: VERTICAL", "tip");
      }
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
      let slotAntigo = state.activeSlot;
      state.activeSlot = numKey - 1;
      tocarSom(SONS.selecionar);
      const itemNoSlot = player.slots[state.activeSlot];
      const armaAnterior = player.weapon;
      player.weapon = getWeaponIndexFromKey(itemNoSlot ? itemNoSlot.id : "hand");
      if (slotAntigo !== state.activeSlot && (armaAnterior === 7 || state.isFishing || pescaGame.ativa) && player.weapon !== 7) {
          resetPesca(true);
      }
  }
};

window.addEventListener("contextmenu", e => {
    e.preventDefault();
    const itemAtivo = player.slots[state.activeSlot];
    const consumiveis = ["apple", "grape", "pepper", "meat", "small_meat", "fish", "fish_small", "fish_big", "coconut"];
    if (!state.inventoryOpen && !state.craftingOpen && itemAtivo && consumiveis.includes(itemAtivo.id)) {
        tentarComerFruta();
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
    if (!state.isGameStarted || player.dead) return;
    if (e.button === 2) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    if (corPicker.ativo) { tratarCliqueSeletorCor(mx, my); return; }

    if (my >= canvas.height - 95 && !state.craftingOpen && !state.inventoryOpen) {
        const slotSize = 75, gap = 12;
        const totalW = (HOTBAR_SIZE * slotSize) + ((HOTBAR_SIZE - 1) * gap);
        const startX = (canvas.width - totalW) / 2;

        for (let i = 0; i < HOTBAR_SIZE; i++) {
            let sx = startX + i * (slotSize + gap);
            if (mx >= sx && mx <= sx + slotSize) {
                state.activeSlot = i;
                const itemNoSlot = player.slots[state.activeSlot];
                const armaAnterior = player.weapon;
                player.weapon = getWeaponIndexFromKey(itemNoSlot ? itemNoSlot.id : "hand");
                if (armaAnterior === 7 && player.weapon !== 7) resetPesca(true);
                fecharAtaques();
                player.bowCharge = 0;
                tocarSom(SONS.selecionar);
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
        const Linv = getInvLayout();
        const slotSize = Linv.S, gap = Linv.g, centerX = canvas.width / 2, gridStartY = Linv.backY;
        const startX_M = centerX - (5 * (slotSize + gap)) / 2;

        if (Linv.chestOn) {
            for (let i = 0; i < (Linv.chestLen || 10); i++) {
                const cx = startX_M + (i % 5) * (slotSize + gap);
                const cy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
                if (mx >= cx && mx <= cx + slotSize && my >= cy && my <= cy + slotSize) {
                    handleChestSlotClick(i);
                    return;
                }
            }
        }
        for (let i = 0; i < 20; i++) {
            let idx = i + 7;
            let x = startX_M + (i % 5) * (slotSize + gap);
            let y = gridStartY + Math.floor(i / 5) * (slotSize + gap);
            if (mx >= x && mx <= x + slotSize && my >= y && my <= y + slotSize) {
                handleSlotMovement(idx);
                return;
            }
        }
        const hs = 75, hg = 12, tw = (7 * hs) + (6 * hg);
        const hx_start = (canvas.width - tw) / 2, hy_start = canvas.height - 95;
        for (let i = 0; i < 7; i++) {
            let sx = hx_start + i * (hs + hg);
            if (mx >= sx && mx <= sx + hs && my >= hy_start && my <= hy_start + hs) {
                handleSlotMovement(i);
                return;
            }
        }
        if (player.draggingItem) droparItemArrastado();
        return;
    }

    if (tentarAbrirBau(mx + camX(), my + camY())) return;

    if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
        const posEst = calcularPosicaoEstrutura(state.placingStructure, mx + camX(), my + camY(), state.currentStructureAngle);
        const worldX = posEst.x;
        const worldY = posEst.y;

        if (posEst.naAgua) {
            hintSystem.show(state.placingStructure === "campfire" ? "NÃO É POSSÍVEL ACENDER FOGUEIRA NA ÁGUA!" : "NÃO É POSSÍVEL CONSTRUIR NA ÁGUA!", "alert");
            tocarSom(SONS.erro);
            return;
        }
        if (posEst.bloqueado) {
            hintSystem.show("ESPAÇO BLOQUEADO POR OUTRO OBJETO!", "alert");
            tocarSom(SONS.erro);
            return;
        }

        const dist = Math.hypot(worldX - player.x, worldY - player.y);
        if (dist <= 220) {
            if (state.placingStructure === "campfire") {
                const novaFogueira = {
                    type: "campfire", x: worldX, y: worldY,
                    r: 30, hp: 420, maxHp: 420, alive: true, fuel: 1000, id: gerarIdEstrutura()
                };
                state.resources.push(novaFogueira);
                SpatialGrid.insertStatic(novaFogueira);
                enviarEstrutura(novaFogueira);
            } else if (state.placingStructure === "wall_wood") {
                const novaCerca = {
                    type: "wall_wood", x: worldX, y: worldY,
                    r: 24, hp: 400, maxHp: 400, alive: true,
                    angle: state.currentStructureAngle, id: gerarIdEstrutura()
                };
                state.resources.push(novaCerca);
                SpatialGrid.insertStatic(novaCerca);
                enviarEstrutura(novaCerca);
            } else if (state.placingStructure === "gate_wood") {
                const novoPortao = {
                    type: "gate_wood", x: worldX, y: worldY,
                    r: 24, hp: 450, maxHp: 450, alive: true,
                    angle: state.currentStructureAngle, id: gerarIdEstrutura(),
                    ownerId: getMeuSocketId(), clanId: player.clanId || null
                };
                state.resources.push(novoPortao);
                SpatialGrid.insertStatic(novoPortao);
                enviarEstrutura(novoPortao);
            } else if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
                colocarEstruturaBase(state.placingStructure, worldX, worldY);
            }

            gastarDoInventario(state.placingStructure, 1);
            tocarSom(state.placingStructure === "campfire" ? SONS.fogueira_colocar : SONS.carpintaria, { x: worldX, y: worldY });

            const itemAindaNaMao = player.slots[state.activeSlot];
            if (!itemAindaNaMao || itemAindaNaMao.id !== state.placingStructure) {
                state.placingStructure = null;
            }
            return;
        }
    } else {
        const worldMouseX = mx + camX();
        const worldMouseY = my + camY();

        if (weapons[player.weapon].style === "fishing_rod") {
            mouse.down = false;
            if (pescaGame.ativa) { pescaPuxar(); return; }
            if (state.isFishing || player.attacking) return;
            if (isInRiver(worldMouseX, worldMouseY)) {
                const dx = worldMouseX - player.x, dy = worldMouseY - player.y;
                const distFinal = Math.min(Math.hypot(dx, dy), 250);
                player.anzolDestX = player.x + Math.cos(player.angle) * distFinal;
                player.anzolDestY = player.y + Math.sin(player.angle) * distFinal;
                player.attacking = true;
                player.atkTimer = weapons[player.weapon].speed;
                tocarSom(SONS.agua_anzol, { x: player.anzolDestX, y: player.anzolDestY });
            } else {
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
export function atualizarControleMenusEAcoes(gp, dt) {
    if (!gp) { gpCursorPos.ativo = false; return; }

    // 1. Navegação com Analógico Direito (ou D-Pad) dentro de Craft / Mochila / Seletor de Cor
    if (corPicker.ativo || state.craftingOpen || state.inventoryOpen) {
        gpCursorPos.ativo = true;
        if (gpCursorPos.x < 0 || gpCursorPos.x > canvas.width) gpCursorPos.x = canvas.width / 2;
        if (gpCursorPos.y < 0 || gpCursorPos.y > canvas.height) gpCursorPos.y = canvas.height / 2;

        let dx = Math.abs(gp.aimX) > 0.18 ? gp.aimX : 0;
        let dy = Math.abs(gp.aimY) > 0.18 ? gp.aimY : 0;
        if (gp.esquerda) dx = -1;
        if (gp.direita) dx = 1;
        if (gp.cima) dy = -1;
        if (gp.baixo) dy = 1;

        if (dx !== 0 || dy !== 0 || gp.confirmar) {
            gpCursorPos.ativo = true;
            if (gpCursorPos.x < 0 || gpCursorPos.x > canvas.width) gpCursorPos.x = canvas.width / 2;
            if (gpCursorPos.y < 0 || gpCursorPos.y > canvas.height) gpCursorPos.y = canvas.height / 2;

            gpCursorPos.x = Math.max(0, Math.min(canvas.width, gpCursorPos.x + dx * 11 * dt));
            gpCursorPos.y = Math.max(0, Math.min(canvas.height, gpCursorPos.y + dy * 11 * dt));

            const rect = canvas.getBoundingClientRect();
            mouse.x = rect.left + (gpCursorPos.x / canvas.width) * rect.width;
            mouse.y = rect.top + (gpCursorPos.y / canvas.height) * rect.height;
        }
        if (state.craftingOpen && (gp.proximoSlot || gp.slotAnterior)) {
            const totalPages = getCraftTotalPages();
            state.craftPage = gp.proximoSlot
                ? (state.craftPage + 1) % totalPages
                : (state.craftPage - 1 + totalPages) % totalPages;
            tocarSom(SONS.selecionar);
        }

        if (gp.confirmar) {
            const cx = gpCursorPos.x, cy = gpCursorPos.y;
            if (corPicker.ativo) {
                tratarCliqueSeletorCor(cx, cy);
            } else if (state.craftingOpen) {
                checkCraftClick(cx, cy);
            } else if (state.inventoryOpen) {
                const Linv = getInvLayout();
                const slotSize = Linv.S, gap = Linv.g, centerX = canvas.width / 2, gridStartY = Linv.backY;
                const startX_M = centerX - (5 * (slotSize + gap)) / 2;
                let clicou = false;
                if (Linv.chestOn) {
                    for (let i = 0; i < (Linv.chestLen || 10); i++) {
                        const sx = startX_M + (i % 5) * (slotSize + gap);
                        const sy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
                        if (cx >= sx && cx <= sx + slotSize && cy >= sy && cy <= sy + slotSize) {
                            handleChestSlotClick(i); clicou = true; break;
                        }
                    }
                }
                for (let i = 0; i < 20 && !clicou; i++) {
                    const sx = startX_M + (i % 5) * (slotSize + gap);
                    const sy = gridStartY + Math.floor(i / 5) * (slotSize + gap);
                    if (cx >= sx && cx <= sx + slotSize && cy >= sy && cy <= sy + slotSize) {
                        handleSlotMovement(i + 7); clicou = true; break;
                    }
                }
                if (!clicou) {
                    const hs = 75, hg = 12, tw = (7 * hs) + (6 * hg);
                    const hx_start = (canvas.width - tw) / 2, hy_start = canvas.height - 95;
                    for (let i = 0; i < 7; i++) {
                        const sx = hx_start + i * (hs + hg);
                        if (cx >= sx && cx <= sx + hs && cy >= hy_start && cy <= hy_start + hs) {
                            handleSlotMovement(i); break;
                        }
                    }
                }
            }
        }

        if (gp.voltar) {
            if (state.craftingOpen) state.craftingOpen = false;
            else if (state.inventoryOpen) fecharInventario();
            tocarSom(SONS.selecionar);
        }
        return;
    }

    gpCursorPos.ativo = false;

    // 2. Comer ou Girar Cerca/Portão no jogo (Quadrado / L2)
    if (gp.comer) {
        if (state.placingStructure === "wall_wood") {
            const passos = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
            const idx = passos.findIndex(a => Math.abs(a - state.currentStructureAngle) < 0.1);
            state.currentStructureAngle = passos[(idx + 1) % 4];
            tocarSom(SONS.selecionar);
        } else if (state.placingStructure === "gate_wood") {
            state.currentStructureAngle = (Math.abs(state.currentStructureAngle) < 0.1) ? Math.PI / 2 : 0;
            tocarSom(SONS.selecionar);
        } else {
            const consumiveis = ["apple", "grape", "pepper", "meat", "small_meat", "fish", "fish_small", "fish_big", "coconut"];
            const itemAtual = player.slots[state.activeSlot];
            if (itemAtual && consumiveis.includes(itemAtual.id)) {
                tentarComerFruta();
            } else {
                // Se não estiver segurando comida, come a primeira fruta/carne da hotbar (0..6)
                for (let i = 0; i < HOTBAR_SIZE; i++) {
                    if (player.slots[i] && consumiveis.includes(player.slots[i].id)) {
                        const prev = state.activeSlot;
                        state.activeSlot = i;
                        tentarComerFruta();
                        if (player.slots[prev]) state.activeSlot = prev;
                        break;
                    }
                }
            }
        }
    }

    // 3. Colocar estrutura na frente do player com R2 ou X
    if (state.placingStructure && gp.colocarEstrutura) {
        const posEst = calcularPosicaoEstrutura(
            state.placingStructure,
            player.x + Math.cos(player.angle) * 55,
            player.y + Math.sin(player.angle) * 55,
            state.currentStructureAngle
        );
        const posX = posEst.x;
        const posY = posEst.y;
        if (posEst.naAgua) {
            hintSystem.show(state.placingStructure === "campfire" ? "NÃO É POSSÍVEL ACENDER FOGUEIRA NA ÁGUA!" : "NÃO É POSSÍVEL CONSTRUIR NA ÁGUA!", "alert");
            tocarSom(SONS.erro);
            return;
        }
        if (posEst.bloqueado) {
            hintSystem.show("ESPAÇO BLOQUEADO POR OUTRO OBJETO!", "alert");
            tocarSom(SONS.erro);
            return;
        }
        if (state.placingStructure === "campfire") {
            const fog = { type: "campfire", x: posX, y: posY, r: 30, hp: 420, maxHp: 420, alive: true, fuel: 1000, id: gerarIdEstrutura() };
            state.resources.push(fog); SpatialGrid.insertStatic(fog); enviarEstrutura(fog);
        } else if (state.placingStructure === "wall_wood" || state.placingStructure === "gate_wood") {
            const tipo = state.placingStructure;
            const est = tipo === "wall_wood"
                ? { type: "wall_wood", x: posX, y: posY, r: 24, hp: 400, maxHp: 400, alive: true, angle: state.currentStructureAngle, id: gerarIdEstrutura() }
                : { type: "gate_wood", x: posX, y: posY, r: 24, hp: 450, maxHp: 450, alive: true, angle: state.currentStructureAngle, id: gerarIdEstrutura(), ownerId: getMeuSocketId(), clanId: player.clanId || null };
            state.resources.push(est); SpatialGrid.insertStatic(est); enviarEstrutura(est);
        } else if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
            colocarEstruturaBase(state.placingStructure, posX, posY);
        }
        gastarDoInventario(state.placingStructure, 1);
        tocarSom(state.placingStructure === "campfire" ? SONS.fogueira_colocar : SONS.carpintaria, { x: posX, y: posY });
    }
    // 4. Pescar com a Vara no controle (R2 ou X)
    if (player.weapon === 7 && gp.colocarEstrutura) {
        if (pescaGame.ativa) {
            pescaPuxar();
        } else if (!state.isFishing && !player.attacking) {
            const fx = player.x + Math.cos(player.angle) * 140;
            const fy = player.y + Math.sin(player.angle) * 140;
            if (isInRiver(fx, fy)) {
                player.anzolDestX = fx;
                player.anzolDestY = fy;
                player.attacking = true;
                player.atkTimer = weapons[7].speed;
                tocarSom(SONS.agua_anzol, { x: fx, y: fy });
            }
        }
    }
}