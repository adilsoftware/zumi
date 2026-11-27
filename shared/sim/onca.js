// 🐆 IA COMPARTILHADA DA ONÇA

export const ONCA = {
  NEUTRA: true,               // false = ataca se o jogador se aproximar fora dos arbustos (ou se provocada)
  VER_COELHO: 380,            // distância em que ela percebe um coelho
  ALCANCE_PULO_COELHO: 200,   // rasteja até esta distância e então pula
  ALCANCE_PULO_ALVO: 235,     // distância máxima para pular em jogador/zumbi
  PULO_MAX: 250,
  PULO_FRAMES: 22,            // duração do voo (~0,37s)
  AGACHAR_MS: 650,            // aviso visível antes do pulo (dá tempo de desviar)
  DANO_PULO_COELHO: 130,      // coelho tem 160: sobra pouco e ele quase não se mexe
  DANO_PULO_ZUMBI: 50,
  DANO_PULO_JOGADOR: 18,
  PIN_MS: 3200,               // quanto tempo ela segura o jogador
  PIN_MORDIDA_FRAMES: 28,     // intervalo entre mordidas enquanto segura
  PIN_MORDIDA_DANO: 6,
  SERIA_MS: 20000,            // quanto tempo fica "séria" depois de provocada
  PACIENCIA_MS: 8000,         // espera uma brecha (jogador cansado) antes de partir pra cima
  COOLDOWN_CACA_MS: 25000,    // pausa depois de comer um coelho
  COOLDOWN_PULO_MS: 9000      // pausa entre pulos em jogador/zumbi
};

const PI = Math.PI;
const hip = Math.hypot, atan = Math.atan2, cos = Math.cos, sin = Math.sin;

export function estadoInicialOnca() {
  return {
    mode: "wander",          // wander | crouch | pounce | recover | serious | pin | finish | feed | flee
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
    atk: 0, paw: 1, lp: 0,   // animação: golpe (1 -> 0), pata que ataca (+1/-1) e progresso do pulo
    fleeing: false, panicChecked: false,
    biteCooldown: 0, zBiteCooldown: 0
  };
}

// ---------- API pública ----------

// quem = { kind: "player", id } ou { kind: "zombie", ref: zumbi }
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
  if (j.mode === "wander" || j.mode === "chase" || j.mode === "alert" || j.mode === "finish" || j.mode === "feed" || (j.mode === "crouch" && j.leapKind === "rabbit")) {
    j.chasePid = null;
    mudarModo(j, "serious", now);
  }
}

// o jogador se debate: tira tempo da prisão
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
  } else if (j.mode === "serious" && j.provoker && j.provoker.kind === "player") {
    j.chasingPlayerId = j.provoker.id;
  } else if (j.mode === "chase") {
    j.chasingPlayerId = j.chasePid;
  } else {
    j.chasingPlayerId = null;
  }
}

// ---------- internos ----------

function mudarModo(j, modo, now, ms = 0) {
  j.mode = modo;
  j.modeSince = now;
  j.modeUntil = ms ? now + ms : 0;
  j.armed = false;
}

function andar(j, ang, vel, env) {
  const v = env.emRio(j.x, j.y) ? vel / 2 : vel;
  j.x += cos(ang) * v * env.dt;
  j.y += sin(ang) * v * env.dt;
}

function vagar(j, env, fator = 1) {
  j.timer -= env.dt / 60;
  if (!(j.timer > 0)) {
    j.angle = Math.random() * PI * 2;
    j.timer = 3 + Math.random() * 5;
  }
  andar(j, j.angle, 2.5 * fator, env);
}

// velocidade do alvo em px/frame (para mirar à frente do jogador que corre)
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

function acharCoelho(j, env) {
  let melhor = null, md = ONCA.VER_COELHO;
  for (const a of env.rabbits) {
    if (!a.alive || a.isInHole || env.emRio(a.x, a.y)) continue;
    const d = hip(a.x - j.x, a.y - j.y);
    if (d < md) { md = d; melhor = a; }
  }
  return melhor;
}

