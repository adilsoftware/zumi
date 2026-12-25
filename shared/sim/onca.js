// IA COMPARTILHADA DA ONCA (Onca Comum, Dente-de-Sabre e Pantera Negra Mini-Boss)
import { fatorDanoGenes } from "./genetica.js";

export const ONCA = {
  NEUTRA: true,
  VER_COELHO: 380,
  ALCANCE_PULO_COELHO: 200,
  ALCANCE_PULO_ALVO: 205,
  PULO_MAX: 220,
  PULO_FRAMES: 22,
  AGACHAR_MS: 680,
  DANO_PULO_COELHO: 95,
  DANO_PULO_ZUMBI: 50,
  DANO_PULO_JOGADOR: 13,
  PIN_MS: 2000,
  PIN_MORDIDA_FRAMES: 40,
  PIN_MORDIDA_DANO: 4,
  SERIA_MS: 15000,
  PACIENCIA_MS: 4500,
  COOLDOWN_CACA_MS: 25000,
  COOLDOWN_PULO_MS: 11500
};

const PI = Math.PI;
const hip = Math.hypot, atan = Math.atan2, cos = Math.cos, sin = Math.sin;

function acharJogadorVivo(players, id) {
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.id === id && !p.dead) return p;
  }
  return null;
}

function acharOncaViva(jaguars, id, apenasFilhote = false) {
  if (!jaguars || !id) return null;
  for (let i = 0; i < jaguars.length; i++) {
    const o = jaguars[i];
    if (o.alive && o.id === id && (!apenasFilhote || o.isBaby)) return o;
  }
  return null;
}

function acharFilhoteDeMae(jaguars, motherId) {
  if (!jaguars || !motherId) return null;
  for (let i = 0; i < jaguars.length; i++) {
    const o = jaguars[i];
    if (o.alive && o.isBaby && o.motherId === motherId) return o;
  }
  return null;
}

function arbustoOcupadoPorOutra(j, arb, jaguars) {
  if (!arb || !jaguars) return false;
  for (let i = 0; i < jaguars.length; i++) {
    const o = jaguars[i];
    if (!o.alive || o === j || o.isBaby) continue;
    if (o.shelterBush === arb) return true;
    if (o.inBush && Math.abs(o.x - arb.x) < 48 && Math.abs(o.y - arb.y) < 48) return true;
  }
  return false;
}

export function estadoInicialOnca() {
  return {
    mode: "wander",
    modeUntil: 0, modeSince: 0, armed: false, armedAt: 0,
    prey: null, preyId: null, leapKind: null, chasePrey: null, chasePid: null,
    huntReadyAt: 0, huntCheckAt: 0, nextPounceAt: 0,
    seriousUntil: 0, seriousSince: 0, provoker: null, charging: false,
    chasingPlayerId: null,
    sex: Math.random() < 0.5 ? "M" : "F",
    isBaby: false, growAt: 0, motherId: null, fatherId: null,
    loveUntil: 0, mateCooldownAt: 0, courtWith: null, courtSec: 0,
    circleSide: Math.random() < 0.5 ? 1 : -1,
    pinPid: null, pinUntil: 0, pinBiteT: 0,
    leapT: 0, leapDur: 0, leapFromX: 0, leapFromY: 0, leapToX: 0, leapToY: 0, hitDone: false,
    atk: 0, paw: 1, lp: 0,
    fleeing: false, panicChecked: false, fleeAdrenalineUntil: 0,
    furiousUntil: 0, furious: false, ultraFurious: false, _ultraRoared: false, lastFishDay: -1,
    inBush: false, shelterBush: null, bushCooldownAt: 0, nextBushRoarAt: 0,
    carryingRabbit: false, providerForId: null, protectBabyId: null,
    fireAvoidUntil: 0, fireDashUntil: 0, fireAwayAng: 0, fireCheckAt: 0, chaseFireCheckAt: 0, fireIgnoreUntil: 0,
    biteCooldown: 0, zBiteCooldown: 0
  };
}

export function ativarFuriaOnca(j, now, durMs = 12000) {
  if (!j || !j.alive || j.fleeing || j.isBaby) return;
  const eraFuriosa = (j.furiousUntil || 0) > now || j.furious;
  j.furiousUntil = Math.max(j.furiousUntil || 0, now + durMs);
  j.furious = true;
  j.charging = true;
  j.fireAvoidUntil = 0;
  if (!eraFuriosa) j._furyRoarPending = true;
}

export function provocarOnca(j, quem, now) {
  if (!j || !j.alive || j.fleeing || !quem) return;
  const jaEstavaSeria = j.seriousUntil > now;
  j.seriousUntil = now + ONCA.SERIA_MS;
  if (!jaEstavaSeria) {
    j.seriousSince = now;
    j.charging = false;
    j.provoker = quem;
  } else if (!(j.provoker && j.provoker.kind === "player" && quem.kind === "zombie")) {
    j.provoker = quem;
  }

  if (!j.isBaby && quem.kind === "player") {
    if (j.isBlackMiniBoss && j.hp < j.maxHp * 0.50) {
      ativarFuriaOnca(j, now, 12000);
    } else if (j.isSabertooth && j.hp < j.maxHp * 0.18) {
      ativarFuriaOnca(j, now, 10000);
    } else if (!j.isBlackMiniBoss && !j.isSabertooth && j.protectBabyId) {
      ativarFuriaOnca(j, now, 14000);
    }
  }

  if (j.mode === "wander" || j.mode === "chase" || j.mode === "alert" || j.mode === "finish" || j.mode === "feed" || j.mode === "go_bush" || j.mode === "bush_rest" || (j.mode === "crouch" && j.leapKind === "rabbit")) {
    j.chasePid = null;
    mudarModo(j, "serious", now);
  }
}

export function aliviarPin(j, ms) {
  if (j && j.mode === "pin") j.pinUntil -= ms;
}

