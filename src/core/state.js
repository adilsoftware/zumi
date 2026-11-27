// 🧠 ESTADO COMPARTILHADO DO JOGO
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
  activeSlot: 0,
  musicEnabled: localStorage.getItem("zumi_music_enabled") !== "false",
  musicVolume: Number(localStorage.getItem("zumi_music_volume") ?? 0.8),
  sfxEnabled: localStorage.getItem("zumi_sfx_enabled") !== "false",
  sfxVolume: Number(localStorage.getItem("zumi_sfx_volume") ?? 0.85),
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
  explosions: [],
  toxicClouds: [],
  currentMoon: null,
  moonBannerTimer: 0,
  avisouBomber: false,
  avisouBrute: false,
  bedRespawnDisponivel: false,
  activeChest: null,
  ultimoFeedbackFraca: 0,
  melodiaInterval: null,
  estadoPerseguicao: "normal",
  timerCooldownOnca: 0,
  passoPerseguicao: 0,
  fadeAcalmandoPasso: 0,
  tocandoEsperanca: false,
  isGameStarted: false,
  menuCamX: 10000,
  menuCamY: 10000,
  gpState: null,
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
  decorGrid: new Map(),
};

export const canvas = document.getElementById("game");
export const lightCanvas = document.createElement('canvas');
export const lCtx = lightCanvas.getContext('2d');
export const breuCanvas = document.createElement('canvas');
export const bCtx = breuCanvas.getContext('2d');
export const ctx = canvas.getContext("2d");
export const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export const isTV = /SmartTV|SMART-TV|Tizen|Web0S|WebOS|BRAVIA|Android TV|GoogleTV|AFT|CrKey|Xbox|PlayStation|Nintendo/i.test(navigator.userAgent);
export const isLowPerf = isMobile || isTV;
export const inventorySlots = [];
export const bushes = [];
export const rocks = [];
export const particles = [];
export const rabbitHoles = [];
export const birdNests = [];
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