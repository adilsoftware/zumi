// 🎮 ENTRADAS: teclado, mouse, toque (mobile) e controle (Gamepad)

import { SONS, getAudioContext, tocarSom } from '../audio/sounds.js';
import { HOTBAR_SIZE } from '../core/constants.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { isInRiver, isInSand } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { canvas, gpBotoesAnteriores, isMobile, state } from '../core/state.js';
import { ESTRUTURAS_ATRAVESSAVEIS, ESTRUTURAS_BASE, camX, camY, cancelarPescaria, colocarEstruturaBase, corPicker, fecharAtaques, gastarDoInventario, pescaGame, pescaPuxar, player, resetPesca, tentarComerFruta } from '../entities/player.js';
import { hintSystem } from './hud.js';
import { MENU_TOGGLE_COOLDOWN, checkCraftClick, fecharInventario, getCraftItemPos, getDisplayRecipes, getInvLayout, handleChestSlotClick, handleSlotMovement, renascerNaCama, tentarAbrirBau, tratarCliqueSeletorCor, tryCraft } from './menus.js';
import { abrirChat, enviarEstrutura, gerarIdEstrutura } from '../net/multiplayer.js';

function getTouchPos(touch){
  const rect = canvas.getBoundingClientRect();
  return {
    x: touch.clientX - rect.left,
    y: touch.clientY - rect.top
  };
}
// ===== MOBILE CONTROLS =====
export let touchMove = { active:false, id:null, startX:0, startY:0, dx:0, dy:0 };
export let touchAim  = { active:false, id:null, startX:0, startY:0, dx:0, dy:0 };
export let joystick = {
  radius: 55,
  knobRadius: 22};
