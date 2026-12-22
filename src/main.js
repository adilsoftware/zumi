// 🧟 ZUMI.IO — ponto de entrada

import { getAudioContext } from './audio/sounds.js';
import { MAP, NIGHT_DURATION } from './core/constants.js';
import { DAY_DURATION, SNOW_BIOME_Y } from '../shared/constants.js';
import { luaMult } from './entities/enemies.js';
import { criarPRNG } from './core/seed.js';
import { gerarFlora } from '../shared/world.js';
import { findSafeSpawn, gerarAmbienteEstatico, isInColdBiome, isInRiver, isInSwamp, mapLayout, mountains } from './world/map.js';
import { SpatialGrid } from './world/spatialGrid.js';
import { resetWeather } from './world/weather.js';
import { iniciarMusicaProcedural, iniciarVentoMenu, pararMusicaProcedural } from './audio/music.js';
import { portalCommercialBreak, portalGameplayStart, portalInit } from './net/portals.js';
import { draw } from './core/render.js';
import { preAquecerMinimapa } from './core/render/minimapa.js';
import { preAquecerVegetacao } from './core/render/vegetacao.js';
import { arrows, birdNests, birds, bushes, fireflies, fishes, flowers, groundDetails, isMobile, jaguars, bees, rabbitHoles, state, zombieSpits } from './core/state.js';
import { clearParticles } from './entities/particles.js';
import { limparBossFx } from './render/bossFx.js';
import { update } from './core/update.js';
import { weapons } from './data/weapons.js';
import { corPicker, marcadoresBase, player } from './entities/player.js';
import { spawnAnimal, spawnBird, spawnFishes, spawnJaguar } from './entities/wildlife.js';
import { entrarFullscreen, hintSystem } from './ui/hud.js';
import { validarENormalizarNome } from './net/nameFilter.js';
import { otherPlayers, aplicarEstruturaRede, aplicarEstadoMundo, aplicarExtrasMundo, conectarEspectadorMenu, conectarMultiplayer, criarCla, desconectarMultiplayer, enviarChat, enviarPosicao, fecharChat, fecharPainelCla, getServerBaseUrl, sairDoCla, sincronizarEntidadesRede } from './net/multiplayer.js';
import { iniciarLocalSim } from './core/localSim.js';
import { finalizarMorteJogador } from './core/updateJogador.js';
import { t, tPlural, formatNum, onLanguageChange } from './lang/i18n.js';

// Esvazia as entidades "vivas" que vêm da simulação (local ou do servidor)
function limparEntidadesVivas() {
  state.zombies = [];
  state.wolves = [];
  state.animals = [];
  jaguars.length = 0;
  birds.length = 0;
  fishes.length = 0;
}

// Grade espacial usada pelo render (células de 500px, chave "cx,cy")
const TAM_CELULA_GRADE = 500;
function adicionarNaGrade(grade, item) {
  const chave = `${Math.floor(item.x / TAM_CELULA_GRADE)},${Math.floor(item.y / TAM_CELULA_GRADE)}`;
  let celula = grade.get(chave);
  if (!celula) { celula = []; grade.set(chave, celula); }
  celula.push(item);
}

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
function acharSpawnAleatorioMapa() {
  const etapasZombie = [1200, 700, 0];
  const minY = Math.min(SNOW_BIOME_Y + 1400, MAP * 0.75);
  const maxY = Math.max(minY + 100, MAP - 200);
  for (const minZ of etapasZombie) {
    for (let t = 0; t < 80; t++) {
      const tx = 200 + Math.random() * (MAP - 400);
      const ty = minY + Math.random() * (maxY - minY);
      if (isInColdBiome(tx, ty) || isInRiver(tx, ty) || isInSwamp(tx, ty, 200)) continue;
      if (mountains.some(m => Math.hypot(tx - m.x, ty - m.y) < m.r + 60)) continue;
      const pertoObs = SpatialGrid.getNearby(tx, ty).some(r =>
        r.alive && r.type !== "stick" && Math.hypot(tx - r.x, ty - r.y) < (r.r || 25) + 35
      );
      if (pertoObs) continue;
      const pertoZumbi = minZ > 0 && state.zombies.some(z => z.active && Math.hypot(tx - z.x, ty - z.y) < minZ);
      if (pertoZumbi) continue;
      if (jaguars.some(j => j.alive && Math.hypot(tx - j.x, ty - j.y) < 450)) continue;
      if (state.animals.some(a => a.alive && typeof a.id === "string" && (a.id.startsWith("jac_") || a.id.startsWith("sap_")) && Math.hypot(tx - a.x, ty - a.y) < 380)) continue;
      if (bees.some(b => Math.hypot(tx - b.x, ty - b.y) < 320)) continue;
      return { x: tx, y: ty };
    }
  }
  return findSafeSpawn();
}

