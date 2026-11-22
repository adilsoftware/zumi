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
import { entrarFullscreen, hintSystem } from './ui/hud.js';
import { validarENormalizarNome } from './net/nameFilter.js';
import { aplicarEstruturaRede, aplicarEstadoMundo, avisarMorteServidor, conectarMultiplayer, criarCla,
enviarChat, enviarPosicao, fecharChat, fecharPainelCla, getServerBaseUrl, sairDoCla,
sincronizarEntidadesRede, desconectarMultiplayer } from './net/multiplayer.js';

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
function acharSpawnAleatorioMapa() {
  const etapasZombie = [1200, 700, 0];
  for (const minZ of etapasZombie) {
    for (let t = 0; t < 80; t++) {
      const tx = 120 + Math.random() * (MAP - 240);
      const ty = 120 + Math.random() * (MAP - 240);
      if (isInRiver(tx, ty)) continue;
      if (mountains.some(m => Math.hypot(tx - m.x, ty - m.y) < m.r + 60)) continue;
      const pertoObs = SpatialGrid.getNearby(tx, ty).some(r =>
        r.alive && r.type !== "stick" && Math.hypot(tx - r.x, ty - r.y) < (r.r || 25) + 35
      );
      if (pertoObs) continue;
      const pertoZumbi = minZ > 0 && state.zombies.some(z => z.active && Math.hypot(tx - z.x, ty - z.y) < minZ);
      if (pertoZumbi) continue;
      return { x: tx, y: ty };
    }
  }
  return findSafeSpawn();
}

