// 🐦 PÁSSAROS: criação, ninhos, crescimento, reprodução e IA — extraído de worldSim.js
import { MAP } from "../constants.js";
import { gridNearby } from "../grid.js";
import { pontoEmPantano, pontoNoBiomaFrio } from "../world.js";
import { RACAS_PASSARO, RACAS_PASSARO_FRIO, RACAS_PASSARO_PANTANO, fatorDanoGenes, sortearGenes, herdarGenes } from "./genetica.js";
import { resolverColisoesGrupo } from "./colisoes.js";
import { itemDoPeixe } from "./peixe.js";

export const MAX_BIRDS = 320;
const TEMPO_CRESCIMENTO_PASSARO_MS = 90000; // 1 min 30s

function acharPaiPassaro(birds, motherId, fatherId) {
    for (let i = 0; i < birds.length; i++) {
        const o = birds[i];
        if (o.active && (o.id === motherId || o.id === fatherId)) return o;
    }
    return null;
}

function papelPassaro(b) {
    if (b._papel !== undefined) return b._papel;
    const g = b.genes;
    if (!g) return (b._papel = "normal");
    if (g.f1 === 4) {
        b._papel = (b.homeBiome === "cold" || g.f2 === 1) ? "owl" : "falcon";
    } else if (b.homeBiome === "swamp" && (g.f1 === 2 || g.f1 === 3)) {
        b._papel = "fisher";
    } else {
        b._papel = "normal";
    }
    return b._papel;
}