let ultimoBgTick = Date.now();
setInterval(() => {
  const agoraBg = Date.now();
  if (!document.hidden || !state.isGameStarted || player.dead) {
    ultimoBgTick = agoraBg;
    return;
  }
  const elapsedSec = Math.min(60, Math.max(0.1, (agoraBg - ultimoBgTick) / 1000));
  ultimoBgTick = agoraBg;
  const dtFrames = elapsedSec * 60;

  if (player.foodCooldown > 0) {
    player.foodCooldown = Math.max(0, player.foodCooldown - dtFrames);
  } else {
    const extraFoodMult = player.food > (player.maxFood || 100) ? 1.10 : 1.0;
    const durDiaBg = state.isDay ? (DAY_DURATION || 300) : (NIGHT_DURATION || 240);
    const progDiaBg = Math.max(0, Math.min(1, (state.worldTime || 0) / durDiaBg));
    let momentoFomeBg = 1.0;
    if (state.isDay) {
      if (progDiaBg < 0.25) momentoFomeBg = 0.82;
      else if (progDiaBg >= 0.40 && progDiaBg <= 0.68) momentoFomeBg = 1.12;
      else if (progDiaBg > 0.82) momentoFomeBg = 0.88;
    } else {
      if (progDiaBg < 0.28) momentoFomeBg = 0.84;
      else if (progDiaBg >= 0.35 && progDiaBg <= 0.75) {
        momentoFomeBg = (state.nightTempProfile === "cold" || (player.temp || 0) < 30) ? 1.24 : 1.14;
      } else if (progDiaBg > 0.80) momentoFomeBg = 0.90;
    }
    player.food = Math.max(0, player.food - 0.0055 * extraFoodMult * momentoFomeBg * dtFrames);
  }

  // Atualiza temperatura também em aba minimizada (usando segundos reais)
  let aquecendo = false, aquecendoFraco = false;
  const naNeveMin = isInColdBiome(player.x, player.y);
  let aquecendoForteCarvao = false;
  for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
    const res = state.resources[i];
    if (!res.alive) continue;
    if (res.type === "campfire") {
      const dist = Math.hypot(player.x - res.x, player.y - res.y);
      if (dist < (naNeveMin ? 150 : 200)) aquecendo = true;
      else if (dist < (naNeveMin ? 300 : 420)) aquecendoFraco = true;
    } else if (res.type === "campfire_coal") {
      const dist = Math.hypot(player.x - res.x, player.y - res.y);
      if (dist < 300) aquecendoForteCarvao = true;
      else if (dist < 580) aquecendoFraco = true;
    }
  }
  const comTochaBg = (weapons[player.weapon]?.style === "torch" || player.accessory === "torch") && player.slots.some(s => s && s.id === "torch");
  let pertoTochaAliadaBg = false;
  if (!comTochaBg) {
    for (const id in otherPlayers) {
      const op = otherPlayers[id];
      if (!op || op.dead || !((weapons[op.weapon]?.style === "torch") || op.accessory === "torch")) continue;
      const dxT = op.x - player.x, dyT = op.y - player.y;
      if (dxT * dxT + dyT * dyT <= 165 * 165) { pertoTochaAliadaBg = true; break; }
    }
  }
  if (state.isDay && !state.isRaining && !naNeveMin) aquecendo = true;
  const tetoAliadaBg = naNeveMin ? 32 : (state.isDay ? 48 : 38);
  if (player.inCabin) player.temp = Math.min(100, player.temp + 1.5 * elapsedSec);
  else if (aquecendoForteCarvao) player.temp = Math.min(100, player.temp + 4.5 * elapsedSec);
  else if (aquecendo) player.temp = Math.min(100, player.temp + (naNeveMin ? 1.2 : 3.0) * elapsedSec);
  else if (aquecendoFraco) player.temp = Math.min(100, Math.max(8, player.temp + (naNeveMin ? 0.1 : 0.4) * elapsedSec));
  else if (comTochaBg && player.temp < (naNeveMin ? 38 : (state.isDay ? 54 : 44))) {
    const ganhoTocha = naNeveMin ? (state.isRaining ? 0.18 : 0.30) : (state.isRaining ? 0.25 : 0.50);
    player.temp = Math.min(naNeveMin ? 38 : (state.isDay ? 54 : 44), player.temp + ganhoTocha * elapsedSec);
  } else if (pertoTochaAliadaBg && player.temp < tetoAliadaBg) {
    const ganhoAliada = naNeveMin ? (state.isRaining ? 0.08 : 0.14) : (state.isRaining ? 0.12 : 0.24);
    player.temp = Math.min(tetoAliadaBg, player.temp + ganhoAliada * elapsedSec);
  } else {
    let perda = naNeveMin ? (state.isRaining ? 2.2 : 1.35) : 0.42;
    if (!naNeveMin && state.isRaining && state.isDay) perda = 1.05;
    if (!state.isDay) {
      const baseNoite = naNeveMin ? (state.isRaining ? 4.6 : 3.2) : (state.isRaining ? 3.2 : 1.85);
      const progN = Math.max(0, Math.min(1, (state.worldTime || 0) / (NIGHT_DURATION || 180)));
      const curvaMadrugada = 0.65 + 0.75 * Math.sin(progN * Math.PI);
      const perfilMult = state.nightTempProfile === "warm" ? 0.50 : (state.nightTempProfile === "cold" ? 1.40 : 1.0);
      perda = baseNoite * curvaMadrugada * perfilMult;
    }
    const usandoCasacoBg = player.coat === "winter_coat" && player.slots.some(s => s && s.id === "winter_coat");
    if (usandoCasacoBg) perda *= 0.22;
    if (comTochaBg) perda *= 0.24;
    else if (pertoTochaAliadaBg) perda *= 0.45;
    player.temp = Math.max(0, player.temp - perda * (!state.isDay ? luaMult("temp") : 1) * elapsedSec);
  }
  if (player.hp > 0 && player.temp <= 0) {
    let danoFrio = 0.025;
    if (!state.isDay) {
      if (state.nightTempProfile === "cold") danoFrio = 0.045;
      else if (state.nightTempProfile === "warm") danoFrio = 0.014;
    }
    if (player.coat === "winter_coat" && player.slots.some(s => s && s.id === "winter_coat")) danoFrio *= 0.35;
    if (comTochaBg) danoFrio *= 0.65;
    player.hp -= danoFrio * dtFrames;
    if (player.hp <= 0) { player.lastDamageCause = t("death.cold"); player.lastDeathTheme = null; }
  }

  const maxFoodBg = player.maxFood || 100;
  if (player.hp > 0 && player.food <= 0) {
    player.hp -= 0.075 * dtFrames;
    if (player.hp <= 0) { player.lastDamageCause = t("death.hunger"); player.lastDeathTheme = null; }
  } else if (player.food > maxFoodBg * 0.75 && player.hp < player.maxHp) {
    const regenMult = player.food > maxFoodBg ? 1.05 : 1.0;
    player.hp = Math.min(player.maxHp, player.hp + 0.04 * regenMult * dtFrames);
    player.food = Math.max(0, player.food - 0.015 * dtFrames);
  }

  if (player.stamina < player.maxStamina) {
    player.stamina = Math.min(player.maxStamina, player.stamina + 0.4 * dtFrames);
    if (player.exhausted && player.stamina >= player.maxStamina - 0.1) {
      player.stamina = player.maxStamina;
      player.exhausted = false;
    }
  }

  if (player.hp <= 0 && !player.dead) {
    finalizarMorteJogador();
  }

  enviarPosicao();
}, 1000);
function resetarDinamicosMundo() {
  for (let i = state.resources.length - 1; i >= (state._staticResCount || 0); i--) {
    SpatialGrid.removeStatic(state.resources[i]);
  }
  state.resources.length = state._staticResCount || 0;
  marcadoresBase.length = 0;
  limparEntidadesVivas();
  bees.length = 0;
  arrows.length = 0;
  zombieSpits.length = 0;
  state.explosions = [];
  state.toxicClouds = [];
  state.pocoes = [];
  limparBossFx();
}

