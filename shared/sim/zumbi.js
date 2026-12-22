// 🧟 ZUMBIS — toda a lógica dos zumbis (spawn, IA, combate, explosões)
// Usado pelo worldSim.js (Servidor Multiplayer + Cliente Singleplayer)
import { MAP, SAFE_SPAWN_DIST, ZOMBIE_SPREAD_DIST } from "../constants.js";
import { luaMod } from "../moons.js";
import { distanciaAguaLayout, pontoEmAreia, pontoEmMontanha, pontoNoBiomaFrio } from "../world.js";
import { gridNearby } from "../grid.js";
import { resolverColisoesGrupo } from "./colisoes.js";
import { ESTRUTURAS_PASSAVEIS, empurrarDeCirculo, rumoComDesvio } from "./colisaoObstaculos.js";
import { criarChefesSim } from "./chefes.js";
import { configurarCurador, atualizarCurador, atualizarPocoes, multVelZumbi } from "./curador.js";

const MAX_FIRE_BOSS = 1; // limite de Boss Zumbi de Fogo vivos ao mesmo tempo
const MAX_ZUMBIS_ESPECIAIS = 56; // teto absoluto contando boss e invocações
const ESTRUTURAS_ALVO_SABOTADOR = new Set(["wall_wood", "gate_wood", "campfire", "campfire_coal", "cabin", "bed", "chest"]);
const _paredesBuf = [];
const _obsPertoBuf = [];
const _ordemPosBuf = { x: 0, y: 0 };
const _flancoNovosBuf = [];
const _zAtivo = (z) => z.active;
const _zRaio = (z) => z.r;

function acharOncaViva(jaguars, id) {
    for (let i = 0; i < jaguars.length; i++) {
        const j = jaguars[i];
        if (j.alive && j.id === id) return j;
    }
    return null;
}

