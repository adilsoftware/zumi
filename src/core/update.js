// 🔄 LÓGICA DO JOGO (um frame)

import { SONS, iniciarSomChuva, pararSomChuva, tocarSom } from '../audio/sounds.js';
import { BLOOD_MOON_CHANCE, BLOOD_MOON_DURATION, DAY_DURATION, HOTBAR_SIZE, MAP, NIGHT_DURATION } from './constants.js';
import { LIMITES, recipes } from '../data/recipes.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { isInRiver, isInSand, rivers } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { updateWeather, weatherState } from '../world/weather.js';
import { gerenciarSonsDiurnos, gerenciarSonsNoturnos, iniciarDroneDiurno, iniciarDroneNoturno, pararDroneDiurno, pararDroneNoturno, pararMusicaProcedural } from '../audio/music.js';
import { arrows, birds, bushes, canvas, dayGains, dayOscs, droneGains, droneOscs, fishes, isMobile, jaguars, particles, rabbitHoles, state, zombieSpits } from './state.js';
import { explodirZumbi, luaMult, sortearLuaDaNoite, spawnZombie } from '../entities/enemies.js';
import { createParticles } from '../entities/particles.js';
import { ESTRUTURAS_ATRAVESSAVEIS, ESTRUTURAS_BASE, adicionarAoInventario, atualizarMinigamePesca, camX, camY, contarFlechas, destruirEstrutura, feedbackFerramentaFraca, flechaBateuEmObstaculo, iniciarMinigamePesca, pescaGame, player, resetPesca, shootArrowCharged } from '../entities/player.js';
import { atualizarVagalumes, cleanDeadFishes, handleFishRespawn, spawnAnimal, spawnBird, spawnJaguar } from '../entities/wildlife.js';
import { hintSystem } from '../ui/hud.js';
import { joystick, keys, lerGamepad, mouse, touchAim, touchMove } from '../ui/input.js';
import { atualizarCursorGamepad, bauMaisProximo, devolverItemArrastado, fecharInventario, prepararTelaDeMorte, removerSacola, renascerNaCama } from '../ui/menus.js';
import { otherPlayers, causarDanoPvP, avisarMorteServidor, enviarArbustoColhido, enviarRecursoDanificado, enviarRecursoDestruido } from '../net/multiplayer.js';