export function criarPassarosSim(ctx) {
    const { sim, emit, isInRiver, inMountain, danoCoelho } = ctx;
    const _nestByBird = new Map();
    const _nestById = new Map();
    const _obsPertoBuf = [];
    const _bushPertoBuf = [];
    const _floresPertoBuf = [];
    let _birdTickIdx = 0;
    const _bAtivo = (b) => b.active && b._perto;
    const _bRaio = (b) => b.r + 3;
    const _bFiltro = (b1, b2) => Boolean(b1.resting) === Boolean(b2.resting);
    const _bColidir = (b1, b2) => {
        if (!b1.resting && !b2.resting && !b1.isBaby && !b2.isBaby) {
            let diff = b1.angle - b2.angle;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            b2.angle += diff * 0.08;
            b1.angle -= diff * 0.08;
        }
    };

    function criarPassaro(opts = {}) {
        const isBaby = Boolean(opts.isBaby);
        let x = opts.x, y = opts.y;
        if (x === undefined || y === undefined) {
            if (opts.biome === "cold") {
                for (let t = 0; t < 60; t++) {
                    const tx = Math.random() * MAP, ty = 120 + Math.random() * 7800;
                    if (pontoNoBiomaFrio(sim.layout, tx, ty) && !inMountain(tx, ty, 10)) { x = tx; y = ty; break; }
                }
            } else if (opts.biome === "swamp" && sim.layout?.pantanos?.length) {
                const ps = sim.layout.pantanos;
                const p = ps[Math.floor(Math.random() * ps.length)];
                const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * p.r * 0.9;
                x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d;
            }
            if (x === undefined || y === undefined) {
                x = Math.random() * MAP; y = Math.random() * MAP;
                for (let t = 0; t < 30 && (inMountain(x, y, 10) || (opts.biome === "temperate" && (pontoNoBiomaFrio(sim.layout, x, y) || pontoEmPantano(sim.layout, x, y)))); t++) {
                    x = Math.random() * MAP; y = Math.random() * MAP;
                }
            }
        }
        const noFrio = pontoNoBiomaFrio(sim.layout, x, y);
        const noPant = !noFrio && pontoEmPantano(sim.layout, x, y);
        const homeBiome = opts.homeBiome || (noFrio ? "cold" : (noPant ? "swamp" : "temperate"));
        const poolP = homeBiome === "cold" ? RACAS_PASSARO_FRIO : (homeBiome === "swamp" ? RACAS_PASSARO_PANTANO : RACAS_PASSARO);
        const genes = opts.genes || sortearGenes(poolP);
        const now = opts.now || Date.now();
        const velRaca = (genes.f1 === 3 ? 2.45 : (genes.f1 === 4 ? 2.25 : (genes.f1 === 0 ? 1.95 : (genes.f1 === 1 ? 1.75 : 1.45)))) * (genes.sp || 1);
        const rBase = genes.f1 === 3 ? 7 : 10;
        const hpAdulto = genes.f1 === 3 ? 10 : Math.round(12 + (genes.sz || 1) * 7); // varia por raça e porte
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
            homeBiome,
            genes,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_PASSARO_MS : 0,
            nestId: opts.nestId || null,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 20000, courtWith: null, courtSec: 0
        });
    }

    function acharFloresPerto(x, y, maxR = 480, out = null) {
        const cx0 = Math.floor((x - maxR) / 500), cx1 = Math.floor((x + maxR) / 500);
        const cy0 = Math.floor((y - maxR) / 500), cy1 = Math.floor((y + maxR) / 500);
        const cands = out || [];
        if (out) cands.length = 0;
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
        // ~96% das vezes em cima de uma árvore/palmeira (busca via gridNearby)
        if (Math.random() < 0.96) {
            let melhorArv = null, md = 750;
            const buscarEm = (qx, qy) => {
                const cel = gridNearby(sim.obsGrid, qx, qy, _obsPertoBuf);
                for (let k = 0; k < cel.length; k++) {
                    const obs = cel[k];
                    if (obs._moved || (obs.type !== "tree" && obs.type !== "palm") || sim.destroyedResources[obs.mapIdx]) continue;
                    const d = Math.hypot(obs.x - x, obs.y - y);
                    if (d >= md) continue;
                    let ocupado = false;
                    for (let ni = 0; ni < sim.nests.length; ni++) {
                        const n = sim.nests[ni];
                        if (Math.hypot(n.x - obs.x, n.y - obs.y) < 140) { ocupado = true; break; }
                    }
                    if (!ocupado) { md = d; melhorArv = obs; }
                }
            };
            buscarEm(x, y);
            if (!melhorArv) {
                buscarEm(x - 500, y); buscarEm(x + 500, y);
                buscarEm(x, y - 500); buscarEm(x, y + 500);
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
            if (n.kind === "caiman") continue;
            if (!n.hatched && now >= n.hatchAt) {
                n.hatched = true;
                const qtdOvos = n.eggs || 1;
                n.eggs = 0;
                n.expireAt = now + 105000; // fica de base enquanto os filhotes crescem
                const nBiome = pontoNoBiomaFrio(sim.layout, n.x, n.y) ? "cold" : (pontoEmPantano(sim.layout, n.x, n.y) ? "swamp" : "temperate");
                const poolN = nBiome === "cold" ? RACAS_PASSARO_FRIO : (nBiome === "swamp" ? RACAS_PASSARO_PANTANO : RACAS_PASSARO);
                for (let k = 0; k < qtdOvos && sim.birds.length < MAX_BIRDS; k++) {
                    criarPassaro({
                        genes: (n.motherGenes || n.fatherGenes) ? herdarGenes(n.motherGenes, n.fatherGenes, poolN) : sortearGenes(poolN),
                        homeBiome: nBiome,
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
const faseBirdLonge = (_birdTickIdx = (_birdTickIdx + 1) & 3);

let nestByBird = null, nestById = null;
if (sim.nests.length > 0) {
  _nestByBird.clear();
  _nestById.clear();
  nestByBird = _nestByBird;
  nestById = _nestById;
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
  let dPSq = Infinity, pP = null, pPid = null;
  for (let i = 0; i < vivos.length; i++) {
    const pid = vivos[i][0], p = vivos[i][1];
    const dx = p.x - b.x, dy = p.y - b.y;
    const d2Sq = dx * dx + dy * dy;
    if (p.hidden && !p.inCabin && d2Sq >= 4225) {
      const ses = p.bushSession || 0;
      if (b._bushPid !== pid || b._bushSes !== ses) {
        b._bushPid = pid;
        b._bushSes = ses;
        b.bushIgnora = Math.random() < 0.85;
      }
      if (b.bushIgnora) continue;
    } else if (!p.hidden) {
      b._bushPid = null; b.bushIgnora = false;
    }
    if (d2Sq < dPSq) { dPSq = d2Sq; pP = p; pPid = pid; }
  }
  const dP = dPSq < Infinity ? Math.sqrt(dPSq) : Infinity;
  b._perto = dP < 1200;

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

  // 3. Comportamento de Adulto (especializado: Coruja noturna, Garça/Martim-Pescador pescadora, Falcão de rasante)
  const meuNinho = (!b.isBaby && nestByBird) ? (nestByBird.get(b.id) || null) : null;
  const maxStam = b.maxStamina || 10;
  const papel = papelPassaro(b);
  const corujaDia = (papel === "owl" && sim.isDay);
  const raioSustoP = (papel === "owl" && !sim.isDay) ? 115 : (corujaDia ? 150 : 230);

  if (dP < 1000) {
    let zPerto = false;
    if (dP >= raioSustoP) {
      for (let zi = 0; zi < sim.zombies.length; zi++) {
        const z = sim.zombies[zi];
        if (!z.active) continue;
        const dx = z.x - b.x, dy = z.y - b.y;
        if (Math.abs(dx) < 95 && Math.abs(dy) < 95 && dx * dx + dy * dy < 9025) { zPerto = true; break; }
      }
    }
    let jPerto = false;
    if (dP >= raioSustoP && !zPerto) {
      for (let ji = 0; ji < sim.jaguars.length; ji++) {
        const j = sim.jaguars[ji];
        if (!j.alive) continue;
        const dx = j.x - b.x, dy = j.y - b.y;
        if (Math.abs(dx) < 120 && Math.abs(dy) < 120 && dx * dx + dy * dy < 14400) { jPerto = true; break; }
      }
    }
    const ameaca = dP < raioSustoP || zPerto || jPerto;

    // Falcão em rasante defensivo (provocado ou protegendo ninho)
    let diveP = null, divePid = null;
    if (papel === "falcon" && b.hp > (b.maxHp || 16) * 0.30) {
      if (b.aggroUntil > now && b.aggroPid) {
        const ap = sim.players[b.aggroPid];
        if (ap && !ap.dead && !ap.inCabin) {
          const dxa = ap.x - b.x, dya = ap.y - b.y;
          if (dxa * dxa + dya * dya < 270400) { diveP = ap; divePid = b.aggroPid; }
          else { b.aggroPid = null; b.aggroUntil = 0; }
        } else {
          b.aggroPid = null; b.aggroUntil = 0;
        }
      }
      if (!diveP && meuNinho && pP && !pP.inCabin) {
        const dxn = pP.x - meuNinho.x, dyn = pP.y - meuNinho.y;
        if (dxn * dxn + dyn * dyn < 36100) { diveP = pP; divePid = pPid; }
      }
    }
    if (!diveP) b.diveFase = null;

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

      const dormeNoTurno = corujaDia || (papel !== "owl" && !sim.isDay);
      const recuperouFolego = !derrubado && (!b.exhausted || (b.restTimer >= 2.2 && b.stamina >= maxStam * 0.48));
      const turnoAcorda = !dormeNoTurno || ameaca || (!b.onTree && b.restTimer >= 6.0);
      const deveDecolar = isInRiver(b.x, b.y) || Boolean(diveP) ||
        (recuperouFolego && turnoAcorda && (ameaca || (papel === "owl" && !sim.isDay && b.restTimer >= 1.4) || (b.restTimer >= 5.0 && b.stamina >= maxStam * 0.7)));
      if (deveDecolar) {
        b.resting = false;
        b.onTree = false;
        b.exhausted = false;
        b.restTimer = 0;
        b.treeTarget = null;
        if (ameaca && pP && dP < raioSustoP && !diveP) {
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
      const intrusoNinho = !diveP && meuNinho && pP && Math.hypot(pP.x - meuNinho.x, pP.y - meuNinho.y) < 110;
      let fugindoAgora = false;

      if (diveP) {
        // 🦅 Rasante defensivo do Falcão
        b.hovering = false; b.flowerTarget = null; b.treeTarget = null; b.rabbitTarget = null;
        const dxD = diveP.x - b.x, dyD = diveP.y - b.y;
        const dDive = Math.sqrt(dxD * dxD + dyD * dyD);
        if (!b.diveFase) b.diveFase = now >= (b.diveCdAt || 0) ? "dive" : "climb";
        if (b.diveFase === "climb") {
          const angFuga = Math.atan2(-dyD, -dxD) + 0.55;
          b.angle = angFuga;
          b.speed = b.maxSpeed * 1.65;
          if (dDive >= 155 && now >= (b.diveCdAt || 0)) {
            b.diveFase = "dive";
            b.diveEndAt = now + 1300;
          }
        } else {
          b.angle = Math.atan2(dyD, dxD);
          b.speed = b.maxSpeed * 1.95;
          if (dDive < b.r + 15) {
            const danoFalcao = Math.max(5, Math.round(8 * fatorDanoGenes(b.genes)));
            emit("take-damage", { targetId: divePid, damage: danoFalcao, knockAngle: b.angle, knockForce: 4, fromBird: true });
            b.diveCdAt = now + 2600;
            b.diveFase = "climb";
          } else if (now >= (b.diveEndAt || 0)) {
            b.diveCdAt = now + 1600;
            b.diveFase = "climb";
          }
        }
      } else if (intrusoNinho && dP > 36) {
        b.hovering = false; b.flowerTarget = null; b.treeTarget = null;
        b.angle = Math.atan2(pP.y - b.y, pP.x - b.x) + 0.55;
        b.speed = b.maxSpeed * 2.3;
      } else if (ameaca) {
        fugindoAgora = true;
        b.hovering = false; b.flowerTarget = null; b.treeTarget = null; b.fishTarget = null; b.rabbitTarget = null;
        if (pP && dP < raioSustoP) b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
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
      } else if (b.fishTarget) {
        // 🦢 Garça / Martim-Pescador pescando
        const f = b.fishTarget;
        if (!f.alive || f.hookedBy) {
          b.fishTarget = null; b.fisherDiveAt = 0; b.hovering = false;
        } else {
          const dxf = f.x - b.x, dyf = f.y - b.y;
          const df2 = dxf * dxf + dyf * dyf;
          if (df2 > 176400) {
            b.fishTarget = null; b.fisherDiveAt = 0; b.hovering = false;
          } else {
            const df = Math.sqrt(df2);
            b.angle = Math.atan2(dyf, dxf);
            const alcPesca = b.r + (f.r || 13) + 10;
            if (b.genes?.f1 === 2 && df < 30 && !b.fisherDiveAt) {
              b.fisherDiveAt = now + 420;
              b.hovering = true;
              b.speed = 0.25;
            } else if (b.fisherDiveAt && now < b.fisherDiveAt) {
              b.hovering = true;
              b.speed = 0.25;
            } else if (df < alcPesca) {
              f.alive = false; f.hookedBy = null;
              emit("entity-killed", { kind: "fish", id: f.id, killerId: null, x: f.x, y: f.y, isBaby: Boolean(f.isBaby), itemId: itemDoPeixe(f) });
              b.hp = Math.min(b.maxHp, b.hp + 5);
              b.fishTarget = null; b.fisherDiveAt = 0; b.hovering = false;
              b.nextFishAt = now + 24000;
              b.speed = b.maxSpeed * 0.7;
            } else {
              b.hovering = false;
              b.speed = b.maxSpeed * (b.genes?.f1 === 3 ? 1.95 : 1.55);
            }
          }
        }
      } else if (b.rabbitTarget) {
        // 🦉 Coruja noturna / 🦅 Falcão caçando presa pequena
        b.hovering = false;
        const a = b.rabbitTarget;
        if (!a.alive || a.isInHole || isInRiver(a.x, a.y)) {
          b.rabbitTarget = null;
        } else {
          const dxr = a.x - b.x, dyr = a.y - b.y;
          const dr2 = dxr * dxr + dyr * dyr;
          if (dr2 > 211600) {
            b.rabbitTarget = null;
          } else {
            const dr = Math.sqrt(dr2);
            b.angle = Math.atan2(dyr, dxr);
            b.speed = b.maxSpeed * 1.95;
            if (dr < b.r + (a.r || 15) + 8) {
              const dmgR = Math.max(14, Math.round((papel === "owl" ? 28 : 22) * fatorDanoGenes(b.genes)));
              if (danoCoelho) danoCoelho(a, dmgR);
              else {
                a.hp -= dmgR;
                if (a.hp <= 0) { a.hp = 0; a.alive = false; emit("entity-killed", { kind: "animal", id: a.id, killerId: null, x: a.x, y: a.y, isBaby: Boolean(a.isBaby) }); }
              }
              if (!a.alive) b.hp = Math.min(b.maxHp, b.hp + 6);
              b.nextHuntAt = now + (a.alive ? 2400 : 26000);
              b.rabbitTarget = null;
            }
          }
        }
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
        b.stamina = Math.min(maxStam, b.stamina + 0.35 * dtS);

        const noiteDiurna = (papel !== "owl" && !sim.isDay);

        // 🎯 Comportamentos especializados por espécie
        if (!noiteDiurna && papel === "fisher" && now >= (b.nextFishAt || 0) && Math.random() < 0.025 * dt) {
          let melhorF = null, mdF2 = 115600; // 340px
          for (let fi = 0; fi < sim.fish.length; fi++) {
            const f = sim.fish[fi];
            if (!f.alive || f.hookedBy) continue;
            if (f.aggro && !f.isBaby && (f.genes?.sz || 1) >= 1.10) continue;
            const dxf = f.x - b.x, dyf = f.y - b.y;
            if (Math.abs(dxf) >= 340 || Math.abs(dyf) >= 340) continue;
            const df2 = dxf * dxf + dyf * dyf;
            if (df2 < mdF2) { mdF2 = df2; melhorF = f; }
          }
          if (melhorF) b.fishTarget = melhorF;
          else b.nextFishAt = now + 4000;
        } else if (((papel === "owl" && !sim.isDay) || (papel === "falcon" && sim.isDay)) &&
            now >= (b.nextHuntAt || 0) && Math.random() < (papel === "owl" ? 0.024 : 0.008) * dt) {
          let melhorA = null, mdA2 = 144400; // 380px
          for (let ai = 0; ai < sim.animals.length; ai++) {
            const a = sim.animals[ai];
            if (!a.alive || a.isInHole) continue;
            if (papel === "falcon" && !a.isBaby && !a.crippled) continue;
            const dxa = a.x - b.x, dya = a.y - b.y;
            if (Math.abs(dxa) >= 380 || Math.abs(dya) >= 380) continue;
            const da2 = dxa * dxa + dya * dya;
            if (da2 < mdA2 && !isInRiver(a.x, a.y)) {
              mdA2 = da2; melhorA = a;
              if (a.isBaby || a.crippled) break;
            }
          }
          if (melhorA) b.rabbitTarget = melhorA;
          else b.nextHuntAt = now + 4500;
        }

        const chanceAbelha = (noiteDiurna || b.genes?.f1 === 3 || papel === "owl" || papel === "fisher") ? 0 : (b.hp < b.maxHp ? 0.04 * dt : 0.005 * dt);
        if (!b.fishTarget && !b.rabbitTarget && chanceAbelha > 0 && Math.random() < chanceAbelha) {
          for (let bi2 = 0; bi2 < sim.bees.length; bi2++) {
            const bee = sim.bees[bi2];
            if (bee.active && bee.state !== "inside" && Math.abs(bee.x - b.x) < 220 && Math.abs(bee.y - b.y) < 220 && Math.hypot(bee.x - b.x, bee.y - b.y) < 220) {
              b.beeTarget = bee; break;
            }
          }
        }
        const chanceFlor = (noiteDiurna || papel === "owl" || papel === "falcon" || (papel === "fisher" && b.genes?.f1 === 2))
          ? 0
          : ((b.genes?.f1 === 3) ? 0.045 * dt : ((b.hp < b.maxHp || b.genes?.f1 === 0 || b.genes?.f1 === 1) ? 0.012 * dt : 0));
        if (!b.fishTarget && !b.rabbitTarget && !b.beeTarget && chanceFlor > 0 && Math.random() < chanceFlor) {
          const flPerto = acharFloresPerto(b.x, b.y, 480, _floresPertoBuf);
          const arbPerto = gridNearby(sim.bushGrid, b.x, b.y, _bushPertoBuf);
          let aw = 0;
          for (let ai = 0; ai < arbPerto.length; ai++) {
            const ab = arbPerto[ai];
            if (!ab.dead && !ab.burning && ab.variante === "flowered" && Math.abs(ab.x - b.x) < 480 && Math.abs(ab.y - b.y) < 480) {
              arbPerto[aw++] = ab;
            }
          }
          arbPerto.length = aw;
          const usarArb = aw > 0 && (flPerto.length === 0 || Math.random() < 0.35);
          const pool = usarArb ? arbPerto : flPerto;
          if (pool.length > 0) b.flowerTarget = pool[Math.floor(Math.random() * pool.length)];
        } else if (!b.fishTarget && !b.rabbitTarget && Math.random() < ((corujaDia || noiteDiurna) ? 0.030 : 0.0025) * dt) {
          const pertoObs = gridNearby(sim.obsGrid, b.x, b.y, _obsPertoBuf);
          for (let oi = 0; oi < pertoObs.length; oi++) {
            const obs = pertoObs[oi];
            if (obs._moved || obs.type !== "tree" || sim.destroyedResources[obs.mapIdx]) continue;
            const dxo = obs.x - b.x, dyo = obs.y - b.y;
            if (dxo * dxo + dyo * dyo < 122500) { b.treeTarget = obs; break; }
          }
        }
        b.speed = b.maxSpeed * (papel === "owl" ? 0.72 : (papel === "falcon" ? 0.78 : 0.58));
        b.timer -= dtS;
        if (b.timer <= 0) {
          const emFrio = pontoNoBiomaFrio(sim.layout, b.x, b.y);
          const emPant = !emFrio && pontoEmPantano(sim.layout, b.x, b.y);
          if (b.homeBiome === "cold" && !emFrio) {
            b.angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
          } else if (b.homeBiome === "swamp" && !emPant && sim.layout?.pantanos?.length) {
            const ps = sim.layout.pantanos;
            let p0 = ps[0], mdP2 = Infinity;
            for (let pi = 0; pi < ps.length; pi++) {
              const pt = ps[pi], dxp = b.x - pt.x, dyp = b.y - pt.y;
              const d2p = dxp * dxp + dyp * dyp;
              if (d2p < mdP2) { mdP2 = d2p; p0 = pt; }
            }
            b.angle = Math.atan2(p0.y - b.y, p0.x - b.x) + (Math.random() - 0.5) * 0.6;
          } else if (b.homeBiome === "temperate" && (emFrio || emPant)) {
            b.angle = emFrio ? Math.PI / 2 : Math.atan2(MAP / 2 - b.y, MAP / 2 - b.x);
          } else {
            b.angle = Math.random() * Math.PI * 2;
          }
          b.timer = 3 + Math.random() * 5;
        }

      }

      if (!b.resting) {
        b.x += Math.cos(b.angle) * b.speed * dt;
        b.y += Math.sin(b.angle) * b.speed * dt;
      }
      if (!fugindoAgora && b.stamina < maxStam) b.stamina = Math.min(maxStam, b.stamina + 0.25 * dtS);
    }
  } else if (!b.resting) {
    if (!b.isBaby && dP >= 1200 && (bi & 3) !== faseBirdLonge) continue;
    const dtLonge = (!b.isBaby && dP >= 1200) ? Math.min(dt * 4, 6) : dt;
    if (meuNinho && Math.hypot(meuNinho.x - b.x, meuNinho.y - b.y) > 120) {
      b.angle = Math.atan2(meuNinho.y - b.y, meuNinho.x - b.x);
      b.x += Math.cos(b.angle) * (b.maxSpeed * 0.8 * dtLonge);
      b.y += Math.sin(b.angle) * (b.maxSpeed * 0.8 * dtLonge);
    } else {
      b.x += Math.cos(b.angle) * (b.maxSpeed * 0.5 * dtLonge);
      b.y += Math.sin(b.angle) * (b.maxSpeed * 0.5 * dtLonge);
    }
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

// Separação entre pássaros + alinhamento de bando no voo (zero alocação)
resolverColisoesGrupo(sim.birds, _bAtivo, _bRaio, 0.35, _bFiltro, _bColidir);
    }

    return { criarPassaro, acharFloresPerto, crescer, reproduzir, tickNinhos, tick };
}