function obterAlvo(j, env) {
  if (j.leapKind === "player") return env.players.find(p => p.id === j.preyId && !p.dead) || null;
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

  let alvoP = null, distP = Infinity;
  for (const p of env.players) {
    if (p.dead) continue;
    const d = hip(p.x - j.x, p.y - j.y);
    if (d < distP) { distP = d; alvoP = p; }
  }

  // pânico (HP < 10%): larga qualquer presa e foge mancando, 20% mais devagar
  if (j.fleeing) {
    if (j.mode === "pin" && j.pinPid != null) acoes.soltarJogador(j.pinPid, j.angle);
    j.pinPid = null;
    j.mode = "flee";
    j.isDashing = false;
    j.seriousUntil = 0;
    j.provoker = null;
    if (alvoP && distP < 900) {
      j.angle = atan(j.y - alvoP.y, j.x - alvoP.x);
      andar(j, j.angle, j.speed * 0.8, env);
    } else {
      vagar(j, env, 0.8);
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

  if (j.seriousUntil && now > j.seriousUntil) encerrarSerio(j, now);
  // 🐆 Comportamento do FILHOTE DE ONÇA:
  // Acompanha os pais; se vê jogador, entra em posição de alerta sem atacar (só ataca se apanhar!)
  if (j.isBaby && !j.seriousUntil) {
    const contatoMato = alvoP && !alvoP.inCabin && alvoP.hidden && distP <= j.r + (alvoP.r || 20) + 12;
    const abertoPerto = alvoP && !alvoP.inCabin && !alvoP.hidden && distP < 240;
    if (contatoMato || abertoPerto) {
      j.mode = "alert";
      j.angle = atan(alvoP.y - j.y, alvoP.x - j.x);
      return;
    }
    j.mode = "wander";
    const pais = env.jaguars || [];
    const pai = pais.find(p => p.alive && p.id === j.motherId) || pais.find(p => p.alive && p.id === j.fatherId);
    if (pai) {
      const dp = hip(pai.x - j.x, pai.y - j.y);
      j.angle = atan(pai.y - j.y, pai.x - j.x);
      if (dp > 62) andar(j, j.angle, Math.min(j.speed, dp > 150 ? j.speed * 1.15 : 3.2), env);
    } else {
      vagar(j, env, 0.85);
    }
    return;
  }
  // Avanço territorial (SEM olhos vermelhos e SEM salto/bote): só corre atrás e morde se chegar perto demais
  if (!j.seriousUntil && alvoP && !alvoP.inCabin) {
    const contatoMato = alvoP.hidden && distP <= j.r + (alvoP.r || 20) + 12;
    const abertoPerto = !alvoP.hidden && distP < 360;
    if ((contatoMato || abertoPerto) && j.mode !== "chase" && j.mode !== "pounce" && j.mode !== "pin" && j.mode !== "recover") {
      j.chasePid = alvoP.id;
      j.prey = null;
      j.leapKind = null;
      mudarModo(j, "chase", now);
    }
  }

  if (j.mode === "chase") return tickPerseguir(j, env);
  if (j.mode === "crouch") return tickAgachar(j, env);
  if (j.mode === "finish") return tickFinalizar(j, env);
  if (j.mode === "serious") return tickSerio(j, env);

  // wander: passeia e tem chance balanceada (65%) de decidir caçar um coelho próximo
  if (now >= j.huntReadyAt && now >= (j.huntCheckAt || 0)) {
    const a = acharCoelho(j, env);
    if (a) {
      if (Math.random() < 0.65) {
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
  vagar(j, env);
}

function tickSerio(j, env) {
  const { now, dt } = env;
  const q = j.provoker;
  let alvo = null, kind = null;
  if (q && q.kind === "player") { alvo = env.players.find(p => p.id === q.id && !p.dead) || null; kind = "player"; }
  else if (q && q.kind === "zombie") { alvo = (q.ref && q.ref.active) ? q.ref : null; kind = "zombie"; }
  if (!alvo) { encerrarSerio(j, now); return; }

  const d = hip(alvo.x - j.x, alvo.y - j.y);
  const ang = atan(alvo.y - j.y, alvo.x - j.x);
  rastrear(j, alvo, dt, now);
  j.angle = ang;

  const distContato = j.r + (alvo.r || 20) + 12;

  // Jogador na cabana ou escondido no arbusto sem contato: ela perde o rastro
  if (kind === "player" && (alvo.inCabin || (alvo.hidden && d > distContato))) {
    j.seriousUntil = Math.min(j.seriousUntil, now + 1000);
    j.charging = false;
    j.isDashing = false;
    vagar(j, env, 0.7);
    return;
  }

  const podePular = d <= ONCA.ALCANCE_PULO_ALVO && now >= j.nextPounceAt;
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
    // Se o jogador se aproximou demais (fora dos arbustos), ativa perseguição feroz com dash
    if (!j.charging && (d < 250 || now - j.seriousSince > ONCA.PACIENCIA_MS)) {
      j.charging = true;
    }
    if (podePular && !alvo.inCabin) {
      const chance = condicaoFavoravel(alvo) ? 1 : (j.charging ? 0.004 : 0.0008) * dt;
      if (Math.random() < chance) {
        j.prey = null; j.preyId = alvo.id; j.leapKind = "player";
        mudarModo(j, "crouch", now);
        return;
      }
    }
    if (j.charging) { investir(j, alvo, d, ang, env); return; }
  }

  // cerco: aproxima e gira em volta esperando uma brecha
  if (Math.random() < 0.003 * dt) j.circleSide *= -1;
  if (d > 260) {
    andar(j, ang, j.speed * 0.85, env);
  } else {
    let a = ang + j.circleSide * PI / 2;
    if (d > 220) a = ang + j.circleSide * PI / 4;
    else if (d < 150) a = ang + j.circleSide * PI * 0.75;
    andar(j, a, 2.2, env);
  }
}
function tickPerseguir(j, env) {
  const { now, dt } = env;
  const alvo = env.players.find(p => p.id === j.chasePid && !p.dead);
  if (!alvo || alvo.inCabin) {
    j.chasePid = null;
    mudarModo(j, "wander", now);
    return;
  }
  const d = hip(alvo.x - j.x, alvo.y - j.y);
  const distContato = j.r + (alvo.r || 20) + 12;
  if ((alvo.hidden && d > distContato) || d > 480) {
    j.chasePid = null;
    mudarModo(j, "wander", now);
    return;
  }
  const ang = atan(alvo.y - j.y, alvo.x - j.x);
  j.angle = ang;
  rastrear(j, alvo, dt, now);
  investir(j, alvo, d, ang, env);
}
function tickAgachar(j, env) {
  const { now, dt } = env;
  const kind = j.leapKind;
  const alvo = obterAlvo(j, env);
  if (!alvo || (kind === "player" && (alvo.inCabin || (alvo.hidden && hip(alvo.x - j.x, alvo.y - j.y) > j.r + (alvo.r || 20) + 12)))) {
    voltar(j, env);
    return;
  }

  const d = hip(alvo.x - j.x, alvo.y - j.y);
  j.angle = atan(alvo.y - j.y, alvo.x - j.x);
  rastrear(j, alvo, dt, now);
  const alcance = kind === "rabbit" ? ONCA.ALCANCE_PULO_COELHO : ONCA.ALCANCE_PULO_ALVO;

  if (!j.armed) {
    if (d > alcance) {
      // Se for coelho ainda não assustado/sem fugir ou presa que não a detectou, fica imóvel na tocaia;
      // só rasteja se a distância estiver no limite de alcance da caça
      const presaFugindo = (kind === "rabbit" && alvo.run) || (kind === "player" && j.charging);
      if (kind === "rabbit" && !presaFugindo) {
        andar(j, j.angle, 1.35, env);
      }
      const limite = kind === "rabbit" ? 6000 : 3500;
      if (now - j.modeSince > limite || (kind !== "rabbit" && d > alcance + 140)) {
        if (kind === "rabbit") j.huntReadyAt = now + 6000;
        else j.nextPounceAt = now + 3000;
        voltar(j, env);
      }
      return;
    }
    // Em posição baixa (tocaiando) imóvel até concluir o tempo de preparo do bote
    j.armed = true;
    j.armedAt = now;
  }
  if (now - j.armedAt >= ONCA.AGACHAR_MS) iniciarPulo(j, alvo, kind, env);
}

// perdeu a paciência: corre e morde (dash a cada 2s), como antes
function investir(j, alvo, d, ang, env) {
  const { now } = env;
  if (now - (j.lastDash || 0) > 2000 && !j.isDashing) {
    j.isDashing = true; j.lastDash = now; j.dashEndTime = now + 400;
  }
  if (j.isDashing && now > j.dashEndTime) j.isDashing = false;
  if (d > j.r + 18) andar(j, ang, j.isDashing ? j.speed * 1.8 : j.speed, env);
  if (d < j.r + (alvo.r || 20) + 2 && j.biteCooldown <= 0) {
    j.biteCooldown = 45;
    j.isDashing = false;
    j.lastDash = now;
    j.atk = 1;
    j.paw *= -1;
    env.acoes.danoJogador(alvo.id, 12, ang);
  }
}

function iniciarPulo(j, alvo, kind, env) {
  let tx = alvo.x, ty = alvo.y;
  if (kind !== "rabbit") {
    // mira à frente de quem está correndo: quem muda de direção em cima da hora escapa
    const lead = ONCA.PULO_FRAMES * 0.8;
    tx += (j._vx || 0) * lead;
    ty += (j._vy || 0) * lead;
  }
  const dd = hip(tx - j.x, ty - j.y);
  if (dd > ONCA.PULO_MAX) {
    tx = j.x + (tx - j.x) / dd * ONCA.PULO_MAX;
    ty = j.y + (ty - j.y) / dd * ONCA.PULO_MAX;
  }
  j.leapFromX = j.x; j.leapFromY = j.y;
  j.leapToX = tx; j.leapToY = ty;
  j.leapT = 0;
  j.leapDur = ONCA.PULO_FRAMES;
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
  if (kind === "rabbit" && alvo) { j.leapToX = alvo.x; j.leapToY = alvo.y; } // coelho: o pulo persegue

  const e = 1 - (1 - k) * (1 - k);
  const nx = j.leapFromX + (j.leapToX - j.leapFromX) * e;
  const ny = j.leapFromY + (j.leapToY - j.leapFromY) * e;
  if (hip(nx - j.x, ny - j.y) > 0.5) j.angle = atan(ny - j.y, nx - j.x);
  j.x = nx;
  j.y = ny;
  j.lp = k;

  if (alvo && !j.hitDone) {
    const raio = j.r + (alvo.r || 20) + (k >= 1 ? 26 : 8);
    if (hip(alvo.x - j.x, alvo.y - j.y) < raio) { impacto(j, alvo, kind, env); return; }
  }
  if (k >= 1) {
    // aterrissou sem acertar: fica zonza um instante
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
    // 5% de chance do coelho escapar do bote sem morrer nem ficar aleijado, continuando a fuga
    if (Math.random() < 0.05) {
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

    acoes.danoCoelho(alvo, ONCA.DANO_PULO_COELHO);
    if (alvo.alive) {
      alvo.crippled = true; // quase não se mexe
      j.prey = alvo;
      mudarModo(j, "finish", now, 9000);
    } else {
      j.huntReadyAt = now + ONCA.COOLDOWN_CACA_MS;
      mudarModo(j, "feed", now, 1800);
    }
  } else if (kind === "zombie") {
    acoes.danoZumbi(alvo, ONCA.DANO_PULO_ZUMBI);
    j.nextPounceAt = now + ONCA.COOLDOWN_PULO_MS;
    mudarModo(j, "recover", now, 500);
  } else {
    j.angle = atan(alvo.y - j.y, alvo.x - j.x);
    acoes.danoJogador(alvo.id, ONCA.DANO_PULO_JOGADOR);
    acoes.prenderJogador(alvo.id, j, ONCA.PIN_MS);
    j.pinPid = alvo.id;
    j.pinUntil = now + ONCA.PIN_MS;
    j.pinBiteT = ONCA.PIN_MORDIDA_FRAMES;
    mudarModo(j, "pin", now);
  }
}

function tickPin(j, env) {
  const { now, dt, acoes } = env;
  const p = env.players.find(q => q.id === j.pinPid && !q.dead);
  if (!p || now >= j.pinUntil) {
    if (p) acoes.soltarJogador(j.pinPid, j.angle);
    j.pinPid = null;
    j.nextPounceAt = now + ONCA.COOLDOWN_PULO_MS;
    j.seriousUntil = Math.max(j.seriousUntil, now + 8000); // continua de olho em quem escapou
    j.seriousSince = now;
    j.charging = false;
    mudarModo(j, "recover", now, 1200);
    return;
  }
  j.x = p.x - cos(j.angle) * 22;
  j.y = p.y - sin(j.angle) * 22;
  j.pinBiteT -= dt;
  if (j.pinBiteT <= 0) {
    j.pinBiteT = ONCA.PIN_MORDIDA_FRAMES;
    j.atk = 1;
    j.paw *= -1;
    acoes.danoJogador(p.id, ONCA.PIN_MORDIDA_DANO);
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
    j.huntReadyAt = now + ONCA.COOLDOWN_CACA_MS;
    mudarModo(j, "feed", now, 1800);
    return;
  }
  andar(j, j.angle, 2.6, env);
}
