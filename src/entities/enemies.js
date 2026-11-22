// 🧟 INIMIGOS: spawn de zumbis, explosivo e efeitos das fases da lua

import { tocarSomExplosao, tocarSomLua } from '../audio/sounds.js';
import { MAP, SAFE_SPAWN_DIST, ZOMBIE_SPREAD_DIST } from '../core/constants.js';
import { isInRiver, mountains } from '../world/map.js';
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
  tocarSomLua(escolhida.id, false);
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
  if (z.mutation === "toxic") {
    state.toxicClouds.push({ x: z.x, y: z.y, r: R, life: 300, max: 300, tickTimer: 60 });
    createParticles(z.x, z.y, "#76ff03", 18, 2.0);
  }
  createParticles(z.x, z.y, "#ff9800", 18, 2.2);
  createParticles(z.x, z.y, "#ffeb3b", 12, 1.8);
  createParticles(z.x, z.y, "#ff5722", 14, 2.0);
  createParticles(z.x, z.y, "#424242", 10, 1.4);
  state.screenShake = Math.max(state.screenShake, 18);
  try { tocarSomExplosao(z.mutation === "toxic"); } catch (e) {}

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
export function acharPosSpawnZumbi() {
  const etapas = [SAFE_SPAWN_DIST, 1450, 1100, 800];
  for (const minDist of etapas) {
    for (let t = 0; t < 25; t++) {
      const x = 80 + Math.random() * (MAP - 160);
      const y = 80 + Math.random() * (MAP - 160);
      if (isInRiver(x, y)) continue;
      if (mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r + 30)) continue;
      if (Math.hypot(x - player.x, y - player.y) < minDist) continue;
      if (state.zombies.some(z => Math.hypot(x - z.x, y - z.y) < ZOMBIE_SPREAD_DIST)) continue;
      return { x, y };
    }
  }
  return null;
}

export function spawnarZumbisEmBandos(total) {
  let restantes = total;
  while (restantes > 0) {
    const emBando = Math.random() < 0.70;
    const qtd = emBando ? 5 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
    const centro = state.zombies.length < 45 ? acharPosSpawnZumbi() : null;
    if (centro) {
      for (let k = 0; k < qtd; k++) {
        const ang = Math.random() * Math.PI * 2;
        const d = k === 0 ? 0 : 50 + Math.random() * 90;
        const x = Math.max(80, Math.min(MAP - 80, centro.x + Math.cos(ang) * d));
        const y = Math.max(80, Math.min(MAP - 80, centro.y + Math.sin(ang) * d));
        if (isInRiver(x, y) || mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r + 30)) continue;
        spawnZombie("normal", { x, y });
      }
    }
    restantes -= qtd;
  }
}

export function spawnZombie(type = "normal", forcedPos = null) {
  const pos = forcedPos || acharPosSpawnZumbi();
  if (!pos) return;
  const x = pos.x, y = pos.y;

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
      mutation: Math.random() < 0.18 ? "radioactive" : null,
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
      mutation: Math.random() < 0.15 ? "toxic" : null,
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
      mutation: Math.random() < 0.10 ? "blue_dash" : null,
      dashState: "idle",
      dashTimer: 0,
      dashCooldown: 0,
      dashAngle: 0,
      clothesVariant: variant,
      atkCooldown: 0
    });
  }
  else {
    const mut = Math.random() < 0.12 ? "red_eyes" : null;
    state.zombies.push({
      x, y,
      r: 22,
      hp: state.isBloodMoon ? 300 : 150,
      maxHp: state.isBloodMoon ? 300 : 150,
      speed: (state.isBloodMoon ? 3.3 : 2.3) * (mut === "red_eyes" ? 1.05 : 1),
      mutation: mut,
      active: true,
      type: "normal",
      clothesVariant: variant,
      atkCooldown: 0
    });
  }
  // 🌙 A lua da noite altera vida e velocidade dos zumbis que nascem
  const zNovo = state.zombies[state.zombies.length - 1];
  zNovo.isMad = Math.random() < 0.01;
  zNovo.alertJaguar = null;
  zNovo.alertUntil = 0;
  zNovo.bushSession = null;
  zNovo.bushIgnora = false;
  aplicarModificadoresLua(state.zombies[state.zombies.length - 1]);
}