export function update(){
    const agora = Date.now();

    // 🎮 CONTROLE (PC/PS4) - NOVO: lê o estado do controle uma vez por frame
    state.gpState = lerGamepad();
    // 🛏️ Tela de morte com cama: botão X do controle volta para a cama
    if (state.gpState && player.dead && state.bedRespawnDisponivel && state.gpState.confirmar) renascerNaCama();
    if (state.gpState && state.isGameStarted && !player.dead) {
        if (state.gpState.abrirMochila) {
            if (state.inventoryOpen) {
                fecharInventario(); // devolve item arrastado e fecha o baú junto
            } else {
                state.inventoryOpen = true;
                state.craftingOpen = false;
                const bauPerto = state.placingStructure ? null : bauMaisProximo(); // 📦 perto de um baú, o Triângulo abre ele
                if (bauPerto) state.activeChest = bauPerto;
            }
            tocarSom(SONS.selecionar);
        }
        if (state.gpState.abrirCrafting) {
            state.craftingOpen = !state.craftingOpen;
            if (state.craftingOpen) state.inventoryOpen = false;
            tocarSom(SONS.selecionar);
        }
        if ((state.gpState.proximoSlot || state.gpState.slotAnterior) && !state.craftingOpen && !state.inventoryOpen) {
            let novo = state.activeSlot;
            let tentativas = 0;
            do {
                novo = state.gpState.proximoSlot ? (novo + 1) % HOTBAR_SIZE : (novo - 1 + HOTBAR_SIZE) % HOTBAR_SIZE;
                tentativas++;
            } while (!player.slots[novo] && novo !== state.activeSlot && tentativas < HOTBAR_SIZE);
            state.activeSlot = novo;
            const itemNoSlotGP = player.slots[state.activeSlot];
            player.weapon = getWeaponIndexFromKey(itemNoSlotGP ? itemNoSlotGP.id : "hand");
            tocarSom(SONS.selecionar);
        }
    }

    // Limpa e atualiza APENAS as entidades móveis a cada frame:
    SpatialGrid.clearDynamic();
    state.zombies.forEach(z => { if(z.active) SpatialGrid.insertDynamic(z); });
    state.animals.forEach(a => { if(a.alive) SpatialGrid.insertDynamic(a); });
    jaguars.forEach(j => { if(j.alive) SpatialGrid.insertDynamic(j); });

    if (player.speedBuffTimer > 0) {
        player.speedBuffTimer -= state.dt;
        player.speedMultiplier = 1.25; 
    } else {
        player.speedMultiplier = 1.0;
    }
    // 🔥 ADICIONE ISTO AQUI: Faz a câmera do menu andar uma vez por frame e de forma suave
if (!state.isGameStarted) {
    // A câmera muda o alvo apenas se chegar perto do objetivo OU a cada 30s
    let distToTarget = Math.hypot(state.targetCamX - state.menuCamX, state.targetCamY - state.menuCamY);
    
    if (distToTarget < 50 || Date.now() - state.lastCamChange > 30000) {
        state.targetCamX = Math.random() * (MAP - canvas.width);
        state.targetCamY = Math.random() * (MAP - canvas.height);
        state.lastCamChange = Date.now();
    }
    
    // Suavização (Lerp): o 0.005 é a velocidade de deslize (quanto menor, mais suave)
    state.menuCamX += (state.targetCamX - state.menuCamX) * 0.001; 
    state.menuCamY += (state.targetCamY - state.menuCamY) * 0.001;
}
    let passouUmSegundo = false;

    if (agora - state.ultimoTickGlobal >= 1000) {
        passouUmSegundo = true;
        state.ultimoTickGlobal = agora;
    }
    // ⏱️ ÚNICO ponto onde o relógio do mundo avança (1 por segundo, só durante a partida)
    if (passouUmSegundo && state.isGameStarted && !player.dead) state.worldTime++;
    // 🧹 Cercas/fogueiras destruídas saem da lista (já foram tiradas da SpatialGrid)
    if (passouUmSegundo) {
        state.resources = state.resources.filter(r => r.alive || (r.type !== "wall_wood" && r.type !== "campfire" && r.type !== "loot_bag" && !ESTRUTURAS_BASE.includes(r.type)));
    }
if (state.isGameStarted && !player.dead) {
    if (!state.isDay && state.musicaAtiva !== "night" && !state.transicionandoMusica) {
        // Anoiteceu: Desliga o dia primeiro e trava novas transições
        state.transicionandoMusica = true;
        if (dayGains.length > 0 || dayOscs.length > 0) {
            pararDroneDiurno();
        }
        
        // Aguarda os 3.2 segundos do fade-out do dia concluir antes de iniciar a noite!
        setTimeout(() => {
            iniciarDroneNoturno();
            state.musicaAtiva = "night";
            state.transicionandoMusica = false; // Destrava o áudio
        }, 3200);
    } 
    else if (state.isDay && state.musicaAtiva !== "day" && !state.transicionandoMusica) {
        // Amanheceu: Desliga a noite primeiro e trava novas transições
        state.transicionandoMusica = true;
        if (droneGains.length > 0 || droneOscs.length > 0) {
            pararDroneNoturno();
        }
        
        // Aguarda os 3.2 segundos do fade-out da noite concluir antes de iniciar o dia!
        setTimeout(() => {
            iniciarDroneDiurno();
            state.musicaAtiva = "day";
            state.transicionandoMusica = false; // Destrava o áudio
        }, 3200);
    }
} else {
       if (player.dead) {
        player.attacking = false;
        player.attackProgress = 0;
        
        pararMusicaProcedural();
        pararSomChuva();

        state.musicaAtiva = "none";
        state.transicionandoMusica = false;

        return;
    }};
// 🔒 Trava a simulação fora de partida (menu) ou após a morte: nada de dano/IA/entidades rodando à toa
if (!state.isGameStarted || player.dead) return;
// 📦 Baú aberto: fecha sozinho se você se afastar, se ele for destruído ou se a mochila fechar
if (state.activeChest) {
    const distBau = Math.hypot(player.x - state.activeChest.x, player.y - state.activeChest.y);
    if (!state.activeChest.alive || distBau > 110) {
        devolverItemArrastado();
        state.activeChest = null;
        state.inventoryOpen = false;
    } else if (!state.inventoryOpen) {
        devolverItemArrastado();
        state.activeChest = null;
    } else if (state.activeChest.type === "loot_bag" && player.draggingItem === null && state.activeChest.slots.every(s => s === null)) {
        // 🎒 Sacola esvaziada: some e fecha o painel
        removerSacola(state.activeChest);
        state.activeChest = null;
        state.inventoryOpen = false;
    }
}
atualizarCursorGamepad(); // 🎮 navegação da mochila/baú com o controle
player.hidden = false;
for (let i = 0; i < bushes.length; i++) {
  const b = bushes[i];
  // Filtro de caixa: se estiver a mais de 45px de distância, nem calcula raiz quadrada
  if (Math.abs(player.x - b.x) < 45 && Math.abs(player.y - b.y) < 45) {
    if (Math.hypot(player.x - b.x, player.y - b.y) < b.r * 1.1) {
      player.hidden = true;
      break; // Encontrou que você está escondido! Interrompe o loop na mesma hora!
    }
  }
}

// 🏕️ CABANA DE ABRIGO: dentro do raio dela o jogador fica escondido e protegido do clima
player.inCabin = false;
{
    const perto = SpatialGrid.getNearby(player.x, player.y);
    for (let ci = 0; ci < perto.length; ci++) {
        const cab = perto[ci];
        if (cab.type === "cabin" && cab.alive && Math.hypot(player.x - cab.x, player.y - cab.y) < 85) {
            player.inCabin = true;
            break;
        }
    }
    if (player.inCabin) player.hidden = true;
}

    // --- 2. TROCA DE CICLO (DIA <-> NOITE) ---
if (state.isDay && state.worldTime >= DAY_DURATION) {
    state.isDay = false;
    state.worldTime = 0;
    state.jaTestouSorteNoPeriodo = false; // Reset para sortear chuva na NOITE
    state.isRaining = false;             
    state.zombieSpawnTimer = 0;
    state.avisouAnoitecer = false;
    
    if (state.dayCount >= 5 && Math.random() < BLOOD_MOON_CHANCE) {
        state.isBloodMoon = true;
        state.bloodMoonTimer = 0;
        state.showBloodMoonText = 180;
        for (let i = 0; i < 3; i++) spawnZombie("blood");
    } else {
        state.isBloodMoon = false;
    }

    // 🌙 Sorteia a lua da noite (com banner e efeitos)
    sortearLuaDaNoite();

    // --- NOVO: INVASÃO IMEDIATA AO ANOITECER (Nasce um bando para o jogador ficar alerta!) ---
    let qtdInvasao = state.isBloodMoon ? 12 : 5;
    qtdInvasao = Math.max(1, Math.round(qtdInvasao * luaMult("spawn"))); // 12 zumbis na lua de sangue, 5 em noites normais
    for (let i = 0; i < qtdInvasao; i++) {
        spawnZombie("normal");
    }
}
else if (!state.isDay && state.worldTime >= NIGHT_DURATION) {
    state.isDay = true;
    state.worldTime = 0;
    state.dayCount++;
    state.jaTestouSorteNoPeriodo = false; // Reset para sortear chuva no DIA
    state.isRaining = false;             

    state.zombieSpawnTimer = 0;
    state.isBloodMoon = false;
    state.avisouAmanhecer = false;
    state.currentMoon = null; // a lua vai embora com o nascer do sol
}
// 🔥 NOVO SISTEMA DE AVISO DINÂMICO (Calcula com base na duração das variáveis e reage à Lua de Sangue)
    if (state.isDay && state.worldTime >= (DAY_DURATION - 30) && !state.avisouAnoitecer) {
        hintSystem.show("AVISO: A noite chegará em 30 segundos! Procure fogueiras ou tochas.", "alert");
        state.avisouAnoitecer = true;
    }
    if (!state.isDay && state.worldTime >= (NIGHT_DURATION - 30) && !state.avisouAmanhecer) {
        // Alerta personalizado caso a noite atual tenha sido uma Lua de Sangue
        if (state.isBloodMoon) {
            hintSystem.show("AVISO: A Lua de Sangue está se pondo! O sol nascerá em 30 segundos.", "alert");
        } else {
            hintSystem.show("AVISO: O sol nascerá em 30 segundos!", "alert");
        }
        state.avisouAmanhecer = true;
    }
    // --- 3. ATUALIZAÇÃO DO CLIMA OTIMIZADA ---
updateWeather(
    state.dt, passouUmSegundo, state.dayCount, player, hintSystem, state.isGameStarted, createParticles, 
    (val) => { state.screenShake = Math.max(state.screenShake, val); } // Callback para o tremor
);

// Sincroniza para o resto do main.js não quebrar
state.isRaining = weatherState.isRaining;
state.currentWeather = weatherState.current;

// --- 4. SPAWN DE ZUMBIS (Somente à Noite) ---
if (!state.isDay && passouUmSegundo) {
    state.zombieSpawnTimer++;
    
    // Atualiza timer da Lua de Sangue se estiver ativa
    if (state.isBloodMoon) {
        state.bloodMoonTimer++;
        if (state.bloodMoonTimer >= BLOOD_MOON_DURATION) state.isBloodMoon = false;
    }

    // Spawn a cada 45 segundos (Reduzido de 120 para mais ação!)
    if (state.zombieSpawnTimer >= 45) {
        // Agora nascem zumbis normais a partir da primeira noite (dayCount >= 1)!
        let normalCount = (state.dayCount >= 1) ? (state.isBloodMoon ? 12 : 4) : 0;
        let bloodCount = state.isBloodMoon ? 2 : 0;
        normalCount = Math.round(normalCount * luaMult("spawn"));

        for (let i = 0; i < normalCount; i++) spawnZombie("normal");
        for (let i = 0; i < bloodCount; i++) spawnZombie("blood");

        state.zombieSpawnTimer = 0;
    }
}
// Ativa e desativa o som da chuva conforme o clima
    if (state.isRaining && state.isGameStarted && !player.dead) {
        iniciarSomChuva();
    } else {
        pararSomChuva();
    }
// ATIVAÇÃO AUTOMÁTICA DE CONSTRUÇÃO PELA HOTBAR (PC E MOBILE)
const itemNaMao = player.slots[state.activeSlot];

if (itemNaMao && recipes[itemNaMao.id] && recipes[itemNaMao.id].isPlaceable && !state.inventoryOpen && !state.craftingOpen) {
    state.placingStructure = itemNaMao.id; // Fogueira ou Cerca ativa para posicionar!
} else {
    state.placingStructure = null;
}
// NOVO: Checa se existe algo bloqueando a linha reta entre o cuspidor e o alvo
// (árvores, pedras, ouro, cercas ou fogueiras). Usado pra decidir se ele para pra atirar
// ou continua se aproximando do alvo.
function cuspidorTemVisaoLivre(origX, origY, alvoX, alvoY) {
    const passos = 6;
    for (let i = 1; i <= passos; i++) {
        const px = origX + (alvoX - origX) * (i / passos);
        const py = origY + (alvoY - origY) * (i / passos);
        const perto = SpatialGrid.getNearby(px, py);
        for (const r of perto) {
            if (!r.alive) continue;
            const ehObstaculo = r.type === "tree" || r.type === "palm" || r.type === "stone" || r.type === "gold" || r.type === "wall_wood" || r.type === "campfire" || r.type === "chest";
            if (ehObstaculo && Math.hypot(px - r.x, py - r.y) < (r.r || 20)) {
                return false;
            }
        }
    }
    return true;
}

// --- ATUALIZAÇÃO E IA DOS ZUMBIS (100% RESTAURADA E SEM SIMPLIFICAÇÃO) ---
state.zombies.forEach(z => {
  if(!z.active) return;

  const dist = Math.hypot(player.x - z.x, player.y - z.y);

  // 🧹 De dia, zumbis a mais de 2200px somem (na água ou com céu nublado eles não queimam e acumulavam)
  if (state.isDay && dist > 2200) {
      z.active = false;
      z.noExplode = true;
      return;
  }

  if (z.angle === undefined) z.angle = 0;
  if (z.attackProgress === undefined) z.attackProgress = 0;
  if (z.atkCooldown === undefined) z.atkCooldown = 0;
  if (z.rainBehavior === undefined) z.rainBehavior = Math.random() < 0.5 ? "flee" : "attack";

  if (z.atkCooldown > 0) {
      z.atkCooldown -= 1 * state.dt;
  }

  // 1. Decisão de Alvo (Jogador ou Sabotagem de Estruturas com 20% de chance)
  if (z.isSaboteur === undefined) {
      z.isSaboteur = Math.random() < 0.20;
  }

  let alvoX = player.x;
  let alvoY = player.y;

  // 🏕️ Jogador dentro da cabana: zumbis normais perdem o alvo e vagam sem rumo
  if (player.inCabin && z.type !== "blood") {
      if (z.wanderTimer === undefined || z.wanderTimer <= 0) {
          z.wanderAng = Math.random() * Math.PI * 2;
          z.wanderTimer = 120 + Math.random() * 120;
      }
      z.wanderTimer -= 1 * state.dt;
      alvoX = z.x + Math.cos(z.wanderAng) * 600;
      alvoY = z.y + Math.sin(z.wanderAng) * 600;
  }

  // Se for sabotador e o jogador não estiver colado nele, procura cerca ou fogueira próxima:
  if (z.isSaboteur && dist > 110) {
      const estruturasPerto = SpatialGrid.getNearby(z.x, z.y);
      const alvoEstrutura = estruturasPerto.find(r => r.alive && (r.type === "wall_wood" || r.type === "campfire" || r.type === "cabin" || r.type === "bed" || r.type === "chest"));
      if (alvoEstrutura) {
          alvoX = alvoEstrutura.x;
          alvoY = alvoEstrutura.y;
      }
  }

  // CORREÇÃO CRÍTICA: 'speedZ' era usado mais abaixo sem nunca ser definido,
  // o que gerava um ReferenceError e travava o jogo inteiro (nada mais atualizava).
  // Também detecta se o zumbi está no rio, para nadar mais devagar e não pegar fogo.
  let inWaterZombie = isInRiver(z.x, z.y);
  let speedZ = z.speed;
  if (inWaterZombie) speedZ /= 2;

  // 2. Queima de dia e direção
  // 🔥 Zumbi só queima se for dia COM SOL DIRETO (não queima se estiver nublado, chovendo ou no rio)
let solBloqueado = (state.currentWeather === "cloudy" || state.isRaining);
let isBurning = state.isDay && !inWaterZombie && !solBloqueado;
  let angle;
  
  if (isBurning) {
      let damageFactor = state.isRaining ? 0.25 : 1.0;
      z.hp -= 0.8 * damageFactor * state.dt;
      if (z.hp <= 0) { z.active = false; z.noExplode = true; } // queimado pelo sol: não explode

      let deveFugir = !state.isRaining || (z.rainBehavior === "flee");
      angle = deveFugir ? Math.atan2(z.y - player.y, z.x - player.x) : Math.atan2(alvoY - z.y, alvoX - z.x);
      
      if (Math.random() < 0.25) {
          createParticles(z.x, z.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, 0.3);
      }
  } else {
      angle = Math.atan2(alvoY - z.y, alvoX - z.x);
  }
  z.angle = angle;

// --- 3. MOVIMENTAÇÃO E ESQUIVA DO CUSPIDOR ---
  // CORREÇÃO: Usamos a distância até o ALVO (Cerca, Fogo ou Player)
  let distAoAlvo = Math.hypot(alvoX - z.x, alvoY - z.y);
  let deveAndar = true;
  let moveAngle = angle;

  if (z.type === "spitter" && distAoAlvo < 420 && !isBurning) {
      // Só para pra atirar se tiver linha de visão livre até o alvo.
      // Se tiver árvore/pedra no caminho ele contorna; se for cerca/fogueira ele se aproxima pra destruir.
      if (cuspidorTemVisaoLivre(z.x, z.y, alvoX, alvoY)) {
          deveAndar = false;
      }
  }

  if (deveAndar) {
      z.x += Math.cos(moveAngle) * speedZ * state.dt;
      z.y += Math.sin(moveAngle) * speedZ * state.dt;
  }

  if (z.attackProgress > 0) {
      z.attackProgress -= 0.05 * state.dt; 
      if (z.attackProgress < 0) z.attackProgress = 0;
  }
  // --- 4. ATAQUE À DISTÂNCIA DO CUSPIDOR ---
  if (z.type === "spitter" && distAoAlvo < 450 && !isBurning && !deveAndar) {
      if (z.spitTimer === undefined) z.spitTimer = 0;
      if (z.spitTimer > 0) {
          z.spitTimer -= 1 * state.dt;
      } else {
          let spitSpeed = 8.5;
          zombieSpits.push({
              x: z.x, y: z.y,
              vx: Math.cos(z.angle) * spitSpeed,
              vy: Math.sin(z.angle) * spitSpeed,
              dist: 0, maxDist: 450, active: true, damage: 12    
          });
          z.attackProgress = 1.0; 
          z.spitTimer = 110 + Math.random() * 60; 
      }
  }

  // 5. Colisão e Ataque Rápido contra Obstáculos (Usa apenas a grade próxima, super leve!)
  const obstaculosPerto = SpatialGrid.getNearby(z.x, z.y);
  obstaculosPerto.forEach(res => {
      if (!res.alive || res.type === "stick" || res.type === "feather") return;
      if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) {
          // Sem empurrão, mas zumbis sabotadores ainda destroem cabana e cama
          if ((res.type === "cabin" || res.type === "bed") && z.isSaboteur && z.atkCooldown <= 0 &&
              Math.hypot(z.x - res.x, z.y - res.y) < (res.r || 30) + z.r) {
              z.attackProgress = 1.0;
              z.atkCooldown = 55;
              res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
              createParticles(res.x, res.y, "#8d6e63", 4, 0.8);
              if (res.hp <= 0) destruirEstrutura(res);
          }
          return;
      }
      const rDx = z.x - res.x;
      const rDy = z.y - res.y;
      const rDist = Math.hypot(rDx, rDy);
      const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
      const minDist = z.r + colRadius;

      if (rDist < minDist) {
          const angleCol = Math.atan2(rDy, rDx);
          const overlap = minDist - rDist;
          z.x += Math.cos(angleCol) * overlap;
          z.y += Math.sin(angleCol) * overlap;

          // Ataca cercas e fogueiras bloqueando o caminho
          if ((res.type === "wall_wood" || res.type === "campfire" || res.type === "chest") && z.atkCooldown <= 0) {
              if (dist > 70) {
                  z.attackProgress = 1.0;
                  z.atkCooldown = 55;
                  res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                  createParticles(res.x, res.y, res.type === "wall_wood" ? "#8d6e63" : "#e67e22", 4, 0.8);

                  if (res.type === "campfire") {
                      // 🔥 Em vez de dano instantâneo, incendeia o zumbi por 1 segundo (60 frames)
                      z.burnTimer = 60;
                      createParticles(z.x, z.y, "#ff5722", 8, 1.2);
                  }
                  if (res.hp <= 0) destruirEstrutura(res);
              }
          }
      }
  });

  // 5.5 COLISÃO ENTRE ZUMBIS (evita que fiquem um em cima do outro)
  state.zombies.forEach(other => {
      if (other === z || !other.active) return;
      const zdx = z.x - other.x;
      const zdy = z.y - other.y;
      const zDist = Math.hypot(zdx, zdy);
      const minZDist = z.r + other.r;
      if (zDist < minZDist && zDist > 0) {
          const pushAngle = Math.atan2(zdy, zdx);
          const overlap = (minZDist - zDist) / 2;
          z.x += Math.cos(pushAngle) * overlap;
          z.y += Math.sin(pushAngle) * overlap;
          other.x -= Math.cos(pushAngle) * overlap;
          other.y -= Math.sin(pushAngle) * overlap;
      }
  });

  // 5.8 FUSÍVEL DO ZUMBI EXPLOSIVO
  if (z.type === "bomber" && !isBurning) {
      if (z.fuse === undefined) z.fuse = -1;
      if (z.fuse < 0 && dist < 80 && !player.inCabin) z.fuse = 55; // acende o pavio ao chegar perto
      if (z.fuse >= 0) {
          z.fuse -= 1 * state.dt;
          if (z.fuse <= 0) { z.hp = 0; z.active = false; }
      }
  }

  // 6. Dano no Jogador
  if(z.type !== "bomber" && !(player.inCabin && z.type !== "blood") && dist < player.r + z.r){
    if (z.atkCooldown <= 0) {
        z.attackProgress = 1.0; 
        player.hp -= (z.type === "blood") ? 12.0 : (z.type === "brute") ? 16.0 : (z.type === "runner") ? 3.5 : 5.0; 
        createParticles(player.x, player.y, "#ff4d4d", 5, 1.2, z.angle, true); 
        z.atkCooldown = (z.type === "brute") ? 80 : 60; 
    }
  }
// 🔥 DANO DE QUEIMADURA NO ZUMBI:
if (z.burnTimer > 0) {
    if (inWaterZombie) {
        // Rio: Apaga na hora!
        z.burnTimer = 0;
        createParticles(z.x, z.y, "#e0e0e0", 4, 0.6);
    } else {
        // Chuva: Apaga 2.5x mais rápido
        let velocidadeApagarZ = state.isRaining ? 2.5 : 1.0;
        z.burnTimer -= velocidadeApagarZ * state.dt;
        z.hp -= 0.40 * state.dt;

        if (state.isRaining && Math.random() < 0.25) {
            createParticles(z.x, z.y, "#e0e0e0", 2, 0.5); // Vapor d'água
        } else if (Math.random() < 0.35) {
            createParticles(z.x, z.y, "#ff5722", 2, 0.6); // Fagulhas de fogo
        }
        if (z.hp <= 0) z.active = false;
    }
}
});
// 🧹 Limpeza automática de zumbis mortos da memória
// 💥 Explosivos mortos (por qualquer causa, menos sol) explodem antes de sumir
{
    let houveExplosao = true;
    while (houveExplosao) {
        houveExplosao = false;
        state.zombies.forEach(z => {
            if (!z.active && z.type === "bomber" && !z.exploded && !z.noExplode) {
                explodirZumbi(z);
                houveExplosao = true;
            }
        });
    }
}
for (let ei = state.explosions.length - 1; ei >= 0; ei--) {
    state.explosions[ei].life -= 1 * state.dt;
    if (state.explosions[ei].life <= 0) state.explosions.splice(ei, 1);
}
state.zombies = state.zombies.filter(z => z.active);

