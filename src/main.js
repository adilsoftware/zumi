// 🧟 ZUMI.IO — ponto de entrada

import { getAudioContext } from './audio/sounds.js';
import { MAP } from './core/constants.js';
import { findSafeSpawn, isInRiver, isInSand, mountains } from './world/map.js';
import { SpatialGrid } from './world/spatialGrid.js';
import { resetWeather } from './world/weather.js';
import { iniciarMusicaProcedural } from './audio/music.js';
import { draw } from './core/render.js';
import { bushes, groundDetails, isMobile, state } from './core/state.js';
import { update } from './core/update.js';
import { corPicker, player } from './entities/player.js';
import { semearFlores, spawnAnimal, spawnBird, spawnFishes, spawnJaguar } from './entities/wildlife.js';
import { entrarFullscreen } from './ui/hud.js';
import { conectarMultiplayer, enviarPosicao } from './net/multiplayer.js';

function loop(timestamp) {
  if (!state.running) return;

  if (!state.lastTime) state.lastTime = timestamp;
  const deltaTimeMS = timestamp - state.lastTime;
  state.lastTime = timestamp;

  // Trava o dt no máximo em 2.0 (evita que o jogo teleporte, drene tudo ou enlouqueça ao minimizar e voltar):
  state.dt = Math.min(deltaTimeMS / 16.67, 2.0);

  update(); 
  enviarPosicao();
  draw(); 

  requestAnimationFrame(loop);
}
// === INICIAR JOGO AO CLICAR NO BOTÃO ===
const btnIniciar = document.getElementById("startBtn");
if (btnIniciar) {
    btnIniciar.onclick = () => {
        try {
            getAudioContext(); // Destrava o áudio nativo com segurança
        } catch (e) {
            console.warn("Erro ao iniciar áudio:", e);
        }

        // Todos os 27 slots começam vazios:
        player.slots = new Array(27).fill(null);
        player.weapon = 0; // Mão livre padrão

        setTimeout(() => {
            if (state.isGameStarted && !player.dead) {
                iniciarMusicaProcedural();
            }
        }, 3000);

        // Reseta o estado do mundo e inicia a partida:
        state.worldTime = 0;
        resetWeather(); // ✅ Limpa todo o clima usando a função nova
        state.currentWeather = "clear";
        state.isRaining = false;
        state.isDay = true;
        state.dayCount = 1;
        state.zombieSpawnTimer = 0;
        state.bloodMoonTimer = 0;
        state.isBloodMoon = false;
        state.avisouAnoitecer = false;
        state.avisouAmanhecer = false;
        state.currentMoon = null;
        state.moonBannerTimer = 0;
        state.explosions = [];
        state.avisouBomber = false;
        state.avisouBrute = false;

        player.knockVX = 0;
        player.knockVY = 0;
        player.respawnPoint = null;
        player.inCabin = false;
        corPicker.ativo = false;
        state.bedRespawnDisponivel = false;

        player.hp = player.maxHp;
        player.food = player.maxFood;
        player.stamina = player.maxStamina;
        player.dead = false;

        // Posição segura garantida no centro do mapa para teste multiplayer
        player.x = 13000 + (Math.random() > 0.5 ? 50 : -50);
        player.y = 10500;

        state.worldTime = 0;
        state.isDay = true;      // Força começar de dia
        state.isRaining = false;  // Sem chuva
        state.currentWeather = "clear";
        state.cloudCoverage = 0;

        // ESCONDE O MENU E LIBERA O CONTROLE DO JOGADOR:
        state.isGameStarted = true;
        conectarMultiplayer();
        const menuOverlay = document.getElementById("overlay");
        if (menuOverlay) menuOverlay.style.display = "none";

        if (isMobile) entrarFullscreen();
    };
}

