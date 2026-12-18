// Testa o que foi movido para o mundo compartilhado: tocas, plantações, cama, onça prendendo, pesca e fauna por proximidade.
import { createWorldSim } from "../shared/sim/worldSim.js";

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log("  ✗", m); } };
const novoPlayer = (x, y) => ({ x, y, angle: 0, hp: 100, maxHp: 100, dead: false, hidden: false, inCabin: false, stamina: 100, maxStamina: 100, exhausted: false, hook: null, fishOn: null, pinnedBy: null, bushSession: 0 });
function mundo(seed) {
  const eventos = [];
  const sim = createWorldSim({ seed, onEmit: (ev, d) => eventos.push([ev, d]) });
  return { sim, eventos };
}

// 1. tocas: não nascem prontas; são cavadas pelo coelho e podem ser atacadas/destruídas
{
  const { sim, eventos } = mundo(424242);
  ok(sim.getWorldExtras().tocas.length === 0, "tocas não devem nascer prontas no início");
  sim.players.p1 = novoPlayer(5000, 5000);
  const coelho = sim.animals[0];
  coelho.x = 5600; coelho.y = 5000;
  coelho.digging = true; coelho.digTimer = 1;
  sim.tickStep(1, Date.now());
  ok(sim.tocas.length === 1, "coelho não criou a toca após terminar de cavar");
  ok(eventos.some(([e]) => e === "hole-added"), "faltou hole-added");

  const toca = sim.tocas[0];
  coelho.isInHole = true; coelho.holeId = toca.id; toca.occupied = true;
  ok(sim.hitEntity("hole", toca.id, 200, "p1", Date.now()), "ataque na toca falhou");
  ok(!coelho.isInHole && !toca.occupied, "atacar a toca não expulsou o coelho");
  ok(sim.hitEntity("hole", toca.id, 600, "p1", Date.now()), "segundo golpe na toca falhou");
  ok(sim.tocas.length === 0 && eventos.some(([e]) => e === "hole-destroyed"), "toca não foi destruída ao zerar o HP");
}

// 2. plantação: planta, recusa, cresce e colhe (em bioma temperado livre de neve)
{
  const { sim, eventos } = mundo(424242);
  const pid = "p1";
  sim.players[pid] = novoPlayer(14000, 16000);
  let plantou = false, spot = null;
  for (let i = 0; i < 400 && !plantou; i++) {
    const x = 12000 + (i % 20) * 110, y = 14000 + Math.floor(i / 20) * 110;
    sim.players[pid].x = x; sim.players[pid].y = y;
    if (sim.clientEvent(pid, "plant-seed", { x: x + 40, y, fruitId: "apple" })) { plantou = true; spot = { x: x + 40, y }; }
  }
  ok(plantou, "não conseguiu plantar em nenhum lugar livre");
  ok(eventos.some(([e]) => e === "plantation-added"), "faltou plantation-added");
  ok(!sim.clientEvent(pid, "plant-seed", { x: spot.x + 5, y: spot.y, fruitId: "apple" }), "plantou em cima de outra plantação");
  ok(!sim.clientEvent(pid, "plant-seed", { x: spot.x + 100, y: spot.y, fruitId: "ouro" }), "aceitou fruta inválida");
  ok(eventos.some(([e]) => e === "plant-rejected"), "faltou plant-rejected");
  const id = Object.keys(sim.plantations)[0];
  ok(!sim.clientEvent(pid, "harvest-plantation", { id }), "colheu antes de crescer");
  for (let i = 0; i < 120; i++) sim.tickSecond(Date.now() + i * 1000);
  ok(sim.plantations[id] && sim.plantations[id].ready, "plantação não amadureceu em 120s");
  sim.players[pid].x = spot.x; sim.players[pid].y = spot.y;
  ok(sim.clientEvent(pid, "harvest-plantation", { id }) || sim.clientEvent(pid, "harvest-plantation", id), "não colheu plantação pronta");
  ok(eventos.some(([e, d]) => e === "plantation-harvested" && d.harvesterId === pid), "faltou plantation-harvested");
}

