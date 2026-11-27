// 🎨 RENDERIZAÇÃO (um frame)
import { MAP, MOUNTAIN_COLOR, NIGHT_DURATION, SAND_COLOR, SAND_WIDTH } from './constants.js';
import { desenharBau, desenharCabana, desenharCama, desenharMarcadorBase, desenharSacola } from '../ui/drawings.js';
import { circularRiver, mountains, rivers } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { drawAtmosphereEffects, drawWeather } from '../world/weather.js';
import { arrows, bCtx, birds, breuCanvas, bushes, canvas, ctx, fireflies, fishes, flowers, groundDetails, isLowPerf, isMobile, jaguars, lCtx, lightCanvas, particles, rabbitHoles, state, zombieSpits } from './state.js';
import { luaMult } from '../entities/enemies.js';
import { drawExplosoes } from '../entities/particles.js';
import { ESTRUTURAS_BASE, camX, camY, drawPlayer, marcadoresBase, player } from '../entities/player.js';
import { drawAlgae, drawRock } from '../entities/wildlife.js';
import { drawAimJoystick, drawBloodMoonText, drawHints, drawHotbar, drawJoystick, drawLuaBanner, drawLuaIndicador, drawMinigamePesca, drawMobileHUD, drawTemperatureUI } from '../ui/hud.js';
import { mouse } from '../ui/input.js';
import { drawCraftingMenu, drawFullscreenInventory, drawSeletorCorMarker } from '../ui/menus.js';
import { desenharBalaoFala, desenharOutroJogador, desenharOutrosJogadores, 
nomeComTag, otherPlayers, podeAtravessarPortao } from '../net/multiplayer.js';

