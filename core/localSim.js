// 🎮 ADAPTADOR SINGLEPLAYER: roda o MESMO shared/sim/worldSim.js localmente no navegador.
// Os avisos do mundo passam pelo mesmo tratador do multiplayer (src/net/simEvents.js).
import { createWorldSim } from '../../shared/sim/worldSim.js';
import { birds, bees, fishes, jaguars, state } from './state.js';
import { player } from '../entities/player.js';
import { weapons } from '../data/weapons.js';
import { dadosDoAnzol, setLocalSimBridge } from '../net/multiplayer.js';
import { aplicarExtrasMundo, tratarEventoSim } from '../net/simEvents.js';

const ID_LOCAL = "local";
let sim = null;
let lastFaunaSyncAt = 0;
let lastFaunaX = -99999;
let lastFaunaY = -99999;
const _localAnimalsBuf = [];

function copiarLista(destino, origem) {
    destino.length = 0;
    for (let i = 0; i < origem.length; i++) destino.push(origem[i]);
}

function sincronizarListas(forcarFauna = false, agora = Date.now()) {
    if (!sim) return;
    state.zombies = sim.zombies;
    state.wolves = sim.wolves;

    _localAnimalsBuf.length = 0;
    for (let i = 0; i < sim.animals.length; i++) _localAnimalsBuf.push(sim.animals[i]);
    if (sim.fauna) {
        const caps = sim.fauna.capivaras.lista;
        for (let i = 0; i < caps.length; i++) _localAnimalsBuf.push(caps[i]);
        const jacs = sim.fauna.jacares.lista;
        for (let i = 0; i < jacs.length; i++) _localAnimalsBuf.push(jacs[i]);
    }
    state.animals = _localAnimalsBuf;

    state.pocoes = sim.pocoes;
    copiarLista(jaguars, sim.jaguars);

    const eu = sim.players[ID_LOCAL];
    const px = eu ? eu.x : 0, py = eu ? eu.y : 0;
    const moveuMuito = Math.abs(px - lastFaunaX) > 250 || Math.abs(py - lastFaunaY) > 250;

    if (!forcarFauna && !moveuMuito && agora - lastFaunaSyncAt < 120) {
        for (let i = 0; i < fishes.length; i++) {
            fishes[i].presoNoAnzol = Boolean(fishes[i].hookedBy);
        }
        return;
    }
    lastFaunaSyncAt = agora;
    lastFaunaX = px;
    lastFaunaY = py;

    // pássaros, peixes e abelhas: o singleplayer enxerga o que está perto de você, igual ao que o servidor mandaria
    filtrarProximos(sim.birds, birds, px, py,
        (b) => b.active,
        (b) => { if (!b.color) { b.color = "#ffcc00"; b.wingColor = "#e6b800"; } }
    );
    filtrarProximos(sim.fish, fishes, px, py,
        (f) => f.alive,
        (f) => { f.presoNoAnzol = Boolean(f.hookedBy); }
    );
    filtrarProximos(sim.bees, bees, px, py,
        (b) => b.active && b.state !== "inside"
    );
}

function filtrarProximos(origem, destino, px, py, ativoFn, prepFn = null) {
    destino.length = 0;
    for (let i = 0; i < origem.length; i++) {
        const item = origem[i];
        if (ativoFn(item) && Math.abs(item.x - px) < 1550 && Math.abs(item.y - py) < 1550) {
            if (prepFn) prepFn(item);
            destino.push(item);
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
    p.weapon = player.weapon;
    p.accessory = player.accessory || null;
    p.torchLit = Boolean(player.accessory === "torch" || weapons[player.weapon]?.style === "torch");
    p.hasTorch = p.torchLit;
    p.hook = dadosDoAnzol();
}

export function iniciarLocalSim(seed) {
    lastFaunaSyncAt = 0;
    lastFaunaX = -99999;
    lastFaunaY = -99999;
    sim = createWorldSim({
        seed,
        onEmit: (ev, data) => tratarEventoSim(ev, data, { meuId: ID_LOCAL, ehRede: false })
    });

    sim.players[ID_LOCAL] = { x: player.x, y: player.y, angle: player.angle, hp: player.hp, maxHp: player.maxHp,
        dead: false, hidden: false, inCabin: false, bushSession: 0, stamina: 100, maxStamina: 100,
        exhausted: false, moving: false, daysSurvived: player.daysSurvived || 1,
        hook: null, fishOn: null, pinnedBy: null };
    copiarJogador();

    setLocalSimBridge({
        placeStructure: (obj) => sim && sim.placeStructure(obj),
        damageStructure: (id, hp) => sim && sim.damageStructure(id, hp),
        destroyStructure: (id) => sim && sim.destroyStructure(id),
        damageResource: (mapIdx, hp) => sim && sim.damageResource(mapIdx, hp, Date.now(), ID_LOCAL),
        destroyResource: (mapIdx, type) => sim && sim.destroyResource(mapIdx, type, Date.now(), ID_LOCAL),
        pickBush: (bushIdx) => sim && sim.pickBush(bushIdx, Date.now()),
        clientEvent: (ev, data) => sim && sim.clientEvent(ID_LOCAL, ev, data, Date.now())
    });

    const agoraInit = Date.now();
    aplicarExtrasMundo(sim.getWorldExtras());
    sincronizarListas(true, agoraInit);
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