// 3. cama: afasta zumbis e onças, só vale para o dono
{
  const { sim } = mundo(424242);
  sim.players.dono = novoPlayer(1000, 1000); sim.players.dono.dead = true;
  sim.players.outro = novoPlayer(1000, 1000); sim.players.outro.dead = true;
  sim.placeStructure({ id: "bed1", type: "bed", x: 2000, y: 2000, r: 20, hp: 50, ownerId: "dono" });
  sim.zombies.push({ id: "zt", x: 2050, y: 2000, active: true, r: 20, hp: 50, maxHp: 50, type: "normal" });
  const onca = sim.jaguars[0];
  onca.x = 2100; onca.y = 2000;
  ok(!sim.clientEvent("outro", "respawn-bed", { bedId: "bed1" }), "outro jogador usou a cama alheia");
  ok(sim.clientEvent("dono", "respawn-bed", { bedId: "bed1" }), "dono não conseguiu renascer");
  ok(!sim.zombies.find(z => z.id === "zt").active, "zumbi perto da cama não foi removido");
  ok(Math.hypot(onca.x - 2000, onca.y - 2000) >= 350, "onça perto da cama não foi afastada");
  ok(sim.players.dono.dead === false, "jogador continua morto");
}

// 4. se debater quando a onça prende
{
  const { sim } = mundo(424242);
  sim.players.a = novoPlayer(2000, 2000);
  const j = sim.jaguars[0];
  j.mode = "pin"; j.pinPid = "a"; j.pinUntil = Date.now() + 3000;
  const t = Date.now();
  ok(sim.struggle("a", t) === true, "debater não foi aceito");
  ok(sim.struggle("a", t + 20) === false, "debater sem limite de frequência");
}

// 5. pesca: o servidor decide qual peixe sai
{
  const { eventos, sim } = mundo(424242);
  sim.players.a = novoPlayer(0, 0);
  const f = sim.fish[0];
  sim.players.a.hook = { x: f.x, y: f.y };
  ok(sim.clientEvent("a", "fish-caught", {}), "fish-caught falhou");
  ok(!f.alive, "peixe continuou vivo");
  ok(eventos.some(([e, d]) => e === "entity-killed" && d.kind === "fish"), "faltou entity-killed do peixe");
  const g = sim.fish.find(q => q.alive);
  g.hookedBy = "a";
  sim.clientEvent("a", "fish-released", {});
  ok(g.hookedBy === null, "peixe solto continuou preso");
}

// 6. fauna por proximidade + formas de peixe + coelho aleijado
{
  const { sim } = mundo(424242);
  const f0 = sim.fish.find(f => f.alive);
  sim.players.perto = novoPlayer(f0.x, f0.y);
  sim.players.longe = novoPlayer(100, 100);
  const w = sim.getWildlifeFor(sim.players.perto, 1300);
  ok(w.fish.length > 0, "jogador perto do rio não recebeu peixes");
  ok(w.fish.every(f => typeof f.fm === "number"), "peixe sem forma (fm)");
  ok(new Set(sim.fish.map(f => f.forma)).size > 1, "todos os peixes têm a mesma forma");
  ok(w.birds.every(b => Math.abs(b.x - f0.x) <= 1300 && Math.abs(b.y - f0.y) <= 1300), "pássaro fora do raio foi enviado");
  const todos = sim.birds.filter(b => b.active).length;
  ok(sim.getWildlifeFor(sim.players.perto).birds.length < todos || todos < 50, "payload de pássaros não filtra por proximidade");
  const co = sim.animals[0];
  co.crippled = true;
  const snap = sim.getEntitiesSnapshot().animals.find(a => a.id === co.id);
  ok(snap && snap.cr === 1 && "h" in snap && "run" in snap, "snapshot do coelho sem h/cr/run");
}
// 7. onça territorial vs modo bravo + filhote + fúria da mãe
{
  const { sim } = mundo(424242);
  sim.players.p1 = novoPlayer(5000, 5000);
  const mae = sim.jaguars.find(j => !j.isBaby);
  mae.isBaby = false; mae.sex = "F"; mae.x = 5200; mae.y = 5000; mae.mode = "wander"; mae.seriousUntil = 0;
  sim.tickStep(1, Date.now());
  ok(mae.mode === "chase" && !mae.seriousUntil, "onça devia avançar (chase) sem entrar em modo bravo ao chegar perto");

  // afasta p1 e testa filhote + mãe entrando em modo bravo se bater no filhote
  sim.players.p1.x = 8000; sim.players.p1.y = 8000;
  mae.mode = "wander"; mae.chasePid = null; mae.seriousUntil = 0; mae.x = 8700; mae.y = 8000;
  const filhote = sim.jaguars.find(j => j !== mae);
  filhote.isBaby = true; filhote.motherId = mae.id; filhote.hp = 240; filhote.maxHp = 240;
  filhote.x = 8150; filhote.y = 8000; filhote.mode = "wander"; filhote.seriousUntil = 0;
  sim.tickStep(1, Date.now());
  ok(filhote.mode === "alert", "filhote de onça devia ficar em posição de alerta perto do jogador");
  sim.hitEntity("jaguar", filhote.id, 30, "p1", Date.now());
  ok(mae.mode === "serious" && mae.seriousUntil > Date.now(), "mãe não entrou em modo bravo ao baterem no filhote");
}