let touchBuildTap = { startX: 0, startY: 0, time: 0 };
// === CONTROLES MOBILE 100% CALIBRADOS E RESPONSIVOS ===
if(isMobile){
  canvas.addEventListener("touchstart", e => {
    getAudioContext();
    if (!state.isGameStarted) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    for (const t of e.changedTouches) {
      const tx = (t.clientX - rect.left) * scaleX;
      const ty = (t.clientY - rect.top) * scaleY;

      // 🎨 Seletor de cor do Localizador aberto: o toque só vale para ele
      if (corPicker.ativo) { tratarCliqueSeletorCor(tx, ty); continue; }

      // ⚙️ Botão de Ajustes (Topo Direito)
      const cfgX = canvas.width - 240, cfgY = 15, cfgW = 60, cfgH = 60;
      if (tx >= cfgX && tx <= cfgX + cfgW && ty >= cfgY && ty <= cfgY + cfgH) {
          state.craftingOpen = false;
          state.inventoryOpen = false;
          state.placingCampfire = false;
          state.layoutSelect.value = state.keyboardLayout;
          if (document.getElementById("musicToggle")) {
              document.getElementById("musicToggle").checked = state.musicEnabled;
          }
          state.configPanel.style.display = "flex";
          tocarSom(SONS.selecionar);
          continue;
      }
      // 💬 Botão de Chat (Topo Direito)
      const chatX = canvas.width - 310, chatY = 15, chatW = 60, chatH = 60;
      if (tx >= chatX && tx <= chatX + chatW && ty >= chatY && ty <= chatY + chatH) {
          abrirChat(keys, mouse);
          tocarSom(SONS.selecionar);
          continue;
      }
      // 🎣 Minigame de pesca: toque na metade direita (fora da hotbar) puxa a linha
      if (!state.inventoryOpen && !state.craftingOpen && player.weapon === 7 && pescaGame.ativa &&
          tx > canvas.width * 0.5 && ty < canvas.height - 95) {
          pescaPuxar();
          continue;
      }

      // 🎒 1. SE A MOCHILA ESTIVER ABERTA
      if (state.inventoryOpen) {
          // Botão FECHAR Mochila (Topo Esquerdo)
          if (tx >= 20 && tx <= 160 && ty >= 20 && ty <= 75) {
              fecharInventario();
              tocarSom(SONS.selecionar);
              continue;
          }

         const centerX = canvas.width / 2;
          const Linv = getInvLayout();   // mesmo layout usado no desenho
          const slotSize = Linv.S;
          const gap = Linv.g;
          const gridStartY = Linv.backY;
          const startX_M = centerX - (5 * (slotSize + gap)) / 2;

          let clicouSlot = false;

          // Slots do Baú (se estiver aberto)
          if (Linv.chestOn) {
              for (let i = 0; i < 10; i++) {
                  const cx = startX_M + (i % 5) * (slotSize + gap);
                  const cy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
                  if (tx >= cx && tx <= cx + slotSize && ty >= cy && ty <= cy + slotSize) {
                      handleChestSlotClick(i);
                      clicouSlot = true;
                      break;
                  }
              }
          }
          // Slots da Mochila (7 ao 26)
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

          // Slots da Hotbar inferior (0 a 6) enquanto a mochila está aberta
          if (!clicouSlot) {
              const hs = 70, hg = 12;
              const tw = (7 * hs) + (6 * hg);
              const hx_start = (canvas.width - tw) / 2;
              const hy_start = canvas.height - 95;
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

      // 🔨 2. SE O CRAFTING ESTIVER ABERTO
      if (state.craftingOpen) {
          // Botão FECHAR Crafting (Topo Esquerdo)
          if (tx >= 20 && tx <= 160 && ty >= 20 && ty <= 80) {
              state.craftingOpen = false;
              tocarSom(SONS.selecionar);
              continue;
          }

          // Botão de Passar Página (Seta na Direita)
          const arrowX = canvas.width - 90;
          const arrowY = canvas.height / 2;
          if (Math.hypot(tx - arrowX, ty - arrowY) <= 50) {
              state.craftPage = (state.craftPage + 1) % 3;
              tocarSom(SONS.selecionar);
              continue;
          }

          // Toque nos Cards de Criação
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

      // 🍏 3. BOTÃO DE COMER (Mesmas coordenadas calibradas)
      const eatBtnSize = 95;
      const eatBtnX = canvas.width - 150;
      const eatBtnY = canvas.height - 310;
      if (tx >= eatBtnX && tx <= eatBtnX + eatBtnSize && ty >= eatBtnY && ty <= eatBtnY + eatBtnSize) {
          tentarComerFruta();
          continue;
      }

      // 🟢 4. BOTÃO CRAFTING (Topo)
      const bw = 150, bh = 70, bx = (canvas.width / 2) - 155, by = 15;
      if (tx >= bx && tx <= bx + bw && ty >= by && ty <= by + bh) {
          if (Date.now() - state.lastMenuToggleTime >= MENU_TOGGLE_COOLDOWN) {
              state.lastMenuToggleTime = Date.now();
              state.craftingOpen = true;
              fecharAtaques();
          }
          continue;
      }

      // 🔵 5. BOTÃO ITENS (Topo)
      const bw_i = 150, bh_i = 70, bx_i = (canvas.width / 2) + 5, by_i = 15;
      if (tx >= bx_i && tx <= bx_i + bw_i && ty >= by_i && ty <= by_i + bh_i) {
          if (Date.now() - state.lastMenuToggleTime >= MENU_TOGGLE_COOLDOWN) {
              state.lastMenuToggleTime = Date.now();
              state.inventoryOpen = true;
              fecharAtaques();
          }
          continue;
      }

      // 📦 6. TOQUE NA HOTBAR INFERIOR (Equipar slots 1 a 7)
      if (ty >= canvas.height - 95) {
          const slotSize = 75, gap = 12;
          const totalW = (7 * slotSize) + (6 * gap);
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

      // 🔄 BOTÃO DE ROTACIONAR CERCA NO MOBILE
      if (state.placingStructure === "wall_wood") {
          const rotBtnX = canvas.width - 240, rotBtnY = canvas.height - 310, rotBtnSize = 75;
          if (tx >= rotBtnX && tx <= rotBtnX + rotBtnSize && ty >= rotBtnY && ty <= rotBtnY + rotBtnSize) {
              state.currentStructureAngle = (state.currentStructureAngle === 0) ? Math.PI / 2 : 0;
              tocarSom(SONS.selecionar);
              continue;
          }
      }

      // 📦 Toque num baú próximo (sem estrutura na mão): abre o baú
      if (tentarAbrirBau(tx + camX(), ty + camY())) continue;

      // Salva o momento e posição exata do toque
      touchBuildTap.startX = tx;
      touchBuildTap.startY = ty;
      touchBuildTap.time = Date.now();

 // 🕹️ 8. ANALÓGICO DUPLO: ESQUERDA = ANDAR | DIREITA = MIRA E ATAQUE CONTÍNUO
      if (tx < canvas.width / 2) {
          if (!touchMove.active) {
              touchMove.active = true;
              touchMove.id = t.identifier;
              touchMove.startX = tx;
              touchMove.startY = ty;
              touchMove.dx = 0;
              touchMove.dy = 0;
          }
      } else {
          // Tocou no lado direito: ativa o analógico e engatilha o ataque imediatamente!
          touchAim.active = true;
          touchAim.id = t.identifier;
          touchAim.startX = tx;
          touchAim.startY = ty;
          touchAim.dx = 0;
          touchAim.dy = 0;
          state.touchAttack = true; // Bate no primeiro toque, sem atraso!

          if (player.weapon === 7) { 
              // Salva o alvo do toque para lançar no toque seco
              touchAim.fishingTargetX = tx;
              touchAim.fishingTargetY = ty;
              touchAim.touchStartTime = Date.now();
          } else {
              state.touchAttack = true;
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

        // Analógico Esquerdo (Movimento)
        if (t.identifier === touchMove.id) {
            touchMove.dx = tx - touchMove.startX;
            touchMove.dy = ty - touchMove.startY;
        }

        // Analógico Direito (Mira e Ataque com armas normais)
        if (t.identifier === touchAim.id) {
            touchAim.dx = tx - touchAim.startX;
            touchAim.dy = ty - touchAim.startY;

            // Mira com precisão instantânea na inclinação do analógico direito:
            if (Math.hypot(touchAim.dx, touchAim.dy) > 4) {
                player.angle = Math.atan2(touchAim.dy, touchAim.dx);
            }
            state.touchAttack = true; // Mantém o ataque contínuo enquanto o dedo estiver na tela
        }
    }
  }, { passive: false });

canvas.addEventListener("touchend", e => {
    if (!state.isGameStarted) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
        // Colocação com Toque Rápido no Mobile (lado esquerdo ou direito):
        if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;
            const endX = (t.clientX - rect.left) * scaleX;
            const endY = (t.clientY - rect.top) * scaleY;
            const distMovida = Math.hypot(endX - touchBuildTap.startX, endY - touchBuildTap.startY);
            const tempoToque = Date.now() - touchBuildTap.time;

            // Constrói se o toque foi um clique seco (menos de 300ms e dedo não arrastou mais de 30px)
            if (distMovida < 30 && tempoToque < 300) {
                const spawnDist = 55;
                let posX = player.x + Math.cos(player.angle) * spawnDist;
                let posY = player.y + Math.sin(player.angle) * spawnDist;

                if (state.placingStructure === "campfire" && isInRiver(posX, posY)) {
                    hintSystem.show("NÃO É POSSÍVEL ACENDER FOGUEIRA NA ÁGUA!", "alert");
                    tocarSom(SONS.erro);
                } else if (ESTRUTURAS_BASE.includes(state.placingStructure) && isInRiver(posX, posY)) {
                    hintSystem.show("NÃO É POSSÍVEL CONSTRUIR NA ÁGUA!", "alert");
                    tocarSom(SONS.erro);
                } else {
                    if (state.placingStructure === "campfire") {
    const novaFogueira = {
        type: "campfire", x: posX, y: posY,
        r: 30, hp: 180, maxHp: 180, alive: true, fuel: 1000, id: gerarIdEstrutura()
    };
    state.resources.push(novaFogueira);
    SpatialGrid.insertStatic(novaFogueira); // <--- ADICIONE ESTA LINHA
    enviarEstrutura(novaFogueira);
} 
                        else if (state.placingStructure === "wall_wood") {
                        // 🧲 ENCAIXE INTELIGENTE NO MOBILE
                        const cercaPerto = state.resources.find(r => r.alive && r.type === "wall_wood" && Math.hypot(posX - r.x, posY - r.y) < 48);
                        if (cercaPerto) {
                            const anguloAlvo = cercaPerto.angle || 0;
                            if (state.currentStructureAngle === anguloAlvo) {
                                if (anguloAlvo === 0) { 
                                    posX = cercaPerto.x + (posX > cercaPerto.x ? 44 : -44);
                                    posY = cercaPerto.y;
                                } else {                
                                    posX = cercaPerto.x;
                                    posY = cercaPerto.y + (posY > cercaPerto.y ? 44 : -44);
                                }
                            } else {
                                posX = cercaPerto.x + (posX > cercaPerto.x ? 22 : -22);
                                posY = cercaPerto.y + (posY > cercaPerto.y ? 22 : -22);
                            }
                        }
                        const novaCerca = {
        type: "wall_wood", x: posX, y: posY,
        r: 24, hp: 400, maxHp: 400, alive: true,
        angle: state.currentStructureAngle, id: gerarIdEstrutura()
    };
    state.resources.push(novaCerca);
    SpatialGrid.insertStatic(novaCerca); // <--- ADICIONE ESTA LINHA
    enviarEstrutura(novaCerca);
} else if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
                        colocarEstruturaBase(state.placingStructure, posX, posY);
}

                    gastarDoInventario(state.placingStructure, 1);
                    tocarSom(SONS.fogueira_colocar);

                    const itemAindaNaMao = player.slots[state.activeSlot];
                    if (!itemAindaNaMao || itemAindaNaMao.id !== state.placingStructure) {
                        state.placingStructure = null;
                    }
                }
            }
        }
        if (t.identifier === touchMove.id) {
            touchMove.active = false;
            touchMove.id = null;
            touchMove.dx = 0;
            touchMove.dy = 0;
        }
        if (t.identifier === touchAim.id) {
            // LANÇAMENTO DE ANZOL POR TOQUE SECO NO CELULAR (AO SOLTAR O DEDO)
            if (player.weapon === 7 && !state.isFishing && touchAim.fishingTargetX !== undefined) {
                const duracaoToque = Date.now() - (touchAim.touchStartTime || 0);
                if (duracaoToque < 350) { // Toque rápido: lança a linha!
                    const worldTouchX = touchAim.fishingTargetX + camX();
                    const worldTouchY = touchAim.fishingTargetY + camY();

                    const dx = worldTouchX - player.x;
                    const dy = worldTouchY - player.y;
                    const distClique = Math.hypot(dx, dy);
                    const distFinal = Math.min(distClique, 220);
                    const anguloLancar = Math.atan2(dy, dx);

                    const finalX = player.x + Math.cos(anguloLancar) * distFinal;
                    const finalY = player.y + Math.sin(anguloLancar) * distFinal;

                    if (isInRiver(finalX, finalY)) {
                        player.angle = anguloLancar;
                        player.anzolDestX = finalX;
                        player.anzolDestY = finalY;
                        player.attacking = true;
                        player.atkTimer = weapons[7].speed;
                        tocarSom(SONS.agua_anzol);
                    }
                }
            }

            touchAim.active = false;
            touchAim.id = null;
            touchAim.dx = 0;
            touchAim.dy = 0;
            setTimeout(() => {
                if (!touchAim.active) state.touchAttack = false;
            }, 120);
        }
    }
  }, { passive: false });
  
  // Se receber notificação ou minimizar, reseta os toques para o boneco não ficar andando sozinho:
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
// --- ENTRADAS, CONTROLES E EVENTOS DO JOGO ---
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

    const moveX = ax(pad.axes[0] || 0);
    const moveY = ax(pad.axes[1] || 0);
    const aimX = ax(pad.axes[2] || 0);
    const aimY = ax(pad.axes[3] || 0);

    // Mapeamento "standard" do Gamepad API: funciona tanto em controle de PC (Xbox-like)
    // quanto em PS4/PS5 quando o Chrome/Edge reconhece o padrão (X=0, Círculo=1, Quadrado=2,
    // Triângulo=3, L1=4, R1=5, L2=6, R2=7, Share=8, Options=9).
    const botoes = pad.buttons.map(b => (b.pressed || b.value > 0.5));
    const anteriores = gpBotoesAnteriores[pad.index] || [];
    const apertouAgora = (i) => botoes[i] && !anteriores[i];

    const resultado = {
        moveX, moveY, aimX, aimY,
        atacar: botoes[7] || botoes[0],   // R2/RT (gatilho) ou X/Cross
        abrirMochila: apertouAgora(3),    // Triângulo/Y
        cima: apertouAgora(12),           // D-Pad (navegação da mochila/baú)
        baixo: apertouAgora(13),
        esquerda: apertouAgora(14),
        direita: apertouAgora(15),
        confirmar: apertouAgora(0),       // X/Cross/A: pegar/soltar item (e voltar à cama na tela de morte)
        voltar: apertouAgora(1),          // Círculo/B: fecha a mochila
        abrirCrafting: apertouAgora(9),   // Options/Start
        slotAnterior: apertouAgora(4),    // L1/LB
        proximoSlot: apertouAgora(5)      // R1/RB
    };

    gpBotoesAnteriores[pad.index] = botoes;
    return resultado;
}
onkeydown = e => {
    if (document.activeElement && document.activeElement.id === "chatInput") return;
  if (e.key === "Enter" && state.isGameStarted && !player.dead && !state.inventoryOpen && !state.craftingOpen) {
      e.preventDefault();
      abrirChat(keys, mouse);
      return;
  }
  // 🛏️ Tela de morte com cama: Enter volta para a cama
  if (e.key === "Enter" && state.bedRespawnDisponivel && player.dead) { e.preventDefault(); renascerNaCama(); return; }
  // CORREÇÃO DO BUG: Se o jogo ainda não começou (câmera rodando no menu), ignora qualquer entrada do teclado!
  if (!state.isGameStarted) return;

  // EXIGÊNCIA CRAZYGAMES: Impede que a página do navegador role ao apertar Espaço, Setas do Teclado ou Tab [1.2.9]
  if (["space", "arrowup", "arrowdown", "arrowleft", "arrowright", "tab"].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }

  if (e.repeat) return; // 🔥 Bloqueia a repetição nativa do teclado ao segurar a tecla!
  
  const k = e.key.toLowerCase();
  keys[k] = true;

  // Sistema de Corrida (Shift)
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    keys.shift = true;
  }
if (k === "f") {
    const temTocha = player.slots.some(s => s && s.id === "torch");
    if (temTocha) {
        if (player.accessory === "torch") {
            player.accessory = null;
            hintSystem.show("TOCHA DESEQUIPADA DO CORPO", "tip");
        } else {
            player.accessory = "torch";
            hintSystem.show("TOCHA EQUIPADA NO CORPO! (Mão livre)", "tip");
        }
        tocarSom(SONS.selecionar);
    } else {
        hintSystem.show("VOCÊ NÃO TEM UMA TOCHA NA MOCHILA!", "alert");
    }
    return;
}
// C -> Abre/Fecha Crafting
if (k === "c") {
    if (state.configPanel && state.configPanel.style.display === "flex") return;
    if (Date.now() - state.lastMenuToggleTime < MENU_TOGGLE_COOLDOWN) return;
    state.lastMenuToggleTime = Date.now();
    state.craftingOpen = !state.craftingOpen;
    if (state.craftingOpen) {
        fecharInventario(); // Devolve item se a mochila estava aberta
        fecharAtaques();
    }
}

// E -> Abre/Fecha Mochila
if (k === "e") {
    if (state.configPanel && state.configPanel.style.display === "flex") return;
    if (Date.now() - state.lastMenuToggleTime < MENU_TOGGLE_COOLDOWN) return;
    state.lastMenuToggleTime = Date.now();
    
    if (state.inventoryOpen) {
        fecharInventario(); // Devolve o item com segurança ao fechar
    } else {
        state.inventoryOpen = true;
        state.craftingOpen = false;
        state.placingCampfire = false;
        fecharAtaques();
    }
}
if (k === "r") {
      if (state.placingStructure === "wall_wood") {
          state.currentStructureAngle = (state.currentStructureAngle === 0) ? Math.PI / 2 : 0;
          tocarSom(SONS.selecionar);
          hintSystem.show(state.currentStructureAngle === 0 ? "CERCA: HORIZONTAL" : "CERCA: VERTICAL", "tip");
      }
  }

  if (k === "1" || k === "2" || k === "3" || k === "e") { 
      cancelarPescaria();
  }
  // ATALHOS DA HOTBAR (1 a 7) - Funciona mesmo correndo com SHIFT!
const numKey = e.code.startsWith("Digit") 
    ? parseInt(e.code.replace("Digit", "")) 
    : (e.code.startsWith("Numpad") ? parseInt(e.code.replace("Numpad", "")) : null);

// ATALHOS DA HOTBAR (1 a 7) - Cancela o travamento de armas anteriores
if (numKey >= 1 && numKey <= 7) {
    let slotAntigo = state.activeSlot;
    state.activeSlot = numKey - 1;
    tocarSom(SONS.selecionar);
    
    const itemNoSlot = player.slots[state.activeSlot];
    player.weapon = getWeaponIndexFromKey(itemNoSlot ? itemNoSlot.id : "hand");

    // Se trocou de slot, limpa o cooldown imediatamente para não travar o ataque
    if (slotAntigo !== state.activeSlot) {
        resetPesca(true);
        player.atkTimer = 0;
        player.attacking = false;
    }
}
}
// Botão Direito do Mouse:
window.addEventListener("contextmenu", e => {
    e.preventDefault(); 
    
    // Se estiver no jogo segurando fruta, carne, peixe ou coco: COME!
    const itemAtivo = player.slots[state.activeSlot];
    const consumiveis = ["apple", "grape", "pepper", "meat", "fish", "coconut"];
    if (!state.inventoryOpen && !state.craftingOpen && itemAtivo && consumiveis.includes(itemAtivo.id)) {
        tentarComerFruta();
        return;
    }
});
onkeyup = e => {
    if (document.activeElement && document.activeElement.id === "chatInput") return;
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    keys.shift = false;
  }
};
if(!isMobile){
  onmousemove = e => { mouse.x = e.clientX; mouse.y = e.clientY; };
  onmouseup = () => { mouse.down = false; };
}
canvas.addEventListener("mousedown", e => {
    if (!state.isGameStarted) return;
    if (e.button === 2) return; 

    // 1. PRIMEIRO definimos as coordenadas
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    // 🎨 Seletor de cor do Localizador aberto: o clique só vale para ele
    if (corPicker.ativo) { tratarCliqueSeletorCor(mx, my); return; }

    // 2. DEPOIS verificamos a Hotbar (para não dar erro de variável indefinida)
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
                  
                  if (armaAnterior === 7 && player.weapon !== 7) {
                      resetPesca(true);
                  }
                  
                  // Trava o ataque imediato para o arco não atirar sozinho:
                  fecharAtaques();
                  player.bowCharge = 0;
                  
                  tocarSom(SONS.selecionar);
                  return;
              }
        }
        fecharAtaques();
        return; 
    }
    // --- CLIQUE NO BOTÃO DE AJUSTES ⚙️ NO CANVAS ---