export function atualizarOnca(j, env) {
  tick(j, env);
  j.estado = (j.mode === "serious" || j.mode === "chase" || j.mode === "crouch" || j.mode === "pounce" || j.mode === "pin") ? "cacando" : "vadiando";
  if (j.mode !== "pounce") j.lp = 0;

  if (!j.alive || j.fleeing) {
    j.chasingPlayerId = null;
  } else if (j.mode === "pin") {
    j.chasingPlayerId = j.pinPid;
  } else if ((j.mode === "crouch" || j.mode === "pounce") && j.leapKind === "player") {
    j.chasingPlayerId = j.preyId;
  } else if (j.mode === "recover" && (j.leapKind === "player" || (j.provoker && j.provoker.kind === "player" && j.seriousUntil > env.now))) {
    j.chasingPlayerId = j.leapKind === "player" ? j.preyId : j.provoker.id;
  } else if (j.mode === "serious" && j.provoker && j.provoker.kind === "player") {
    j.chasingPlayerId = j.provoker.id;
  } else if (j.mode === "chase") {
    j.chasingPlayerId = j.chasePid;
  } else {
    j.chasingPlayerId = null;
  }
}

function mudarModo(j, modo, now, ms = 0) {
  if (modo !== "bush_rest") j.inBush = false;
  if (modo !== "go_bush" && modo !== "bush_rest") j.shelterBush = null;
  if (modo !== "deliver_food") j.carryingRabbit = false;
  j.mode = modo;
  j.modeSince = now;
  j.modeUntil = ms ? now + ms : 0;
  j.armed = false;
}

function andar(j, ang, vel, env) {
  const vMult = j.ultraFurious ? 1.14 : (j.furious ? (j.isSabertooth ? 1.05 : 1.08) : 1.0);
  const v = (env.emRio(j.x, j.y) ? vel * 0.5 : vel) * vMult;
  j.x += cos(ang) * v * env.dt;
  j.y += sin(ang) * v * env.dt;
}

// Cortejo e busca ativa por parceiro quando adulto e apto a procriar
function vagar(j, env, fator = 1) {
  const listaJ = env.jaguars;
  if (!j.isBaby && !j.noBreed && !j.fleeing && listaJ && fator >= 0.9) {
    if (j.courtWith) {
      const parc = acharOncaViva(listaJ, j.courtWith);
      if (parc && !parc.fleeing) {
        const dP = hip(parc.x - j.x, parc.y - j.y);
        const angP = atan(parc.y - j.y, parc.x - j.x);
        const minEspaco = (j.r || 26) + (parc.r || 26) + 18;
        if (dP > 92) {
          j.angle = angP;
          andar(j, j.angle, 2.35, env);
        } else if (dP < minEspaco) {
          j.angle = angP + PI;
          andar(j, j.angle, 1.5, env);
        } else {
          const angCir = angP + (j.sex === "M" ? 1 : -1) * (PI * 0.45);
          j.angle = angP;
          andar(j, angCir, 0.9, env);
        }
        return;
      }
      j.courtWith = null;
      j.courtSec = 0;
    } else if (env.now >= (j.mateCooldownAt || 0)) {
      let melhorP = null, md2 = 950 * 950;
      for (let i = 0; i < listaJ.length; i++) {
        const o = listaJ[i];
        if (!o.alive || o === j || o.isBaby || o.noBreed || o.fleeing || o.sex === j.sex) continue;
        if (Boolean(o.isSabertooth) !== Boolean(j.isSabertooth)) continue;
        if (o.mode !== "wander" || o.courtWith || env.now < (o.mateCooldownAt || 0)) continue;
        const dx = o.x - j.x, dy = o.y - j.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < md2) { md2 = d2; melhorP = o; }
      }
      if (melhorP) {
        j.angle = atan(melhorP.y - j.y, melhorP.x - j.x);
        andar(j, j.angle, 2.75, env);
        return;
      }
    }
  }

  j.timer -= env.dt / 60;
  if (!(j.timer > 0)) {
    if (j.homeBiome === "cold" && env.noBiomaFrio && !env.noBiomaFrio(j.x, j.y)) {
      j.angle = -PI / 2 + (Math.random() - 0.5) * 0.6;
    } else if (j.homeBiome === "temperate" && env.noBiomaFrio && env.noBiomaFrio(j.x, j.y)) {
      j.angle = PI / 2 + (Math.random() - 0.5) * 0.6;
    } else {
      j.angle = Math.random() * PI * 2;
    }
    j.timer = 3 + Math.random() * 5;
  }
  andar(j, j.angle, (j.isSabertooth ? 2.85 : 2.5) * fator, env);
}

function rastrear(j, alvo, dt, now) {
  const chave = alvo.id !== undefined ? alvo.id : alvo;
  if (j._lk === chave && now - j._lt < 250 && dt > 0) {
    j._vx = (j._vx || 0) * 0.6 + ((alvo.x - j._lx) / dt) * 0.4;
    j._vy = (j._vy || 0) * 0.6 + ((alvo.y - j._ly) / dt) * 0.4;
  } else {
    j._vx = 0;
    j._vy = 0;
  }
  j._lk = chave; j._lx = alvo.x; j._ly = alvo.y; j._lt = now;
}

function condicaoFavoravel(p) {
  const max = p.maxStamina || 100;
  return Boolean(p.exhausted) || (p.stamina !== undefined && p.stamina < max * 0.30) || p.hp < 45;
}

function acharCoelho(j, env, maxDist = ONCA.VER_COELHO) {
  let melhor = null, md = maxDist, md2 = maxDist * maxDist;
  const rabbits = env.rabbits;
  for (let i = 0; i < rabbits.length; i++) {
    const a = rabbits[i];
    if (!a.alive || a.isInHole) continue;
    const dx = a.x - j.x, dy = a.y - j.y;
    if (Math.abs(dx) >= md || Math.abs(dy) >= md) continue;
    const d2 = dx * dx + dy * dy;
    if (d2 < md2 && !env.emRio(a.x, a.y)) { md2 = d2; md = Math.sqrt(d2); melhor = a; }
  }
  return melhor;
}

function obterAlvo(j, env) {
  if (j.leapKind === "player") return acharJogadorVivo(env.players, j.preyId);
  const a = j.prey;
  if (!a) return null;
  if (j.leapKind === "rabbit") return (a.alive && !a.isInHole) ? a : null;
  if (j.leapKind === "zombie") return a.active ? a : null;
  return null;
}

function voltar(j, env) {
  if (j.seriousUntil > env.now) {
    j.chasePrey = null;
    mudarModo(j, "serious", env.now);
    return;
  }
  const presa = j.chasePrey;
  j.chasePrey = null;
  if (presa && presa.alive && !presa.isInHole && !env.emRio(presa.x, presa.y) &&
      hip(presa.x - j.x, presa.y - j.y) <= ONCA.VER_COELHO) {
    j.prey = presa;
    j.leapKind = "rabbit";
    mudarModo(j, presa.crippled ? "finish" : "crouch", env.now, presa.crippled ? 9000 : 0);
    return;
  }
  mudarModo(j, "wander", env.now);
}