// 8. sexo M/F, namoro/reprodução, herança dos peixes e proteção de emergência
{
  const { sim } = mundo(424242);
  sim.players.p1 = novoPlayer(1000, 1000);
  sim.animals.forEach(a => { a.alive = false; });
  sim.animals.length = 0;
  // Proteção de emergência com 2 jogadores na sala = 2 casais (4 coelhos: 2M + 2F)
  sim.players.p2 = novoPlayer(1200, 1200);
  sim.tickSecond(Date.now());
  ok(sim.animals.length === 4, `proteção de emergência criou ${sim.animals.length} coelhos (esperado 4 para 2 jogadores)`);
  ok(sim.animals.filter(a => a.sex === "M").length === 2 && sim.animals.filter(a => a.sex === "F").length === 2, "casal de emergência sem 1M+1F");

  // Peixes grandes cruzam e geram filhote grande
  const fM = sim.fish.find(f => !f.isBaby);
  const fF = sim.fish.find(f => !f.isBaby && f !== fM);
  fM.sex = "M"; fM.forma = 3; fM.x = 13000; fM.y = 13000; fM.loveUntil = Date.now() - 1; fM.courtWith = fF.id;
  fF.sex = "F"; fF.forma = 3; fF.x = 13020; fF.y = 13000; fF.loveUntil = Date.now() - 1; fF.courtWith = fM.id;
  const antesPeixes = sim.fish.length;
  sim.tickSecond(Date.now() + 1000);
  const filhotePeixe = sim.fish.slice(antesPeixes).find(f => f.isBaby);
  ok(!!filhotePeixe && filhotePeixe.forma === 3, "cruzamento de peixes grandes não gerou filhote de peixe grande");
}

// 9. ninhos de pássaros e eclosão + zumbis (líder, comum radioativo e brutamontes roxo)
{
  const { sim, eventos } = mundo(424242);
  const t0 = Date.now();
  sim.players.p1 = novoPlayer(6000, 6000);
  sim.nests.push({ id: "n_test", x: 6100, y: 6000, r: 16, eggs: 2, hatched: false, hatchAt: t0 + 500, expireAt: 0, hp: 40, maxHp: 40, motherId: "m", fatherId: "p" });
  const antesBirds = sim.birds.length;
  sim.tickSecond(t0 + 1000);
  ok(sim.nests[0].hatched === true && sim.birds.length === antesBirds + 2, "ninho não chocou os 2 filhotes de pássaro");
  ok(sim.birds.slice(antesBirds).every(b => b.isBaby && b.nestId === "n_test"), "filhotes de pássaro sem flag isBaby/nestId");

  sim.zombies.push({
    id: "zr", x: 6010, y: 6000, r: 22, hp: 150, maxHp: 150, speed: 2.3, active: true,
    type: "normal", mutation: "radioactive", isLeader: false, angle: 0, attackProgress: 0, atkCooldown: 0
  });
  sim.tickStep(1, t0 + 1100);
  ok(eventos.some(([e, d]) => e === "take-damage" && d.isRadioactive === true), "zumbi comum radioativo não aplicou radiação no golpe");
}