// 🌿 RESPAWN DE FRUTAS (Baseado em segundos reais)
    bushes.forEach(b => {
        if (b.isBerryBush && !b.hasFruit) {
            if (passouUmSegundo) b.respawnTimer++;
            if (passouUmSegundo && !state.isDay && state.currentMoon && state.currentMoon.id === "harvest") b.respawnTimer++; // 🌾 Lua da Colheita // Só aumenta 1 por segundo
            
            if (b.respawnTimer >= 120) { // 2 minutos exatos
                b.hasFruit = true;
                b.respawnTimer = 0;
            }
        }
    });
    // 🌲/⛏️ RESPAWN DE RECURSOS (Árvores, Pedras, Ouro)
    state.resources.forEach(res => {
        if (!res.alive) {
            if (passouUmSegundo) res.respawnTimer++;

            let tempoNecessario = 120; // 2 min padrão
            if (res.type === "gold") tempoNecessario = 180; // 3 min ouro

            if (res.respawnTimer >= tempoNecessario) {
                res.alive = true;
                res.respawnTimer = 0;
                res.hp = res.maxHp || 100; // Reseta o HP
                if (res.ref) res.ref.active = true; // Se for de montanha, reativa
            }
        }
    });
    // 🌱 CRESCIMENTO DAS PLANTAÇÕES (Enxada) - NOVO
    state.resources.forEach(res => {
        if (res.alive && res.type === "plantacao" && !res.ready) {
            if (passouUmSegundo) res.growTimer++;
            if (res.growTimer >= res.growTime) res.ready = true;
        }
    });
  let inWater = isInRiver(player.x, player.y);
  let isMoving =
  keys.w || keys.s || keys.a || keys.d ||
  (isMobile && touchMove.active);
  // EFEITO DE ÁGUA AO NADAR (ONDULAÇÕES DE ÁGUA EXPANSIVAS)
  if(inWater && isMoving && Math.random() < 0.22) {
      // Cria ondas expansivas translúcidas na água que imitam o nado
      createParticles(player.x, player.y, "rgba(173, 216, 230, 0.4)", 1, 0.6, null, false, true); // Ondulação azul-claro
      createParticles(player.x, player.y, "rgba(255, 255, 255, 0.35)", 1, 0.4, null, false, true); // Ondulação branca
  }

  let isSprinting =
  (!isMobile && keys.shift && !player.exhausted && player.stamina > 0) ||
  (isMobile && touchMove.active && Math.hypot(touchMove.dx, touchMove.dy) > joystick.radius * 0.8
 && !player.exhausted);
