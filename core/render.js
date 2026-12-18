// 🎨 RENDERIZAÇÃO (um frame) — só coordena; os desenhos ficam em ./render/
import { camX, camY, player } from '../entities/player.js';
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
import { drawAimJoystick, drawBloodMoonText, drawHints, drawHotbar, drawJoystick, drawLuaBanner, drawLuaIndicador, drawMinigamePesca, drawMobileHUD, drawTemperatureUI } from '../ui/hud.js';
import { drawAtmosphereEffects, drawWeather } from '../world/weather.js';
import { drawCraftingMenu, drawFullscreenInventory, drawSeletorCorMarker } from '../ui/menus.js';
import { drawExplosoes, drawGroundEffects, drawParticles } from '../entities/particles.js';

export function draw() {
  const now = Date.now();
  const cLeft = camX();
  const cTop = camY();
  const cWidth = canvas.width;
  const cHeight = canvas.height;

  ctx.save(); // Salva o estado da tela antes de tremer

  // Se houver tremor ativo, desloca a renderização do Canvas de forma caótica
  if (state.screenShake > 0) {
    const dx = (Math.random() - 0.5) * state.screenShake;
    const dy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(dx, dy);
  }

 ctx.clearRect(0, 0, cWidth, cHeight);
  // A ordem abaixo é a ordem das camadas: o que vem depois fica por cima
  desenharSolo(cLeft, cTop, cWidth, cHeight);
  desenharDecoracaoChao(now, cLeft, cTop, cWidth, cHeight);
  desenharMontanhasBase(cLeft, cTop, cWidth, cHeight);
  desenharAguas(now, cLeft, cTop, cWidth, cHeight);
  desenharPeixes(now, cLeft, cTop, cWidth, cHeight);
  desenharMinerios(cLeft, cTop, cWidth, cHeight, now);
  desenharTocas(now, cLeft, cTop, cWidth, cHeight);
  desenharNinhos(false, cLeft, cTop, cWidth, cHeight);
  drawGroundEffects();
  ctx.save();
  ctx.translate(-cLeft, -cTop);
  drawBossFx(ctx);
  ctx.restore();

  desenharCena(now, cLeft, cTop, cWidth, cHeight);
  desenharNinhos(true, cLeft, cTop, cWidth, cHeight);
  desenharSombrasNuvens(now, cLeft, cTop, cWidth, cHeight);
  desenharPassaros(now, cLeft, cTop, cWidth, cHeight);
  desenharAbelhas(now, cLeft, cTop, cWidth, cHeight);
  desenharProjeteis(cLeft, cTop, cWidth, cHeight);
  drawParticles();
  desenharTextosFlutuantes(now, cLeft, cTop, cWidth, cHeight);
  desenharFantasmaConstrucao(now, cLeft, cTop, cWidth, cHeight);

  if (!state.isGameStarted) {
    ctx.save();
    ctx.globalAlpha = 0.45; // no menu a escuridão fica suave e transparente para ver o mapa ao vivo!
    desenharNoite(now, cLeft, cTop, cWidth, cHeight, visibleCampfires);
    ctx.restore();
  } else {
    desenharNoite(now, cLeft, cTop, cWidth, cHeight, visibleCampfires);
  }
  desenharVagalumes(cLeft, cTop);

  drawExplosoes();
  drawMinigamePesca();
  drawLuaIndicador();
  drawLuaBanner();
  drawBloodMoonText();
  desenharAvisosTopo(cWidth);
  drawWeather(ctx, canvas, cLeft, cTop);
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
  }
  if (state.isGameStarted) {
    if (!player.dead && !state.craftingOpen && !state.inventoryOpen) {
      desenharSetasMarcadoresBase(cLeft, cTop, cWidth, cHeight);
      desenharIndicadorDanoDirecional(now, cLeft, cTop);
    }
    drawHotbar();
    drawSeletorCorMarker();
    desenharOutrosJogadores(ctx, cLeft, cTop);
  }
  
  // 🌄 Tela inicial: clima de pôr do sol, feixes de luz, pólen e folhas por cima do mapa
  if (!state.isGameStarted) desenharAtmosferaMenu(now, cWidth, cHeight);
  ctx.restore();
}
