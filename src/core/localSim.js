// 🎮 ADAPTADOR SINGLEPLAYER: roda o MESMO shared/sim/worldSim.js localmente no navegador.
// Os avisos do mundo passam pelo mesmo tratador do multiplayer (src/net/simEvents.js).
import { createWorldSim } from '../../shared/sim/worldSim.js';
import { birds, fishes, jaguars, state } from './state.js';
import { player } from '../entities/player.js';
import { setLocalSimBridge } from '../net/multiplayer.js';
import { aplicarExtrasMundo, tratarEventoSim } from '../net/simEvents.js';

const ID_LOCAL = "local";
let sim = null;

function copiarLista(destino, origem) {
    destino.length = 0;
    for (let i = 0; i < origem.length; i++) destino.push(origem[i]);
}

function sincronizarListas() {
    if (!sim) return;
    state.zombies = sim.zombies;
    state.animals = sim.animals;
    copiarLista(jaguars, sim.jaguars);
    // pássaros e peixes: o singleplayer enxerga o que está perto de você, igual ao que o servidor mandaria
    const eu = sim.players[ID_LOCAL];
    const px = eu ? eu.x : 0, py = eu ? eu.y : 0;
    const perto = (e) => Math.abs(e.x - px) < 1300 && Math.abs(e.y - py) < 1300;
    copiarLista(birds, sim.birds.filter(b => b.active && perto(b)).map(b => {
        if (!b.color) { b.color = "#ffcc00"; b.wingColor = "#e6b800"; }
        return b;
    }));
    copiarLista(fishes, sim.fish.filter(f => f.alive && perto(f)).map(f => { f.presoNoAnzol = Boolean(f.hookedBy); return f; }));
}

function copiarJogador() {
    const p = sim.players[ID_LOCAL];
    if (!p) return;
    p.x = player.x;
    p.y = player.y;
    p.angle = player.angle;
    p.hp = player.hp;
    p.maxHp = player.maxHp;
    p.dead = player.dead;
    p.hidden = player.hidden;
    p.inCabin = player.inCabin;
    p.bushSession = state.bushSession || 0;
    p.stamina = player.stamina;
    p.maxStamina = player.maxStamina;
    p.exhausted = player.exhausted;
    p.hook = (state.isFishing && player.attacking && player.anzolDestX != null && !isNaN(player.anzolDestX))
        ? { x: player.anzolDestX, y: player.anzolDestY } : null;
}

export function iniciarLocalSim(seed) {
    sim = createWorldSim({
        seed,
        onEmit: (ev, data) => tratarEventoSim(ev, data, { meuId: ID_LOCAL, ehRede: false })
    });

    sim.players[ID_LOCAL] = { x: player.x, y: player.y, angle: player.angle, hp: player.hp, maxHp: player.maxHp,
        dead: false, hidden: false, inCabin: false, bushSession: 0, stamina: 100, maxStamina: 100,
        exhausted: false, hook: null, fishOn: null, pinnedBy: null };
    copiarJogador();

    setLocalSimBridge({
        placeStructure: (obj) => sim && sim.placeStructure(obj),
        damageStructure: (id, hp) => sim && sim.damageStructure(id, hp),
        destroyStructure: (id) => sim && sim.destroyStructure(id),
        destroyResource: (mapIdx, type) => sim && sim.destroyResource(mapIdx, type, Date.now()),
        pickBush: (bushIdx) => sim && sim.pickBush(bushIdx, Date.now()),
        clientEvent: (ev, data) => sim && sim.clientEvent(ID_LOCAL, ev, data, Date.now())
    });

    aplicarExtrasMundo(sim.getWorldExtras());
    sincronizarListas();
}

export function tickLocalSim(dt, agora, passouUmSegundo) {
    if (!sim) return;
    copiarJogador();
    if (passouUmSegundo) sim.tickSecond(agora);
    sim.tickStep(dt, agora);
    sincronizarListas();
}

export function localSimHitEntity(kind, id, damage) {
    if (!sim) return;
    sim.hitEntity(kind, id, damage, ID_LOCAL, Date.now());
}