if (state.isGameStarted && !isMobile && !state.inventoryOpen && !state.craftingOpen) {
    if (mx >= 20 && mx <= 180 && my >= 25 && my <= 65) {
        e.stopPropagation();
        tocarSom(SONS.selecionar);
        
        // FECHA QUALQUER OUTRO MENU NA MESMA HORA:
        state.craftingOpen = false;
        state.inventoryOpen = false;
        state.placingCampfire = false;
        
        state.layoutSelect.value = state.keyboardLayout;
        state.configPanel.style.display = "flex";
        fecharAtaques();
        return;
    }
}
    if (state.craftingOpen) {
        checkCraftClick(mx, my);
        return; 
    }

    if (state.inventoryOpen) {
        const Linv = getInvLayout();   // mesmo layout usado no desenho
        const slotSize = Linv.S;
        const gap = Linv.g;
        const centerX = canvas.width / 2;
        const gridStartY = Linv.backY;

        // 0. Detectar cliques nos slots do Baú (se estiver aberto)
        const startX_M = centerX - (5 * (slotSize + gap)) / 2;
        if (Linv.chestOn) {
            for (let i = 0; i < 10; i++) {
                const cx = startX_M + (i % 5) * (slotSize + gap);
                const cy = Linv.chestY + Math.floor(i / 5) * (slotSize + gap);
                if (mx >= cx && mx <= cx + slotSize && my >= cy && my <= cy + slotSize) {
                    handleChestSlotClick(i);
                    return;
                }
            }
        }

        // 1. Detectar cliques na Mochila (Grid 4x5)
        for (let i = 0; i < 20; i++) {
            let idx = i + 7;
            let x = startX_M + (i % 5) * (slotSize + gap);
            let y = gridStartY + Math.floor(i / 5) * (slotSize + gap);
            if (mx >= x && mx <= x + slotSize && my >= y && my <= y + slotSize) {
                handleSlotMovement(idx);
                return;
            }
        }

        // 2. Detectar cliques na Hotbar EXTERNA
        const hs = 70, hg = 12;
        const tw = (7 * hs) + (6 * hg);
        const hx_start = (canvas.width - tw) / 2;
        const hy_start = canvas.height - 95; // <- CORRIGIDO DE 90 PARA 95

        for (let i = 0; i < 7; i++) {
            let sx = hx_start + i * (hs + hg);
            if (mx >= sx && mx <= sx + hs && my >= hy_start && my <= hy_start + hs) {
                handleSlotMovement(i);
                return;
            }
        }
        return; 
    }
    
    // 📦 Clique num baú próximo (sem estrutura na mão): abre o baú
    if (tentarAbrirBau(mx + camX(), my + camY())) return;

    // 1. Lógica de colocar fogueira no chão:
    const temFogueira = player.slots.some(s => s && s.id === "campfire");
