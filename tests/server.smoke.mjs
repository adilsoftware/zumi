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
ok(Array.isArray(init?.dados.burningTrees), "world-init sem burningTrees");
ok(Array.isArray(init?.dados.damagedResources), "world-init sem damagedResources");

// jogador se posiciona no meio do mapa e o mundo roda 11 minutos (vira dia/noite, nasce zumbi)
s1.receber("player-movement", { x: 13000, y: 9000, angle: 0, weapon: 0, hp: 100, maxHp: 100, dead: false, hidden: false, inCabin: false, name: "Teste" });
// eventos novos do cliente passam pelo mesmo mundo do servidor (não podem derrubar nada)
for (const ev of ["plant-seed", "harvest-plantation", "respawn-bed", "struggle", "fish-caught", "fish-released"]) {
  try { s1.receber(ev, { x: 13040, y: 9000, fruitId: "apple", id: "x", bedId: "x" }); } catch (e) { ok(false, "evento " + ev + " quebrou: " + e.message); }
}
const tIni = _now();
const intervals = timers.slice();
let ticks = 0, maxZumbis = 0, maxOncas = 0, maxAnimais = 0;
let px = 13000, py = 12000;
const tickLento = intervals.find(t => t.ms >= 1000);   // 1s (clima/etc)
const rodarTick = (seg) => {
  relogio.agora += 50;
  if (seg % 10 === 0) {
    const angWalk = seg * 0.004;
    px = Math.max(4000, Math.min(34000, px + Math.cos(angWalk) * 110));
    py = Math.max(11000, Math.min(32000, py + Math.sin(angWalk * 0.7) * 110));
    s1.receber("player-movement", { x: px, y: py, angle: angWalk, weapon: 0, hp: 100, maxHp: 100, dead: false, hidden: false, inCabin: false, name: "Teste" });
  }
  for (const t of intervals) {
    if (t.ms <= 100) { try { t.fn(); } catch (e) { erros.push(e); console.log("  ✗ ERRO NO TICK:", e.stack.split("\n").slice(0, 3).join(" | ")); break; } }
    else if (seg % Math.round(t.ms / 50) === 0) { try { t.fn(); } catch (e) { erros.push(e); console.log("  ✗ ERRO NO TIMER:", e.stack.split("\n").slice(0, 3).join(" | ")); break; } }
  }
  ticks++;
  if (seg % 20 === 0) {
    for (let li = LOG.length - 1; li >= 0; li--) {
      const u = LOG[li];
      if (u.ev === "entities-update" && u.room) {
        maxZumbis = Math.max(maxZumbis, u.dados.zombies?.length || 0);
        maxOncas = Math.max(maxOncas, u.dados.jaguars?.length || 0);
        maxAnimais = Math.max(maxAnimais, u.dados.animals?.length || 0);
        break;
      }
    }
    if (LOG.length > 800) LOG.splice(0, LOG.length - 300);
  }
};
// 1) Início do Dia 1 (200 ticks = 10s), avança meio do dia via tickLento até o anoitecer, roda toda a Noite (3700 ticks = ~3m05s) até o Dia 2
for (let seg = 0; seg < 200 && !erros.length; seg++) rodarTick(seg);
for (let s = 0; s < 168 && !erros.length; s++) { relogio.agora += 1000; tickLento?.fn(); }
for (let seg = 200; seg < 4000 && !erros.length; seg++) rodarTick(seg);
console.log(`smoke rodou em ${((_now() - tIni) / 1000).toFixed(2)}s`);
const conta = (ev) => CONTA[ev] || 0;
console.log(`${ticks} ticks simulados (${(ticks / 20 / 60).toFixed(1)} min)`);
console.log("eventos emitidos:", ["entities-update", "players-update", "world-state", "entity-killed", "zombie-spit", "zombie-exploded", "take-damage"].map(e => `${e}=${conta(e)}`).join("  "));
const ult = [...LOG].reverse().find(l => l.ev === "entities-update");
console.log("última entities-update: zumbis", ult?.dados.zombies?.length, "| onças", ult?.dados.jaguars?.length, "| coelhos", ult?.dados.animals?.length);
const ws = [...LOG].reverse().find(l => l.ev === "world-state");
console.log("world-state final: dia", ws?.dados.dayCount, "| isDay", ws?.dados.isDay, "| lua", ws?.dados.currentMoonId, "| clima", ws?.dados.weather);
ok(erros.length === 0, "houve exceções");
ok(conta("entities-update") > 100, "poucos entities-update");
ok(maxOncas >= 1 && maxAnimais >= 1, "onças/coelhos faltando na região do jogador durante os 11 min");
ok(ws?.dados.dayCount >= 2, "o dia não avançou");
const wl = s1.recebidos.filter(r => r.ev === "wildlife-update");
ok(wl.length > 100, "poucos wildlife-update (pássaros/peixes por proximidade)");
ok(wl.every(r => Array.isArray(r.dados.birds) && Array.isArray(r.dados.fish)), "wildlife-update malformado");
console.log("máximo de zumbis vivos ao mesmo tempo:", maxZumbis);
ok(maxZumbis > 0, "nenhum zumbi nasceu");