if (state.isGameStarted && !player.dead) {
    const itemNoSlot = player.slots[state.activeSlot];
    if (itemNoSlot) {
        // Converte o nome do item (ex: "axe_wood") para o index da arma (ex: 1)
        player.weapon = getWeaponIndexFromKey(itemNoSlot.id);
    } else {
        player.weapon = 0; // Fica com a mão se o slot estiver vazio
    }
}
if (state.isGameStarted && !player.dead) {
    if (player.foodCooldown > 0) {
        player.foodCooldown -= 1 * state.dt; // Usa apenas o DT (Pausa real)
    } else {
        let foodDrain = isSprinting ? 0.018 : 0.009;
        player.food -= foodDrain * state.dt;
    }
    if (player.food < 0) player.food = 0;

// --- LÓGICA DE TEMPERATURA RECALIBRADA ---
if (passouUmSegundo) {
    let seAquecendo = false;
    let seAquecendoFraco = false;

    // 1. Fogueiras próximas (Raio aumentado de 150 -> 200px e 350 -> 420px)
    state.resources.forEach(res => {
        if (res.type === "campfire" && res.alive) {
            const dist = Math.hypot(player.x - res.x, player.y - res.y);
            if (dist < 200) {
                seAquecendo = true;
            } else if (dist < 420) {
                seAquecendoFraco = true;
            }
        }
    });

    // 2. Tocha na mão ou acessório (Agora detecta a tocha na mochila sem sumir!)
    const temTochaAtiva = player.slots.some(s => s && s.id === "torch");
    if ((player.weapon === 6 || player.accessory === "torch") && temTochaAtiva) {
        seAquecendo = true;
    }

    // 3. Dia com sol aquece
    if (state.isDay && !state.isRaining) {
        seAquecendo = true;
    }

    if (player.inCabin) {
        player.temp = Math.min(100, player.temp + 1.5); // 🏕️ Abrigo: imune ao frio/chuva e recupera aos poucos
    } else if (seAquecendo) {
        player.temp = Math.min(100, player.temp + 3.0); // Aquece um pouco mais rápido perto do fogo
    } else if (seAquecendoFraco) {
        player.temp = Math.min(100, Math.max(8, player.temp + 0.4));
    } else {
        // 🔥 NÍVEL DE FRIO RECALIBRADO (DESAFIADOR, MAS JUSTO):
        let perda = 0.42; // Dia normal sem sol direto (era 0.5)
        if (state.isRaining && state.isDay) perda = 1.05; // Dia de tempestade (era 1.2)
        if (!state.isDay && !state.isRaining) perda = 1.95; // Noite escura (era 2.2)
        if (!state.isDay && state.isRaining) perda = 3.5;  // Noite com chuva intensa (era 4.0)
        
        player.temp = Math.max(0, player.temp - perda * (!state.isDay ? luaMult("temp") : 1));
    }

    player.coldSlow = (player.temp < 30) ? 0.85 : 1.0; 
    
    if (player.temp < 30 && !hintSystem.activeAlert) {
        hintSystem.show("AVISO: Você está com frio! Procure uma fogueira ou use uma tocha.", "alert");
    }
}

// 🍗 FOME → DANO OU REGENERAÇÃO
  if(player.food <= 0){
    player.food = 0;
    player.hp -= 0.075 * state.dt;

    if (agora - state.ultimoRonco >= 6000) {
        tocarSom("SINTETIZADOR_FOME");
        state.ultimoRonco = agora;
    }
  }
// 🔥 EFEITO DE INCÊNDIO NO JOGADOR:
if (player.burnTimer > 0) {
    if (inWater) {
        // Rio: Apaga na hora!
        player.burnTimer = 0;
        createParticles(player.x, player.y, "#e0e0e0", 6, 0.8, null, false, true);
    } else {
        // Chuva: Apaga 2.5x mais rápido e solta vapor
        let velocidadeApagar = state.isRaining ? 2.5 : 1.0;
        player.burnTimer -= velocidadeApagar * state.dt;
        player.hp -= 0.12 * state.dt;

        if (state.isRaining && Math.random() < 0.25) {
            createParticles(player.x, player.y, "#e0e0e0", 2, 0.5); // Vapor da chuva
        } else if (Math.random() < 0.3) {
            createParticles(player.x, player.y, "#ff5722", 2, 0.5); // Fagulhas de fogo
        }
    }
}
  // 🔥 NOVO: HIPOTERMIA (IGUAL AO STARVE.IO)
  // Se a temperatura zerar, o jogador começa a congelar e perde vida rapidamente!
  if (player.temp <= 0) {
    player.temp = 0;
    player.hp -= 0.025 * state.dt; // Perda de vida severa por segundo congelando
    if (passouUmSegundo && !hintSystem.activeAlert) {
        hintSystem.show("PERIGO: Você está congelando! Aproxime-se de uma fogueira ou equipe uma tocha!", "alert");
    }
  }
// Regeneração se estiver bem alimentado (travada no limite máximo)
  if(player.food > player.maxFood * 0.75 && player.hp < player.maxHp){
    player.hp = Math.min(player.maxHp, player.hp + 0.04 * state.dt);
  }

  // 2. Alerta de Fome
  if (player.food <= 0 && !hintSystem.activeAlert) {
      hintSystem.show("PERIGO: Você está morrendo de fome!", "alert");
  } else if (player.food < 25 && !hintSystem.activeAlert) {
      hintSystem.show("AVISO: Você está ficando com fome. Procure alimento.", "alert");
  }

  // ❤️ SENSOR DE VIDA CRÍTICA (Menos de 20% da vida máxima)
  if (player.hp > 0 && player.hp <= player.maxHp * 0.20) {
      // Toca o coração a cada 2 segundos e ativa o flash vermelho
      if (agora - state.ultimoBatimento >= 2000) {
          tocarSom("SINTETIZADOR_CORACAO");
          state.flashSangue = 0.45; // Intensidade máxima do vermelho nas bordas
          state.ultimoBatimento = agora;
      }
  }

  // Faz a tela vermelha sumir suavemente a cada frame
  if (state.flashSangue > 0) {
      state.flashSangue -= 0.01 * state.dt; // Desvanece lentamente
      if (state.flashSangue < 0) state.flashSangue = 0;
  }

if(player.hp <= 0 && !player.dead) {
  player.hp = 0;
  player.dead = true;
  state.flashSangue = 0; // Desliga o flash ao morrer
  
  // --- SISTEMA DE RECORDE DE DIAS ---
  let recorde = localStorage.getItem("zumi_record_dias") || 1;
  if (state.dayCount > recorde) {
      localStorage.setItem("zumi_record_dias", state.dayCount);
      recorde = state.dayCount;
  }
  
  // Exibe a mensagem personalizada na tela de Game Over
  document.getElementById("deathMsg").innerHTML = `Você sobreviveu por ${state.dayCount} dias!<br>Seu Recorde: ${recorde} dias.`;
  
  prepararTelaDeMorte(); // 🛏️ Game Over diferenciado se houver cama viva
  document.getElementById("gameOver").style.display = "flex";
  avisarMorteServidor();
}
// === CONTROLE DE STAMINA (APÓS UPDATE) ===
if (player.stamina <= 0) {
  player.stamina = 0;
  player.exhausted = true;
}

if (player.exhausted && player.stamina >= player.maxStamina - 0.1) {
  player.stamina = player.maxStamina;
  player.exhausted = false;
}

  if(isSprinting) player.stamina -= 0.8;
  else if(player.stamina < player.maxStamina) player.stamina = Math.min(player.stamina + 0.4 * state.dt, player.maxStamina);

let moveSpeed = (isSprinting && !player.exhausted && isMoving) ? player.speed * 1.8 : player.speed;
    moveSpeed *= player.speedMultiplier; // AQUI O EFEITO ACONTECE
    moveSpeed *= (player.coldSlow || 1.0);
    if (inWater) moveSpeed /= 2;

// --- MOVIMENTO NORMALIZADO ---
let moveUp = keys.arrowup;
let moveLeft = keys.arrowleft;
let moveDown = keys.s || keys.arrowdown;
let moveRight = keys.d || keys.arrowright;

if (state.keyboardLayout === "QWERTY") {
    moveUp = moveUp || keys.w;
    moveLeft = moveLeft || keys.a;
} else if (state.keyboardLayout === "AZERTY") {
    moveUp = moveUp || keys.z;
    moveLeft = moveLeft || keys.q;
}

// 🎮 CONTROLE (PC/PS4) - NOVO: analógico esquerdo movimenta o personagem
if (state.gpState) {
    if (state.gpState.moveX < 0) moveLeft = true;
    if (state.gpState.moveX > 0) moveRight = true;
    if (state.gpState.moveY < 0) moveUp = true;
    if (state.gpState.moveY > 0) moveDown = true;
}

let vx = 0;
let vy = 0;
if (moveUp) vy -= 1;
if (moveDown) vy += 1;
if (moveLeft) vx -= 1;
if (moveRight) vx += 1;

if (vx !== 0 || vy !== 0) {
    const dist = Math.hypot(vx, vy);
    vx /= dist;
    vy /= dist;
    player.x += vx * moveSpeed * state.dt;
    player.y += vy * moveSpeed * state.dt;
}

// Movimento Mobile (já costuma ser normalizado pelo joystick, mas mantemos o seu original)
if(isMobile && touchMove.active){
  const len = Math.hypot(touchMove.dx, touchMove.dy) || 1;
  const nx = touchMove.dx / len;
  const ny = touchMove.dy / len;
  const speedFactor = Math.min(len / joystick.radius, 1);
    player.x += nx * moveSpeed * speedFactor * state.dt;
    player.y += ny * moveSpeed * speedFactor * state.dt;
}

  // 💢 Knockback (onça): empurrão que vai perdendo força a cada frame
  if (player.knockVX || player.knockVY) {
      player.x += player.knockVX * state.dt;
      player.y += player.knockVY * state.dt;
      const atrito = Math.pow(0.82, state.dt);
      player.knockVX *= atrito;
      player.knockVY *= atrito;
      if (Math.hypot(player.knockVX, player.knockVY) < 0.2) { player.knockVX = 0; player.knockVY = 0; }
  }

  player.x = Math.max(player.r, Math.min(MAP - player.r, player.x));
  player.y = Math.max(player.r, Math.min(MAP - player.r, player.y));
  }
// --- COLISÃO OTIMIZADA COM A GRADE ---
const nearbyStuff = SpatialGrid.getNearby(player.x, player.y);

nearbyStuff.forEach(res => {
    if (!res.alive) return; // ✅ CORREÇÃO: Árvores e pedras destruídas NUNCA mais barram o player!
    if (res.type === "stick" || res.type === "feather") return; 
    if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) return;      

    const dx = player.x - res.x;
    const dy = player.y - (res.type === "palm" ? res.y + 10 : res.y);
    const dist = Math.hypot(dx, dy);
    
    let colRadius = res.r || 20;
    if (res.type === "palm") colRadius = 20;

    if (dist < player.r + colRadius) {
        const angle = Math.atan2(dy, dx);
        const overlap = (player.r + colRadius) - dist;
        player.x += Math.cos(angle) * overlap;
        player.y += Math.sin(angle) * overlap;
    }
});