const stars = [];
for(let i=0;i<400;i++){
  stars.push({x: Math.random()*canvas.width, y: Math.random()*canvas.height, s: Math.random()*2, a: Math.random()*0.8});
}
const depthSortList = [];
export function draw(){
  ctx.save(); // Salva o estado da tela antes de tremer

  // Se houver tremor ativo, desloca a renderização do Canvas de forma caótica
  if (state.screenShake > 0) {
      const dx = (Math.random() - 0.5) * state.screenShake;
      const dy = (Math.random() - 0.5) * state.screenShake;
      ctx.translate(dx, dy);
  }

  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#3f8f4d"; ctx.fillRect(-camX(),-camY(),MAP,MAP);
  
const cLeft = camX(), cTop = camY();
const wind = Math.sin(Date.now() * 0.0025) * 0.25;
const cosW = Math.cos(wind);
const sinW = Math.sin(wind);
const renderDecorItem = (item) => {
if (item.x < cLeft - 50 || item.x > cLeft + canvas.width + 50 ||
item.y < cTop - 50 || item.y > cTop + canvas.height + 50) return;
const rx = item.x - cLeft;
const ry = item.y - cTop;
if (item._dk === "f" || (!item._dk && item.size !== undefined && item.type === undefined)) {
const petalaR = item.size * 0.85;
const distPetala = item.size * 1.05;
ctx.fillStyle = item.color;
for (let p = 0; p < 4; p++) {
const ang = (Math.PI / 2) * p;
ctx.beginPath();
ctx.arc(rx + Math.cos(ang) * distPetala, ry + Math.sin(ang) * distPetala, petalaR, 0, Math.PI * 2);
ctx.fill();
}
ctx.fillStyle = "#f1c40f";
ctx.beginPath();
ctx.arc(rx, ry, item.size * 0.7, 0, Math.PI * 2);
ctx.fill();
} else if (item.type === "pebble") {
ctx.fillStyle = "#3c3c3c";
ctx.globalAlpha = 0.22;
ctx.beginPath();
ctx.arc(rx, ry, item.size * 0.6, 0, Math.PI * 2);
ctx.fill();
ctx.globalAlpha = 1.0;
} else {
ctx.strokeStyle = item.color;
ctx.lineWidth = 1.8;
ctx.lineCap = "round";
ctx.beginPath();
ctx.moveTo(rx, ry);
ctx.lineTo(rx - sinW * item.size, ry - cosW * item.size);
ctx.moveTo(rx, ry);
ctx.lineTo(rx + (-0.55 * cosW + 0.75 * sinW) * item.size, ry + (-0.55 * sinW - 0.75 * cosW) * item.size);
ctx.moveTo(rx, ry);
ctx.lineTo(rx + (0.55 * cosW + 0.75 * sinW) * item.size, ry + (0.55 * sinW - 0.75 * cosW) * item.size);
ctx.stroke();
}
};
if (state.decorGrid && state.decorGrid.size > 0) {
const cx0 = Math.floor((cLeft - 50) / 500);
const cx1 = Math.floor((cLeft + canvas.width + 50) / 500);
const cy0 = Math.floor((cTop - 50) / 500);
const cy1 = Math.floor((cTop + canvas.height + 50) / 500);
for (let cx = cx0; cx <= cx1; cx++) {
for (let cy = cy0; cy <= cy1; cy++) {
const cell = state.decorGrid.get(cx + "," + cy);
if (!cell) continue;
for (let k = 0; k < cell.length; k++) renderDecorItem(cell[k]);
}
}
} else {
groundDetails.forEach(renderDecorItem);
flowers.forEach(renderDecorItem);
}

  ctx.fillStyle = SAND_COLOR; 
  ctx.fillRect(rivers[0].x-camX(), rivers[0].y-SAND_WIDTH-camY(), rivers[0].w, rivers[0].h + (SAND_WIDTH*2));
  ctx.beginPath(); ctx.arc(circularRiver.x-camX(), circularRiver.y-camY(), circularRiver.r + SAND_WIDTH, 0, Math.PI*2); ctx.fill();

  ctx.fillStyle=rivers[0].color;
  ctx.fillRect(rivers[0].x-camX(), rivers[0].y-camY(), rivers[0].w, rivers[0].h);
  ctx.beginPath(); ctx.arc(circularRiver.x-camX(), circularRiver.y-camY(), circularRiver.r, 0, Math.PI*2); ctx.fill();
  // --- INÍCIO DO LOOP DE RECURSOS CORRIGIDO ---
  state.resources.forEach(res => {
    if(!res.alive) return;

    // 🟢 CORREÇÃO: Se for fogueira, damos uma folga maior (250px) para as brasas e o fogo não sumirem!
    let margem = (res.type === "campfire") ? 250 : 100;

    if (res.x < camX() - margem || res.x > camX() + canvas.width + margem ||
        res.y < camY() - margem || res.y > camY() + canvas.height + margem) return;

    const rx = res.x - camX();
    const ry = res.y - camY();

    if(res.type === "stick"){
      ctx.fillStyle = "#8b5a2b";
      ctx.fillRect(
        res.x - 12 - camX(),
        res.y - 3 - camY(),
        24,
        6
      );
    }
    // 🌴 DESENHO DA PALMEIRA TROPICAL (Tronco em gomos e sem sombra no chão)
    if(res.type === "palm") {
      const camXVal = camX();
      const camYVal = camY();

      // 1. Tronco com textura de gomos/anéis de coqueiro (Sem sombra)
      const baseTrunkX = res.x - camXVal;
      const baseTrunkY = res.y + 35 - camYVal;
      const topTrunkX = res.x - camXVal;
      const topTrunkY = res.y - 15 - camYVal;

      ctx.fillStyle = "#5d4037";
      ctx.beginPath();
      ctx.ellipse(baseTrunkX, baseTrunkY, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#795548";
      ctx.beginPath();
      ctx.moveTo(topTrunkX - 6, topTrunkY);
      ctx.lineTo(topTrunkX + 6, topTrunkY);
      ctx.lineTo(baseTrunkX + 9, baseTrunkY);
      ctx.lineTo(baseTrunkX - 9, baseTrunkY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#4e342e";
      ctx.lineWidth = 1.8;
      for (let g = 1; g <= 4; g++) {
          const gy = topTrunkY + (baseTrunkY - topTrunkY) * (g / 5);
          const gw = 6 + g * 0.7;
          ctx.beginPath();
          ctx.moveTo(baseTrunkX - gw, gy);
          ctx.lineTo(baseTrunkX + gw, gy);
          ctx.stroke();
      }

      let leafX = topTrunkX;
      let leafY = topTrunkY;

      // 2. --- NOVA COPA DE FOLHAS PINADAS DETALHADAS ---
      const numFronds = 5; // 5 galhos de palmeira
      
      for (let i = 0; i < numFronds; i++) {
          ctx.save();
          ctx.translate(leafX, leafY);
          
          // Ângulo de rotação dos galhos com um balanço sutil independente para cada um
          let angle = (Math.PI * 2 / numFronds) * i + Math.sin(Date.now() / 600 + i) * 0.08;
          ctx.rotate(angle);

          // Desenha a espinha/talo central do galho de folha (Verde escuro)
          ctx.strokeStyle = "#1b5e20";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(20, -5, 45, 0); // Curva suave do galho
          ctx.stroke();

          // Desenha os folíolos (as folhas finas de palmeira em forma de agulhas)
          ctx.fillStyle = "#2ecc71"; // Verde claro brilhante
          ctx.strokeStyle = "#2ecc71";
          ctx.lineWidth = 2.5;

          // Espalha as agulhas ao longo do galho de forma simétrica
          for (let j = 6; j < 45; j += 4) {
              // As folhas do meio são maiores e as das pontas são menores (onda senoidal)
              let leafLength = 6 + Math.sin((j / 45) * Math.PI) * 11; 
              
              // Folha apontando para cima (Lado esquerdo do talo)
              ctx.beginPath();
              ctx.moveTo(j, -1);
              ctx.lineTo(j - 2, -leafLength); // Leve inclinação para trás
              ctx.stroke();

              // Folha apontando para baixo (Lado direito do talo)
              ctx.beginPath();
              ctx.moveTo(j, 1);
              ctx.lineTo(j - 2, leafLength);
              ctx.stroke();
          }
          ctx.restore();
      }

      // 3. --- NOVO: CACHO DE COCOS NO MIOLO CENTRAL ---
      ctx.fillStyle = "#a1887f"; // Marrom claro
      ctx.strokeStyle = "#5d4037"; // Borda escura
      ctx.lineWidth = 1.5;
      
      // Desenha 3 coquinhos em posições levemente deslocadas para dar volume 3D
      const cocos = [{x: -5, y: -2}, {x: 4, y: -4}, {x: 0, y: 5}];
      cocos.forEach(c => {
          ctx.beginPath();
          ctx.arc(leafX + c.x, leafY + c.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
      });

      // Desenha a barra de vida se sofrer dano (Mantido)
      const hpPct = res.hp / res.maxHp;
      if(hpPct < 1) {
        const barW = 35;
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(res.x - barW/2 - camXVal, res.y - 80 - camYVal, barW, 5);
        ctx.fillStyle = "#6d4c41"; 
        ctx.fillRect(res.x - barW/2 - camXVal, res.y - 80 - camYVal, barW * hpPct, 5);
      }
    }

    // --- DESENHO: FOGUEIRA MELHORADA NO CHÃO ---
    else if(res.type === "campfire"){
        let estaNaMontanha = mountains.some(m => Math.hypot(res.x - m.x, res.y - m.y) <= m.r);
        
        if (!estaNaMontanha) {
            ctx.save();
            ctx.translate(rx, ry); 
            ctx.fillStyle = "#5d4037"; 
            for(let i = 0; i < 8; i++) {
                ctx.save();
                ctx.rotate((i * 45) * Math.PI / 180); 
                ctx.fillRect(-22.5, -4.5, 45, 9); 
                ctx.fillStyle = "#4e342e";
                ctx.fillRect(-22.5, 0, 45, 3);
                ctx.restore();
            }
            ctx.restore();

            const pulo = Math.random() * 7;
            ctx.fillStyle = "#e67e22";
            ctx.beginPath(); ctx.arc(rx, ry - 8, 15 + pulo, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = "#f1c40f";
            ctx.beginPath(); ctx.arc(rx, ry - 8, 8 + pulo * 0.5, 0, Math.PI * 2); ctx.fill();

            if(!state.isDay) {
                ctx.fillStyle = "#ffcc00";
                for(let j = 0; j < 3; j++) {
                    let tempoBrasa = Date.now() * 0.003 + j;
                    let bx = rx + Math.sin(tempoBrasa) * 20;
                    let by = (ry - 15) - (Date.now() * 0.08 + j * 30) % 80;
                    ctx.globalAlpha = 0.8;
                    ctx.fillRect(bx, by, 2.5, 2.5);
                    ctx.globalAlpha = 1.0;
                }
            }
        }
        // Barra de vida da fogueira ao ser atacada
            if (res.hp < (res.maxHp || 300)) {
                const barW = 34, barH = 5;
                ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
                ctx.fillRect(rx - barW/2, ry - 32, barW, barH);
                ctx.fillStyle = "#2ecc71";
                ctx.fillRect(rx - barW/2, ry - 32, (res.hp / (res.maxHp || 300)) * barW, barH);
            }
    } 
// --- DESENHO: CERCA DE PROTEÇÃO (.io Style, Sem Sombra, com Pregos e Profundidade) ---
    else if (res.type === "wall_wood") {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(res.angle || 0);

        // 3 Postes verticais de sustentação com pontas
        [-16, 0, 16].forEach(posX => {
            ctx.fillStyle = "#5d4037"; 
            ctx.beginPath();
            ctx.moveTo(posX - 4, -18);
            ctx.lineTo(posX, -26); 
            ctx.lineTo(posX + 4, -18);
            ctx.lineTo(posX + 4, 10);
            ctx.lineTo(posX - 4, 10);
            ctx.closePath();
            ctx.fill();
            
            ctx.fillStyle = "#6d4c41";
            ctx.fillRect(posX - 2, -18, 4, 28);
        });

        // 2 Travessas horizontais grossas cruzando os postes
        [-6, 4].forEach(posY => {
            ctx.fillStyle = "#8d6e63"; 
            ctx.fillRect(-22, posY - 4, 44, 8);
            ctx.strokeStyle = "#4e342e"; 
            ctx.lineWidth = 1.5;
            ctx.strokeRect(-22, posY - 4, 44, 8);
            
            ctx.fillStyle = "#bdc3c7";
            [-16, 0, 16].forEach(px => {
                ctx.beginPath();
                ctx.arc(px, posY, 1.5, 0, Math.PI * 2);
                ctx.fill();
            });
        });

        if (res.hp < res.maxHp) {
            ctx.rotate(-(res.angle || 0));
            const barW = 34, barH = 5;
            ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
            ctx.fillRect(-barW / 2, -35, barW, barH);
            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(-barW / 2, -35, (res.hp / res.maxHp) * barW, barH);
        }
        ctx.restore();
    }
    else if (res.type === "gate_wood") {
        const aberto = podeAtravessarPortao(res) && Math.hypot(player.x - res.x, player.y - res.y) < 80;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(res.angle || 0);

        // Postes laterais
        ctx.fillStyle = "#5d4037";
        ctx.fillRect(-24, -8, 8, 16);
        ctx.fillRect(16, -8, 8, 16);

        // Folha do portão (gira 75° quando aberto para aliado)
        ctx.save();
        ctx.translate(-16, 0);
        if (aberto) ctx.rotate(-1.3);
        ctx.fillStyle = aberto ? "#a1887f" : "#8d6e63";
        ctx.fillRect(0, -5, 32, 10);
        ctx.strokeStyle = aberto ? "#2ecc71" : "#3e2723";
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -5, 32, 10);
        ctx.fillStyle = "#f1c40f";
        ctx.beginPath(); ctx.arc(26, 0, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        if (res.hp < res.maxHp) {
            ctx.rotate(-(res.angle || 0));
            const barW = 34, barH = 5;
            ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
            ctx.fillRect(-barW / 2, -30, barW, barH);
            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(-barW / 2, -30, (res.hp / res.maxHp) * barW, barH);
        }
        ctx.restore();
    }
    // 🏕️ DESENHO DO TRIO DE BASE
    if (res.type === "base_marker" || res.type === "cabin" || res.type === "bed") {
        ctx.save();
        ctx.translate(rx, ry);
        if (res.type === "base_marker") desenharMarcadorBase(ctx, res.color);
        else if (res.type === "cabin") desenharCabana(ctx);
        else desenharCama(ctx);

        if (res.type !== "base_marker" && res.hp < res.maxHp) {
            const barW = 44, barH = 5, barY = (res.type === "cabin") ? -78 : -40;
            ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
            ctx.fillRect(-barW / 2, barY, barW, barH);
            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(-barW / 2, barY, (res.hp / res.maxHp) * barW, barH);
        }
        ctx.restore();
    }

    // 📦 DESENHO DO BAÚ
    if (res.type === "chest") {
        ctx.save();
        ctx.translate(rx, ry);
        desenharBau(ctx);

        if (res.hp < res.maxHp) {
            const barW = 44, barH = 5, barY = -34;
            ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
            ctx.fillRect(-barW / 2, barY, barW, barH);
            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(-barW / 2, barY, (res.hp / res.maxHp) * barW, barH);
        }

        // Aviso "abrir" quando o jogador está perto o bastante
        if (!state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - res.x, player.y - res.y) < 80) {
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 12px Arial";
            ctx.textAlign = "center";
            ctx.fillText(isMobile ? "TOQUE" : "CLIQUE", 0, -40);
        }
        ctx.restore();
    }

    // 🎒 DESENHO DA SACOLA DE ITENS CAÍDOS
    if (res.type === "loot_bag") {
        ctx.save();
        ctx.translate(rx, ry);
        desenharSacola(ctx);
        if (!state.inventoryOpen && !state.placingStructure && Math.hypot(player.x - res.x, player.y - res.y) < 80) {
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 12px Arial";
            ctx.textAlign = "center";
            ctx.fillText(isMobile ? "TOQUE" : "CLIQUE", 0, -24);
        }
        ctx.restore();
    }

    // 🌱 DESENHO DA PLANTAÇÃO (Enxada) - NOVO
    if (res.type === "plantacao") {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.fillStyle = "#5d4037";
        ctx.beginPath();
        ctx.ellipse(0, 4, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        if (res.ready) {
            const cores = { apple: "#ff4d4d", grape: "#7d3c98", pepper: "#ff0000" };
            ctx.fillStyle = cores[res.fruitId] || "#ff4d4d";
            ctx.beginPath();
            ctx.arc(0, -6, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(-2, -16, 4, 8);
        } else {
            const progresso = Math.min(1, res.growTimer / res.growTime);
            ctx.strokeStyle = "#2ecc71";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, 2);
            ctx.lineTo(0, 2 - 14 * progresso);
            ctx.stroke();

            const barW2 = 26, barH2 = 4;
            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(-barW2 / 2, 14, barW2, barH2);
            ctx.fillStyle = "#8bc34a";
            ctx.fillRect(-barW2 / 2, 14, barW2 * progresso, barH2);
        }
        ctx.restore();
    }

  }); // <--- Fecha o resources.forEach original aqui

  // --- DESENHO DAS MONTANHAS (SEM O LOOP DUPLICADO DE 5.000 ITENS) ---
  mountains.forEach(m => {
      ctx.fillStyle = m.color; 
      ctx.beginPath(); 
      ctx.arc(m.x - camX(), m.y - camY(), m.r, 0, Math.PI * 2); 
      ctx.fill();
      
      m.goldRocks.forEach(gr => drawRock(gr, camX(), camY()));
      m.stoneRocks.forEach(sr => drawRock(sr, camX(), camY()));
      m.ironRocks.forEach(ir => drawRock(ir, camX(), camY()));
  });
// Desenha barra de vida de pedras e ouro que estiverem danificados na tela:
  const visiveisMinerios = SpatialGrid.getNearby(player.x, player.y);
  visiveisMinerios.forEach(res => {
      if (!res.alive || (res.type !== "stone" && res.type !== "iron" && res.type !== "gold")) return;
      const hpPct = res.hp / res.maxHp;
      if (hpPct >= 1) return;

      const barW = 26;
      const barH = 4;
      const x = res.x - barW / 2 - camX();
      const y = res.y - res.r - 12 - camY();

      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(x, y, barW, barH);

      ctx.fillStyle = res.type === "gold" ? "#FFD700" : (res.type === "iron" ? "#cfd8dc" : "#bdc3c7");
      ctx.fillRect(x, y, barW * hpPct, barH);
  });
  // 🟢 CAMADA CORRETA DAS FOGUEIRAS DA MONTANHA
  state.resources.forEach(res => {
      if(res.type === "campfire" && res.alive) {
          // Usamos a mesma margem segura aqui
          if (res.x < camX() - 250 || res.x > camX() + canvas.width + 250 ||
              res.y < camY() - 250 || res.y > camY() + canvas.height + 250) return;

          let estaNaMontanha = mountains.some(m => Math.hypot(res.x - m.x, res.y - m.y) <= m.r);
          
          if(estaNaMontanha) {
              const rx = res.x - camX();
              const ry = res.y - camY();
              
              ctx.save();
              ctx.translate(rx, ry); 
              ctx.fillStyle = "#5d4037"; 
              for(let i = 0; i < 8; i++) {
                  ctx.save();
                  ctx.rotate((i * 45) * Math.PI / 180); 
                  ctx.fillRect(-22.5, -4.5, 45, 9); 
                  ctx.fillStyle = "#4e342e";
                  ctx.fillRect(-22.5, 0, 45, 3);
                  ctx.restore();
              }
              ctx.restore();

              const pulo = Math.random() * 7;
              ctx.fillStyle = "#e67e22";
              ctx.beginPath(); ctx.arc(rx, ry - 8, 15 + pulo, 0, Math.PI * 2); ctx.fill();

              ctx.fillStyle = "#f1c40f";
              ctx.beginPath(); ctx.arc(rx, ry - 8, 8 + pulo * 0.5, 0, Math.PI * 2); ctx.fill();

              if(!state.isDay) {
                  ctx.fillStyle = "#ffcc00";
                  for(let j = 0; j < 3; j++) {
                      let tempoBrasa = Date.now() * 0.003 + j;
                      let bx = rx + Math.sin(tempoBrasa) * 20;
                      let by = (ry - 15) - (Date.now() * 0.08 + j * 30) % 80;
                      ctx.globalAlpha = 0.8;
                      ctx.fillRect(bx, by, 2.5, 2.5);
                      ctx.globalAlpha = 1.0;
                  }
              }
          }
      }
  });

// 🟢 SELETOR TRANSPARENTE (FANTASMA DA FOGUEIRA OU CERCA NO CURSOR OU FRENTE DO JOGADOR)
  if (state.placingStructure && !state.inventoryOpen && !state.craftingOpen) {
      ctx.save();
      let ghostX, ghostY;
      if (isMobile) {
          ghostX = (player.x + Math.cos(player.angle) * 55) - camX();
          ghostY = (player.y + Math.sin(player.angle) * 55) - camY();
      } else {
          const rect = canvas.getBoundingClientRect();
          const scaleX = canvas.width / rect.width;
          const scaleY = canvas.height / rect.height;
          ghostX = (mouse.x - rect.left) * scaleX;
          ghostY = (mouse.y - rect.top) * scaleY;
      }

      ctx.globalAlpha = 0.45;

      if (state.placingStructure === "campfire") {
          ctx.save();
          ctx.translate(ghostX, ghostY);
          ctx.fillStyle = "#5d4037";
          for(let i = 0; i < 8; i++) {
              ctx.save();
              ctx.rotate((i * 45) * Math.PI / 180);
              ctx.fillRect(-22.5, -4.5, 45, 9);
              ctx.restore();
          }
          ctx.fillStyle = "#e67e22";
          ctx.beginPath();
          ctx.arc(0, -8, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
      } else if (state.placingStructure === "wall_wood" || state.placingStructure === "gate_wood") {
          ctx.save();
          ctx.translate(ghostX, ghostY);
          ctx.rotate(state.currentStructureAngle);
          
          [-16, 0, 16].forEach(posX => {
              ctx.fillStyle = "#5d4037";
              ctx.beginPath();
              ctx.moveTo(posX - 4, -18);
              ctx.lineTo(posX, -26);
              ctx.lineTo(posX + 4, -18);
              ctx.lineTo(posX + 4, 10);
              ctx.lineTo(posX - 4, 10);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = "#6d4c41";
              ctx.fillRect(posX - 2, -18, 4, 28);
          });
          [-6, 4].forEach(posY => {
              ctx.fillStyle = "#8d6e63";
              ctx.fillRect(-22, posY - 4, 44, 8);
              ctx.strokeStyle = "#4e342e";
              ctx.lineWidth = 1.5;
              ctx.strokeRect(-22, posY - 4, 44, 8);
              ctx.fillStyle = "#bdc3c7";
              [-16, 0, 16].forEach(px => {
                  ctx.beginPath(); ctx.arc(px, posY, 1.5, 0, Math.PI * 2); ctx.fill();
              });
          });
          
          ctx.restore();
      }
      if (ESTRUTURAS_BASE.includes(state.placingStructure)) {
          ctx.save();
          ctx.translate(ghostX, ghostY);
          if (state.placingStructure === "base_marker") desenharMarcadorBase(ctx, "#bdc3c7");
          else if (state.placingStructure === "cabin") desenharCabana(ctx);
          else if (state.placingStructure === "chest") desenharBau(ctx);
          else desenharCama(ctx);
          ctx.restore();
      }

      ctx.restore();
  }
state.zombies.forEach(z => {
  if(!z.active) return;

  if (z.x > camX() - 100 && z.x < camX() + canvas.width + 100 &&
      z.y > camY() - 100 && z.y < camY() + canvas.height + 100) {

      ctx.save();
      ctx.translate(z.x - camX(), z.y - camY());

      // --- 1. DESENHO DA BARRA DE VIDA DO ZUMBI ---
      if (z.hp < (z.maxHp || 150)) {
          let maxHpVal = z.maxHp || 150;
          let barW = z.r * 1.8;
          let barH = 5;
          let yBarra = -z.r - 12;
          
          ctx.fillStyle = "rgba(0,0,0,0.6)";
          ctx.fillRect(-barW/2, yBarra, barW, barH);
          
          let preenchimento = (z.hp / maxHpVal) * barW;
          ctx.fillStyle = "#2ecc71";
          ctx.fillRect(-barW/2, yBarra, preenchimento, barH);
      }

      ctx.rotate(z.angle || 0); 

      // DEFINIÇÃO DE CORES
      let bodyColor, armColor, handColor, eyeColor;
      if (z.type === "blood") {
          bodyColor = "#800000"; 
          armColor = "#a12222";
          handColor = "#5c1010";
          eyeColor = "#f1c40f";  
      } else {
          bodyColor = state.isBloodMoon ? "#27ae60" : "#218c4d"; 
          armColor = "#2ecc71";
          handColor = "#1e824c";
          eyeColor = "#ffffff";  
      }

      if (z.type === "bomber") {
          bodyColor = "#c0661a"; armColor = "#e67e22"; handColor = "#8a3b0b"; eyeColor = "#ffeb3b";
          if (z.fuse !== undefined && z.fuse >= 0 && Math.floor(Date.now() / 90) % 2 === 0) {
              bodyColor = "#ffffff"; armColor = "#ffe0b2";
          }
      } else if (z.type === "brute") {
          bodyColor = "#3f5b4a"; armColor = "#5f7f6b"; handColor = "#2b3f33"; eyeColor = "#ff5252";
      } else if (z.type === "runner") {
          bodyColor = "#8bab3a"; armColor = "#b5d44a"; handColor = "#6b8a24"; eyeColor = "#ffffff";
      }

      if (z.type === "runner" && z.mutation === "blue_dash") {
          bodyColor = "#3d85a8"; armColor = "#5ca8c9"; handColor = "#265c78"; eyeColor = "#e0f7fa";
      }
      if (z.mutation === "red_eyes") {
          eyeColor = "#ff1744";
      }
      if (z.isMad) {
          eyeColor = "#00ff66"; // verde esmeralda/tóxico nítido, mantendo brilho abaixo da mutação vermelha
      }

      let clothesColor = null;
      if (z.clothesVariant > 0) {
          const coresRoupas = [
              null, 
              "#4b3b8c",
              "#962d2d",
              "#2d2d2d",
              "#e67e22",
              "#d35400",
              "#1abc9c",
              "#eceff1"
          ];
          clothesColor = coresRoupas[z.clothesVariant];
      }

      let swing = (z.attackProgress || 0) * 14; 

      // 2. DESENHO DAS MÃOS GIGANTES
      [1, -1].forEach(lado => {
          ctx.save();
          ctx.translate(z.r - 5 + swing, 13 * lado);
          
          ctx.fillStyle = armColor;
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2); 
          ctx.fill();
          
          ctx.fillStyle = handColor;
          ctx.beginPath();
          ctx.arc(3, 0, 8, 0, Math.PI * 2); 
          ctx.fill();
          
          ctx.restore();
      });

      // 3. CORPO CENTRAL
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = "#144d24";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // GLÂNDULA ÁCIDA BRILHANTE NO PEITO DO SPITTER
      if (z.type === "spitter") {
          ctx.fillStyle = z.mutation === "radioactive" ? "rgba(118, 255, 3, 0.72)" : "rgba(46, 204, 113, 0.4)";
          ctx.beginPath();
          ctx.arc(0, 0, z.r * 0.65, 0, Math.PI * 2);
          ctx.fill();
      }

      // 3.5 DESENHO DAS ROUPAS DINÂMICAS
      if (clothesColor) {
          ctx.fillStyle = clothesColor;
          ctx.beginPath();
          ctx.arc(-z.r * 0.3, 0, z.r * 0.85, -Math.PI/2, Math.PI/2, true);
          ctx.fill();
      }

      // DETALHES VISUAIS DOS NOVOS ZUMBIS
      if (z.type === "bomber") {
          ctx.save();
          if (z.mutation === "toxic") {
              if (!isLowPerf) {
                  ctx.shadowColor = "#76ff03";
                  ctx.shadowBlur = 12 + 6 * Math.sin(Date.now() / 110);
              }
              [-1, 1].forEach(lado => {
                  ctx.fillStyle = "#388e3c";
                  ctx.fillRect(-7, lado * 9 - 5, 14, 10);
                  ctx.fillStyle = "#76ff03";
                  ctx.fillRect(-4, lado * 9 - 2, 8, 4);
              });
          } else {
              if (!isLowPerf) {
                  ctx.shadowColor = "#ff9800";
                  ctx.shadowBlur = 10 + 6 * Math.sin(Date.now() / 120);
              }
              [-1, 0, 1].forEach(i => {
                  ctx.fillStyle = "#c0392b";
                  ctx.fillRect(-6, i * 9 - 4, 12, 8);
                  ctx.fillStyle = "#f1c40f";
                  ctx.fillRect(-6, i * 9 - 1, 12, 2);
              });
          }
          ctx.restore();
          ctx.strokeStyle = "#8d6e63";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-z.r * 0.2, 0); ctx.lineTo(-z.r * 0.2, -z.r - 6); ctx.stroke();
          ctx.fillStyle = (Math.floor(Date.now() / 100) % 2 === 0)
              ? (z.mutation === "toxic" ? "#76ff03" : "#ffeb3b")
              : "#ff5722";
          ctx.beginPath(); ctx.arc(-z.r * 0.2, -z.r - 7, 3 + (z.fuse >= 0 ? 2 : 0), 0, Math.PI * 2); ctx.fill();
      } else if (z.type === "brute") {
          [1, -1].forEach(lado => {
              ctx.fillStyle = "#78909c";
              ctx.beginPath(); ctx.arc(2, lado * z.r * 0.85, 12, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = "#cfd8dc";
              for (let k = -1; k <= 1; k++) {
                  ctx.beginPath();
                  ctx.moveTo(2 + k * 6, lado * (z.r * 0.85 + 8));
                  ctx.lineTo(2 + k * 6 - 3, lado * (z.r * 0.85 + 2));
                  ctx.lineTo(2 + k * 6 + 3, lado * (z.r * 0.85 + 2));
                  ctx.fill();
              }
          });
          ctx.strokeStyle = "#90a4ae";
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(0, 0, z.r * 0.6, -1.0, 1.0); ctx.stroke();
      } else if (z.type === "runner") {
          if (z.mutation === "blue_dash" && z.dashState === "charging") {
              ctx.strokeStyle = "rgba(0, 229, 255, 0.85)";
              ctx.lineWidth = 3;
              ctx.beginPath(); ctx.arc(0, 0, z.r + 5, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.strokeStyle = (z.mutation === "blue_dash")
              ? (z.dashState === "dashing" ? "rgba(0, 229, 255, 0.85)" : "rgba(100, 210, 255, 0.5)")
              : "rgba(220,255,120,0.45)";
          ctx.lineWidth = (z.mutation === "blue_dash" && z.dashState === "dashing") ? 3.5 : 2;
          [-8, 0, 8].forEach(oy => {
              ctx.beginPath(); ctx.moveTo(-z.r - 4, oy); ctx.lineTo(-z.r - 16, oy); ctx.stroke();
          });
      }

      // CICATRIZ NO CRÂNIO
      ctx.strokeStyle = "rgba(10, 30, 15, 0.4)";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-z.r * 0.35, -z.r * 0.3);
      ctx.lineTo(-z.r * 0.1, -z.r * 0.5);
      ctx.stroke();

      // 4. ROSTO E PUPILAS (Sem boca)
      ctx.save();
      if (z.mutation === "red_eyes" && !isLowPerf) {
          ctx.shadowColor = "#ff1744";
          ctx.shadowBlur = 10;
      } else if (z.isMad && !isLowPerf) {
          ctx.shadowColor = "#00e676";
          ctx.shadowBlur = 6;
      }
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(z.r * 0.4, -6, z.mutation === "red_eyes" ? 3.6 : 3, 0, Math.PI * 2); 
      ctx.arc(z.r * 0.4, 6, z.mutation === "red_eyes" ? 3.6 : 3, 0, Math.PI * 2);  
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = z.isMad ? "#006622" : "#ff0000";
      ctx.beginPath();
      ctx.arc(z.r * 0.4 + 1, -6, 1.2, 0, Math.PI * 2);
      ctx.arc(z.r * 0.4 + 1, 6, 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
  }
});
// --- DESENHO DOS GUSPES DO ZUMBI ---
zombieSpits.forEach(s => {
    ctx.save();
    const corProjetil = (s.isFire && s.isRadioactive) ? "#76ff03" : (s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71"));
    ctx.fillStyle = corProjetil;
    if (!isLowPerf) {
        ctx.shadowBlur = (s.isFire || s.isRadioactive) ? 14 : 8;
        ctx.shadowColor = s.isFire ? "#ff5722" : corProjetil;
    }
    ctx.beginPath();
    ctx.arc(s.x - camX(), s.y - camY(), (s.isFire || s.isRadioactive) ? 7.5 : 6, 0, Math.PI * 2);
    ctx.fill();
    if (s.isFire && s.isRadioactive) {
        ctx.strokeStyle = "#ff5722";
        ctx.lineWidth = 2.5;
        ctx.stroke();
    }
    ctx.restore();
});
// --- DESENHO DAS TOCAS NA CAMADA DO CHÃO (sempre abaixo de jogador/árvores/animais) ---
rabbitHoles.forEach(h => {
  if (h.x > camX() - 100 && h.x < camX() + canvas.width + 100 &&
      h.y > camY() - 100 && h.y < camY() + canvas.height + 100) {
    const hx = h.x - camX(), hy = h.y - camY();
    const r = h.r || 18;

    // Monte de terra cavada em volta
    ctx.fillStyle = "#6d4c41";
    ctx.beginPath(); ctx.ellipse(hx, hy + 4, r * 1.35, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();

    // Abertura escura da toca
    ctx.fillStyle = h.occupied ? "#4e342e" : "#2b1d18";
    ctx.beginPath(); ctx.ellipse(hx, hy + 4, r * 0.92, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#3e2723"; ctx.lineWidth = 2; ctx.stroke();

    // Quando ocupada: tampão de terra + orelhinhas discretas lá dentro (indica bloqueio físico)
    if (h.occupied) {
      ctx.fillStyle = "#8d6e63";
      ctx.beginPath(); ctx.ellipse(hx, hy + 5, r * 0.68, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5d4037";
      ctx.beginPath(); ctx.ellipse(hx - 4, hy + 3, 4.5, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx + 4, hy + 3, 4.5, 2.5, 0.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "#1a110e";
      ctx.beginPath(); ctx.ellipse(hx, hy + 5, r * 0.6, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Grumos de terra ao redor
    ctx.fillStyle = "#8d6e63";
    for (let i = 0; i < 5; i++) {
      const ang = i * 1.3 + (h.x % 7);
      ctx.beginPath();
      ctx.arc(hx + Math.cos(ang) * r * 1.12, hy + 4 + Math.sin(ang) * r * 0.72, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Barra de vida se o jogador estiver batendo na toca
    const maxHp = h.maxHp || 800;
    if (h.hp !== undefined && h.hp < maxHp) {
      const bw = 34, bh = 4;
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(hx - bw / 2, hy - r - 10, bw, bh);
      ctx.fillStyle = "#a1887f";
      ctx.fillRect(hx - bw / 2, hy - r - 10, Math.max(0, (h.hp / maxHp) * bw), bh);
    }
  }
});
drawBloodMoonText();
const viewMargin = 120;
  const minX = camX() - viewMargin;
  const maxX = camX() + canvas.width + viewMargin;
  const minY = camY() - viewMargin;
  const maxY = camY() + canvas.height + viewMargin;

  // Reutiliza o array existente sem alocar nova memória (Zero Garbage Collection)
  depthSortList.length = 0;

  for (let i = 0; i < state.resources.length; i++) {
    const r = state.resources[i];
    if (r.alive && r.type === "tree" && r.x > minX && r.x < maxX && r.y > minY && r.y < maxY) {
      r.t = 't';
      depthSortList.push(r);
    }
  }

  for (let i = 0; i < bushes.length; i++) {
    const b = bushes[i];
    if (b.x > minX && b.x < maxX && b.y > minY && b.y < maxY) {
      b.t = 'b';
      depthSortList.push(b);
    }
  }

  player.t = 'p';
  depthSortList.push(player);
  Object.values(otherPlayers).forEach(op => {
    if (op.dead || op.hidden) return;
    if (op.x > minX && op.x < maxX && op.y > minY && op.y < maxY) {
      op.t = 'op';
      depthSortList.push(op);
    }
  });
  depthSortList.sort((a, b) => a.y - b.y);

  depthSortList.forEach(obj => {
    if(obj.t==='b'){
      ctx.fillStyle="#1f7a3a"; ctx.beginPath(); ctx.arc(obj.x-camX(),obj.y-camY(),obj.r,0,Math.PI*2); ctx.fill();
      if(obj.hasFruit) {
          ctx.save();
          for(let i=0; i<3; i++){ 
              let fx = obj.x - camX() + Math.cos(i * 2.1) * 18;
              let fy = obj.y - camY() + Math.sin(i * 2.1) * 18;

              if (obj.variant === "pepper") {
                  // PIMENTA VERMELHA
                  ctx.save();
                  ctx.translate(fx, fy);
                  ctx.rotate(i * 2.1 + 0.5);
                  ctx.fillStyle = "#ff0000";
                  ctx.beginPath();
                  ctx.moveTo(-4, -6); 
                  ctx.bezierCurveTo(6, -8, 8, 8, 0, 12); 
                  ctx.bezierCurveTo(-8, 8, -6, -8, -4, -6); 
                  ctx.fill();
                  ctx.strokeStyle = "#1b5e20"; ctx.lineWidth = 3;
                  ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-1, -11); ctx.stroke();
                  ctx.restore();
              }
              else if (obj.variant === "grape") {
                  // --- UVA ESTILO JOGO .IO (Sóbria, natural e sem cara de emoji) ---
                  ctx.save();
                  ctx.translate(fx, fy);
                  // Cabinho de madeira escuro
                  ctx.fillStyle = "#4a2e18";
                  ctx.fillRect(-1, -7, 2, 4);
                  // Cacho triangular limpo
                  ctx.fillStyle = "#6c3483"; // Roxo uva escuro natural
                  ctx.beginPath();
                  ctx.arc(-3, -3, 3.5, 0, Math.PI*2);
                  ctx.arc(3, -3, 3.5, 0, Math.PI*2);
                  ctx.arc(0, 1, 3.5, 0, Math.PI*2);
                  ctx.arc(0, 5, 2.5, 0, Math.PI*2);
                  ctx.fill();
                  // Tom de luz suave superior (estilo Moomoo/Starve)
                  ctx.fillStyle = "#8e44ad";
                  ctx.beginPath();
                  ctx.arc(-3, -3, 2, 0, Math.PI*2);
                  ctx.arc(3, -3, 2, 0, Math.PI*2);
                  ctx.arc(0, 1, 2, 0, Math.PI*2);
                  ctx.fill();
                  ctx.restore();
              }
              else {
                  // --- 3 MAÇÃS VERMELHAS 100% VISÍVEIS (Cor definida ANTES do desenho!) ---
                  ctx.fillStyle = "#e74c3c"; // Vermelho maçã puro desde a 1ª fruta!
                  ctx.beginPath(); 
                  ctx.arc(fx, fy, 7, 0, Math.PI*2); 
                  ctx.fill();

                  // Cabinho marrom da maçã
                  ctx.fillStyle = "#5d4037";
                  ctx.fillRect(fx - 1, fy - 10, 2, 4);

                  // Brilho leve do topo
                  ctx.fillStyle = "rgba(255,255,255,0.35)"; 
                  ctx.beginPath(); 
                  ctx.arc(fx - 2, fy - 2, 2.2, 0, Math.PI*2); 
                  ctx.fill();
              }
          }
          ctx.restore();
      }
    } else if(obj.t==='t'){
      ctx.fillStyle="#8b5a2b"; ctx.fillRect(obj.x-8-camX(), obj.y + 10-camY(), 16, 30); 
      ctx.fillStyle=obj.color; ctx.beginPath(); ctx.arc(obj.x-camX(), obj.y-camY(), obj.r, 0, Math.PI*2); ctx.fill();
   // ❤️ VIDA DA ÁRVORE (SÓ VISUAL)
if(obj.hp < obj.maxHp){
  const hpPct = obj.hp / obj.maxHp;
  const barW = 34;
  const barH = 5;

  const bx = obj.x - barW/2 - camX();
  const by = obj.y - obj.r - 14 - camY();

  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(bx, by, barW, barH);

  ctx.fillStyle = obj.color;
  ctx.fillRect(bx, by, barW * hpPct, barH);
}
 } else if(obj.t==='p') {
     drawPlayer(ctx, player.x-camX(), player.y-camY(), player.angle, player.hidden);
     if (player.chatTimer > 0) player.chatTimer -= state.dt;
     if (state.isGameStarted && !player.dead && !player.hidden) {
         ctx.save();
         ctx.fillStyle = "#ffffff";
         ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
         ctx.lineWidth = 3;
         ctx.font = "bold 13px Arial";
         ctx.textAlign = "center";
         const nomeLocal = nomeComTag(player.name, player.clanTag);
         ctx.strokeText(nomeLocal, player.x - camX(), player.y - camY() - 34);
         ctx.fillText(nomeLocal, player.x - camX(), player.y - camY() - 34);
         ctx.restore();
         if (player.chatText && player.chatTimer > 0) {
             desenharBalaoFala(ctx, player.x - camX(), player.y - camY() - 50, player.chatText);
         }
     }
   }
         else if (obj.t === 'op') {
    desenharOutroJogador(ctx, camX(), camY(), obj);
   }
     });
desenharOutrosJogadores(ctx, camX(), camY());
drawAlgae(camX(), camY());
  particles.forEach(p => {
      ctx.save();
      ctx.translate(p.x - camX(), p.y - camY());
      ctx.rotate(p.angle || 0);
      ctx.fillStyle = p.color;
      
      // Efeito de fade-out conforme a vida da partícula diminui
      if (p.life < 10) {
          ctx.globalAlpha = p.life / 10;
      }

      if (p.w && p.h) {
          // Desenha lasca retangular/irregular (madeira, pedra ou ouro)
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      } else {
          // Círculo normal (para sangue, fumaça ou água)
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
      }
      ctx.restore();
  });
  state.animals.forEach(a => {
    if (!a.alive || a.isInHole) return;
    if (a.x > camX() - 100 && a.x < camX() + canvas.width + 100 &&
        a.y > camY() - 100 && a.y < camY() + canvas.height + 100) {

    ctx.save();
    ctx.translate(a.x - camX(), a.y - camY());

    // Barra de vida
    if (a.hp < a.maxHp) {
        const barW = 30, barH = 5;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(-barW/2, -a.r - 16, barW, barH);
        ctx.fillStyle = "#90ee90";
        ctx.fillRect(-barW/2, -a.r - 16, (a.hp / a.maxHp) * barW, barH);
    }

    const t = Date.now() * 0.001 + (a.x % 13);
    const aleijado = Boolean(a.crippled);
    const cavando = Boolean(a.digging);

    // Sombra suave no chão
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath(); ctx.ellipse(0, 4, 15, 10, 0, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(a.angle);

    // Movimento sutil: pulinho leve na corrida, patinhas cavando na toca
    const salto = aleijado ? Math.sin(t * 5) * 0.6 : (a.run ? Math.abs(Math.sin(t * 13)) * 2.5 : 0);
    ctx.translate(salto * 0.4, 0);

    const pelo = aleijado ? "#7a6158" : "#9c7c6d";
    const peloClaro = aleijado ? "#9a8077" : "#b89a8c";
    const contorno = "#4a372f";

    // Patinhas dianteiras sutis (alternam ao cavar)
    const digL = cavando ? Math.sin(t * 22) * 3.5 : 0;
    const digR = cavando ? -Math.sin(t * 22) * 3.5 : 0;
    const step = a.run && !aleijado ? Math.sin(t * 13) * 2.5 : 0;
    ctx.fillStyle = peloClaro;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.6;
    [
        { x: 9 + step + digL, y: -6.5 },
        { x: 9 - step + digR, y: 6.5 }
    ].forEach(pt => {
        ctx.beginPath(); ctx.ellipse(pt.x, pt.y, 4.2, 2.6, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
    });

    // Patas traseiras sutis (aparecem de leve na lateral traseira)
    [-1, 1].forEach(lado => {
        ctx.fillStyle = pelo;
        ctx.beginPath(); ctx.ellipse(-7 - step * 0.7, lado * 8.5, 5, 3, lado * 0.2, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
    });

    // Rabinho de algodão
    ctx.fillStyle = "#f5f5f5";
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-14.5, 0, 4.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Corpo oval harmonioso estilo .io
    ctx.fillStyle = pelo;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(-1, 0, 14, 10.5, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Lombo mais claro
    ctx.fillStyle = peloClaro;
    ctx.beginPath(); ctx.ellipse(-1.5, 0, 8.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();

    // Cabeça arredondada
    ctx.fillStyle = pelo;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(9.5, 0, 7.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Orelhas longas e proporcionais por cima da cabeça
    const earBack = a.run || aleijado ? 1.25 : 0.85;
    [-1, 1].forEach(lado => {
        ctx.save();
        ctx.translate(6.5, lado * 3.8);
        ctx.rotate(lado * earBack);
        ctx.fillStyle = pelo;
        ctx.strokeStyle = contorno;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(-7, 0, 8.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#f4b6c2";
        ctx.beginPath(); ctx.ellipse(-7, 0, 5.5, 1.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    });

    // Olhos expressivos e focinho rosado
    ctx.fillStyle = "#1c1c1c";
    ctx.beginPath(); ctx.arc(12.2, -3.5, 1.8, 0, Math.PI * 2); ctx.arc(12.2, 3.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(12.8, -4.0, 0.7, 0, Math.PI * 2); ctx.arc(12.8, 3.0, 0.7, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "#ffab91";
    ctx.beginPath(); ctx.arc(16.5, 0, 2.0, 0, Math.PI * 2); ctx.fill();

    if (aleijado) {
        ctx.fillStyle = "#b71c1c";
        ctx.beginPath(); ctx.ellipse(-4, 5.5, 3.8, 2.4, 0.35, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
}});
// --- DESENHO DOS PÁSSAROS MoMoo STYLE ---
birds.forEach(b => {
    if (!b.active) return;

    if (b.x > camX() - 50 && b.x < camX() + canvas.width + 50 &&
        b.y > camY() - 50 && b.y < camY() + canvas.height + 50) {
        
        const freqAsa = b.resting ? 0 : (b.speed > b.maxSpeed * 1.5 ? 0.04 : 0.02);
        const flap = b.resting ? 0.5 : Math.sin(Date.now() * freqAsa);
        const shadowDist = b.resting ? 2 : 5;

        ctx.save();
        ctx.translate(b.x - camX(), b.y - camY());
        
        // Desenha a Barra de Vida ANTES de rotacionar o corpo (para ela ficar reta)
        if (b.hp < b.maxHp) {
            let bw = 24; let bh = 4;
            ctx.fillStyle = "red"; ctx.fillRect(-bw/2, -b.r - 15, bw, bh);
            ctx.fillStyle = "#00ff00"; ctx.fillRect(-bw/2, -b.r - 15, (b.hp/b.maxHp)*bw, bh);
        }

        ctx.rotate(b.angle);
        // 1. SOMBRA
        ctx.fillStyle = "rgba(0,0,0,0.15)";
        ctx.beginPath();
        ctx.arc(0, shadowDist, b.r * 1.1, 0, Math.PI * 2);
        ctx.fill();

        // 2. CORPO
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();

        // 3. ROSTO E BICO
        ctx.fillStyle = "black";
        ctx.beginPath();
        ctx.arc(b.r * 0.7, -3, 2, 0, Math.PI * 2); 
        ctx.arc(b.r * 0.7, 3, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#e67e22"; 
        ctx.beginPath();
        ctx.moveTo(b.r + 2, -2);
        ctx.lineTo(b.r + 6, 0);
        ctx.lineTo(b.r + 2, 2);
        ctx.fill();

        // 4. ASAS
        ctx.fillStyle = b.wingColor;
        [1, -1].forEach(lado => {
            ctx.save();
            ctx.translate(0, (b.r - 2) * lado);
            // Aplica a rotação da asa (flap)
            ctx.rotate((Math.PI / 6) * lado + flap * 0.5 * lado);
            ctx.beginPath();
            ctx.ellipse(0, 0, b.r * 1.3, b.r * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        ctx.restore();
    }
});
// --- DESENHO DOS PEIXES (5 RAÇAS COM FORMATOS REAIS E DISTINTOS) ---
fishes.forEach(f => {
  if (!f.alive) return;
  if (f.x > camX() - 50 && f.x < camX() + canvas.width + 50 &&
      f.y > camY() - 50 && f.y < camY() + canvas.height + 50) {

    ctx.save();
    ctx.translate(f.x - camX(), f.y - camY());
    ctx.rotate(f.angle);

    const forma = f.forma || 0; // 0: Normal/Palhaço, 1: Enguia-Lúcio, 2: Baiacu-Carpa, 3: Grande de Rio, 4: Alevino
    if (f.isBoosting) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(-f.r - 6, -3, 3, 0, Math.PI * 2);
        ctx.arc(-f.r - 10, 2, 2.5, 0, Math.PI * 2);
        ctx.arc(-f.r - 15, -1, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    let corFinal = f.color || "#3b78b5";
    if (f.pele === 1) corFinal = "#FF8C00";
    if (f.pele === 2) corFinal = "#f1c40f";
    const corEscura = "#102027";
    ctx.strokeStyle = corEscura;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";

    if (forma === 1) {
        // 2. PEIXE COMPRIDO / ENGUIA-LÚCIO: corpo alongado e fino, nadadeiras traseiras pontiagudas
        const swim = Math.sin(Date.now() * 0.012 + (f.x % 10)) * 2.5;
        ctx.fillStyle = corFinal;
        // Nadadeiras traseiras pontiagudas
        [1, -1].forEach(lado => {
            ctx.beginPath();
            ctx.moveTo(-8, lado * 4);
            ctx.lineTo(-19, lado * 9 + swim * 0.4);
            ctx.lineTo(-13, lado * 3);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        });
        // Cauda afilada em lança
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-30, -7 + swim);
        ctx.lineTo(-26, swim * 0.6);
        ctx.lineTo(-30, 7 + swim);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Corpo longo sinuoso
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.quadraticCurveTo(8, -6.5, -19, -2.5);
        ctx.lineTo(-19, 2.5);
        ctx.quadraticCurveTo(8, 6.5, 20, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Olhos
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(13, -2.6, 2.4, 0, Math.PI * 2); ctx.arc(13, 2.6, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(13.8, -2.6, 1.2, 0, Math.PI * 2); ctx.arc(13.8, 2.6, 1.2, 0, Math.PI * 2); ctx.fill();

    } else if (forma === 2) {
        // 3. PEIXE GORDO / BAIACU-CARPA: corpo arredondado e volumoso, barbatana dorsal saliente
        ctx.fillStyle = corFinal;
        // Nadadeiras peitorais curtas e largas
        [1, -1].forEach(lado => {
            ctx.beginPath();
            ctx.ellipse(0, lado * 15, 6, 4.5, lado * 0.4, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        });
        // Cauda em leque arredondada
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.quadraticCurveTo(-24, -10, -25, 0);
        ctx.quadraticCurveTo(-24, 10, -13, 0);
        ctx.fill(); ctx.stroke();
        // Corpo rechonchudo
        ctx.beginPath();
        ctx.ellipse(0, 0, 15.5, 14, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Barbatana dorsal saliente no topo
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.beginPath();
        ctx.moveTo(-7, -3);
        ctx.quadraticCurveTo(-1, -11, 5, -2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Olhos grandes
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(8, -5.5, 4.2, 0, Math.PI * 2); ctx.arc(8, 5.5, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(9.5, -5.5, 2.1, 0, Math.PI * 2); ctx.arc(9.5, 5.5, 2.1, 0, Math.PI * 2); ctx.fill();

    } else if (forma === 3) {
        // 5. PEIXE GRANDE DE RIO (TUCUNARÉ/DOURADO): mandíbula saliente e barbatana detalhada
        ctx.fillStyle = corFinal;
        // Nadadeiras peitorais robustas
        [1, -1].forEach(lado => {
            ctx.beginPath();
            ctx.moveTo(4, lado * 11);
            ctx.lineTo(-6, lado * 19);
            ctx.lineTo(-8, lado * 10);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        });
        // Cauda ampla e forte
        ctx.beginPath();
        ctx.moveTo(-17, 0);
        ctx.lineTo(-29, -12);
        ctx.quadraticCurveTo(-24, 0, -29, 12);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Corpo forte com mandíbula saliente
        ctx.beginPath();
        ctx.moveTo(23, 0);
        ctx.lineTo(17, -7);
        ctx.quadraticCurveTo(0, -15, -18, -5);
        ctx.lineTo(-18, 5);
        ctx.quadraticCurveTo(0, 15, 17, 7);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Listras de Tucunaré / escamas
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(-4, -9, 3, 18);
        ctx.fillRect(4, -9, 3, 18);
        // Barbatana dorsal detalhada com raios
        ctx.fillStyle = corFinal;
        ctx.beginPath();
        ctx.moveTo(4, -2); ctx.lineTo(-11, -6); ctx.lineTo(-13, 0); ctx.lineTo(-11, 6); ctx.lineTo(4, 2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Boca/mandíbula marcada + olhos
        ctx.strokeStyle = corEscura; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(15, 0); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(12, -4.8, 3.8, 0, Math.PI * 2); ctx.arc(12, 4.8, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(13.4, -4.8, 2, 0, Math.PI * 2); ctx.arc(13.4, 4.8, 2, 0, Math.PI * 2); ctx.fill();

    } else if (forma === 4) {
        // 4. PEIXE PEQUENO (ALEVINO): formato ágil com cauda bifurcada bem definida
        ctx.fillStyle = corFinal;
        // Cauda bifurcada em V bem nítido
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(-18, -7);
        ctx.lineTo(-13, 0);
        ctx.lineTo(-18, 7);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Nadadeirinhas ágeis
        [1, -1].forEach(lado => {
            ctx.beginPath();
            ctx.moveTo(1, lado * 5.5);
            ctx.lineTo(-4, lado * 9.5);
            ctx.lineTo(-3, lado * 5);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        });
        // Corpo esguio pequeno
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5.8, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Olhos proporcionalmente grandes de alevino
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(5.5, -2.2, 2.5, 0, Math.PI * 2); ctx.arc(5.5, 2.2, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(6.3, -2.2, 1.3, 0, Math.PI * 2); ctx.arc(6.3, 2.2, 1.3, 0, Math.PI * 2); ctx.fill();

    } else {
        // 1. PEIXE NORMAL / PALHAÇO: corpo oval clássico com listras brancas
        ctx.fillStyle = corFinal;
        // Nadadeiras laterais
        [1, -1].forEach(lado => {
            ctx.beginPath();
            ctx.ellipse(-1, lado * 10.5, 5, 3.2, lado * 0.35, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        });
        // Cauda clássica
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.lineTo(-22, -7.5);
        ctx.quadraticCurveTo(-19, 0, -22, 7.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Corpo oval clássico
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        // Listras brancas clássicas (Palhaço / Normal estilizado)
        if (f.pele === 2) {
            ctx.fillStyle = "#2d2d2d";
            ctx.fillRect(-6, -8.5, 2.4, 17);
            ctx.fillRect(0, -9.5, 2.4, 19);
            ctx.fillRect(6, -7.5, 2.4, 15);
        } else {
            ctx.fillStyle = f.pele === 1 ? "#ffffff" : "rgba(255,255,255,0.75)";
            ctx.fillRect(-5, -8.5, 3.5, 17);
            ctx.fillRect(3, -8.5, 3, 17);
        }

        // Olhos
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(8, -4, 3.4, 0, Math.PI * 2); ctx.arc(8, 4, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(9.2, -4, 1.7, 0, Math.PI * 2); ctx.arc(9.2, 4, 1.7, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }
});
jaguars.forEach(j => {
    if (!j.alive) return;

    if (j.x > camX() - 150 && j.x < camX() + canvas.width + 150 &&
        j.y > camY() - 150 && j.y < camY() + canvas.height + 150) {

        ctx.save();
        ctx.translate(j.x - camX(), j.y - camY());

        // --- 1. BARRA DE VIDA ---
        if (j.hp < j.maxHp) {
            let larguraBarra = 50;
            let alturaBarra = 7;
            let yBarra = -j.r - 20;

            ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
            ctx.fillRect(-larguraBarra / 2, yBarra, larguraBarra, alturaBarra);

            let preenchimento = (j.hp / j.maxHp) * larguraBarra;
            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(-larguraBarra / 2, yBarra, preenchimento, alturaBarra);
        }

        const breath = Math.sin(Date.now() * 0.004) * 1.0;
        const currentR = j.r + breath;

        // Passada suave baseada no deslocamento real (zero tremelique quando parada)
        if (j._prevX === undefined) { j._prevX = j.x; j._prevY = j.y; j._walkDist = 0; j._crouchPull = 0; }
        const moved = Math.hypot(j.x - j._prevX, j.y - j._prevY);
        j._prevX = j.x;
        j._prevY = j.y;
        if (moved > 0.25 && j.mode !== "crouch" && j.mode !== "pounce") {
            j._walkDist += Math.min(moved, 12) * 0.11;
        }

        const modo = j.mode || "wander";
        const agachada = modo === "crouch" || modo === "pin" || modo === "finish" || modo === "feed";
        const pulando = modo === "pounce";
        const seria = modo === "serious";
        const manca = Boolean(j.fleeing) || (j.hp < j.maxHp * 0.3);

        // Interpolação suave do recuo das patas na tocaia (evita estalo seco)
        const targetPull = (modo === "crouch") ? 1 : 0;
        j._crouchPull += (targetPull - j._crouchPull) * Math.min(1, 0.16 * state.dt);

        // --- 2. SOMBRA NO CHÃO ---
        ctx.fillStyle = "rgba(0,0,0,0.16)";
        ctx.beginPath();
        ctx.ellipse(0, currentR * 0.2, currentR * 1.25, currentR * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();

        // No pulo, eleva suavemente sem distorcer as proporções do corpo
        if (pulando) {
            const alt = Math.sin(Math.min(1, j.lp || 0) * Math.PI) * 11;
            ctx.translate(0, -alt * 0.55);
        }
        ctx.rotate(j.angle);

        // Leve inclinação apenas quando manca, sem esticar/esmagar grotescamente o corpo
        if (manca && moved > 0.2) {
            ctx.rotate(Math.sin(j._walkDist * 1.2) * 0.04);
        }

        // --- 3. RABO ---
        ctx.save();
        ctx.translate(-currentR * 0.9, 0);
        const tailSwing = Math.sin(Date.now() * (agachada ? 0.008 : seria ? 0.006 : 0.003)) * (agachada ? 0.22 : 0.14);
        ctx.rotate(Math.PI / 2 + tailSwing + 0.15);
        ctx.strokeStyle = "#91711a";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(currentR * 0.6, currentR * 0.9, 0, currentR * 1.7);
        ctx.stroke();
        ctx.strokeStyle = "#d3a625";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();

        // --- 4. ORELHAS ---
        [1, -1].forEach(side => {
            ctx.save();
            ctx.scale(1, side);
            const py = currentR * 0.95;
            const px = currentR * 0.35;
            ctx.translate(-px, py);
            ctx.rotate(seria || pulando ? -1.05 : agachada ? -0.9 : -0.5);

            ctx.fillStyle = "#d3a625";
            ctx.strokeStyle = "#91711a";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-8, 5);
            ctx.lineTo(0, -16);
            ctx.lineTo(8, 5);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.fillStyle = "#5d4037";
            ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(0, -9); ctx.lineTo(5, 4); ctx.fill();
            ctx.restore();
        });

        // --- 5. PATAS (Caminhada cadenciada suave + recuo de tocaia + impulsão do bote) ---
        const drawMaoAtaque = (side) => {
            // Passada cadenciada: só alterna conforme o deslocamento real
            let ext = Math.sin(j._walkDist + (side > 0 ? 0 : Math.PI)) * (moved > 0.2 ? 4.2 : 0);
            // Recuo suave para trás na espreita/tocaia antes do bote
            ext -= j._crouchPull * 8.5;
            // Extensão suave na impulsão do pulo
            if (pulando) ext += Math.sin(Math.min(1, j.lp || 0) * Math.PI) * 11;
            // Golpe alternado da pata
            if (j.atk > 0 && side === (j.paw || 1)) ext += j.atk * 14;
            if (modo === "pin") ext += 5;
            if (manca && side > 0) ext -= 4;

            const px = currentR * 0.82 + ext;
            const py = side * (currentR * 0.62);

            ctx.fillStyle = "#111"; // Garras
            for (let i = -1; i <= 1; i++) {
                ctx.beginPath();
                ctx.moveTo(px + 8, py + (i * 4));
                ctx.lineTo(px + 23, py + (i * 2.5));
                ctx.lineTo(px + 8, py + (i * 4) + 1);
                ctx.fill();
            }
            ctx.fillStyle = "#d3a625";
            ctx.strokeStyle = "#91711a";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px, py, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        };
        drawMaoAtaque(1);
        drawMaoAtaque(-1);

        // --- 6. CORPO PRINCIPAL ---
        let grad = ctx.createRadialGradient(-currentR * 0.2, -currentR * 0.2, currentR * 0.1, 0, 0, currentR);
        grad.addColorStop(0, "#f1c40f");
        grad.addColorStop(1, "#d3a625");
        ctx.fillStyle = grad;
        ctx.strokeStyle = "#91711a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, currentR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // --- 7. ROSTO E OLHOS ---
        ctx.fillStyle = "#4e342e";
        ctx.beginPath();
        ctx.arc(currentR - 5, 0, 4, 0, Math.PI * 2);
        ctx.fill();

        const drawFuryEye = (ey) => {
            ctx.save();
            ctx.translate(currentR * 0.4, ey);
            ctx.rotate(ey > 0 ? -0.5 : 0.5);

            ctx.fillStyle = seria ? "#ffe0b2" : "#fff";
            ctx.beginPath();
            ctx.ellipse(0, 0, 12, agachada ? 4.2 : 6, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = seria ? "#d50000" : "#000";
            ctx.beginPath();
            ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.arc(5, -1.5, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        };
        drawFuryEye(-12);
        drawFuryEye(12);

        ctx.restore();
    }
});
// --- DENTRO DA SUA FUNÇÃO DE DESENHO (DRAW) ---
arrows.forEach(a => {
    ctx.save();
    ctx.translate(a.x - camX(), a.y - camY()); 
    ctx.rotate(a.angle);
    
    // Corpo da flecha (Aumentado)
    ctx.strokeStyle = "#5d4037"; // Cor de madeira escura
    ctx.lineWidth = 4;           // Mais grossa
    ctx.beginPath();
    ctx.moveTo(-20, 0);          // Começa mais atrás
    ctx.lineTo(20, 0);           // Vai mais à frente
    ctx.stroke();
    
    // Ponta da flecha (Maior)
    ctx.fillStyle = "#90a4ae";   // Cor de pedra/ferro
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(12, -7);
    ctx.lineTo(12, 7);
    ctx.fill();
    
    // Penas na traseira (Detalhe visual legal)
    ctx.fillStyle = "#eceff1";
    ctx.fillRect(-20, -4, 6, 8);
    
    ctx.restore();
});
// 🌙 NOITE COM MÁSCARA DE LUZ (TOCHA NÃO BUGAR A FOGUEIRA)
if(!state.isDay) {
  // --- 1. PROGRESSÃO DE OPACIDADE (0.75, 0.80, 0.85) ---
  let opacidadeNoite = 0.85; 
  if (typeof state.dayCount !== 'undefined') {
      if (state.dayCount === 1) opacidadeNoite = 0.75; 
      else if (state.dayCount === 2) opacidadeNoite = 0.80; 
  }

// 🔥 CORREÇÃO: Transiciona a densidade da noite sem dar "pulo" de luz (conecta perfeitamente com os 20s de transição)
  if (state.worldTime <= 20) {
      let progress = state.worldTime / 20; // 0 a 1 suavemente
      let factor = 0.53 + 0.47 * progress; // Começa em 53% de escuridão (igual ao pôr do sol) e vai até 100% de noite
      opacidadeNoite *= factor;
  } else if (state.worldTime >= NIGHT_DURATION - 20) {
      let progress = (NIGHT_DURATION - state.worldTime) / 20; // 1 a 0 suavemente
      let factor = 0.53 + 0.47 * progress; // Clareia aos poucos, mas para em 53% (igual ao início do amanhecer)
      opacidadeNoite *= factor;
  }

  // 🌙 Ajuste da escuridão conforme a fase da lua
  if (state.currentMoon) opacidadeNoite = Math.max(0.12, Math.min(0.95, opacidadeNoite * state.currentMoon.dark));

  // 2. ESTRELAS
  ctx.save();
  stars.forEach(s => {
    ctx.globalAlpha = Math.min(1, s.a * luaMult("stars")); ctx.fillStyle = "white";
    ctx.fillRect(((s.x - camX()*0.1) + canvas.width) % canvas.width, ((s.y - camY()*0.1) + canvas.height) % canvas.height, s.s, s.s);
  });
  const camLeft = camX(), camTop = camY();
  const visibleCampfires = [];
  for (let i = 0; i < state.resources.length; i++) {
    const res = state.resources[i];
    if (res.type === "campfire" && res.alive &&
        res.x > camLeft - 660 && res.x < camLeft + canvas.width + 660 &&
        res.y > camTop - 660 && res.y < camTop + canvas.height + 660) {
      visibleCampfires.push(res);
    }
  }
  ctx.restore();

  // --- 3. ETAPA A: PENUMBRA (Sua Etapa A original) ---
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, canvas.height); 
  visibleCampfires.forEach(res => {
    if(res.type === "campfire" && res.alive) {
      const fx = res.x - camX(); const fy = res.y - camY();
      ctx.moveTo(fx + 650, fy);
      ctx.arc(fx, fy, 650, 0, Math.PI * 2, true); 
    }
  });
  if (player.weapon === 6 || player.accessory === "torch") {
    const px = player.x - camX(); const py = player.y - camY();
    ctx.moveTo(px + 300, py);
    ctx.arc(px, py, 300, 0, Math.PI * 2, true);
  }
  ctx.clip(); 
  ctx.fillStyle = `rgba(0, 0, 0, ${0.4 * Math.min(1.15, luaMult("dark"))})`; 
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();

// --- 4. ETAPA B: A MÁSCARA DE LUZ OTIMIZADA (SEM ALOCAÇÃO DE MEMÓRIA) ---
  lCtx.clearRect(0, 0, canvas.width, canvas.height);
  bCtx.clearRect(0, 0, canvas.width, canvas.height);

  // Luzes das Fogueiras
  visibleCampfires.forEach(res => {
    if(res.type === "campfire" && res.alive) {
      const fx = res.x - camX(); 
      const fy = res.y - camY();
      let grad = lCtx.createRadialGradient(fx, fy, 200, fx, fy, 420);
      grad.addColorStop(0, "rgba(255, 255, 255, 1)");   
      grad.addColorStop(0.4, "rgba(255, 255, 255, 0.6)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      lCtx.fillStyle = grad;
      lCtx.beginPath(); 
      lCtx.arc(fx, fy, 420, 0, Math.PI * 2); 
      lCtx.fill();
    }
  });

  // Luz da Tocha
  if (player.weapon === 6 || player.accessory === "torch") {
    const px = player.x - camX(); 
    const py = player.y - camY();
    const rInner = (state.isRaining ? 60 : 70) * luaMult("torch");
    const rOuter = (state.isRaining ? 150 : 160) * luaMult("torch");
    let gradT = lCtx.createRadialGradient(px, py, rInner, px, py, rOuter);
    gradT.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradT.addColorStop(1, "rgba(255, 255, 255, 0)");
    lCtx.fillStyle = gradT;
    lCtx.beginPath(); 
    lCtx.arc(px, py, rOuter, 0, Math.PI * 2); 
    lCtx.fill();
  }

  // Preenche o breu e corta os buracos de luz
  bCtx.fillStyle = `rgba(0, 0, 0, ${opacidadeNoite})`;
  bCtx.fillRect(0, 0, canvas.width, canvas.height);
  bCtx.globalCompositeOperation = 'destination-out';
  bCtx.drawImage(lightCanvas, 0, 0);
  bCtx.globalCompositeOperation = 'source-over';

  // Desenha o resultado na tela
  ctx.drawImage(breuCanvas, 0, 0);

  // --- 5. ETAPA C: CALOR, FUMAÇA E VINHETA ---
  ctx.save();
  const viguette = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 100, canvas.width/2, canvas.height/2, 700);
  viguette.addColorStop(0, "transparent"); 
  viguette.addColorStop(1, "rgba(0, 0, 0, 0.5)"); 
  ctx.fillStyle = viguette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  visibleCampfires.forEach(res => {
    if(res.type === "campfire" && res.alive) {
      const fx = res.x - camX(); const fy = res.y - camY();
      
      // ✨ CALOR LARANJA (Cor por cima da luz)
      let calor = ctx.createRadialGradient(fx, fy, 0, fx, fy, 150);
      calor.addColorStop(0, "rgba(255, 150, 50, 0.15)"); 
      calor.addColorStop(1, "transparent");
      ctx.fillStyle = calor;
      ctx.beginPath(); ctx.arc(fx, fy, 150, 0, Math.PI * 2); ctx.fill();

      // Fumaça original
      ctx.fillStyle = "rgba(15, 15, 15, 0.6)";
      for(let i = 0; i < 3; i++) {
        let tempo = Date.now() * 0.002;
        let ox = Math.sin(tempo + i) * 10; 
        let oy = (Date.now() * 0.05 + i * 25) % 100;
        ctx.beginPath(); ctx.arc(fx + ox, (fy - 20) - oy, 7 + i*2, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
  ctx.restore();
}
fireflies.forEach(f => {
    ctx.save();
    ctx.globalAlpha = f.alpha;
    
    // Degradê radial para criar o efeito de brilho difuso neon (glow)
    let grad = ctx.createRadialGradient(f.x - camX(), f.y - camY(), 0, f.x - camX(), f.y - camY(), f.r * 4);
    grad.addColorStop(0, "rgba(196, 255, 40, 1)"); // Verde limão aceso
    grad.addColorStop(0.3, "rgba(196, 255, 40, 0.4)");
    grad.addColorStop(1, "rgba(196, 255, 40, 0)");
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x - camX(), f.y - camY(), f.r * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
});
drawExplosoes();
drawMinigamePesca();
drawLuaIndicador();
drawLuaBanner();
if(state.isBloodMoon){
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(
    canvas.width/2 - 180,
    40,
    360,
    60
  );

  ctx.fillStyle = "#ff2a2a";
  ctx.font = "bold 36px Arial";
  ctx.textAlign = "center";
  ctx.fillText(
    "LUA DE SANGUE",
    canvas.width/2,
    82
  );
  ctx.textAlign = "left";
}
drawWeather(ctx, canvas, camX(), camY());
drawAtmosphereEffects(ctx, canvas, state.dt, state.isGameStarted, player, state.isBloodMoon, state.isDay, state.worldTime, state.dayCount, state.currentMoon);
// --- UI MELHORADA (BARRAS GRANDES E ÍCONES TEXTURIZADOS) ---
  if (state.isGameStarted && !player.dead && !isMobile) { 
    ctx.save(); // --- SALVAMENTO 1 (Para todo o HUD do PC) ---
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

   // --- NOVO: DESENHO DO BOTÃO DE AJUSTES IN-GAME NO CANVAS ---
    if (!state.craftingOpen && !state.inventoryOpen) {
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        
        // Fundo translúcido
        ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
        ctx.strokeStyle = "rgba(46, 204, 113, 0.5)"; // Borda verde neon sutil
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(20, 25, 160, 40, 8);
        ctx.fill();
        ctx.stroke();

        // Texto e ícone do botão
        ctx.fillStyle = "#fff";
        ctx.font = "bold 11px Arial";
        ctx.fillText("CONFIGURAÇÃO ⚙️", 100, 45);

        // Botão de Clãs ao lado da Configuração
        ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
        ctx.strokeStyle = "rgba(52, 152, 219, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(190, 25, 95, 40, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff";
        ctx.font = "bold 11px Arial";
        ctx.fillText("🛡️ CLÃ [K]", 237, 45);
        ctx.restore();
    }
    // --- DETECÇÃO DE PROXIMIDADE (Deixa transparente se o player estiver embaixo) ---
    const sPX = player.x - camX();
    const sPY = player.y - camY();
    if (sPX < 240 && sPY < 270) {
        ctx.globalAlpha = 0.25; 
    }

    // 1. DESENHO DOS RECURSOS COM "TEXTURAS"
    const resourcesUI = [
    { label: "MADEIRA", value: player.wood, color: "#8b5a2b", detail: "#5d4037" },
    { label: "GRAVETO", value: player.sticks, color: "#d2b48c", detail: "#8b5a2b" },
    { label: "PEDRA", value: player.stone, color: "#7f8c8d", detail: "#4f5b5c" },
    { label: "FERRO", value: player.iron, color: "#b0bec5", detail: "#607d8b" },
    { label: "OURO", value: player.gold, color: "#f1c40f", detail: "#d4ac0d" }
  ];

    resourcesUI.forEach((res, i) => {
      let x = 20;
      let y = 85 + (i * 28);

      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(x, y, 160, 24);

      if (res.label === "GRAVETO") {
        ctx.save();
        ctx.translate(x + 13, y + 12);
        ctx.rotate(-Math.PI / 4); 
        ctx.fillStyle = "#8b5a2b"; 
        ctx.fillRect(-3, -9, 6, 18); 
        ctx.restore();
      } else {
        ctx.fillStyle = res.color;
        ctx.fillRect(x + 5, y + 4, 16, 16);
        ctx.strokeStyle = res.detail;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 4, 16, 16);
      }

      ctx.fillStyle = "#fff";
      ctx.font = "bold 13px Arial";
      ctx.fillText(`${res.label}: ${res.value}`, x + 30, y + 5);
    });

    // 2. BARRAS DE STATUS (HP, STAMINA, FOME)
    let barY = 233;
    const bars = [
      { name: "VIDA", color: "#e74c3c", val: player.hp, max: player.maxHp, icon: "❤️" },
      { name: "ENERGIA", color: player.exhausted ? "#95a5a6" : "#f1c40f", val: player.stamina, max: player.maxStamina, icon: "⚡" },
      { name: "FOME", color: "#ff9800", val: player.food, max: player.maxFood, icon: "🍗" }
    ];

    bars.forEach(bar => {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px Arial";
      ctx.fillText(`${bar.icon} ${bar.name}`, 20, barY - 2);
      
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(20, barY + 12, 200, 12); 
      
      ctx.fillStyle = bar.color;
      let currentWidth = 200 * (bar.val / bar.max);
      ctx.fillRect(20, barY + 12, Math.max(0, currentWidth), 12);

      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.strokeRect(20, barY + 12, 200, 12);

      barY += 35;
    });

    // --- MINIMAPA (PC) ---
    const sz=150, p=6, mx=canvas.width-sz-p, my=p, sc=sz/MAP;
    ctx.save(); // --- SALVAMENTO 2 (Isola a opacidade apenas do minimapa) ---
    
    if (sPX > canvas.width - 180 && sPY < 180) {
        ctx.globalAlpha = 0.25; 
    }

    ctx.fillStyle="rgba(0,0,0,0.6)"; ctx.fillRect(mx, my, sz, sz);
    ctx.fillStyle=SAND_COLOR; ctx.beginPath(); 
    ctx.fillRect(mx + rivers[0].x*sc, my + (rivers[0].y-SAND_WIDTH)*sc, rivers[0].w*sc, (rivers[0].h+SAND_WIDTH*2)*sc);
    ctx.arc(mx + circularRiver.x*sc, my + circularRiver.y*sc, (circularRiver.r+SAND_WIDTH)*sc, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle="#3498db"; 
    ctx.fillRect(mx + rivers[0].x*sc, my + rivers[0].y*sc, rivers[0].w*sc, rivers[0].h*sc);
    ctx.beginPath(); ctx.arc(mx + circularRiver.x*sc, my + circularRiver.y*sc, circularRiver.r*sc, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle=MOUNTAIN_COLOR;
    mountains.forEach(m => { ctx.beginPath(); ctx.arc(mx + m.x*sc, my + m.y*sc, m.r*sc, 0, Math.PI*2); ctx.fill(); });
    marcadoresBase.forEach(m => {
        if (!m.alive || !m.color) return;
        ctx.fillStyle = m.color;
        ctx.beginPath(); ctx.arc(mx + m.x*sc, my + m.y*sc, 4, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
    });
    Object.values(otherPlayers).forEach(op => {
        if (!op.dead && op.clanId && player.clanId && op.clanId === player.clanId) {
            ctx.fillStyle = "#00e5ff";
            ctx.beginPath(); ctx.arc(mx + op.x * sc, my + op.y * sc, 3.8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
        }
    });
    ctx.fillStyle="#fff";
    ctx.beginPath(); ctx.arc(mx + player.x*sc, my + player.y*sc, 3, 0, Math.PI*2); ctx.fill();

    ctx.restore(); // --- RESTAURAÇÃO 2 (Fecha o bloco do minimapa) ---
    ctx.restore(); // --- RESTAURAÇÃO 1 (Fecha e limpa as configurações de todo o HUD do PC) ---
  }
const isConfigAberto = state.configPanel && state.configPanel.style.display === "flex";

if (!player.dead) {
    drawHints();
    drawTemperatureUI();

    if (isMobile) {
        drawMobileHUD();
        drawJoystick();
        drawAimJoystick();
        
        // SÓ DESENHA SE AS CONFIGURAÇÕES NÃO ESTIVEREM NA TELA:
        if (!isConfigAberto) {
            if (state.craftingOpen) {
                drawCraftingMenu();
            } else if (state.inventoryOpen) {
                drawFullscreenInventory();
            }
        }
    } else {
        // SÓ DESENHA SE AS CONFIGURAÇÕES NÃO ESTIVEREM NA TELA:
        if (!isConfigAberto) {
            if (state.craftingOpen) {
                drawCraftingMenu(); 
            } else if (state.inventoryOpen) {
                drawFullscreenInventory();
            }
        }
    }
}
    drawHotbar();
    drawSeletorCorMarker();
    ctx.restore();
  }