// 🌍 CRIAÇÃO INICIAL DO MUNDO (mesma ordem do código original)
function inicializarMundo() {
  // Inicializa os 200
  for(let i=0; i<200; i++) spawnBird();
  for(let i=0; i<10; i++) spawnJaguar();
  spawnFishes(90);
  // ===== UNIFICAÇÃO 3 — ETAPA 1 =====
  // espelha pedra e ouro das montanhas em resources[]
  mountains.forEach(m => {
    m.goldRocks.forEach(r => {
      state.resources.push({
    type: "gold",
    x: r.x,
    y: r.y,
    r: r.r,
    hp: 134,        // ⛏️ ouro mais duro
    maxHp: 134,
    alive: true,
    ref: r
  });
    });

    m.stoneRocks.forEach(r => {
      state.resources.push({
    type: "stone",
    x: r.x,
    y: r.y,
    r: r.r,
    hp: 100,        // 🪨 pedra média
    maxHp: 100,
    alive: true,
    ref: r
  });
    });
  });
  // Executa a busca pela posição e aplica ao player
  const startPos = findSafeSpawn();
  player.x = startPos.x;
  player.y = startPos.y;
  for(let i=0; i<9500; i++){
    let x=Math.random()*MAP, y=Math.random()*MAP;
    let inMountain = mountains.some(m => Math.hypot(x-m.x, y-m.y) < m.r);
    let tooClose = state.resources.some(r => r.type === "tree" && Math.hypot(x - r.x, y - r.y) < 160) ||
                   bushes.some(b => Math.hypot(x - b.x, y - b.y) < 140);

    if(!isInRiver(x,y) && !isInSand(x,y) && !inMountain && !tooClose) {
      if(Math.random() < 0.50) {
        // ÁRVORES
        const isLarge = Math.random() > 0.7; 
        state.resources.push({
          type: "tree", x, y,
          r: isLarge ? 75 : 54,
          color: isLarge ? "#1b5e20" : "#2ecc71", 
          hp: isLarge ? 200 : 100,
          maxHp: isLarge ? 200 : 100,
          yield: isLarge ? 3 : 1,
          alive: true
        });
      } else {
        // ARBUSTOS E VARIANTES
        let rand = Math.random();
        let variant = { type: "red", color: "#ff4d4d", food: 4 }; 

        if (rand < 0.65) variant = { type: "none", color: null, food: 0 };
        else if (rand < 0.72) variant = { type: "grape", color: "#6c5ce7", food: 8 };
        else if (rand < 0.79) variant = { type: "pepper", color: "#ff0000", food: 7 };

        bushes.push({
          x, y, r: 40, 
          isBerryBush: variant.type !== "none",
          hasFruit: variant.type !== "none", 
          variant: variant.type,
          fruitColor: variant.color,
          foodValue: variant.food,
          respawnTimer: 0
        });
      }
    }
  }
  // 🌴 SPAWN DE COQUEIROS (Nas Praias/Areia)
  for(let i = 0; i < 2400; i++) {
    let x = Math.random() * MAP;
    let y = Math.random() * MAP;

    if(isInSand(x, y)) {
      // Checa se já tem outro coqueiro muito perto (distância de 80)
      let muitoPerto = state.resources.some(r => r.type === "palm" && Math.hypot(x-r.x, y-r.y) < 80);
      
      if(!muitoPerto) {
        state.resources.push({
          type: "palm",
          x, y,
          r: 35,
          trunkColor: "#6d4c41", // Cor nova aqui
          hp: 150,
          maxHp: 150,
          alive: true,
          respawnTimer: 0
        });
      }
    }
  }
  // 🌿 SPAWN INICIAL DE GRAVETOS (Versão Ajustada)
  for(let i = 0; i < 600; i++){ // Aumentei de 600 para 1200 (2x mais)
    let x = Math.random() * MAP;
    let y = Math.random() * MAP;

    // Checa se está em lugar proibido
    let inMountain = mountains.some(m => Math.hypot(x-m.x, y-m.y) < m.r);
    let inWater = isInRiver(x,y) || isInSand(x,y);
    
    // Evita APENAS ficar dentro de árvores (distância curta de 40)
    let inTree = state.resources.some(r => r.type === "tree" && Math.hypot(x - r.x, y - r.y) < 80);

    if(!inWater && !inMountain && !inTree){
      state.resources.push({
        type: "stick",
        x: x, y: y,
        r: 10,
        alive: true,
        respawnTimer: 0
      });
    }
  }
  // Indexa os recursos estáticos na grade uma única vez no carregamento:
  state.resources.forEach(r => SpatialGrid.insertStatic(r));
  state.animals = []; 
  for(let i = 0; i < 30; i++) {
      spawnAnimal();
  }
  console.log("Coelhos criados: " + state.animals.length);
  semearFlores();
  for (let i = 0; i < 4500; i++) {
      groundDetails.push({
          x: Math.random() * MAP,
          y: Math.random() * MAP,
          type: Math.random() < 0.75 ? "grass" : "pebble",
          size: 3 + Math.random() * 8,
          color: Math.random() < 0.55 ? "#2d7239" : "#24602f" // Tons de verde natural para as folhas
      });
  }
}
inicializarMundo();
state.running = true;
requestAnimationFrame(loop);
