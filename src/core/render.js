// 🎨 RENDERIZAÇÃO (um frame) — só coordena; os desenhos ficam em ./render/
import { camX, camY, player } from '../entities/player.js';
import { getWorldZoom } from './camera.js';
import { canvas, ctx, isMobile, state } from './state.js';
import { desenharAbelhas, desenharPassaros, desenharPeixes } from './render/animais.js';
import { desenharAguas, desenharDecoracaoChao, desenharSolo } from './render/terreno.js';
import { desenharAtmosferaMenu } from './render/menuInicial.js';
import { desenharAvisosTopo, desenharIndicadorDanoDirecional, desenharSetasMarcadoresBase, desenharTextosFlutuantes } from './render/avisos.js';
import { desenharCena, visibleCampfires } from './render/cena.js';
import { drawBossFx } from '../render/bossFx.js';
import { desenharFantasmaConstrucao } from './render/construcao.js';
import { desenharHUDPC } from './render/hudPC.js';
import { desenharMinerios, desenharMontanhasBase } from './render/montanhas.js';
import { desenharNinhos, desenharTocas } from './render/tocas.js';
import { desenharNoite, desenharSombrasNuvens, desenharVagalumes, desenharVinhetaVidaBaixa } from './render/noite.js';
import { desenharOutrosJogadores } from '../net/multiplayer.js';
import { desenharProjeteis } from './render/projeteis.js';
import { desenharAlertaStatusMenus, drawAimJoystick, drawBloodMoonText, drawHints, drawHotbar, drawJoystick, drawLuaBanner, drawLuaIndicador, drawMinigamePesca, drawMobileHUD, drawTemperatureUI } from '../ui/hud.js';
import { drawAtmosphereEffects, drawWeather } from '../world/weather.js';
import { drawCraftingMenu, drawFullscreenInventory, drawSeletorCorMarker } from '../ui/menus.js';
import { drawExplosoes, drawGroundEffects, drawParticles } from '../entities/particles.js';

const _worldView = { width: 1280, height: 720 };

export function draw() {
  const now = Date.now();
  const cLeft = camX();
  const cTop = camY();
  const cWidth = canvas.width;
  const cHeight = canvas.height;
  const zoom = getWorldZoom(cWidth, cHeight);
  const vW = cWidth / zoom;
  const vH = cHeight / zoom;

  ctx.save(); // Salva o estado da tela antes de tremer

  if (state.screenShake > 0) {
    const dx = (Math.random() - 0.5) * state.screenShake;
    const dy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(dx, dy);
  }

  ctx.clearRect(0, 0, cWidth, cHeight);

  // Camadas do mundo com zoom proporcional a area da tela
  ctx.save();
  if (zoom !== 1) ctx.scale(zoom, zoom);

  desenharSolo(cLeft, cTop, vW, vH);
  desenharDecoracaoChao(now, cLeft, cTop, vW, vH);
  desenharMontanhasBase(cLeft, cTop, vW, vH);
  desenharAguas(now, cLeft, cTop, vW, vH);
  desenharPeixes(now, cLeft, cTop, vW, vH);
  desenharMinerios(cLeft, cTop, vW, vH, now);
  desenharTocas(now, cLeft, cTop, vW, vH);
  desenharNinhos(false, cLeft, cTop, vW, vH);
  drawGroundEffects();
  ctx.save();
  ctx.translate(-cLeft, -cTop);
  drawBossFx(ctx);
  ctx.restore();

  desenharCena(now, cLeft, cTop, vW, vH);
  desenharNinhos(true, cLeft, cTop, vW, vH);
  desenharSombrasNuvens(now, cLeft, cTop, vW, vH);
  desenharPassaros(now, cLeft, cTop, vW, vH);
  desenharAbelhas(now, cLeft, cTop, vW, vH);
  desenharProjeteis(cLeft, cTop, vW, vH);
  drawParticles();
  desenharTextosFlutuantes(now, cLeft, cTop, vW, vH);
  desenharFantasmaConstrucao(now, cLeft, cTop, vW, vH);

  if (!state.isGameStarted) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    desenharNoite(now, cLeft, cTop, vW, vH, visibleCampfires);
    ctx.restore();
  } else {
    desenharNoite(now, cLeft, cTop, vW, vH, visibleCampfires);
  }
  desenharVagalumes(cLeft, cTop, vW, vH);

  drawExplosoes();
  if (state.isGameStarted && !player.dead && !state.craftingOpen && !state.inventoryOpen) {
    desenharIndicadorDanoDirecional(now, cLeft, cTop);
  }
  _worldView.width = vW;
  _worldView.height = vH;
  drawWeather(ctx, _worldView, cLeft, cTop);
  ctx.restore(); // Fim do zoom de mundo: HUD fica 1:1 nitida na resolucao da tela

  drawMinigamePesca();
  drawLuaIndicador();
  drawLuaBanner();
  drawBloodMoonText();
  desenharAvisosTopo(cWidth);
  drawAtmosphereEffects(ctx, canvas, state.dt, state.isGameStarted || state.isSpectatingMenu, player, state.isBloodMoon, state.isDay, state.worldTime, state.dayCount, state.currentMoon);
  desenharVinhetaVidaBaixa(now, cWidth, cHeight);
  desenharHUDPC(now, cLeft, cTop, cWidth, cHeight);

  const isConfigAberto = state.configPanel && state.configPanel.style.display === "flex";

  if (!player.dead) {
    drawHints();
    drawTemperatureUI();

    if (isMobile) {
      drawMobileHUD();
      drawJoystick();
      drawAimJoystick();
    }

    if (!isConfigAberto) {
      if (state.craftingOpen) {
        drawCraftingMenu();
      } else if (state.inventoryOpen) {
        drawFullscreenInventory();
      }
    }
    if (isConfigAberto || state.craftingOpen || state.inventoryOpen) {
      desenharAlertaStatusMenus(now);
    }
  }
  if (state.isGameStarted) {
    if (!player.dead && !state.craftingOpen && !state.inventoryOpen) {
      desenharSetasMarcadoresBase(cLeft, cTop, cWidth, cHeight);
    }
    drawHotbar();
    drawSeletorCorMarker();
    desenharOutrosJogadores(ctx, cLeft, cTop);
  }
  
  // 🌄 Tela inicial: clima de pôr do sol, feixes de luz, pólen e folhas por cima do mapa
  if (!state.isGameStarted) desenharAtmosferaMenu(now, cWidth, cHeight);
  ctx.restore();
}
