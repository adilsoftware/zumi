// Teste de regressão do mundo procedural (Layout V3 com seed)
import crypto from "node:crypto";
import { criarPRNG } from "../shared/seed.js";
import { gerarMundo, pontoEmAgua } from "../shared/world.js";
import { luaMod, sortearLua } from "../shared/moons.js";

const ESPERADO_V3 = {
  "123456": {
    recursos: 5876,
    arbustos: 4601
  },
  "555555": {
    recursos: 5874,
    arbustos: 4785
  },
  "987654": {
    recursos: 5897,
    arbustos: 4600
  }
};
const PRNG_123456 = [0.38233304349705577, 0.7972629074938595, 0.9965302373748273];

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log("  ✗", m); } };
const hash = (s) => crypto.createHash("sha256").update(JSON.stringify(s)).digest("hex").slice(0, 16);

// 1. PRNG determinístico
const r = criarPRNG(123456);
ok(PRNG_123456.every(v => r() === v), "PRNG mudou: todos os mapas existentes mudariam");

// 2. Geração determinística e validação física de cada seed
for (const [seed, esp] of Object.entries(ESPERADO_V3)) {
  const seedNum = Number(seed);
  const m1 = gerarMundo(criarPRNG(seedNum), seedNum);
  const m2 = gerarMundo(criarPRNG(seedNum), seedNum);

  ok(m1.recursos.length === esp.recursos, `seed ${seed}: ${m1.recursos.length} recursos (esperado ${esp.recursos})`);
  ok(m1.arbustos.length === esp.arbustos, `seed ${seed}: ${m1.arbustos.length} arbustos (esperado ${esp.arbustos})`);

  // Garante que rodando duas vezes com a mesma seed dá exatamente o mesmo hash bit a bit
  const h1 = hash({ r: m1.recursos, a: m1.arbustos, al: m1.algas });
  const h2 = hash({ r: m2.recursos, a: m2.arbustos, al: m2.algas });
  ok(h1 === h2, `seed ${seed}: geração não foi estritamente determinística (${h1} !== ${h2})`);

  ok(m1.recursos.every((x, i) => x.mapIdx === i), `seed ${seed}: mapIdx fora de ordem`);
  ok(Array.isArray(m1.layout.pantanos) && m1.layout.pantanos.length === 2, `seed ${seed}: esperado 2 pântanos`);
  ok(Array.isArray(m1.layout.frios) && m1.layout.frios.length === 8, `seed ${seed}: esperado 8 zonas frias`);

  // Nenhum recurso sólido (árvore, pedra, minério) pode nascer dentro da água
  const dentroAgua = m1.recursos.filter(x => x.type !== "stick" && pontoEmAgua(m1.layout, x.x, x.y));
  ok(dentroAgua.length === 0, `seed ${seed}: ${dentroAgua.length} recursos dentro da água`);
}

// 3. Mecânica das Luas
ok(luaMod(null, "vel") === 1 && luaMod("super", "hp") === 1.15 && luaMod("full", "spawn") === 1, "luaMod");
ok(sortearLua(1, () => 0).id === "full", "sortearLua");

// 4. AOI / Chefes sempre visíveis em server/interesse.js
const { filtrarSnapshot, idsDeChefes } = await import("../server/interesse.js");
const simFake = {
  zombies: [
    { id: "z_normal", active: true, type: "normal" },
    { id: "z_fire_boss", active: true, type: "fire_boss" },
    { id: "z_blood", active: true, type: "blood" }
  ]
};
const chefes = idsDeChefes(simFake);
ok(chefes && chefes.has("z_fire_boss") && chefes.has("z_blood") && !chefes.has("z_normal"), "idsDeChefes incorreto");
const snapFiltrado = filtrarSnapshot({
  zombies: [
    { id: "z_normal", x: 1000, y: 1000 },
    { id: "z_fire_boss", x: 1000, y: 1000 },
    { id: "z_blood", x: 1000, y: 1000 }
  ],
  wolves: [], jaguars: [], animals: [], pocoes: []
}, 25000, 25000, chefes, 0);
ok(snapFiltrado.zombies.some(z => z.id === "z_fire_boss") && snapFiltrado.zombies.some(z => z.id === "z_blood") && !snapFiltrado.zombies.some(z => z.id === "z_normal"), "filtrarSnapshot não manteve chefes para quem está longe");

console.log(falhas ? `❌ shared: ${falhas} falhas` : "✅ shared: mundo V3, PRNG e luas 100% validados");
process.exit(falhas ? 1 : 0);