function encerrarSerio(j, now) {
  j.seriousUntil = 0;
  j.provoker = null;
  j.charging = false;
  j.isDashing = false;
  if (j.mode === "serious" || (j.mode === "crouch" && j.leapKind !== "rabbit")) mudarModo(j, "wander", now);
}

function tick(j, env) {
  const { now, dt, acoes } = env;
  if (j.zBiteCooldown > 0) j.zBiteCooldown -= dt;
  if (j.biteCooldown > 0) j.biteCooldown -= dt;
  if (j.atk > 0) j.atk = Math.max(0, j.atk - 0.09 * dt);

  let alvoP = null, distP2 = Infinity;
  const players = env.players;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.dead) continue;
    const dx = p.x - j.x, dy = p.y - j.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < distP2) { distP2 = d2; alvoP = p; }
  }
  const distP = alvoP ? Math.sqrt(distP2) : Infinity;

  // Fases de Furia por especie:
  // Pantera Negra: furia < 50% HP, ultra furia < 10% HP (sem nunca fugir)
  // Dente-de-Sabre: furia moderada < 18% HP
  // Onca Comum: sem furia automatica de combate (so protege filhote)
  if (!j.isBaby && !j.fleeing) {
    if (j.isBlackMiniBoss) {
      if ((j.mode === "serious" || j.mode === "chase") && j.hp < j.maxHp * 0.50) {
        ativarFuriaOnca(j, now, 12000);
      }
      j.furious = (j.furiousUntil || 0) > now || j.hp < j.maxHp * 0.50;
      const eraUltra = j.ultraFurious;
      j.ultraFurious = j.hp < j.maxHp * 0.10;
      if (j.ultraFurious) {
        j.furious = true;
        j.charging = true;
        j.fireAvoidUntil = 0;
        if (!eraUltra && !j._ultraRoared) {
          j._ultraRoared = true;
          j._furyRoarPending = true;
        }
      }
    } else if (j.isSabertooth) {
      if ((j.mode === "serious" || j.mode === "chase") && j.hp < j.maxHp * 0.18) {
        ativarFuriaOnca(j, now, 10000);
      }
      j.furious = (j.furiousUntil || 0) > now;
      j.ultraFurious = false;
    } else {
      j.furious = (j.furiousUntil || 0) > now;
      j.ultraFurious = false;
    }
  } else {
    j.furious = false;
    j.ultraFurious = false;
  }

  // Panico: Dente-de-Sabre foge com pico de adrenalina antes de mancar; Pantera nunca foge
  if (j.fleeing) {
    if (j.mode === "pin" && j.pinPid != null) acoes.soltarJogador(j.pinPid, j.angle);
    j.pinPid = null;
    j.inBush = false;
    j.shelterBush = null;
    j.furious = false;
    j.ultraFurious = false;
    j.furiousUntil = 0;
    j.mode = "flee";
    j.isDashing = false;
    j.seriousUntil = 0;
    j.provoker = null;
    const fatorFuga = (j.isSabertooth && (j.fleeAdrenalineUntil || 0) > now) ? 1.45 : 0.8;
    if (alvoP && distP < 900) {
      j.angle = atan(j.y - alvoP.y, j.x - alvoP.x);
      andar(j, j.angle, j.speed * fatorFuga, env);
    } else {
      vagar(j, env, fatorFuga);
    }
    return;
  }

  if (j.mode === "pin") return tickPin(j, env);
  if (j.mode === "pounce") return tickPulo(j, env);
  if (j.mode === "recover") {
    if (now >= j.modeUntil) voltar(j, env);
    return;
  }
  if (j.mode === "feed") {
    if (now >= j.modeUntil) mudarModo(j, "wander", now);
    return;
  }
  if (j.mode === "go_bush") return tickIrArbusto(j, env, alvoP, distP);
  if (j.mode === "bush_rest") return tickDescansoArbusto(j, env, alvoP, distP);
  if (j.mode === "deliver_food") return tickEntregarComida(j, env);

  if (!j.furious && j.fireAvoidUntil > now) {
    j.angle = j.fireAwayAng;
    const boost = j.fireDashUntil > now ? 1.75 : 1.0;
    andar(j, j.fireAwayAng, j.speed * boost, env);
    return;
  }
  if (!j.furious && env.fires && env.fires.length > 0) {
    let fogoPerto = null, mdF2 = Infinity;
    for (let fi = 0; fi < env.fires.length; fi++) {
      const f = env.fires[fi];
      const rF = f.r || 160;
      const dx = f.x - j.x, dy = f.y - j.y;
      if (Math.abs(dx) >= rF || Math.abs(dy) >= rF) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 < rF * rF && d2 < mdF2) { mdF2 = d2; fogoPerto = f; }
    }
    if (fogoPerto) {
      const perseguindo = (j.mode === "chase" || j.mode === "serious" || (j.mode === "crouch" && j.leapKind === "player"));
      if (perseguindo) {
        if (now >= (j.chaseFireCheckAt || 0)) {
          j.chaseFireCheckAt = now + 850;
          if (Math.random() < 0.18) {
            j.chasePid = null;
            j.prey = null;
            j.leapKind = null;
            j.seriousUntil = 0;
            j.provoker = null;
            j.charging = false;
            j.isDashing = false;
            j.fireIgnoreUntil = now + 4500;
            j.fireAvoidUntil = now + 2600;
            j.fireAwayAng = atan(j.y - fogoPerto.y, j.x - fogoPerto.x) + (Math.random() - 0.5) * 0.5;
            mudarModo(j, "wander", now);
            return;
          }
        }
      } else if (now >= (j.fireCheckAt || 0)) {
        j.fireCheckAt = now + 700;
        if (Math.random() < 0.78) {
          j.prey = null;
          j.leapKind = null;
          j.fireAvoidUntil = now + (fogoPerto.isLightning ? 3000 : 2200);
          if (fogoPerto.isLightning) j.fireDashUntil = now + 520;
          j.fireAwayAng = atan(j.y - fogoPerto.y, j.x - fogoPerto.x) + (Math.random() - 0.5) * 0.5;
          mudarModo(j, "wander", now);
          return;
        }
      }
    }
  }

  if (j.seriousUntil && now > j.seriousUntil) encerrarSerio(j, now);

  if (j.isBaby) {
    if (j.seriousUntil && alvoP && !alvoP.inCabin && distP < 300) {
      j.inBush = false;
      if (j.isBlackMiniBoss) {
        j.mode = "chase";
        j.angle = atan(alvoP.y - j.y, alvoP.x - j.x);
        if (distP > j.r + 10) andar(j, j.angle, j.speed * 1.12, env);
        if (distP <= j.r + (alvoP.r || 20) && j.biteCooldown <= 0) {
          j.biteCooldown = 50;
          j.atk = 1; j.paw *= -1;
          acoes.danoJogador(alvoP.id, 9, j.angle, { bleedMs: 1800, fromBlackMiniBoss: true });
        }
      } else {
        j.mode = "flee";
        j.angle = atan(j.y - alvoP.y, j.x - alvoP.x);
        andar(j, j.angle, j.speed * 0.9, env);
      }
      return;
    }
    const contatoMato = alvoP && !alvoP.inCabin && alvoP.hidden && distP <= j.r + (alvoP.r || 20) + 12;
    const abertoPerto = alvoP && !alvoP.inCabin && !alvoP.hidden && distP < 240;
    if (contatoMato || abertoPerto) {
      j.inBush = false;
      j.shelterBush = null;
      j.mode = j.isBlackMiniBoss ? "chase" : "alert";
      j.angle = atan(alvoP.y - j.y, alvoP.x - j.x);
      if (j.isBlackMiniBoss && distP > j.r + 10) andar(j, j.angle, j.speed * 1.05, env);
      if (distP <= j.r + (alvoP.r || 20) && j.biteCooldown <= 0) {
        j.biteCooldown = j.isBlackMiniBoss ? 52 : 65;
        j.atk = 1;
        j.paw *= -1;
        const danoBaby = Math.max(3, Math.round((j.isBlackMiniBoss ? 9 : 5) * fatorDanoGenes(j.genes)));
        acoes.danoJogador(alvoP.id, danoBaby, j.angle, j.isBlackMiniBoss ? { bleedMs: 1800, fromBlackMiniBoss: true } : null);
      }
      return;
    }
    const pais = env.jaguars || [];
    const pai = acharOncaViva(pais, j.motherId) || acharOncaViva(pais, j.fatherId);
    if (pai && pai.mode === "bush_rest") {
      const dp = hip(pai.x - j.x, pai.y - j.y);
      if (dp > 24) {
        j.inBush = false;
        j.mode = "wander";
        j.angle = atan(pai.y - j.y, pai.x - j.x);
        andar(j, j.angle, Math.min(j.speed, 3.4), env);
      } else {
        j.inBush = true;
        j.mode = "wander";
        if (j.hp < j.maxHp) j.hp = Math.min(j.maxHp, j.hp + 0.06 * dt);
      }
      return;
    }
    j.inBush = false;
    j.mode = "wander";
    if (pai) {
      const dp = hip(pai.x - j.x, pai.y - j.y);
      j.angle = atan(pai.y - j.y, pai.x - j.x);
      if (dp > 62) andar(j, j.angle, Math.min(j.speed, dp > 150 ? j.speed * 1.15 : 3.2), env);
    } else {
      vagar(j, env, 0.85);
    }
    return;
  }

  if (!j.seriousUntil && now >= (j.fireIgnoreUntil || 0) && alvoP && !alvoP.inCabin) {
    const alcMato = (j.furious || j.isBlackMiniBoss) ? 95 : (j.r + (alvoP.r || 20) + 12);
    const distAtaque = j.isBlackMiniBoss ? 370 : (j.isSabertooth ? 285 : 235);
    const distAlerta = j.isBlackMiniBoss ? 430 : (j.isSabertooth ? 360 : 310);
    const contatoMato = alvoP.hidden && distP <= alcMato;
    const abertoPerto = !alvoP.hidden && distP < distAtaque;
    if ((contatoMato || abertoPerto) && j.mode !== "chase" && j.mode !== "crouch" && j.mode !== "pounce" && j.mode !== "pin" && j.mode !== "recover") {
      if (j.isBlackMiniBoss) {
        provocarOnca(j, { kind: "player", id: alvoP.id }, now);
      } else {
        j.chasePid = alvoP.id;
        j.prey = null;
        j.leapKind = null;
        mudarModo(j, "chase", now);
      }
    } else if (alvoP.moving && j.mode === "wander") {
      if (alvoP.hidden && distP <= 185 && distP > alcMato) {
        j.angle = atan(alvoP.y - j.y, alvoP.x - j.x);
        andar(j, j.angle, j.speed * 0.65, env);
        return;
      }
      if (!alvoP.hidden && distP < distAlerta && distP >= distAtaque) {
        j.angle = atan(alvoP.y - j.y, alvoP.x - j.x);
        andar(j, j.angle, j.speed * 0.80, env);
        return;
      }
    }
  }

  if (j.mode === "chase") return tickPerseguir(j, env);
  if (j.mode === "crouch") return tickAgachar(j, env);
  if (j.mode === "finish") return tickFinalizar(j, env);
  if (j.mode === "serious") return tickSerio(j, env);

  const listaJ = env.jaguars || [];
  if (j.protectBabyId) {
    const bb = acharOncaViva(listaJ, j.protectBabyId, true);
    if (!bb) j.protectBabyId = null;
  }
  if (j.providerForId) {
    const mae = acharOncaViva(listaJ, j.providerForId);
    const bb = mae ? acharFilhoteDeMae(listaJ, mae.id) : null;
    if (!mae || !bb) j.providerForId = null;
  }

  if (j.protectBabyId && !j.isBaby && now >= (j.bushCooldownAt || 0) && env.acharArbusto) {
    const arb = env.acharArbusto(j.x, j.y, 520);
    if (arb && !arbustoOcupadoPorOutra(j, arb, listaJ)) {
      j.shelterBush = arb;
      mudarModo(j, "go_bush", now, 12000);
      return;
    }
  }

  if (j.isBlackMiniBoss && !j.isBaby && env.isDay === false && env.zombies && env.zombies.length > 0) {
    let zAlvo = null, mdZ2 = 230400;
    for (let zi = 0; zi < env.zombies.length; zi++) {
      const zb = env.zombies[zi];
      if (!zb.active || zb.type === "fire_boss" || zb.type === "blood") continue;
      const dxz = zb.x - j.x, dyz = zb.y - j.y;
      if (Math.abs(dxz) >= 480 || Math.abs(dyz) >= 480) continue;
      const dz2 = dxz * dxz + dyz * dyz;
      if (dz2 < mdZ2) { mdZ2 = dz2; zAlvo = zb; }
    }
    if (zAlvo) {
      provocarOnca(j, { kind: "zombie", ref: zAlvo }, now);
    }
  }

  const podePescarDia = (j.isSabertooth && now >= j.huntReadyAt) ||
    (j.isBlackMiniBoss && j.lastFishDay !== (env.dayCount || 1));
  if (!j.isBaby && env.fishes && podePescarDia) {
    const pertoLimite = j.x < 950 || j.x > 37050 || j.y < 950 || (env.noBiomaFrio && !env.noBiomaFrio(j.x, j.y));
    if (pertoLimite || Math.random() < 0.012 * dt) {
      let peixeAlvo = null, mdF = 260;
      for (let fi = 0; fi < env.fishes.length; fi++) {
        const f = env.fishes[fi];
        if (!f.alive || f.hookedBy) continue;
        const df = hip(f.x - j.x, f.y - j.y);
        if (df < mdF) { mdF = df; peixeAlvo = f; }
      }
      if (peixeAlvo) {
        j.angle = atan(peixeAlvo.y - j.y, peixeAlvo.x - j.x);
        if (mdF < j.r + (peixeAlvo.r || 13) + 18) {
          j.atk = 1; j.paw *= -1;
          if (acoes.matarPeixe) acoes.matarPeixe(peixeAlvo);
          if (acoes.curarOnca) acoes.curarOnca(j, 55);
          if (j.isBlackMiniBoss) j.lastFishDay = env.dayCount || 1;
          j.huntReadyAt = now + ONCA.COOLDOWN_CACA_MS;
          mudarModo(j, "feed", now, 1500);
        } else {
          andar(j, j.angle, j.speed * 0.9, env);
        }
        return;
      }
    }
  }

  const buscandoParaFamilia = Boolean(j.providerForId);
  if (buscandoParaFamilia || (now >= j.huntReadyAt && now >= (j.huntCheckAt || 0))) {
    const a = acharCoelho(j, env, (buscandoParaFamilia || j.isSabertooth) ? 620 : ONCA.VER_COELHO);
    if (a) {
      if (buscandoParaFamilia || Math.random() < 0.65) {
        j.prey = a;
        j.leapKind = "rabbit";
        if (a.crippled) mudarModo(j, "finish", now, 9000);
        else mudarModo(j, "crouch", now);
        return;
      } else {
        j.huntCheckAt = now + 7000;
      }
    }
  }
  if (!j.isBaby && !j.providerForId && !j.courtWith && now >= (j.bushCooldownAt || 0) && env.acharArbusto) {
    const chanceArb = (j.hp < j.maxHp * 0.85 ? 0.008 : 0.0022) * dt;
    if (Math.random() < chanceArb) {
      const arb = env.acharArbusto(j.x, j.y, 420);
      if (arb && !arbustoOcupadoPorOutra(j, arb, listaJ)) {
        j.shelterBush = arb;
        mudarModo(j, "go_bush", now, 10000);
        return;
      }
      j.bushCooldownAt = now + 6000;
    }
  }
  if (!j.fleeing && j.hp < j.maxHp) {
    j.hp = Math.min(j.maxHp, j.hp + 0.025 * dt);
  }
  vagar(j, env);
}