function aplicarSincroniaMundo(worldData) {
  aplicarEstadoMundo(worldData);
  aplicarExtrasMundo(worldData);
  if (Array.isArray(worldData.structures)) {
    for (let i = 0; i < worldData.structures.length; i++) {
      aplicarEstruturaRede(worldData.structures[i]);
    }
  }
  if (worldData.entities) {
    sincronizarEntidadesRede(worldData.entities);
  }
}

function resincronizarMundoReconectado(worldData) {
  if (!worldData) return;
  if (worldData.seed !== undefined && worldData.seed !== state.worldSeed) {
    inicializarMundo(worldData.seed);
  }

  resetarDinamicosMundo();

  const destroyedSet = new Set(Array.isArray(worldData.destroyedResources) ? worldData.destroyedResources : []);
  for (let i = 0; i < (state._staticResCount || 0); i++) {
    const res = state.resources[i];
    if (!res) continue;
    const morto = destroyedSet.has(res._mapIdx);
    res.alive = !morto;
    res.burning = false;
    res.respawnTimer = 0;
    if (res._origR !== undefined) res.r = res._origR;
    if (res.maxHp) res.hp = res.maxHp;
    if (res.ref) {
      res.ref.active = !morto;
      if (res.ref.stage !== undefined) res.ref.stage = 2;
    }
  }

  const pickedSet = new Set(Array.isArray(worldData.pickedBushes) ? worldData.pickedBushes : []);
  for (let i = 0; i < bushes.length; i++) {
    const b = bushes[i];
    b.dead = false;
    b.burning = false;
    if (b.isBerryBush) b.hasFruit = !pickedSet.has(b._bushIdx);
  }

  aplicarSincroniaMundo(worldData);

  if (worldData.restoredPlayer && !player.dead) {
    player.x = worldData.restoredPlayer.x;
    player.y = worldData.restoredPlayer.y;
    player.hp = worldData.restoredPlayer.hp;
    if (worldData.restoredPlayer.daysSurvived !== undefined) player.daysSurvived = worldData.restoredPlayer.daysSurvived;
    if (worldData.restoredPlayer.kills !== undefined) player.kills = worldData.restoredPlayer.kills;
  }
}

