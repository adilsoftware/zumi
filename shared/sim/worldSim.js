// 🧠 SIMULAÇÃO UNIFICADA DO MUNDO (Servidor Multiplayer + Cliente Singleplayer)
import {
    MAP, SNOW_BIOME_Y,
    DAY_DURATION, NIGHT_DURATION, BLOOD_MOON_DURATION, BLOOD_MOON_CHANCE
} from "../constants.js";
import { criarPRNG } from "../seed.js";
import { sortearLua } from "../moons.js";
import { gridInsert, gridNearby, gridRemove } from "../grid.js";
import {
    gerarMundo, pontoEmAgua, pontoEmAreia, pontoEmLama, pontoEmMontanha, pontoEmPantano,
    pontoEmRioCongelado, distanciaAguaLayout, pontoAleatorioNaAgua, pontoNoBiomaFrio
} from "../world.js";
import { ONCA, estadoInicialOnca, atualizarOnca, provocarOnca, aliviarPin } from "./onca.js";
import { alertarMatilha, atualizarLobos, criarLobo, criarEstadoLobos, criarToca } from "./lobo.js";
import { resolverColisoesEntre, resolverColisoesGrupo } from "./colisoes.js";
import { criarCoelhosSim } from "./coelho.js";
import { criarPassarosSim } from "./passaro.js";
import { criarPeixesSim, itemDoPeixe } from "./peixe.js";
import { criarZumbisSim } from "./zumbi.js";
import { criarAbelhasSim } from "./abelha.js";
import { ESTRUTURAS_PASSAVEIS, empurrarDeCirculo, rumoComDesvio } from "./colisaoObstaculos.js";
import { criarFaunaSim } from "./fauna.js";
import { RACAS_LOBO, RACAS_ONCA, RACAS_SABER, distCor, fatorDanoGenes, herdarGenes, sortearGenes } from "./genetica.js";

export { ONCA };
const FRUTAS_SEMENTE = ["apple", "grape", "pepper", "blueberry"];
const MAX_JAGUARS = 28;
const MAX_PLANTATIONS_TOTAL = 320;
const MAX_PLANTATIONS_PER_PLAYER = 35;
const MAX_DROPS_TOTAL = 240;
const MAX_DROPS_PER_PLAYER = 35;
const MAX_STRUCTURES_TOTAL = 1200;
const MAX_STRUCTURES_PER_PLAYER = 180;
const TEMPO_CRESCIMENTO_ONCA_MS = 210000;   // 3,5 min
const ESTRUTURAS_BLOQUEIO = new Set(["wall_wood", "gate_wood", "campfire", "campfire_coal", "chest"]);
const ESTRUTURAS_ANIMAL_BLOQUEIO = new Set(["wall_wood", "gate_wood", "campfire", "campfire_coal", "chest", "cabin", "bed"]);
const ESTRUTURAS_DROP_SEGURO = new Set(["loot_bag", "gravestone", "dropped_item"]);

function gerarObstaculos(seed) {
    const mundo = gerarMundo(criarPRNG(seed), seed);
    const obsGrid = new Map();
    const resByIdx = {};
    const colmeias = [];
    for (const r of mundo.recursos) {
        if (r.type === "tree" && r.hasHive) {
            colmeias.push({ mapIdx: r.mapIdx, x: r.x, y: r.y, r: r.r });
        }
        const maxHp = r.type === "tree" ? (r.r >= 70 ? 200 : 100)
            : (r.type === "palm" ? 150
            : (r.type === "diamond" ? 210
            : (r.type === "coal" ? 95
            : (r.type === "gold" ? 134
            : (r.type === "iron" ? 170
            : (r.type === "stick" ? 1 : 100))))));
        const colR = r.colR ?? r.r;
        const item = { type: r.type, x: r.x, y: r.y, r: colR, origColR: colR, mapIdx: r.mapIdx, origR: r.r, hp: maxHp, maxHp, stage: 2, growAt: 0 };
        resByIdx[r.mapIdx] = item;
        if (r.type !== "stick") gridInsert(obsGrid, item);
    }
    const rngAgua = seed != null ? criarPRNG(String(seed) + "_water") : Math.random;
    const abrigosPeixe = mundo.algas.map(a => ({ x: a.x, y: a.y }));
    for (let i = 0; i < 240; i++) {
        const posW = pontoAleatorioNaAgua(rngAgua, mundo.layout, false);
        const tipo = rngAgua() < 0.42 ? "lily" : "sub_rock";
        rngAgua(); // r
        rngAgua(); // angle
        if (tipo === "lily") {
            rngAgua(); // hasFlower
            rngAgua(); // flowerColor
            abrigosPeixe.push({ x: posW.x, y: posW.y });
        }
    }

    const bushGrid = new Map();
    const arbustosLista = mundo.arbustos.map((b, idx) => {
        const item = { idx, x: b.x, y: b.y, r: b.r, variante: b.variante };
        gridInsert(bushGrid, item);
        return item;
    });

    return {
        layout: mundo.layout,
        obsGrid,
        resByIdx,
        bushGrid,
        arbustos: arbustosLista,
        flores: mundo.flores || [],
        colmeias,
        abrigosPeixe
    };
}
function acharSpawnLivre(layout, evitarFrio = false) {
    for (let i = 0; i < 80; i++) {
        const x = Math.random() * MAP;
        const y = Math.random() * MAP;
        if (evitarFrio && pontoNoBiomaFrio(layout, x, y)) continue;
        if (!pontoEmAgua(layout, x, y) && !pontoEmMontanha(layout, x, y, 40)) return { x, y };
    }
    return { x: MAP / 2, y: MAP / 2 };
}

function verificarPanicoOnca(j, now = Date.now()) {
    if (j.panicChecked || !j.alive || j.hp <= 0 || j.isBlackMiniBoss) return;
    const limiar = j.isSabertooth ? 0.08 : 0.10;
    if (j.hp < j.maxHp * limiar) {
        j.panicChecked = true;
        const chanceFuga = j.isSabertooth ? 0.22 : 0.55;
        j.fleeing = Math.random() < chanceFuga;
        if (j.fleeing && j.isSabertooth) {
            j.fleeAdrenalineUntil = now + 3200; // arrancada de adrenalina antes de mancar
        }
    }
}