function tickIrArbusto(j, env, alvoP, distP) {
  const { now } = env;
  const arb = j.shelterBush;
  if (!arb || (env.arbustoVivo && !env.arbustoVivo(arb)) || now >= j.modeUntil || arbustoOcupadoPorOutra(j, arb, env.jaguars)) {
    j.bushCooldownAt = now + 8000;
    mudarModo(j, "wander", now);
    return;
  }
  if (alvoP && !alvoP.inCabin && !alvoP.hidden && distP < 260) {
    j.chasePid = alvoP.id;
    mudarModo(j, "chase", now);
    return;
  }
  const d = hip(arb.x - j.x, arb.y - j.y);
  if (d < 16) {
    j.x = arb.x; j.y = arb.y;
    j.inBush = true;
    mudarModo(j, "bush_rest", now, 12000 + Math.random() * 10000);
    return;
  }
  j.angle = atan(arb.y - j.y, arb.x - j.x);
  andar(j, j.angle, 2.7, env);
}

function tickDescansoArbusto(j, env, alvoP, distP) {
  const { now, dt, acoes } = env;
  const arb = j.shelterBush;
  if (!arb || (env.arbustoVivo && !env.arbustoVivo(arb))) {
    j.inBush = false;
    j.bushCooldownAt = now + 10000;
    mudarModo(j, "wander", now);
    return;
  }
  if (hip(arb.x - j.x, arb.y - j.y) > (arb.r || 40) + 18) {
    j.inBush = false;
    mudarModo(j, "go_bush", now, 8000);
    return;
  }
  j.inBush = true;

  if (j.hp < j.maxHp) {
    j.hp = Math.min(j.maxHp, j.hp + 0.08 * dt);
    if (j.hp >= j.maxHp * 0.25) { j.fleeing = false; j.panicChecked = false; }
  }

  if (alvoP && !alvoP.inCabin) {
    if (distP < 165 && (!alvoP.hidden || distP <= j.r + (alvoP.r || 20) + 12) &&
        (!env.caminhoLivre || env.caminhoLivre(j.x, j.y, alvoP.x, alvoP.y, j.r * 0.55))) {
      j.angle = atan(alvoP.y - j.y, alvoP.x - j.x);
      j.prey = null;
      j.preyId = alvoP.id;
      j.leapKind = "player";
      mudarModo(j, "crouch", now);
      j.armed = true;
      j.armedAt = now - Math.max(0, ONCA.AGACHAR_MS - 420);
      return;
    }
    if (distP < 225 && now >= (j.nextBushRoarAt || 0)) {
      j.nextBushRoarAt = now + 3500;
      j.angle = atan(alvoP.y - j.y, alvoP.x - j.x);
      if (acoes.rosnadoArbusto) acoes.rosnadoArbusto(j);
    }
  }

  if (!j.protectBabyId) {
    let coelhoPerto = null, mdC = 175, mdC2 = 30625;
    const rabbits = env.rabbits;
    for (let i = 0; i < rabbits.length; i++) {
      const a = rabbits[i];
      if (!a.alive || a.isInHole) continue;
      const dx = a.x - j.x, dy = a.y - j.y;
      if (Math.abs(dx) >= mdC || Math.abs(dy) >= mdC) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 < mdC2 && !env.emRio(a.x, a.y)) { mdC2 = d2; mdC = Math.sqrt(d2); coelhoPerto = a; }
    }
    if (coelhoPerto) {
      j.prey = coelhoPerto;
      j.leapKind = "rabbit";
      mudarModo(j, coelhoPerto.crippled ? "finish" : "crouch", now, coelhoPerto.crippled ? 9000 : 0);
      return;
    }
  }

  if (now >= j.modeUntil) {
    if (j.protectBabyId) {
      const bb = acharOncaViva(env.jaguars, j.protectBabyId, true);
      if (bb) { j.modeUntil = now + 12000; return; }
      j.protectBabyId = null;
    }
    j.bushCooldownAt = now + 18000;
    mudarModo(j, "wander", now);
  }
}