function iniciarPartida(worldData = null) {
  state.isSpectatingMenu = false;
  state.isMultiplayer = Boolean(worldData);

  if (worldData && worldData.seed !== undefined && worldData.seed !== state.worldSeed) {
    inicializarMundo(worldData.seed);
  }
  if (!worldData && state.worldSeed == null) {
    inicializarMundo(Math.floor(100000 + Math.random() * 899999));
  }
  player.slots = new Array(27).fill(null);
  player.weapon = 0;
  player.accessory = null;
  player.coat = null;
  player.exhausted = false;
  player.foodCooldown = 0;
  player.wood = 0; player.stone = 0; player.coal = 0; player.iron = 0; player.gold = 0; player.diamond = 0; player.jaguar_pelt = 0; player.sticks = 0; player.feather = 0;
  player.daysSurvived = 1;
  player.kills = 0;
  player.chatText = "";
  player.chatTimer = 0;

  resetarDinamicosMundo();
  clearParticles();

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
  state.nightTempProfile = "mild";
  state.moonBannerTimer = 0;
  player.radTimer = 0;
  player.radTickTimer = 0;
  state.avisouBomber = false;
  state.avisouBrute = false;
  state.chatMessages = [];

  if (worldData) {
    if (Array.isArray(worldData.destroyedResources)) {
      for (let i = 0; i < worldData.destroyedResources.length; i++) {
        const res = state.mapResourcesByIdx[worldData.destroyedResources[i]];
        if (res) {
          res.alive = false;
          if (res.ref) res.ref.active = false;
        }
      }
    }
    if (Array.isArray(worldData.pickedBushes)) {
      for (let i = 0; i < worldData.pickedBushes.length; i++) {
        const b = state.bushesByIdx[worldData.pickedBushes[i]];
        if (b && b.isBerryBush) b.hasFruit = false;
      }
    }
    aplicarSincroniaMundo(worldData);
  } else {
    iniciarLocalSim(state.worldSeed);
  }

  player.knockVX = 0;
  player.knockVY = 0;
  player.burnTimer = 0;
  player.hitTimer = 0;
  player.speedBuffTimer = 0;
  player.speedMultiplier = 1.0;
  player.coldSlow = 1.0;
  player.bowCharge = 0;
  player._bowStage = 0;
  player.pinnedUntil = 0;
  player.pinnedBy = null;
  player.respawnPoint = null;
  player.inCabin = false;
  corPicker.ativo = false;
  state.bedRespawnDisponivel = false;
  state.isFishing = false;
  state.fishBite = false;

  player.hp = (worldData && worldData.restoredPlayer && worldData.restoredPlayer.hp > 0)
    ? worldData.restoredPlayer.hp
    : player.maxHp;
  player.food = player.maxFood;
  player.stamina = player.maxStamina;
  player.temp = 100;
  player.dead = false;

  if (worldData && worldData.restoredPlayer) {
    player.x = worldData.restoredPlayer.x;
    player.y = worldData.restoredPlayer.y;
    player.daysSurvived = worldData.restoredPlayer.daysSurvived || 1;
    player.kills = worldData.restoredPlayer.kills || 0;
  } else {
    const posSegura = acharSpawnAleatorioMapa();
    player.x = posSegura.x;
    player.y = posSegura.y;
    player.spawnProtectUntil = Date.now() + 3200;
  }

  // Carrega progresso das missões iniciais uma única vez no início da partida
  try {
    const savedMission = localStorage.getItem("zumi_starter_step");
    if (savedMission === "done") {
      state.starterMissionDone = true;
      state.starterMissionStep = 7;
    } else {
      const stepNum = Number(savedMission) || 0;
      state.starterMissionDone = stepNum >= 6;
      state.starterMissionStep = Math.max(0, Math.min(5, stepNum));
    }
  } catch (e) {
    state.starterMissionDone = false;
    state.starterMissionStep = 0;
  }
  state._starterMoveFrames = 0;
  state._craftCount = 0;
  state._movedInvItem = false;
  state._starterLightChoice = null;
  state._placedCampfire = false;
  state._surviveBannerUntil = 0;
  state._missionFlashAt = 0;

  if (!isMobile) preAquecerMinimapa();
  preAquecerVegetacao(player.x, player.y);

  state.cloudCoverage = 0;
  state.isGameStarted = true;
  state.running = true;

  const menuOverlay = document.getElementById("overlay");
  if (menuOverlay) menuOverlay.style.display = "none";

  if (state.isMultiplayer && state.roomCode) {
    const msgSala = state.isRoomCreator
      ? t("ui.alerts.roomCreated", { code: state.roomCode })
      : t("ui.alerts.roomJoined", { code: state.roomCode });
    hintSystem.show(msgSala, "tip");
  }

  portalGameplayStart();

  clearTimeout(state._startMusicTimer);
  state._startMusicTimer = setTimeout(() => {
    state._startMusicTimer = null;
    if (state.isGameStarted && !player.dead) {
      iniciarMusicaProcedural();
    }
  }, 3000);
  player.lastDamageCause = null;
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
const offlineBtn = document.getElementById("offlineBtn");
const netStatusPill = document.getElementById("netStatusPill");
const privateCodeInput = document.getElementById("privateCodeInput");
const createPrivateBtn = document.getElementById("createPrivateBtn");
const joinPrivateBtn = document.getElementById("joinPrivateBtn");

let _ultimoServidorAcessivel = null;
let _ultimosDadosServidores = null;
let _conectandoMenu = false;

function renderizarOpcoesServidores() {
  if (!serverSelect) return;
  const curVal = serverSelect.value;
  Array.from(serverSelect.options).forEach(opt => {
    const i18nKey = opt.dataset.i18n;
    const base = i18nKey ? t(i18nKey) : (opt.dataset.baseLabel || opt.textContent);
    const info = _ultimosDadosServidores && _ultimosDadosServidores[opt.value];
    if (info) {
      const status = info.players >= info.max ? t("ui.connection.full") : `${info.players}/${info.max}`;
      opt.textContent = `${base} · ${status}`;
    } else {
      opt.textContent = base;
    }
  });
  if (curVal) serverSelect.value = curVal;
}

function atualizarStatusRedeUI(servidorAcessivel = null) {
  _ultimoServidorAcessivel = servidorAcessivel;
  const temNet = typeof navigator === "undefined" || navigator.onLine !== false;
  const offline = !temNet || servidorAcessivel === false;
  if (netStatusPill) {
    netStatusPill.classList.toggle("is-offline", offline);
    netStatusPill.textContent = !temNet
      ? t("ui.connection.offline")
      : (servidorAcessivel === false ? t("ui.connection.failed") : t("ui.menu.netOnline"));
  }
  if (offlineBtn) offlineBtn.classList.toggle("is-highlight", offline);
}
window.addEventListener("online", () => { atualizarStatusRedeUI(true); atualizarContagemServidores(); });
window.addEventListener("offline", () => atualizarStatusRedeUI(false));
atualizarStatusRedeUI();
if (serverSelect) {
  Array.from(serverSelect.options).forEach(opt => {
    opt.dataset.baseLabel = opt.textContent;
  });
}

function atualizarRecordeMenuUI() {
  const recEl = document.getElementById("menuRecordDays");
  const unitEl = document.getElementById("menuRecordUnit");
  let dias = 1;
  try { dias = Math.max(1, Number(localStorage.getItem("zumi_record_dias")) || 1); } catch (e) {}
  if (recEl) recEl.textContent = formatNum(dias);
  if (unitEl) unitEl.textContent = tPlural("ui.menu.daysUnit", dias);
}
atualizarRecordeMenuUI();

onLanguageChange(() => {
  atualizarStatusRedeUI(_ultimoServidorAcessivel);
  renderizarOpcoesServidores();
  atualizarRecordeMenuUI();
  if (btnIniciar) {
    btnIniciar.textContent = _conectandoMenu ? t("ui.connection.connecting") : t("ui.menu.play");
  }
});

async function atualizarContagemServidores() {
  const overlay = document.getElementById("overlay");
  if (!serverSelect || document.hidden || (overlay && overlay.style.display === "none")) return;
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 3000) : null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    atualizarStatusRedeUI(false);
    return;
  }
  try {
    const resp = await fetch(`${getServerBaseUrl()}/api/servers`, ctrl ? { signal: ctrl.signal } : undefined);
    if (!resp.ok) { atualizarStatusRedeUI(false); return; }
    _ultimosDadosServidores = await resp.json();
    atualizarStatusRedeUI(true);
    renderizarOpcoesServidores();
  } catch (e) {
    atualizarStatusRedeUI(false);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

atualizarContagemServidores();
setInterval(atualizarContagemServidores, 4000);

if (nameInput) {
  try {
    const salvo = localStorage.getItem("zumi_player_name");
    if (salvo) nameInput.value = salvo;
  } catch (e) {}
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

function setBotoesConexao(conectando) {
  _conectandoMenu = conectando;
  if (btnIniciar) {
    btnIniciar.disabled = conectando;
    btnIniciar.textContent = conectando ? t("ui.connection.connecting") : t("ui.menu.play");
  }
}

function entrarNoJogo(serverId, roomCode = null, isRoomCreator = false) {
  if (btnIniciar && btnIniciar.disabled) return;
  const checkNome = validarENormalizarNome(nameInput ? nameInput.value : "");
  if (!checkNome.ok) {
    if (nameError) {
      nameError.textContent = checkNome.errorKey ? t(checkNome.errorKey) : checkNome.error;
      nameError.style.display = "block";
    }
    return;
  }

  try {
    if (nameInput && nameInput.value.trim()) {
      localStorage.setItem("zumi_player_name", checkNome.name);
    } else {
      localStorage.removeItem("zumi_player_name");
    }
  } catch (e) {}

  player.name = checkNome.name;
  player.clanId = null;
  player.clanTag = "";
  state.clans = [];
  state.currentServer = serverId;
  state.roomCode = roomCode;
  state.isRoomCreator = isRoomCreator;

  try { getAudioContext(); } catch (e) {}
  if (isMobile) entrarFullscreen();

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    if (nameError) {
      nameError.textContent = t("ui.connection.offline");
      nameError.style.display = "block";
    }
    return;
  }

  setBotoesConexao(true);

  let iniciou = false;
  const fallbackTimer = setTimeout(() => {
    if (!iniciou) {
      iniciou = true;
      state.roomCode = null;
      state.isRoomCreator = false;
      state.isSpectatingMenu = false;
      desconectarMultiplayer();
      setBotoesConexao(false);
      if (nameError) {
        nameError.textContent = t("ui.connection.failed");
        nameError.style.display = "block";
      }
    }
  }, 8000);

  conectarMultiplayer(
    { serverId: state.currentServer, playerName: player.name },
    (worldData) => {
      if (worldData && worldData.isReconnect && state.isGameStarted) {
        resincronizarMundoReconectado(worldData);
        return;
      }
      if (iniciou) return;
      iniciou = true;
      clearTimeout(fallbackTimer);
      setBotoesConexao(false);
      iniciarPartida(worldData);
    },
    (msgLotado) => {
      if (iniciou) return;
      iniciou = true;
      clearTimeout(fallbackTimer);
      setBotoesConexao(false);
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
    if (srv === "private") {
      const raw = (privateCodeInput ? privateCodeInput.value : "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
      if (raw.length > 0 && (raw.length < 3 || raw.length > 10)) {
        if (nameError) {
          nameError.textContent = t("ui.connection.invalidRoomCode");
          nameError.style.display = "block";
        }
        return;
      }
      const criouAgora = raw.length === 0;
      const codigo = criouAgora ? gerarCodigoSala() : raw;
      if (criouAgora && privateCodeInput) {
        privateCodeInput.value = codigo;
        try { navigator.clipboard?.writeText(codigo); } catch (e) {}
      }
      entrarNoJogo(`priv_${codigo}`, codigo, criouAgora);
      return;
    }
    entrarNoJogo(srv, null, false);
  };
}

function iniciarEspectadorDoMenu() {
  if (state.isGameStarted || !serverSelect) return;
  const srv = serverSelect.value === "private" ? "brasil" : (serverSelect.value || "brasil");
  conectarEspectadorMenu(
    srv,
    (worldData) => {
      if (state.isGameStarted || !worldData) return;
      state.isSpectatingMenu = true;
      resincronizarMundoReconectado(worldData);
    },
    (state.menuCamX || 0) + (window.innerWidth || 1280) * 0.5,
    (state.menuCamY || 0) + (window.innerHeight || 720) * 0.5
  );
}
if (serverSelect) {
  serverSelect.addEventListener("change", () => {
    if (!state.isGameStarted && serverSelect.value !== "private") {
      iniciarEspectadorDoMenu();
    }
  });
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
  clearParticles();
  arrows.length = 0;
  zombieSpits.length = 0;
  state.pocoes = [];
  fireflies.length = 0;
  rabbitHoles.length = 0;
  birdNests.length = 0;
  bees.length = 0;
  marcadoresBase.length = 0;
  SpatialGrid.clearStatic();

  gerarAmbienteEstatico(rng, seed);

  for (let i = 0; i < 260; i++) spawnBird();
  for (let i = 0; i < 14; i++) spawnJaguar();
  spawnFishes(120);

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
    if (m.coalRocks) {
      m.coalRocks.forEach(r => {
        state.resources.push({
          type: "coal", x: r.x, y: r.y, r: r.r,
          hp: 95, maxHp: 95, alive: true, ref: r
        });
      });
    }
    if (m.diamondRocks) {
      m.diamondRocks.forEach(r => {
        state.resources.push({
          type: "diamond", x: r.x, y: r.y, r: r.r,
          hp: 210, maxHp: 210, alive: true, ref: r
        });
      });
    }
  });

  const startPos = findSafeSpawn();
  player.x = startPos.x;
  player.y = startPos.y;

  // 🌳 Árvores, arbustos, palmeiras e gravetos: a geração mora em shared/world.js (o servidor usa o MESMO código).
  // A ordem dos recursos (e portanto o mapIdx) é: pedras -> árvores -> palmeiras -> gravetos.
  const flora = gerarFlora(rng, mountains, mapLayout);
  const VARIANTES_ARBUSTO = {
    none:      { color: null,      food: 0,   berry: false },
    leafy:     { color: null,      food: 0,   berry: false },
    mossy:     { color: null,      food: 0,   berry: false },
    flowered:  { color: null,      food: 0,   berry: false },
    grape:     { color: "#6c5ce7", food: 8,   berry: true  },
    pepper:    { color: "#ff0000", food: 7,   berry: true  },
    blueberry: { color: "#4f6ef7", food: 2.5, berry: true  }
  };

  flora.arvores.forEach(a => {
    state.resources.push({
      type: "tree", x: a.x, y: a.y,
      r: a.r,
      grande: Boolean(a.grande),
      snowy: Boolean(a.snowy),
      subBioma: a.subBioma || "classic",
      hasHive: Boolean(a.hasHive),
      hasFlowers: Boolean(a.hasFlowers),
      hasApples: Boolean(a.hasApples),
      color: a.color || (a.grande ? "#1b5e20" : "#2ecc71"),
      hp: a.grande ? 200 : 100,
      maxHp: a.grande ? 200 : 100,
      yield: a.grande ? 3 : 1,
      alive: true
    });
  });

  flora.arbustos.forEach(b => {
    const v = VARIANTES_ARBUSTO[b.variante] || VARIANTES_ARBUSTO.none;
    bushes.push({
      x: b.x, y: b.y, r: 40,
      isBerryBush: v.berry,
      hasFruit: v.berry,
      variant: b.variante,
      fruitColor: v.color,
      foodValue: v.food,
      respawnTimer: 0
    });
  });

  flora.palmeiras.forEach(p => {
    state.resources.push({
      type: "palm", x: p.x, y: p.y, r: p.r,
      trunkColor: "#6d4c41",
      hp: 150, maxHp: 150, alive: true, respawnTimer: 0
    });
  });

  flora.gravetos.forEach(g => {
    state.resources.push({
      type: "stick", x: g.x, y: g.y, r: g.r, alive: true, respawnTimer: 0
    });
  });

  state.resources.forEach((r, idx) => {
    r._mapIdx = idx;
    state.mapResourcesByIdx[idx] = r;
    SpatialGrid.insertStatic(r);
  });
  bushes.forEach((b, idx) => {
    b._bushIdx = idx;
    state.bushesByIdx[idx] = b;
  });
  state._staticResCount = state.resources.length;
  state.mapResGrid = new Map();
  for (let i = 0; i < state._staticResCount; i++) adicionarNaGrade(state.mapResGrid, state.resources[i]);

  state.bushGrid = new Map();
  for (let i = 0; i < bushes.length; i++) adicionarNaGrade(state.bushGrid, bushes[i]);
  for (let i = 0; i < 40; i++) spawnAnimal();
  flora.flores.forEach(fl => flowers.push(fl));
  for (let i = 0; i < 8200; i++) {
    groundDetails.push({
      x: rng() * MAP,
      y: rng() * MAP,
      type: rng() < 0.75 ? "grass" : "pebble",
      size: 3 + rng() * 8,
      color: rng() < 0.55 ? "#2d7239" : "#24602f"
    });
  }
  groundDetails.forEach(g => { g._dk = "g"; adicionarNaGrade(state.decorGrid, g); });
  flowers.forEach(f => { f._dk = "f"; adicionarNaGrade(state.decorGrid, f); });
}

portalInit({
  onPauseAudio: () => {
    try { getAudioContext().suspend?.(); } catch (e) {}
    pararMusicaProcedural();
  },
  onResumeAudio: () => {
    try { getAudioContext().resume?.(); } catch (e) {}
    if (state.isGameStarted && !player.dead && state.musicEnabled) {
      iniciarMusicaProcedural();
    }
  }
});

window.__zumiRestart = async () => {
  try { sessionStorage.removeItem("zumi_session_token"); } catch (e) {}
  await portalCommercialBreak();
  location.reload();
};

inicializarMundo(Math.floor(100000 + Math.random() * 899999));
iniciarEspectadorDoMenu();
iniciarVentoMenu();
state.running = true;
requestAnimationFrame(loop);