// 👥 COLISÃO SÓLIDA COM OUTROS JOGADORES (Um não atravessa o outro)
Object.keys(otherPlayers).forEach(id => {
    const op = otherPlayers[id];
    const dx = player.x - op.x;
    const dy = player.y - op.y;
    const dist = Math.hypot(dx, dy);
    const minDist = player.r + 20;

    if (dist < minDist && dist > 0) {
        const angleCol = Math.atan2(dy, dx);
        const overlap = minDist - dist;
        player.x += Math.cos(angleCol) * overlap;
        player.y += Math.sin(angleCol) * overlap;
    }
});
// Colisão OTIMIZADA: Apenas fogueiras se afastam de objetos
state.resources.filter(r => r.type === "campfire" && r.alive).forEach(fog => {
    // Checa apenas contra objetos próximos (economiza CPU)
    state.resources.forEach(obj => {
        if (fog === obj || !obj.alive || obj.type === "stick" || ESTRUTURAS_ATRAVESSAVEIS.includes(obj.type)) return;
        
        const dx = fog.x - obj.x;
        const dy = fog.y - obj.y;
        const dist = Math.hypot(dx, dy);
        const minDist = fog.r + (obj.r || 20);

        if (dist < minDist) {
            const angle = Math.atan2(dy, dx);
            const overlap = minDist - dist;
            // A fogueira "desliza" para fora do objeto
            fog.x += Math.cos(angle) * overlap;
            fog.y += Math.sin(angle) * overlap;
        }
    });
});
// 🐇 COLISÃO FÍSICA COM COELHOS
state.animals.forEach(ani => {
    if (!ani.alive) return; // Só colide se estiver vivo

    const dx = player.x - ani.x;
    const dy = player.y - ani.y;
    const dist = Math.hypot(dx, dy);
    
    if (dist < player.r + ani.r) {
        const angle = Math.atan2(dy, dx);
        const overlap = (player.r + ani.r) - dist;
        player.x += Math.cos(angle) * overlap;
        player.y += Math.sin(angle) * overlap;
    }
});
birds.forEach(b => {
    if (!b.active || !b.resting) return; // Só colide se estiver no chão

    const dist = Math.hypot(player.x - b.x, player.y - b.y);
    const minDist = player.r + b.r;

    if (dist < minDist) {
        const angle = Math.atan2(player.y - b.y, player.x - b.x);
        const overlap = minDist - dist;
        // Empurra o player levemente para fora do passarinho
        player.x += Math.cos(angle) * overlap;
        player.y += Math.sin(angle) * overlap;
    }
});
fishes.forEach(f => {
    if (!f.alive) return;

    const dx = f.x - player.x;
    const dy = f.y - player.y;
    const dist = Math.hypot(dx, dy);
    const agora = Date.now();

if (dist <= 1000) {

    // --- 1. LÓGICA DE SUSTO (Fuga imediata) ---
    if (f.assustado) {
        f.isBoosting = true;
        f.lastBoost = agora;
        // Foge para a direção oposta do player
        f.angle = Math.atan2(f.y - player.y, f.x - player.x);
        f.assustado = false; 
        f.recusouIsca = true;
        setTimeout(() => { f.isBoosting = false; f.recusouIsca = false; }, 1500);
    }

    // --- 2. VERIFICAÇÃO DE ESTADO ---
    // SE NÃO ESTIVER PRESO, ELE NADA E SE ATRAI PELA ISCA
    if (!f.presoNoAnzol) {
        
        // Inteligência de Fuga Natural (do player)
        if (dist < 220) {
            if (dist < 120 && agora - (f.lastBoost || 0) > 2000) {
                f.isBoosting = true;
                f.lastBoost = agora;
                f.angle = Math.atan2(dy, dx);
                setTimeout(() => { f.isBoosting = false; }, 600);
            }
            let anguloFuga = Math.atan2(dy, dx);
            let diff = anguloFuga - f.angle;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            f.angle += diff * 0.1; 
        }

        // ATRAÇÃO DA ISCA
        if (state.isFishing && !state.fishBite && !f.recusouIsca) {
            const dAnzol = Math.hypot(f.x - player.anzolDestX, f.y - player.anzolDestY);
            if (dAnzol < 200) {
                // Chance de recusar
                if (Math.random() < 0.005) { 
                    f.recusouIsca = true;
                    f.angle += Math.PI; 
                    setTimeout(() => { f.recusouIsca = false; }, 8000); 
                    return; 
                }

                let angIsca = Math.atan2(player.anzolDestY - f.y, player.anzolDestX - f.x);
                let diff = angIsca - f.angle;
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                f.angle += diff * 0.1;

                if (dAnzol < 15) {
                    state.fishBite = true; 
                    f.presoNoAnzol = true;
                    state.fishTimer = 180;
                }
            }
        }

        // MOVIMENTO FÍSICO (Aplica a velocidade se não estiver preso)
        let moveSpeed = f.isBoosting ? 9.5 : (dist < 220 ? 3.5 : 1.2);
        f.x += Math.cos(f.angle) * moveSpeed;
        f.y += Math.sin(f.angle) * moveSpeed;

    } else {
        // --- 3. SE ESTIVER PRESO (Seguro contra sumiço) ---
        if (player.anzolDestX !== null && !isNaN(player.anzolDestX)) {
            f.x = player.anzolDestX;
            f.y = player.anzolDestY;
            f.angle += 0.25; 
        } else {
            f.presoNoAnzol = false;
        }
    }
    // --- 4. COLISÃO SÓLIDA PLAYER vs PEIXE (Igual Onça vs Player) ---
    if (dist < player.r + f.r) {
        const angP = Math.atan2(dy, dx);
        const overlapP = (player.r + f.r) - dist;
        // Divide o empurrão entre os dois para não bugar
        player.x -= Math.cos(angP) * (overlapP * 0.2); // Player sente um "toque"
        player.y -= Math.sin(angP) * (overlapP * 0.2);
        f.x += Math.cos(angP) * (overlapP * 0.8);
        f.y += Math.sin(angP) * (overlapP * 0.8);
    }
// --- 4. COLISÃO PEIXE vs PEIXE (PARA NÃO SOBREPOR) ---
    fishes.forEach(other => {
        if (other === f || !other.alive) return;
        if (Math.abs(f.x - other.x) < 30 && Math.abs(f.y - other.y) < 30) {
            const dxF = other.x - f.x;
            const dyF = other.y - f.y;
            const distF = Math.hypot(dxF, dyF);
            if (distF < f.r + other.r) {
                const angF = Math.atan2(dyF, dxF);
                const overlapF = (f.r + other.r) - distF;
                f.x -= Math.cos(angF) * (overlapF / 2);
                f.y -= Math.sin(angF) * (overlapF / 2);
                other.x += Math.cos(angF) * (overlapF / 2);
                other.y += Math.sin(angF) * (overlapF / 2);
            }
        }
    });
    // --- 5. COLISÃO COM RECURSOS (OTIMIZADO COM GRADE ESPACIAL) ---
    // Em vez de varrer 5.000 árvores da terra, o peixe só consulta os 2 ou 3 objetos da água ao seu redor!
    const obstaculosPerto = SpatialGrid.getNearby(f.x, f.y);
    for (let i = 0; i < obstaculosPerto.length; i++) {
        let res = obstaculosPerto[i];
        if (!res.alive || res.type === "stick" || res.type === "feather") continue;

        const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
        const minDist = f.r + colRadius;
        const rDx = f.x - res.x;
        const rDy = f.y - res.y;

        // Bounding box rápido: se a distância em X ou Y for maior que o raio, pula o cálculo pesado
        if (Math.abs(rDx) < minDist && Math.abs(rDy) < minDist) {
            const rDist = Math.hypot(rDx, rDy);
            if (rDist < minDist && rDist > 0) {
                const angleCol = Math.atan2(rDy, rDx);
                const overlap = minDist - rDist;
                f.x += Math.cos(angleCol) * overlap;
                f.y += Math.sin(angleCol) * overlap;
                f.angle = angleCol + (Math.random() - 0.5);
            }
        }
    }

   } else {
        // --- PEIXE LONGE: APENAS MOVIMENTO BÁSICO ---
        // Ele continua nadando para não ficar parado, mas sem processar física pesada
        f.x += Math.cos(f.angle) * 1.2;
        f.y += Math.sin(f.angle) * 1.2;
    }

    // --- 6. LIMITES DO RIO (FÍSICO) ---
    // Deixamos fora do if para que o peixe nunca saia do mapa, mesmo longe
    const r = rivers[0];
    if (r) {
        if (f.x < r.x + f.r) { f.x = r.x + f.r; f.angle = 0; }
        if (f.x > r.x + r.w - f.r) { f.x = r.x + r.w - f.r; f.angle = Math.PI; }
        if (f.y < r.y + f.r) { f.y = r.y + f.r; f.angle = Math.PI / 2; }
        if (f.y > r.y + r.h - f.r) { f.y = r.y + r.h - f.r; f.angle = -Math.PI / 2; }
    }
});
// --- SISTEMA DE ONÇAS (JAGUARS) UNIFICADO ---
jaguars.forEach(j => {
    if (!j.alive) return;

    if (j.biteCooldown > 0) j.biteCooldown -= 1 * state.dt; // recarga da mordida (em frames, independe do Hz da tela)

    const dx = player.x - j.x;
    const dy = player.y - j.y;
    const distToPlayer = Math.hypot(dx, dy);
    const agora = Date.now();

    if (distToPlayer <= 2000) {

    // 2. REGRA DE VISÃO COM MATO
    // Ela te vê se: você NÃO está escondido OU se ela estiver colada (faro/dist < 80)
    let podeVerPlayer = player.inCabin ? false : (!player.hidden || distToPlayer < 80);

    let moveSpeed = 0;

    // Ela só entra em Modo Caça se puder te ver e estiver no alcance de 400px/500px
    if (distToPlayer < 500 && podeVerPlayer) {
        // --- MODO CAÇA ---
        j.estado = "cacando";
        j.angle = Math.atan2(dy, dx);

        // Lógica do Bote (Dash) - O impulso visual que você gostou
       if (agora - j.lastDash > 2000 && !j.isDashing) {
            j.isDashing = true;
            j.lastDash = agora;
            j.dashEndTime = agora + 400; // Aumentei levemente a duração para 400ms para o bote ser mais letal
        }
        if (j.isDashing && agora > j.dashEndTime) j.isDashing = false;

        // MULTIPLICADOR AUMENTADO PARA 1.8 
        moveSpeed = j.isDashing ? j.speed * 1.8 : j.speed;

        // Dano de contato (se encostar no player)
        if (distToPlayer < j.r + player.r) {
            if (j.biteCooldown === undefined) j.biteCooldown = 0;
            if (j.biteCooldown <= 0) {
                player.hp -= 12;          // mordida: ~12 de dano
                j.biteCooldown = 45;      // a cada 45 frames (~0,75s)
                j.isDashing = false;      // recua o bote depois de morder
                j.lastDash = agora;

                // Knockback: empurra o jogador para longe da onça
                const angKB = Math.atan2(player.y - j.y, player.x - j.x);
                player.knockVX = Math.cos(angKB) * 9;
                player.knockVY = Math.sin(angKB) * 9;

                createParticles(player.x, player.y, "#ff4d4d", 8, 1.4, angKB, true);
                state.screenShake = Math.max(state.screenShake, 9);
            }
        }

    } else {
        // --- MODO VADIAR (Aqui o mato funciona e ela passeia) ---
        j.estado = "vadiando";
        j.isDashing = false;

        if (passouUmSegundo) j.timer--; 
        
        if (!j.timer || j.timer <= 0) {
            j.angle = Math.random() * Math.PI * 2;
            j.timer = 3 + Math.random() * 5;
        }
        
        moveSpeed = 2.5;
    }

    // --- 3. LÓGICA DA ÁGUA (Copiada do Coelho) ---
    let inWaterJaguar = typeof isInRiver === "function" ? isInRiver(j.x, j.y) : false;
    
    if (inWaterJaguar) {
        moveSpeed /= 2; // Corta a velocidade pela metade na água
        
        // Efeito visual opcional de "espirrar água" se estiver caçando
        if (j.estado === "cacando" && Math.random() < 0.15) {
            if (typeof createParticles === "function") createParticles(j.x, j.y, "#a0d8ef", 1, 0.3);
        }
    }

    // Aplica o movimento final com a velocidade já reduzida pela água
    if (distToPlayer > 10 || j.estado === "vadiando") {
        j.x += Math.cos(j.angle) * moveSpeed * state.dt;
        j.y += Math.sin(j.angle) * moveSpeed * state.dt;
    }

    // 4. COLISÕES COM RECURSOS (OTIMIZADO COM GRADE)
    const obstaculosOnca = SpatialGrid.getNearby(j.x, j.y);
    for (let oIdx = 0; oIdx < obstaculosOnca.length; oIdx++) {
        const res = obstaculosOnca[oIdx];
        if (!res.alive || res.type === "stick" || res.type === "feather") continue;
        if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) continue;
        const rDx = j.x - res.x;
        const rDy = j.y - res.y;
        const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
        const minDist = j.r + colRadius;
        
        if (Math.abs(rDx) < minDist && Math.abs(rDy) < minDist) {
            const rDist = Math.hypot(rDx, rDy);
            if (rDist < minDist && rDist > 0) {
                const angle = Math.atan2(rDy, rDx);
                const overlap = minDist - rDist;
                j.x += Math.cos(angle) * overlap;
                j.y += Math.sin(angle) * overlap;
                j.angle = angle + (Math.random() - 0.5);
            }
        }
    }

    // 5. COLISÃO JAGUAR vs PLAYER (Sólida)
    if (distToPlayer < player.r + j.r) {
        const angleP = Math.atan2(dy, dx);
        const overlapP = (player.r + j.r) - distToPlayer;
        player.x += Math.cos(angleP) * (overlapP / 2);
        player.y += Math.sin(angleP) * (overlapP / 2);
        j.x -= Math.cos(angleP) * (overlapP / 2);
        j.y -= Math.sin(angleP) * (overlapP / 2);
    }

    // 6. COLISÃO JAGUAR vs JAGUAR
    jaguars.forEach(other => {
        if (other === j || !other.alive) return;
        const dxJ = other.x - j.x;
        const dyJ = other.y - j.y;
        const distJ = Math.hypot(dxJ, dyJ);
        if (distJ < j.r + other.r) {
            const angJ = Math.atan2(dyJ, dxJ);
            const overlapJ = (j.r + other.r) - distJ;
            j.x -= Math.cos(angJ) * (overlapJ / 2);
            j.y -= Math.sin(angJ) * (overlapJ / 2);
            other.x += Math.cos(angJ) * (overlapJ / 2);
            other.y += Math.sin(angJ) * (overlapJ / 2);
        }
    });
// --- ADIÇÃO: COLISÃO FÍSICA DA ONÇA CONTRA COELHOS (Impede que entrem um no outro) ---
    state.animals.forEach(ani => {
        if (!ani.alive) return;
        let d = Math.hypot(ani.x - j.x, ani.y - j.y);
        if (d < ani.r + j.r) {
            let angleCol = Math.atan2(ani.y - j.y, ani.x - j.x);
            let overlap = (ani.r + j.r) - d;
            j.x -= Math.cos(angleCol) * overlap * 0.5;
            j.y -= Math.sin(angleCol) * overlap * 0.5;
            ani.x += Math.cos(angleCol) * overlap * 0.5;
            ani.y += Math.sin(angleCol) * overlap * 0.5;
        }
    });

    // --- ADIÇÃO: COLISÃO FÍSICA DA ONÇA CONTRA PÁSSAROS POUSADOS NO CHÃO ---
    birds.forEach(b => {
        if (!b.active || !b.resting) return;
        let d = Math.hypot(b.x - j.x, b.y - j.y);
        if (d < b.r + j.r) {
            let angleCol = Math.atan2(b.y - j.y, b.x - j.x);
            let overlap = (b.r + j.r) - d;
            j.x -= Math.cos(angleCol) * overlap * 0.5;
            j.y -= Math.sin(angleCol) * overlap * 0.5;
            b.x += Math.cos(angleCol) * overlap * 0.5;
            b.y += Math.sin(angleCol) * overlap * 0.5;
        }
    });
} else {
        // --- ONÇA LONGE: APENAS VADIAR BÁSICO ---
        j.estado = "vadiando";
        j.isDashing = false;
        // Movimento suave para não ficar parado
        j.x += Math.cos(j.angle) * 1.5 * state.dt; 
        j.y += Math.sin(j.angle) * 1.5 * state.dt;
    }

    // --- LIMITES DO MAPA (Mantido fora do IF) ---
// Impede que a onça fique travada na borda do mapa
    let batendoNaBordaJ = false;
    if (j.x <= j.r) { j.x = j.r; batendoNaBordaJ = true; }
    if (j.x >= MAP - j.r) { j.x = MAP - j.r; batendoNaBordaJ = true; }
    if (j.y <= j.r) { j.y = j.r; batendoNaBordaJ = true; }
    if (j.y >= MAP - j.r) { j.y = MAP - j.r; batendoNaBordaJ = true; }

    if (batendoNaBordaJ) {
        // Redireciona o ângulo de volta para o centro do mapa
        j.angle = Math.atan2(MAP/2 - j.y, MAP/2 - j.x) + (Math.random() - 0.5) * 0.5;
        j.timer = 3 + Math.random() * 5; // Reinicia o timer de passeio
    }
});
// --- 1. COLETA PASSIVA (GRAVETOS NO CHÃO) ---
state.resources.forEach(res => {
  if(!res.alive) return;
if(res.type === "stick"){
  if(Math.hypot(player.x - res.x, player.y - res.y) < player.r + res.r){
    if(player.sticks < LIMITES.recursos) {
      res.alive = false;
      if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
      res.respawnTimer = 0;
      player.sticks = Math.min(LIMITES.recursos, player.sticks + 1);
      adicionarAoInventario("sticks", 1); // <- Aparece na mochila!
      if(typeof createParticles === "function") createParticles(res.x, res.y, "#8b5a2b", 4, 0.5);
    }
  }
}
});