function tickEntregarComida(j, env) {
  const { now, acoes } = env;
  const listaJ = env.jaguars || [];
  const mae = acharOncaViva(listaJ, j.providerForId);
  const bb = mae ? acharFilhoteDeMae(listaJ, mae.id) : null;
  if (!mae || !bb || now >= j.modeUntil) {
    if (acoes.curarOnca) acoes.curarOnca(j, 75);
    j.carryingRabbit = false;
    j.providerForId = null;
    j.huntReadyAt = now + ONCA.COOLDOWN_CACA_MS;
    mudarModo(j, "feed", now, 1800);
    return;
  }
  const d = hip(mae.x - j.x, mae.y - j.y);
  j.angle = atan(mae.y - j.y, mae.x - j.x);
  if (d <= 52) {
    if (acoes.alimentarFamilia) acoes.alimentarFamilia(j, mae, bb);
    j.carryingRabbit = false;
    j.huntReadyAt = now + ONCA.COOLDOWN_CACA_MS;
    mudarModo(j, "feed", now, 1800);
    return;
  }
  andar(j, j.angle, 3.65, env);
}

function tickSerio(j, env) {
  const { now, dt } = env;
  const q = j.provoker;
  let alvo = null, kind = null;
  if (q && q.kind === "player") { alvo = acharJogadorVivo(env.players, q.id); kind = "player"; }
  else if (q && q.kind === "zombie") { alvo = (q.ref && q.ref.active) ? q.ref : null; kind = "zombie"; }
  if (!alvo) { encerrarSerio(j, now); return; }

  const d = hip(alvo.x - j.x, alvo.y - j.y);
  const ang = atan(alvo.y - j.y, alvo.x - j.x);
  rastrear(j, alvo, dt, now);
  j.angle = ang;

  const distContato = j.furious ? 95 : (j.r + (alvo.r || 20) + 12);

  if (kind === "player" && (alvo.inCabin || (alvo.hidden && d > distContato))) {
    j.seriousUntil = Math.min(j.seriousUntil, now + 1000);
    j.charging = false;
    j.isDashing = false;
    vagar(j, env, 0.7);
    return;
  }

  const alcPulo = j.isBlackMiniBoss ? 260 : (j.isSabertooth ? 245 : ONCA.ALCANCE_PULO_ALVO);
  const visaoLimpa = !env.caminhoLivre || env.caminhoLivre(j.x, j.y, alvo.x, alvo.y, j.r * 0.55);
  const podePular = d <= alcPulo && now >= j.nextPounceAt && visaoLimpa;
  if (kind === "zombie") {
    if (podePular) {
      j.prey = alvo; j.preyId = null; j.leapKind = "zombie";
      mudarModo(j, "crouch", now);
      return;
    }
    if (d > j.r + (alvo.r || 22) + 4) {
      andar(j, ang, j.speed, env);
    }
    return;
  } else {
    if (!j.charging && (j.furious || j.isBlackMiniBoss || d < 250 || now - j.seriousSince > ONCA.PACIENCIA_MS)) {
      j.charging = true;
    }
    if (podePular && !alvo.inCabin) {
      const chance = (j.furious || j.isBlackMiniBoss || condicaoFavoravel(alvo)) ? 1 : (j.charging ? 0.004 : 0.0008) * dt;
      if (Math.random() < chance) {
        j.prey = null; j.preyId = alvo.id; j.leapKind = "player";
        mudarModo(j, "crouch", now);
        return;
      }
    }
    if (j.charging) { investir(j, alvo, d, ang, env); return; }
  }

  if (Math.random() < 0.003 * dt) j.circleSide *= -1;
  if (d > 260) {
    andar(j, ang, j.speed * 0.96, env);
  } else {
    let a = ang + j.circleSide * PI / 2;
    if (d > 220) a = ang + j.circleSide * PI / 4;
    else if (d < 150) a = ang + j.circleSide * PI * 0.75;
    andar(j, a, 2.2, env);
  }
}