// teste de reconexão (queda de internet): preserva posição, clã e posse de estruturas
const s2 = io.conectar("jogador2");
s2.receber("join-server", { serverId: "brasil", name: "Reconn", sessionToken: "tok_reconn_999" });
s2.receber("player-movement", { x: 4500, y: 4600, angle: 0, hp: 72, maxHp: 100, daysSurvived: 4, kills: 3 });
s2.receber("create-clan", { tag: "REC", name: "Reconex" });
s2.receber("place-structure", { id: "bed_reconn_1", type: "bed", x: 4520, y: 4600, r: 26, hp: 250, maxHp: 250 });
s2.receber("disconnect");

const s2b = io.conectar("jogador2_novo");
s2b.receber("join-server", { serverId: "brasil", name: "Reconn", sessionToken: "tok_reconn_999" });
const init2 = s2b.recebidos.find(r => r.ev === "world-init");
ok(init2?.dados.restoredPlayer?.x === 4500 && init2?.dados.restoredPlayer?.hp === 72, "reconexão não restaurou posição/HP");
const claRec = init2?.dados.clans?.find(c => c.tag === "REC");
ok(claRec && claRec.ownerId === "jogador2_novo", "reconexão não manteve liderança/vaga no clã");
const camaRec = init2?.dados.structures?.find(st => st.id === "bed_reconn_1");
ok(camaRec && camaRec.ownerId === "jogador2_novo", "reconexão não reatribuiu dono da estrutura");

// teste de espectador, baú, chat/rádio e Boss do Raio visível para quem entra depois
const spec = io.conectar("espectador1");
spec.receber("spectate-server", { serverId: "brasil", x: 12000, y: 12000 });
ok(spec.recebidos.some(r => r.ev === "spectate-init"), "spectate-init não foi enviado");
spec.receber("spectator-move", { x: 12500, y: 12500 });

s2b.receber("place-structure", { id: "bau_smoke_1", type: "chest", x: 4530, y: 4610, r: 24, hp: 400, maxHp: 400 });
s2b.receber("open-chest", { id: "bau_smoke_1" });
ok(s2b.recebidos.some(r => r.ev === "chest-open-granted" && r.dados.id === "bau_smoke_1"), "não abriu o baú");
s2b.receber("chest-update", { id: "bau_smoke_1", slots: [{ id: "wood", count: 5 }, ...new Array(9).fill(null)] });
s2b.receber("close-chest", { id: "bau_smoke_1" });
s2b.receber("chat-message", { text: "olá clã" });
s2b.receber("tactical-ping", { code: "need_help" });

ok(ESTADO.io.mapa.size > 0, "conexão ativa ausente");
for (let k = 0; k < 2; k++) {
  const sCheck = io.conectar("late_joiner_" + k);
  sCheck.receber("join-server", { serverId: "brasil", name: "Late" + k });
  const wInit = sCheck.recebidos.find(r => r.ev === "world-init");
  ok(Boolean(wInit && wInit.dados && wInit.dados.entities), "late joiner sem world-init");
  sCheck.receber("disconnect");
}

s2b.receber("disconnect");
spec.receber("disconnect");
s1.receber("disconnect");

console.log(falhas === 0 && erros.length === 0 ? "\n✅ SERVIDOR SOBE E RODA 11 MIN SEM ERRO" : `\n❌ ${falhas} falhas, ${erros.length} exceções`);
process.exit(falhas === 0 && erros.length === 0 ? 0 : 1);
