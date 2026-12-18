import {
  atualizarMovimentoSeguro,
  arcoTemVisaoLivre,
  limitarDanoPorArma,
  registrarDanoServidor,
  sanitizarClientEvent,
  validarDanoEstrutura,
  validarDanoRecurso
} from "../server/seguranca.js";
import { createWorldSim } from "../shared/sim/worldSim.js";

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log("  ✗", m); } };

// 1. Dano máximo por arma
ok(limitarDanoPorArma({ weapon: 0 }, 150) <= 3.2, "mão causou dano acima de 3");
ok(limitarDanoPorArma({ weapon: 7 }, 50) === 0, "vara de pesca causou dano melee");
ok(limitarDanoPorArma({ weapon: 24 }, 200) <= 51, "lança diamante passou do limite");
ok(limitarDanoPorArma({ weapon: 24 }, 60, true) <= 63, "lança diamante vs zumbi passou do limite");

// 2. Godmode / Speedhack / Falsa Cabana
const sim = createWorldSim({ seed: 123456 });
const p = { x: 5000, y: 5000, hp: 100, maxHp: 100, weapon: 0, dead: false, _allowFirstSpawn: true };
const t0 = 1000000;
atualizarMovimentoSeguro(p, { x: 5000, y: 5000, hp: 100, inCabin: true, hidden: true }, 1, t0, null, sim);
ok(p.inCabin === false, "aceitou inCabin falso longe de cabana");
atualizarMovimentoSeguro(p, { x: 9000, y: 9000, hp: 100 }, 1, t0 + 100, null, sim);
ok(p.x === 5000 && p.y === 5000, "aceitou teleporte");
registrarDanoServidor(p, 70, t0 + 200);
atualizarMovimentoSeguro(p, { x: 5010, y: 5000, hp: 100 }, 1, t0 + 300, null, sim);
ok(p.hp < 70, "godmode ignorou dano do servidor");

// 3. Parede bloqueando arco + evento falso
sim.placeStructure({ id: "w1", type: "wall_wood", x: 5150, y: 5000, r: 24, hp: 400, maxHp: 400 });
ok(arcoTemVisaoLivre(sim, 5000, 5000, 5350, 5000) === false, "arco atravessou parede");
ok(sanitizarClientEvent("drop-item", { item: { id: "espada_hack", count: 1 } }) === null, "aceitou item inválido no drop");
ok(validarDanoEstrutura({ id: "w1", x: 5150, y: 5000, r: 24, hp: 400, maxHp: 400, ownerId: "outro" }, { x: 5120, y: 5000, weapon: 19 }, "p1", 560, t0 + 500) <= 425, "martelo de madeira reparou além de +25");

const arv = Object.values(sim.resByIdx).find(r => r.type === "tree");
ok(validarDanoRecurso(arv, { x: arv.x + 20, y: arv.y, weapon: 2 }, arv.hp - 10, t0 + 600) === null, "picareta minerou árvore");

// 4. Capivara / Jacaré no anti-cheat + baú + estrutura + stamina infinita
sim.tickStep(1, t0 + 700, true);
const { acharEntidadeSim, sanitizarSlotsBau, validarEstruturaColocada } = await import("../server/seguranca.js");
const cap = sim.fauna?.capivaras.lista.find(c => c.alive);
const jac = sim.fauna?.jacares.lista.find(k => k.alive);
ok(Boolean(cap && acharEntidadeSim(sim, "animal", cap.id) === cap), "acharEntidadeSim não encontrou capivara");
ok(Boolean(jac && acharEntidadeSim(sim, "animal", jac.id) === jac), "acharEntidadeSim não encontrou jacaré");
ok(sanitizarSlotsBau([{ id: "item_falso", count: 999 }, ...new Array(9).fill(null)], 10)[0] === null, "baú aceitou item inválido");
ok(sanitizarSlotsBau([{ id: "wood", count: 999 }, ...new Array(9).fill(null)], 10)[0].count <= 100, "baú não limitou pilha");
ok(validarEstruturaColocada({ id: "st_1", type: "wall_wood", x: 5050, y: 5000 }, p, "s1")?.hp === 400, "estrutura válida recusada");
ok(validarEstruturaColocada({ id: "st_2", type: "wall_wood", x: 9000, y: 9000 }, p, "s1") === null, "aceitou construir longe demais");

console.log(falhas ? `❌ segurança: ${falhas} falha(s)` : "✅ segurança: travas anti-cheat validadas");
process.exit(falhas ? 1 : 0);