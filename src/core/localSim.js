// 🎮 ADAPTADOR SINGLEPLAYER: roda o MESMO shared/sim/worldSim.js localmente no navegador.
// Os avisos do mundo passam pelo mesmo tratador do multiplayer (src/net/simEvents.js).
import { createWorldSim } from '../../shared/sim/worldSim.js';
import { birds, bees, fishes, jaguars, state } from './state.js';
import { player } from '../entities/player.js';
import { setLocalSimBridge } from '../net/multiplayer.js';
import { aplicarExtrasMundo, tratarEventoSim } from '../net/simEvents.js';

const ID_LOCAL = "local";
let sim = null;
let lastFaunaSyncAt = 0;
let lastFaunaX = -99999;
let lastFaunaY = -99999;

function copiarLista(destino, origem) {
    destino.length = 0;
    for (let i = 0; i < origem.length; i++) destino.push(origem[i]);
}

function sincronizarListas(forcarFauna = false, agora = Date.now()) {
    if (!sim) return;
    state.zombies = sim.zombies;
    state.wolves = sim.wolves;
    state.animals = sim.animals;
    copiarLista(jaguars, sim.jaguars);

    const eu = sim.players[ID_LOCAL];
    const px = eu ? eu.x : 0, py = eu ? eu.y : 0;
    const moveuMuito = Math.abs(px - lastFaunaX) > 400 || Math.abs(py - lastFaunaY) > 400;

    if (!forcarFauna && !moveuMuito && agora - lastFaunaSyncAt < 150) {
        for (let i = 0; i < fishes.length; i++) {
            fishes[i].presoNoAnzol = Boolean(fishes[i].hookedBy);
        }
        return;
    }
    lastFaunaSyncAt = agora;
    lastFaunaX = px;
    lastFaunaY = py;

    // pássaros e peixes: o singleplayer enxerga o que está perto de você, igual ao que o servidor mandaria

    birds.length = 0;
    for (let i = 0; i < sim.birds.length; i++) {
        const b = sim.birds[i];
        if (b.active && Math.abs(b.x - px) < 1300 && Math.abs(b.y - py) < 1300) {
            if (!b.color) { b.color = "#ffcc00"; b.wingColor = "#e6b800"; }
            birds.push(b);
        }
    }

    fishes.length = 0;
    for (let i = 0; i < sim.fish.length; i++) {
        const f = sim.fish[i];
        if (f.alive && Math.abs(f.x - px) < 1300 && Math.abs(f.y - py) < 1300) {
            f.presoNoAnzol = Boolean(f.hookedBy);
            fishes.push(f);
        }
    }

    bees.length = 0;
    for (let i = 0; i < sim.bees.length; i++) {
        const b = sim.bees[i];
        if (b.active && b.state !== "inside" && Math.abs(b.x - px) < 1300 && Math.abs(b.y - py) < 1300) {
            bees.push(b);
        }
    }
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
    p.moving = Boolean(player.isMoving);
    p.daysSurvived = player.daysSurvived || 1;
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
        damageResource: (mapIdx, hp) => sim && sim.damageResource(mapIdx, hp, Date.now()),
        destroyResource: (mapIdx, type) => sim && sim.destroyResource(mapIdx, type, Date.now()),
        pickBush: (bushIdx) => sim && sim.pickBush(bushIdx, Date.now()),
        clientEvent: (ev, data) => sim && sim.clientEvent(ID_LOCAL, ev, data, Date.now())
    });

    aplicarExtrasMundo(sim.getWorldExtras());
    sincronizarListas(true, Date.now());
}

export function tickLocalSim(dt, agora, passouUmSegundo) {
    if (!sim) return;
    copiarJogador();
    if (passouUmSegundo) sim.tickSecond(agora);
    sim.tickStep(dt, agora);
    sincronizarListas(false, agora);
}

export function localSimHitEntity(kind, id, damage, burn = false) {
    if (!sim) return;
    sim.hitEntity(kind, id, damage, ID_LOCAL, Date.now(), burn);
}