function tickPerseguir(j, env) {
  const { now, dt } = env;
  const alvo = acharJogadorVivo(env.players, j.chasePid);
  if (!alvo || alvo.inCabin) {
    j.chasePid = null;
    mudarModo(j, "wander", now);
    return;
  }
  const d = hip(alvo.x - j.x, alvo.y - j.y);
  const distContato = j.furious ? 95 : (j.r + (alvo.r || 20) + 12);
  if ((alvo.hidden && d > distContato) || d > 540) {
    j.chasePid = null;
    mudarModo(j, "wander", now);
    return;
  }
  const ang = atan(alvo.y - j.y, alvo.x - j.x);
  j.angle = ang;
  rastrear(j, alvo, dt, now);

  const alcPulo = j.isBlackMiniBoss ? 260 : (j.isSabertooth ? 245 : ONCA.ALCANCE_PULO_ALVO);
  if ((j.isSabertooth || j.isBlackMiniBoss) && d <= alcPulo && d > j.r + (alvo.r || 20) + 25 && now >= j.nextPounceAt &&
      (!env.caminhoLivre || env.caminhoLivre(j.x, j.y, alvo.x, alvo.y, j.r * 0.55))) {
    const chancePulo = (condicaoFavoravel(alvo) ? 0.045 : 0.009) * dt;
    if (Math.random() < chancePulo) {
      j.prey = null;
      j.preyId = alvo.id;
      j.leapKind = "player";
      mudarModo(j, "crouch", now);
      return;
    }
  }

  investir(j, alvo, d, ang, env);
}

