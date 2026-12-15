// 🧠 SIMULAÇÃO UNIFICADA DO MUNDO (Servidor Multiplayer + Cliente Singleplayer)
import {
    MAP,
    DAY_DURATION, NIGHT_DURATION, BLOOD_MOON_DURATION, BLOOD_MOON_CHANCE
} from "../constants.js";
import { criarPRNG } from "../seed.js";
import { sortearLua } from "../moons.js";
import { gridInsert, gridNearby, gridRemove } from "../grid.js";
import {
    gerarMundo, pontoEmAgua, pontoEmAreia, pontoEmMontanha,
    distanciaAguaLayout, pontoAleatorioNaAgua, pontoNoBiomaFrio
} from "../world.js";
import { ONCA, estadoInicialOnca, atualizarOnca, provocarOnca, aliviarPin } from "./onca.js";
import { alertarMatilha, atualizarLobos, criarLobo, criarEstadoLobos } from "./lobo.js";
import { resolverColisoesGrupo } from "./colisoes.js";
import { criarCoelhosSim } from "./coelho.js";
import { criarPassarosSim } from "./passaro.js";
import { criarPeixesSim, itemDoPeixe } from "./peixe.js";
import { criarZumbisSim } from "./zumbi.js";
import { criarAbelhasSim } from "./abelha.js";
import { ESTRUTURAS_PASSAVEIS, empurrarDeCirculo } from "./colisaoObstaculos.js";

export { ONCA };
const FRUTAS_SEMENTE = ["apple", "grape", "pepper"];
const MAX_JAGUARS = 24;
const MAX_PLANTATIONS_TOTAL = 320;
const MAX_PLANTATIONS_PER_PLAYER = 35;
const MAX_DROPS_TOTAL = 240;
const MAX_DROPS_PER_PLAYER = 35;
const MAX_STRUCTURES_TOTAL = 1200;
const MAX_STRUCTURES_PER_PLAYER = 180;
const TEMPO_CRESCIMENTO_ONCA_MS = 210000;   // 3,5 min
const ESTRUTURAS_BLOQUEIO = new Set(["wall_wood", "gate_wood", "campfire", "campfire_coal", "chest"]);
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
    return { x: 19000, y: 20000 };
}

function verificarPanicoOnca(j) {
    if (j.panicChecked || !j.alive || j.hp <= 0) return;
    if (j.hp < j.maxHp * 0.10) {
        j.panicChecked = true;
        j.fleeing = Math.random() < 0.55;
    }
}