setInterval(() => {
  if (!document.hidden || !state.isGameStarted || player.dead) return;
  const dtSec = 60; // ~1 segundo (60 frames) em aba minimizada

  if (player.foodCooldown > 0) {
    player.foodCooldown = Math.max(0, player.foodCooldown - dtSec);
  } else {
    player.food = Math.max(0, player.food - 0.009 * dtSec);
  }

  if (player.food <= 0) {
    player.hp -= 0.075 * dtSec;
  } else if (player.food > player.maxFood * 0.75 && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + 0.04 * dtSec);
  }

  if (player.stamina < player.maxStamina) {
    player.stamina = Math.min(player.maxStamina, player.stamina + 0.4 * dtSec);
    if (player.exhausted && player.stamina >= player.maxStamina - 0.1) {
      player.stamina = player.maxStamina;
      player.exhausted = false;
    }
  }

  if (player.hp <= 0 && !player.dead) {
    player.hp = 0;
    player.dead = true;
    avisarMorteServidor();
    const deathEl = document.getElementById("deathMsg");
    if (deathEl) deathEl.innerHTML = `Você sobreviveu por ${state.dayCount} dias!`;
    const goEl = document.getElementById("gameOver");
    if (goEl) goEl.style.display = "flex";
  }

  enviarPosicao();
}, 1000);
function iniciarPartida(worldData = null) {
  state.isMultiplayer = Boolean(worldData);

  if (worldData && worldData.seed !== undefined && worldData.seed !== state.worldSeed) {
    inicializarMundo(worldData.seed);
  }

  player.slots = new Array(27).fill(null);
  player.weapon = 0;
  player.wood = 0; player.stone = 0; player.iron = 0; player.gold = 0; player.sticks = 0; player.feather = 0;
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
  state.toxicClouds = [];
  player.radTimer = 0;
  player.radTickTimer = 0;
  state.avisouBomber = false;
  state.avisouBrute = false;
  state.chatMessages = [];

  if (worldData) {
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

  const posSegura = acharSpawnAleatorioMapa();
  player.x = posSegura.x;
  player.y = posSegura.y;

  state.cloudCoverage = 0;
  state.isGameStarted = true;
  state.running = true;

  const menuOverlay = document.getElementById("overlay");
  if (menuOverlay) menuOverlay.style.display = "none";

  if (state.roomCode) {
    hintSystem.show(`SALA PRIVADA CRIADA! Código: ${state.roomCode} (passe aos amigos!)`, "tip");
  }

  setTimeout(() => {
    if (state.isGameStarted && !player.dead) {
      iniciarMusicaProcedural();
    }
  }, 3000);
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

// === PAINEL DE CLÃS ===
const closeClanBtn = document.getElementById("closeClanBtn");
const createClanBtn = document.getElementById("createClanBtn");
const leaveClanBtn = document.getElementById("leaveClanBtn");
const clanTagInput = document.getElementById("clanTagInput");
const clanNameInput = document.getElementById("clanNameInput");

if (closeClanBtn) closeClanBtn.onclick = fecharPainelCla;
if (createClanBtn) {
  createClanBtn.onclick = () => {
    criarCla(clanTagInput ? clanTagInput.value : "", clanNameInput ? clanNameInput.value : "");
  };
}
if (leaveClanBtn) leaveClanBtn.onclick = sairDoCla;

// === MENU: NOME, SERVIDORES E SALA PRIVADA ===
const nameInput = document.getElementById("playerNameInput");
const nameError = document.getElementById("nameErrorMsg");
const serverSelect = document.getElementById("serverSelect");
const btnIniciar = document.getElementById("startBtn");
const privateCodeInput = document.getElementById("privateCodeInput");
const createPrivateBtn = document.getElementById("createPrivateBtn");
const joinPrivateBtn = document.getElementById("joinPrivateBtn");
if (serverSelect) {
  Array.from(serverSelect.options).forEach(opt => {
    opt.dataset.baseLabel = opt.textContent;
  });
}

async function atualizarContagemServidores() {
  const overlay = document.getElementById("overlay");
  if (!serverSelect || (overlay && overlay.style.display === "none")) return;
  try {
    const resp = await fetch(`${getServerBaseUrl()}/api/servers`);
    if (!resp.ok) return;
    const dados = await resp.json();
    Array.from(serverSelect.options).forEach(opt => {
      const info = dados[opt.value];
      const base = opt.dataset.baseLabel || opt.textContent;
      if (info) {
        const status = info.players >= info.max ? "LOTADO" : `${info.players}/${info.max}`;
        opt.textContent = `${base} · ${status}`;
      }
    });
  } catch (e) {}
}

atualizarContagemServidores();
setInterval(atualizarContagemServidores, 4000);

if (nameInput) {
  const salvo = localStorage.getItem("zumi_player_name");
  if (salvo) nameInput.value = salvo;
  nameInput.addEventListener("input", () => {
    if (nameError) nameError.style.display = "none";
  });
}

function gerarCodigoSala() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let cod = "";
  for (let i = 0; i < 5; i++) cod += chars[Math.floor(Math.random() * chars.length)];
  return cod;
}

function entrarNoJogo(serverId, roomCode = null) {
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
  player.clanId = null;
  player.clanTag = "";
  state.clans = [];
  state.currentServer = serverId;
  state.roomCode = roomCode;

  try { getAudioContext(); } catch (e) {}
  if (isMobile) entrarFullscreen(); // precisa rodar direto no clique do usuário!

  if (btnIniciar) {
    btnIniciar.disabled = true;
    btnIniciar.textContent = "Conectando...";
  }

  let iniciou = false;
  const fallbackTimer = setTimeout(() => {
    if (!iniciou) {
      iniciou = true;
      desconectarMultiplayer();
      if (btnIniciar) { btnIniciar.disabled = false; btnIniciar.textContent = "Começar Jogo"; }
      iniciarPartida(null);
    }
  }, 3000);

  conectarMultiplayer(
    { serverId: state.currentServer, playerName: player.name },
    (worldData) => {
      if (iniciou) return;
      iniciou = true;
      clearTimeout(fallbackTimer);
      if (btnIniciar) { btnIniciar.disabled = false; btnIniciar.textContent = "Começar Jogo"; }
      iniciarPartida(worldData);
    },
    (msgLotado) => {
      if (iniciou) return;
      iniciou = true;
      clearTimeout(fallbackTimer);
      if (btnIniciar) { btnIniciar.disabled = false; btnIniciar.textContent = "Começar Jogo"; }
      if (nameError) {
        nameError.textContent = msgLotado;
        nameError.style.display = "block";
      }
    }
  );
}

if (btnIniciar) {
  btnIniciar.onclick = () => {
    const srv = serverSelect ? serverSelect.value : "brasil";
    entrarNoJogo(srv, null);
  };
}

if (createPrivateBtn) {
  createPrivateBtn.onclick = () => {
    const codigo = gerarCodigoSala();
    if (privateCodeInput) privateCodeInput.value = codigo;
    try { navigator.clipboard?.writeText(codigo); } catch (e) {}
    entrarNoJogo(`priv_${codigo}`, codigo);
  };
}

if (joinPrivateBtn) {
  joinPrivateBtn.onclick = () => {
    const codigo = (privateCodeInput ? privateCodeInput.value : "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (codigo.length < 3) {
      if (nameError) {
        nameError.textContent = "Digite um código válido (mínimo 3 letras/números)!";
        nameError.style.display = "block";
      }
      return;
    }
    entrarNoJogo(`priv_${codigo}`, codigo);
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
  state.decorGrid = new Map();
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
    m.ironRocks.forEach(r => {
      state.resources.push({
        type: "iron", x: r.x, y: r.y, r: r.r,
        hp: 170, maxHp: 170, alive: true, ref: r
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
  const addDecorGrid = (item, kind) => {
    item._dk = kind;
    const cx = Math.floor(item.x / 500);
    const cy = Math.floor(item.y / 500);
    const key = `${cx},${cy}`;
    if (!state.decorGrid.has(key)) state.decorGrid.set(key, []);
    state.decorGrid.get(key).push(item);
  };
  groundDetails.forEach(g => addDecorGrid(g, "g"));
  flowers.forEach(f => addDecorGrid(f, "f"));
}

inicializarMundo(null);
state.running = true;
requestAnimationFrame(loop);