function tickAgachar(j, env) {
  const { now, dt } = env;
  const kind = j.leapKind;
  const alvo = obterAlvo(j, env);
  const alcAgacharMato = j.furious ? 95 : (j.r + (alvo?.r || 20) + 12);
  if (!alvo || (kind === "player" && (alvo.inCabin || (alvo.hidden && hip(alvo.x - j.x, alvo.y - j.y) > alcAgacharMato)))) {
    voltar(j, env);
    return;
  }
  if (kind !== "rabbit" && env.caminhoLivre && !env.caminhoLivre(j.x, j.y, alvo.x, alvo.y, j.r * 0.55)) {
    j.nextPounceAt = now + 1500;
    voltar(j, env);
    return;
  }

  const d = hip(alvo.x - j.x, alvo.y - j.y);
  j.angle = atan(alvo.y - j.y, alvo.x - j.x);
  rastrear(j, alvo, dt, now);
  const alcance = kind === "rabbit" ? ONCA.ALCANCE_PULO_COELHO : (j.isBlackMiniBoss ? 260 : (j.isSabertooth ? 245 : ONCA.ALCANCE_PULO_ALVO));

  if (!j.armed) {
    if (d > alcance) {
      if (kind === "rabbit" && !alvo.run) {
        andar(j, j.angle, 1.35, env);
      } else if (kind === "player") {
        andar(j, j.angle, j.speed * 0.95, env);
      }
      const limite = kind === "rabbit" ? 6000 : 3000;
      if (now - j.modeSince > limite || (kind !== "rabbit" && d > alcance + 140)) {
        if (kind === "rabbit") j.huntReadyAt = now + 6000;
        else j.nextPounceAt = now + 3000;
        voltar(j, env);
      }
      return;
    }
    j.armed = true;
    j.armedAt = now;
  }
  const agacharMs = j.ultraFurious ? 440 : ((j.furious || j.isBlackMiniBoss) ? 540 : ONCA.AGACHAR_MS);
  if (now - j.armedAt >= agacharMs) iniciarPulo(j, alvo, kind, env);
}

function investir(j, alvo, d, ang, env) {
  const { now } = env;
  const dashInterval = j.ultraFurious ? 1200 : (j.furious ? (j.isSabertooth ? 1850 : 1650) : (j.isSabertooth ? 2300 : 2800));
  const dashDur = j.ultraFurious ? 420 : (j.furious ? 380 : (j.isSabertooth ? 350 : 320));
  if (now - (j.lastDash || 0) > dashInterval && !j.isDashing) {
    j.isDashing = true; j.lastDash = now; j.dashEndTime = now + dashDur;
  }
  if (j.isDashing && now > j.dashEndTime) j.isDashing = false;

  const contato = j.r + (alvo.r || 20);
  if (d > j.r + 10) {
    const dashMult = j.ultraFurious ? 1.62 : (j.furious ? (j.isSabertooth ? 1.54 : 1.56) : (j.isSabertooth ? 1.48 : 1.42));
    const angMove = env.desviar ? env.desviar(j, ang, d) : ang;
    andar(j, angMove, j.isDashing ? j.speed * dashMult : j.speed, env);
  }

  if (d <= contato && j.biteCooldown <= 0) {
    j.biteCooldown = j.ultraFurious ? 36 : (j.furious ? 46 : 52);
    j.isDashing = false;
    j.lastDash = now;
    j.atk = 1;
    j.paw *= -1;
    const danoBaseMordida = j.ultraFurious ? 20 : ((j.isBlackMiniBoss || j.isSabertooth) ? 15 : (j.furious ? 12 : 10));
    const danoMordida = Math.max(7, Math.round(danoBaseMordida * fatorDanoGenes(j.genes)));
    env.acoes.danoJogador(alvo.id, danoMordida, ang, (j.furious || j.isBlackMiniBoss) ? { bleedMs: j.ultraFurious ? 2800 : 2200, fromBlackMiniBoss: Boolean(j.isBlackMiniBoss) } : null);
  }
}

function iniciarPulo(j, alvo, kind, env) {
  let tx = alvo.x, ty = alvo.y;
  const durPulo = j.ultraFurious ? 16 : (j.furious ? 19 : ONCA.PULO_FRAMES);
  if (kind !== "rabbit") {
    const lead = durPulo * 0.65;
    tx += (j._vx || 0) * lead;
    ty += (j._vy || 0) * lead;
  }
  const puloMax = j.isBlackMiniBoss ? 275 : (j.isSabertooth ? 260 : ONCA.PULO_MAX);
  const dd = hip(tx - j.x, ty - j.y);
  if (dd > puloMax) {
    tx = j.x + (tx - j.x) / dd * puloMax;
    ty = j.y + (ty - j.y) / dd * puloMax;
  }
  j.leapFromX = j.x; j.leapFromY = j.y;
  j.leapToX = tx; j.leapToY = ty;
  j.leapT = 0;
  j.leapDur = durPulo;
  j.hitDone = false;
  j.angle = atan(ty - j.y, tx - j.x);
  mudarModo(j, "pounce", env.now);
}

function tickPulo(j, env) {
  const { now, dt } = env;
  j.leapT += dt;
  const k = Math.min(1, j.leapT / j.leapDur);
  const kind = j.leapKind;
  const alvo = obterAlvo(j, env);
  if (kind === "rabbit" && alvo) { j.leapToX = alvo.x; j.leapToY = alvo.y; }

  const e = 1 - (1 - k) * (1 - k);
  const nx = j.leapFromX + (j.leapToX - j.leapFromX) * e;
  const ny = j.leapFromY + (j.leapToY - j.leapFromY) * e;
  if (env.temObstaculo && env.temObstaculo(nx, ny, j.r * 0.72)) {
    j.nextPounceAt = now + ONCA.COOLDOWN_PULO_MS;
    if (kind === "rabbit") j.huntReadyAt = now + 5000;
    mudarModo(j, "recover", now, 700);
    return;
  }
  if (hip(nx - j.x, ny - j.y) > 0.5) j.angle = atan(ny - j.y, nx - j.x);
  j.x = nx;
  j.y = ny;
  j.lp = k;

  if (alvo && !j.hitDone) {
    const raio = j.r + (alvo.r || 20) + (kind === "player" ? (k >= 1 ? 6 : 3) : (k >= 1 ? 10 : 4));
    if (hip(alvo.x - j.x, alvo.y - j.y) < raio) { impacto(j, alvo, kind, env); return; }
  }
  if (k >= 1) {
    j.nextPounceAt = now + ONCA.COOLDOWN_PULO_MS;
    if (kind === "rabbit") j.huntReadyAt = now + 5000;
    mudarModo(j, "recover", now, 950);
  }
}

