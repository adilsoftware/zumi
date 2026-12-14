// 🐦 PÁSSAROS: criação, ninhos, crescimento, reprodução e IA — extraído de worldSim.js
import { MAP } from "../constants.js";
import { gridNearby } from "../grid.js";
import { RACAS_PASSARO, sortearGenes, herdarGenes } from "./genetica.js";
import { resolverColisoesGrupo } from "./colisoes.js";

export const MAX_BIRDS = 320;
const TEMPO_CRESCIMENTO_PASSARO_MS = 90000; // 1 min 30s

function acharPaiPassaro(birds, motherId, fatherId) {
    for (let i = 0; i < birds.length; i++) {
        const o = birds[i];
        if (o.active && (o.id === motherId || o.id === fatherId)) return o;
    }
    return null;
}

export function criarPassarosSim(ctx) {
    const { sim, emit, isInRiver, inMountain } = ctx;

    function criarPassaro(opts = {}) {
        const genes = opts.genes || sortearGenes(RACAS_PASSARO);
        const isBaby = Boolean(opts.isBaby);
        let x = opts.x, y = opts.y;
        if (x === undefined || y === undefined) {
            x = Math.random() * MAP; y = Math.random() * MAP;
            for (let t = 0; t < 30 && inMountain(x, y, 10); t++) { x = Math.random() * MAP; y = Math.random() * MAP; }
        }
        const now = opts.now || Date.now();
        const velRaca = genes.f1 === 3 ? 2.45 : (genes.f1 === 0 ? 1.95 : (genes.f1 === 1 ? 1.75 : 1.45));
        const rBase = genes.f1 === 3 ? 7 : 10;
        const hpAdulto = genes.f1 === 3 ? 10 : Math.round(13 + (genes.sz || 1) * 5); // varia por raça e porte
        const hpBase = isBaby ? Math.max(6, Math.round(hpAdulto * 0.55)) : hpAdulto;
        const maxSpeedB = velRaca + Math.random() * 0.35;
        const maxStamB = Number(Math.max(3.8, Math.min(10.5, (3.8 + (hpAdulto / 20) * 3.8 + (2.4 - velRaca) * 1.1) * (0.85 + Math.random() * 0.30))).toFixed(2));
        const stamDrainB = Number((0.95 + (maxSpeedB / 1.9) * 0.55 + (Math.random() - 0.5) * 0.20).toFixed(2));
        sim.birds.push({
            id: "b_" + (sim.nextEntityId++),
            x, y,
            r: isBaby ? Math.round(rBase * 0.7) : rBase,
            hp: hpBase,
            maxHp: hpBase,
            adultMaxHp: hpAdulto,
            maxSpeed: maxSpeedB, speed: velRaca,
            angle: Math.random() * Math.PI * 2,
            timer: Math.random() * 10,
            stamina: maxStamB,
            maxStamina: maxStamB,
            staminaDrain: stamDrainB,
            exhausted: false,
            groundedUntil: 0,
            resting: false, restTimer: 0, treeTarget: null, active: true,
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            genes,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_PASSARO_MS : 0,
            nestId: opts.nestId || null,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 20000, courtWith: null, courtSec: 0
        });
    }

    function acharFloresPerto(x, y, maxR = 480) {
        const cx0 = Math.floor((x - maxR) / 500), cx1 = Math.floor((x + maxR) / 500);
        const cy0 = Math.floor((y - maxR) / 500), cy1 = Math.floor((y + maxR) / 500);
        const cands = [];
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cy = cy0; cy <= cy1; cy++) {
                const cell = sim.flowerGrid.get(`${cx},${cy}`);
                if (!cell) continue;
                for (let i = 0; i < cell.length; i++) {
                    const fl = cell[i];
                    if (Math.abs(fl.x - x) < maxR && Math.abs(fl.y - y) < maxR) cands.push(fl);
                }
            }
        }
        return cands;
    }

    function acharLocalNinho(x, y) {
        // ~96% das vezes em cima de uma árvore/palmeira (busca em área ampla da obsGrid)
        if (Math.random() < 0.96) {
            let melhorArv = null, md = 750;
            const cx0 = Math.floor(x / 250), cy0 = Math.floor(y / 250);
            for (let ix = -2; ix <= 2; ix++) {
                for (let iy = -2; iy <= 2; iy++) {
                    const cel = sim.obsGrid.get(`${cx0 + ix},${cy0 + iy}`);
                    if (!cel) continue;
                    for (let k = 0; k < cel.length; k++) {
                        const obs = cel[k];
                        if (obs._moved || (obs.type !== "tree" && obs.type !== "palm") || sim.destroyedResources[obs.mapIdx]) continue;
                        const d = Math.hypot(obs.x - x, obs.y - y);
                        if (d < md && !sim.nests.some(n => Math.hypot(n.x - obs.x, n.y - obs.y) < 140)) {
                            md = d; melhorArv = obs;
                        }
                    }
                }
            }
            if (melhorArv) {
                const ang = Math.random() * Math.PI * 2;
                const off = Math.random() * ((melhorArv.origR || 35) * 0.45);
                return { x: Math.round(melhorArv.x + Math.cos(ang) * off), y: Math.round(melhorArv.y + Math.sin(ang) * off), onTree: true };
            }
        }
        // Bem raro no chão (só se não houver árvore perto)
        if (Math.random() >= 0.08) return null;
        for (let t = 0; t < 12; t++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 40 + t * 25;
            const nx = Math.max(100, Math.min(MAP - 100, x + Math.cos(ang) * dist));
            const ny = Math.max(100, Math.min(MAP - 100, y + Math.sin(ang) * dist));
            if (isInRiver(nx, ny) || inMountain(nx, ny, 50)) continue;
            if (sim.nests.some(n => Math.hypot(n.x - nx, n.y - ny) < 180)) continue;
            return { x: Math.round(nx), y: Math.round(ny), onTree: false };
        }
        return null;
    }

    // Regeneração passiva (chamado 1x por segundo). O crescimento do filhote acontece no tick.
    function crescer(now) {
        for (const b of sim.birds) {
            if (!b.active || b.hp >= b.maxHp) continue;
            if (b.resting) b.hp = Math.min(b.maxHp, b.hp + 0.8);
            else if (b.hoverUntil > now) b.hp = Math.min(b.maxHp, b.hp + 1.2);
        }
    }

    // Namoro: casais constroem ninho com ovos (chamado 1x por segundo)
    function reproduzir(now, processarNamoro) {
        // 🐦 Pássaros (10s perto -> constroem Ninho com 1 a 2 ovos)
        processarNamoro(
            sim.birds, MAX_BIRDS, 140, 120000, 0.75,
            (b) => b.active && !b.isBaby,
            (mae, pai) => {
                if (sim.nests.length >= 55) return;
                const posN = acharLocalNinho(mae.x, mae.y);
                if (!posN) return;
                const ninho = {
                    motherGenes: mae.genes,
                    fatherGenes: pai.genes,
                    id: "n_" + (sim.nextEntityId++),
                    x: posN.x, y: posN.y, r: 16,
                    onTree: Boolean(posN.onTree),
                    eggs: Math.random() < 0.60 ? 2 : 1,
                    hatched: false,
                    hatchAt: now + 50000, // 50s de incubação
                    expireAt: 0,
                    hp: 40, maxHp: 40,
                    motherId: mae.id, fatherId: pai.id
                };
                sim.nests.push(ninho);
                emit("nest-added", { ...ninho });
            }
        );
    }

    // Incubação dos ovos e vida útil do ninho (chamado 1x por segundo)
    function tickNinhos(now) {
        // 🪺 Incubação dos ovos e vida útil do ninho
        for (let i = sim.nests.length - 1; i >= 0; i--) {
            const n = sim.nests[i];
            if (!n.hatched && now >= n.hatchAt) {
                n.hatched = true;
                const qtdOvos = n.eggs || 1;
                n.eggs = 0;
                n.expireAt = now + 105000; // fica de base enquanto os filhotes crescem
                for (let k = 0; k < qtdOvos && sim.birds.length < MAX_BIRDS; k++) {
                    criarPassaro({
                        genes: (n.motherGenes || n.fatherGenes) ? herdarGenes(n.motherGenes, n.fatherGenes, RACAS_PASSARO) : sortearGenes(RACAS_PASSARO),
                        isBaby: true,
                        x: n.x + (Math.random() - 0.5) * 14,
                        y: n.y + (Math.random() - 0.5) * 14,
                        nestId: n.id, motherId: n.motherId, fatherId: n.fatherId, now
                    });
                }
                emit("nest-updated", { id: n.id, eggs: 0, hatched: true, hp: n.hp, maxHp: n.maxHp });
            } else if (n.hatched && n.expireAt > 0 && now >= n.expireAt) {
                sim.nests.splice(i, 1);
                emit("nest-destroyed", { id: n.id, x: n.x, y: n.y });
            }
        }
    }

    // IA por tick (env: now, dt, vivos, empurrarDeObstaculos)
    function tick(env) {
        const { now, dt, vivos, empurrarDeObstaculos } = env;
      // 🐦 PÁSSAROS (bando, decolagem em cadeia, pouso fora da água, defesa de ninho, flores e colisões)
const dtS = 0.016 * dt;

const nestByBird = sim.nests.length ? new Map() : null;
const nestById = sim.nests.length ? new Map() : null;
if (nestByBird) {
  for (let ni = 0; ni < sim.nests.length; ni++) {
    const n = sim.nests[ni];
    nestById.set(n.id, n);
    if (!n.hatched) {
      if (n.motherId) nestByBird.set(n.motherId, n);
      if (n.fatherId) nestByBird.set(n.fatherId, n);
    }
  }
}
for (let bi = 0; bi < sim.birds.length; bi++) {
  const b = sim.birds[bi];
  if (!b.active) continue;

  // 1. Crescimento do filhote
  if (b.isBaby && now >= b.growAt) {
    b.isBaby = false;
    b.r = b.genes?.f1 === 3 ? 7 : 10;
    b.maxHp = b.adultMaxHp || 16;
    b.hp = b.maxHp;
    b.nestId = null;
  }

  // Busca entidade viva mais próxima (se estiver escondido no arbusto, ~85% dos pássaros não percebem salvo muito perto)
  let dPSq = Infinity, pP = null;
  for (let i = 0; i < vivos.length; i++) {
    const [pid, p] = vivos[i];
    const dx = p.x - b.x, dy = p.y - b.y;
    const d2Sq = dx * dx + dy * dy;
    if (p.hidden && !p.inCabin && d2Sq >= 65 * 65) {
      const chaveMato = pid + ":" + (p.bushSession || 0);
      if (b.bushKey !== chaveMato) {
        b.bushKey = chaveMato;
        b.bushIgnora = Math.random() < 0.85;
      }
      if (b.bushIgnora) continue;
    } else if (!p.hidden) {
      b.bushKey = null; b.bushIgnora = false;
    }
    if (d2Sq < dPSq) { dPSq = d2Sq; pP = p; }
  }
  const dP = dPSq < Infinity ? Math.sqrt(dPSq) : Infinity;

  // 2. Comportamento de Filhote
  if (b.isBaby) {
    const ninho = (b.nestId && nestById) ? (nestById.get(b.nestId) || null) : null;
    if (b.nestId && !ninho) b.nestId = null;
    const pai = ninho ? null : acharPaiPassaro(sim.birds, b.motherId, b.fatherId);
    const ancora = ninho || pai;
    if (ancora) {
      const da = Math.hypot(ancora.x - b.x, ancora.y - b.y);
      if (b.resting) {
        b.speed = 0;
        b.restTimer += dtS;
        if (dP < 150 || da > 40 || b.restTimer >= 1.8 || isInRiver(b.x, b.y)) {
          b.resting = false;
          b.restTimer = 0;
        }
      } else if (da > 55) {
        b.angle = Math.atan2(ancora.y - b.y, ancora.x - b.x);
        b.speed = 1.6;
      } else if (dP < 150) {
        b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
        b.speed = 1.9;
      } else {
        b.timer -= dtS;
        if (b.timer <= 0) {
          b.angle = Math.random() * Math.PI * 2;
          b.timer = 1.5 + Math.random() * 2.5;
        }
        b.speed = da > 22 ? 0.7 : 0.3;
        if (da < 16 && !isInRiver(b.x, b.y) && Math.random() < 0.006 * dt) {
          b.resting = true;
          b.restTimer = 0;
        }
      }
      if (!b.resting) {
        b.x += Math.cos(b.angle) * b.speed * dt;
        b.y += Math.sin(b.angle) * b.speed * dt;
      }
      continue;
    }
  }

  // 3. Comportamento de Adulto (só cansa quando perseguido; descansa em cima de árvores; anda um pouco devagar e voa se ameaçado)
  const meuNinho = (!b.isBaby && nestByBird) ? (nestByBird.get(b.id) || null) : null;
  const maxStam = b.maxStamina || 10;

  if (dP < 1000) {
    let zPerto = false;
    if (dP >= 230) {
      for (let zi = 0; zi < sim.zombies.length; zi++) {
        const z = sim.zombies[zi];
        if (z.active && Math.abs(z.x - b.x) < 95 && Math.abs(z.y - b.y) < 95 && Math.hypot(z.x - b.x, z.y - b.y) < 95) { zPerto = true; break; }
      }
    }
    let jPerto = false;
    if (dP >= 230 && !zPerto) {
      for (let ji = 0; ji < sim.jaguars.length; ji++) {
        const j = sim.jaguars[ji];
        if (j.alive && Math.abs(j.x - b.x) < 120 && Math.abs(j.y - b.y) < 120 && Math.hypot(j.x - b.x, j.y - b.y) < 120) { jPerto = true; break; }
      }
    }
    const ameaca = dP < 230 || zPerto || jPerto;

    if (b.resting) {
      b.hovering = false;
      b.restTimer += dtS;
      const derrubado = Boolean(b.groundedUntil && now < b.groundedUntil);
      b.stamina = Math.min(maxStam, b.stamina + (derrubado ? 0.35 : 1.05) * dtS);

      // Anda um pouco e devagar apenas no chão/copa, e nunca na água
      if (b.walkTimer === undefined) b.walkTimer = 1 + Math.random() * 2;
      b.walkTimer -= dtS;
      if (b.walkTimer <= 0) {
        b.walkTimer = 1.2 + Math.random() * 2;
        b.isWalking = Math.random() < 0.45;
        if (b.isWalking) b.angle += (Math.random() - 0.5) * 1.4;
      }
      if (b.isWalking && !b.onTree && !derrubado && !b.exhausted) {
        b.speed = 0.30;
        b.x += Math.cos(b.angle) * b.speed * dt;
        b.y += Math.sin(b.angle) * b.speed * dt;
        empurrarDeObstaculos(b, b.r);
      } else {
        b.speed = 0;
      }

      const recuperouFolego = !derrubado && (!b.exhausted || (b.restTimer >= 2.2 && b.stamina >= maxStam * 0.48));
      const deveDecolar = isInRiver(b.x, b.y) || (recuperouFolego && (ameaca || (b.restTimer >= 5.0 && b.stamina >= maxStam * 0.7)));
      if (deveDecolar) {
        b.resting = false;
        b.onTree = false;
        b.exhausted = false;
        b.restTimer = 0;
        b.treeTarget = null;
        if (ameaca && pP && dP < 230) {
          b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
          for (let k = 0; k < sim.birds.length; k++) {
            const o = sim.birds[k];
            if (o !== b && o.active && o.resting && !o.exhausted && !(o.groundedUntil && now < o.groundedUntil) && Math.abs(o.x - b.x) < 140 && Math.hypot(o.x - b.x, o.y - b.y) < 140) {
              o.resting = false; o.onTree = false; o.restTimer = 0; o.treeTarget = null;
              o.angle = b.angle + (Math.random() - 0.5) * 0.5;
            }
          }
        }
      }
    } else {
      const intrusoNinho = meuNinho && pP && Math.hypot(pP.x - meuNinho.x, pP.y - meuNinho.y) < 110;
      let fugindoAgora = false;

      if (intrusoNinho && dP > 36) {
        b.hovering = false; b.flowerTarget = null; b.treeTarget = null;
        b.angle = Math.atan2(pP.y - b.y, pP.x - b.x) + 0.55;
        b.speed = b.maxSpeed * 2.3;
      } else if (ameaca) {
        fugindoAgora = true;
        b.hovering = false; b.flowerTarget = null; b.treeTarget = null;
        if (pP && dP < 230) b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
        const exausto = b.stamina <= 0.1;
        b.speed = b.maxSpeed * (exausto ? 1.15 : 2.75);
        b.stamina = Math.max(0, b.stamina - (b.staminaDrain || 1.25) * dtS);
        // Se cansou durante a fuga, pousa no chão para tomar fôlego!
        if (exausto && !isInRiver(b.x, b.y) && !inMountain(b.x, b.y, 10)) {
          b.resting = true;
          b.onTree = false;
          b.exhausted = true;
          b.restTimer = 0;
          b.speed = 0;
        }
      } else if (b.treeTarget) {
        b.hovering = false;
        if (sim.destroyedResources[b.treeTarget.mapIdx]) {
          b.treeTarget = null;
        } else {
          const dtT = Math.hypot(b.treeTarget.x - b.x, b.treeTarget.y - b.y);
          if (dtT < 16) {
            b.resting = true; b.onTree = true; b.restTimer = 0; b.treeTarget = null; b.speed = 0;
          } else {
            b.angle = Math.atan2(b.treeTarget.y - b.y, b.treeTarget.x - b.x);
            b.speed = b.maxSpeed * 1.1;
          }
        }
      } else if (meuNinho && Math.hypot(meuNinho.x - b.x, meuNinho.y - b.y) > 120) {
        b.hovering = false; b.flowerTarget = null;
        b.angle = Math.atan2(meuNinho.y - b.y, meuNinho.x - b.x);
        b.speed = b.maxSpeed * 0.9;
      } else if (b.beeTarget) {
        b.hovering = false;
        const bee = b.beeTarget;
        if (!bee.active || bee.state === "inside") {
          b.beeTarget = null;
        } else {
          const db = Math.hypot(bee.x - b.x, bee.y - b.y);
          if (db < b.r + 9) {
            bee.active = false;
            b.beeTarget = null;
            b.hp = Math.min(b.maxHp, b.hp + 5);
            b.speed = b.maxSpeed * 0.7;
          } else if (db > 360) {
            b.beeTarget = null;
          } else {
            b.angle = Math.atan2(bee.y - b.y, bee.x - b.x);
            b.speed = b.maxSpeed * 1.35;
          }
        }
      } else if (b.hoverUntil > now) {
        b.speed = 0.25; b.hovering = true;
        if (b.flowerTarget) b.angle = Math.atan2(b.flowerTarget.y - b.y, b.flowerTarget.x - b.x);
      } else if (b.flowerTarget) {
        b.hovering = false;
        if (b.flowerTarget.dead || b.flowerTarget.burning) {
          b.flowerTarget = null;
        } else {
        const df = Math.hypot(b.flowerTarget.x - b.x, b.flowerTarget.y - b.y);
        if (df < 14) {
          b.hoverUntil = now + (b.genes?.f1 === 3 ? 2500 + Math.random() * 2500 : 1400 + Math.random() * 1400);
          b.hp = Math.min(b.maxHp, b.hp + 1.5);
          b.flowerTarget = null; b.speed = 0.25; b.hovering = true;
        } else {
          b.angle = Math.atan2(b.flowerTarget.y - b.y, b.flowerTarget.x - b.x);
          b.speed = b.maxSpeed * (b.genes?.f1 === 3 ? 1.15 : 0.8);
        }
        }
      } else {
        b.hovering = false;
        // Sem ameaça: recupera fôlego voando; caça abelha se machucado ou com chance baixa, visita flores ou descansa em árvore
        b.stamina = Math.min(maxStam, b.stamina + 0.35 * dtS);
        const chanceAbelha = b.genes?.f1 === 3 ? 0 : (b.hp < b.maxHp ? 0.04 * dt : 0.005 * dt);
        if (chanceAbelha > 0 && Math.random() < chanceAbelha) {
          for (let bi = 0; bi < sim.bees.length; bi++) {
            const bee = sim.bees[bi];
            if (bee.active && bee.state !== "inside" && Math.hypot(bee.x - b.x, bee.y - b.y) < 220) {
              b.beeTarget = bee; break;
            }
          }
        }
        const chanceFlor = (b.genes?.f1 === 3) ? 0.045 * dt : ((b.hp < b.maxHp || b.genes?.f1 === 0 || b.genes?.f1 === 1) ? 0.012 * dt : 0);
        if (!b.beeTarget && chanceFlor > 0 && Math.random() < chanceFlor) {
          const flPerto = acharFloresPerto(b.x, b.y, 480);
          const arbPerto = gridNearby(sim.bushGrid, b.x, b.y).filter(ab => !ab.dead && !ab.burning && ab.variante === "flowered" && Math.abs(ab.x - b.x) < 480 && Math.abs(ab.y - b.y) < 480);
          const usarArb = arbPerto.length > 0 && (flPerto.length === 0 || Math.random() < 0.35);
          const pool = usarArb ? arbPerto : flPerto;
          if (pool.length > 0) b.flowerTarget = pool[Math.floor(Math.random() * pool.length)];
        } else if (Math.random() < 0.0025 * dt) {
          for (const obs of gridNearby(sim.obsGrid, b.x, b.y)) {
            if (!obs._moved && obs.type === "tree" && !sim.destroyedResources[obs.mapIdx] && Math.hypot(obs.x - b.x, obs.y - b.y) < 350) {
              b.treeTarget = obs; break;
            }
          }
        }
        b.speed = b.maxSpeed * 0.58;
        b.timer -= dtS;
        if (b.timer <= 0) {
          b.angle = Math.random() * Math.PI * 2;
          b.timer = 3 + Math.random() * 5;
        }
      }

      if (!b.resting) {
        b.x += Math.cos(b.angle) * b.speed * dt;
        b.y += Math.sin(b.angle) * b.speed * dt;
      }
      if (!fugindoAgora && b.stamina < maxStam) b.stamina = Math.min(maxStam, b.stamina + 0.25 * dtS);
    }
  } else if (meuNinho && Math.hypot(meuNinho.x - b.x, meuNinho.y - b.y) > 120) {
    b.angle = Math.atan2(meuNinho.y - b.y, meuNinho.x - b.x);
    b.x += Math.cos(b.angle) * (b.maxSpeed * 0.8 * dt);
    b.y += Math.sin(b.angle) * (b.maxSpeed * 0.8 * dt);
  } else {
    b.x += Math.cos(b.angle) * (b.maxSpeed * 0.5 * dt);
    b.y += Math.sin(b.angle) * (b.maxSpeed * 0.5 * dt);
  }

  // Limites do mapa
  let borda = false;
  if (b.x <= 50) { b.x = 50; borda = true; }
  if (b.x >= MAP - 50) { b.x = MAP - 50; borda = true; }
  if (b.y <= 50) { b.y = 50; borda = true; }
  if (b.y >= MAP - 50) { b.y = MAP - 50; borda = true; }
  if (borda) {
    b.angle = Math.atan2(MAP / 2 - b.y, MAP / 2 - b.x) + (Math.random() - 0.5) * 0.5;
    b.timer = 3 + Math.random() * 5;
  }
}

// Separação entre pássaros + alinhamento de bando no voo
resolverColisoesGrupo(
  sim.birds,
  (b) => b.active,
  (b) => b.r + 3,
  0.35,
  (b1, b2) => Boolean(b1.resting) === Boolean(b2.resting),
  (b1, b2) => {
    if (!b1.resting && !b2.resting && !b1.isBaby && !b2.isBaby) {
      let diff = b1.angle - b2.angle;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      b2.angle += diff * 0.08;
      b1.angle -= diff * 0.08;
    }
  }
);
    }

    return { criarPassaro, acharFloresPerto, crescer, reproduzir, tickNinhos, tick };
}