// --- 2. SISTEMA DE MIRA (MOBILE / MOUSE / CONTROLE) ---
if (state.gpState && Math.hypot(state.gpState.aimX, state.gpState.aimY) > 0.15) {
  // 🎮 Analógico direito do controle mirando ativamente
  player.angle = Math.atan2(state.gpState.aimY, state.gpState.aimX);
} else if (state.gpState && Math.hypot(state.gpState.moveX, state.gpState.moveY) > 0.15) {
  // 🎮 Sem mira no direito: olha pra onde está andando
  player.angle = Math.atan2(state.gpState.moveY, state.gpState.moveX);
} else if(isMobile){
  // Lê a inclinação do analógico direito em tempo real
  if(touchAim.active && Math.hypot(touchAim.dx, touchAim.dy) > 5){
    player.angle = Math.atan2(touchAim.dy, touchAim.dx);
  }
} else {
  const screenPlayerX = player.x - camX();
  const screenPlayerY = player.y - camY();
  player.angle = Math.atan2(mouse.y - screenPlayerY, mouse.x - screenPlayerX);
}

// --- 3. SISTEMA DE ATAQUE UNIFICADO ---
const tentandoAtacar = (!isMobile && mouse.down) || (isMobile && state.touchAttack) || (state.gpState && state.gpState.atacar && !state.inventoryOpen && !state.craftingOpen);

// --- DISPARO DO ARCO COM FLECHAS DA MOCHILA ---
const totalFlechas = contarFlechas(); // Sincroniza em tempo real!

if (player.weapon === 8 && !player.dead) {
    if (tentandoAtacar && totalFlechas > 0 && !player.attacking) {
        // Enquanto segura o clique, carrega o arco
        player.bowCharge = Math.min(1.0, (player.bowCharge || 0) + 0.03 * state.dt); 
    } else if (!tentandoAtacar && player.bowCharge > 0) {
        // Ao soltar, dispara a flecha
        shootArrowCharged(player.bowCharge);
        player.attacking = true;
        player.atkTimer = weapons[8].speed;
        player.bowCharge = 0;
    } else {
        player.bowCharge = 0;
    }
}
// 1. GATILHO DE ATAQUE (Clique/Toque)
if (tentandoAtacar && !player.attacking && player.atkTimer <= 0 && !state.craftingOpen && !state.inventoryOpen) {
    const w = weapons[player.weapon];
 
    if (w.style === "bow") {
        // Arco
    } 
    else if (w.style === "fishing_rod") {
        // Vara de pesca
    } 
    else {
        player.attacking = true;
        player.atkTimer = w.speed; // Trava o tempo de recarga da arma
        player.attackProgress = 1;

        const hx = player.x + Math.cos(player.angle) * w.range;
        const hy = player.y + Math.sin(player.angle) * w.range;

        // --- A. COLETA DE FRUTAS (OTIMIZADO COM BREAK E BOUNDING BOX) ---
        for (let i = 0; i < bushes.length; i++) {
            const b = bushes[i];
            if (!b.hasFruit) continue;
            const maxReach = b.r + 25;
            if (Math.abs(hx - b.x) < maxReach && Math.abs(hy - b.y) < maxReach) {
                if (Math.hypot(hx - b.x, hy - b.y) < maxReach) {
                    b.hasFruit = false;
                    
                    let fruitId = "apple"; 
                    if (b.variant === "grape") fruitId = "grape";
                    if (b.variant === "pepper") fruitId = "pepper";

                    const coletado = adicionarAoInventario(fruitId, 1); 
                    if (coletado) {
                        if (b._bushIdx !== undefined) enviarArbustoColhido(b._bushIdx);
                        tocarSom(SONS.fruta);
                        createParticles(hx, hy, b.fruitColor || "#ff4d4d", 8, 1, null, true);
                    } else {
                        b.hasFruit = true; 
                        tocarSom(SONS.erro);
                        hintSystem.show("INVENTÁRIO CHEIO!", "alert");
                    }
                    break; // Encontrou o arbusto, para o loop imediatamente
                }
            }
        }

        // --- B. RECURSOS (Madeira, Pedra, Ouro) - OTIMIZADO COM SPATIAL GRID ---
        const recursosPertoDoGolpe = SpatialGrid.getNearby(hx, hy);
        for (let i = 0; i < recursosPertoDoGolpe.length; i++) {
            const res = recursosPertoDoGolpe[i];
            if (!res.alive) continue;
            const reach = (res.r || 20) + 15;
            if (Math.abs(hx - res.x) > reach || Math.abs(hy - res.y) > reach) continue;
            if (Math.hypot(hx - res.x, hy - res.y) > reach) continue;

            // --- CORTE DE ÁRVORES / PALMEIRAS ---
            if (res.type === "tree" || res.type === "palm") {
                if (w.style === "axe" || w.style === "hand") {
                    if (player.weapon === 1 && res.hp >= 300) {
                        feedbackFerramentaFraca(hx, hy, "Este machado é muito fraco para esta árvore!");
                    } else {
                        res.hp -= w.damage;
                        createParticles(hx, hy, res.type === "tree" ? "#6d4c41" : "#27ae60", 6, 1.0, player.angle);

                        if (res.hp <= 0) {
                            if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);

                            res.alive = false;
                            res.respawnTimer = 0;
                            state.screenShake = Math.max(state.screenShake, 11); 
                            
                            if (res.type === "tree") {
                                const madeiraGanha = res.yield || 1;
                                player.wood = Math.min(LIMITES.recursos, player.wood + madeiraGanha);
                                player.sticks = Math.min(LIMITES.recursos, player.sticks + 2);
                                adicionarAoInventario("wood", madeiraGanha);
                                adicionarAoInventario("sticks", 2);
                            } else { 
                                // PALMEIRA DERRUBADA:
                                player.wood = Math.min(LIMITES.recursos, player.wood + 2);
                                player.sticks = Math.min(LIMITES.recursos, player.sticks + 1);
                                adicionarAoInventario("wood", 2);
                                adicionarAoInventario("sticks", 1);
                                adicionarAoInventario("coconut", 1);
                                createParticles(res.x, res.y, "#ffffff", 8, 1.2, player.angle);
                            }
                        } else if (res._mapIdx !== undefined) {
                            enviarRecursoDanificado(res._mapIdx, res.hp);
                        }
                    }
                }
            }
            // --- MINERAÇÃO DE PEDRA / OURO ---
            else if (res.type === "stone" || res.type === "gold") {
                if (w.style === "pickaxe") {
                    if (player.weapon === 2 && res.type === "gold") {
                        feedbackFerramentaFraca(hx, hy, "Você precisa de uma picareta de pedra para minerar ouro!");
                    } else {
                        res.hp -= w.damage;
                        createParticles(hx, hy, res.type === "gold" ? "#FFD700" : "#7f8c8d", 8, 1.0, player.angle);

                        if (res.hp <= 0) {
                            if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);

                            res.alive = false;
                            res.respawnTimer = 0;
                            state.screenShake = Math.max(state.screenShake, 14); 
                            
                            if (res.type === "gold") {
                                player.gold = Math.min(LIMITES.recursos, player.gold + 1);
                                adicionarAoInventario("gold", 1);
                            }
                            if (res.type === "stone") {
                                player.stone = Math.min(LIMITES.recursos, player.stone + 1);
                                adicionarAoInventario("stone", 1);
                            }
                            if (res.ref) res.ref.active = false;
                        } else if (res._mapIdx !== undefined) {
                            enviarRecursoDanificado(res._mapIdx, res.hp);
                        }
                    }
                }
            }
        }

        // --- C. INIMIGOS E ANIMAIS (Corpo-a-Corpo) ---
        state.zombies.forEach(z => {
            if (!z.active) return;
            if (Math.hypot(hx - z.x, hy - z.y) < z.r + 15) {
                z.hp -= w.damage * luaMult("dano"); 
                createParticles(hx, hy, "#6aff6a", 6, 1.0, player.angle, true);
                if (z.hp <= 0) z.active = false;
            }
        });

        jaguars.forEach(j => {
            if (!j.alive) return;
            if (Math.hypot(hx - j.x, hy - j.y) < j.r + 15) {
                j.hp -= w.damage; 
                createParticles(hx, hy, "#d3a625", 6, 1.0, player.angle, true); 
                if (j.hp <= 0) {
                    j.alive = false;
                    adicionarAoInventario("meat", 2);
                    createParticles(j.x, j.y, "#d3a625", 8, 1.0, null, true);
                }
            }
        });

        // ABATE DE PÁSSARO (Com loop correto e bônus da Faca de Ouro):
        birds.forEach(b => {
            if (!b.active || !b.resting) return;
            if (Math.hypot(hx - b.x, hy - b.y) < b.r + 15) { 
                b.hp -= w.damage; 
                createParticles(hx, hy, "#ff0000", 8, 1.0, player.angle, true);
                if (b.hp <= 0) {
                    b.active = false;
                    adicionarAoInventario("meat", 1);
                    let multiplicador = (player.weapon === 13) ? 1.5 : 1.0;
                    let qtdPenas = Math.round((Math.random() < 0.5 ? 8 : 10) * multiplicador);
                    player.feather = Math.min(LIMITES.penas, player.feather + qtdPenas);
                    adicionarAoInventario("feather", qtdPenas);
                } else {
                    b.resting = false; 
                    b.stamina = 5; 
                    b.angle = Math.atan2(b.y - player.y, b.x - player.x);
                }
            }
        });

        // ABATE DE COELHO (Com loop correto):
        state.animals.forEach(ani => {
            if (!ani.alive || ani.isInHole) return;
            if (Math.hypot(hx - ani.x, hy - ani.y) < ani.r + 15) {
                ani.hp -= w.damage; 
                createParticles(hx, hy, "#fce4ec", 6, 1.0, player.angle, true);
                if (ani.hp <= 0) {
                    ani.alive = false; 
                    adicionarAoInventario("meat", 1);
                }
            }
        });
