// 🧠 ESTADO COMPARTILHADO DO JOGO
import { MAP } from './constants.js';

function lerStorage(chave, padrao) {
  try {
    const val = localStorage.getItem(chave);
    return val !== null ? val : padrao;
  } catch (e) {
    return padrao;
  }
}

function lerNumeroStorage(chave, padrao) {
  const num = Number(lerStorage(chave, padrao));
  return Number.isFinite(num) ? num : padrao;
}

export const state = {
  // --- CONTROLES DO PAINEL DE CONFIGURAÇÕES ---
  keyboardLayout: lerStorage("zumi_keyboard_layout", "QWERTY"),
  configPanel: null,
  closeConfigBtn: null,
  layoutSelect: null,
  touchAttack: false,
  mobileSprint: false,
  zombieSpawnTimer: 0,
  worldTime: 0,
  isDay: true,
  isBloodMoon: false,
  bloodMoonTimer: 0,
  showBloodMoonText: 0,
  dayCount: 1,
  targetCamX: Math.random() * Math.max(1, MAP - 1280),
  targetCamY: Math.random() * Math.max(1, MAP - 720),
  lastCamChange: 0,
  activeSlot: 0,
  musicEnabled: lerStorage("zumi_music_enabled", "true") !== "false",
  musicVolume: lerNumeroStorage("zumi_music_volume", 0.8),
  sfxEnabled: lerStorage("zumi_sfx_enabled", "true") !== "false",
  sfxVolume: lerNumeroStorage("zumi_sfx_volume", 0.85),
  isRaining: false,
  currentWeather: "clear",
  avisouAnoitecer: false,
  avisouAmanhecer: false,
  isFishing: false,
  fishTimer: 0,
  fishBite: false,
  craftPage: 0,
  craftingOpen: false,
  placingStructure: null,
  currentStructureAngle: 0,
  inventoryOpen: false,
  lastMenuToggleTime: 0,
  ultimoTickGlobal: Date.now(),
  ultimoBatimento: 0,
  ultimoRonco: 0,
  flashSangue: 0,
  zombies: [],
  wolves: [],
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
  nightTempProfile: "mild",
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
const _ua = navigator.userAgent || "";
const _temToque = (navigator.maxTouchPoints || 0) > 0;
const _ponteiroToque = typeof window !== "undefined" && window.matchMedia
  ? window.matchMedia("(pointer: coarse)").matches
  : false;
const _ehIpadOS = _temToque && navigator.maxTouchPoints > 1 && /Macintosh|MacIntel/i.test(_ua);
export const isMobile = /Android|iPhone|iPad|iPod|Tablet/i.test(_ua) || _ehIpadOS || (_temToque && _ponteiroToque);
export const isTV = /SmartTV|SMART-TV|Tizen|Web0S|WebOS|BRAVIA|Android TV|GoogleTV|AFT|CrKey|Xbox|PlayStation|Nintendo/i.test(navigator.userAgent);
export const isArmBoard = /armv[678]|aarch64|raspbian/i.test(navigator.userAgent);
const _lowPerfSalvo = lerStorage("zumi_low_perf", null);
export let isLowPerf = _lowPerfSalvo !== null ? (_lowPerfSalvo === "true") : (isMobile || isTV || isArmBoard);

export function setLowPerf(ativo) {
  isLowPerf = Boolean(ativo);
  try { localStorage.setItem("zumi_low_perf", String(isLowPerf)); } catch (e) {}
}
export const inventorySlots = [];
export const bushes = [];
export const particles = [];
export const rabbitHoles = [];
export const birdNests = [];
export const bees = [];
export const jaguars = [];
export const birds = [];
export const fishes = [];
export const arrows = [];
export const groundDetails = [];
export const fireflies = [];
export const zombieSpits = [];
export const gpBotoesAnteriores = {};
export const flowers = [];