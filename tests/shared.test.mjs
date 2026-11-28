// Teste de regressão do mundo: se alguém mexer no shared/ e o mapa mudar, ESTE teste falha.
// Os valores abaixo foram gerados quando o shared/ foi provado idêntico ao código antigo do servidor e do cliente.
import crypto from "node:crypto";
import { criarPRNG } from "../shared/seed.js";
import { gerarMundo, isInRiver, isInSand } from "../shared/world.js";
import { luaMod, sortearLua } from "../shared/moons.js";

const ESPERADO = {
  "123456": {
    "recursos": 4742,
    "arbustos": 3734,
    "hashMundo": "ab48cf08859c3ee8"
  },
  "555555": {
    "recursos": 4703,
    "arbustos": 3772,
    "hashMundo": "88575aba525e2ab9"
  },
  "987654": {
    "recursos": 4820,
    "arbustos": 3588,
    "hashMundo": "9c71599f9b660c63"
  }
};
const PRNG_123456 = [0.38233304349705577, 0.7972629074938595, 0.9965302373748273];

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log("  ✗", m); } };
const hash = (s) => crypto.createHash("sha256").update(JSON.stringify(s)).digest("hex").slice(0, 16);

const r = criarPRNG(123456);
ok(PRNG_123456.every(v => r() === v), "PRNG mudou: todos os mapas existentes mudariam");

for (const [seed, esp] of Object.entries(ESPERADO)) {
  const m = gerarMundo(criarPRNG(Number(seed)));
  ok(m.recursos.length === esp.recursos, `seed ${seed}: ${m.recursos.length} recursos (esperado ${esp.recursos})`);
  ok(m.arbustos.length === esp.arbustos, `seed ${seed}: ${m.arbustos.length} arbustos (esperado ${esp.arbustos})`);
  ok(hash({ r: m.recursos, a: m.arbustos, al: m.algas }) === esp.hashMundo, `seed ${seed}: o mundo gerado MUDOU`);
  ok(m.recursos.every((x, i) => x.mapIdx === i), `seed ${seed}: mapIdx fora de ordem`);
  ok(JSON.stringify(gerarMundo(criarPRNG(Number(seed)))) === JSON.stringify(m), `seed ${seed}: não determinístico`);
  const nada = m.recursos.filter(x => isInRiver(x.x, x.y) && x.type !== "stick" ? true : false);
  ok(nada.length === 0, `seed ${seed}: recurso dentro do rio`);
}
ok(isInRiver(15000, 15000) && !isInSand(15000, 15000), "rio central");
ok(luaMod(null, "vel") === 1 && luaMod("super", "hp") === 1.15 && luaMod("full", "spawn") === 1, "luaMod");
ok(sortearLua(1, () => 0).id === "full", "sortearLua");

console.log(falhas ? `❌ shared: ${falhas} falhas` : "✅ shared: mundo, PRNG e luas iguais ao esperado");
process.exit(falhas ? 1 : 0);