// --- E. PVP: DANO NO OUTRO JOGADOR BASEADO NA ARMA (SEM KNOCKBACK) ---
        Object.keys(otherPlayers).forEach(id => {
            const op = otherPlayers[id];
            const distHit = Math.hypot(hx - op.x, hy - op.y);
            if (distHit < 20 + 20) { // Se a ponta da arma encostar no outro jogador
                causarDanoPvP(id, w.damage);
                createParticles(hx, hy, "#ff4d4d", 6, 1.0, player.angle, true);
            }
        });
        // --- D. ENXADA (NOVO): colhe plantação pronta ou planta semente nova ---
        if (w.style === "hoe") {
            const plantacaoAlvo = state.resources.find(res => res.alive && res.type === "plantacao" && res.ready &&
                Math.hypot(hx - res.x, hy - res.y) < res.r + 15);

            if (plantacaoAlvo) {
                adicionarAoInventario(plantacaoAlvo.fruitId, 3);
                plantacaoAlvo.alive = false;
                createParticles(plantacaoAlvo.x, plantacaoAlvo.y, "#8bc34a", 8, 1.0, player.angle);
                tocarSom(SONS.fruta);
            } else {
                let slotSemente = -1;
                const sementesAceitas = ["apple", "grape", "pepper"];
                for (let i = 0; i < player.slots.length; i++) {
                    const s = player.slots[i];
                    if (s && sementesAceitas.includes(s.id)) { slotSemente = i; break; }
                }

                const temObstaculo = state.resources.some(res => res.alive && Math.hypot(hx - res.x, hy - res.y) < (res.r || 20) + 15)
                    || bushes.some(b => Math.hypot(hx - b.x, hy - b.y) < (b.r || 20) + 15);
                const naAgua = isInRiver(hx, hy);

                if (slotSemente !== -1 && !temObstaculo && !naAgua) {
                    const item = player.slots[slotSemente];
                    state.resources.push({
                        x: hx, y: hy, r: 16, hp: 1, maxHp: 1, alive: true,
                        type: "plantacao", fruitId: item.id,
                        growTimer: 0, growTime: 90, ready: false
                    });
                    createParticles(hx, hy, "#8d6e63", 6, 0.8, player.angle);

                    item.count--;
                    if (item.count <= 0) player.slots[slotSemente] = null;
                } else if (!temObstaculo && !naAgua && slotSemente === -1) {
                    tocarSom(SONS.erro);
                    hintSystem.show("PRECISA DE UMA FRUTA NA MOCHILA PRA PLANTAR!", "alert");
                }
            }
        }
    }
}

// ==================================================================
// LÓGICAS QUE DEVEM RODAR TODO FRAME (Independente do clique)
// ==================================================================

// 2. TIMERS DE ATAQUE E PARTÍCULAS (PROCESSAMENTO FÍSICO)
            if (state.screenShake > 0) {
                state.screenShake -= 0.4 * state.dt; 
                if (state.screenShake < 0) state.screenShake = 0;
            }

            // O tempo de recarga da arma diminui continuamente
            if (player.atkTimer > 0) {
                player.atkTimer -= 1 * state.dt;
                if (player.atkTimer <= 0) {
                    player.atkTimer = 0;
                    player.attacking = false;
                }
            }

            if (player.attackProgress > 0) { 
                player.attackProgress -= 0.06 * state.dt; 
                if (player.attackProgress < 0) player.attackProgress = 0; 
            }

            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i]; 
                p.x += p.vx; 
                
                if (p.isWater) {
                    // Ondulações de água desaceleram de forma fluida e expandem seu raio
                    p.vx *= 0.94;
                    p.vy *= 0.94;
                    p.r += 0.22 * state.dt; // Aumenta o tamanho da ondulação na água
                } else if (p.gravity) {
                    p.vy += p.gravity;
                }
                p.y += p.vy;

                if (p.spin) {
                    p.angle += p.spin;
                }

                p.life -= 1 * state.dt;
                if (p.life <= 0) particles.splice(i, 1);
            }
// 3. ATUALIZAÇÃO E COLISÃO DAS FLECHAS (A versão limpa)
for (let i = arrows.length - 1; i >= 0; i--) {
    let a = arrows[i];
    a.x += a.vx;
    a.y += a.vy;
    a.dist += Math.hypot(a.vx, a.vy);

    if (a.dist > a.maxDist) a.active = false;

    // 🧱 Obstáculos sólidos (pedra, árvore, cerca) param a flecha
    if (a.active) flechaBateuEmObstaculo(a);

    // Função de detecção universal
const checarAlvos = (lista, ehBichoVivo, tipo) => {
    lista.forEach(obj => {
        if (!a.active) return;
        const estaAtivo = ehBichoVivo ? obj.alive : obj.active;
        if (!estaAtivo) return;
        if (tipo === "animal" && obj.isInHole) return;
        const d = Math.hypot(a.x - obj.x, a.y - obj.y);
        const raioAcerto = (obj.r || 20) + 10;

        if (d < raioAcerto) {
            obj.hp -= (a.damage || 25) * (tipo === "zombie" ? luaMult("dano") : 1);
            a.active = false;
            createParticles(obj.x, obj.y, "#ff0000", 5);

            if (obj.hp <= 0) {
                if (ehBichoVivo) obj.alive = false; else obj.active = false;
                
                // --- RECOMPENSAS DA FLECHA ---
                
                 if (tipo === "jaguar") {
    adicionarAoInventario("meat", 2);
}
else if (tipo === "bird") {
    adicionarAoInventario("meat", 1);
    let qtd = Math.random() < 0.5 ? 8 : 10;
    player.feather = Math.min(LIMITES.penas, player.feather + qtd);
    adicionarAoInventario("feather", qtd);
}
else if (tipo === "animal") {
    adicionarAoInventario("meat", 1);
}
            }
        }
    });
};

// Chame assim agora:
checarAlvos(state.zombies, false, "zombie");
checarAlvos(jaguars, true, "jaguar");
checarAlvos(state.animals, true, "animal");
checarAlvos(birds, false, "bird");

    // Remove flecha se inativa
    if (!a.active) arrows.splice(i, 1);
}
// --- ATUALIZAÇÃO E FÍSICA DOS GUSPES (LUGAR CORRETO: SÓ RODA 1 VEZ POR FRAME) ---
for (let i = zombieSpits.length - 1; i >= 0; i--) {
    let s = zombieSpits[i];
    s.x += s.vx * state.dt;
    s.y += s.vy * state.dt;
    s.dist += Math.hypot(s.vx, s.vy) * state.dt;

    if (s.dist > s.maxDist) s.active = false;

    // Dano no Jogador
    let d = Math.hypot(player.x - s.x, player.y - s.y);
    if (d < player.r + 6 && s.active) {
        player.hp -= s.damage;
        s.active = false;
        createParticles(player.x, player.y, s.isFire ? "#ff5722" : "#2ecc71", 8, 0.9);
        tocarSom(SONS.erro);

        // Usa isInRiver direto para ser 100% blindado contra crash
        if (s.isFire && !isInRiver(player.x, player.y)) {
            player.burnTimer = 150; 
            hintSystem.show("VOCÊ ESTÁ PEGANDO FOGO! ENTRE NA ÁGUA!", "alert");
        }
    }

    // Interações com Recursos no Mapa
    state.resources.forEach(res => {
        if (!res.alive || !s.active) return;

        // Árvores e pedras barram o tiro
        if (res.type === "tree" || res.type === "palm" || res.type === "stone" || res.type === "gold") {
            let distObs = Math.hypot(s.x - res.x, s.y - res.y);
            if (distObs < (res.r || 20) + 6) {
                s.active = false;
                createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#2ecc71", 5, 0.7);
                return;
            }
        }

        // FOGUEIRA: Transforma o tiro em bola de fogo e deixa ele passar voando!
        if (res.type === "campfire") {
            let distFog = Math.hypot(s.x - res.x, s.y - res.y);
            if (distFog < res.r + 25 && !s.isFire) {
                s.isFire = true;
                s.damage += 8;
                createParticles(s.x, s.y, "#ff5722", 8, 1.2);
            }
        }

        // Cerca de madeira protege e toma o dano
        if (res.type === "wall_wood") {
            let distWall = Math.hypot(s.x - res.x, s.y - res.y);
            if (distWall < res.r + 6) {
                res.hp -= s.damage;
                s.active = false;
                createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#8d6e63", 6, 0.8);
                if (res.hp <= 0) destruirEstrutura(res);
                return;
            }
        }
    });

    if (!s.active) zombieSpits.splice(i, 1);
}
  // --- IA DOS COELHOS ATUALIZADA (STAMINA + TOCAS + ANTI-ENCALHE) ---
