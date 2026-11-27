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

// 2. plantação: planta, recusa, cresce e colhe
{
  const { sim, eventos } = mundo(424242);
  const pid = "p1";
  sim.players[pid] = novoPlayer(5000, 5000);
  let plantou = false, spot = null;
  for (let i = 0; i < 400 && !plantou; i++) {
    const x = 3000 + (i % 20) * 90, y = 3000 + Math.floor(i / 20) * 90;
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
  ok(sim.clientEvent(pid, "harvest-plantation", id) || sim.clientEvent(pid, "harvest-plantation", { id }), "não colheu plantação pronta");
  ok(eventos.some(([e, d]) => e === "plantation-removed" && d.harvesterId === pid), "faltou plantation-removed");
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

console.log(falhas === 0 ? "\n✅ FEATURES DO MUNDO COMPARTILHADO OK" : `\n❌ ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
