// 🧟 INIMIGOS: spawn de zumbis, explosivo e efeitos das fases da lua

import { tocarSomTrovao } from '../audio/sounds.js';
import { MAP, SAFE_SPAWN_DIST, ZOMBIE_SPREAD_DIST } from '../core/constants.js';
import { LUAS } from '../data/moons.js';
import { state } from '../core/state.js';
import { createParticles } from './particles.js';
import { destruirEstrutura, player } from './player.js';
import { hintSystem } from '../ui/hud.js';

export function luaMult(prop) {
  return (state.currentMoon && state.currentMoon[prop] !== undefined) ? state.currentMoon[prop] : 1;
}
// Sorteia a lua da noite (luas difíceis só saem depois de certos dias, para ser justo)
export function sortearLuaDaNoite() {
  if (state.isBloodMoon) { state.currentMoon = null; return; } // Lua de Sangue continua sendo o evento especial dela
  const pool = LUAS.filter(l => state.dayCount >= l.minDia);
  let total = 0;
  pool.forEach(l => total += l.peso);
  let r = Math.random() * total;
  let escolhida = pool[pool.length - 1];
  for (const l of pool) {
    r -= l.peso;
    if (r <= 0) { escolhida = l; break; }
  }
  state.currentMoon = escolhida;
  state.moonBannerTimer = 300;
}
function aplicarModificadoresLua(z) {
  if (!z || !state.currentMoon) return;
  z.hp = Math.round(z.hp * luaMult("hp"));
  z.maxHp = Math.round(z.maxHp * luaMult("hp"));
  z.speed = z.speed * luaMult("vel");
}
// 💥 Explosão do Zumbi Explosivo (machuca jogador, outros zumbis e estruturas)
export function explodirZumbi(z) {
  if (z.exploded) return;
  z.exploded = true;
  const R = 140;
  state.explosions.push({ x: z.x, y: z.y, life: 26, max: 26, r: R });
  createParticles(z.x, z.y, "#ff9800", 18, 2.2);
  createParticles(z.x, z.y, "#ffeb3b", 12, 1.8);
  createParticles(z.x, z.y, "#ff5722", 14, 2.0);
  createParticles(z.x, z.y, "#424242", 10, 1.4);
  state.screenShake = Math.max(state.screenShake, 18);
  try { tocarSomTrovao(); } catch (e) {}

  if (player && !player.dead) {
    const dp = Math.hypot(player.x - z.x, player.y - z.y);
    if (dp < R + player.r) {
      const f = 1 - Math.min(1, dp / (R + player.r));
      player.hp -= 10 + 30 * f; // de 10 (borda) até 40 (em cima)
    }
  }
  state.zombies.forEach(o => {
    if (o === z || !o.active) return;
    const dz = Math.hypot(o.x - z.x, o.y - z.y);
    if (dz < R) {
      o.hp -= 70 * (1 - dz / R);
      if (o.hp <= 0) o.active = false;
    }
  });
  state.resources.forEach(res => {
    if (!res.alive || (res.type !== "wall_wood" && res.type !== "campfire" && res.type !== "cabin" && res.type !== "bed" && res.type !== "chest")) return;
    if (Math.abs(res.x - z.x) > R || Math.abs(res.y - z.y) > R) return;
    const dr = Math.hypot(res.x - z.x, res.y - z.y);
    if (dr < R) {
      res.hp -= 20 + 80 * (1 - dr / R);
      if (res.hp <= 0) destruirEstrutura(res);
    }
  });
}
export function spawnZombie(type = "normal") {
  let x, y;
  let attempts = 0;

  do {
    x = Math.random() * MAP;
    y = Math.random() * MAP;
    attempts++;
    if (attempts > 50) return;
  } while (
    Math.hypot(x - player.x, y - player.y) < SAFE_SPAWN_DIST ||
    state.zombies.some(z => Math.hypot(x - z.x, y - z.y) < ZOMBIE_SPREAD_DIST)
  );

  let variant = Math.random() < 0.25 ? 0 : Math.floor(Math.random() * 7) + 1;

  // --- NOVO: Zumbis normais têm 25% de chance de nascerem como Cuspidores (Spitter) ---
  if (type === "normal" && Math.random() < 0.25) {
      type = "spitter";
  }

  // --- NOVOS ZUMBIS: Explosivo, Brutamontes e Corredor (aparecem com o passar dos dias) ---
  if (type === "normal") {
      const sorte = Math.random();
      if (state.dayCount >= 2 && sorte < 0.12) type = "bomber";
      else if (state.dayCount >= 3 && sorte < 0.22) type = "brute";
      else if (state.dayCount >= 2 && sorte < 0.34) type = "runner";
  }

  if (type === "blood") {
    state.zombies.push({
      x, y,
      r: 66,
      hp: 450,
      maxHp: 450,
      speed: 0.96,
      active: true,
      type: "blood",
      clothesVariant: variant,
      atkCooldown: 0
    });
  } 
  else if (type === "spitter") {
    state.zombies.push({
      x, y,
      r: 20,                // Um pouco menor e mais ágil
      hp: 120,              // Vida moderada equilibrada
      maxHp: 120,
      speed: 1.6,           // Velocidade equilibrada para cercar
      active: true,
      type: "spitter",
      clothesVariant: variant,
      atkCooldown: 0,
      spitTimer: 120 + Math.random() * 60 // Recarga inicial do guspe (2 a 3 segundos)
    });
  } 
  else if (type === "bomber") {
    state.zombies.push({
      x, y,
      r: 21,
      hp: 90,
      maxHp: 90,
      speed: 2.9,
      active: true,
      type: "bomber",
      clothesVariant: 0,
      atkCooldown: 0,
      fuse: -1
    });
    if (!state.avisouBomber) {
      state.avisouBomber = true;
      hintSystem.show("AVISO: Zumbi Explosivo! Mate-o de longe ou fuja antes que ele exploda.", "alert");
    }
  }
  else if (type === "brute") {
    state.zombies.push({
      x, y,
      r: 36,
      hp: 420,
      maxHp: 420,
      speed: 1.1,
      active: true,
      type: "brute",
      clothesVariant: 0,
      atkCooldown: 0
    });
    if (!state.avisouBrute) {
      state.avisouBrute = true;
      hintSystem.show("AVISO: Brutamontes! Lento, mas aguenta muito dano e bate forte.", "alert");
    }
  }
  else if (type === "runner") {
    state.zombies.push({
      x, y,
      r: 17,
      hp: 55,
      maxHp: 55,
      speed: 3.7,
      active: true,
      type: "runner",
      clothesVariant: variant,
      atkCooldown: 0
    });
  }
  else {
    state.zombies.push({
      x, y,
      r: 22,
      hp: state.isBloodMoon ? 300 : 150,
      maxHp: state.isBloodMoon ? 300 : 150,
      speed: state.isBloodMoon ? 3.3 : 2.3, // Aumentado de 2.88 e 1.92 para 3.3 e 2.3
      active: true,
      type: "normal",
      clothesVariant: variant,
      atkCooldown: 0
    });
  }
  // 🌙 A lua da noite altera vida e velocidade dos zumbis que nascem
  aplicarModificadoresLua(state.zombies[state.zombies.length - 1]);
}
