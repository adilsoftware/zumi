// 🧠 ESTADO COMPARTILHADO DO JOGO
// Em ES Modules, quem importa uma variável `let` não pode reatribuí-la.
// Por isso tudo que é reatribuído (dt, isDay, zombies, resources...) vive em `state`:
//   state.isDay = false;  state.zombies = state.zombies.filter(...)
// Listas que só sofrem push/splice e elementos do canvas são exportados direto.

import { MAP } from './constants.js';

export const state = {
  // --- CONTROLES DO PAINEL DE CONFIGURAÇÕES ---
  keyboardLayout: localStorage.getItem("zumi_keyboard_layout") || "QWERTY",
  configPanel: null,
  closeConfigBtn: null,
  layoutSelect: null,
  touchAttack: false,
  zombieSpawnTimer: 0,
  worldTime: 0,
  isDay: true,
  isBloodMoon: false,
  bloodMoonTimer: 0,
  showBloodMoonText: 0,
  dayCount: 1,
  targetCamX: Math.random() * (MAP - 1280),
  targetCamY: Math.random() * (MAP - 720),
  lastCamChange: 0,
  // (Sistema antigo "hotbar"/"player.inventory" removido: tudo vive em player.slots)
  activeSlot: 0,
  musicEnabled: localStorage.getItem("zumi_music_enabled") !== "false",
  isRaining: false,
  currentWeather: "clear",
  avisouAnoitecer: false,
  avisouAmanhecer: false,
  isFishing: false,
  fishTimer: 0,
  fishBite: false,
  craftPage: 0,
  craftingOpen: false,
  placingCampfire: false,
  placingStructure: null,
  currentStructureAngle: 0,
  inventoryOpen: false,
  // 🔥 Novas variáveis para evitar spam de abrir/fechar e exploits de soco rápido
  lastMenuToggleTime: 0,
  ultimoTickGlobal: Date.now(),
  ultimoBatimento: 0,
  ultimoRonco: 0,
  flashSangue: 0,
  zombies: [],
  resources: [],
  animals: [],
  running: true,
  lastTime: 0,
  dt: 1,
  passaroSoundTimer: 0,
  musicaAtiva: "none",
  transicionandoMusica: false,
  // ===================== 🌙 FASES DA LUA + NOVOS ZUMBIS =====================
  explosions: [],
  currentMoon: null,
  moonBannerTimer: 0,
  avisouBomber: false,
  avisouBrute: false,
  bedRespawnDisponivel: false,
  // ===========================================================================
  // ===================== 📦 BAÚ DE ARMAZENAMENTO (CHEST) =====================
  activeChest: null,
  // 🔨 Feedback quando a ferramenta é fraca demais para o alvo (com pequeno cooldown contra spam)
  ultimoFeedbackFraca: 0,
  melodiaInterval: null,
  estadoPerseguicao: "normal",
  timerCooldownOnca: 0,
  passoPerseguicao: 0,
  fadeAcalmandoPasso: 0,
  tocandoEsperanca: false,
  // === VARIÁVEIS DA CÂMERA DO MENU Mope.io ===
  isGameStarted: false,
  menuCamX: 10000,
  menuCamY: 10000,
  // ==================================================================
  // 🎮 SUPORTE A CONTROLE (PC e PS4/PS5 via Gamepad API do navegador) - NOVO
  // ==================================================================
  gpState: null,
  // --- VARIÁVEL GLOBAL DE TREMOR (Coloque junto com as outras variáveis de controle no início) ---
  screenShake: 0,
  lastFishRespawn: Date.now(),
  jaTestouSorteNoPeriodo: false,
  worldSeed: null,
  currentServer: "brasil",
  mapResourcesByIdx: [],
  bushesByIdx: [],
  isMultiplayer: false,
  chatMessages: [],
  chatOpen: false,
  clans: [],
  roomCode: null,
};

export const canvas = document.getElementById("game");
// Buffers de luz persistentes (não alocam memória a cada frame):
export const lightCanvas = document.createElement('canvas');
export const lCtx = lightCanvas.getContext('2d');
export const breuCanvas = document.createElement('canvas');
export const bCtx = breuCanvas.getContext('2d');
export const ctx = canvas.getContext("2d");
export const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export const inventorySlots = [];
export const bushes = [];
export const rocks = [];
export const particles = [];
export const rabbitHoles = [];
export const jaguars = [];
export const birds = [];
export const fishes = [];
export const arrows = [];
export const groundDetails = [];
export const fireflies = [];
export const cricketInterval = null;
export const droneOscs = [];
export const droneGains = [];
export const droneLFO = null;
export const dayOscs = [];
export const dayGains = [];
export const dayLFO = null;
export const dayProgressionInterval = null;
export const nightProgressionInterval = null;
export const zombieSpits = [];
export const gpBotoesAnteriores = {};
export const flowers = [];