function impacto(j, alvo, kind, env) {
  const { now, acoes } = env;
  j.hitDone = true;
  j.atk = 1;
  j.paw *= -1;
  if (kind === "rabbit") {
    if (Math.random() < 0.08) {
      const danoRaspao = alvo.hp > 25 ? 15 : 0;
      if (danoRaspao > 0) acoes.danoCoelho(alvo, danoRaspao);
      const angFuga = atan(alvo.y - j.y, alvo.x - j.x);
      alvo.angle = angFuga;
      alvo.x += cos(angFuga) * 26;
      alvo.y += sin(angFuga) * 26;
      alvo.stamina = Math.max(alvo.stamina || 0, 85);
      alvo.isExhausted = false;
      alvo.run = true;
      j.chasePrey = alvo;
      j.huntReadyAt = now + 450;
      mudarModo(j, "recover", now, 450);
      return;
    }

    const multG = fatorDanoGenes(j.genes);
    acoes.danoCoelho(alvo, Math.round((j.isSabertooth ? 130 : ONCA.DANO_PULO_COELHO) * multG));
    if (alvo.alive) {
      alvo.crippled = true;
      j.prey = alvo;
      mudarModo(j, "finish", now, 9000);
    } else {
      const temFamilia = Boolean(j.providerForId && acharOncaViva(env.jaguars, j.providerForId));
      if (temFamilia) {
        j.carryingRabbit = true;
        mudarModo(j, "deliver_food", now, 25000);
      } else {
        if (acoes.curarOnca) acoes.curarOnca(j, 75);
        j.huntReadyAt = now + ONCA.COOLDOWN_CACA_MS;
        mudarModo(j, "feed", now, 1800);
      }
    }
  } else if (kind === "zombie") {
    const multG = fatorDanoGenes(j.genes);
    acoes.danoZumbi(alvo, Math.round((j.isBlackMiniBoss ? 95 : (j.isSabertooth ? 75 : ONCA.DANO_PULO_ZUMBI)) * multG));
    j.nextPounceAt = now + (j.isBlackMiniBoss ? 2500 : ONCA.COOLDOWN_PULO_MS);
    mudarModo(j, "recover", now, j.isBlackMiniBoss ? 280 : 500);
  } else {
    j.angle = atan(alvo.y - j.y, alvo.x - j.x);
    const multG = fatorDanoGenes(j.genes);
    const danoBasePulo = j.ultraFurious ? 23 : (j.isBlackMiniBoss ? 20 : (j.isSabertooth ? 16 : (j.furious ? 15 : ONCA.DANO_PULO_JOGADOR)));
    const danoPulo = Math.max(9, Math.round(danoBasePulo * multG));
    acoes.danoJogador(alvo.id, danoPulo, j.angle, {
      fromSaber: Boolean(j.isSabertooth || j.furious),
      bleedMs: (j.isSabertooth || j.isBlackMiniBoss || j.furious) ? 2800 : 1800,
      fromBlackMiniBoss: Boolean(j.isBlackMiniBoss)
    });
    acoes.prenderJogador(alvo.id, j, ONCA.PIN_MS);
    j.pinPid = alvo.id;
    j.pinUntil = now + ONCA.PIN_MS;
    j.pinBiteT = j.ultraFurious ? 18 : (j.furious ? 22 : ONCA.PIN_MORDIDA_FRAMES);
    mudarModo(j, "pin", now);
  }
}

function tickPin(j, env) {
  const { now, dt, acoes } = env;
  const p = acharJogadorVivo(env.players, j.pinPid);
  if (!p || now >= j.pinUntil) {
    if (p) acoes.soltarJogador(j.pinPid, j.angle, {
      fromSaber: Boolean(j.isSabertooth || j.furious),
      bleedMs: (j.isSabertooth || j.isBlackMiniBoss || j.furious) ? 5200 : 2600
    });
    j.pinPid = null;
    j.nextPounceAt = now + (j.ultraFurious ? 2800 : (j.furious ? 4200 : ONCA.COOLDOWN_PULO_MS));
    j.seriousUntil = Math.max(j.seriousUntil, now + 8000);
    j.seriousSince = now;
    j.charging = Boolean(j.furious || j.isBlackMiniBoss);
    mudarModo(j, "recover", now, j.furious ? 500 : 1200);
    return;
  }
  j.x = p.x - cos(j.angle) * 22;
  j.y = p.y - sin(j.angle) * 22;
  j.pinBiteT -= dt;
  if (j.pinBiteT <= 0) {
    j.pinBiteT = j.ultraFurious ? 24 : (j.furious ? 30 : ONCA.PIN_MORDIDA_FRAMES);
    j.atk = 1;
    j.paw *= -1;
    const danoBasePin = j.ultraFurious ? 7 : ((j.isSabertooth || j.isBlackMiniBoss || j.furious) ? 5 : ONCA.PIN_MORDIDA_DANO);
    const danoPin = Math.max(3, Math.round(danoBasePin * fatorDanoGenes(j.genes)));
    acoes.danoJogador(p.id, danoPin, undefined, j.isBlackMiniBoss ? { fromBlackMiniBoss: true } : null);
  }
}

function tickFinalizar(j, env) {
  const { now, acoes } = env;
  const a = j.prey;
  if (!a || !a.alive || now >= j.modeUntil) {
    j.huntReadyAt = now + 5000;
    mudarModo(j, "wander", now);
    return;
  }
  const d = hip(a.x - j.x, a.y - j.y);
  j.angle = atan(a.y - j.y, a.x - j.x);
  if (d < j.r + (a.r || 15) + 8) {
    acoes.matarCoelho(a);
    j.atk = 1;
    j.paw *= -1;
    const temFamilia = Boolean(j.providerForId && acharOncaViva(env.jaguars, j.providerForId));
    if (temFamilia) {
      j.carryingRabbit = true;
      mudarModo(j, "deliver_food", now, 25000);
    } else {
      if (acoes.curarOnca) acoes.curarOnca(j, 75);
      j.huntReadyAt = now + ONCA.COOLDOWN_CACA_MS;
      mudarModo(j, "feed", now, 1800);
    }
    return;
  }
  andar(j, j.angle, 2.6, env);
}