// 10. respawn de recurso limpa obsGrid antigo + extras de fogo/dano + lápide + drops + ignição de arbusto
{
  const { sim, eventos } = mundo(424242);
  const t0 = Date.now();
  sim.players.p1 = novoPlayer(5000, 5000);

  // Lápide com loot
  ok(sim.clientEvent("p1", "create-gravestone", {
    x: 5050, y: 5050, ownerName: "Teste",
    items: [{ id: "wood", count: 12 }, { id: "stone", count: 5 }]
  }, t0), "falhou ao criar lápide");
  const lapide = Object.values(sim.structures).find(s => s.type === "gravestone");
  ok(lapide && lapide.hasLoot && lapide.slots.length === 10 && lapide.slots[0].id === "wood", "lápide sem loot esperado");

  // Drop no chão e coleta
  ok(sim.clientEvent("p1", "drop-item", { x: 5020, y: 5020, item: { id: "sticks", count: 4 } }, t0), "drop-item falhou");
  const drop = Object.values(sim.structures).find(s => s.type === "dropped_item");
  ok(!!drop, "estrutura dropped_item não criada");
  ok(sim.clientEvent("p1", "collect-drop", { id: drop.id, maxTake: 10 }, t0 + 2000), "collect-drop falhou");
  ok(!sim.structures[drop.id] && eventos.some(([e, d]) => e === "drop-collected" && d.item.count === 4), "drop não foi coletado e removido");

  // Ignição de arbusto e getWorldExtras com árvore queimando e recurso danificado
  const arb = sim.arbustos.find(b => !b.dead);
  sim.players.p1.x = arb.x; sim.players.p1.y = arb.y;
  ok(sim.clientEvent("p1", "ignite-bush", { bushIdx: arb.idx }, t0 + 2100), "ignite-bush falhou");
  ok(arb.burning === true, "arbusto não entrou em chamas");

  const arv = Object.values(sim.resByIdx).find(r => r.type === "tree");
  sim.damageResource(arv.mapIdx, arv.maxHp - 20, t0 + 2100);
  sim.players.p1.x = arv.x; sim.players.p1.y = arv.y;
  ok(sim.clientEvent("p1", "ignite-tree", { mapIdx: arv.mapIdx }, t0 + 2100), "ignite-tree falhou");
  const extras = sim.getWorldExtras();
  ok(extras.burningTrees.some(t => t.mapIdx === arv.mapIdx), "burningTrees ausente no getWorldExtras");
  ok(extras.damagedResources.some(r => r.mapIdx === arv.mapIdx), "damagedResources ausente no getWorldExtras");

  // Respawn move o recurso e limpa referência antiga do obsGrid
  const oldX = arv.x, oldY = arv.y;
  sim.destroyResource(arv.mapIdx, arv.type, t0 + 2200);
  sim.tickSecond(t0 + 200000);
  const novoRes = sim.resByIdx[arv.mapIdx];
  ok(!sim.destroyedResources[arv.mapIdx] && novoRes.stage === 0, "recurso não renasceu na fase 0");
  const celulaAntiga = sim.obsGrid.get(`${Math.floor(oldX / 250)},${Math.floor(oldY / 250)}`) || [];
  if (novoRes.x !== oldX || novoRes.y !== oldY) {
    ok(!celulaAntiga.some(o => o.mapIdx === arv.mapIdx && o._moved), "recurso antigo _moved vazou no obsGrid");
  }
}
// 11. capivara + jacaré (fauna.achar, snapshot no animals, dano e fauna-event)
{
  const { sim, eventos } = mundo(424242);
  const t0 = Date.now();
  sim.players.p1 = novoPlayer(5000, 5000);
  sim.tickStep(1, t0);
  const cap = sim.fauna?.capivaras.lista.find(c => c.alive);
  const jac = sim.fauna?.jacares.lista.find(k => k.alive);
  ok(Boolean(cap && jac), "capivaras ou jacarés não nasceram no mundo");
  ok(sim.fauna.achar(cap.id) === cap && sim.fauna.achar(jac.id) === jac, "sim.fauna.achar falhou");
  const snapAnimals = sim.getEntitiesSnapshot().animals;
  ok(snapAnimals.some(a => a.id === cap.id) && snapAnimals.some(a => a.id === jac.id), "capivara/jacaré ausentes no snapshot animals");
  ok(sim.hitEntity("animal", cap.id, 30, "p1", t0 + 100), "hitEntity na capivara falhou");
  ok(sim.hitEntity("animal", jac.id, 40, "p1", t0 + 100), "hitEntity no jacaré falhou");
  ok(eventos.some(([e]) => e === "fauna-event"), "nenhum fauna-event emitido ao provocar jacaré/capivara");
}