export function createWorldSim({ seed, onEmit, onRecordPos = null }) {
    const emit = onEmit || (() => {});
    const obstaculos = gerarObstaculos(seed);
    const flowerGrid = new Map();
    for (let i = 0; i < obstaculos.flores.length; i++) {
        const fl = obstaculos.flores[i];
        const key = `${Math.floor(fl.x / 500)},${Math.floor(fl.y / 500)}`;
        let cell = flowerGrid.get(key);
        if (!cell) { cell = []; flowerGrid.set(key, cell); }
        cell.push(fl);
    }
    const isInRiver = (x, y) => pontoEmAgua(sim.layout, x, y);
    const isInSand = (x, y) => pontoEmAreia(sim.layout, x, y);
    const isInSwamp = (x, y) => pontoEmPantano(sim.layout, x, y);
    const isInMud = (x, y) => pontoEmLama(sim.layout, x, y);
    const inMountain = (x, y, pad = 20) => pontoEmMontanha(sim.layout, x, y, pad);
    const distanciaAgua = (x, y) => distanciaAguaLayout(sim.layout, x, y);

    const sim = {
        seed,
        layout: obstaculos.layout,
        obsGrid: obstaculos.obsGrid,
        resByIdx: obstaculos.resByIdx,
        bushGrid: obstaculos.bushGrid,
        flowerGrid,
        arbustos: obstaculos.arbustos,
        arbustosFlow: obstaculos.arbustos.filter(b => b.variante === "flowered"),
        flores: obstaculos.flores,
        colmeias: obstaculos.colmeias,
        abrigosPeixe: obstaculos.abrigosPeixe || [],
        bees: [],
        players: {},
        structures: {},
        destroyedResources: {},
        damagedResources: {},
        movedResources: {},
        pickedBushes: {},
        burningBushes: {},
        burnedBushes: {},
        burningTrees: {},
        burningStructures: {},
        worldTime: 0,
        isDay: true,
        dayCount: 1,
        isBloodMoon: false,
        bloodMoonTimer: 0,
        lastBloodMoonDay: -99,
        currentMoonId: null,
        nightTempProfile: "mild",
        weather: "clear",
        weatherTimer: 120 + Math.random() * 60,
        nextLightningAt: 0,
        zombieSpawnTimer: 0,
        zombies: [],
        wolves: [],
        jaguars: [],
        animals: [],
        nextEntityId: 1,
        fireZones: [],
        toxicClouds: [],
        pocoes: [],
        tocas: [],
        wolfDens: [],
        nests: [],
        plantations: {},
        birds: [],
        fish: [],
        lastStruggleAt: {}
    };
    // 🗺️ Grid espacial de estruturas (reconstruído 1x por tick; evita varrer 1200 estruturas por entidade)
    const ST_CELL = 256;
    const stGrid = new Map();
    const stGridAtivas = [];
    const _estPertoBuf = [];
    const _bushFogoBuf = [];
    const _obsFogoBuf = [];
    const _bushOncaBuf = [];
    const fogueirasEstruturas = [];
    const _firesPool = [];
    const _firesOncaBuf = [];
    function pushFireOnca(x, y, r, isLightning) {
        const idx = _firesOncaBuf.length;
        let f = _firesPool[idx];
        if (!f) { f = { x: 0, y: 0, r: 0, isLightning: false }; _firesPool[idx] = f; }
        f.x = x; f.y = y; f.r = r; f.isLightning = isLightning;
        _firesOncaBuf.push(f);
    }
    function compactarAtivos(lista, ativoProp) {
        let w = 0;
        for (let i = 0; i < lista.length; i++) {
            if (lista[i][ativoProp]) lista[w++] = lista[i];
        }
        lista.length = w;
    }
    sim._stDirty = true;
    function reconstruirGridEstruturas() {
        if (!sim._stDirty) return;
        sim._stDirty = false;
        for (let i = 0; i < stGridAtivas.length; i++) stGridAtivas[i].length = 0;
        stGridAtivas.length = 0;
        fogueirasEstruturas.length = 0;
        for (const id in sim.structures) {
            const st = sim.structures[id];
            const key = Math.floor(st.x / ST_CELL) * 1024 + Math.floor(st.y / ST_CELL);
            let cell = stGrid.get(key);
            if (!cell) { cell = []; stGrid.set(key, cell); }
            if (cell.length === 0) stGridAtivas.push(cell);
            cell.push(st);
            if (st.type === "campfire" || st.type === "campfire_coal") {
                fogueirasEstruturas.push({ x: st.x, y: st.y, r: st.type === "campfire_coal" ? 230 : 170 });
            }
        }
    }
    // Estruturas cujo centro está dentro da caixa x±raio, y±raio. Use raio >= (maior r de estrutura + r da entidade).
    // ATENÇÃO: retorna buffer reutilizado; não guardar referência nem chamar de forma aninhada.
    function estruturasPerto(x, y, raio) {
        _estPertoBuf.length = 0;
        const x0 = Math.floor((x - raio) / ST_CELL), x1 = Math.floor((x + raio) / ST_CELL);
        const y0 = Math.floor((y - raio) / ST_CELL), y1 = Math.floor((y + raio) / ST_CELL);
        for (let cx = x0; cx <= x1; cx++) {
            for (let cy = y0; cy <= y1; cy++) {
                const cell = stGrid.get(cx * 1024 + cy);
                if (!cell || cell.length === 0) continue;
                for (let i = 0; i < cell.length; i++) _estPertoBuf.push(cell[i]);
            }
        }
        return _estPertoBuf;
    }

    function destruirEstruturaSim(res) {
        if (!res || !sim.structures[res.id]) return;
        delete sim.structures[res.id];
        sim._stDirty = true;
        emit("structure-destroyed", { id: res.id });
        if (res.type === "chest" && Array.isArray(res.slots) && res.slots.some(s => s)) {
            const bag = {
                type: "loot_bag",
                x: res.x, y: res.y, r: 18, hp: 1, maxHp: 1,
                id: "bag_" + (sim.nextEntityId++),
                slots: res.slots.map(s => s ? { ...s } : null)
            };
            sim.structures[bag.id] = bag;
            sim._stDirty = true;
            emit("structure-placed", bag);
        }
    }
    // Dano em estrutura vindo da simulação: destrói ou avisa os clientes
    function danoEstrutura(st, dano) {
        if (!sim.structures[st.id]) return;
        st.hp -= dano;
        if (st.hp <= 0) destruirEstruturaSim(st);
        else emit("structure-damaged", { id: st.id, hp: Math.round(st.hp) });
    }
    function danoCoelho(a, dano) {
        if (!a.alive) return;
        a.hp -= dano;
        if (a.hp <= 0) { a.hp = 0; a.alive = false; matarEntidade("animal", a); }
    }
    const ctxEspecies = { sim, emit, isInRiver, inMountain, acharSpawnLivre, danoCoelho };
    const coelhos = criarCoelhosSim(ctxEspecies);
    const passaros = criarPassarosSim(ctxEspecies);
    const peixes = criarPeixesSim(ctxEspecies);
    const { criarCoelho } = coelhos;
    const { criarPassaro, acharFloresPerto } = passaros;
    const { criarPeixe } = peixes;
    const abelhas = criarAbelhasSim({ sim, emit, isInRiver, acharFloresPerto });
    const estadoLobos = criarEstadoLobos();
    const fauna = criarFaunaSim({
        sim, emit, isInRiver, isInSwamp, isInMud, inMountain, acharSpawnLivre,
        empurrarDeObstaculos, estruturasPerto, ESTRUTURAS_BLOQUEIO: ESTRUTURAS_ANIMAL_BLOQUEIO, danoCoelho,
        danoZumbi: (z, d) => zumbis.danoZumbi(z, d)
    });
    sim.fauna = fauna;
    const zumbis = criarZumbisSim({
        sim, emit, isInRiver, inMountain, estruturasPerto, empurrarDeObstaculos,
        danoEstrutura, danoCoelho, danoNaOnca, ESTRUTURAS_BLOQUEIO
    });


    function acharSpawnFrio(layout) {
        for (let i = 0; i < 90; i++) {
            const x = 120 + Math.random() * (MAP - 240);
            const y = 120 + Math.random() * (SNOW_BIOME_Y + 600);
            if (!pontoNoBiomaFrio(layout, x, y)) continue;
            if (pontoEmAgua(layout, x, y) || pontoEmMontanha(layout, x, y, 45)) continue;
            let pertoJogador = false;
            for (const pid in sim.players) {
                const p = sim.players[pid];
                if (p && !p.dead && Math.hypot(p.x - x, p.y - y) < 850) { pertoJogador = true; break; }
            }
            if (!pertoJogador || i >= 75) return { x, y };
        }
        return { x: MAP / 2, y: Math.round(SNOW_BIOME_Y * 0.42) };
    }

    function criarMatilhaLobos() {
        let centro = acharSpawnFrio(sim.layout);
        for (let tent = 0; tent < 12; tent++) {
            const cand = acharSpawnFrio(sim.layout);
            let pertoOutraToca = false;
            for (let ti = 0; ti < sim.wolfDens.length; ti++) {
                const td = sim.wolfDens[ti];
                if (Math.hypot(cand.x - td.x, cand.y - td.y) < 1250) { pertoOutraToca = true; break; }
            }
            if (!pertoOutraToca) { centro = cand; break; }
        }
        const packId = "pack_" + (sim.nextEntityId++);
        sim.wolfDens.push(criarToca({ x: centro.x, y: centro.y, packId }));
        const basePack = sortearGenes(RACAS_LOBO);
        const qtd = 3 + Math.floor(Math.random() * 3); // 3 a 5 lobos por grupo
        const flancos = [0, -0.65, 0.65, -1.25, 1.25];
        for (let i = 0; i < qtd; i++) {
            const ang = (Math.PI * 2 / qtd) * i;
            const d = i === 0 ? 0 : 48 + Math.random() * 40;
            const wx = Math.max(80, Math.min(MAP - 80, centro.x + Math.cos(ang) * d));
            const wy = Math.max(80, Math.min(MAP - 80, centro.y + Math.sin(ang) * d));
            if (isInRiver(wx, wy) || inMountain(wx, wy, 30)) continue;
            const genesLobo = i === 0 ? basePack : herdarGenes(basePack, sortearGenes(RACAS_LOBO), RACAS_LOBO);
            sim.wolves.push(criarLobo({
                packId,
                isAlpha: i === 0,
                genes: genesLobo,
                x: wx,
                y: wy,
                flankAngle: flancos[i % flancos.length],
                slotAngle: ang,
                slotDist: 58 + (i % 3) * 18
            }, () => sim.nextEntityId++));
        }
    }

    function criarOnca(opts = {}) {
        const isBaby = Boolean(opts.isBaby);
        let pos;
        if (opts.x !== undefined) {
            pos = { x: opts.x, y: opts.y };
        } else if (opts.biome === "cold") {
            pos = acharSpawnFrio(sim.layout);
        } else {
            pos = acharSpawnLivre(sim.layout, opts.biome === "temperate");
        }
        const now = opts.now || Date.now();
        const noFrio = pontoNoBiomaFrio(sim.layout, pos.x, pos.y);
        const homeBiome = opts.homeBiome || (noFrio ? "cold" : "temperate");
        const isSabertooth = opts.isSabertooth !== undefined
            ? Boolean(opts.isSabertooth)
            : (noFrio && Math.random() < 0.62);
        let genes = opts.genes;
        if (!genes) {
            if (isSabertooth) {
                genes = sortearGenes(RACAS_SABER);
            } else if (noFrio) {
                const baseNeve = RACAS_ONCA[3];
                genes = { ...baseNeve, sz: Number((baseNeve.sz + (Math.random() - 0.5) * 0.1).toFixed(2)), sp: baseNeve.sp, iq: 0.5, ag: 0 };
            } else {
                genes = sortearGenes(RACAS_ONCA);
            }
        }
        const isBlackMiniBoss = Boolean(opts.isBlackMiniBoss);
        const szJ = genes.sz || 1;
        const hpBase = isBlackMiniBoss ? 900 : (isSabertooth ? 720 : 460);
        const hpAdulto = isBlackMiniBoss ? 900 : Math.round(hpBase * (0.88 + (szJ - 0.88) * 0.85));
        const hpOnca = isBaby ? (isBlackMiniBoss ? 290 : Math.round((isSabertooth ? 220 : 170) * szJ)) : hpAdulto;
        const velBase = isBaby ? (isBlackMiniBoss ? 2.75 : 2.45) : (isBlackMiniBoss ? 3.65 : (isSabertooth ? 3.38 : 3.22));
        const novaOnca = {
            id: "j_" + (sim.nextEntityId++),
            x: pos.x, y: pos.y, r: isBaby ? (isBlackMiniBoss ? 18 : Math.round(16 * szJ)) : (isBlackMiniBoss ? 28 : Math.round((isSabertooth ? 26 : 25) * szJ)),
            hp: hpOnca, maxHp: hpOnca, adultMaxHp: hpAdulto, alive: true,
            isSabertooth,
            isBlackMiniBoss,
            noBreed: Boolean(opts.noBreed || isBlackMiniBoss),
            homeBiome,
            genes,
            angle: Math.random() * Math.PI * 2,
            speed: velBase * (genes.sp || 1),
            estado: "vadiando",
            timer: 3 + Math.random() * 5,
            lastDash: now,
            dashEndTime: 0,
            isDashing: false,
            ...estadoInicialOnca(),
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_ONCA_MS : 0,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 12000, courtWith: null, courtSec: 0
        };
        sim.jaguars.push(novaOnca);
        return novaOnca;
    }
    const _obsPushBuf = [];
    function empurrarDeObstaculos(ent, radiusEnt) {
        let colidiuAng = null;
        const perto = gridNearby(sim.obsGrid, ent.x, ent.y, _obsPushBuf);
        for (let i = 0; i < perto.length; i++) {
            const obs = perto[i];
            if (obs._moved || sim.destroyedResources[obs.mapIdx]) continue;
            const ang = empurrarDeCirculo(ent, obs.x, obs.type === "palm" ? obs.y + 10 : obs.y, radiusEnt + obs.r);
            if (ang !== null) colidiuAng = ang;
        }
        return colidiuAng;
    }

    function danoNaOnca(j, dano, quem = null, now = Date.now()) {
        j.hp -= dano;
        if (quem && j.hp > 0) provocarOnca(j, quem, now);
        if (j.hp <= 0) {
            j.hp = 0;
            j.alive = false;
            soltarPresaDaOnca(j);
            emit("entity-killed", {
                kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y,
                isBaby: Boolean(j.isBaby), isSabertooth: Boolean(j.isSabertooth),
                isBlackMiniBoss: Boolean(j.isBlackMiniBoss)
            });
            return;
        }
        verificarPanicoOnca(j, now);
    }



    function matarEntidade(kind, ent, killerId = null) {
        emit("entity-killed", { kind, id: ent.id, killerId, x: ent.x, y: ent.y, isBaby: Boolean(ent.isBaby) });
    }

    function soltarPresaDaOnca(j) {
        if (j.pinPid != null) { acoesOnca.soltarJogador(j.pinPid, j.angle); j.pinPid = null; }
    }

    // O que a IA da onça (onca.js) pode fazer no mundo
    const acoesOnca = {
        danoJogador(id, dano, ang, extra = null) {
            emit("take-damage", {
                targetId: id, damage: dano, knockAngle: ang, fromJaguar: true,
                fromSaber: Boolean(extra?.fromSaber), bleedMs: extra?.bleedMs || 0,
                fromBlackMiniBoss: Boolean(extra?.fromBlackMiniBoss)
            });
        },
        prenderJogador(id, j, ms) {
            const p = sim.players[id];
            if (p) p.pinnedBy = j.id;
            emit("player-pinned", { targetId: id, jaguarId: j.id, ms });
        },
        soltarJogador(id, ang, extra = null) {
            const p = sim.players[id];
            if (p) p.pinnedBy = null;
            emit("player-released", {
                targetId: id, knockAngle: ang,
                fromSaber: Boolean(extra?.fromSaber), bleedMs: extra?.bleedMs || 0
            });
        },
        danoCoelho,
        matarPeixe(f) {
            if (!f || !f.alive) return;
            f.alive = false; f.hookedBy = null;
            emit("entity-killed", {
                kind: "fish", id: f.id, killerId: null, x: f.x, y: f.y,
                isBaby: Boolean(f.isBaby), itemId: itemDoPeixe(f), fishCount: f.dropCount || 1
            });
        },
        matarCoelho(a) {
            if (!a.alive) return;
            a.hp = 0; a.alive = false;
            matarEntidade("animal", a);
        },
        danoZumbi(z, dano) {
            zumbis.danoZumbi(z, dano);
        },
        curarOnca(j, qtd) {
            j.hp = Math.min(j.maxHp, j.hp + qtd);
            if (j.hp >= j.maxHp * 0.25) { j.fleeing = false; j.panicChecked = false; }
            emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "comer" });
        },
        rosnadoArbusto(j) {
            emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "rosnado_arbusto" });
        },
        alimentarFamilia(provedor, mae, bb) {
            [
                [provedor, 50],
                [mae, 65],
                [bb, 50]
            ].forEach(([alvo, cura]) => {
                if (!alvo || !alvo.alive) return;
                alvo.hp = Math.min(alvo.maxHp, alvo.hp + cura);
                if (alvo.hp >= alvo.maxHp * 0.25) { alvo.fleeing = false; alvo.panicChecked = false; }
            });
            emit("jaguar-event", { id: mae.id, x: mae.x, y: mae.y, ev: "comer" });
        }
    };

    const acoesLobo = {
        danoJogador(id, dano, ang, ehVeterano = false) {
            emit("take-damage", {
                targetId: id, damage: dano, knockAngle: ang, knockForce: 6,
                fromWolf: true, fromLoneWolf: Boolean(ehVeterano)
            });
        },
        uivo(x, y) {
            emit("fauna-event", { ev: "lobo_uivo", x: Math.round(x), y: Math.round(y) });
        },
        danoCoelho
    };

    for (let i = 0; i < 34; i++) criarCoelho({ biome: "temperate" });
    for (let i = 0; i < 10; i++) criarCoelho({ biome: "cold" });
    for (let i = 0; i < 8; i++) criarCoelho({ biome: "swamp" });
    for (let i = 0; i < 210; i++) criarPassaro({ biome: "temperate" });
    for (let i = 0; i < 45; i++) criarPassaro({ biome: "cold" });
    for (let i = 0; i < 35; i++) criarPassaro({ biome: "swamp" });
    for (let i = 0; i < 230; i++) criarPeixe();
    for (let i = 0; i < 35; i++) criarPeixe({ filtro: "cold" });
    for (let i = 0; i < 40; i++) criarPeixe({ filtro: "swamp" });
    for (let i = 0; i < 12; i++) criarOnca({ biome: "temperate" });
    // Casais de Dente-de-Sabre e Leopardos-das-Neves exclusivos do frio (garante cruzamento e filhotes!)
    for (let c = 0; c < 2; c++) {
        const ps = acharSpawnFrio(sim.layout);
        criarOnca({ biome: "cold", isSabertooth: true, sex: "M", x: ps.x - 45, y: ps.y });
        criarOnca({ biome: "cold", isSabertooth: true, sex: "F", x: ps.x + 45, y: ps.y });
    }
    for (let i = 0; i < 3; i++) criarOnca({ biome: "cold", isSabertooth: false });
    for (let i = 0; i < 7; i++) criarMatilhaLobos();
    abelhas.popular();
    sim.resetCycle = () => {
        sim.worldTime = 0;
        sim.isDay = true;
        sim.dayCount = 1;
        sim.isBloodMoon = false;
        sim.bloodMoonTimer = 0;
        sim.currentMoonId = null;
        sim.nightTempProfile = "mild";
        sim.weather = "clear";
        sim.weatherTimer = 120 + Math.random() * 60;
        sim.zombieSpawnTimer = 0;
        sim.zombies = [];
        sim.lastBloodMoonDay = -99; // senão a Lua de Sangue ficava bloqueada após reiniciar
        sim.fireZones = [];
        sim.toxicClouds = [];
        sim.pocoes = [];
    };

    sim.resetFull = () => {
        sim.resetCycle();
        sim.structures = {};
        sim.plantations = {};
        sim.destroyedResources = {};
        sim.damagedResources = {};
        sim.movedResources = {};
        sim.pickedBushes = {};
        sim.burningBushes = {};
        sim.burnedBushes = {};
        sim.burningTrees = {};
        sim.burningStructures = {};
        sim._stDirty = true;
        for (const idx in sim.resByIdx) {
            const res = sim.resByIdx[idx];
            if (!res) continue;
            if (res.type !== "stick") aplicarFaseRecurso(res, 2, false);
            res.growAt = 0;
        }
        for (let i = 0; i < sim.arbustos.length; i++) {
            sim.arbustos[i].dead = false;
            sim.arbustos[i].burning = false;
        }
    };

    sim.tickSecond = (now = Date.now()) => {
        for (const id in sim.structures) {
            const st = sim.structures[id];
            if (st.expiresAt && now >= st.expiresAt) {
                delete sim.structures[id];
                sim._stDirty = true;
                emit("structure-destroyed", { id: st.id });
            }
        }
        for (const idxStr in sim.destroyedResources) {
            const info = sim.destroyedResources[idxStr];
            if (now >= info.respawnAt) {
                const idx = Number(idxStr);
                const rOrig = sim.resByIdx[idx];
                if (!rOrig) { delete sim.destroyedResources[idxStr]; continue; }

                const novoPos = acharNovoLocalRecurso(rOrig);
                if (!novoPos) { info.respawnAt = now + 5000; continue; }

                delete sim.destroyedResources[idxStr];
                const novoRes = moverRecursoSim(rOrig, novoPos.x, novoPos.y);
                const faseInicial = novoRes.type === "stick" ? 2 : 0;
                aplicarFaseRecurso(novoRes, faseInicial, false);
                novoRes.growAt = faseInicial < 2 ? now + 40000 : 0;
                sim.movedResources[idx] = { mapIdx: idx, x: novoRes.x, y: novoRes.y, stage: novoRes.stage, hp: novoRes.hp, maxHp: novoRes.maxHp };

                emit("resource-respawned", {
                    mapIdx: idx, x: novoRes.x, y: novoRes.y,
                    stage: novoRes.stage, hp: novoRes.hp, maxHp: novoRes.maxHp
                });

                for (let ci = 0; ci < sim.colmeias.length; ci++) {
                    const col = sim.colmeias[ci];
                    if (col.mapIdx !== idx) continue;
                    col.x = novoRes.x; col.y = novoRes.y;
                    let temAbelha = false;
                    for (let bi = 0; bi < sim.bees.length; bi++) {
                        const b = sim.bees[bi];
                        if (b.active && b.hiveMapIdx === col.mapIdx) { temAbelha = true; break; }
                    }
                    if (!temAbelha) {
                        for (let k = 0; k < 2; k++) abelhas.criarAbelha(col, now);
                    }
                    break;
                }
            }
        }

        // Fases de crescimento dos recursos (0 broto -> 1 medio -> 2 adulto)
        for (const idxStr in sim.movedResources) {
            const reg = sim.movedResources[idxStr];
            const idx = Number(idxStr);
            if (sim.destroyedResources[idx] || reg.stage >= 2) continue;
            const rAtual = sim.resByIdx[idx];
            if (!rAtual || now < (rAtual.growAt || 0)) continue;

            const proxFase = rAtual.stage + 1;
            aplicarFaseRecurso(rAtual, proxFase, true);
            rAtual.growAt = proxFase < 2 ? now + 45000 : 0;
            reg.stage = rAtual.stage;
            reg.hp = rAtual.hp;
            reg.maxHp = rAtual.maxHp;
            emit("resource-grown", { mapIdx: idx, stage: rAtual.stage, hp: rAtual.hp, maxHp: rAtual.maxHp });
        }

        // Regeneracao lenta de recursos danificados apos 30s sem sofrer dano
        for (const idxStr in sim.damagedResources) {
            const rDmg = sim.damagedResources[idxStr];
            const idx = Number(idxStr);
            if (sim.destroyedResources[idx] || sim.burningTrees[idx] || !rDmg || rDmg.hp >= rDmg.maxHp) {
                if (!sim.burningTrees[idx]) delete sim.damagedResources[idxStr];
                continue;
            }
            if (now - (rDmg.lastDamagedAt || 0) >= 30000) {
                rDmg.hp = Math.min(rDmg.maxHp, rDmg.hp + 4);
                emit("resource-damaged", { mapIdx: idx, hp: Math.round(rDmg.hp) });
                if (rDmg.hp >= rDmg.maxHp) delete sim.damagedResources[idxStr];
            }
        }

        abelhas.repor(now);

        const chovendoAgora = (sim.weather === "rain" || sim.weather === "storm");
        const tentarEspalharFogo = (fx, fy, dmgPerSec) => {
            if (chovendoAgora) return;
            const totalFogos = Object.keys(sim.burningBushes).length + Object.keys(sim.burningTrees).length;
            if (totalFogos >= 16 || Math.random() >= 0.15) return;
            const bushFogo = gridNearby(sim.bushGrid, fx, fy, _bushFogoBuf);
            for (let bi = 0; bi < bushFogo.length; bi++) {
                const b = bushFogo[bi];
                if (!b.dead && !b.burning && Math.hypot(b.x - fx, b.y - fy) < 115) {
                    b.burning = true; b.burnStart = now; b.burnDuration = 14000;
                    delete sim.pickedBushes[b.idx];
                    sim.burningBushes[b.idx] = b;
                    emit("bush-burning", { bushIdx: b.idx, duration: 14000 });
                    return;
                }
            }
            const obsFogo = gridNearby(sim.obsGrid, fx, fy, _obsFogoBuf);
            for (let oi = 0; oi < obsFogo.length; oi++) {
                const o = obsFogo[oi];
                if (!o._moved && (o.type === "tree" || o.type === "palm") && !sim.destroyedResources[o.mapIdx] && !sim.burningTrees[o.mapIdx] && Math.hypot(o.x - fx, o.y - fy) < 120) {
                    const dur = dmgPerSec >= 10 ? 10000 : 8000;
                    sim.burningTrees[o.mapIdx] = { hp: o.hp, type: o.type, dmgPerSec: Math.min(6, dmgPerSec), endsAt: now + dur };
                    emit("tree-burning", { mapIdx: o.mapIdx, hp: Math.round(o.hp), duration: dur });
                    return;
                }
            }
        };

        const harvestBonus = (!sim.isDay && sim.currentMoonId === "harvest") ? 1000 : 0;
        for (const [idx, info] of Object.entries(sim.pickedBushes)) {
            const extraSoloChuva = (info.fertile ? 350 : 0) + (chovendoAgora ? 350 : 0);
            if ((harvestBonus || extraSoloChuva) && info.respawnAt) {
                info.respawnAt -= (harvestBonus + extraSoloChuva);
            }
            if (now >= info.respawnAt) {
                delete sim.pickedBushes[idx];
                emit("bush-respawned", { bushIdx: Number(idx) });
            }
        }
        // 🔥 Arbustos pegando fogo (chuva apaga; seco espalha e seca o arbusto)
        for (const [idx, b] of Object.entries(sim.burningBushes)) {
            if (chovendoAgora) {
                b.burning = false;
                delete sim.burningBushes[idx];
                emit("bush-extinguished", { bushIdx: Number(idx) });
                continue;
            }
            tentarEspalharFogo(b.x, b.y, 4);
            if (now - b.burnStart >= b.burnDuration) {
                b.burning = false;
                b.dead = true;
                delete sim.burningBushes[idx];
                delete sim.pickedBushes[idx];
                sim.burnedBushes[idx] = { respawnAt: now + 240000 };
                emit("bush-burned", { bushIdx: Number(idx) });
            }
        }
        for (const [idx, info] of Object.entries(sim.burnedBushes)) {
            if (now >= info.respawnAt) {
                delete sim.burnedBushes[idx];
                const b = sim.arbustos[Number(idx)];
                if (b) { b.dead = false; b.burning = false; }
                emit("bush-regrown", { bushIdx: Number(idx) });
            }
        }
        // 🔥 Árvores queimando (mantém HP real sem curar, apaga na chuva e espalha fogo)
        for (const [idx, info] of Object.entries(sim.burningTrees)) {
            const res = sim.resByIdx[Number(idx)];
            if (sim.destroyedResources[idx] || !res) { delete sim.burningTrees[idx]; continue; }
            if (chovendoAgora) {
                delete sim.burningTrees[idx];
                emit("tree-extinguished", { mapIdx: Number(idx) });
                continue;
            }
            tentarEspalharFogo(res.x, res.y, info.dmgPerSec || 4);
            res.hp = Math.max(0, res.hp - (info.dmgPerSec || 14));
            res.lastDamagedAt = now;
            if (res.hp <= 0) {
                sim.destroyResource(Number(idx), info.type, now);
                emit("resource-destroyed", { mapIdx: Number(idx) });
            } else {
                sim.damagedResources[idx] = res;
                emit("resource-damaged", { mapIdx: Number(idx), hp: Math.round(res.hp) });
                if (now >= info.endsAt) {
                    delete sim.burningTrees[idx];
                    emit("tree-extinguished", { mapIdx: Number(idx) });
                }
            }
        }
        // 🔥 Estruturas de madeira atingidas por raio tomando dano extra de fogo
        for (const [id, info] of Object.entries(sim.burningStructures)) {
            const st = sim.structures[id];
            if (!st) { delete sim.burningStructures[id]; continue; }
            st.hp -= 12;
            info.ticks--;
            if (st.hp <= 0) {
                delete sim.burningStructures[id];
                destruirEstruturaSim(st);
            } else {
                emit("structure-damaged", { id: st.id, hp: Math.round(st.hp) });
                if (info.ticks <= 0) delete sim.burningStructures[id];
            }
        }
        // 🕳️ Vida útil da toca: perde vida progressivamente até desmoronar
        for (let i = sim.tocas.length - 1; i >= 0; i--) {
            const t = sim.tocas[i];
            t.age = (t.age || 0) + 1;
            const desgaste = 2 + Math.min(6, Math.floor(t.age / 45));
            t.hp = (t.hp ?? 800) - desgaste;

            if (t.hp <= 0) {
                for (const a of sim.animals) {
                    if (a.alive && a.isInHole && a.holeId === t.id) {
                        a.isInHole = false;
                        a.holeId = null;
                        a.holeUntil = 0;
                        a.angle = Math.random() * Math.PI * 2;
                    }
                }
                sim.tocas.splice(i, 1);
                emit("hole-destroyed", { id: t.id, x: t.x, y: t.y });
            } else if (t.age % 5 === 0) {
                emit("hole-updated", { id: t.id, hp: Math.round(t.hp), maxHp: t.maxHp || 800, occupied: Boolean(t.occupied) });
            }
        }
        const listaPlayers = Object.values(sim.players);
        if (listaPlayers.length === 0) return;
        if (!listaPlayers.some(p => !p.dead)) return;

        sim.worldTime++;
        if (sim.isDay && sim.worldTime >= DAY_DURATION) {
            sim.isDay = false;
            sim.worldTime = 0;
            sim.zombieSpawnTimer = 0;

            const rNoiteT = Math.random();
            sim.nightTempProfile = rNoiteT < 0.25 ? "warm" : (rNoiteT < 0.65 ? "mild" : "cold");

            const diaEfetivo = zumbis.getDiaMaioria();
            if (diaEfetivo >= 5 && (sim.dayCount - (sim.lastBloodMoonDay || -99)) >= 4 && Math.random() < BLOOD_MOON_CHANCE) {
                sim.isBloodMoon = true;
                sim.lastBloodMoonDay = sim.dayCount;
                sim.bloodMoonTimer = 0;
                sim.currentMoonId = null;
                zumbis.criarZumbi("blood"); // único Gigante da Lua de Sangue nesta noite
            } else {
                sim.isBloodMoon = false;
                const lua = sortearLua(sim.dayCount);
                sim.currentMoonId = lua.id;
            }

            zumbis.invadirNoite();
        } else if (!sim.isDay && sim.worldTime >= NIGHT_DURATION) {
            sim.isDay = true;
            sim.worldTime = 0;
            sim.dayCount++;
            sim.isBloodMoon = false;
            sim.currentMoonId = null;
            sim.nightTempProfile = "mild";
            sim.zombieSpawnTimer = 0;
        }

        sim.weatherTimer--;
        if (sim.weatherTimer <= 0) {
            if (sim.weather === "clear") {
                sim.weather = Math.random() < 0.45 ? "cloudy" : "clear";
                sim.weatherTimer = 90 + Math.random() * 90;
            } else if (sim.weather === "cloudy") {
                if (sim.dayCount === 1) sim.weather = Math.random() < 0.5 ? "clear" : "cloudy";
                else {
                    const r = Math.random();
                    sim.weather = r < 0.35 ? "clear" : r < 0.75 ? "rain" : "storm";
                }
                sim.weatherTimer = 80 + Math.random() * 80;
            } else if (sim.weather === "rain") {
                sim.weather = Math.random() < 0.35 ? "storm" : "cloudy";
                sim.weatherTimer = 70 + Math.random() * 70;
            } else {
                sim.weather = "rain";
                sim.weatherTimer = 60 + Math.random() * 60;
            }
        }

        zumbis.tickChuva();
        if (!sim.isDay) {
            if (sim.isBloodMoon) {
                sim.bloodMoonTimer++;
                if (sim.bloodMoonTimer >= BLOOD_MOON_DURATION) sim.isBloodMoon = false;
            }
            zumbis.tickSpawnNoturno();
        }

        for (const [plId, pl] of Object.entries(sim.plantations)) {
            if (pl.burning) {
                if (chovendoAgora) {
                    pl.burning = false;
                    emit("plantation-extinguished", { id: plId });
                } else {
                    tentarEspalharFogo(pl.x, pl.y, 4);
                    if (now - (pl.burnStart || now) >= (pl.burnDuration || 10000)) {
                        delete sim.plantations[plId];
                        emit("plantation-removed", { id: plId, x: pl.x, y: pl.y, burned: true });
                        continue;
                    }
                }
            }
            if (pl.expiresAt && now >= pl.expiresAt) {
                delete sim.plantations[plId];
                emit("plantation-removed", { id: plId, x: pl.x, y: pl.y, expired: true });
                continue;
            }
            if (pl.ready || pl.burning) continue;
            const taxaSolo = (pl.fertile ? 1.45 : 1.0) * (chovendoAgora ? 1.30 : 1.0);
            pl.growTimer = Math.min(pl.growTime, pl.growTimer + taxaSolo);
            if (pl.growTimer >= pl.growTime) {
                pl.ready = true;
                emit("plantation-ready", { id: pl.id });
            }
        }
        fauna.tickSecond(now);
        compactarAtivos(sim.birds, "active");
        compactarAtivos(sim.fish, "alive");
        compactarAtivos(sim.animals, "alive");
        compactarAtivos(sim.jaguars, "alive");
        compactarAtivos(sim.wolves, "alive");
        if (sim.wolfDens.length > 0) {
            let wd = 0;
            for (let i = 0; i < sim.wolfDens.length; i++) {
                const td = sim.wolfDens[i];
                let temLobo = false;
                for (let wi = 0; wi < sim.wolves.length; wi++) {
                    if (sim.wolves[wi].packId === td.packId) { temLobo = true; break; }
                }
                if (temLobo) sim.wolfDens[wd++] = td;
            }
            sim.wolfDens.length = wd;
        }
        if (sim.wolves.length < 14 && sim.wolfDens.length < 5 && Math.random() < 0.10) criarMatilhaLobos();

        // 🌱 1. CRESCIMENTO DOS FILHOTES + REGENERAÇÃO PASSIVA (toca, descanso, nado calmo)
        coelhos.crescer(now);
        passaros.crescer(now);
        peixes.crescer(now);
        for (const j of sim.jaguars) {
            if (j.isBaby && now >= j.growAt) {
                const szJ = j.genes?.sz || 1;
                const spJ = j.genes?.sp || 1;
                j.isBaby = false;
                j.r = j.isBlackMiniBoss ? 28 : Math.round((j.isSabertooth ? 26 : 25) * szJ);
                j.maxHp = j.adultMaxHp || (j.isBlackMiniBoss ? 900 : (j.isSabertooth ? 720 : 460));
                j.hp = j.isBlackMiniBoss ? j.maxHp : Math.min(j.maxHp, j.hp + 300);
                j.speed = (j.isBlackMiniBoss ? 3.65 : (j.isSabertooth ? 3.38 : 3.22)) * spJ;
            }
        }
        const acharParceiroPorId = (lista, id) => {
            if (!id) return null;
            for (let i = 0; i < lista.length; i++) {
                if (lista[i].id === id) return lista[i];
            }
            return null;
        };

        // NAMORO E REPRODUCAO NATURAL (apenas Macho + Femea adultos, Zero closure)
        const processarNamoro = (lista, maxPop, distPerto, cooldownMs, chance, aptoFn, aoNascerFn) => {
            if (lista.length >= maxPop) return;
            for (let i = 0; i < lista.length; i++) {
                const e = lista[i];
                if (e.loveUntil > 0 && now >= e.loveUntil) {
                    const parceiro = acharParceiroPorId(lista, e.courtWith);
                    e.loveUntil = 0; e.courtWith = null; e.courtSec = 0;
                    e.mateCooldownAt = now + cooldownMs;
                    if (parceiro) {
                        parceiro.loveUntil = 0; parceiro.courtWith = null; parceiro.courtSec = 0;
                        parceiro.mateCooldownAt = now + cooldownMs;
                        if (e.sex !== parceiro.sex && lista.length < maxPop) {
                            const mae = e.sex === "F" ? e : parceiro;
                            const pai = e.sex === "F" ? parceiro : e;
                            aoNascerFn(mae, pai);
                        }
                    }
                }
            }
            for (let i = 0; i < lista.length; i++) {
                const a = lista[i];
                if (!aptoFn(a) || a.loveUntil > now || now < (a.mateCooldownAt || 0)) continue;
                let achou = null;
                for (let k = i + 1; k < lista.length; k++) {
                    const b = lista[k];
                    if (a.sex === b.sex || !aptoFn(b) || b.loveUntil > now || now < (b.mateCooldownAt || 0)) continue;
                    if (Math.abs(a.x - b.x) > distPerto || Math.abs(a.y - b.y) > distPerto) continue;
                    if (Math.hypot(a.x - b.x, a.y - b.y) <= distPerto) { achou = b; break; }
                }
                if (achou) {
                    if (a.courtWith === achou.id && achou.courtWith === a.id) {
                        a.courtSec = (a.courtSec || 0) + 1;
                        achou.courtSec = a.courtSec;
                        if (a.courtSec === 7 && Math.random() < chance) {
                            a.loveUntil = now + 3000;
                            achou.loveUntil = now + 3000;
                        } else if (a.courtSec >= 10) {
                            a.courtWith = null; achou.courtWith = null; a.courtSec = 0; achou.courtSec = 0;
                            a.mateCooldownAt = now + 20000; achou.mateCooldownAt = now + 20000;
                        }
                    } else if (!a.courtWith && !achou.courtWith) {
                        a.courtWith = achou.id; achou.courtWith = a.id;
                        a.courtSec = 1; achou.courtSec = 1;
                    }
                } else if (a.courtWith) {
                    const p = acharParceiroPorId(lista, a.courtWith);
                    if (!p || Math.hypot(a.x - p.x, a.y - p.y) > distPerto * 1.4) {
                        a.courtWith = null; a.courtSec = 0;
                        if (p) { p.courtWith = null; p.courtSec = 0; }
                    }
                }
            }
        };

        // Oncas (namoro ativo com atencao mutua: mais facil de cruzar e gerar filhotes / pantera)
        processarNamoro(
            sim.jaguars, MAX_JAGUARS, 340, 135000, 0.88,
            (j) => j.alive && !j.isBaby && !j.fleeing && !j.noBreed && j.mode === "wander",
            (mae, pai) => {
                const ehSabre = Boolean(mae.isSabertooth || pai.isSabertooth);
                const cruzDiferente = !ehSabre && mae.genes && pai.genes &&
                    (distCor(mae.genes.b, pai.genes.b) > 70 || mae.genes.pt !== pai.genes.pt);
                const nasceMiniBoss = cruzDiferente && Math.random() < 0.14;
                const poolJ = ehSabre ? RACAS_SABER : RACAS_ONCA;
                const genesJ = nasceMiniBoss
                    ? { ...RACAS_ONCA[1], sz: 1.12, sp: 1.12 }
                    : herdarGenes(mae.genes, pai.genes, poolJ);
                const filhote = criarOnca({
                    isBaby: true,
                    isSabertooth: ehSabre,
                    isBlackMiniBoss: nasceMiniBoss,
                    noBreed: nasceMiniBoss,
                    homeBiome: mae.homeBiome,
                    genes: genesJ,
                    x: mae.x + (Math.random() - 0.5) * 30, y: mae.y + (Math.random() - 0.5) * 30,
                    motherId: mae.id, fatherId: pai.id, now
                });
                mae.protectBabyId = filhote.id;
                pai.providerForId = mae.id;
                let arb = null, md = 520;
                for (const b of gridNearby(sim.bushGrid, mae.x, mae.y, _bushOncaBuf)) {
                    if (b.dead || b.burning) continue;
                    const d = Math.hypot(b.x - mae.x, b.y - mae.y);
                    if (d < md) { md = d; arb = b; }
                }
                if (arb) {
                    mae.inBush = false;
                    mae.shelterBush = arb;
                    mae.mode = "go_bush";
                    mae.modeSince = now;
                    mae.modeUntil = now + 12000;
                }
            }
        );

        // Coelhos
        coelhos.reproduzir(now, processarNamoro);

        // Lobos: crescimento de filhotes e namoro M/F na matilha
        for (let wi = 0; wi < sim.wolves.length; wi++) {
            const w = sim.wolves[wi];
            if (w.alive && w.isPup && w.growAt > 0 && now >= w.growAt) {
                w.isPup = false;
                const szW = w.genes?.sz || 1;
                w.r = Math.round(19 * Math.max(0.88, Math.min(1.16, szW)));
                w.maxHp = Math.round(185 * (0.85 + (szW - 0.85) * 0.9));
                w.hp = w.hpAnt = w.maxHp;
                w.speed = 3.30 * (w.genes?.sp || 1);
            }
        }
        processarNamoro(
            sim.wolves, 28, 170, 210000, 0.65,
            (w) => w.alive && !w.isPup && w.mode === "patrol",
            (mae, pai) => {
                const qtd = Math.random() < 0.55 ? 1 : 2;
                for (let k = 0; k < qtd && sim.wolves.length < 28; k++) {
                    sim.wolves.push(criarLobo({
                        packId: mae.packId,
                        isPup: true,
                        genes: herdarGenes(mae.genes, pai.genes, RACAS_LOBO),
                        x: mae.x + (Math.random() - 0.5) * 35,
                        y: mae.y + (Math.random() - 0.5) * 35,
                        motherId: mae.id, fatherId: pai.id, now
                    }, () => sim.nextEntityId++));
                }
            }
        );

        // Peixes
        peixes.reproduzir(now, processarNamoro);
        // Pássaros
        passaros.reproduzir(now, processarNamoro);

        // 🪺 Incubação dos ovos e vida útil do ninho
        passaros.tickNinhos(now);
        // 🛡️ 3. PROTEÇÃO DE EMERGÊNCIA (se uma espécie chegar a 0, nascem de 1 a 5 casais conforme nº de jogadores)
        const numCasaisEmerg = Math.min(5, Math.max(1, Object.keys(sim.players).length));
        if (sim.animals.length === 0) {
            for (let c = 0; c < numCasaisEmerg; c++) {
                const pos = acharSpawnLivre(sim.layout);
                criarCoelho({ x: pos.x - 20, y: pos.y, sex: "M", now });
                criarCoelho({ x: pos.x + 20, y: pos.y, sex: "F", now });
            }
        }
        if (sim.jaguars.length === 0) {
            for (let c = 0; c < numCasaisEmerg; c++) {
                const pos = acharSpawnLivre(sim.layout);
                criarOnca({ x: pos.x - 30, y: pos.y, sex: "M", now });
                criarOnca({ x: pos.x + 30, y: pos.y, sex: "F", now });
            }
        }
        if (sim.fish.length === 0) {
            for (let c = 0; c < numCasaisEmerg; c++) {
                const posF = pontoAleatorioNaAgua(Math.random, sim.layout, true);
                criarPeixe({ x: posF.x - 18, y: posF.y, sex: "M", now });
                criarPeixe({ x: posF.x + 18, y: posF.y, sex: "F", now });
            }
        }
        if (sim.birds.length === 0) {
            for (let c = 0; c < numCasaisEmerg; c++) {
                const bx = 200 + Math.random() * (MAP - 400);
                const by = 200 + Math.random() * (MAP - 400);
                criarPassaro({ x: bx - 15, y: by, sex: "M", now });
                criarPassaro({ x: bx + 15, y: by, sex: "F", now });
            }
        }
        emit("world-state", {
            worldTime: sim.worldTime,
            isDay: sim.isDay,
            dayCount: sim.dayCount,
            isBloodMoon: sim.isBloodMoon,
            currentMoonId: sim.currentMoonId,
            nightTempProfile: sim.nightTempProfile,
            weather: sim.weather
        });
    };

    const _rayCands = [];
    const _rayPool = [];
    const _rayObsBuf = [];
    const _rayBushBuf = [];
    function pushRayCand(x, y, kind, ref, peso) {
        const idx = _rayCands.length;
        let c = _rayPool[idx];
        if (!c) { c = { x: 0, y: 0, kind: "ground", ref: null, peso: 1 }; _rayPool[idx] = c; }
        c.x = x; c.y = y; c.kind = kind; c.ref = ref; c.peso = peso;
        _rayCands.push(c);
    }

    function dispararRaioRealista(now, vivos) {
        let rx, ry, kind = "ground", alvoRef = null;
        const pertoPlayer = vivos.length > 0 && Math.random() < 0.06;
        const ancora = pertoPlayer ? vivos[Math.floor(Math.random() * vivos.length)][1] : null;
        const baseX = ancora ? Math.max(80, Math.min(MAP - 80, ancora.x + (Math.random() - 0.5) * 3600)) : (80 + Math.random() * (MAP - 160));
        const baseY = ancora ? Math.max(80, Math.min(MAP - 80, ancora.y + (Math.random() - 0.5) * 3200)) : (80 + Math.random() * (MAP - 160));

        // 1 em 100.000 de acertar o jogador certinho
        if (vivos.length > 0 && Math.random() < 0.00001) {
            const [pid, p] = vivos[Math.floor(Math.random() * vivos.length)];
            if (!p.inCabin) {
                rx = p.x; ry = p.y; kind = "player"; alvoRef = pid;
            }
        }

        if (kind === "ground") {
            _rayCands.length = 0;
            const cands = _rayCands;
            if (inMountain(baseX, baseY, 0)) pushRayCand(baseX, baseY, "mountain", null, 5.5);
            if (isInRiver(baseX, baseY)) pushRayCand(baseX, baseY, "river", null, 1.4);
            pushRayCand(baseX, baseY, "ground", null, 1.2);

            const obsRaio = gridNearby(sim.obsGrid, baseX, baseY, _rayObsBuf);
            for (let oi = 0; oi < obsRaio.length; oi++) {
                const o = obsRaio[oi];
                if (o._moved || sim.destroyedResources[o.mapIdx]) continue;
                if (Math.hypot(o.x - baseX, o.y - baseY) > 320) continue;
                if (o.type === "tree") pushRayCand(o.x, o.y, "tree", o, o.r >= 70 ? 4.5 : 2.8);
                else if (o.type === "palm") pushRayCand(o.x, o.y, "tree", o, 2.8);
                else pushRayCand(o.x, o.y, "rock", o, 2.4);
            }
            let estCands = 0;
            for (const id in sim.structures) {
                if (estCands >= 2) break;
                const st = sim.structures[id];
                if (ESTRUTURAS_DROP_SEGURO.has(st.type) || st.type === "campfire" || st.type === "campfire_coal") continue;
                if (Math.abs(st.x - baseX) > 320 || Math.abs(st.y - baseY) > 320) continue;
                if (Math.hypot(st.x - baseX, st.y - baseY) > 320) continue;
                const peso = (st.type === "cabin" || st.type === "base_marker") ? 0.45 : 0.25;
                pushRayCand(st.x, st.y, "structure", st, peso);
                estCands++;
            }
            const bushRaio = gridNearby(sim.bushGrid, baseX, baseY, _rayBushBuf);
            for (let bi = 0; bi < bushRaio.length; bi++) {
                const b = bushRaio[bi];
                if (b.dead || Math.hypot(b.x - baseX, b.y - baseY) > 320) continue;
                pushRayCand(b.x, b.y, "bush", b, 0.9);
            }
            for (let bi = 0; bi < sim.birds.length; bi++) {
                const bd = sim.birds[bi];
                if (bd.active && Math.abs(bd.x - baseX) < 260 && Math.abs(bd.y - baseY) < 260) {
                    pushRayCand(bd.x, bd.y, "bird", bd, 0.12); break;
                }
            }
            for (let fi = 0; fi < sim.fish.length; fi++) {
                const f = sim.fish[fi];
                if (f.alive && Math.abs(f.x - baseX) < 260 && Math.abs(f.y - baseY) < 260) {
                    pushRayCand(f.x, f.y, "fish", f, 0.08); break;
                }
            }
            for (let ai = 0; ai < sim.animals.length; ai++) {
                const a = sim.animals[ai];
                if (a.alive && !a.isInHole && Math.abs(a.x - baseX) < 260 && Math.abs(a.y - baseY) < 260) {
                    pushRayCand(a.x, a.y, "animal", a, 0.06); break;
                }
            }
            for (let ji = 0; ji < sim.jaguars.length; ji++) {
                const j = sim.jaguars[ji];
                if (j.alive && Math.abs(j.x - baseX) < 260 && Math.abs(j.y - baseY) < 260) {
                    pushRayCand(j.x, j.y, "jaguar", j, 0.06); break;
                }
            }

            let totalP = 0;
            for (let i = 0; i < cands.length; i++) totalP += cands[i].peso;
            let r = Math.random() * totalP, esc = cands[0];
            for (let i = 0; i < cands.length; i++) {
                r -= cands[i].peso;
                if (r <= 0) { esc = cands[i]; break; }
            }
            rx = esc.x; ry = esc.y; kind = esc.kind; alvoRef = esc.ref;

            // Garante que acidentalmente não acerte o player fora da chance 1/100.000
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                if (Math.hypot(p.x - rx, p.y - ry) < 62) {
                    const ang = Math.atan2(ry - p.y, rx - p.x) || 0;
                    rx = p.x + Math.cos(ang) * 95;
                    ry = p.y + Math.sin(ang) * 95;
                    kind = "ground"; alvoRef = null;
                }
            }
        }

        // Efeitos do impacto do raio conforme o que foi atingido
        if (kind === "bush" && alvoRef && !alvoRef.dead && !alvoRef.burning) {
            alvoRef.burning = true; alvoRef.burnStart = now; alvoRef.burnDuration = 14000;
            delete sim.pickedBushes[alvoRef.idx];
            sim.burningBushes[alvoRef.idx] = alvoRef;
            emit("bush-burning", { bushIdx: alvoRef.idx, duration: 14000 });
        } else if (kind === "tree" && alvoRef && !sim.destroyedResources[alvoRef.mapIdx]) {
            alvoRef.hp = Math.max(0, (alvoRef.hp ?? alvoRef.maxHp ?? 100) - 55);
            if (alvoRef.hp <= 0) {
                sim.destroyResource(alvoRef.mapIdx, alvoRef.type, now);
                emit("resource-destroyed", { mapIdx: alvoRef.mapIdx });
            } else {
                alvoRef.lastDamagedAt = now;
                sim.damagedResources[alvoRef.mapIdx] = alvoRef;
                sim.burningTrees[alvoRef.mapIdx] = { hp: alvoRef.hp, type: alvoRef.type, dmgPerSec: 14, endsAt: now + 10000 };
                emit("tree-burning", { mapIdx: alvoRef.mapIdx, hp: Math.round(alvoRef.hp), duration: 10000 });
            }
        } else if (kind === "structure" && alvoRef && sim.structures[alvoRef.id]) {
            alvoRef.hp -= 55;
            if (alvoRef.hp <= 0) {
                delete sim.burningStructures[alvoRef.id];
                destruirEstruturaSim(alvoRef);
            } else {
                emit("structure-damaged", { id: alvoRef.id, hp: Math.round(alvoRef.hp) });
                if (["wall_wood", "gate_wood", "cabin", "bed", "chest", "base_marker"].includes(alvoRef.type)) {
                    sim.burningStructures[alvoRef.id] = { ticks: 5 };
                }
            }
        } else if (kind === "bird" && alvoRef?.active) {
            sim.hitEntity("bird", alvoRef.id, 30, null, now);
        } else if (kind === "animal" && alvoRef?.alive) {
            sim.hitEntity("animal", alvoRef.id, 80, null, now);
        } else if (kind === "jaguar" && alvoRef?.alive) {
            danoNaOnca(alvoRef, 75, null, now);
        } else if (kind === "fish" && alvoRef?.alive) {
            alvoRef.alive = false;
            emit("entity-killed", { kind: "fish", id: alvoRef.id, killerId: null, x: alvoRef.x, y: alvoRef.y });
        }

        const pertoDeJogador = vivos.some(([, p]) => Math.hypot(p.x - rx, p.y - ry) < 2200);
        if (!isInRiver(rx, ry)) {
            sim.fireZones.push({ x: rx, y: ry, r: 44, expiresAt: now + 4000, isLightning: true });
            // Onça perto do impacto do raio leva susto e dá impulso para fugir
            for (const j of sim.jaguars) {
                if (!j.alive || j.fleeing) continue;
                if (Math.hypot(j.x - rx, j.y - ry) < 280 && Math.random() < 0.85) {
                    if (j.mode === "pin") soltarPresaDaOnca(j);
                    j.chasePid = null; j.prey = null; j.leapKind = null;
                    j.seriousUntil = 0; j.provoker = null; j.charging = false; j.isDashing = false;
                    j.fireAvoidUntil = now + 3200;
                    j.fireDashUntil = now + 600;
                    j.fireAwayAng = Math.atan2(j.y - ry, j.x - rx) + (Math.random() - 0.5) * 0.4;
                    j.mode = "wander";
                }
            }

            zumbis.tentarBossDeRaio(rx, ry, vivos, pertoDeJogador);
        }

        // Só avisa os clientes se algum jogador estiver perto o suficiente para ver/ouvir
        if (pertoDeJogador) {
            emit("weather-lightning", { x: rx, y: ry });
        }
    }

    const _playersEnvBuf = [];
    const _vivosBuf = [];
    let _tickNow = 0;

    const noBiomaFrioSim = (x, y) => pontoNoBiomaFrio(sim.layout, x, y);
    const acharArbustoOnca = (ox, oy, maxD = 420) => {
        let melhor = null, md = maxD;
        for (const b of gridNearby(sim.bushGrid, ox, oy, _bushOncaBuf)) {
            if (b.dead || b.burning) continue;
            const d = Math.hypot(b.x - ox, b.y - oy);
            if (d < md) { md = d; melhor = b; }
        }
        return melhor;
    };
    const arbustoVivoOnca = (b) => Boolean(b && !b.dead && !b.burning);
    const _obsOncaPathBuf = [];

    function temObstaculoNoPontoOnca(px, py, raio) {
        const perto = gridNearby(sim.obsGrid, px, py, _obsOncaPathBuf);
        for (let i = 0; i < perto.length; i++) {
            const o = perto[i];
            if (o._moved || sim.destroyedResources[o.mapIdx]) continue;
            const oy = o.type === "palm" ? o.y + 10 : o.y;
            const rLim = (o.r || 24) + raio;
            const dx = px - o.x, dy = py - oy;
            if (Math.abs(dx) < rLim && Math.abs(dy) < rLim && dx * dx + dy * dy < rLim * rLim) return true;
        }
        const est = estruturasPerto(px, py, raio + 70);
        for (let i = 0; i < est.length; i++) {
            const st = est[i];
            if (!ESTRUTURAS_ANIMAL_BLOQUEIO.has(st.type)) continue;
            const rLim = (st.r || 24) + raio;
            const dx = px - st.x, dy = py - st.y;
            if (Math.abs(dx) < rLim && Math.abs(dy) < rLim && dx * dx + dy * dy < rLim * rLim) return true;
        }
        return false;
    }

    function caminhoLivreOnca(x1, y1, x2, y2, raio = 14) {
        const dist = Math.hypot(x2 - x1, y2 - y1);
        if (dist < 40) return true;
        const passos = Math.min(12, Math.max(3, Math.ceil(dist / 36)));
        for (let i = 1; i < passos; i++) {
            const frac = i / passos;
            if (temObstaculoNoPontoOnca(x1 + (x2 - x1) * frac, y1 + (y2 - y1) * frac, raio)) return false;
        }
        return true;
    }

    const _envOnca = {
        now: 0, dt: 0, isDay: true, dayCount: 1, emRio: isInRiver, noBiomaFrio: noBiomaFrioSim,
        players: _playersEnvBuf, rabbits: sim.animals, fishes: sim.fish,
        jaguars: sim.jaguars, zombies: sim.zombies, fires: _firesOncaBuf,
        acharArbusto: acharArbustoOnca, arbustoVivo: arbustoVivoOnca,
        caminhoLivre: caminhoLivreOnca,
        temObstaculo: temObstaculoNoPontoOnca,
        desviar: (j, ang, dist) => rumoComDesvio(j, ang, dist, sim.obsGrid, sim.destroyedResources, null, _envOnca.dt).rumo,
        acoes: acoesOnca
    };
    const _envLobos = {
        now: 0, dt: 0, emRio: isInRiver, noBiomaFrio: noBiomaFrioSim,
        players: _playersEnvBuf, rabbits: sim.animals, fires: _firesOncaBuf,
        tocas: sim.wolfDens, estado: estadoLobos, acoes: acoesLobo
    };
    const _envEspecies = {
        now: 0, dt: 0, vivos: _vivosBuf, chovendo: false,
        empurrarDeObstaculos, estruturasPerto
    };
    const _envAbelhas = { dt: 0, now: 0, fogueiras: _firesOncaBuf };
    const _envZumbisTick = { dt: 0, now: 0, vivos: _vivosBuf, chovendo: false };

    const rEnt = (e) => e.r || 20;
    const zAtivo = (z) => z.active;
    const wAtivo = (w) => w.alive;
    const jAtivo = (j) => j.alive;
    const cAtivo = (c) => c.alive && !c.agarrada;
    const jacAtivo = (k) => k.alive;
    const coeAtivo = (a) => a.alive && !a.isInHole;
    const sapAtivo = (s) => s.alive && !s.digging;

    function deslizarNoGelo(lista, ativoFn, dt) {
        for (let i = 0; i < lista.length; i++) {
            const e = lista[i];
            if (!ativoFn(e) || e.y > SNOW_BIOME_Y + 1200) continue;
            if (pontoEmRioCongelado(sim.layout, e.x, e.y)) {
                const ang = e.angle || 0;
                e._iceVX = (e._iceVX || 0) * 0.88 + Math.cos(ang) * 0.55;
                e._iceVY = (e._iceVY || 0) * 0.88 + Math.sin(ang) * 0.55;
                const r = e.r || 20;
                e.x = Math.max(r, Math.min(MAP - r, e.x + e._iceVX * dt));
                e.y = Math.max(r, Math.min(MAP - r, e.y + e._iceVY * dt));
            } else if (e._iceVX || e._iceVY) {
                e._iceVX = 0; e._iceVY = 0;
            }
        }
    }

    const aoColidirLoboOnca = (w, j1) => {
        if (!w.isPup && !j1.isBaby && !j1.fleeing && w.mode !== "flee" && _tickNow >= (j1._wolfFightAt || 0)) {
            if ((_tickNow >= j1.huntReadyAt || w.mode !== "patrol") && Math.random() < 0.14) {
                j1._wolfFightAt = _tickNow + 4500;
                j1.angle = Math.atan2(w.y - j1.y, w.x - j1.x);
                j1.atk = 1;
                w.hp -= Math.round(16 * fatorDanoGenes(j1.genes));
                if (w.hp <= 0) {
                    w.hp = 0; w.alive = false;
                    emit("entity-killed", { kind: "wolf", id: w.id, killerId: null, x: w.x, y: w.y, isAlpha: Boolean(w.isAlpha) });
                } else {
                    w.atk = 1;
                    danoNaOnca(j1, Math.round((w.isAlpha ? 14 : 9) * fatorDanoGenes(w.genes)), null, _tickNow);
                }
            }
        }
    };

    sim.tickStep = (dt, now = Date.now(), comEspectador = false) => {
        _tickNow = now;
        let temJogador = false;
        _vivosBuf.length = 0;
        for (const pid in sim.players) {
            temJogador = true;
            const p = sim.players[pid];
            if (p && !p.dead) {
                const idx = _vivosBuf.length;
                let pair = _vivosBuf[idx];
                if (!pair) { pair = [pid, p]; } else { pair[0] = pid; pair[1] = p; }
                _vivosBuf[idx] = pair;
            }
        }
        const vivos = _vivosBuf;

        // Vários raios realistas durante a tempestade pelo mapa todo
        if (sim.weather === "storm" && vivos.length > 0 && now >= sim.nextLightningAt) {
            sim.nextLightningAt = now + 260 + Math.random() * 420;
            dispararRaioRealista(now, vivos);
        }

        if (sim.fireZones.length > 0) {
            let wf = 0;
            for (let i = 0; i < sim.fireZones.length; i++) {
                if (now < sim.fireZones[i].expiresAt) sim.fireZones[wf++] = sim.fireZones[i];
            }
            sim.fireZones.length = wf;
        }
        zumbis.tickPerigos(now, vivos);

        if (!temJogador && !comEspectador) return;

        reconstruirGridEstruturas();
        const chovendo = (sim.weather === "rain" || sim.weather === "storm");

        _envZumbisTick.dt = dt;
        _envZumbisTick.now = now;
        _envZumbisTick.chovendo = chovendo;
        zumbis.tick(_envZumbisTick);

        for (let i = 0; i < vivos.length; i++) {
            const id = vivos[i][0];
            const p = vivos[i][1];
            let pe = _playersEnvBuf[i];
            if (!pe) {
                pe = { id: "", x: 0, y: 0, r: 20, hidden: false, inCabin: false, moving: false, exhausted: false, stamina: 0, maxStamina: 0, hp: 0, dead: false, hasTorch: false, torchLit: false, holding: null, weapon: null, accessory: null };
                _playersEnvBuf[i] = pe;
            }
            pe.id = id; pe.x = p.x; pe.y = p.y;
            pe.hidden = p.hidden; pe.inCabin = p.inCabin;
            pe.moving = Boolean(p.moving);
            pe.exhausted = p.exhausted; pe.stamina = p.stamina; pe.maxStamina = p.maxStamina;
            pe.hp = p.hp; pe.dead = false;
            pe.hasTorch = p.hasTorch; pe.torchLit = p.torchLit;
            pe.holding = p.holding; pe.weapon = p.weapon; pe.accessory = p.accessory;
        }
        _playersEnvBuf.length = vivos.length;

        _firesOncaBuf.length = 0;
        for (let i = 0; i < fogueirasEstruturas.length; i++) {
            const fg = fogueirasEstruturas[i];
            pushFireOnca(fg.x, fg.y, fg.r, false);
        }
        for (const idx in sim.burningBushes) {
            const b = sim.burningBushes[idx];
            pushFireOnca(b.x, b.y, 150, false);
        }
        for (let fi = 0; fi < sim.fireZones.length; fi++) {
            const fz = sim.fireZones[fi];
            pushFireOnca(fz.x, fz.y, 170, Boolean(fz.isLightning));
        }

        _envOnca.now = now;
        _envOnca.dt = dt;
        _envOnca.isDay = sim.isDay;
        _envOnca.dayCount = sim.dayCount;
        _envOnca.rabbits = sim.animals;
        _envOnca.fishes = sim.fish;
        _envOnca.jaguars = sim.jaguars;
        _envOnca.zombies = sim.zombies;

        for (let ji = 0; ji < sim.jaguars.length; ji++) {
            const j = sim.jaguars[ji];
            if (!j.alive) continue;
            if (j.burnTimer > 0) {
                if (isInRiver(j.x, j.y) || sim.weather === "storm") {
                    j.burnTimer = 0;
                } else {
                    j.burnTimer -= (chovendo ? 4.0 : 1.0) * dt;
                    j.hp -= 0.35 * dt;
                    verificarPanicoOnca(j, now);
                    if (j.hp <= 0) {
                        j.hp = 0; j.alive = false; soltarPresaDaOnca(j);
                        emit("entity-killed", {
                            kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y,
                            isBaby: Boolean(j.isBaby), isSabertooth: Boolean(j.isSabertooth),
                            isBlackMiniBoss: Boolean(j.isBlackMiniBoss)
                        });
                        continue;
                    }
                }
            }
            atualizarOnca(j, _envOnca);
            if (j.mode !== "bush_rest" && j.mode !== "pounce" && j.mode !== "pin") {
                let dentroArb = false;
                const pertoB = gridNearby(sim.bushGrid, j.x, j.y, _bushOncaBuf);
                for (let bi = 0; bi < pertoB.length; bi++) {
                    const b = pertoB[bi];
                    if (b.dead) continue;
                    const dxB = j.x - b.x, dyB = j.y - b.y;
                    const rEsc = (b.r || 40) * 1.1;
                    if (Math.abs(dxB) < 48 && Math.abs(dyB) < 48 && dxB * dxB + dyB * dyB < rEsc * rEsc) {
                        dentroArb = true;
                        break;
                    }
                }
                j.inBush = dentroArb;
            }

            if (j._furyRoarPending) {
                j._furyRoarPending = false;
                emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "rugido" });
            }
            // efeitos sonoros: só avisa quando o modo muda ou ela ataca
            if (j._pm !== j.mode) {
                if (j.mode === "crouch") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "agachar" });
                else if (j.mode === "pounce") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "pulo" });
                else if (j.mode === "pin") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "mordida" });
                else if (j.mode === "serious") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "rugido" });
                j._pm = j.mode;
            }
            if (j.atk > (j._pa || 0) && j.mode !== "pounce") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "mordida" });
            j._pa = j.atk;

            if (j.mode !== "pin") {
                const angObsJ = empurrarDeObstaculos(j, j.r);
                if (angObsJ !== null && (j.mode === "wander" || j.mode === "flee")) {
                    j.angle = angObsJ + (Math.random() - 0.5) * 0.8;
                    j.timer = Math.max(j.timer, 1.0);
                }
                const estJ = estruturasPerto(j.x, j.y, 170);
                for (let ei = 0; ei < estJ.length; ei++) {
                    const res = estJ[ei];
                    if (ESTRUTURAS_ANIMAL_BLOQUEIO.has(res.type)) {
                        const ang = empurrarDeCirculo(j, res.x, res.y, j.r + (res.r || 24));
                        if (ang !== null) {
                            if (j.furious && (res.type === "wall_wood" || res.type === "gate_wood") && j.biteCooldown <= 0) {
                                j.biteCooldown = 36;
                                j.atk = 1;
                                j.paw *= -1;
                                danoEstrutura(res, Math.round(18 * fatorDanoGenes(j.genes)));
                            } else if (j.mode === "wander" || j.mode === "flee") {
                                j.angle = ang + (Math.random() - 0.5);
                            }
                        }
                    }
                }
                for (let ti = 0; ti < sim.tocas.length; ti++) {
                    const t = sim.tocas[ti];
                    if (!t.occupied) continue;
                    const ang = empurrarDeCirculo(j, t.x, t.y, j.r + t.r);
                    if (ang !== null && (j.mode === "wander" || j.mode === "flee")) j.angle = ang + (Math.random() - 0.5);
                }
            }

            if (j.x <= j.r || j.x >= MAP - j.r || j.y <= j.r || j.y >= MAP - j.r) {
                j.x = Math.max(j.r, Math.min(MAP - j.r, j.x));
                j.y = Math.max(j.r, Math.min(MAP - j.r, j.y));
                if (j.mode === "wander" || j.mode === "flee") j.angle = Math.atan2(MAP / 2 - j.y, MAP / 2 - j.x);
            }
        }
        resolverColisoesGrupo(sim.jaguars, jAtivo, rEnt, 0.5);

        // 🐺 LOBOS EM MATILHA (Bioma de Frio)
        for (let wi = 0; wi < sim.wolves.length; wi++) {
            const w = sim.wolves[wi];
            if (!w.alive) continue;
            if (w.burnTimer > 0) {
                if (isInRiver(w.x, w.y) || sim.weather === "storm") {
                    w.burnTimer = 0;
                } else {
                    w.burnTimer -= (chovendo ? 4.0 : 1.0) * dt;
                    w.hp -= 0.35 * dt;
                    if (w.hp <= 0) {
                        w.hp = 0; w.alive = false;
                        emit("entity-killed", { kind: "wolf", id: w.id, killerId: null, x: w.x, y: w.y, isAlpha: Boolean(w.isAlpha) });
                    }
                }
            }
        }
        _envLobos.now = now;
        _envLobos.dt = dt;
        _envLobos.rabbits = sim.animals;
        atualizarLobos(sim.wolves, _envLobos);
        for (let wi = 0; wi < sim.wolves.length; wi++) {
            const w = sim.wolves[wi];
            if (!w.alive) continue;
            empurrarDeObstaculos(w, w.r);
            const estW = estruturasPerto(w.x, w.y, 170);
            for (let ei = 0; ei < estW.length; ei++) {
                const res = estW[ei];
                if (!sim.structures[res.id] || !ESTRUTURAS_ANIMAL_BLOQUEIO.has(res.type)) continue;
                if (empurrarDeCirculo(w, res.x, res.y, w.r + (res.r || 24)) === null) continue;
                if (w.mode !== "patrol" && w.mode !== "flee" && (res.type === "wall_wood" || res.type === "gate_wood") && w.biteCooldown <= 0) {
                    w.biteCooldown = 55;
                    w.atk = 1;
                    danoEstrutura(res, Math.round((w.isAlpha ? 14 : 9) * fatorDanoGenes(w.genes)));
                }
            }
            w.x = Math.max(w.r, Math.min(MAP - w.r, w.x));
            w.y = Math.max(w.r, Math.min(MAP - w.r, w.y));
        }
        resolverColisoesGrupo(sim.wolves, wAtivo, rEnt, 0.5);
        for (let i = 0; i < sim.jaguars.length; i++) {
            const j1 = sim.jaguars[i];
            if (j1.alive) zumbis.colidirComOnca(j1, now);
        }

        _envEspecies.now = now;
        _envEspecies.dt = dt;
        _envEspecies.chovendo = chovendo;
        _envAbelhas.dt = dt;
        _envAbelhas.now = now;

        coelhos.tick(_envEspecies);
        passaros.tick(_envEspecies);
        abelhas.tick(_envAbelhas);
        peixes.tick(_envEspecies);
        fauna.tick(dt, now, vivos, _firesOncaBuf, chovendo);

        // Colisoes dentro de cada especie e entre especies (Zero GC Sweep-and-Prune)
        const capsL = fauna.capivaras.lista;
        const jacsL = fauna.jacares.lista;
        const sapsL = fauna.sapos.lista;

        resolverColisoesGrupo(jacsL, jacAtivo, rEnt, 0.5);
        resolverColisoesGrupo(capsL, cAtivo, rEnt, 0.45);
        resolverColisoesGrupo(sapsL, sapAtivo, rEnt, 0.5);

        resolverColisoesEntre(sim.zombies, zAtivo, rEnt, jacsL, jacAtivo, rEnt);
        resolverColisoesEntre(sim.zombies, zAtivo, rEnt, capsL, cAtivo, rEnt);
        resolverColisoesEntre(sim.zombies, zAtivo, rEnt, sim.wolves, wAtivo, rEnt);
        resolverColisoesEntre(sim.wolves, wAtivo, rEnt, jacsL, jacAtivo, rEnt);
        resolverColisoesEntre(sim.wolves, wAtivo, rEnt, capsL, cAtivo, rEnt);
        resolverColisoesEntre(sim.wolves, wAtivo, rEnt, sim.animals, coeAtivo, rEnt);
        resolverColisoesEntre(sim.jaguars, jAtivo, rEnt, capsL, cAtivo, rEnt);
        resolverColisoesEntre(sim.jaguars, jAtivo, rEnt, jacsL, jacAtivo, rEnt);
        resolverColisoesEntre(sim.jaguars, jAtivo, rEnt, sim.animals, coeAtivo, rEnt);
        resolverColisoesEntre(jacsL, jacAtivo, rEnt, capsL, cAtivo, rEnt);
        resolverColisoesEntre(capsL, cAtivo, rEnt, sim.animals, coeAtivo, rEnt);
        resolverColisoesEntre(jacsL, jacAtivo, rEnt, sim.animals, coeAtivo, rEnt);
        resolverColisoesEntre(sapsL, sapAtivo, rEnt, capsL, cAtivo, rEnt);
        resolverColisoesEntre(sapsL, sapAtivo, rEnt, jacsL, jacAtivo, rEnt);
        resolverColisoesEntre(sapsL, sapAtivo, rEnt, sim.animals, coeAtivo, rEnt);
        resolverColisoesEntre(sapsL, sapAtivo, rEnt, sim.wolves, wAtivo, rEnt);
        resolverColisoesEntre(sapsL, sapAtivo, rEnt, sim.jaguars, jAtivo, rEnt);
        resolverColisoesEntre(sapsL, sapAtivo, rEnt, sim.zombies, zAtivo, rEnt);

        // 🧊 Deslizamento suave no rio congelado para animais e zumbis no Norte (zero alocação)
        deslizarNoGelo(sim.wolves, wAtivo, dt);
        deslizarNoGelo(sim.jaguars, jAtivo, dt);
        deslizarNoGelo(sim.animals, coeAtivo, dt);
        deslizarNoGelo(sim.zombies, zAtivo, dt);

        resolverColisoesEntre(sim.wolves, wAtivo, rEnt, sim.jaguars, jAtivo, rEnt, 0.5, aoColidirLoboOnca);

        if (onRecordPos && vivos.length > 0) {
            for (let i = 0; i < sim.zombies.length; i++) if (sim.zombies[i].active) onRecordPos(sim.zombies[i], now);
            for (let i = 0; i < sim.wolves.length; i++) if (sim.wolves[i].alive) onRecordPos(sim.wolves[i], now);
            for (let i = 0; i < sim.jaguars.length; i++) if (sim.jaguars[i].alive) onRecordPos(sim.jaguars[i], now);
            for (let i = 0; i < sim.animals.length; i++) if (sim.animals[i].alive && !sim.animals[i].isInHole) onRecordPos(sim.animals[i], now);
            for (let i = 0; i < capsL.length; i++) if (capsL[i].alive) onRecordPos(capsL[i], now);
            for (let i = 0; i < jacsL.length; i++) if (jacsL[i].alive) onRecordPos(jacsL[i], now);
            for (let i = 0; i < sapsL.length; i++) if (sapsL[i].alive) onRecordPos(sapsL[i], now);
            for (let i = 0; i < sim.birds.length; i++) if (sim.birds[i].active && sim.birds[i]._perto) onRecordPos(sim.birds[i], now);
        }
    };

    sim.hitEntity = (kind, id, damage, killerId = null, now = Date.now(), burn = false) => {
        if (kind === "fish") {
            if (!(damage > 0)) return false;
            const f = sim.fish.find(q => q.id === id && q.alive);
            if (!f) return false;
            f.hp = (f.hp ?? f.maxHp ?? 35) - damage;
            if (f.hp <= 0) {
                f.hp = 0; f.alive = false; f.hookedBy = null;
                emit("entity-killed", {
                    kind: "fish", id: f.id, killerId, x: f.x, y: f.y,
                    isBaby: Boolean(f.isBaby), itemId: itemDoPeixe(f), fishCount: f.dropCount || 1
                });
            } else {
                f.isBoosting = true; f.boostUntil = now + 1200; f.lastBoost = now;
                const p = killerId ? sim.players[killerId] : null;
                if (p) f.angle = Math.atan2(f.y - p.y, f.x - p.x);
            }
            return true;
        }
        if (kind === "hole") {
            if (!(damage > 0)) return false;
            const idx = sim.tocas.findIndex(t => t.id === id);
            if (idx === -1) return false;
            const toca = sim.tocas[idx];
            toca.hp = (toca.hp ?? 800) - damage;

            // Expulsa qualquer coelho que esteja escondido nesta toca
            const p = killerId ? sim.players[killerId] : null;
            for (const a of sim.animals) {
                if (a.alive && a.isInHole && a.holeId === toca.id) {
                    a.isInHole = false;
                    a.holeId = null;
                    a.holeUntil = 0;
                    a.burrowBanUntil = now + 8000;
                    a.stamina = Math.max(a.stamina, 60);
                    a.isExhausted = false;
                    const ang = p ? Math.atan2(a.y - p.y, a.x - p.x) : Math.random() * Math.PI * 2;
                    a.angle = ang;
                    a.x = toca.x + Math.cos(ang) * (toca.r + a.r + 6);
                    a.y = toca.y + Math.sin(ang) * (toca.r + a.r + 6);
                }
            }
            toca.occupied = false;

            if (toca.hp <= 0) {
                sim.tocas.splice(idx, 1);
                emit("hole-destroyed", { id: toca.id, x: toca.x, y: toca.y });
            } else {
                emit("hole-updated", { id: toca.id, hp: Math.round(toca.hp), maxHp: toca.maxHp || 800, occupied: false });
            }
            return true;
        }
        if (kind === "nest") {
            if (!(damage > 0)) return false;
            const idx = sim.nests.findIndex(n => n.id === id);
            if (idx === -1) return false;
            const nest = sim.nests[idx];
            nest.hp = (nest.hp ?? 40) - damage;
            if (nest.kind === "caiman" && killerId && sim.players[killerId]) {
                const mae = fauna.jacares.lista.find(k => k.alive && k.id === nest.motherId);
                if (mae) {
                    mae.rancorPid = killerId;
                    mae.rancorAte = now + 120000;
                }
            }
            if (nest.hp <= 0) {
                sim.nests.splice(idx, 1);
                emit("nest-destroyed", { id: nest.id, x: nest.x, y: nest.y });
            } else {
                emit("nest-updated", { id: nest.id, eggs: nest.eggs, hatched: nest.hatched, hp: Math.round(nest.hp), maxHp: nest.maxHp || 40 });
            }
            return true;
        }
        if (kind === "animal" && fauna.dono(id)) return fauna.hit(id, damage, killerId, now, burn);
        const list = kind === "zombie" ? sim.zombies : kind === "jaguar" ? sim.jaguars
            : kind === "wolf" ? sim.wolves
            : kind === "bird" ? sim.birds : kind === "animal" ? sim.animals : null;
        if (!list || !(damage > 0)) return false;
        const ativo = (kind === "zombie" || kind === "bird") ? (e => e.active) : (e => e.alive);
        const ent = list.find(e => e.id === id && ativo(e));
        if (!ent) return false;
        if (kind === "animal" && ent.isInHole) return false;

        ent.hp -= damage;
        if (kind === "animal" && ent.hp > 0 && killerId && sim.players[killerId]) {
            const pAt = sim.players[killerId];
            ent.alertUntil = now + 2600;
            ent.alertAngle = Math.atan2(ent.y - pAt.y, ent.x - pAt.x);
            if (ent.isNeutralFierce) {
                ent.aggroPid = killerId;
                ent.aggroUntil = now + 18000;
            }
            ent.run = true;
            ent.digging = false;
        }
        if (burn && ent.hp > 0 && (kind === "zombie" || kind === "jaguar" || kind === "wolf" || kind === "animal")) {
            ent.burnTimer = Math.max(ent.burnTimer || 0, 150);
            if (kind === "zombie") ent.burning = true;
        }
        if (kind === "wolf" && ent.hp > 0 && killerId && sim.players[killerId]) {
            alertarMatilha(sim.wolves, ent.packId, ent.x, ent.y, killerId, now);
        }
        if (kind === "jaguar") {
            verificarPanicoOnca(ent);
            if (killerId && sim.players[killerId]) {
                if (ent.hp > 0) provocarOnca(ent, { kind: "player", id: killerId }, now);
                if (ent.isBaby) {
                    const mae = sim.jaguars.find(p => p.alive && !p.isBaby && p.id === ent.motherId)
                             || sim.jaguars.find(p => p.alive && !p.isBaby && p.id === ent.fatherId);
                    if (mae) provocarOnca(mae, { kind: "player", id: killerId }, now);
                }
            }
        }
        if (kind === "bird" && ent.hp > 0) {
            const ehFalcao = ent.genes?.f1 === 4 && ent.homeBiome !== "cold" && ent.genes?.f2 !== 1;
            if (ehFalcao && !ent.isBaby && killerId && sim.players[killerId] && ent.hp > (ent.maxHp || 16) * 0.30) {
                ent.resting = false;
                ent.onTree = false;
                ent.exhausted = false;
                ent.aggroPid = killerId;
                ent.aggroUntil = now + 12000;
                ent.diveFase = null;
                return true;
            }
            ent.stamina = Math.max(0, (ent.stamina || 0) - 3.5);
            if (ent.stamina <= 1.2 || ent.hp <= (ent.maxHp || 15) * 0.65) {
                ent.resting = true;
                ent.onTree = false;
                ent.exhausted = true;
                ent.restTimer = 0;
                ent.groundedUntil = now + 2200;
                ent.speed = 0;
            } else {
                ent.resting = false;
                const p = killerId ? sim.players[killerId] : null;
                if (p) ent.angle = Math.atan2(ent.y - p.y, ent.x - p.x);
            }
            return true;
        }
        if (ent.hp <= 0) {
            ent.hp = 0;
            if (kind === "zombie" || kind === "bird") ent.active = false;
            else ent.alive = false;
            if (kind === "jaguar") soltarPresaDaOnca(ent);

            if (kind === "zombie" && ent.type === "bomber" && !ent.exploded) {
                zumbis.explodirZumbi(ent, now);
            }
            let feathers = 0;
            if (kind === "bird") {
                const sz = ent.genes?.sz || 1;
                if (ent.isBaby) feathers = 2 + Math.floor(Math.random() * 3);
                else if (ent.genes?.f1 === 3) feathers = 3 + Math.floor(Math.random() * 3);
                else if (sz >= 1.06) feathers = 9 + Math.floor(Math.random() * 4);
                else feathers = 6 + Math.floor(Math.random() * 3);
            }
            emit("entity-killed", {
                kind, id, killerId, x: ent.x, y: ent.y,
                isBaby: Boolean(ent.isBaby || ent.isPup), isAlpha: Boolean(ent.isAlpha),
                isSabertooth: Boolean(ent.isSabertooth), isBlackMiniBoss: Boolean(ent.isBlackMiniBoss),
                feathers
            });
        }
        return true;
    };

    // 🌱 PLANTAÇÕES (enxada -> arbusto frutífero de 5 a 9 min com bônus de solo fértil)
    const plantacaoPublica = (pl) => ({ id: pl.id, x: pl.x, y: pl.y, r: pl.r, fruitId: pl.fruitId, growTimer: pl.growTimer, growTime: pl.growTime, ready: pl.ready, fertile: Boolean(pl.fertile) });

    sim.plantSeed = (pid, d, now = Date.now()) => {
        const p = sim.players[pid];
        const recusar = () => { if (d && d.fruitId) emit("plant-rejected", { targetId: pid, fruitId: d.fruitId }); return false; };
        if (!p || p.dead || !d) return false;
        const x = Number(d.x), y = Number(d.y);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !FRUTAS_SEMENTE.includes(d.fruitId)) return recusar();
        if (Math.hypot(p.x - x, p.y - y) > 320 || x < 0 || y < 0 || x > MAP || y > MAP) return recusar();
        if (isInRiver(x, y) || isInSand(x, y) || pontoNoBiomaFrio(sim.layout, x, y)) return recusar();
        for (const o of gridNearby(sim.obsGrid, x, y)) {
            if (o._moved || sim.destroyedResources[o.mapIdx]) continue;
            if (Math.hypot(x - o.x, y - o.y) < o.r + 18) return recusar();
        }
        for (const b of gridNearby(sim.bushGrid, x, y)) {
            if (!b.dead && Math.hypot(x - b.x, y - b.y) < b.r + 18) return recusar();
        }
        for (const st of Object.values(sim.structures)) {
            if (ESTRUTURAS_PASSAVEIS.has(st.type)) continue;
            if (Math.hypot(x - st.x, y - st.y) < (st.r || 20) + 18) return recusar();
        }
        let minhas = 0, totalPl = 0;
        for (const pl of Object.values(sim.plantations)) {
            totalPl++;
            if (Math.hypot(x - pl.x, y - pl.y) < 42) return recusar();
            if (pl.ownerId === pid) minhas++;
        }
        if (totalPl >= MAX_PLANTATIONS_TOTAL || minhas >= MAX_PLANTATIONS_PER_PLAYER) return recusar();
        const id = "p_" + (sim.nextEntityId++);
        const fertile = distanciaAgua(x, y) <= 320;
        const ehMaca = d.fruitId === "apple";
        const duracaoMs = ehMaca ? 960000 : (300000 + Math.random() * 240000);
        const pl = {
            id, x, y, r: 22, fruitId: d.fruitId,
            growTimer: 0, growTime: ehMaca ? 70 : 55,
            ready: false, fertile,
            cyclesLeft: ehMaca ? 3 : 0,
            expiresAt: now + duracaoMs, ownerId: pid
        };
        sim.plantations[id] = pl;
        emit("plantation-added", plantacaoPublica(pl));
        return true;
    };

    sim.harvestPlantation = (pid, id) => {
        const p = sim.players[pid];
        const pl = sim.plantations[id];
        if (!p || p.dead || !pl || !pl.ready || pl.burning) return false;
        if (Math.hypot(p.x - pl.x, p.y - pl.y) > 160) return false;
        pl.ready = false;
        pl.growTimer = 0;
        if (pl.fruitId === "apple") {
            pl.cyclesLeft = (pl.cyclesLeft ?? 3) - 1;
            emit("plantation-harvested", { id, harvesterId: pid, fruitId: "apple", wood: 1, sticks: 1, x: pl.x, y: pl.y });
            if (pl.cyclesLeft <= 0) {
                delete sim.plantations[id];
                emit("plantation-removed", { id, x: pl.x, y: pl.y, expired: true });
            }
            return true;
        }
        emit("plantation-harvested", { id, harvesterId: pid, fruitId: pl.fruitId, x: pl.x, y: pl.y });
        return true;
    };

    sim.ignitePlantation = (pid, id, now = Date.now()) => {
        const p = sim.players[pid];
        const pl = id ? sim.plantations[id] : null;
        if (!p || p.dead || !pl || pl.burning) return false;
        if (sim.weather === "rain" || sim.weather === "storm") return false;
        if (Math.hypot(p.x - pl.x, p.y - pl.y) > 180) return false;
        pl.burning = true;
        pl.ready = false;
        pl.burnStart = now;
        pl.burnDuration = 10000;
        emit("plantation-burning", { id: pl.id, duration: pl.burnDuration });
        return true;
    };

    // 🛏️ Renascer na cama: zumbis e onças por perto são afastados (agora vale nos dois modos)
    sim.respawnAtBed = (pid, bedId) => {
        const bed = sim.structures[bedId];
        const p = sim.players[pid];
        if (!bed || bed.type !== "bed" || !p) return false;
        if (bed.ownerId && bed.ownerId !== pid) return false;
        zumbis.afastarDaCama(bed);
        for (const w of sim.wolves) {
            if (w.alive && Math.hypot(w.x - bed.x, w.y - bed.y) < 350) {
                w.mode = "patrol"; w.packTargetPid = null; w.packAlertUntil = 0;
                w.lungeFase = null; w.isDashing = false;
                const angW = Math.atan2(w.y - bed.y, w.x - bed.x);
                w.x = Math.max(60, Math.min(MAP - 60, bed.x + Math.cos(angW) * 520));
                w.y = Math.max(60, Math.min(MAP - 60, bed.y + Math.sin(angW) * 520));
            }
        }
        for (const j of sim.jaguars) {
            if (!j.alive || Math.hypot(j.x - bed.x, j.y - bed.y) >= 350) continue;
            soltarPresaDaOnca(j);
            const ang = Math.atan2(j.y - bed.y, j.x - bed.x);
            j.x = Math.max(60, Math.min(MAP - 60, bed.x + Math.cos(ang) * 600));
            j.y = Math.max(60, Math.min(MAP - 60, bed.y + Math.sin(ang) * 600));
            j.inBush = false; j.shelterBush = null; j.mode = "wander"; j.seriousUntil = 0; j.provoker = null; j.chasePid = null; j.estado = "vadiando";
        }
        p.dead = false;
        p.pinnedBy = null;
        return true;
    };

    // 🐆 o jogador se debate quando a onça o prende
    sim.struggle = (pid, now = Date.now()) => {
        if (now - (sim.lastStruggleAt[pid] || 0) < 100) return false;
        sim.lastStruggleAt[pid] = now;
        for (const j of sim.jaguars) {
            if (j.alive && j.mode === "pin" && j.pinPid === pid) { aliviarPin(j, 220); return true; }
        }
        return false;
    };

    // 🎣 PESCA: o servidor decide qual peixe morde; o minigame continua no cliente
    sim.fishCaught = (pid) => {
        const p = sim.players[pid];
        if (!p) return false;
        let f = sim.fish.find(q => q.alive && q.hookedBy === pid);
        if (!f && p.hook) {
            let md = 400;
            for (const q of sim.fish) {
                if (!q.alive) continue;
                const d = Math.hypot(q.x - p.hook.x, q.y - p.hook.y);
                if (d < md) { md = d; f = q; }
            }
        }
        p.fishOn = null;
        if (!f) return false;
        f.alive = false; f.hookedBy = null;
        emit("entity-killed", {
            kind: "fish", id: f.id, killerId: pid, x: f.x, y: f.y,
            caughtByRod: true, itemId: itemDoPeixe(f), fishCount: f.dropCount || 1
        });
        return true;
    };

    sim.fishReleased = (pid, now = Date.now()) => {
        const p = sim.players[pid];
        if (p) p.fishOn = null;
        for (const f of sim.fish) {
            if (f.alive && f.hookedBy === pid) {
                f.hookedBy = null;
                f.isBoosting = true; f.boostUntil = now + 1500; f.lastBoost = now; f.refuseUntil = now + 8000;
                f.angle = Math.random() * Math.PI * 2;
            }
        }
    };

    // Despachante único dos eventos que o jogador envia (servidor e singleplayer usam o MESMO caminho)
    sim.assustarPeixesFlecha = (x, y, vx, vy, now = Date.now()) => {
        peixes.assustarFlecha(x, y, vx, vy, now);
    };

    sim.clientEvent = (pid, ev, data, now = Date.now()) => {
        switch (ev) {
            case "plant-seed": return sim.plantSeed(pid, data, now);
            case "harvest-plantation": return sim.harvestPlantation(pid, data && data.id);
            case "respawn-bed": return sim.respawnAtBed(pid, data && data.bedId);
            case "struggle": return sim.struggle(pid, now);
            case "fish-caught": return sim.fishCaught(pid);
            case "fish-released": return sim.fishReleased(pid, now);
            case "arrow-dodge":
                if (data && Number.isFinite(Number(data.x)) && Number.isFinite(Number(data.y))) {
                    peixes.assustarFlecha(Number(data.x), Number(data.y), Number(data.vx) || 0, Number(data.vy) || 0, now);
                }
                return true;
            case "ignite-bush": return sim.igniteBush(pid, data && data.bushIdx, now);
            case "ignite-tree": return sim.igniteTree(pid, data && data.mapIdx, now);
            case "ignite-plantation": return sim.ignitePlantation(pid, data && data.id, now);
            case "create-gravestone": return sim.createGravestone(pid, data, now);
            case "drop-item": return sim.dropItem(pid, data, now);
            case "collect-drop": return sim.collectDrop(pid, data, now);
            default: return false;
        }
    };
    sim.CLIENT_EVENTS = [
        "plant-seed", "harvest-plantation", "respawn-bed", "struggle",
        "fish-caught", "fish-released", "arrow-dodge", "ignite-bush", "ignite-tree", "ignite-plantation",
        "create-gravestone", "drop-item", "collect-drop"
    ];

    sim.createGravestone = (pid, data, now = Date.now()) => {
        const p = sim.players[pid];
        if (!p || (p.lastGraveAt && now - p.lastGraveAt < 2000)) return false;
        p.lastGraveAt = now;
        const itens = Array.isArray(data?.items)
            ? data.items.filter(s => s && s.id && Number(s.count) > 0).slice(0, 27)
            : [];
        const x = Math.max(40, Math.min(MAP - 40, Number.isFinite(Number(data?.x)) ? Number(data.x) : p.x));
        const y = Math.max(40, Math.min(MAP - 40, Number.isFinite(Number(data?.y)) ? Number(data.y) : p.y));
        const ownerName = String(data?.ownerName || p.name || "Sobrevivente").slice(0, 16);
        let slots = [];
        const hasLoot = itens.length > 0;
        if (hasLoot) {
            const tam = Math.min(30, Math.max(10, Math.ceil(itens.length / 5) * 5));
            slots = new Array(tam).fill(null);
            for (let i = 0; i < itens.length; i++) {
                slots[i] = { id: String(itens[i].id), count: Math.floor(Number(itens[i].count)) };
            }
        }
        // Ao morrer de novo, apaga a lápide anterior desse mesmo jogador
        for (const id in sim.structures) {
            const st = sim.structures[id];
            if (st.type === "gravestone" && st.ownerId === pid) {
                delete sim.structures[id];
                emit("structure-destroyed", { id });
            }
        }
        const grave = {
            type: "gravestone",
            id: "grave_" + (sim.nextEntityId++),
            x: Math.round(x), y: Math.round(y), r: 22, hp: 1, maxHp: 1,
            ownerId: pid,
            ownerName,
            hasLoot,
            slots,
            expiresAt: now + (hasLoot ? 240000 : 45000)
        };
        sim.structures[grave.id] = grave;
        sim._stDirty = true;
        emit("structure-placed", grave);
        return true;
    };

    sim.dropItem = (pid, data, now = Date.now()) => {
        const p = sim.players[pid];
        const item = data?.item;
        if (!p || p.dead || !item || !item.id || !(Number(item.count) > 0)) return false;
        const count = Math.min(100, Math.floor(Number(item.count)));
        let totalDrops = 0, meusDrops = 0;
        for (const st of Object.values(sim.structures)) {
            if (st.type !== "dropped_item") continue;
            totalDrops++;
            if (st.ownerId === pid) meusDrops++;
        }
        if (totalDrops >= MAX_DROPS_TOTAL || meusDrops >= MAX_DROPS_PER_PLAYER) {
            emit("drop-rejected", { targetId: pid, item: { id: String(item.id), count } });
            return false;
        }
        const rawX = Number.isFinite(Number(data?.x)) ? Number(data.x) : p.x;
        const rawY = Number.isFinite(Number(data?.y)) ? Number(data.y) : p.y;
        const d = Math.hypot(rawX - p.x, rawY - p.y);
        const x = Math.max(30, Math.min(MAP - 30, d > 240 ? p.x + Math.cos(p.angle || 0) * 42 : rawX));
        const y = Math.max(30, Math.min(MAP - 30, d > 240 ? p.y + Math.sin(p.angle || 0) * 42 : rawY));

        const drop = {
            type: "dropped_item",
            id: "drop_" + (sim.nextEntityId++),
            x: Math.round(x), y: Math.round(y), r: 16, hp: 1, maxHp: 1,
            item: { id: String(item.id), count },
            ownerId: pid,
            noAutoUntil: now + 1800,
            expiresAt: now + 180000
        };
        sim.structures[drop.id] = drop;
        sim._stDirty = true;
        emit("structure-placed", drop);
        return true;
    };

    sim.collectDrop = (pid, data, now = Date.now()) => {
        const p = sim.players[pid];
        const id = data?.id;
        const st = id ? sim.structures[id] : null;
        if (!p || p.dead || !st || st.type !== "dropped_item") return false;
        if (st.ownerId === pid && now < (st.noAutoUntil || 0)) return false;
        if (Math.hypot(p.x - st.x, p.y - st.y) > 95) return false;
        const maxTake = Math.max(0, Math.floor(Number(data?.maxTake) || 0));
        if (maxTake <= 0) return false;

        const qtd = Math.min(st.item.count, maxTake);
        const entregue = { id: st.item.id, count: qtd };
        if (qtd >= st.item.count) {
            delete sim.structures[id];
            sim._stDirty = true;
            emit("structure-destroyed", { id });
        } else {
            st.item.count -= qtd;
            emit("drop-updated", { id, item: { ...st.item } });
        }
        emit("drop-collected", { targetId: pid, item: entregue, x: st.x, y: st.y });
        return true;
    };

    sim.damageResource = (mapIdx, hp, now = Date.now(), pid = null) => {
        const idx = Number(mapIdx);
        const res = sim.resByIdx[idx];
        if (res && Number.isFinite(Number(hp))) {
            if (Number(hp) < res.hp && !sim.burningTrees[idx]) abelhas.agredir(idx, pid, now);
            res.hp = Math.max(0, Math.min(res.maxHp || 200, Number(hp)));
            res.lastDamagedAt = now;
            if (res.hp < res.maxHp) sim.damagedResources[idx] = res;
            else delete sim.damagedResources[idx];
        }
    };

    sim.igniteTree = (pid, mapIdx, now = Date.now()) => {
        const p = sim.players[pid];
        const res = sim.resByIdx[mapIdx];
        if (!p || p.dead || !res || (res.type !== "tree" && res.type !== "palm")) return false;
        if (sim.weather === "rain" || sim.weather === "storm") return false;
        if (sim.destroyedResources[mapIdx] || sim.burningTrees[mapIdx]) return false;
        if (Math.hypot(p.x - res.x, p.y - res.y) > (res.origR || res.r || 40) + 140) return false;
        const hpAtual = Math.max(1, res.hp ?? res.maxHp ?? 100);
        sim.burningTrees[mapIdx] = { hp: hpAtual, type: res.type, dmgPerSec: 4, endsAt: now + 8000 };
        emit("tree-burning", { mapIdx: Number(mapIdx), hp: Math.round(hpAtual), duration: 8000 });
        return true;
    };

    sim.igniteBush = (pid, bushIdx, now = Date.now()) => {
        const p = sim.players[pid];
        const b = sim.arbustos[bushIdx];
        if (!p || p.dead || !b || b.dead || b.burning) return false;
        if (sim.weather === "rain" || sim.weather === "storm") return false;
        if (Math.hypot(p.x - b.x, p.y - b.y) > 180) return false;
        b.burning = true;
        b.burnStart = now;
        b.burnDuration = 14000; // 14s queimando e secando até morrer
        delete sim.pickedBushes[bushIdx];
        sim.burningBushes[bushIdx] = b;
        emit("bush-burning", { bushIdx: Number(bushIdx), duration: b.burnDuration });
        return true;
    };

    sim.placeStructure = (obj) => {
        if (!obj || !obj.id || !obj.type) return null;
        const x = Number(obj.x), y = Number(obj.y);
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > MAP || y < 0 || y > MAP) return null;
        if (obj.type !== "loot_bag" && isInRiver(x, y)) return null;
        if (!ESTRUTURAS_DROP_SEGURO.has(obj.type)) {
            let totalSt = 0, minhasSt = 0;
            for (const st of Object.values(sim.structures)) {
                if (ESTRUTURAS_DROP_SEGURO.has(st.type)) continue;
                totalSt++;
                if (obj.ownerId && st.ownerId === obj.ownerId) minhasSt++;
            }
            if (totalSt >= MAX_STRUCTURES_TOTAL || (obj.ownerId && minhasSt >= MAX_STRUCTURES_PER_PLAYER)) return null;
        }
        sim.structures[obj.id] = { ...obj, x, y };
        sim._stDirty = true;
        return sim.structures[obj.id];
    };

    sim.damageStructure = (id, hp) => {
        const st = sim.structures[id];
        if (!st || !Number.isFinite(Number(hp))) return;
        st.hp = Math.max(0, Math.min(st.maxHp || 9999, Number(hp)));
    };

    sim.destroyStructure = (id) => {
        delete sim.structures[id];
        sim._stDirty = true;
    };

    sim.destroyResource = (mapIdx, type, now = Date.now(), pid = null) => {
        if (mapIdx === undefined) return;
        const queimou = Boolean(sim.burningTrees[mapIdx]);
        delete sim.damagedResources[mapIdx];
        delete sim.burningTrees[mapIdx];
        const tempoMs = type === "diamond" ? 240000 : (type === "gold" ? 180000 : (type === "iron" ? 150000 : (type === "coal" ? 110000 : 120000)));
        sim.destroyedResources[mapIdx] = { respawnAt: now + tempoMs, type };
        if (type === "tree") {
            if (!queimou) abelhas.agredir(mapIdx, pid, now); // derrubada no machado: o enxame revida
            abelhas.aoDerrubarColmeia(mapIdx);
        }
    };

    sim.pickBush = (bushIdx, now = Date.now()) => {
        if (bushIdx === undefined) return;
        const b = sim.arbustos[bushIdx];
        const fertile = b ? distanciaAgua(b.x, b.y) <= 320 : false;
        sim.pickedBushes[bushIdx] = { respawnAt: now + 120000, fertile };
    };

    const r2d = (v) => Math.round(v * 100) / 100;
    const _snapWolves = [], _snapJaguars = [], _snapAnimals = [], _snapPocoes = [];
    const _snapOut = { zombies: null, wolves: _snapWolves, jaguars: _snapJaguars, animals: _snapAnimals, pocoes: _snapPocoes };
    const _wildBirds = [], _wildBees = [], _wildFish = [];
    const _wildOut = { birds: _wildBirds, bees: _wildBees, fish: _wildFish };

    sim.getEntitiesSnapshot = () => {
        const agoraSnap = Date.now();
        _snapOut.zombies = zumbis.snapshot();
        _snapWolves.length = 0;
        _snapJaguars.length = 0;
        _snapAnimals.length = 0;
        _snapPocoes.length = 0;

        for (let i = 0; i < sim.wolves.length; i++) {
            const w = sim.wolves[i];
            if (!w.alive) continue;
            let o = w._net;
            if (!o) { o = w._net = { id: w.id, x: 0, y: 0, r: 0, hp: 0, maxHp: 0, angle: 0, al: 0, pu: 0, lv: 0, mode: "", atk: 0, paw: 1, bn: 0, gn: null }; }
            o.x = Math.round(w.x); o.y = Math.round(w.y); o.r = w.r;
            o.hp = Math.round(w.hp); o.maxHp = w.maxHp; o.angle = r2d(w.angle);
            o.al = w.isAlpha ? 1 : 0; o.pu = w.isPup ? 1 : 0; o.lv = (w.loveUntil > agoraSnap) ? 1 : 0;
            o.mode = w.mode; o.atk = r2d(w.atk || 0);
            o.paw = w.paw; o.bn = w.burnTimer > 0 ? 1 : 0;
            o.gn = w.genes || null;
            _snapWolves.push(o);
        }
        for (let i = 0; i < sim.jaguars.length; i++) {
            const j = sim.jaguars[i];
            if (!j.alive) continue;
            let o = j._net;
            if (!o) {
                o = j._net = {
                    id: j.id, x: 0, y: 0, r: 0, hp: 0, maxHp: 0, angle: 0,
                    fleeing: false, estado: "", isDashing: false, mode: "", atk: 0, paw: 1, lp: 0,
                    cp: null, bn: 0, ib: 0, cr: 0, bb: 0, lv: 0, st: 0, mb: 0, fr: 0, uf: 0, gn: null
                };
            }
            o.x = Math.round(j.x); o.y = Math.round(j.y); o.r = j.r;
            o.hp = Math.round(j.hp); o.maxHp = j.maxHp; o.angle = r2d(j.angle);
            o.fleeing = Boolean(j.fleeing);
            o.estado = j.estado; o.isDashing = j.isDashing;
            o.mode = j.mode; o.atk = r2d(j.atk || 0); o.paw = j.paw; o.lp = r2d(j.lp || 0);
            o.cp = j.chasingPlayerId || null;
            o.bn = j.burnTimer > 0 ? 1 : 0;
            o.ib = j.inBush ? 1 : 0;
            o.cr = j.carryingRabbit ? 1 : 0;
            o.bb = j.isBaby ? 1 : 0;
            o.lv = (j.loveUntil > agoraSnap) ? 1 : 0;
            o.st = j.isSabertooth ? 1 : 0;
            o.mb = j.isBlackMiniBoss ? 1 : 0;
            o.fr = j.furious ? 1 : 0;
            o.uf = j.ultraFurious ? 1 : 0;
            o.gn = j.genes || null;
            _snapJaguars.push(o);
        }
        for (let i = 0; i < sim.animals.length; i++) {
            const a = sim.animals[i];
            if (!a.alive) continue;
            let o = a._net;
            if (!o) {
                o = a._net = {
                    id: a.id, x: 0, y: 0, r: 0, hp: 0, maxHp: 0, angle: 0,
                    h: 0, cr: 0, run: 0, dig: 0, bn: 0, gn: null, bb: 0, lv: 0
                };
            }
            o.x = Math.round(a.x); o.y = Math.round(a.y); o.r = a.r;
            o.hp = Math.round(a.hp); o.maxHp = a.maxHp; o.angle = r2d(a.angle);
            o.h = a.isInHole ? 1 : 0; o.cr = a.crippled ? 1 : 0; o.run = a.run ? 1 : 0; o.dig = a.digging ? 1 : 0;
            o.bn = a.burnTimer > 0 ? 1 : 0;
            o.gn = a.genes || null;
            o.bb = a.isBaby ? 1 : 0;
            o.lv = (a.loveUntil > agoraSnap) ? 1 : 0;
            _snapAnimals.push(o);
        }
        fauna.snapshot(_snapAnimals, agoraSnap);
        for (let i = 0; i < sim.pocoes.length; i++) {
            const pc = sim.pocoes[i];
            let o = pc._net;
            if (!o) { o = pc._net = { id: pc.id, x: 0, y: 0, fase: "", h: 0, r: 75, k: 0 }; }
            o.x = Math.round(pc.x);
            o.y = Math.round(pc.y);
            o.fase = pc.fase;
            o.h = Math.round(pc.h || 0);
            o.r = pc.r || 75;
            o.k = r2d(pc.k || 0);
            _snapPocoes.push(o);
        }
        return _snapOut;
    };

    // Pássaros e peixes só vão para quem está perto (rede leve, zero GC)
    sim.getWildlifeFor = (p, raio = 1300) => {
        const px = p ? p.x : 0, py = p ? p.y : 0;
        const agoraSnap = Date.now();
        _wildBirds.length = 0;
        _wildBees.length = 0;
        _wildFish.length = 0;
        for (let i = 0; i < sim.birds.length; i++) {
            const b = sim.birds[i];
            if (!b.active || Math.abs(b.x - px) >= raio || Math.abs(b.y - py) >= raio) continue;
            let o = b._net;
            if (!o) { o = b._net = { id: b.id, x: 0, y: 0, a: 0, rs: 0, sp: 0, ms: 0, hp: 0, mh: 0, gn: null, bb: 0, lv: 0, hv: 0 }; }
            o.x = Math.round(b.x); o.y = Math.round(b.y); o.a = r2d(b.angle);
            o.rs = b.resting ? 1 : 0; o.sp = r2d(b.speed); o.ms = r2d(b.maxSpeed); o.hp = b.hp; o.mh = b.maxHp;
            o.gn = b.genes || null;
            o.bb = b.isBaby ? 1 : 0; o.lv = (b.loveUntil > agoraSnap) ? 1 : 0;
            o.hv = b.hovering ? 1 : 0;
            _wildBirds.push(o);
        }
        for (let i = 0; i < sim.bees.length; i++) {
            const b = sim.bees[i];
            if (!b.active || b.state === "inside" || Math.abs(b.x - px) >= raio || Math.abs(b.y - py) >= raio) continue;
            let o = b._net;
            if (!o) { o = b._net = { id: b.id, x: 0, y: 0, a: 0, pl: 0, df: 0, wp: 0 }; }
            o.x = Math.round(b.x); o.y = Math.round(b.y); o.a = r2d(b.angle);
            o.pl = b.pollen ? 1 : 0;
            o.df = b.state === "defend" ? 1 : 0; o.wp = b.wasp ? 1 : 0;
            _wildBees.push(o);
        }
        for (let i = 0; i < sim.fish.length; i++) {
            const f = sim.fish[i];
            if (!f.alive || Math.abs(f.x - px) >= raio || Math.abs(f.y - py) >= raio) continue;
            let o = f._net;
            if (!o) {
                o = f._net = {
                    id: f.id, x: 0, y: 0, a: 0, b: 0, p: 0, c: f.color, pl: f.pele, fm: f.forma || 0,
                    hp: 35, mh: 35, gn: null, ag: 0, sk: 0, sh: 0, gp: 0, bb: 0, lv: 0
                };
            }
            o.x = Math.round(f.x); o.y = Math.round(f.y); o.a = r2d(f.angle);
            o.b = f.isBoosting ? 1 : 0; o.p = f.hookedBy ? 1 : 0; o.c = f.color; o.pl = f.pele; o.fm = f.forma || 0;
            o.hp = Math.round(f.hp ?? f.maxHp ?? 35); o.mh = f.maxHp || 35;
            o.gn = f.genes || null; o.ag = f.aggro ? 1 : 0;
            o.sk = f.spiked ? 1 : 0; o.sh = (f.shockUntil > agoraSnap) ? 1 : 0;
            o.gp = f.isGiantPeaceful ? 1 : 0;
            o.bb = f.isBaby ? 1 : 0; o.lv = (f.loveUntil > agoraSnap) ? 1 : 0;
            _wildFish.push(o);
        }
        return _wildOut;
    };

    function baseMaxHp(res) {
        if (res.type === "tree") return (res.origR >= 70 ? 200 : 100);
        if (res.type === "palm") return 150;
        if (res.type === "diamond") return 210;
        if (res.type === "coal") return 95;
        if (res.type === "gold") return 134;
        if (res.type === "iron") return 170;
        if (res.type === "stone") return 100;
        return 1;
    }

    function aplicarFaseRecurso(res, stage, manterProporcao = false) {
        const s = Math.max(0, Math.min(2, stage));
        const escVida = s === 0 ? 0.50 : (s === 1 ? 0.75 : 1.0);
        const escCol = s === 0 ? 0.62 : (s === 1 ? 0.82 : 1.0);
        const oldMax = res.maxHp || baseMaxHp(res);
        const newMax = Math.max(1, Math.round(baseMaxHp(res) * escVida));
        res.stage = s;
        res.maxHp = newMax;
        res.r = Math.max(8, Math.round((res.origColR || res.r) * escCol));
        if (manterProporcao && oldMax > 0) {
            res.hp = Math.max(1, Math.min(newMax, Math.round((res.hp / oldMax) * newMax)));
        } else {
            res.hp = newMax;
        }
    }

    function moverRecursoSim(res, nx, ny) {
        if (res.type === "stick") {
            res.x = nx; res.y = ny;
            return res;
        }
        gridRemove(sim.obsGrid, res);
        res._moved = true;
        const novo = { ...res, x: nx, y: ny, _moved: false };
        sim.resByIdx[res.mapIdx] = novo;
        gridInsert(sim.obsGrid, novo);
        return novo;
    }

    function pontoLivreDeEntidades(x, y, padObs, padPlayer) {
        for (const p of Object.values(sim.players)) {
            if (!p.dead && Math.hypot(p.x - x, p.y - y) < padPlayer) return false;
        }
        for (const a of sim.animals) {
            if (a.alive && !a.isInHole && Math.hypot(a.x - x, a.y - y) < 65) return false;
        }
        for (const j of sim.jaguars) {
            if (j.alive && Math.hypot(j.x - x, j.y - y) < 75) return false;
        }
        for (const z of sim.zombies) {
            if (z.active && Math.hypot(z.x - x, z.y - y) < 75) return false;
        }
        for (const st of Object.values(sim.structures)) {
            if (Math.hypot(st.x - x, st.y - y) < (st.r || 24) + padObs) return false;
        }
        for (const o of gridNearby(sim.obsGrid, x, y)) {
            if (o._moved || sim.destroyedResources[o.mapIdx]) continue;
            if (Math.hypot(o.x - x, o.y - y) < (o.origR || o.r || 30) + padObs) return false;
        }
        return true;
    }

    function acharNovoLocalRecurso(res) {
        const tipo = res.type;
        for (let t = 0; t < 40; t++) {
            let x, y;
            if (tipo === "stone" || tipo === "coal" || tipo === "iron" || tipo === "gold" || tipo === "diamond") {
                const ms = sim.layout.montanhas;
                const frias = ms.filter(q => q.cold);
                const m = (tipo === "diamond" && frias.length > 0 && Math.random() < 0.80)
                    ? frias[Math.floor(Math.random() * frias.length)]
                    : ms[Math.floor(Math.random() * ms.length)];
                const a = Math.random() * Math.PI * 2;
                const d = m.r * (0.35 + Math.random() * 0.55);
                x = Math.round(m.x + Math.cos(a) * d);
                y = Math.round(m.y + Math.sin(a) * d);
                if (isInRiver(x, y)) continue;
                if (Math.hypot(x - res.x, y - res.y) < 180 && t < 30) continue;
                if (pontoLivreDeEntidades(x, y, 50, 140)) return { x, y };
            } else if (tipo === "palm") {
                x = Math.round(60 + Math.random() * (MAP - 120));
                y = Math.round(60 + Math.random() * (MAP - 120));
                if (!isInSand(x, y)) continue;
                if (Math.hypot(x - res.x, y - res.y) < 180 && t < 30) continue;
                if (pontoLivreDeEntidades(x, y, 55, 130)) return { x, y };
            } else if (tipo === "stick") {
                x = Math.round(60 + Math.random() * (MAP - 120));
                y = Math.round(60 + Math.random() * (MAP - 120));
                if (isInRiver(x, y) || isInSand(x, y) || inMountain(x, y, 25)) continue;
                if (Math.hypot(x - res.x, y - res.y) < 200 && t < 30) continue;
                if (pontoLivreDeEntidades(x, y, 35, 120)) return { x, y };
            } else {
                // tree (comum ou pinheiro)
                x = Math.round(80 + Math.random() * (MAP - 160));
                y = Math.round(80 + Math.random() * (MAP - 160));
                if (isInRiver(x, y) || isInSand(x, y) || inMountain(x, y, 35)) continue;
                if (Math.hypot(x - res.x, y - res.y) < 240 && t < 30) continue;
                let pertoArb = false;
                for (const b of gridNearby(sim.bushGrid, x, y)) {
                    if (!b.dead && Math.hypot(b.x - x, b.y - y) < 110) { pertoArb = true; break; }
                }
                if (pertoArb) continue;
                if (pontoLivreDeEntidades(x, y, 85, 160)) return { x, y };
            }
        }
        if (pontoLivreDeEntidades(res.x, res.y, 15, 90)) return { x: res.x, y: res.y };
        return null;
    }

    // Dados estáticos/lentos que o cliente precisa ao entrar
    sim.getWorldExtras = () => ({
        tocas: sim.tocas,
        nests: sim.nests.map(n => ({ id: n.id, kind: n.kind || "bird", x: n.x, y: n.y, r: n.r || 16, onTree: Boolean(n.onTree), eggs: n.eggs, hatched: n.hatched, hp: n.hp, maxHp: n.maxHp })),
        plantations: Object.values(sim.plantations).map(plantacaoPublica),
        burnedBushes: Object.keys(sim.burnedBushes).map(Number),
        burningBushes: Object.entries(sim.burningBushes).map(([idx, b]) => ({
            bushIdx: Number(idx),
            remainingMs: Math.max(500, b.burnDuration - (Date.now() - b.burnStart))
        })),
        burningTrees: Object.entries(sim.burningTrees).map(([idx, info]) => ({
            mapIdx: Number(idx),
            hp: Math.round(sim.resByIdx[Number(idx)]?.hp ?? info.hp ?? 100),
            remainingMs: Math.max(500, info.endsAt - Date.now())
        })),
        damagedResources: Object.entries(sim.damagedResources).map(([idx, r]) => ({
            mapIdx: Number(idx),
            hp: Math.round(r.hp)
        })),
        modifiedResources: Object.values(sim.movedResources),
        bossFireZones: sim.fireZones
            .filter(fz => fz.isBoss && fz.expiresAt > Date.now())
            .map(fz => ({ x: Math.round(fz.x), y: Math.round(fz.y), r: fz.r, ms: Math.max(200, fz.expiresAt - Date.now()) })),
        hives: sim.colmeias
            .filter(c => !sim.destroyedResources[c.mapIdx] && (c.rebuilt || (c.stage !== undefined && c.stage < 2) || c.wasp))
            .map(c => ({ mapIdx: c.mapIdx, stage: c.stage ?? 2, wasp: Boolean(c.wasp) }))
    });

    return sim;
}