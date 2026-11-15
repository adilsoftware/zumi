// 🧟 ZUMI.IO — ponto de entrada

import { getAudioContext } from './audio/sounds.js';
import { MAP } from './core/constants.js';
import { criarPRNG } from './core/seed.js';
import { findSafeSpawn, gerarAmbienteEstatico, isInRiver, isInSand, mountains } from './world/map.js';
import { SpatialGrid } from './world/spatialGrid.js';
import { resetWeather } from './world/weather.js';
import { iniciarMusicaProcedural } from './audio/music.js';
import { draw } from './core/render.js';
import { arrows, birds, bushes, fireflies, fishes, flowers, groundDetails, isMobile, jaguars, particles, rabbitHoles, state, zombieSpits } from './core/state.js';
import { update } from './core/update.js';
import { corPicker, marcadoresBase, player } from './entities/player.js';
import { semearFlores, spawnAnimal, spawnBird, spawnFishes, spawnJaguar } from './entities/wildlife.js';
import { entrarFullscreen } from './ui/hud.js';
import { aplicarEstruturaRede, aplicarEstadoMundo, conectarMultiplayer, enviarChat, enviarPosicao, fecharChat, sincronizarEntidadesRede } from './net/multiplayer.js';
import { validarENormalizarNome } from './net/nameFilter.js';

function loop(timestamp) {
  if (!state.running) return;

  if (!state.lastTime) state.lastTime = timestamp;
  const deltaTimeMS = timestamp - state.lastTime;
  state.lastTime = timestamp;

  state.dt = Math.min(deltaTimeMS / 16.67, 2.0);

  update();
  enviarPosicao();
  draw();

  requestAnimationFrame(loop);
}

function acharSpawnPerto(cx, cy) {
  for (let t = 0; t < 40; t++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = t === 0 ? 45 : 45 + t * 18;
    const tx = cx + Math.cos(ang) * dist;
    const ty = cy + Math.sin(ang) * dist;
    if (isInRiver(tx, ty)) continue;
    const bloqueado = state.resources.some(r => r.alive && r.type !== "stick" && Math.hypot(tx - r.x, ty - r.y) < (r.r || 25) + 30);
    if (!bloqueado) return { x: tx, y: ty };
  }
  return findSafeSpawn();
}

function iniciarPartida(worldData = null) {
  state.isMultiplayer = Boolean(worldData);

  if (worldData && worldData.seed !== undefined && worldData.seed !== state.worldSeed) {
    inicializarMundo(worldData.seed);
  }

  player.slots = new Array(27).fill(null);
  player.weapon = 0;
  player.wood = 0; player.stone = 0; player.gold = 0; player.sticks = 0; player.feather = 0;
  player.daysSurvived = 1;
  player.kills = 0;
  player.chatText = "";
  player.chatTimer = 0;

  state.worldTime = 0;
  resetWeather();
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
  state.chatMessages = [];

  if (worldData) {
    // Em multiplayer, zumbis, onças e coelhos vêm do servidor
    state.zombies = [];
    state.animals = [];
    jaguars.length = 0;

    aplicarEstadoMundo(worldData);

    if (Array.isArray(worldData.destroyedResources)) {
      worldData.destroyedResources.forEach(idx => {
        const res = state.mapResourcesByIdx[idx];
        if (res) {
          res.alive = false;
          if (res.ref) res.ref.active = false;
        }
      });
    }
    if (Array.isArray(worldData.pickedBushes)) {
      worldData.pickedBushes.forEach(idx => {
        const b = state.bushesByIdx[idx];
        if (b && b.isBerryBush) b.hasFruit = false;
      });
    }
    if (Array.isArray(worldData.structures)) {
      worldData.structures.forEach(obj => aplicarEstruturaRede(obj));
    }
    if (worldData.entities) {
      sincronizarEntidadesRede(worldData.entities);
    }
  }

  player.knockVX = 0;
  player.knockVY = 0;
  player.respawnPoint = null;
  player.inCabin = false;
  corPicker.ativo = false;
  state.bedRespawnDisponivel = false;

  player.hp = player.maxHp;
  player.food = player.maxFood;
  player.stamina = player.maxStamina;
  player.temp = 100;
  player.dead = false;

  const posSegura = acharSpawnPerto(13000 + (Math.random() > 0.5 ? 50 : -50), 10500);
  player.x = posSegura.x;
  player.y = posSegura.y;

  state.cloudCoverage = 0;
  state.isGameStarted = true;
  state.running = true;

  const menuOverlay = document.getElementById("overlay");
  if (menuOverlay) menuOverlay.style.display = "none";

  setTimeout(() => {
    if (state.isGameStarted && !player.dead) {
      iniciarMusicaProcedural();
    }
  }, 3000);

  if (isMobile) entrarFullscreen();
}

// === CHAT RÁPIDO ===
const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");

function confirmarEnvioChat() {
  if (!chatInput) return;
  const txt = chatInput.value.trim();
  if (txt) enviarChat(txt);
  fecharChat();
}

if (chatInput) {
  chatInput.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      confirmarEnvioChat();
    } else if (e.key === "Escape") {
      e.preventDefault();
      fecharChat();
    }
  });
}
if (chatSendBtn) {
  chatSendBtn.addEventListener("click", confirmarEnvioChat);
}

// === MENU: NOME SALVO E INÍCIO DO JOGO ===
const nameInput = document.getElementById("playerNameInput");
const nameError = document.getElementById("nameErrorMsg");
const serverSelect = document.getElementById("serverSelect");