// 12. densidade de lobos no bioma frio + abelhas worker/guard com veneno (1..2)
{
  const { sim, eventos } = mundo(424242);
  ok(sim.wolves.length >= 18, `poucos lobos no bioma frio (${sim.wolves.length})`);
  sim.players.p1 = novoPlayer(5000, 5000);
  const col = sim.colmeias[0];
  if (col) {
    sim.players.p1.x = col.x + 20; sim.players.p1.y = col.y;
    sim.damageResource(col.mapIdx, Math.max(1, sim.resByIdx[col.mapIdx].hp - 10), Date.now(), "p1");
    const bee = sim.bees.find(b => b.active && b.hiveMapIdx === col.mapIdx && b.state === "defend");
    if (bee) {
      bee.attackAt = 0; bee.x = sim.players.p1.x; bee.y = sim.players.p1.y;
      sim.tickStep(1, Date.now() + 2000);
      const dmgEv = eventos.find(([e, d]) => e === "take-damage" && d.fromBee);
      ok(Boolean(dmgEv && (dmgEv[1].damage === 1 || dmgEv[1].damage === 2)), "picada da abelha com dano fora de 1..2");
    }
  }
}

// 13. Boss do Raio (MAX_FIRE_BOSS = 1, respawn só após morrer e sobrevivência ao despawn diurno por distância)
{
  const { sim } = mundo(424242);
  sim.players.p1 = novoPlayer(5000, 5000);
  sim.isDay = true;
  // Força tempestade/spawn de fire_boss via worldSim (simula 1 boss ativo)
  sim.zombies.push({
    id: "fb_1", x: 18000, y: 18000, r: 30, hp: 3500, maxHp: 3500, speed: 3.68,
    active: true, type: "fire_boss", clothesVariant: 0, angle: 0, attackProgress: 0,
    atkCooldown: 0, isSaboteur: true, fase: 1
  });
  sim.tickStep(1, Date.now());
  ok(sim.zombies.some(z => z.id === "fb_1" && z.active), "fire_boss despawnou de dia só por estar longe de jogador recém-entrado");

  // Mesmo forçando spawn via lua de sangue com lotação cheia, boss blood deve nascer
  while (sim.zombies.length < 36) {
    sim.zombies.push({ id: "zn_" + sim.zombies.length, x: 5100, y: 5000, r: 22, hp: 150, maxHp: 150, speed: 2.3, active: true, type: "normal" });
  }
  sim.isDay = false; sim.isBloodMoon = true;
  sim.worldTime = 179; sim.isDay = true; sim.dayCount = 6; sim.lastBloodMoonDay = -99;
  const rngOrig = Math.random;
  Math.random = () => 0.01; // garante tentarBossDeRaio e sorteios máximos
  try {
    // testa limite MAX_FIRE_BOSS = 1 via criarZumbi/tentarBossDeRaio através da simulação de tempestade
    sim.weather = "storm";
    sim.nextLightningAt = 0;
    for (let k = 0; k < 40; k++) {
      sim.nextLightningAt = 0;
      sim.tickStep(1, Date.now() + k * 100);
    }
  } finally {
    Math.random = rngOrig;
  }
  const qtdFireBoss = sim.zombies.filter(z => z.active && z.type === "fire_boss").length;
  ok(qtdFireBoss === 1, `esperado exatamente 1 fire_boss vivo, havia ${qtdFireBoss}`);
  const snapBoss = sim.getEntitiesSnapshot().zombies.find(z => z.type === "fire_boss");
  ok(Boolean(snapBoss && snapBoss.fase >= 1 && snapBoss.r === 30), "snapshot do fire_boss sem fase ou raio correto");
}

console.log(falhas === 0 ? "\n✅ FEATURES DO MUNDO COMPARTILHADO OK" : `\n❌ ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