// COLOCAÇÃO UNIVERSAL DE CONSTRUÇÕES NO PC COM BLOQUEIO DE ÁGUA E ENCAIXE
    if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
        let worldX = mx + camX();
        let worldY = my + camY();

        // 🌊 BLOQUEIO DE FOGUEIRA NA ÁGUA:
        if (state.placingStructure === "campfire" && isInRiver(worldX, worldY)) {
            hintSystem.show("NÃO É POSSÍVEL ACENDER FOGUEIRA NA ÁGUA!", "alert");
            tocarSom(SONS.erro);
            return;
        }

        // 🌊 Localizador, cabana e cama também não podem ser colocados na água
        if (ESTRUTURAS_BASE.includes(state.placingStructure) && isInRiver(worldX, worldY)) {
            hintSystem.show("NÃO É POSSÍVEL CONSTRUIR NA ÁGUA!", "alert");
            tocarSom(SONS.erro);
            return;
        }

        // 🧲 ENCAIXE INTELIGENTE DA CERCA: se clicar perto de outra cerca, alinha certinho
        if (state.placingStructure === "wall_wood") {
            const cercaPerto = state.resources.find(r => r.alive && r.type === "wall_wood" && Math.hypot(worldX - r.x, worldY - r.y) < 48);
            if (cercaPerto) {
                // Alinha perfeitamente ao lado ou acima sem sobrepor
                const angulo = cercaPerto.angle || 0;
                if (angulo === 0) {
                    worldX = cercaPerto.x + (worldX > cercaPerto.x ? 44 : -44);
                    worldY = cercaPerto.y;
                } else {
                    worldX = cercaPerto.x;
                    worldY = cercaPerto.y + (worldY > cercaPerto.y ? 44 : -44);
                }
            }
        }

        // Bloqueio para não nascer dentro de pedras ou árvores
        const dentroDeMaterial = state.resources.some(r => r.alive && r.type !== "stick" && r.type !== "feather" && !ESTRUTURAS_ATRAVESSAVEIS.includes(r.type) && Math.hypot(worldX - r.x, worldY - r.y) < (r.r + 15));
        if (dentroDeMaterial) {
            hintSystem.show("ESPAÇO BLOQUEADO POR OUTRO OBJETO!", "alert");
            tocarSom(SONS.erro);
            return;
        }

        const dist = Math.hypot(worldX - player.x, worldY - player.y);
        if (dist <= 220) {
            if (state.placingStructure === "campfire") {
    const novaFogueira = {
        type: "campfire", x: worldX, y: worldY,
        r: 30, hp: 180, maxHp: 180, alive: true, fuel: 1000, id: gerarIdEstrutura()
    };
    state.resources.push(novaFogueira);
    SpatialGrid.insertStatic(novaFogueira); // <--- ADICIONE ESTA LINHA
    enviarEstrutura(novaFogueira);
} else if (state.placingStructure === "wall_wood") {
                // 🧲 ENCAIXE INTELIGENTE DA CERCA (Conecta em Quina ou Reta)
                const cercaPerto = state.resources.find(r => r.alive && r.type === "wall_wood" && Math.hypot(worldX - r.x, worldY - r.y) < 48);
                if (cercaPerto) {
                    const anguloAlvo = cercaPerto.angle || 0;
                    if (state.currentStructureAngle === anguloAlvo) {
                        if (anguloAlvo === 0) { 
                            worldX = cercaPerto.x + (worldX > cercaPerto.x ? 44 : -44);
                            worldY = cercaPerto.y;
                        } else {                
                            worldX = cercaPerto.x;
                            worldY = cercaPerto.y + (worldY > cercaPerto.y ? 44 : -44);
                        }
                    } else {
                        worldX = cercaPerto.x + (worldX > cercaPerto.x ? 22 : -22);
                        worldY = cercaPerto.y + (worldY > cercaPerto.y ? 22 : -22);
                    }
                }
                const novaCerca = {
        type: "wall_wood", x: worldX, y: worldY,
        r: 24, hp: 400, maxHp: 400, alive: true,
        angle: state.currentStructureAngle, id: gerarIdEstrutura()
    };
    state.resources.push(novaCerca);
    SpatialGrid.insertStatic(novaCerca); // <--- ADICIONE ESTA LINHA
    enviarEstrutura(novaCerca);
} else if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
                colocarEstruturaBase(state.placingStructure, worldX, worldY);
}
            gastarDoInventario(state.placingStructure, 1);
            tocarSom(SONS.fogueira_colocar);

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
            // 🎣 Com a vara, o clique é tratado EXCLUSIVAMENTE pela pesca:
            // nunca liga o ataque geral (mouse.down), então não há soco paralelo cancelando a linha.
            mouse.down = false;

            // Minigame ativo: o clique puxa a linha no ritmo
            if (pescaGame.ativa) { pescaPuxar(); return; }

            // Linha já na água esperando o peixe: o clique não recasta nem cancela
            if (state.isFishing || player.attacking) return;

            // LANÇAMENTO DA LINHA (Válido no Rio ou Beira da Areia)
            if (isInRiver(worldMouseX, worldMouseY) || isInSand(worldMouseX, worldMouseY)) {
                const dx = worldMouseX - player.x;
                const dy = worldMouseY - player.y;
                const distClique = Math.hypot(dx, dy);
                const maxRange = 250;
                const distFinal = Math.min(distClique, maxRange);

                player.anzolDestX = player.x + Math.cos(player.angle) * distFinal;
                player.anzolDestY = player.y + Math.sin(player.angle) * distFinal;

                player.attacking = true;
                player.atkTimer = weapons[player.weapon].speed;
                tocarSom(SONS.agua_anzol);
            } else {
                resetPesca(true);
            }
            return;
        } else {
            mouse.down = true;
        }
    }
});
// Impede o zoom com Ctrl + Rodinha do mouse
window.addEventListener("wheel", (e) => {
    if (e.ctrlKey) {
        e.preventDefault();
    }
}, { passive: false });

// Impede o zoom com teclas de atalho (Ctrl + '+' ou '-')
window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && (e.key === "+" || e.key === "-" || e.key === "=" || e.key === "0")) {
        e.preventDefault();
    }
});