state.animals.forEach(a => {
    if (!a.alive) return;

    // Se estiver na toca, fica imóvel e só sai se for dia e o jogador estiver longe
    if (a.isInHole) {
        const distPlayer = Math.hypot(player.x - a.x, player.y - a.y);
        if (state.isDay && distPlayer > 400) {
            a.isInHole = false;
        }
        return; 
    }

    const dx = player.x - a.x;
    const dy = player.y - a.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 1000) {

    let currentSpeed = 0;
    let inWaterAnimal = isInRiver(a.x, a.y);

    // 1. LÓGICA DE MOVIMENTAÇÃO E STAMINA
    if (dist < 300) {
      if (a.stamina < 100) a.stamina += 0.3;
      if (a.stamina >= 50) a.isExhausted = false;

        // --- APENAS O COELHO DONO SABE O CAMINHO PARA CORRER DIRETO PARA SUA TOCA ---
        let foiParaToca = false;
        if (a.myHole && rabbitHoles.includes(a.myHole)) {
            let dH = Math.hypot(a.x - a.myHole.x, a.y - a.myHole.y);
            if (dH < 400) { // Se a toca dele estiver no campo de visão (400px)
                a.angle = Math.atan2(a.myHole.y - a.y, a.myHole.x - a.x);
                foiParaToca = true;
            }
        }

        if (!foiParaToca) {
            // Se não for dono ou a toca dele estiver muito longe, foge correndo de costas para o jogador
            a.angle = Math.atan2(-dy, -dx); 
        }

        // --- ENTRADA ACIDENTAL (Qualquer coelho que relar em uma toca de perto pode entrar - limite de 2) ---
        let tocaPerto = rabbitHoles.find(h => Math.hypot(a.x - h.x, a.y - h.y) < 12);
        if (tocaPerto) {
            // Conta quantos coelhos já estão escondidos dentro desta toca específica
            let coelhosDentro = state.animals.filter(ani => ani.alive && ani.isInHole && Math.hypot(ani.x - tocaPerto.x, ani.y - tocaPerto.y) < 15).length;
            
            if (coelhosDentro < 2) {
                a.x = tocaPerto.x; // Teleporta o coelho exatamente para o centro da toca
                a.y = tocaPerto.y;
                a.isInHole = true; 
            }

        }

        // Sistema original de stamina e corrida do coelho
        if (a.stamina > 0 && !a.isExhausted) {
            currentSpeed = player.speed * 1.5; 
            a.stamina -= 1.35; 
            if (a.stamina <= 0) a.isExhausted = true;

            if (Math.random() < 0.15) {
                createParticles(a.x, a.y, inWaterAnimal ? "#a0d8ef" : "#d2b48c", 1, 0.3);
            }
        } else {

            currentSpeed = (player.speed * 0.90) * 0.5;
        }
    } else {
        // PLAYER LONGE: Recupera stamina e anda normal
        if (a.stamina < 100) a.stamina += 0.4; 
        if (a.stamina >= 50) a.isExhausted = false;

        if (passouUmSegundo) a.timer--;
        if (a.timer <= 0) {
            a.angle = Math.random() * Math.PI * 2;
            a.timer = 3 + Math.random() * 4;
        }
        currentSpeed = player.speed * 0.60;
    }

    if (inWaterAnimal) currentSpeed /= 2;

    
    a.x += Math.cos(a.angle) * currentSpeed;
    a.y += Math.sin(a.angle) * currentSpeed;

    // 2. ANTI-ENCALHE (OTIMIZADO COM GRADE)
    const obstaculosCoelho = SpatialGrid.getNearby(a.x, a.y);
    for (let cIdx = 0; cIdx < obstaculosCoelho.length; cIdx++) {
        const res = obstaculosCoelho[cIdx];
        if (!res.alive || res.type === "stick" || res.type === "feather") continue;
        if (res.type === "tree" || res.type === "stone" || res.type === "gold" || res.type === "palm" || res.type === "wall_wood") {
            const rDx = a.x - res.x;
            const rDy = a.y - res.y;
            const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
            const minDist = a.r + colRadius + 2;

            if (Math.abs(rDx) < minDist && Math.abs(rDy) < minDist) {
                const rDist = Math.hypot(rDx, rDy);
                if (rDist < minDist && rDist > 0) {
                    const angle = Math.atan2(rDy, rDx);
                    const overlap = minDist - rDist;
                    a.x += Math.cos(angle) * overlap;
                    a.y += Math.sin(angle) * overlap;
                    a.angle = angle + (Math.random() - 0.5);
                }
            }
        }
    }

    // --- NOVO 3. LÓGICA DE CONSTRUÇÃO (10 SEGUNDOS) ---
    let cooldown = (state.animals.filter(ani => ani.alive).length < 10) ? 60 : 300;
    let gTime = typeof state.worldTime !== 'undefined' ? state.worldTime : 0;
    let jaPodeCavar = (gTime - (a.lastBuildTime || 0)) > cooldown;

    // Se ele não está fugindo, não tem casa e o tempo permitiu...
    if (!a.isBuilding && !a.myHole && jaPodeCavar && !inWaterAnimal && dist > 500) {
        if (Math.random() < 0.001) {
            a.isBuilding = true;
            a.buildTimer = 0;
        }
    }

    if (a.isBuilding) {
        a.buildTimer++;
        // Partículas quadradas de terra subindo
        if (Math.random() < 0.2) {
            createParticles(a.x, a.y, "#d2b48c", 2, 0.5, true); 
        }

        if (a.buildTimer >= 600) { // 10 segundos
            let t = { x: a.x, y: a.y, r: 12, life: 300, owner: a };
            rabbitHoles.push(t);
            a.myHole = t;
            a.isBuilding = false;
            a.lastBuildTime = gTime;
        }
        return; // IMPORTANTE: Ele fica parado enquanto constrói

    }
    } else {
        // --- COELHO LONGE: MOVIMENTO SIMPLES ---
        // Recupera stamina e anda devagar
        if (a.stamina < 100) a.stamina += 0.4;
        a.x += Math.cos(a.angle) * (player.speed * 0.3);
        a.y += Math.sin(a.angle) * (player.speed * 0.3);
    }

    // Limites de mapa
 // Impede que o coelho fique preso na borda do mapa
    let batendoNaBordaA = false;
    if (a.x <= a.r) { a.x = a.r; batendoNaBordaA = true; }
    if (a.x >= MAP - a.r) { a.x = MAP - a.r; batendoNaBordaA = true; }
    if (a.y <= a.r) { a.y = a.r; batendoNaBordaA = true; }
    if (a.y >= MAP - a.r) { a.y = MAP - a.r; batendoNaBordaA = true; }

    if (batendoNaBordaA) {
        // Aponta o ângulo de volta para o centro do mapa
        a.angle = Math.atan2(MAP/2 - a.y, MAP/2 - a.x) + (Math.random() - 0.5) * 0.5;
        a.timer = 3 + Math.random() * 4; // Reinicia o timer de rota de passeio
    }
});

// --- 4. GERENCIAR TOCAS, RESPAWN E PROTEÇÃO ---
if (passouUmSegundo) {
      // 1. Limpeza de Tocas de Coelhos (Sem o respawn antigo aninhado aqui dentro)
      rabbitHoles.forEach((h, i) => {

          if (h.owner && h.owner.isInHole) return;

          h.life--;

          if (h.life <= 0) {
              if (h.owner) h.owner.myHole = null;
              rabbitHoles.splice(i, 1);
          }
      });

// --- SISTEMA GLOBAL DE RESPAWNS (PROPORCIONAL E INTELIGENTE) ---
      
      // A) COELHOS (População inicial: 30. Ativa abaixo de 15 [50%])
      let coelhosVivos = state.animals.filter(ani => ani.alive).length;
      if (coelhosVivos < 15) { 
          // Nasce 1 coelho por segundo para repovoar rapidamente
          spawnAnimal(); 
      }

      // B) PÁSSAROS (População inicial: 200. Ativa abaixo de 100 [50%])
      let passarosAtivos = birds.filter(b => b.active).length;
      if (passarosAtivos < 100) {
          // Pássaros andam em bando! Nascem 5 pássaros de uma vez só
          for (let i = 0; i < 5; i++) {
              spawnBird();
          }
      }

      // C) ONÇAS (População inicial: 10. Ativa abaixo de 5 [50%])
      let oncasVivas = jaguars.filter(j => j.alive).length;
      if (oncasVivas < 5) {
          // Onças são predadores letais e solitários. 
          // Nasce apenas 1 por vez de forma lenta (15% de chance por segundo) para não sufocar o jogador
          if (Math.random() < 0.15) {
              spawnJaguar();
              console.log("Uma nova onça solitária adentrou a mata...");
          }
      }
  }
// --- LÓGICA DOS PASSARINHOS ---
for (let i = 0; i < birds.length; i++) {
    let b = birds[i];
    if (!b.active) continue;

    const distPlayer = Math.hypot(player.x - b.x, player.y - b.y);
    const dt = 0.016;

    if (distPlayer < 1000) {
    if (b.resting) {
        b.speed = 0; 
        b.restTimer += dt;

        if (b.restTimer >= 2) { 
            b.resting = false;
            b.restTimer = 0;
            b.stamina = 8 + Math.random() * 4;
        }
    } else {
        // Voo e Fuga
        if (distPlayer < 250) {
            b.angle = Math.atan2(b.y - player.y, b.x - player.x);
            b.speed = b.maxSpeed * 3; 
            b.stamina -= dt;
            if (Math.random() > 0.8) particles.push({ x: b.x, y: b.y, life: 15, color: "#d2b48c" });
        } else {
            b.speed = b.maxSpeed * 0.5; 
            b.timer -= dt;
            if (b.timer <= 0) {
                b.angle = Math.random() * Math.PI * 2;
                b.timer = 3 + Math.random() * 5;
            }
            if(b.stamina < 8) b.stamina += dt * 0.1;
        }

        b.x += Math.cos(b.angle) * b.speed;
        b.y += Math.sin(b.angle) * b.speed;
        b.stamina -= 0.005;
        if (b.stamina <= 0) b.resting = true;
    }

    } else {
        // --- PÁSSARO LONGE: VOO BÁSICO ---
        // Apenas se desloca para não ficar estático, sem lógica de fuga
        b.x += Math.cos(b.angle) * (b.maxSpeed * 0.5);
        b.y += Math.sin(b.angle) * (b.maxSpeed * 0.5);
    }

    // Barreira do Mundo (Fora do if para garantir que nunca saia)
// Impede que o pássaro fique preso flutuando na borda do mundo
    let batendoNaBordaB = false;
    if (b.x <= 50) { b.x = 50; batendoNaBordaB = true; }
    if (b.x >= MAP - 50) { b.x = MAP - 50; batendoNaBordaB = true; }
    if (b.y <= 50) { b.y = 50; batendoNaBordaB = true; }
    if (b.y >= MAP - 50) { b.y = MAP - 50; batendoNaBordaB = true; }

    if (batendoNaBordaB) {
        // Altera a direção do voo apontando para o centro do mapa
        b.angle = Math.atan2(MAP/2 - b.y, MAP/2 - b.x) + (Math.random() - 0.5) * 0.5;
        b.timer = 3 + Math.random() * 5; 
    }

    // Lógica de Morte (Sem dar comida direta)
   if (b.hp <= 0 && b.active) {
    b.active = false; 

    if (typeof createParticles === 'function') {
        createParticles(b.x, b.y, "#ff4d4d", 10, 1.0, null, true); 
        createParticles(b.x, b.y, "#ffffff", 5);  
    }
}};

if (player.attacking && weapons[player.weapon].style === "fishing_rod") {
    
    const ax = player.anzolDestX;
    const ay = player.anzolDestY;

    // 1. DISTÂNCIA SEGURA (Para a linha não esticar infinitamente)
    const distDaBoia = Math.hypot(player.x - ax, player.y - ay);

    if (distDaBoia > 250) {
        console.log("A linha arrebentou por distância!");
        resetPesca(true); // Função auxiliar para limpar os estados
    }
    
    // 2. CONDIÇÃO DE TERRENO: ÁGUA OU AREIA
    // Verifica se o anzol está em um local válido para pescar
    else if (isInRiver(ax, ay) || (typeof isInSand === 'function' && isInSand(ax, ay))) {
        
        if (!state.isFishing) {
            state.isFishing = true;
            state.fishTimer = 150 + Math.random() * 200;
            state.fishBite = false;
        }

        player.attackProgress = 1; // Trava a animação da vara

        if (state.fishTimer > 0) {
            state.fishTimer--;
        } else {
            state.fishBite = true; // O peixe mordeu!
        }

        // 🎣 Quando o peixe morde (pelo tempo ou pela isca), começa o minigame de tensão
        if (state.fishBite && !pescaGame.ativa) iniciarMinigamePesca();
        if (pescaGame.ativa) atualizarMinigamePesca(state.dt);

        // Feedback visual (bolhas)
        let chanceBolha = (state.fishBite) ? 0.8 : 0.15;
        if (Math.random() < chanceBolha) {
            createParticles(ax, ay, "rgba(255,255,255,0.7)", 1, 0.4);
        }
    } 
    else {
        // Se o anzol cair na grama/terra firme, cancela
        resetPesca(false);
    }

} else if (state.isFishing && !player.attacking) {
    // Se o player trocar de arma ou cancelar o clique, limpa o estado de pesca
    resetPesca(false);
}

// ATUALIZA A POSIÇÃO ANTIGA (Coloque isso no final do seu update geral)
player.oldX = player.x;
player.oldY = player.y;

handleFishRespawn();
cleanDeadFishes();
hintSystem.update();
gerenciarSonsNoturnos();
gerenciarSonsDiurnos(passouUmSegundo);
atualizarVagalumes();
}