export function criarZumbisSim(ctx) {
    const {
        sim, emit, isInRiver, inMountain, estruturasPerto, empurrarDeObstaculos,
        danoEstrutura, danoCoelho, danoNaOnca, ESTRUTURAS_BLOQUEIO
    } = ctx;
    const r2d = (v) => Math.round(v * 100) / 100;
    const _zSnap = [];
    const _estZBuf = [];
    const _bomberEstBuf = [];
    let _zTick = 0;
    const chefes = criarChefesSim({
        sim, emit, isInRiver, estruturasPerto, danoEstrutura, ESTRUTURAS_BLOQUEIO, invocar
    });

    // Buffers reutilizáveis para a IA do Curador (zero alocação por tick)
    const _curadorPlayers = [];
    let _curadorDt = 1;
    function syncCuradorPlayers(vivos) {
        for (let i = 0; i < vivos.length; i++) {
            const pid = vivos[i][0];
            const p = vivos[i][1];
            let obj = _curadorPlayers[i];
            if (!obj) {
                obj = { id: pid, x: 0, y: 0, r: 20, dead: false, inCabin: false, hidden: false };
                _curadorPlayers[i] = obj;
            }
            obj.id = pid;
            obj.x = p.x;
            obj.y = p.y;
            obj.dead = Boolean(p.dead);
            obj.inCabin = Boolean(p.inCabin);
            obj.hidden = Boolean(p.hidden);
        }
        _curadorPlayers.length = vivos.length;
    }

    function moverCurador(z, angulo, vel) {
        const inWater = isInRiver(z.x, z.y);
        const velReal = (inWater ? vel * 0.5 : vel) * _curadorDt;
        let moveAng = angulo;
        const perto = estruturasPerto(z.x, z.y, z.r + 110);
        let paredes = null;
        if (perto.length > 0) {
            _paredesBuf.length = 0;
            for (let pi = 0; pi < perto.length; pi++) {
                const s = perto[pi];
                if (ESTRUTURAS_BLOQUEIO.has(s.type) && sim.structures[s.id]) _paredesBuf.push(s);
            }
            if (_paredesBuf.length > 0) paredes = _paredesBuf;
        }
        const desvio = rumoComDesvio(z, moveAng, 200, sim.obsGrid, sim.destroyedResources, paredes, _curadorDt);
        if (desvio.desviou) {
            moveAng = desvio.rumo;
            z.angle = moveAng;
        }
        z.x += Math.cos(moveAng) * velReal;
        z.y += Math.sin(moveAng) * velReal;
    }

    function danoJogadorCurador(id, dano, _ang, slowMs = 0) {
        const payload = { targetId: id, damage: dano, fromZombie: true, zombieType: "healer" };
        if (slowMs > 0) payload.slowMs = slowMs;
        emit("take-damage", payload);
    }

    function finalizarTickCurador(z, inWater, isBurning, dt, chovendo) {
        empurrarDeObstaculos(z, z.r);
        for (let ti = 0; ti < sim.tocas.length; ti++) {
            const t = sim.tocas[ti];
            if (t.occupied) empurrarDeCirculo(z, t.x, t.y, z.r + t.r);
        }
        const estH = estruturasPerto(z.x, z.y, 170);
        for (let ei = 0; ei < estH.length; ei++) {
            const res = estH[ei];
            if (!sim.structures[res.id] || ESTRUTURAS_PASSAVEIS.has(res.type)) continue;
            const dx = z.x - res.x, dy = z.y - res.y;
            const ehFogCarvao = res.type === "campfire_coal";
            const ehFogNormal = res.type === "campfire";
            const raioCalorFogo = ehFogCarvao ? ((res.r || 24) + z.r + 34) : 0;
            const minD = z.r + (res.r || 24);
            const limCheck = Math.max(minD, raioCalorFogo);
            if (Math.abs(dx) >= limCheck || Math.abs(dy) >= limCheck) continue;
            const d = Math.hypot(dx, dy);
            if (ehFogCarvao && !inWater && sim.weather !== "storm" && d < raioCalorFogo) {
                z.burnTimer = Math.max(z.burnTimer || 0, 140);
                z.burning = true;
            }
            if (d < minD && d > 0) {
                const ang = Math.atan2(dy, dx);
                z.x += Math.cos(ang) * (minD - d);
                z.y += Math.sin(ang) * (minD - d);
                if ((ehFogNormal || ehFogCarvao) && !inWater && sim.weather !== "storm") {
                    z.burnTimer = Math.max(z.burnTimer || 0, ehFogCarvao ? 140 : 75);
                    z.burning = true;
                }
            }
        }
        if (z.burnTimer > 0) {
            if (inWater || sim.weather === "storm") {
                z.burnTimer = 0;
                z.burning = Boolean(isBurning);
            } else {
                z.burnTimer -= (chovendo ? 4.0 : 1.0) * dt;
                z.hp -= 0.40 * dt;
                if (z.hp <= 0) { z.active = false; z.noExplode = true; return; }
                if (z.burnTimer <= 0) z.burning = Boolean(isBurning);
            }
        }
        if (z.x <= z.r || z.x >= MAP - z.r || z.y <= z.r || z.y >= MAP - z.r) {
            z.x = Math.max(z.r, Math.min(MAP - z.r, z.x));
            z.y = Math.max(z.r, Math.min(MAP - z.r, z.y));
            z.angle = Math.atan2(MAP / 2 - z.y, MAP / 2 - z.x);
        }
    }

    const _envCurador = {
        now: 0,
        dt: 1,
        players: _curadorPlayers,
        zombies: null,
        pocoes: null,
        mover: moverCurador,
        danoJogador: danoJogadorCurador
    };
    const _envChefe = {
        dt: 0, now: 0, vivos: null, alvoPid: null, alvoP: null,
        dist: 0, veJogador: false, queimando: false
    };

    function acharPosSpawnZumbi(vivos) {
        const ancora = vivos[Math.floor(Math.random() * vivos.length)];
        const etapas = [SAFE_SPAWN_DIST, 1450, 1100, 800];
        for (const minDist of etapas) {
            for (let t = 0; t < 25; t++) {
                let x, y;
                if (t < 15) {
                    const ang = Math.random() * Math.PI * 2;
                    const dist = minDist + Math.random() * 650;
                    x = Math.max(80, Math.min(MAP - 80, ancora.x + Math.cos(ang) * dist));
                    y = Math.max(80, Math.min(MAP - 80, ancora.y + Math.sin(ang) * dist));
                } else {
                    x = 80 + Math.random() * (MAP - 160);
                    y = 80 + Math.random() * (MAP - 160);
                }
                if (isInRiver(x, y) || inMountain(x, y, 30)) continue;
                const pertoDeAlguem = vivos.some(p => Math.hypot(x - p.x, y - p.y) < minDist);
                const pertoDeZumbi = sim.zombies.some(z => Math.hypot(x - z.x, y - z.y) < ZOMBIE_SPREAD_DIST);
                if (!pertoDeAlguem && !pertoDeZumbi) return { x, y };
            }
        }
        return null;
    }

    function getDiaMaioria() {
        let soma = 0, n = 0, maxD = 1;
        for (const pid in sim.players) {
            const p = sim.players[pid];
            if (!p || p.dead) continue;
            const d = Math.max(1, Number(p.daysSurvived) || 1);
            soma += d;
            n++;
            if (d > maxD) maxD = d;
        }
        if (n === 0) return 1;
        const media = soma / n;
        return Math.max(1, Math.round(media * 0.7 + maxD * 0.3));
    }

    function calcMaxZumbis() {
        const d = getDiaMaioria();
        return sim.isBloodMoon
            ? 36
            : (d <= 1 ? 14 : (d === 2 ? 20 : (d === 3 ? 26 : Math.min(40, 26 + (d - 3) * 3))));
    }

    function criarZumbi(type = "normal", forcedPos = null) {
        const diaEfetivo = getDiaMaioria();
        const maxZumbis = calcMaxZumbis();
        // Invocações do boss e os próprios chefes têm teto próprio; bandos e spawns normais respeitam maxZumbis
        const ehEspecial = Boolean(type === "fire_boss" || type === "blood" || (forcedPos && forcedPos.summonerId));
        if (!ehEspecial && sim.zombies.length >= maxZumbis) return null;
        if (ehEspecial && sim.zombies.length >= MAX_ZUMBIS_ESPECIAIS) return null;
        const vivos = Object.values(sim.players).filter(p => !p.dead);
        if (vivos.length === 0) return null;

        const pos = forcedPos || acharPosSpawnZumbi(vivos);
        if (!pos) return null;
        const x = pos.x, y = pos.y;

        const variant = Math.random() < 0.50 ? 0 : Math.floor(Math.random() * 7) + 1;
        const mutacaoForcada = Boolean(forcedPos && forcedPos.mutation);
        if (type === "normal" && !mutacaoForcada && Math.random() < (diaEfetivo <= 1 ? 0.12 : 0.25)) type = "spitter";
        if (type === "normal" && !mutacaoForcada) {
            const sorte = Math.random();
            if (diaEfetivo >= 2 && sorte < 0.12) type = "bomber";
            else if (diaEfetivo >= 3 && sorte < 0.22) type = "brute";
            else if (diaEfetivo >= 2 && sorte < 0.34) type = "runner";
            else if (diaEfetivo >= 3 && sorte < 0.43) type = "healer";
        }

        const hpMult = luaMod(sim.currentMoonId, "hp");
        const velMult = luaMod(sim.currentMoonId, "vel");
        const emSangue = Boolean(sim.isBloodMoon);

        let mutation = forcedPos && forcedPos.mutation ? forcedPos.mutation : null;
        if (!mutation && type !== "fire_boss" && type !== "blood" && (diaEfetivo >= 2 || emSangue)) {
            if (type === "normal" && Math.random() < (emSangue ? 0.42 : 0.12)) {
                mutation = (emSangue && Math.random() < 0.35) ? "fire" : "radioactive";
            } else if (type === "spitter" && Math.random() < (emSangue ? 0.48 : 0.20)) {
                mutation = "radioactive";
            } else if (type === "runner" && Math.random() < (emSangue ? 0.40 : 0.14)) {
                mutation = "blue_dash";
            } else if (type === "bomber" && Math.random() < (emSangue ? 0.45 : 0.18)) {
                mutation = "toxic";
            } else if (type === "brute" && Math.random() < (emSangue ? 0.38 : 0.14)) {
                mutation = "purple_titan";
            }
        }

        const isLeader = (type === "normal" && !mutation && Math.random() < 0.10);

        const z = {
            id: "z_" + (sim.nextEntityId++),
            x, y, r: 22,
            hp: sim.isBloodMoon ? 300 : 150,
            maxHp: sim.isBloodMoon ? 300 : 150,
            speed: sim.isBloodMoon ? 2.85 : 2.3,
            active: true,
            type,
            clothesVariant: variant,
            angle: 0,
            attackProgress: 0,
            atkCooldown: 0,
            isSaboteur: Math.random() < 0.20,
            rainBehavior: Math.random() < 0.5 ? "flee" : "attack",
            spitTimer: 120 + Math.random() * 60,
            fuse: -1,
            wanderAng: Math.random() * Math.PI * 2,
            wanderTimer: 0,
            huntsAnimals: Math.random() < 0.08,
            mutation,
            isLeader,
            leadTargetPid: null,
            dashState: "idle",
            dashTimer: 0,
            dashCooldown: 0,
            dashAngle: 0,
            isMad: Math.random() < 0.025,
            bloodTint: Boolean(emSangue && type !== "blood" && type !== "fire_boss"),
            alertJaguarId: null,
            alertUntil: 0,
            bushKey: null,
            bushIgnora: false,
            burning: false,
            biomeVariant: null,
            emergeUntil: 0
        };

        if (type === "blood") {
            z.r = 95; z.hp = 2400; z.maxHp = 2400; z.speed = 1.08;
        } else if (type === "spitter") {
            z.hasDart = (mutation === "radioactive" ? Math.random() < 0.75 : Math.random() < 0.5);
            z.r = 20; z.hp = 120; z.maxHp = 120; z.speed = 1.6;
        } else if (type === "bomber") {
            z.r = 21; z.hp = 90; z.maxHp = 90; z.speed = 2.9; z.clothesVariant = 0;
        } else if (type === "brute") {
            z.r = 36; z.hp = 420; z.maxHp = 420; z.speed = 1.1; z.clothesVariant = 0;
        } else if (type === "runner") {
            z.r = 17; z.hp = 55; z.maxHp = 55; z.speed = 3.7;
        } else if (type === "healer") {
            configurarCurador(z);
            z.clothesVariant = 0;
            z.isSaboteur = false;
            z.isMad = false;
        } else if (type === "fire_boss") {
            z.r = 30;               // um pouco maior que o zumbi comum (22)
            z.hp = 3500;
            z.maxHp = 3500;
            z.speed = 2.3 * 1.60;   // 60% mais rápido que o zumbi comum
            z.clothesVariant = 0;
            z.isSaboteur = true;
            z.fase = 1;
            z.nextSummonAt = Date.now() + 4000;
        }
        if (mutation === "fire") {
            z.hp = 210; z.maxHp = 210; z.speed = 2.65;
        }
        if (mutation === "purple_titan") {
            z.hp = Math.round(z.hp * 1.2);
            z.maxHp = z.hp;
        }
        // 🌍 Variantes raras por bioma à noite (emergem do chão!)
        if (!sim.isDay && type === "normal" && !mutation && !isLeader && diaEfetivo >= 2 && Math.random() < 0.13) {
            let bv = "forest";
            if (pontoNoBiomaFrio(sim.layout, x, y)) bv = "snow";
            else if (pontoEmMontanha(sim.layout, x, y, 260)) bv = "mountain";
            else if (pontoEmAreia(sim.layout, x, y)) bv = "desert";
            else if (distanciaAguaLayout(sim.layout, x, y) < 380) bv = "water";
            z.biomeVariant = bv;
            z.emergeUntil = Date.now() + 1300;
            if (bv === "snow") { z.hp = 240; z.maxHp = 240; z.speed = 2.4; }
            else if (bv === "mountain") { z.hp = 360; z.maxHp = 360; z.speed = 1.85; z.r = 25; }
            else if (bv === "water") { z.hp = 220; z.maxHp = 220; z.speed = 2.45; }
            else if (bv === "desert") { z.hp = 210; z.maxHp = 210; z.speed = 2.85; }
            else { z.hp = 240; z.maxHp = 240; z.speed = 2.45; }
        }
        if (z.emergeUntil > 0) {
            emit("fauna-event", { ev: "zumbi_emerge", x: Math.round(x), y: Math.round(y) });
        }
        if (forcedPos && forcedPos.summonerId) {
            z.summonerId = forcedPos.summonerId;
        }
        z.hp = Math.round(z.hp * hpMult);
        z.maxHp = Math.round(z.maxHp * hpMult);
        z.speed = z.speed * velMult;
        sim.zombies.push(z);
        return z;
    }
    // 🔥 Lacaios do Boss de Fogo (no máximo 10 vivos por boss)
    function invocar(boss, quantos) {
        let vivosInv = 0;
        for (let i = 0; i < sim.zombies.length; i++) {
            const o = sim.zombies[i];
            if (o.active && o.summonerId === boss.id) vivosInv++;
        }
        const qtd = Math.min(quantos, 10 - vivosInv);
        const tiposExtra = ["runner", "spitter", "bomber", "brute"];
        for (let k = 0; k < qtd; k++) {
            const ang = Math.random() * Math.PI * 2;
            const sx = Math.max(80, Math.min(MAP - 80, boss.x + Math.cos(ang) * 70));
            const sy = Math.max(80, Math.min(MAP - 80, boss.y + Math.sin(ang) * 70));
            if (isInRiver(sx, sy)) continue;
            const tipo = Math.random() < 0.65 ? "normal" : tiposExtra[Math.floor(Math.random() * tiposExtra.length)];
            criarZumbi(tipo, { x: sx, y: sy, mutation: tipo === "normal" ? "fire" : null, summonerId: boss.id });
        }
    }

    function criarBando(qtd) {
        const vivos = Object.values(sim.players).filter(p => !p.dead);
        const vagas = calcMaxZumbis() - sim.zombies.length;
        if (vivos.length === 0 || vagas <= 0) return;
        qtd = Math.min(qtd, vagas);
        const centro = acharPosSpawnZumbi(vivos);
        if (!centro) return;
        for (let k = 0; k < qtd; k++) {
            const ang = Math.random() * Math.PI * 2;
            const d = k === 0 ? 0 : 50 + Math.random() * 90;
            const x = Math.max(80, Math.min(MAP - 80, centro.x + Math.cos(ang) * d));
            const y = Math.max(80, Math.min(MAP - 80, centro.y + Math.sin(ang) * d));
            if (isInRiver(x, y) || inMountain(x, y, 30)) continue;
            criarZumbi("normal", { x, y });
        }
    }

    function spawnarZumbisEmBandos(total) {
        let restantes = total;
        while (restantes > 0) {
            const emBando = restantes >= 4 && Math.random() < 0.70;
            const qtd = Math.min(restantes, emBando ? 4 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2));
            criarBando(qtd);
            restantes -= qtd;
        }
    }

    function explodirZumbi(z, now) {
        if (z.exploded) return;
        z.exploded = true;
        const R = 140;
        const isToxic = z.mutation === "toxic";
        emit("zombie-exploded", { id: z.id, x: z.x, y: z.y, r: R, toxic: isToxic });

        if (isToxic) {
            sim.toxicClouds.push({ x: z.x, y: z.y, r: R, expiresAt: now + 5000, nextTickAt: now + 1000 });
        }

        for (const pid in sim.players) {
            const p = sim.players[pid];
            if (!p || p.dead) continue;
            const dp = Math.hypot(p.x - z.x, p.y - z.y);
            if (dp < R + 20) {
                const f = 1 - Math.min(1, dp / (R + 20));
                const dmg = 10 + 30 * f;
                emit("take-damage", { targetId: pid, damage: dmg, fromZombie: true, fromBomber: true });
            }
        }

        for (let i = 0; i < sim.zombies.length; i++) {
            const o = sim.zombies[i];
            if (o === z || !o.active) continue;
            const dz = Math.hypot(o.x - z.x, o.y - z.y);
            if (dz < R) {
                o.hp -= 70 * (1 - dz / R);
                if (o.hp <= 0) {
                    o.hp = 0; o.active = false;
                    emit("entity-killed", { kind: "zombie", id: o.id, killerId: null, x: o.x, y: o.y });
                }
            }
        }

        const estBomber = estruturasPerto(z.x, z.y, R + 50);
        _bomberEstBuf.length = 0;
        for (let ei = 0; ei < estBomber.length; ei++) _bomberEstBuf.push(estBomber[ei]);
        for (let ei = 0; ei < _bomberEstBuf.length; ei++) {
            const res = _bomberEstBuf[ei];
            if (!sim.structures[res.id] || !ESTRUTURAS_ALVO_SABOTADOR.has(res.type)) continue;
            const dr = Math.hypot(res.x - z.x, res.y - z.y);
            if (dr < R) danoEstrutura(res, 20 + 80 * (1 - dr / R));
        }
    }

    function spitterTemVisaoLivre(ox, oy, ax, ay) {
        for (let i = 1; i <= 6; i++) {
            const t = i / 6;
            const px = ox + (ax - ox) * t;
            const py = oy + (ay - oy) * t;
            const perto = gridNearby(sim.obsGrid, px, py, _obsPertoBuf);
            for (let oi = 0; oi < perto.length; oi++) {
                const obs = perto[oi];
                if (obs._moved || sim.destroyedResources[obs.mapIdx]) continue;
                const dxo = px - obs.x, dyo = py - obs.y, rObs = obs.r;
                if (Math.abs(dxo) < rObs && Math.abs(dyo) < rObs && (dxo * dxo + dyo * dyo) < rObs * rObs) return false;
            }
            const estruturas = estruturasPerto(px, py, 80);
            for (let si = 0; si < estruturas.length; si++) {
                const st = estruturas[si];
                if (!sim.structures[st.id]) continue;
                const sr = st.r || 24;
                const dxs = px - st.x, dys = py - st.y;
                if (ESTRUTURAS_BLOQUEIO.has(st.type) &&
                    Math.abs(dxs) < sr && Math.abs(dys) < sr && (dxs * dxs + dys * dys) < sr * sr) return false;
            }
        }
        return true;
    }

    function alertarZumbisContraOnca(origem, jaguar, now) {
        for (let i = 0; i < sim.zombies.length; i++) {
            const o = sim.zombies[i];
            if (!o.active) continue;
            const dxo = o.x - origem.x, dyo = o.y - origem.y;
            if (dxo * dxo + dyo * dyo > 450 * 450) continue;
            let playerExtremamentePerto = false;
            for (const pid in sim.players) {
                const p = sim.players[pid];
                if (!p || p.dead || p.inCabin) continue;
                const dxp = p.x - o.x, dyp = p.y - o.y;
                if (dxp * dxp + dyp * dyp < 180 * 180) { playerExtremamentePerto = true; break; }
            }
            // Minoria (~18%) mantém o foco no jogador se ele estiver colado; o bando foca na onça
            if (playerExtremamentePerto && Math.random() < 0.18) continue;
            o.alertJaguarId = jaguar.id;
            o.alertUntil = now + 15000;
        }
    }

    function alertarZumbisDoMato(origem) {
        for (let i = 0; i < sim.zombies.length; i++) {
            const o = sim.zombies[i];
            if (!o.active) continue;
            const dx = o.x - origem.x, dy = o.y - origem.y;
            if (dx * dx + dy * dy <= 450 * 450) o.bushIgnora = false;
        }
    }

    // 🎖️ O Líder distribui o bando ao redor do alvo (flancos e costas) em vez de todos virem de frente
    const DESVIOS_FLANCO = [1.1, 1.9, 2.7];
    function organizarFlanco(lider, pid, alvo, now) {
        const base = Math.atan2(lider.y - alvo.y, lider.x - alvo.x); // "frente" = lado de onde o líder vem
        let ladoNeg = 0, ladoPos = 0;
        _flancoNovosBuf.length = 0;
        for (let i = 0; i < sim.zombies.length; i++) {
            const o = sim.zombies[i];
            if (o === lider || !o.active || o.isLeader || o.isMad || o.alertJaguarId) continue;
            if (o.type === "fire_boss" || o.type === "blood" || o.type === "healer") continue;
            const dx = o.x - lider.x, dy = o.y - lider.y;
            if (dx * dx + dy * dy > 144400) continue;
            if (o.ordem && now < o.ordem.ate) {
                o.ordem.base = base;
                if (o.ordem.off > 0) ladoPos++;
                else if (o.ordem.off < 0) ladoNeg++;
            } else if (now >= (o.ordemLivreEm || 0)) {
                _flancoNovosBuf.push(o);
            }
        }
        for (let i = 0; i < _flancoNovosBuf.length; i++) {
            const o = _flancoNovosBuf[i];
            let off = 0; // cuspidor e bombardeiro só recebem o alvo, sem rodear
            if (o.type !== "spitter" && o.type !== "bomber") {
                const rel = Math.atan2(o.y - alvo.y, o.x - alvo.x) - base;
                let lado = Math.sin(rel) >= 0 ? 1 : -1;
                if (lado === 1 && ladoPos > ladoNeg) lado = -1;
                else if (lado === -1 && ladoNeg > ladoPos) lado = 1;
                const qtdLado = lado === 1 ? ladoPos++ : ladoNeg++;
                off = lado * DESVIOS_FLANCO[qtdLado % DESVIOS_FLANCO.length];
            }
            if (!o._ordemObj) o._ordemObj = { pid: "", base: 0, off: 0, ate: 0 };
            o._ordemObj.pid = pid;
            o._ordemObj.base = base;
            o._ordemObj.off = off;
            o._ordemObj.ate = now + 5000;
            o.ordem = o._ordemObj;
            o.ordemLivreEm = now + 8000;
        }
        if (_flancoNovosBuf.length > 0) {
            _flancoNovosBuf.length = 0;
            emit("leader-order", { id: lider.id, x: Math.round(lider.x), y: Math.round(lider.y) });
        }
    }

    // Ponto que o seguidor deve buscar para cumprir a ordem (ou null se não há ordem valendo)
    function pontoDaOrdem(z, now) {
        const o = z.ordem;
        if (!o) return null;
        const p = sim.players[o.pid];
        if (!p || p.dead || p.inCabin || now >= o.ate) { z.ordem = null; return null; }
        const dx = p.x - z.x, dy = p.y - z.y;
        const d2 = dx * dx + dy * dy;
        if (!o.off) { _ordemPosBuf.x = p.x; _ordemPosBuf.y = p.y; return _ordemPosBuf; }
        const atual = Math.atan2(z.y - p.y, z.x - p.x);
        const falta = Math.atan2(Math.sin(o.base + o.off - atual), Math.cos(o.base + o.off - atual));
        if (d2 < 14400 || Math.abs(falta) < 0.35) { z.ordem = null; return null; } // chegou no flanco: ataca
        const prox = atual + Math.sign(falta) * Math.min(Math.abs(falta), 0.6);
        _ordemPosBuf.x = p.x + Math.cos(prox) * 190;
        _ordemPosBuf.y = p.y + Math.sin(prox) * 190;
        return _ordemPosBuf;
    }

    function danoZumbi(z, dano) {
        z.hp -= dano;
        if (z.hp <= 0) {
            z.hp = 0; z.active = false;
            if (z.type === "bomber" && !z.exploded) explodirZumbi(z, Date.now());
            emit("entity-killed", { kind: "zombie", id: z.id, killerId: null, x: z.x, y: z.y });
        }
    }

    // 🌙 Invasão do começo da noite
    function invadirNoite() {
        const diaEfetivo = getDiaMaioria();
            const spawnMult = luaMod(sim.currentMoonId, "spawn");
            const baseInvasao = sim.isBloodMoon
                ? 7
                : (diaEfetivo <= 1 ? 2 : (diaEfetivo === 2 ? 3 : (diaEfetivo === 3 ? 4 : Math.min(8, 4 + Math.floor((diaEfetivo - 3) / 2)))));
            const qtdInvasao = Math.max(1, Math.round(baseInvasao * spawnMult));
            spawnarZumbisEmBandos(qtdInvasao);
    }

    // ⏱️ Spawn periódico durante a noite (chamado 1x por segundo)
    function tickSpawnNoturno() {
        sim.zombieSpawnTimer++;
        if (sim.zombieSpawnTimer >= 45) {
            const diaEfetivo = getDiaMaioria();
            const spawnMult = luaMod(sim.currentMoonId, "spawn");
            const baseCiclo = sim.isBloodMoon
                ? 6
                : (diaEfetivo <= 1 ? 1 : (diaEfetivo === 2 ? 2 : (diaEfetivo === 3 ? 3 : Math.min(6, 3 + Math.floor((diaEfetivo - 3) / 2)))));
            const normalCount = Math.max(1, Math.round(baseCiclo * spawnMult));
            spawnarZumbisEmBandos(normalCount);
            sim.zombieSpawnTimer = 0;
        }
    }

    function tickChuva() {
        // 🌧️ Boss Zumbi de Fogo perde bastante vida na chuva/tempestade (sobrando < 10% após ~2-3 tempestades)
        if (sim.weather === "rain" || sim.weather === "storm") {
            const danoChuva = sim.weather === "storm" ? 18 : 11;
            for (const z of sim.zombies) {
                if (!z.active || z.type !== "fire_boss") continue;
                const piso = Math.round(z.maxHp * 0.06);
                if (z.hp > piso) {
                    z.hp = Math.max(piso, z.hp - danoChuva);
                }
            }
        }
    }

    // Raio pode invocar o Boss Zumbi de Fogo apenas apos 5 dias sobrevividos (igual a Lua de Sangue)
    function tentarBossDeRaio(rx, ry, vivos, jaPerto = null) {
        if (getDiaMaioria() < 5) return;
        const pertoDeJogador = jaPerto !== null
            ? jaPerto
            : vivos.some(([, p]) => Math.hypot(p.x - rx, p.y - ry) < 2200);
        const chanceBoss = pertoDeJogador ? (1 / 25) : 0;
        if (chanceBoss > 0 && Math.random() < chanceBoss) {
            let bossesAtivos = 0;
            for (let zi = 0; zi < sim.zombies.length; zi++) {
                const zb = sim.zombies[zi];
                if (zb.active && zb.type === "fire_boss") bossesAtivos++;
            }
            if (bossesAtivos < MAX_FIRE_BOSS) {
                const bossCriado = criarZumbi("fire_boss", { x: rx, y: ry });
                if (bossCriado) emit("fire-boss-spawned", { x: rx, y: ry });
            }
        }
    }

    // ☢️ Nuvens tóxicas dos bombers mutantes + 🔥 fogo deixado pelos chefes
    function tickPerigos(now, vivos) {
        chefes.tickFogo(now, vivos);
        const clouds = sim.toxicClouds;
        if (clouds.length > 0) {
            let w = 0;
            for (let i = 0; i < clouds.length; i++) {
                const tc = clouds[i];
                if (now >= tc.expiresAt) continue;
                clouds[w++] = tc;
                if (now >= tc.nextTickAt) {
                    tc.nextTickAt = now + 1000;
                    const rLim = tc.r + 20;
                    const rLim2 = rLim * rLim;
                    for (let vi = 0; vi < vivos.length; vi++) {
                        const p = vivos[vi][1];
                        const dx = p.x - tc.x, dy = p.y - tc.y;
                        if (dx * dx + dy * dy < rLim2) {
                            emit("take-damage", { targetId: vivos[vi][0], damage: 3.5, fromZombie: true, fromToxic: true });
                        }
                    }
                }
            }
            clouds.length = w;
        }
    }

    function tick({ dt, now, vivos, chovendo }) {
        const TWO_SCREENS = 2500;
        _zTick = (_zTick + 1) & 3;
        if (!sim.pocoes) sim.pocoes = [];
        _curadorDt = dt;
        _envCurador.now = now;
        _envCurador.dt = dt;
        _envCurador.zombies = sim.zombies;
        _envCurador.pocoes = sim.pocoes;
        let curadorPlayersProntos = false;

        let temMiniBoss = false;
        for (let ji = 0; ji < sim.jaguars.length; ji++) {
            const mb = sim.jaguars[ji];
            if (mb.alive && mb.isBlackMiniBoss && !mb.isBaby) { temMiniBoss = true; break; }
        }

        for (let zi = 0; zi < sim.zombies.length; zi++) {
            const z = sim.zombies[zi];
            if (!z.active) continue;

            let alvoPid = null, alvoP = null, bestD2 = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const dx = p.x - z.x, dy = p.y - z.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < bestD2) { bestD2 = d2; alvoPid = vivos[i][0]; alvoP = p; }
            }
            const dist = alvoP ? Math.sqrt(bestD2) : Infinity;

            if (z.type !== "fire_boss" && sim.isDay && vivos.length > 0 && dist > 2200) { z.active = false; z.noExplode = true; continue; }
            if (z.atkCooldown > 0) z.atkCooldown -= dt;

            if (z.emergeUntil && now < z.emergeUntil) continue; // emergindo do chão
            const inWater = isInRiver(z.x, z.y);
            const speedZ = inWater ? (z.biomeVariant === "water" ? z.speed * 1.35 : z.speed / 2) : z.speed;
            const imuneSol = (z.type === "fire_boss" || z.mutation === "fire");
            const isBurning = !imuneSol && sim.isDay && !inWater;
            const sunMultBv = z.biomeVariant === "desert" ? 0.35 : 1.0;
            if (!imuneSol && sim.isDay && inWater) {
                z.hp -= 0.45 * dt;
                if (z.hp <= 0) { z.active = false; z.noExplode = true; continue; }
            }
            const sunFactor = chovendo ? 0.25 : (sim.weather === "cloudy" ? 0.50 : 1.0);
            z.burning = Boolean(isBurning || z.burnTimer > 0);

            if (z.type === "healer") {
                if (isBurning && alvoP) {
                    z.hp -= 0.8 * sunFactor * dt;
                    if (z.hp <= 0) { z.active = false; z.noExplode = true; continue; }
                }
                if (!curadorPlayersProntos) {
                    syncCuradorPlayers(vivos);
                    curadorPlayersProntos = true;
                }
                atualizarCurador(z, _envCurador);
                finalizarTickCurador(z, inWater, isBurning, dt, chovendo);
                continue;
            }

            let ignoraPeloMato = false;
            if (alvoP && alvoP.hidden && !alvoP.inCabin) {
                const ses = alvoP.bushSession || 0;
                if (z._bushPid !== alvoPid || z._bushSes !== ses) {
                    z._bushPid = alvoPid;
                    z._bushSes = ses;
                    z.bushIgnora = Math.random() < 0.25;
                }
                ignoraPeloMato = z.bushIgnora && dist > 60;
            } else {
                z._bushPid = null;
                z.bushIgnora = false;
            }

            const veJogador = Boolean(alvoP && dist <= TWO_SCREENS && !(alvoP.inCabin && z.type !== "blood" && z.type !== "fire_boss") && !ignoraPeloMato);

            let presaFera = null, presaKind = null;
            if (z.alertJaguarId && now < z.alertUntil) {
                const jj = acharOncaViva(sim.jaguars, z.alertJaguarId);
                if (jj) {
                    const dxj = jj.x - z.x, dyj = jj.y - z.y;
                    if (dxj * dxj + dyj * dyj < 1440000) { presaFera = jj; presaKind = "jaguar"; }
                }
            } else if (z.alertJaguarId) {
                z.alertJaguarId = null;
            }

            if (!presaFera && z.isMad) {
                if (z._madFera && z._madFera.alive && !(z._madKind === "animal" && z._madFera.isInHole)) {
                    const dxf = z._madFera.x - z.x, dyf = z._madFera.y - z.y;
                    if (dxf * dxf + dyf * dyf < 360000) {
                        presaFera = z._madFera;
                        presaKind = z._madKind;
                    } else {
                        z._madFera = null;
                    }
                } else {
                    z._madFera = null;
                }
                if (!presaFera && ((zi + _zTick) & 3) === 0) {
                    let melhorD = 600, melhorD2 = 360000;
                    for (let ji = 0; ji < sim.jaguars.length; ji++) {
                        const j = sim.jaguars[ji];
                        if (!j.alive) continue;
                        const dx = j.x - z.x, dy = j.y - z.y;
                        if (Math.abs(dx) >= melhorD || Math.abs(dy) >= melhorD) continue;
                        const d2 = dx * dx + dy * dy;
                        if (d2 < melhorD2) { melhorD2 = d2; melhorD = Math.sqrt(d2); presaFera = j; presaKind = "jaguar"; }
                    }
                    for (let ai = 0; ai < sim.animals.length; ai++) {
                        const a = sim.animals[ai];
                        if (!a.alive || a.isInHole) continue;
                        const dx = a.x - z.x, dy = a.y - z.y;
                        if (Math.abs(dx) >= melhorD || Math.abs(dy) >= melhorD) continue;
                        const d2 = dx * dx + dy * dy;
                        if (d2 < melhorD2 && !isInRiver(a.x, a.y)) { melhorD2 = d2; melhorD = Math.sqrt(d2); presaFera = a; presaKind = "animal"; }
                    }
                    const capsMad = sim.fauna?.capivaras?.lista;
                    if (capsMad) {
                        for (let ci = 0; ci < capsMad.length; ci++) {
                            const c = capsMad[ci];
                            if (!c.alive) continue;
                            const dx = c.x - z.x, dy = c.y - z.y;
                            if (Math.abs(dx) >= melhorD || Math.abs(dy) >= melhorD) continue;
                            const d2 = dx * dx + dy * dy;
                            if (d2 < melhorD2 && !isInRiver(c.x, c.y)) { melhorD2 = d2; melhorD = Math.sqrt(d2); presaFera = c; presaKind = "capivara"; }
                        }
                    }
                    z._madFera = presaFera;
                    z._madKind = presaKind;
                }
            }
            // Zumbis comuns fogem da Onca Negra Mini-Boss adulta
            let fugindoMiniBoss = null;
            if (temMiniBoss && z.type !== "fire_boss" && z.type !== "blood" && !z.isMad) {
                for (let ji = 0; ji < sim.jaguars.length; ji++) {
                    const mb = sim.jaguars[ji];
                    if (!mb.alive || !mb.isBlackMiniBoss || mb.isBaby) continue;
                    const dxm = mb.x - z.x, dym = mb.y - z.y;
                    if (Math.abs(dxm) < 280 && Math.abs(dym) < 280 && dxm * dxm + dym * dym < 78400) {
                        fugindoMiniBoss = mb;
                        break;
                    }
                }
            }
            // 🎖️ Líder: a cada meio segundo redistribui os flancos
            if (z.isLeader && veJogador && !alvoP.inCabin) {
                if (z.ordemTimer > 0) z.ordemTimer -= dt;
                else { z.ordemTimer = 30; organizarFlanco(z, alvoPid, alvoP, now); }
            }
            const ordem = (z.isMad || z.alertJaguarId) ? null : pontoDaOrdem(z, now);
            let alvoX = z.x, alvoY = z.y;
            let perseguindoCoelho = null;
            let vagando = false;

            if (isBurning && alvoP) {
                z.hp -= 0.8 * sunFactor * sunMultBv * dt;
                if (z.hp <= 0) { z.active = false; z.noExplode = true; continue; }
                alvoX = alvoP.x; alvoY = alvoP.y;
                z.angle = (z.rainBehavior === "flee" || !chovendo)
                    ? Math.atan2(z.y - alvoP.y, z.x - alvoP.x)
                    : Math.atan2(alvoY - z.y, alvoX - z.x);
            } else if (fugindoMiniBoss) {
                z.angle = Math.atan2(z.y - fugindoMiniBoss.y, z.x - fugindoMiniBoss.x);
                alvoX = z.x + Math.cos(z.angle) * 400;
                alvoY = z.y + Math.sin(z.angle) * 400;
            } else if (presaFera) {
                alvoX = presaFera.x; alvoY = presaFera.y;
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            } else if (ordem) {
                alvoX = ordem.x; alvoY = ordem.y;
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            } else if (veJogador) {
                alvoX = alvoP.x; alvoY = alvoP.y;
                if (z.isSaboteur && dist > 110) {
                    const listaEst = estruturasPerto(z.x, z.y, 350);
                    let estPerto = null, estD2 = 122500;
                    for (let ei = 0; ei < listaEst.length; ei++) {
                        const r = listaEst[ei];
                        if (!sim.structures[r.id] || !ESTRUTURAS_ALVO_SABOTADOR.has(r.type)) continue;
                        const dx = z.x - r.x, dy = z.y - r.y;
                        const d2 = dx * dx + dy * dy;
                        if (d2 < estD2) { estD2 = d2; estPerto = r; }
                    }
                    if (estPerto) { alvoX = estPerto.x; alvoY = estPerto.y; }
                }
                const lequeZ = (!ordem && z.type !== "spitter" && z.type !== "blood" && z.type !== "fire_boss" && dist > 125 && dist < 320)
                    ? (((zi % 3) - 1) * 0.14)
                    : 0;
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x) + lequeZ;
            } else {
                vagando = true;
                if (z.huntsAnimals) {
                    if (z._coelhoAlvo && z._coelhoAlvo.alive && !z._coelhoAlvo.isInHole) {
                        const dxc = z._coelhoAlvo.x - z.x, dyc = z._coelhoAlvo.y - z.y;
                        if (dxc * dxc + dyc * dyc < 144400) perseguindoCoelho = z._coelhoAlvo;
                        else z._coelhoAlvo = null;
                    } else {
                        z._coelhoAlvo = null;
                    }
                    if (!perseguindoCoelho && ((zi + _zTick) & 3) === 0) {
                        let melhorD = 350, melhorD2 = 122500;
                        for (let ai = 0; ai < sim.animals.length; ai++) {
                            const a = sim.animals[ai];
                            if (!a.alive || a.isInHole) continue;
                            const dx = a.x - z.x, dy = a.y - z.y;
                            if (Math.abs(dx) >= melhorD || Math.abs(dy) >= melhorD) continue;
                            const d2 = dx * dx + dy * dy;
                            if (d2 < melhorD2 && !isInRiver(a.x, a.y)) { melhorD2 = d2; melhorD = Math.sqrt(d2); perseguindoCoelho = a; }
                        }
                        z._coelhoAlvo = perseguindoCoelho;
                    }
                }
                if (perseguindoCoelho) {
                    alvoX = perseguindoCoelho.x;
                    alvoY = perseguindoCoelho.y;
                    z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
                } else {
                    if (z.wanderTimer <= 0) {
                        z.wanderAng = Math.random() * Math.PI * 2;
                        z.wanderTimer = 120 + Math.random() * 180;
                    }
                    z.wanderTimer -= dt;
                    alvoX = z.x + Math.cos(z.wanderAng) * 600;
                    alvoY = z.y + Math.sin(z.wanderAng) * 600;
                    z.angle = z.wanderAng;
                }
            }

            const distAlvo = Math.hypot(alvoX - z.x, alvoY - z.y);
            let spitterParado = false;
            if (!vagando && z.type === "spitter" && distAlvo < 420 && !isBurning) {
                if (z.spitTimer <= 10 || ((zi + Math.floor(now * 0.02)) & 7) === 0) {
                    z._spitVis = spitterTemVisaoLivre(z.x, z.y, alvoX, alvoY);
                }
                spitterParado = Boolean(z._spitVis);
            }
            const moveMult = (vagando && !perseguindoCoelho) ? 0.55 : ((z.type === "bomber" && z.fuse > 0) ? 1.18 : 1.0);

            let moveMultDash = 1.0;
            let moveAng = z.angle;
            let podeMover = !spitterParado && (isBurning || vagando || distAlvo > z.r + 16);
            if (!vagando && !isBurning && z.type === "runner" && z.mutation === "blue_dash" && alvoP) {
                if (z.dashCooldown > 0) z.dashCooldown -= dt;
                if (z.dashState === "idle" && z.dashCooldown <= 0 && distAlvo >= 110 && distAlvo <= 280 && !alvoP.inCabin) {
                    z.dashState = "charging";
                    z.dashTimer = 30;
                    z.dashAngle = Math.atan2(alvoY - z.y, alvoX - z.x);
                    podeMover = false;
                } else if (z.dashState === "charging") {
                    podeMover = false;
                    z.angle = z.dashAngle;
                    z.dashTimer -= dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "dashing";
                        z.dashTimer = 22;
                    }
                } else if (z.dashState === "dashing") {
                    podeMover = true;
                    moveMultDash = 2.3;
                    moveAng = z.dashAngle;
                    z.angle = z.dashAngle;
                    z.dashTimer -= dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "idle";
                        z.dashCooldown = 180;
                    }
                }
            }
            // 👹 Habilidades dos chefes: enquanto executa uma, não anda nem morde
            let ocupado = false;
            if (z.type === "fire_boss" || z.type === "blood") {
                _envChefe.dt = dt; _envChefe.now = now; _envChefe.vivos = vivos;
                _envChefe.alvoPid = alvoPid; _envChefe.alvoP = alvoP; _envChefe.dist = dist;
                _envChefe.veJogador = veJogador; _envChefe.queimando = isBurning;
                ocupado = chefes.tick(z, _envChefe);
            }
            if (ocupado) podeMover = false;

            if (vagando && inWater) {
                z.wanderAng = Math.atan2(MAP / 2 - z.y, MAP / 2 - z.x) + (Math.random() - 0.5) * 0.6;
                moveAng = z.wanderAng;
                z.angle = moveAng;
            }
            const zPerto = dist <= 1100 || z.type === "fire_boss" || z.type === "blood";
            const rodarCol = zPerto || ((zi + _zTick) & 1) === 0;
            const rodarDesvio = zPerto || ((zi + _zTick) & 3) === 0;

            if (rodarCol) {
                const estPertoZ = estruturasPerto(z.x, z.y, Math.max(170, z.r + 110));
                _estZBuf.length = 0;
                for (let ei = 0; ei < estPertoZ.length; ei++) _estZBuf.push(estPertoZ[ei]);
            }

            // Desvio tangencial de arvores, pedras e paredes (escalonado quando distante)
            if (podeMover && z.dashState !== "dashing") {
                if (z.ignoraEstrut > 0) z.ignoraEstrut -= dt;
                if (rodarDesvio) {
                    const contornaEstrutura = !(z.isSaboteur || z.type === "brute" || z.type === "blood") && !(z.ignoraEstrut > 0);
                    let paredes = null;
                    if (contornaEstrutura && _estZBuf.length > 0) {
                        _paredesBuf.length = 0;
                        for (let pi = 0; pi < _estZBuf.length; pi++) {
                            const s = _estZBuf[pi];
                            if (ESTRUTURAS_BLOQUEIO.has(s.type) && sim.structures[s.id]) _paredesBuf.push(s);
                        }
                        if (_paredesBuf.length > 0) paredes = _paredesBuf;
                    }

                    const distRumo = vagando && !perseguindoCoelho ? 600 : distAlvo;
                    const desvio = rumoComDesvio(z, moveAng, distRumo, sim.obsGrid, sim.destroyedResources, paredes, dt);
                    if (desvio.desviou) {
                        moveAng = desvio.rumo;
                        z.angle = moveAng;
                        z._farMoveAng = moveAng;
                        z._farDesvioUntil = now + 220;
                        if (distRumo < (z.melhorDist ?? Infinity) - 25) { z.melhorDist = distRumo; z.semAvanco = 0; }
                        else z.semAvanco = (z.semAvanco || 0) + dt;
                        if (z.semAvanco > 120) {
                            z.semAvanco = 0; z.melhorDist = distRumo;
                            if (desvio.bateuEstrutura) z.ignoraEstrut = 300;
                            else { z.ladoDesvio = -z.ladoDesvio; z.ladoTimer = 120; }
                        }
                    } else {
                        z._farDesvioUntil = 0;
                        z.semAvanco = 0; z.melhorDist = distRumo;
                    }
                } else if (now < (z._farDesvioUntil || 0)) {
                    moveAng = z._farMoveAng;
                    z.angle = moveAng;
                }
            }

            if (podeMover) {
                const fFugaMb = fugindoMiniBoss ? 1.20 : 1.0;
                const fBuffVel = multVelZumbi(z, now);
                z.x += Math.cos(moveAng) * speedZ * moveMult * moveMultDash * fFugaMb * fBuffVel * dt;
                z.y += Math.sin(moveAng) * speedZ * moveMult * moveMultDash * fFugaMb * fBuffVel * dt;
            }
            if (z.attackProgress > 0) z.attackProgress = Math.max(0, z.attackProgress - 0.05 * dt);

            if (spitterParado && !ocupado) {
                if (z.spitTimer > 0) z.spitTimer -= dt;
                else {
                    let pertoFogoRaio = false;
                    for (let fi = 0; fi < sim.fireZones.length; fi++) {
                        const fz = sim.fireZones[fi];
                        const dx = z.x - fz.x, dy = z.y - fz.y, rl = fz.r + 45;
                        if (dx * dx + dy * dy < rl * rl) { pertoFogoRaio = true; break; }
                    }
                    emit("zombie-spit", {
                        x: z.x, y: z.y,
                        vx: Math.cos(z.angle) * 8.5,
                        vy: Math.sin(z.angle) * 8.5,
                        damage: pertoFogoRaio ? 20 : 12,
                        isFire: pertoFogoRaio,
                        isRadioactive: z.mutation === "radioactive",
                        isDart: Boolean(z.hasDart)
                    });
                    z.attackProgress = 1.0;
                    z.spitTimer = 110 + Math.random() * 60;
                }
            }

            if (perseguindoCoelho && perseguindoCoelho.alive &&
                Math.hypot(perseguindoCoelho.x - z.x, perseguindoCoelho.y - z.y) < z.r + perseguindoCoelho.r + 6 &&
                z.atkCooldown <= 0) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                danoCoelho(perseguindoCoelho, 25);
            }

            if (presaFera && z.atkCooldown <= 0 &&
                Math.hypot(presaFera.x - z.x, presaFera.y - z.y) < z.r + presaFera.r + 6) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                if (presaKind === "jaguar") {
                    alertarZumbisContraOnca(z, presaFera, now);
                    danoNaOnca(presaFera, z.type === "blood" ? 18 : 10, { kind: "zombie", ref: z }, now);
                } else if (presaKind === "capivara") {
                    sim.fauna?.hit(presaFera.id, z.type === "blood" ? 18 : 12, null, now);
                } else {
                    danoCoelho(presaFera, 25);
                }
            }

            if (rodarCol) {
                empurrarDeObstaculos(z, z.r);

                for (let ti = 0; ti < sim.tocas.length; ti++) {
                    const t = sim.tocas[ti];
                    if (t.occupied && Math.abs(z.x - t.x) < z.r + t.r && Math.abs(z.y - t.y) < z.r + t.r) {
                        empurrarDeCirculo(z, t.x, t.y, z.r + t.r);
                    }
                }
                for (let ei = 0; ei < _estZBuf.length; ei++) {
                    const res = _estZBuf[ei];
                if (!sim.structures[res.id]) continue;
                if (ESTRUTURAS_PASSAVEIS.has(res.type)) {
                    if ((res.type === "cabin" || res.type === "bed") && z.isSaboteur && z.atkCooldown <= 0 &&
                        Math.abs(z.x - res.x) < (res.r || 30) + z.r && Math.abs(z.y - res.y) < (res.r || 30) + z.r &&
                        Math.hypot(z.x - res.x, z.y - res.y) < (res.r || 30) + z.r) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        danoEstrutura(res, z.type === "blood" ? 28 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                    }
                    continue;
                }
                const dx = z.x - res.x, dy = z.y - res.y;
                const ehFogCarvao = res.type === "campfire_coal";
                const ehFogNormal = res.type === "campfire";
                const raioCalorFogo = ehFogCarvao ? ((res.r || 24) + z.r + 34) : 0;
                const minD = z.r + (res.r || 24);
                const limCheck = Math.max(minD, raioCalorFogo);
                if (Math.abs(dx) >= limCheck || Math.abs(dy) >= limCheck) continue;
                const d = Math.hypot(dx, dy);
                if (ehFogCarvao && !imuneSol && !inWater && sim.weather !== "storm" && d < raioCalorFogo) {
                    z.burnTimer = Math.max(z.burnTimer || 0, 140);
                    z.burning = true;
                }
                if (d < minD && d > 0) {
                    const ang = Math.atan2(dy, dx);
                    z.x += Math.cos(ang) * (minD - d);
                    z.y += Math.sin(ang) * (minD - d);
                    if ((ehFogNormal || ehFogCarvao) && !imuneSol && !inWater && sim.weather !== "storm") {
                        z.burnTimer = Math.max(z.burnTimer || 0, ehFogCarvao ? 140 : 75);
                        z.burning = true;
                    }
                    if (ESTRUTURAS_BLOQUEIO.has(res.type) && z.atkCooldown <= 0) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        if (z.ignoraEstrut > 0) z.ignoraEstrut = 300;
                        let danoEst = (z.type === "blood" ? 28 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (z.mutation === "purple_titan") danoEst = Math.round(danoEst * 1.4);
                        danoEstrutura(res, danoEst);
                    }
                }
            }
            }

            if (z.burnTimer > 0) {
                if (inWater || sim.weather === "storm") {
                    z.burnTimer = 0;
                    z.burning = Boolean(isBurning);
                } else {
                    z.burnTimer -= (chovendo ? 4.0 : 1.0) * dt;
                    z.hp -= 0.40 * dt;
                    if (z.hp <= 0) { z.active = false; z.noExplode = true; continue; }
                    if (z.burnTimer <= 0) z.burning = Boolean(isBurning);
                }
            }

            if (z.type === "bomber" && !isBurning && alvoP) {
                if (z.fuse < 0 && dist < 80 && !alvoP.inCabin) z.fuse = 55;
                if (z.fuse >= 0) {
                    z.fuse -= dt;
                    if (z.fuse <= 0) { z.hp = 0; z.active = false; }
                }
            }

            const alcGolpe = z.r + (alvoP?.r || 20) + 1;
            const distGolpe = (!ocupado && alvoP && z.type !== "bomber" && !(alvoP.inCabin && z.type !== "blood" && z.type !== "fire_boss") && z.atkCooldown <= 0 && dist < alcGolpe + 16)
                ? Math.hypot(alvoP.x - z.x, alvoP.y - z.y)
                : Infinity;
            if (distGolpe < alcGolpe) {
           z.attackProgress = 1.0;
           z.atkCooldown = (z.type === "brute") ? 80 : (z.type === "fire_boss" ? 50 : 60);
           let dmg = (z.type === "fire_boss") ? 24 : (z.type === "blood") ? 24 : (z.type === "brute") ? 16 : (z.type === "runner") ? 3.5 : 5;
           if (z.biomeVariant === "mountain") dmg = 11;
           else if (z.biomeVariant === "forest" || z.biomeVariant === "snow" || z.biomeVariant === "water" || z.biomeVariant === "desert") dmg = 8;
           if (z.mutation === "fire") dmg = 9;
           if (z.mutation === "purple_titan") dmg = Math.round(dmg * 1.15);

           const payloadDano = { targetId: alvoPid, damage: dmg, fromZombie: true, zombieType: z.type };
           if (z.type === "fire_boss" || z.mutation === "fire") {
               payloadDano.isFireHit = true;
           }
           if (z.biomeVariant === "snow") {
               payloadDano.isFrostHit = true;
           }
           if (z.type === "normal" && z.mutation === "radioactive") {
               payloadDano.isRadioactive = true;
           }
           if ((z.type === "brute" && z.mutation === "purple_titan") || z.biomeVariant === "mountain") {
               payloadDano.knockAngle = z.angle;
               payloadDano.knockForce = z.biomeVariant === "mountain" ? 9 : 11;
               if (z.type === "brute") payloadDano.fromPurpleBrute = true;
           }
           emit("take-damage", payloadDano);
                if (alvoP.hidden && !alvoP.inCabin) alertarZumbisDoMato(z);
            }

            if (z.x <= z.r || z.x >= MAP - z.r || z.y <= z.r || z.y >= MAP - z.r) {
                z.x = Math.max(z.r, Math.min(MAP - z.r, z.x));
                z.y = Math.max(z.r, Math.min(MAP - z.r, z.y));
                z.wanderAng = Math.atan2(MAP / 2 - z.y, MAP / 2 - z.x);
            }
        }

        resolverColisoesGrupo(sim.zombies, _zAtivo, _zRaio, 0.5);

        let houveExplosao = true;
        while (houveExplosao) {
            houveExplosao = false;
            for (let zi = 0; zi < sim.zombies.length; zi++) {
                const z = sim.zombies[zi];
                if (!z.active && z.type === "bomber" && !z.exploded && !z.noExplode) {
                    explodirZumbi(z, now);
                    houveExplosao = true;
                }
            }
        }
        let zw = 0;
        for (let zi = 0; zi < sim.zombies.length; zi++) {
            if (sim.zombies[zi].active) sim.zombies[zw++] = sim.zombies[zi];
        }
        sim.zombies.length = zw;
        if (sim.pocoes.length > 0 && !curadorPlayersProntos) {
            syncCuradorPlayers(vivos);
            curadorPlayersProntos = true;
        }
        atualizarPocoes(sim.pocoes, sim.zombies, now, _envCurador);
        for (let pi = 0; pi < sim.pocoes.length; pi++) {
            const pc = sim.pocoes[pi];
            if (pc.recemEstourou) {
                pc.recemEstourou = false;
                emit("fauna-event", { ev: "pocao_quebra", x: Math.round(pc.x), y: Math.round(pc.y) });
            }
        }
    }

    // 🐆 Colisão e combate entre uma onça e os zumbis
    function colidirComOnca(j1, now) {
        for (let zi = 0; zi < sim.zombies.length; zi++) {
            const zb = sim.zombies[zi];
            if (!zb.active) continue;
            const dxz = zb.x - j1.x, dyz = zb.y - j1.y;
            const minZ = j1.r + zb.r;
            if (Math.abs(dxz) >= minZ || Math.abs(dyz) >= minZ) continue;
            const dz = Math.hypot(dxz, dyz);
            if (dz >= minZ) continue;
            const angZ = dz > 0 ? Math.atan2(dyz, dxz) : Math.random() * Math.PI * 2;
            const ovZ = (minZ - dz) * 0.5;
            j1.x -= Math.cos(angZ) * ovZ; j1.y -= Math.sin(angZ) * ovZ;
            zb.x += Math.cos(angZ) * ovZ; zb.y += Math.sin(angZ) * ovZ;
            const emCombateComZumbi =
                j1.mode === "serious" &&
                j1.provoker && j1.provoker.kind === "zombie" &&
                (j1.provoker.ref === zb || zb.alertJaguarId === j1.id);

            if (emCombateComZumbi && (j1.zBiteCooldown || 0) <= 0) {
                j1.zBiteCooldown = 45;
                j1.atk = 1;
                j1.paw *= -1;
                zb.hp -= 25;
                alertarZumbisContraOnca(zb, j1, now);
                if (zb.hp <= 0) {
                    zb.hp = 0;
                    zb.active = false;
                    if (zb.type === "bomber" && !zb.exploded) explodirZumbi(zb, now);
                    emit("entity-killed", { kind: "zombie", id: zb.id, killerId: null, x: zb.x, y: zb.y });
                }
            }
        }
    }

    function afastarDaCama(bed) {
        for (const z of sim.zombies) {
            if (!z.active || Math.hypot(z.x - bed.x, z.y - bed.y) >= 350) continue;
            if (z.type === "fire_boss" || z.type === "blood") {
                // chefe não some só porque alguém renasceu perto: é jogado para longe
                const ang = Math.atan2(z.y - bed.y, z.x - bed.x);
                z.x = Math.max(z.r, Math.min(MAP - z.r, bed.x + Math.cos(ang) * 700));
                z.y = Math.max(z.r, Math.min(MAP - z.r, bed.y + Math.sin(ang) * 700));
                z.cast = null;
            } else {
                z.active = false; z.noExplode = true;
            }
        }
    }

    function snapshot() {
        const agoraSnap = Date.now();
        _zSnap.length = 0;
        for (let i = 0; i < sim.zombies.length; i++) {
            const z = sim.zombies[i];
            if (!z.active) continue;
            const em = (z.emergeUntil && z.emergeUntil > agoraSnap)
                ? r2d(Math.max(0.05, 1 - (z.emergeUntil - agoraSnap) / 1300))
                : 0;
            let o = z._net;
            if (!o) {
                o = z._net = {
                    id: z.id, x: 0, y: 0, r: 22, hp: 0, maxHp: 0, angle: 0,
                    type: z.type, clothesVariant: 0, attackProgress: 0, fuse: -1,
                    burning: false, isMad: false, mutation: null, ld: false,
                    dashState: "idle", hd: 0, bt: 0, fase: 0, cast: null, bv: null, em: 0
                };
            }
            o.x = Math.round(z.x); o.y = Math.round(z.y); o.r = z.r;
            o.hp = Math.round(z.hp); o.maxHp = z.maxHp; o.angle = r2d(z.angle);
            o.type = z.type; o.clothesVariant = z.clothesVariant;
            o.attackProgress = r2d(z.attackProgress); o.fuse = z.fuse;
            o.burning = Boolean(z.burning);
            o.isMad = Boolean(z.isMad);
            o.mutation = z.mutation || null;
            o.ld = Boolean(z.isLeader);
            o.dashState = z.dashState || "idle";
            o.hd = z.hasDart ? 1 : 0;
            o.bt = z.bloodTint ? 1 : 0;
            o.fase = z.fase || 0;
            o.cast = z.cast ? (typeof z.cast === "string" ? z.cast : z.cast.kind) : null;
            o.bv = z.biomeVariant || null;
            o.em = em;
            _zSnap.push(o);
        }
        return _zSnap;
    }

    return {
        criarZumbi, explodirZumbi, danoZumbi, getDiaMaioria,
        invadirNoite, tickSpawnNoturno, tickChuva, tentarBossDeRaio,
        tickPerigos, tick, colidirComOnca, afastarDaCama, snapshot
    };
}
