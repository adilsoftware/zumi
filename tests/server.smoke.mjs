// Sobe o server/index.js REAL com express/socket.io falsos, conecta jogadores falsos e deixa o tick rodar.
import { ESTADO, LOG, CONTA } from "socket.io";

process.env.PORT = "0";
const t0 = Date.now();
const relogio = { agora: t0 };
const _now = Date.now;
Date.now = () => relogio.agora;           // relógio controlado: 1 tick = 50ms simulados

// captura os setInterval do servidor
const timers = [];
const _si = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };

const erros = [];
process.on("uncaughtException", e => { erros.push(e); console.log("  ✗ EXCEÇÃO:", e.stack.split("\n").slice(0, 3).join(" | ")); });

await import(process.env.SERVER_FILE || "../server/index.js");
const io = ESTADO.io;
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log("  ✗ FALHOU:", m); } };

console.log("servidor subiu; timers registrados:", timers.map(t => t.ms + "ms").join(", "));

// jogador entra na sala "brasil"
const s1 = io.conectar("jogador1");
s1.receber("join-server", { serverId: "brasil", name: "Teste" });
const init = s1.recebidos.find(r => r.ev === "world-init");
ok(!!init, "world-init não foi enviado");
console.log("world-init: seed", init?.dados.seed, "| estruturas", init?.dados.structures?.length, "| entidades", Object.keys(init?.dados.entities || {}).join(","));
ok(Number.isFinite(init?.dados.seed), "seed inválida");
ok(Array.isArray(init?.dados.tocas), "world-init sem lista de tocas");
ok(Array.isArray(init?.dados.plantations), "world-init sem plantações");

// jogador se posiciona no meio do mapa e o mundo roda 11 minutos (vira dia/noite, nasce zumbi)
s1.receber("player-movement", { x: 13000, y: 9000, angle: 0, weapon: 0, hp: 100, maxHp: 100, dead: false, hidden: false, inCabin: false, name: "Teste" });
// eventos novos do cliente passam pelo mesmo mundo do servidor (não podem derrubar nada)
for (const ev of ["plant-seed", "harvest-plantation", "respawn-bed", "struggle", "fish-caught", "fish-released"]) {
  try { s1.receber(ev, { x: 13040, y: 9000, fruitId: "apple", id: "x", bedId: "x" }); } catch (e) { ok(false, "evento " + ev + " quebrou: " + e.message); }
}
const intervals = timers.slice();
let ticks = 0, maxZumbis = 0;
const tickLento = intervals.find(t => t.ms >= 1000);   // 1s (clima/etc)
for (let seg = 0; seg < 11 * 60 * 20; seg++) {            // 20 ticks/s * 360s
  relogio.agora += 50;
  for (const t of intervals) {
    if (t.ms <= 100) { try { t.fn(); } catch (e) { erros.push(e); console.log("  ✗ ERRO NO TICK:", e.stack.split("\n").slice(0, 3).join(" | ")); break; } }
    else if (seg % Math.round(t.ms / 50) === 0) { try { t.fn(); } catch (e) { erros.push(e); console.log("  ✗ ERRO NO TIMER:", e.stack.split("\n").slice(0, 3).join(" | ")); break; } }
  }
  ticks++;
  if (seg % 20 === 0) { const u = [...LOG].reverse().find(l => l.ev === "entities-update" && l.room); if (u) maxZumbis = Math.max(maxZumbis, u.dados.zombies?.length || 0); if (LOG.length > 4000) LOG.splice(0, LOG.length - 2000); }
  if (erros.length) break;
}
const conta = (ev) => CONTA[ev] || 0;
console.log(`${ticks} ticks simulados (${(ticks / 20 / 60).toFixed(1)} min)`);
console.log("eventos emitidos:", ["entities-update", "players-update", "world-state", "entity-killed", "zombie-spit", "zombie-exploded", "take-damage"].map(e => `${e}=${conta(e)}`).join("  "));
const ult = [...LOG].reverse().find(l => l.ev === "entities-update");
console.log("última entities-update: zumbis", ult?.dados.zombies?.length, "| onças", ult?.dados.jaguars?.length, "| coelhos", ult?.dados.animals?.length);
const ws = [...LOG].reverse().find(l => l.ev === "world-state");
console.log("world-state final: dia", ws?.dados.dayCount, "| isDay", ws?.dados.isDay, "| lua", ws?.dados.currentMoonId, "| clima", ws?.dados.weather);
ok(erros.length === 0, "houve exceções");
ok(conta("entities-update") > 100, "poucos entities-update");
ok(ult?.dados.jaguars?.length === 10 && ult?.dados.animals?.length >= 10, "onças/coelhos faltando (onças caçam coelhos, então não exigimos 20)");
ok(ws?.dados.dayCount >= 2, "o dia não avançou");
const wl = s1.recebidos.filter(r => r.ev === "wildlife-update");
ok(wl.length > 100, "poucos wildlife-update (pássaros/peixes por proximidade)");
ok(wl.every(r => Array.isArray(r.dados.birds) && Array.isArray(r.dados.fish)), "wildlife-update malformado");
console.log("máximo de zumbis vivos ao mesmo tempo:", maxZumbis);
ok(maxZumbis > 0, "nenhum zumbi nasceu");
console.log(falhas === 0 && erros.length === 0 ? "\n✅ SERVIDOR SOBE E RODA 11 MIN SEM ERRO" : `\n❌ ${falhas} falhas, ${erros.length} exceções`);
process.exit(falhas === 0 && erros.length === 0 ? 0 : 1);