export function createWorldSim({ seed, onEmit }) {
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
    const fogueirasTick = [];
    function reconstruirGridEstruturas() {
        for (let i = 0; i < stGridAtivas.length; i++) stGridAtivas[i].length = 0;
        stGridAtivas.length = 0;
        fogueirasTick.length = 0;
        for (const id in sim.structures) {
            const st = sim.structures[id];
            const key = Math.floor(st.x / ST_CELL) * 1024 + Math.floor(st.y / ST_CELL);
            let cell = stGrid.get(key);
            if (!cell) { cell = []; stGrid.set(key, cell); }
            if (cell.length === 0) stGridAtivas.push(cell);
            cell.push(st);
            if (st.type === "campfire" || st.type === "campfire_coal") {
                fogueirasTick.push({ x: st.x, y: st.y, r: st.type === "campfire_coal" ? 230 : 170 });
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
        emit("structure-destroyed", { id: res.id });
        if (res.type === "chest" && Array.isArray(res.slots) && res.slots.some(s => s)) {
            const bag = {
                type: "loot_bag",
                x: res.x, y: res.y, r: 18, hp: 1, maxHp: 1,
                id: "bag_" + (sim.nextEntityId++),
                slots: res.slots.map(s => s ? { ...s } : null)
            };
            sim.structures[bag.id] = bag;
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
    const ctxEspecies = { sim, emit, isInRiver, inMountain, acharSpawnLivre };
    const coelhos = criarCoelhosSim(ctxEspecies);
    const passaros = criarPassarosSim(ctxEspecies);
    const peixes = criarPeixesSim(ctxEspecies);
    const { criarCoelho } = coelhos;
    const { criarPassaro, acharFloresPerto } = passaros;
    const { criarPeixe } = peixes;
    const abelhas = criarAbelhasSim({ sim, emit, isInRiver, acharFloresPerto });
    const estadoLobos = criarEstadoLobos();
    const zumbis = criarZumbisSim({
        sim, emit, isInRiver, inMountain, estruturasPerto, empurrarDeObstaculos,
        danoEstrutura, danoCoelho, danoNaOnca, ESTRUTURAS_BLOQUEIO
    });


    function acharSpawnFrio(layout) {
        for (let i = 0; i < 90; i++) {
            const x = 120 + Math.random() * (MAP - 240);
            const y = 120 + Math.random() * 8200;
            if (!pontoNoBiomaFrio(layout, x, y)) continue;
            if (!pontoEmAgua(layout, x, y) && !pontoEmMontanha(layout, x, y, 45)) return { x, y };
        }
        return { x: 18000, y: 3500 };
    }

    function criarMatilhaLobos() {
        const centro = acharSpawnFrio(sim.layout);
        const packId = "pack_" + (sim.nextEntityId++);
        const qtd = 3 + Math.floor(Math.random() * 3); // 3 a 5 lobos por grupo
        const flancos = [0, -0.65, 0.65, -1.25, 1.25];
        for (let i = 0; i < qtd; i++) {
            const ang = (Math.PI * 2 / qtd) * i;
            const d = i === 0 ? 0 : 48 + Math.random() * 40;
            const wx = Math.max(80, Math.min(MAP - 80, centro.x + Math.cos(ang) * d));
            const wy = Math.max(80, Math.min(MAP - 80, centro.y + Math.sin(ang) * d));
            if (isInRiver(wx, wy) || inMountain(wx, wy, 30)) continue;
            sim.wolves.push(criarLobo({
                packId,
                isAlpha: i === 0,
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
        const pos = opts.x !== undefined ? { x: opts.x, y: opts.y } : acharSpawnLivre(sim.layout);
        const now = opts.now || Date.now();
        const novaOnca = {
            id: "j_" + (sim.nextEntityId++),
            x: pos.x, y: pos.y, r: isBaby ? 16 : 25,
            hp: isBaby ? 200 : 620, maxHp: isBaby ? 200 : 620, alive: true,
            angle: Math.random() * Math.PI * 2,
            speed: isBaby ? 3.85 : 4.05,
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
            loveUntil: 0, mateCooldownAt: now + 30000, courtWith: null, courtSec: 0
        };
        sim.jaguars.push(novaOnca);
        return novaOnca;
    }
    function empurrarDeObstaculos(ent, radiusEnt) {
        let colidiuAng = null;
        const perto = gridNearby(sim.obsGrid, ent.x, ent.y);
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
            emit("entity-killed", { kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y });
            return;
        }
        verificarPanicoOnca(j);
    }


    function matarEntidade(kind, ent, killerId = null) {
        emit("entity-killed", { kind, id: ent.id, killerId, x: ent.x, y: ent.y });
    }

    function soltarPresaDaOnca(j) {
        if (j.pinPid != null) { acoesOnca.soltarJogador(j.pinPid, j.angle); j.pinPid = null; }
    }

    // O que a IA da onça (onca.js) pode fazer no mundo
    const acoesOnca = {
        danoJogador(id, dano, ang) {
        emit("take-damage", { targetId: id, damage: dano, knockAngle: ang, fromJaguar: true });
        },
        prenderJogador(id, j, ms) {
            const p = sim.players[id];
            if (p) p.pinnedBy = j.id;
            emit("player-pinned", { targetId: id, jaguarId: j.id, ms });
        },
        soltarJogador(id, ang) {
            const p = sim.players[id];
            if (p) p.pinnedBy = null;
            emit("player-released", { targetId: id, knockAngle: ang });
        },
        danoCoelho,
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
        danoJogador(id, dano, ang) {
            emit("take-damage", { targetId: id, damage: dano, knockAngle: ang, knockForce: 6, fromWolf: true });
        },
        danoCoelho
    };

    for (let i = 0; i < 40; i++) criarCoelho();
    for (let i = 0; i < 260; i++) criarPassaro();
    for (let i = 0; i < 120; i++) criarPeixe();
    for (let i = 0; i < 14; i++) criarOnca();
    for (let i = 0; i < 4; i++) criarMatilhaLobos();
    abelhas.popular();
    sim.resetCycle = () => {
        sim.worldTime = 0;
        sim.isDay = true;
        sim.dayCount = 1;
        sim.isBloodMoon = false;
        sim.bloodMoonTimer = 0;
        sim.currentMoonId = null;
        sim.zombieSpawnTimer = 0;
        sim.zombies = [];
        sim.lastBloodMoonDay = -99; // senão a Lua de Sangue ficava bloqueada após reiniciar
        sim.fireZones = [];
        sim.toxicClouds = [];
        sim.pocoes = [];
    };

    sim.tickSecond = (now = Date.now()) => {
        for (const st of Object.values(sim.structures)) {
            if (st.expiresAt && now >= st.expiresAt) {
                delete sim.structures[st.id];
                emit("structure-destroyed", { id: st.id });
            }
        }
        for (const [idxStr, info] of Object.entries(sim.destroyedResources)) {
            if (now >= info.respawnAt) {
                const idx = Number(idxStr);
                const rOrig = sim.resByIdx[idx];
                if (!rOrig) { delete sim.destroyedResources[idxStr]; continue; }

                const novoPos = acharNovoLocalRecurso(rOrig);
                if (!novoPos) { info.respawnAt = now + 5000; continue; } // adia 5s se tudo estiver ocupado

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

                const col = sim.colmeias.find(c => c.mapIdx === idx);
                if (col) {
                    col.x = novoRes.x; col.y = novoRes.y;
                    if (!sim.bees.some(b => b.active && b.hiveMapIdx === col.mapIdx)) {
                        for (let k = 0; k < 2; k++) abelhas.criarAbelha(col, now);
                    }
                }
            }
        }

        // 🌱 Fases de crescimento dos recursos (0 broto -> 1 médio -> 2 adulto)
        for (const [idxStr, reg] of Object.entries(sim.movedResources)) {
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

        // 💚 Regeneração lenta de recursos danificados após 30s sem sofrer dano
        for (const [idxStr, rDmg] of Object.entries(sim.damagedResources)) {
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
            for (const b of gridNearby(sim.bushGrid, fx, fy)) {
                if (!b.dead && !b.burning && Math.hypot(b.x - fx, b.y - fy) < 115) {
                    b.burning = true; b.burnStart = now; b.burnDuration = 14000;
                    delete sim.pickedBushes[b.idx];
                    sim.burningBushes[b.idx] = b;
                    emit("bush-burning", { bushIdx: b.idx, duration: 14000 });
                    return;
                }
            }
            for (const o of gridNearby(sim.obsGrid, fx, fy)) {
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
        sim.birds = sim.birds.filter(b => b.active);
        sim.fish = sim.fish.filter(f => f.alive);
        sim.animals = sim.animals.filter(a => a.alive);
        sim.jaguars = sim.jaguars.filter(j => j.alive);
        sim.wolves = sim.wolves.filter(w => w.alive);
        if (sim.wolves.length < 7 && Math.random() < 0.08) criarMatilhaLobos();

        // 🌱 1. CRESCIMENTO DOS FILHOTES + REGENERAÇÃO PASSIVA (toca, descanso, nado calmo)
        coelhos.crescer(now);
        passaros.crescer(now);
        peixes.crescer(now);
        for (const j of sim.jaguars) {
            if (j.isBaby && now >= j.growAt) {
                j.isBaby = false; j.r = 25; j.maxHp = 620; j.hp = Math.min(620, j.hp + 420); j.speed = 4.05;
            }
        }
        // ❤️ 2. NAMORO E REPRODUÇÃO NATURAL (apenas Macho + Fêmea adultos)
        const processarNamoro = (lista, maxPop, distPerto, cooldownMs, chance, aptoFn, aoNascerFn) => {
            if (lista.length >= maxPop) return;
            for (const e of lista) {
                if (e.loveUntil > 0 && now >= e.loveUntil) {
                    const parceiro = lista.find(o => o.id === e.courtWith);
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
                        // Ficam 10s juntos: aos 7s, se houver chance, entram no namoro (coração + olhos rosados por 3s) e nasce aos 10s!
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
                    const p = lista.find(o => o.id === a.courtWith);
                    if (!p || Math.hypot(a.x - p.x, a.y - p.y) > distPerto * 1.4) {
                        a.courtWith = null; a.courtSec = 0;
                        if (p) { p.courtWith = null; p.courtSec = 0; }
                    }
                }
            }
        };

        // Onças (10s perto -> 1 filhote; mãe protege em um arbusto seguro e o parceiro sai para caçar)
        processarNamoro(
            sim.jaguars, MAX_JAGUARS, 180, 210000, 0.70,
            (j) => j.alive && !j.isBaby && !j.fleeing && j.mode === "wander",
            (mae, pai) => {
                const filhote = criarOnca({
                    isBaby: true, x: mae.x + (Math.random() - 0.5) * 30, y: mae.y + (Math.random() - 0.5) * 30,
                    motherId: mae.id, fatherId: pai.id, now
                });
                mae.protectBabyId = filhote.id;
                pai.providerForId = mae.id;
                let arb = null, md = 520;
                for (const b of gridNearby(sim.bushGrid, mae.x, mae.y)) {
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

    function dispararRaioRealista(now, vivos) {
        let rx, ry, kind = "ground", alvoRef = null;
        const pertoPlayer = vivos.length > 0 && Math.random() < 0.20;
        const ancora = pertoPlayer ? vivos[Math.floor(Math.random() * vivos.length)][1] : null;
        const baseX = ancora ? Math.max(80, Math.min(MAP - 80, ancora.x + (Math.random() - 0.5) * 1600)) : (80 + Math.random() * (MAP - 160));
        const baseY = ancora ? Math.max(80, Math.min(MAP - 80, ancora.y + (Math.random() - 0.5) * 1400)) : (80 + Math.random() * (MAP - 160));

        // 1 em 100.000 de acertar o jogador certinho
        if (vivos.length > 0 && Math.random() < 0.00001) {
            const [pid, p] = vivos[Math.floor(Math.random() * vivos.length)];
            if (!p.inCabin) {
                rx = p.x; ry = p.y; kind = "player"; alvoRef = pid;
            }
        }

        if (kind === "ground") {
            const cands = [];
            if (inMountain(baseX, baseY, 0)) cands.push({ x: baseX, y: baseY, kind: "mountain", peso: 5.5 });
            if (isInRiver(baseX, baseY)) cands.push({ x: baseX, y: baseY, kind: "river", peso: 1.4 });
            cands.push({ x: baseX, y: baseY, kind: "ground", peso: 0.7 });

            for (const o of gridNearby(sim.obsGrid, baseX, baseY)) {
                if (o._moved || sim.destroyedResources[o.mapIdx]) continue;
                if (Math.hypot(o.x - baseX, o.y - baseY) > 320) continue;
                if (o.type === "tree") cands.push({ x: o.x, y: o.y, kind: "tree", ref: o, peso: o.r >= 70 ? 4.5 : 2.8 });
                else if (o.type === "palm") cands.push({ x: o.x, y: o.y, kind: "tree", ref: o, peso: 2.8 });
                else cands.push({ x: o.x, y: o.y, kind: "rock", ref: o, peso: 2.4 });
            }
            for (const id in sim.structures) {
                const st = sim.structures[id];
                if (ESTRUTURAS_DROP_SEGURO.has(st.type)) continue;
                if (Math.hypot(st.x - baseX, st.y - baseY) > 320) continue;
                const peso = (st.type === "cabin" || st.type === "base_marker") ? 2.3 : 1.6;
                cands.push({ x: st.x, y: st.y, kind: "structure", ref: st, peso });
            }
            for (const b of gridNearby(sim.bushGrid, baseX, baseY)) {
                if (b.dead || Math.hypot(b.x - baseX, b.y - baseY) > 320) continue;
                cands.push({ x: b.x, y: b.y, kind: "bush", ref: b, peso: 0.9 });
            }
            for (const bd of sim.birds) {
                if (bd.active && Math.abs(bd.x - baseX) < 260 && Math.abs(bd.y - baseY) < 260) {
                    cands.push({ x: bd.x, y: bd.y, kind: "bird", ref: bd, peso: 0.12 }); break;
                }
            }
            for (const f of sim.fish) {
                if (f.alive && Math.abs(f.x - baseX) < 260 && Math.abs(f.y - baseY) < 260) {
                    cands.push({ x: f.x, y: f.y, kind: "fish", ref: f, peso: 0.08 }); break;
                }
            }
            for (const a of sim.animals) {
                if (a.alive && !a.isInHole && Math.abs(a.x - baseX) < 260 && Math.abs(a.y - baseY) < 260) {
                    cands.push({ x: a.x, y: a.y, kind: "animal", ref: a, peso: 0.06 }); break;
                }
            }
            for (const j of sim.jaguars) {
                if (j.alive && Math.abs(j.x - baseX) < 260 && Math.abs(j.y - baseY) < 260) {
                    cands.push({ x: j.x, y: j.y, kind: "jaguar", ref: j, peso: 0.06 }); break;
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

    sim.tickStep = (dt, now = Date.now()) => {
        let temJogador = false;
        const vivos = [];
        for (const pid in sim.players) {
            temJogador = true;
            const p = sim.players[pid];
            if (p && !p.dead) vivos.push([pid, p]);
        }

        // Vários raios realistas durante a tempestade pelo mapa todo
        if (sim.weather === "storm" && vivos.length > 0 && now >= sim.nextLightningAt) {
            sim.nextLightningAt = now + 260 + Math.random() * 420;
            dispararRaioRealista(now, vivos);
        }

        if (sim.fireZones.length > 0) {
            sim.fireZones = sim.fireZones.filter(fz => now < fz.expiresAt);
        }
        zumbis.tickPerigos(now, vivos);

        if (!temJogador) return;

        reconstruirGridEstruturas();
        const chovendo = (sim.weather === "rain" || sim.weather === "storm");

        zumbis.tick({ dt, now, vivos, chovendo });

        const playersEnv = vivos.map(([id, p]) => ({
            id, x: p.x, y: p.y, r: 20, hidden: p.hidden, inCabin: p.inCabin,
            exhausted: p.exhausted, stamina: p.stamina, maxStamina: p.maxStamina, hp: p.hp, dead: false,
            hasTorch: p.hasTorch, torchLit: p.torchLit, holding: p.holding, weapon: p.weapon, accessory: p.accessory
        }));
        const firesOnca = fogueirasTick;
        for (const idx in sim.burningBushes) {
            const b = sim.burningBushes[idx];
            firesOnca.push({ x: b.x, y: b.y, r: 150 });
        }
        for (let fi = 0; fi < sim.fireZones.length; fi++) {
            const fz = sim.fireZones[fi];
            firesOnca.push({ x: fz.x, y: fz.y, r: 170, isLightning: Boolean(fz.isLightning) });
        }
        const acharArbustoOnca = (ox, oy, maxD = 420) => {
            let melhor = null, md = maxD;
            for (const b of gridNearby(sim.bushGrid, ox, oy)) {
                if (b.dead || b.burning) continue;
                const d = Math.hypot(b.x - ox, b.y - oy);
                if (d < md) { md = d; melhor = b; }
            }
            return melhor;
        };
        const arbustoVivoOnca = (b) => Boolean(b && !b.dead && !b.burning);
        const envOnca = {
            now, dt, emRio: isInRiver, players: playersEnv, rabbits: sim.animals,
            jaguars: sim.jaguars, fires: firesOnca,
            acharArbusto: acharArbustoOnca, arbustoVivo: arbustoVivoOnca,
            acoes: acoesOnca
        };

        sim.jaguars.forEach(j => {
            if (!j.alive) return;
            if (j.burnTimer > 0) {
                if (isInRiver(j.x, j.y) || sim.weather === "storm") {
                    j.burnTimer = 0;
                } else {
                    j.burnTimer -= (chovendo ? 4.0 : 1.0) * dt;
                    j.hp -= 0.35 * dt;
                    verificarPanicoOnca(j);
                    if (j.hp <= 0) {
                        j.hp = 0; j.alive = false; soltarPresaDaOnca(j);
                        emit("entity-killed", { kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y, isBaby: Boolean(j.isBaby) });
                        return;
                    }
                }
            }
            atualizarOnca(j, envOnca);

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
                    if (ESTRUTURAS_BLOQUEIO.has(res.type)) {
                        const ang = empurrarDeCirculo(j, res.x, res.y, j.r + (res.r || 24));
                        if (ang !== null && (j.mode === "wander" || j.mode === "flee")) j.angle = ang + (Math.random() - 0.5);
                    }
                }
                for (const t of sim.tocas) {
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
        });
        resolverColisoesGrupo(sim.jaguars, (j) => j.alive, (j) => j.r, 0.5);

        // 🐺 LOBOS EM MATILHA (Bioma de Frio)
        sim.wolves.forEach(w => {
            if (!w.alive) return;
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
        });
        atualizarLobos(sim.wolves, {
            now, dt, emRio: isInRiver, noBiomaFrio: (x, y) => pontoNoBiomaFrio(sim.layout, x, y),
            players: playersEnv, rabbits: sim.animals, fires: firesOnca, estado: estadoLobos,
            acoes: acoesLobo
        });
        for (let wi = 0; wi < sim.wolves.length; wi++) {
            const w = sim.wolves[wi];
            if (!w.alive) continue;
            empurrarDeObstaculos(w, w.r);
            const estW = estruturasPerto(w.x, w.y, 170);
            for (let ei = 0; ei < estW.length; ei++) {
                const res = estW[ei];
                if (!sim.structures[res.id] || !ESTRUTURAS_BLOQUEIO.has(res.type)) continue;
                if (empurrarDeCirculo(w, res.x, res.y, w.r + (res.r || 24)) === null) continue;
                if (w.mode !== "patrol" && w.mode !== "flee" && (res.type === "wall_wood" || res.type === "gate_wood") && w.biteCooldown <= 0) {
                    w.biteCooldown = 55;
                    w.atk = 1;
                    danoEstrutura(res, w.isAlpha ? 14 : 9);
                }
            }
            w.x = Math.max(w.r, Math.min(MAP - w.r, w.x));
            w.y = Math.max(w.r, Math.min(MAP - w.r, w.y));
        }
        resolverColisoesGrupo(sim.wolves, (w) => w.alive, (w) => w.r, 0.5);
        for (let i = 0; i < sim.jaguars.length; i++) {
            const j1 = sim.jaguars[i];
            if (!j1.alive) continue;
            for (let ai = 0; ai < sim.animals.length; ai++) {
                const a = sim.animals[ai];
                if (!a.alive || a.isInHole) continue;
                const minA = a.r + j1.r;
                if (Math.abs(a.x - j1.x) >= minA || Math.abs(a.y - j1.y) >= minA) continue;
                const d = Math.hypot(a.x - j1.x, a.y - j1.y);
                if (d < minA && d > 0) {
                    const ang = Math.atan2(a.y - j1.y, a.x - j1.x);
                    const ov = (a.r + j1.r - d) * 0.5;
                    j1.x -= Math.cos(ang) * ov; j1.y -= Math.sin(ang) * ov;
                    a.x += Math.cos(ang) * ov; a.y += Math.sin(ang) * ov;
                }
            }
            zumbis.colidirComOnca(j1, now);
        }

        const envEspecies = { now, dt, vivos, chovendo, empurrarDeObstaculos, estruturasPerto };
        coelhos.tick(envEspecies);
        passaros.tick(envEspecies);
        abelhas.tick({ dt, now, fogueiras: firesOnca });
        peixes.tick(envEspecies);
    };

    sim.hitEntity = (kind, id, damage, killerId = null, now = Date.now(), burn = false) => {
        if (kind === "fish") {
            if (!(damage > 0)) return false;
            const f = sim.fish.find(q => q.id === id && q.alive);
            if (!f) return false;
            f.hp = (f.hp ?? f.maxHp ?? 35) - damage;
            if (f.hp <= 0) {
                f.hp = 0; f.alive = false; f.hookedBy = null;
                emit("entity-killed", { kind: "fish", id: f.id, killerId, x: f.x, y: f.y, isBaby: Boolean(f.isBaby), itemId: itemDoPeixe(f) });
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
            if (nest.hp <= 0) {
                sim.nests.splice(idx, 1);
                emit("nest-destroyed", { id: nest.id, x: nest.x, y: nest.y });
            } else {
                emit("nest-updated", { id: nest.id, eggs: nest.eggs, hatched: nest.hatched, hp: Math.round(nest.hp), maxHp: nest.maxHp || 40 });
            }
            return true;
        }
        const list = kind === "zombie" ? sim.zombies : kind === "jaguar" ? sim.jaguars
            : kind === "wolf" ? sim.wolves
            : kind === "bird" ? sim.birds : kind === "animal" ? sim.animals : null;
        if (!list || !(damage > 0)) return false;
        const ativo = (kind === "zombie" || kind === "bird") ? (e => e.active) : (e => e.alive);
        const ent = list.find(e => e.id === id && ativo(e));
        if (!ent) return false;
        if (kind === "animal" && ent.isInHole) return false;

        ent.hp -= damage;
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
            emit("entity-killed", { kind, id, killerId, x: ent.x, y: ent.y, isBaby: Boolean(ent.isBaby), isAlpha: Boolean(ent.isAlpha), feathers });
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
        const duracaoMs = 300000 + Math.random() * 240000; // 5 a 9 minutos
        const pl = { id, x, y, r: 22, fruitId: d.fruitId, growTimer: 0, growTime: 55, ready: false, fertile, expiresAt: now + duracaoMs, ownerId: pid };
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
        emit("entity-killed", { kind: "fish", id: f.id, killerId: pid, x: f.x, y: f.y, caughtByRod: true });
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
    sim.clientEvent = (pid, ev, data, now = Date.now()) => {
        switch (ev) {
            case "plant-seed": return sim.plantSeed(pid, data, now);
            case "harvest-plantation": return sim.harvestPlantation(pid, data && data.id);
            case "respawn-bed": return sim.respawnAtBed(pid, data && data.bedId);
            case "struggle": return sim.struggle(pid, now);
            case "fish-caught": return sim.fishCaught(pid);
            case "fish-released": return sim.fishReleased(pid, now);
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
        "fish-caught", "fish-released", "ignite-bush", "ignite-tree", "ignite-plantation",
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
        emit("structure-placed", grave);
        return true;
    };

    sim.dropItem = (pid, data, now = Date.now()) => {
        const p = sim.players[pid];
        const item = data?.item;
        if (!p || p.dead || !item || !item.id || !(Number(item.count) > 0)) return false;
        let totalDrops = 0, meusDrops = 0;
        for (const st of Object.values(sim.structures)) {
            if (st.type !== "dropped_item") continue;
            totalDrops++;
            if (st.ownerId === pid) meusDrops++;
        }
        if (totalDrops >= MAX_DROPS_TOTAL || meusDrops >= MAX_DROPS_PER_PLAYER) return false;
        const count = Math.min(100, Math.floor(Number(item.count)));
        const rawX = Number.isFinite(Number(data?.x)) ? Number(data.x) : p.x;
        const rawY = Number.isFinite(Number(data?.y)) ? Number(data.y) : p.y;
        const d = Math.hypot(rawX - p.x, rawY - p.y);
        const x = Math.max(30, Math.min(MAP - 30, d > 120 ? p.x + Math.cos(p.angle || 0) * 42 : rawX));
        const y = Math.max(30, Math.min(MAP - 30, d > 120 ? p.y + Math.sin(p.angle || 0) * 42 : rawY));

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
        return sim.structures[obj.id];
    };

    sim.damageStructure = (id, hp) => {
        const st = sim.structures[id];
        if (!st || !Number.isFinite(Number(hp))) return;
        st.hp = Math.max(0, Math.min(st.maxHp || 9999, Number(hp)));
    };

    sim.destroyStructure = (id) => {
        delete sim.structures[id];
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

    sim.getEntitiesSnapshot = () => {
        const agoraSnap = Date.now();
        const zombies = zumbis.snapshot();
        const wolves = [], jaguars = [], animals = [];
        for (let i = 0; i < sim.wolves.length; i++) {
            const w = sim.wolves[i];
            if (!w.alive) continue;
            wolves.push({
                id: w.id, x: Math.round(w.x), y: Math.round(w.y), r: w.r,
                hp: Math.round(w.hp), maxHp: w.maxHp, angle: r2d(w.angle),
                al: w.isAlpha ? 1 : 0, mode: w.mode, atk: r2d(w.atk || 0),
                paw: w.paw, bn: w.burnTimer > 0 ? 1 : 0
            });
        }
        for (let i = 0; i < sim.jaguars.length; i++) {
            const j = sim.jaguars[i];
            if (!j.alive) continue;
            jaguars.push({
                id: j.id, x: Math.round(j.x), y: Math.round(j.y), r: j.r,
                hp: Math.round(j.hp), maxHp: j.maxHp, angle: r2d(j.angle),
                fleeing: Boolean(j.fleeing),
                estado: j.estado, isDashing: j.isDashing,
                mode: j.mode, atk: r2d(j.atk || 0), paw: j.paw, lp: r2d(j.lp || 0),
                cp: j.chasingPlayerId || null,
                bn: j.burnTimer > 0 ? 1 : 0,
                ib: j.inBush ? 1 : 0,
                cr: j.carryingRabbit ? 1 : 0,
                bb: j.isBaby ? 1 : 0,
                lv: (j.loveUntil > agoraSnap) ? 1 : 0
            });
        }
        for (let i = 0; i < sim.animals.length; i++) {
            const a = sim.animals[i];
            if (!a.alive) continue;
            animals.push({
                id: a.id, x: Math.round(a.x), y: Math.round(a.y), r: a.r,
                hp: Math.round(a.hp), maxHp: a.maxHp, angle: r2d(a.angle),
                h: a.isInHole ? 1 : 0, cr: a.crippled ? 1 : 0, run: a.run ? 1 : 0, dig: a.digging ? 1 : 0,
                bn: a.burnTimer > 0 ? 1 : 0,
                gn: a.genes || null,
                bb: a.isBaby ? 1 : 0,
                lv: (a.loveUntil > agoraSnap) ? 1 : 0
            });
        }
        const pocoes = [];
        for (let i = 0; i < sim.pocoes.length; i++) {
            const pc = sim.pocoes[i];
            pocoes.push({
                id: pc.id,
                x: Math.round(pc.x),
                y: Math.round(pc.y),
                fase: pc.fase,
                h: Math.round(pc.h || 0),
                r: pc.r || 75,
                k: r2d(pc.k || 0)
            });
        }
        return { zombies, wolves, jaguars, animals, pocoes };
    };

    // Pássaros e peixes só vão para quem está perto (rede leve)
    sim.getWildlifeFor = (p, raio = 1300) => {
        const px = p ? p.x : 0, py = p ? p.y : 0;
        const agoraSnap = Date.now();
        const birds = [], bees = [], fish = [];
        for (let i = 0; i < sim.birds.length; i++) {
            const b = sim.birds[i];
            if (!b.active || Math.abs(b.x - px) >= raio || Math.abs(b.y - py) >= raio) continue;
            birds.push({
                id: b.id, x: Math.round(b.x), y: Math.round(b.y), a: r2d(b.angle),
                rs: b.resting ? 1 : 0, sp: r2d(b.speed), ms: r2d(b.maxSpeed), hp: b.hp, mh: b.maxHp,
                gn: b.genes || null,
                bb: b.isBaby ? 1 : 0, lv: (b.loveUntil > agoraSnap) ? 1 : 0,
                hv: b.hovering ? 1 : 0
            });
        }
        for (let i = 0; i < sim.bees.length; i++) {
            const b = sim.bees[i];
            if (!b.active || b.state === "inside" || Math.abs(b.x - px) >= raio || Math.abs(b.y - py) >= raio) continue;
            bees.push({
                id: b.id, x: Math.round(b.x), y: Math.round(b.y), a: r2d(b.angle), pl: b.pollen ? 1 : 0,
                df: b.state === "defend" ? 1 : 0
            });
        }
        for (let i = 0; i < sim.fish.length; i++) {
            const f = sim.fish[i];
            if (!f.alive || Math.abs(f.x - px) >= raio || Math.abs(f.y - py) >= raio) continue;
            fish.push({
                id: f.id, x: Math.round(f.x), y: Math.round(f.y), a: r2d(f.angle),
                b: f.isBoosting ? 1 : 0, p: f.hookedBy ? 1 : 0, c: f.color, pl: f.pele, fm: f.forma || 0,
                hp: Math.round(f.hp ?? f.maxHp ?? 35), mh: f.maxHp || 35,
                gn: f.genes || null, ag: f.aggro ? 1 : 0,
                bb: f.isBaby ? 1 : 0, lv: (f.loveUntil > agoraSnap) ? 1 : 0
            });
        }
        return { birds, bees, fish };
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
        nests: sim.nests.map(n => ({ id: n.id, x: n.x, y: n.y, r: n.r || 16, onTree: Boolean(n.onTree), eggs: n.eggs, hatched: n.hatched, hp: n.hp, maxHp: n.maxHp })),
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
        modifiedResources: Object.values(sim.movedResources)
    });

    return sim;
}