// 📡 RÁDIO TÁTICO DE CLÃ (com tradução simultânea no chat)
import { t, onLanguageChange } from '../lang/i18n.js';
import { state } from '../core/state.js';
import { enviarPingTatico } from '../net/multiplayer.js';
import { SONS, tocarSom } from '../audio/sounds.js';

export const RADIO_CATEGORIAS = [
  {
    id: "resources",
    cor: "#2ecc71",
    actions: ["need_wood", "need_stone", "need_sticks", "need_coal", "need_metals", "need_food"]
  },
  {
    id: "combat",
    cor: "#e74c3c",
    actions: ["enemy_player", "zombie_horde", "zombie_healer", "boss_fire", "jaguar_near", "help_me"]
  },
  {
    id: "base",
    cor: "#e67e22",
    actions: ["build_base", "repair_walls", "enter_cabin", "light_fire", "check_chest", "open_gate"]
  },
  {
    id: "share",
    cor: "#3498db",
    actions: ["have_food", "have_wood", "have_gear", "drop_for_you", "healing_here", "safe_here"]
  },
  {
    id: "tactical",
    cor: "#f1c40f",
    actions: ["follow_me", "on_my_way", "retreat", "yes", "no", "thanks"]
  }
];

export const RADIO_ACOES_SET = new Set(RADIO_CATEGORIAS.flatMap(c => c.actions));

let catIdx = 0;
let actionIdx = 0;
let gpFocoRadio = false;
let ultimoEnvioRadioAt = 0;

function tentarEnviarPingComCooldown(code) {
  const agora = Date.now();
  if (agora - ultimoEnvioRadioAt < 1200) {
    tocarSom(SONS.erro);
    return false;
  }
  ultimoEnvioRadioAt = agora;
  tocarSom(SONS.radio_ping);
  enviarPingTatico(code);
  fecharRadioTatico();
  return true;
}

function getEls() {
  return {
    panel: document.getElementById("radioPanel"),
    tabs: document.getElementById("radioTabs"),
    grid: document.getElementById("radioActions")
  };
}

export function estaRadioAberto() {
  return Boolean(state.radioOpen);
}

export function fecharRadioTatico() {
  const { panel } = getEls();
  if (panel) panel.style.display = "none";
  state.radioOpen = false;
  gpFocoRadio = false;
}

export function abrirRadioTatico(comGamepad = false) {
  const { panel } = getEls();
  if (!panel || !state.isGameStarted) return;
  state.radioOpen = true;
  actionIdx = 0;
  gpFocoRadio = Boolean(comGamepad);
  tocarSom(SONS.radio_ping, { vol: 0.65 });
  renderizarRadioTatico();
  panel.style.display = "flex";
}

export function alternarRadioTatico(comGamepad = false) {
  if (state.radioOpen) fecharRadioTatico();
  else abrirRadioTatico(comGamepad);
}

export function trocarCategoriaRadio(delta = 1) {
  catIdx = (catIdx + delta + RADIO_CATEGORIAS.length) % RADIO_CATEGORIAS.length;
  actionIdx = 0;
  tocarSom(SONS.selecionar);
  renderizarRadioTatico();
}

export function moverSelecaoRadio(dx, dy) {
  const cat = RADIO_CATEGORIAS[catIdx];
  if (!cat || !cat.actions.length) return;
  gpFocoRadio = true;
  const total = cat.actions.length;
  const { grid } = getEls();
  let cols = 2;
  if (grid && grid.children.length > 1) {
    const top0 = grid.children[0].offsetTop;
    let c = 1;
    while (c < grid.children.length && Math.abs(grid.children[c].offsetTop - top0) < 6) c++;
    cols = Math.max(1, c);
  }
  let prox = actionIdx + dx + dy * cols;
  if (prox < 0) prox = 0;
  if (prox >= total) prox = total - 1;
  if (prox !== actionIdx) {
    actionIdx = prox;
    tocarSom(SONS.selecionar);
    renderizarRadioTatico();
  }
}

export function confirmarSelecaoRadio() {
  return enviarAcaoRadioPorIndice(actionIdx);
}

export function enviarAcaoRadioPorIndice(idx) {
  const cat = RADIO_CATEGORIAS[catIdx];
  if (!cat || !cat.actions[idx]) return false;
  return tentarEnviarPingComCooldown(cat.actions[idx]);
}

export function renderizarRadioTatico() {
  const { tabs, grid } = getEls();
  if (!tabs || !grid) return;

  tabs.innerHTML = "";
  for (let i = 0; i < RADIO_CATEGORIAS.length; i++) {
    const c = RADIO_CATEGORIAS[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "z-radio-tab" + (i === catIdx ? " is-active" : "");
    btn.style.setProperty("--rc", c.cor);
    btn.textContent = t("ui.radio.cats." + c.id);
    btn.onclick = () => {
      catIdx = i;
      tocarSom(SONS.selecionar);
      renderizarRadioTatico();
    };
    tabs.appendChild(btn);
  }

  const atual = RADIO_CATEGORIAS[catIdx];
  grid.innerHTML = "";
  for (let i = 0; i < atual.actions.length; i++) {
    const code = atual.actions[i];
    const btn = document.createElement("button");
    btn.type = "button";
    const focado = gpFocoRadio && i === actionIdx;
    btn.className = "z-radio-btn" + (focado ? " is-gp-focus" : "");
    btn.style.setProperty("--rc", atual.cor);
    if (focado) {
      btn.style.outline = "3px solid #f1c40f";
      btn.style.boxShadow = "0 0 14px rgba(241, 196, 15, 0.55)";
    }

    const kbd = document.createElement("kbd");
    kbd.textContent = String(i + 1);
    const label = document.createElement("span");
    label.textContent = t("ui.radio.actions." + code);

    btn.appendChild(kbd);
    btn.appendChild(label);
    btn.onclick = () => tentarEnviarPingComCooldown(code);
    grid.appendChild(btn);
  }
}

onLanguageChange(() => {
  if (state.radioOpen) renderizarRadioTatico();
});

if (typeof document !== "undefined") {
  const closeBtn = document.getElementById("closeRadioBtn");
  if (closeBtn) closeBtn.addEventListener("click", fecharRadioTatico);
}