if (nameInput) {
  const salvo = localStorage.getItem("zumi_player_name");
  if (salvo) nameInput.value = salvo;
  nameInput.addEventListener("input", () => {
    if (nameError) nameError.style.display = "none";
  });
}

const btnIniciar = document.getElementById("startBtn");
if (btnIniciar) {
  btnIniciar.onclick = () => {
    const checkNome = validarENormalizarNome(nameInput ? nameInput.value : "");
    if (!checkNome.ok) {
      if (nameError) {
        nameError.textContent = checkNome.error;
        nameError.style.display = "block";
      }
      return;
    }

    if (nameInput && nameInput.value.trim()) {
      localStorage.setItem("zumi_player_name", checkNome.name);
    } else {
      localStorage.removeItem("zumi_player_name");
    }

    player.name = checkNome.name;
    state.currentServer = serverSelect ? serverSelect.value : "brasil";

    try {
      getAudioContext();
    } catch (e) {
      console.warn("Erro ao iniciar áudio:", e);
    }
    if (isMobile) entrarFullscreen();
    btnIniciar.disabled = true;
    btnIniciar.textContent = "Conectando...";

    let iniciou = false;
    const fallbackTimer = setTimeout(() => {
      if (!iniciou) {
        iniciou = true;
        btnIniciar.disabled = false;
        btnIniciar.textContent = "Começar Jogo";
        iniciarPartida(null);
      }
    }, 3000);

    conectarMultiplayer({ serverId: state.currentServer, playerName: player.name }, (worldData) => {
      if (iniciou) return;
      iniciou = true;
      clearTimeout(fallbackTimer);
      btnIniciar.disabled = false;
      btnIniciar.textContent = "Começar Jogo";
      iniciarPartida(worldData);
    });
  };
}

// 🌍 CRIAÇÃO INICIAL DO MUNDO POR SEED
export function inicializarMundo(seed = null) {
  state.worldSeed = seed;
  const rng = seed != null ? criarPRNG(seed) : Math.random;

  state.resources = [];
  state.animals = [];
  state.zombies = [];
  state.mapResourcesByIdx = [];
  state.bushesByIdx = [];
  bushes.length = 0;
  groundDetails.length = 0;
  flowers.length = 0;
  birds.length = 0;
  jaguars.length = 0;
  fishes.length = 0;
  particles.length = 0;
  arrows.length = 0;
  zombieSpits.length = 0;
  fireflies.length = 0;
  rabbitHoles.length = 0;
  marcadoresBase.length = 0;
  SpatialGrid.clearStatic();

  gerarAmbienteEstatico(rng);

  for (let i = 0; i < 200; i++) spawnBird();
  for (let i = 0; i < 10; i++) spawnJaguar();
  spawnFishes(90);

  mountains.forEach(m => {
    m.goldRocks.forEach(r => {
      state.resources.push({
        type: "gold", x: r.x, y: r.y, r: r.r,
        hp: 134, maxHp: 134, alive: true, ref: r
      });
    });

    m.stoneRocks.forEach(r => {
      state.resources.push({
        type: "stone", x: r.x, y: r.y, r: r.r,
        hp: 100, maxHp: 100, alive: true, ref: r
      });
    });
  });

  const startPos = findSafeSpawn();
  player.x = startPos.x;
  player.y = startPos.y;

  for (let i = 0; i < 9500; i++) {
    let x = rng() * MAP, y = rng() * MAP;
    let inMountain = mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r);
    let tooClose = state.resources.some(r => r.type === "tree" && Math.hypot(x - r.x, y - r.y) < 160) ||
                   bushes.some(b => Math.hypot(x - b.x, y - b.y) < 140);

    if (!isInRiver(x, y) && !isInSand(x, y) && !inMountain && !tooClose) {
      if (rng() < 0.50) {
        const isLarge = rng() > 0.7;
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
        let rand = rng();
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

  for (let i = 0; i < 2400; i++) {
    let x = rng() * MAP;
    let y = rng() * MAP;
    if (isInSand(x, y)) {
      let muitoPerto = state.resources.some(r => r.type === "palm" && Math.hypot(x - r.x, y - r.y) < 80);
      if (!muitoPerto) {
        state.resources.push({
          type: "palm", x, y, r: 35,
          trunkColor: "#6d4c41",
          hp: 150, maxHp: 150, alive: true, respawnTimer: 0
        });
      }
    }
  }

  for (let i = 0; i < 600; i++) {
    let x = rng() * MAP;
    let y = rng() * MAP;
    let inMountain = mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r);
    let inWater = isInRiver(x, y) || isInSand(x, y);
    let inTree = state.resources.some(r => r.type === "tree" && Math.hypot(x - r.x, y - r.y) < 80);

    if (!inWater && !inMountain && !inTree) {
      state.resources.push({
        type: "stick", x, y, r: 10, alive: true, respawnTimer: 0
      });
    }
  }

  state.resources.forEach((r, idx) => {
    r._mapIdx = idx;
    state.mapResourcesByIdx[idx] = r;
    SpatialGrid.insertStatic(r);
  });
  bushes.forEach((b, idx) => {
    b._bushIdx = idx;
    state.bushesByIdx[idx] = b;
  });

  for (let i = 0; i < 30; i++) spawnAnimal();
  semearFlores(rng);

  for (let i = 0; i < 4500; i++) {
    groundDetails.push({
      x: rng() * MAP,
      y: rng() * MAP,
      type: rng() < 0.75 ? "grass" : "pebble",
      size: 3 + rng() * 8,
      color: rng() < 0.55 ? "#2d7239" : "#24602f"
    });
  }
}

inicializarMundo(null);
state.running = true;
requestAnimationFrame(loop);