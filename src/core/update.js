// 🔄 LÓGICA DO JOGO (um frame) — Singleplayer e Multiplayer usam a mesma simulação (shared/sim/worldSim.js)

import { SONS, atualizarSomFogueira, atualizarSomPassos, iniciarSomChuva, pararSomChuva, tocarMarteloReparo, tocarSom, tocarSomFlechaAcerto, atualizarSomRio, tocarSomPavio } from '../audio/sounds.js';
import { DAY_DURATION, HOTBAR_SIZE, MAP, NIGHT_DURATION } from './constants.js';
import { LIMITES, recipes } from '../data/recipes.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { circularRiver, isInColdBiome, isInRiver, isInSand, mapLayout, rivers } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { updateWeather, weatherState } from '../world/weather.js';
import { estaNoBiomaFrio, gerenciarSonsDiurnos, gerenciarSonsNoturnos, iniciarDroneDiurno, iniciarDroneNoturno, pararDroneDiurno, pararDroneNoturno, pararMusicaProcedural } from '../audio/music.js';
import { arrows, birdNests, birds, bushes, canvas, fishes, isMobile, jaguars, rabbitHoles, state, zombieSpits } from './state.js';
import { luaMult } from '../entities/enemies.js';
import { createParticles, updateParticles } from '../entities/particles.js';
import { ESTRUTURAS_ATRAVESSAVEIS, ESTRUTURAS_BASE, adicionarAoInventario, atualizarMinigamePesca, camX, camY, contarFlechas, criarLapideAoMorrer, destruirEstrutura, espacoDisponivelPara, feedbackFerramentaFraca, flechaBateuEmObstaculo, iniciarMinigamePesca, marcadoresBase, pescaGame, player, resetPesca, shootArrowCharged } from '../entities/player.js';
import { atualizarVagalumes } from '../entities/wildlife.js';
import { hintSystem } from '../ui/hud.js';
import { atualizarControleMenusEAcoes, joystick, keys, lerGamepad, mouse, touchAim, touchMove } from '../ui/input.js';
import { bauMaisProximo, devolverItemArrastado, fecharInventario, prepararTelaDeMorte, removerSacola, renascerNaCama, solicitarAberturaBau } from '../ui/menus.js';
import { otherPlayers, causarDanoPvP, avisarMorteServidor, enviarArbustoColhido, enviarDanoEntidade, enviarEvento, enviarDanoEstrutura, enviarFecharBau, enviarRecursoDanificado, enviarRecursoDestruido, estaOfflineMultiplayer, interpolarEntidadesRede, podeAtravessarPortao } from '../net/multiplayer.js';
import { localSimHitEntity, tickLocalSim } from './localSim.js';

function aguaMaisPerto(px, py) {
    let dist = Infinity, dx = 0;
    const aguas = mapLayout.aguas;
    if (aguas && aguas.length > 0) {
        for (let i = 0; i < aguas.length; i++) {
            const a = aguas[i];
            if (a.kind === "circle") {
                const dc = Math.hypot(px - a.x, py - a.y);
                const d = Math.max(0, dc - a.r);
                if (d < dist) { dist = d; dx = dc > 0 ? (a.x - px) * (d / dc) : 0; }
            } else {
                const vx = a.x2 - a.x1, vy = a.y2 - a.y1, len2 = vx * vx + vy * vy;
                let t = len2 > 0 ? ((px - a.x1) * vx + (py - a.y1) * vy) / len2 : 0;
                if (t < 0) t = 0; else if (t > 1) t = 1;
                const sx = a.x1 + t * vx, sy = a.y1 + t * vy;
                const dc = Math.hypot(px - sx, py - sy);
                const d = Math.max(0, dc - a.r);
                if (d < dist) { dist = d; dx = dc > 0 ? (sx - px) * (d / dc) : 0; }
            }
        }
        return { dist, dx };
    }
    const r0 = rivers[0];
    if (r0) {
        const nx = Math.max(r0.x, Math.min(px, r0.x + r0.w));
        const ny = Math.max(r0.y, Math.min(py, r0.y + r0.h));
        dist = Math.hypot(px - nx, py - ny);
        dx = nx - px;
    }
    if (circularRiver && Number.isFinite(circularRiver.x)) {
        const dc = Math.hypot(px - circularRiver.x, py - circularRiver.y);
        const d = Math.max(0, dc - circularRiver.r);
        if (d < dist) { dist = d; dx = dc > 0 ? (circularRiver.x - px) * (d / dc) : 0; }
    }
    return { dist, dx };
}
export function update() {
    interpolarEntidadesRede(state.dt);
    const agora = Date.now();
    if (player.hitTimer > 0) player.hitTimer -= state.dt;
    
    state.gpState = lerGamepad();
    if (state.gpState && player.dead && state.bedRespawnDisponivel && state.gpState.confirmar) renascerNaCama();
    const claAbertoGP = document.getElementById("clanPanel")?.style.display === "flex";
    if (state.gpState && state.isGameStarted && !player.dead && !claAbertoGP) {
        if (state.gpState.abrirMochila) {
            if (state.inventoryOpen) {
                fecharInventario();
            } else {
                const bauPerto = state.placingStructure ? null : bauMaisProximo();
                if (bauPerto) {
                    solicitarAberturaBau(bauPerto);
                } else {
                    state.inventoryOpen = true;
                    state.craftingOpen = false;
                }
            }
            tocarSom(SONS.selecionar);
        }
        if (state.gpState.abrirCrafting) {
            state.craftingOpen = !state.craftingOpen;
            if (state.craftingOpen) state.inventoryOpen = false;
            tocarSom(SONS.selecionar);
        }
        if ((state.gpState.proximoSlot || state.gpState.slotAnterior) && !state.craftingOpen && !state.inventoryOpen) {
            state.activeSlot = state.gpState.proximoSlot
                ? (state.activeSlot + 1) % HOTBAR_SIZE
                : (state.activeSlot - 1 + HOTBAR_SIZE) % HOTBAR_SIZE;
            const itemNoSlotGP = player.slots[state.activeSlot];
            player.weapon = getWeaponIndexFromKey(itemNoSlotGP ? itemNoSlotGP.id : "hand");
            tocarSom(SONS.selecionar);
        }
        atualizarControleMenusEAcoes(state.gpState, state.dt);
    }

    if (state.isGameStarted && !player.dead) {
        SpatialGrid.clearDynamic();
        for (let i = 0; i < state.zombies.length; i++) if (state.zombies[i].active) SpatialGrid.insertDynamic(state.zombies[i]);
        for (let i = 0; i < state.wolves.length; i++) if (state.wolves[i].alive) SpatialGrid.insertDynamic(state.wolves[i]);
        for (let i = 0; i < state.animals.length; i++) if (state.animals[i].alive) SpatialGrid.insertDynamic(state.animals[i]);
        for (let i = 0; i < jaguars.length; i++) if (jaguars[i].alive) SpatialGrid.insertDynamic(jaguars[i]);
    }

    if (player.speedBuffTimer > 0) {
        player.speedBuffTimer -= state.dt;
        player.speedMultiplier = 1.25;
    } else {
        player.speedMultiplier = 1.0;
    }

    if (!state.isGameStarted) {
        const distToTarget = Math.hypot(state.targetCamX - state.menuCamX, state.targetCamY - state.menuCamY);
        if (distToTarget < 50 || agora - state.lastCamChange > 30000) {
            state.targetCamX = Math.random() * Math.max(1, MAP - canvas.width);
            state.targetCamY = Math.random() * Math.max(1, MAP - canvas.height);
            state.lastCamChange = agora;
        }
        const fMenu = 0.001 * state.dt;
        state.menuCamX += (state.targetCamX - state.menuCamX) * fMenu;
        state.menuCamY += (state.targetCamY - state.menuCamY) * fMenu;
    }

    let passouUmSegundo = false;
    if (agora - state.ultimoTickGlobal >= 1000) {
        passouUmSegundo = true;
        state.ultimoTickGlobal = agora;
    }

    if (passouUmSegundo) {
        const inicioDin = state._staticResCount || 0;
        for (let i = state.resources.length - 1; i >= inicioDin; i--) {
            if (!state.resources[i].alive) {
                state.resources.splice(i, 1);
            }
        }
        for (let i = marcadoresBase.length - 1; i >= 0; i--) {
            if (!marcadoresBase[i].alive) marcadoresBase.splice(i, 1);
        }
    }

    if (state.isGameStarted && !player.dead) {
       if (!state.isDay && state.musicaAtiva !== "night" && !state.transicionandoMusica) {
            state.transicionandoMusica = true;
            pararDroneDiurno();
            setTimeout(() => {
                if (state.isGameStarted && !player.dead) { iniciarDroneNoturno(); state.musicaAtiva = "night"; }
                state.transicionandoMusica = false;
            }, 3200);
        } else if (state.isDay && state.musicaAtiva !== "day" && !state.transicionandoMusica) {
            state.transicionandoMusica = true;
            pararDroneNoturno();
            setTimeout(() => {
                if (state.isGameStarted && !player.dead) { iniciarDroneDiurno(); state.musicaAtiva = "day"; }
                state.transicionandoMusica = false;
            }, 3200);
        }
    } else if (player.dead) {
        player.attacking = false;
        player.attackProgress = 0;
        pararMusicaProcedural();
        pararSomChuva();
        atualizarSomFogueira(false, Infinity);
        atualizarSomRio(false);
        atualizarSomPassos(false, false, false, false, 1);
        state.musicaAtiva = "none";
        state.transicionandoMusica = false;

        if (state.isGameStarted) {
            if (!state.isMultiplayer) tickLocalSim(state.dt, agora, passouUmSegundo);
            updateWeather(state.dt, passouUmSegundo, state.dayCount, player, hintSystem, state.isGameStarted, createParticles,
                (val) => { state.screenShake = Math.max(state.screenShake, val); }, true);
            for (let ti = state.toxicClouds.length - 1; ti >= 0; ti--) {
                const tc = state.toxicClouds[ti]; tc.life -= state.dt;
                if (tc.life <= 0) state.toxicClouds.splice(ti, 1);
            }
            for (let ei = state.explosions.length - 1; ei >= 0; ei--) {
                state.explosions[ei].life -= state.dt;
                if (state.explosions[ei].life <= 0) state.explosions.splice(ei, 1);
            }
            updateParticles(state.dt);
            for (let i = arrows.length - 1; i >= 0; i--) {
                const a = arrows[i]; a.x += a.vx * state.dt; a.y += a.vy * state.dt; a.dist += Math.hypot(a.vx, a.vy) * state.dt;
                if (a.dist > a.maxDist) arrows.splice(i, 1);
            }
            for (let i = zombieSpits.length - 1; i >= 0; i--) {
                const s = zombieSpits[i]; s.x += s.vx * state.dt; s.y += s.vy * state.dt; s.dist += Math.hypot(s.vx, s.vy) * state.dt;
                if (s.dist > s.maxDist) zombieSpits.splice(i, 1);
            }
            if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - 0.4 * state.dt);
        }
        return;
    }

    if (!state.isGameStarted || player.dead) return;
    const hpAntesFrame = player.hp;
    state._playedHitSfxThisFrame = false;

    if (state.activeChest) {
        const distBau = Math.hypot(player.x - state.activeChest.x, player.y - state.activeChest.y);
        if (!state.activeChest.alive || distBau > 110 || !state.inventoryOpen) {
            const bauId = state.activeChest.id;
            const morreuOuLonge = !state.activeChest.alive || distBau > 110;
            devolverItemArrastado();
            state.activeChest = null;
            if (bauId && state.isMultiplayer) enviarFecharBau(bauId);
            if (morreuOuLonge) state.inventoryOpen = false;
        } else if ((state.activeChest.type === "loot_bag" || state.activeChest.type === "gravestone") && player.draggingItem === null && state.activeChest.slots.every(s => s === null)) {
            const bag = state.activeChest;
            if (bag.id && state.isMultiplayer) enviarFecharBau(bag.id);
            removerSacola(bag);
            state.activeChest = null;
            state.inventoryOpen = false;
        }
    }

    if (!state.inventoryOpen && !state.craftingOpen && !state.placingStructure && agora - (state._lastGraveHintAt || 0) > 15000) {
        const pertoLap = SpatialGrid.getNearby(player.x, player.y);
        for (let li = 0; li < pertoLap.length; li++) {
            const g = pertoLap[li];
            if (g.alive && g.type === "gravestone" && g.hasLoot && Math.hypot(player.x - g.x, player.y - g.y) < 105) {
                state._lastGraveHintAt = agora;
                if (!hintSystem.activeAlert) {
                    const msgL = state.gpState
                        ? "🪦 LÁPIDE: Aperte Y/△ perto dela para pegar os itens!"
                        : (isMobile ? "🪦 LÁPIDE: Toque nela (ou em INVENTÁRIO) para pegar os itens!" : "🪦 LÁPIDE: Clique na lápide para pegar os itens!");
                    hintSystem.show(msgL, "tip");
                }
                break;
            }
        }
    }

    player.hidden = false;
    if (state.bushGrid && state.bushGrid.size > 0) {
        const cx0 = Math.floor((player.x - 45) / 500), cx1 = Math.floor((player.x + 45) / 500);
        const cy0 = Math.floor((player.y - 45) / 500), cy1 = Math.floor((player.y + 45) / 500);
        for (let cx = cx0; cx <= cx1 && !player.hidden; cx++) {
            for (let cy = cy0; cy <= cy1 && !player.hidden; cy++) {
                const cell = state.bushGrid.get(`${cx},${cy}`);
                if (!cell) continue;
                for (let k = 0; k < cell.length; k++) {
                    const b = cell[k];
                    if (b.dead) continue;
                    if (Math.abs(player.x - b.x) < 45 && Math.abs(player.y - b.y) < 45 && Math.hypot(player.x - b.x, player.y - b.y) < b.r * 1.1) {
                        player.hidden = true;
                        break;
                    }
                }
            }
        }
    } else {
        for (let i = 0; i < bushes.length; i++) {
            const b = bushes[i];
            if (b.dead) continue;
            if (Math.abs(player.x - b.x) < 45 && Math.abs(player.y - b.y) < 45 && Math.hypot(player.x - b.x, player.y - b.y) < b.r * 1.1) {
                player.hidden = true;
                break;
            }
        }
    }

    player.inCabin = false;
    {
        const perto = SpatialGrid.getNearby(player.x, player.y);
        for (let ci = 0; ci < perto.length; ci++) {
            const cab = perto[ci];
            if (cab.type === "cabin" && cab.alive && Math.hypot(player.x - cab.x, player.y - cab.y) < 85) {
                player.inCabin = true;
                break;
            }
        }
        if (player.inCabin) player.hidden = true;
    }
    {
        const noMatoAgora = player.hidden && !player.inCabin;
        if (noMatoAgora && !state.estavaNoMato) state.bushSession = (state.bushSession || 0) + 1;
        state.estavaNoMato = noMatoAgora;
    }

    // 🌍 No Singleplayer, roda a MESMA simulação (worldSim.js) do servidor!
    if (!state.isMultiplayer) {
        tickLocalSim(state.dt, agora, passouUmSegundo);
    }

    if (state.isDay && state.worldTime >= (DAY_DURATION - 30) && !state.avisouAnoitecer) {
        hintSystem.show("AVISO: A noite chegará em 30 segundos! Procure fogueiras ou tochas.", "alert");
        state.avisouAnoitecer = true;
    }
    if (!state.isDay && state.worldTime >= (NIGHT_DURATION - 30) && !state.avisouAmanhecer) {
        if (state.isBloodMoon) {
            hintSystem.show("AVISO: A Lua de Sangue está se pondo! O sol nascerá em 30 segundos.", "alert");
        } else {
            hintSystem.show("AVISO: O sol nascerá em 30 segundos!", "alert");
        }
        state.avisouAmanhecer = true;
    }

    updateWeather(
        state.dt, passouUmSegundo, state.dayCount, player, hintSystem, state.isGameStarted, createParticles,
        (val) => { state.screenShake = Math.max(state.screenShake, val); },
        true
    );
    state.isRaining = weatherState.isRaining;
    state.currentWeather = weatherState.current;

    if (state.isRaining && state.isGameStarted && !player.dead) iniciarSomChuva();
    else pararSomChuva();

    const itemNaMao = player.slots[state.activeSlot];
    if (itemNaMao && recipes[itemNaMao.id] && recipes[itemNaMao.id].isPlaceable && !state.inventoryOpen && !state.craftingOpen) {
        state.placingStructure = itemNaMao.id;
    } else {
        state.placingStructure = null;
    }

    // Efeitos visuais/sonoros (queimadura, pavio do bomber, radiação) — igual nos 2 modos
    jaguars.forEach(j => {
        if (j.alive && (j.burning || j.burnTimer > 0) && Math.random() < 0.25) {
            createParticles(j.x, j.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, 0.35);
        }
    });
    for (let i = 0; i < state.wolves.length; i++) {
        const w = state.wolves[i];
        if (w.alive && (w.burning || w.burnTimer > 0) && Math.random() < 0.25) {
            createParticles(w.x, w.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, 0.35);
        }
    }
    state.animals.forEach(a => {
        if (a.alive && !a.isInHole && (a.burning || a.burnTimer > 0) && Math.random() < 0.25) {
            createParticles(a.x, a.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, 0.3);
        }
    });
    state.zombies.forEach(z => {
        if (!z.active) return;
        if (z.burning && Math.random() < 0.25) {
            createParticles(z.x, z.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, 0.3);
        }
        if (z.type === "bomber" && z.fuse !== undefined && z.fuse >= 0) {
            const distSom = Math.hypot(player.x - z.x, player.y - z.y);
            if (distSom <= 900 && (!z._nextFuseTick || agora >= z._nextFuseTick)) {
                const prog = Math.max(0, Math.min(1, 1 - z.fuse / 55));
                tocarSomPavio(prog, 1, z.x, z.y);
                z._nextFuseTick = agora + Math.round(340 - prog * 245);
            }
        }
    });

    if (passouUmSegundo) {
        state.zombies.forEach(z => {
            if (!z.active) return;
            if (z.mutation === "radioactive") {
                createParticles(z.x, z.y, "#76ff03", 4, 0.65);
            } else if (z.type === "fire_boss" || z.mutation === "fire") {
                createParticles(z.x, z.y, "#ff6d00", z.type === "fire_boss" ? 5 : 2, 0.55);
                createParticles(z.x, z.y, "#ffd54f", 2, 0.45);
            } else if (z.mutation === "purple_titan") {
                const formas = ["diamond", "star", "ring"];
                const cores = ["#ad1457", "#c2185b", "#ce93d8", "#ba68c8"];
                for (let k = 0; k < 3; k++) {
                    const ang = Math.random() * Math.PI * 2;
                    const px = z.x + Math.cos(ang) * (z.r * 0.7);
                    const py = z.y + Math.sin(ang) * (z.r * 0.7);
                    createParticles(px, py, cores[Math.floor(Math.random() * cores.length)], 1, 0.35, ang, false, false, formas[k]);
                }
            }
        });
    }

    for (let ti = state.toxicClouds.length - 1; ti >= 0; ti--) {
        const tc = state.toxicClouds[ti];
        tc.life -= 1 * state.dt;
        if (Math.random() < 0.25) {
            createParticles(
                tc.x + (Math.random() - 0.5) * tc.r * 1.4,
                tc.y + (Math.random() - 0.5) * tc.r * 1.4,
                "#76ff03", 1, 0.45
            );
        }
        if (tc.life <= 0) state.toxicClouds.splice(ti, 1);
    }

    for (let ei = state.explosions.length - 1; ei >= 0; ei--) {
        state.explosions[ei].life -= 1 * state.dt;
        if (state.explosions[ei].life <= 0) state.explosions.splice(ei, 1);
    }

    // 🌱 O crescimento real é do mundo (shared/sim/worldSim.js); aqui só avançamos a barrinha visual por segundo.
    if (passouUmSegundo) {
        for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
            const r = state.resources[i];
            if (r.alive && r.type === "plantacao" && !r.ready) {
                const taxaSolo = (r.fertile ? 1.45 : 1.0) * (state.isRaining ? 1.30 : 1.0);
                r.growTimer = Math.min(r.growTime || 55, (r.growTimer || 0) + taxaSolo);
            }
        }
    }

    let moveUp = keys.arrowup;
    let moveLeft = keys.arrowleft;
    let moveDown = keys.s || keys.arrowdown;
    let moveRight = keys.d || keys.arrowright;

    if (state.keyboardLayout === "QWERTY") {
        moveUp = moveUp || keys.w;
        moveLeft = moveLeft || keys.a;
    } else if (state.keyboardLayout === "AZERTY") {
        moveUp = moveUp || keys.z;
        moveLeft = moveLeft || keys.q;
    }

    if (state.gpState) {
        if (state.gpState.moveX < 0) moveLeft = true;
        if (state.gpState.moveX > 0) moveRight = true;
        if (state.gpState.moveY < 0) moveUp = true;
        if (state.gpState.moveY > 0) moveDown = true;
    }

    let vx = 0, vy = 0;
    if (moveUp) vy -= 1;
    if (moveDown) vy += 1;
    if (moveLeft) vx -= 1;
    if (moveRight) vx += 1;

    const preso = Boolean(player.pinnedUntil) && Date.now() < player.pinnedUntil + 1500;
    if (!preso) player.pinnedUntil = 0;
    if (preso) { vx = 0; vy = 0; }

    const inWater = isInRiver(player.x, player.y);
    const isMoving = !preso && (vx !== 0 || vy !== 0 || (isMobile && touchMove.active));
    player.isMoving = isMoving;

    if (inWater && isMoving && Math.random() < 0.22) {
        createParticles(player.x, player.y, "rgba(173, 216, 230, 0.4)", 1, 0.6, null, false, true);
        createParticles(player.x, player.y, "rgba(255, 255, 255, 0.35)", 1, 0.4, null, false, true);
    }

    const isSprinting = isMoving && !player.exhausted && player.stamina > 0 && (
        (!isMobile && (keys.shift || (state.gpState && state.gpState.correr))) ||
        (isMobile && Boolean(state.mobileSprint))
    );
    if (state.isGameStarted && !player.dead) {
        const naNeveAgora = isInColdBiome(player.x, player.y);
        player.biome = naNeveAgora ? "snow" : "forest";

        const itemNoSlot = player.slots[state.activeSlot];
        player.weapon = itemNoSlot ? getWeaponIndexFromKey(itemNoSlot.id) : 0;

        if (!estaOfflineMultiplayer()) {
            if (player.foodCooldown > 0) {
                player.foodCooldown -= 1 * state.dt;
            } else {
                const baseDrain = isSprinting ? 0.0123 : 0.0068; // ~2m15s correndo na barra normal
                const extraFoodMult = player.food > (player.maxFood || 100) ? 1.10 : 1.0; // 2ª barra gasta 10% mais rápido
                player.food -= baseDrain * extraFoodMult * state.dt;
            }
            if (player.food < 0) player.food = 0;

            if (passouUmSegundo) {
                let seAquecendo = false;
                let seAquecendoFraco = false;
                let aquecendoCarvao = false;

                for (let i = state._staticResCount || 0; i < state.resources.length; i++) {
                    const res = state.resources[i];
                    if (!res.alive) continue;
                    if (res.type === "campfire") {
                        const dist = Math.hypot(player.x - res.x, player.y - res.y);
                        if (dist < (naNeveAgora ? 150 : 200)) seAquecendo = true;
                        else if (dist < (naNeveAgora ? 300 : 420)) seAquecendoFraco = true;
                    } else if (res.type === "campfire_coal") {
                        const dist = Math.hypot(player.x - res.x, player.y - res.y);
                        if (dist < 300) aquecendoCarvao = true;
                        else if (dist < 580) seAquecendoFraco = true;
                    }
                }

                const temTochaAtiva = player.slots.some(s => s && s.id === "torch");
                if ((player.weapon === 6 || player.accessory === "torch") && temTochaAtiva) seAquecendo = true;
                if (state.isDay && !state.isRaining && !naNeveAgora) seAquecendo = true;

                if (player.inCabin) {
                    player.temp = Math.min(100, player.temp + (naNeveAgora ? 1.4 : 1.5));
                } else if (aquecendoCarvao) {
                    player.temp = Math.min(100, player.temp + 4.5);
                } else if (seAquecendo) {
                    player.temp = Math.min(100, player.temp + (naNeveAgora ? 1.2 : 3.0));
                } else if (seAquecendoFraco) {
                    player.temp = Math.min(100, Math.max(8, player.temp + (naNeveAgora ? 0.1 : 0.4)));
                } else {
                    let perda = naNeveAgora ? (state.isRaining ? 2.2 : 1.35) : 0.42;
                    if (!naNeveAgora && state.isRaining && state.isDay) perda = 1.05;
                    if (!state.isDay) {
                        const baseNoite = naNeveAgora ? (state.isRaining ? 4.6 : 3.2) : (state.isRaining ? 3.2 : 1.85);
                        const progN = Math.max(0, Math.min(1, (state.worldTime || 0) / (NIGHT_DURATION || 180)));
                        const curvaMadrugada = 0.65 + 0.75 * Math.sin(progN * Math.PI);
                        const perfilMult = state.nightTempProfile === "warm" ? 0.50 : (state.nightTempProfile === "cold" ? 1.40 : 1.0);
                        perda = baseNoite * curvaMadrugada * perfilMult;
                    }
                    const usandoCasaco = player.coat === "winter_coat" && player.slots.some(s => s && s.id === "winter_coat");
                    if (usandoCasaco) perda *= 0.22;
                    player.temp = Math.max(0, player.temp - perda * (!state.isDay ? luaMult("temp") : 1));
                }

                const usandoCasacoSlow = player.coat === "winter_coat" && player.slots.some(s => s && s.id === "winter_coat");
                if (player.temp < 35) {
                    if (usandoCasacoSlow) {
                        player.coldSlow = 0.94;
                    } else if (!state.isDay && state.nightTempProfile === "cold") {
                        player.coldSlow = player.temp < 15 ? 0.75 : 0.81;
                    } else if (!state.isDay && state.nightTempProfile === "warm") {
                        player.coldSlow = 0.93;
                    } else {
                        player.coldSlow = player.temp < 15 ? 0.82 : 0.86;
                    }
                } else {
                    player.coldSlow = 1.0;
                }
                if (player.temp < 30 && !hintSystem.activeAlert) {
                    hintSystem.show("AVISO: Você está com frio! Procure uma fogueira ou use uma tocha.", "alert");
                }
            }

            if (player.food <= 0) {
                player.food = 0;
                player.hp -= 0.075 * state.dt;
                player.lastDamageCause = "🍖 Você morreu de fome!";
            }

            if (player.burnTimer > 0) {
                if (inWater || state.currentWeather === "storm") {
                    player.burnTimer = 0;
                    createParticles(player.x, player.y, "#e0e0e0", 6, 0.8, null, false, true);
                } else {
                    const velocidadeApagar = state.isRaining ? 4.0 : 1.0;
                    player.burnTimer -= velocidadeApagar * state.dt;
                    player.hp -= 0.12 * state.dt;
                    player.lastDamageCause = "🔥 Você morreu queimado!";
                    if (state.isRaining && Math.random() < 0.25) createParticles(player.x, player.y, "#e0e0e0", 2, 0.5);
                    else if (Math.random() < 0.3) createParticles(player.x, player.y, "#ff5722", 2, 0.5);
                }
            }
            if (player.radTimer > 0) {
                player.radTimer -= 1 * state.dt;
                player.radTickTimer -= 1 * state.dt;
                if (Math.random() < 0.25) {
                    createParticles(player.x, player.y, "#76ff03", 1, 0.55);
                }
                if (player.radTickTimer <= 0) {
                    player.hp -= 2.5;
                    player.radTickTimer = 90;
                    player.lastDamageCause = "☢️ Você morreu envenenado por radiação!";
                    createParticles(player.x, player.y, "#76ff03", 6, 0.85);
                    tocarSom(SONS.radiacao_tick);
                    state._playedHitSfxThisFrame = true;
                }
            }
            if (player.temp <= 0) {
                player.temp = 0;
                let danoFrio = 0.025;
                if (!state.isDay) {
                    if (state.nightTempProfile === "cold") danoFrio = 0.045;
                    else if (state.nightTempProfile === "warm") danoFrio = 0.014;
                }
                if (player.coat === "winter_coat" && player.slots.some(s => s && s.id === "winter_coat")) danoFrio *= 0.35;
                player.hp -= danoFrio * state.dt;
                if (passouUmSegundo && !hintSystem.activeAlert) {
                    hintSystem.show("PERIGO: Você está congelando! Aproxime-se de uma fogueira ou equipe uma tocha!", "alert");
                }
                player.lastDamageCause = "🥶 Você morreu congelado!";
            }

            if (player.food > player.maxFood * 0.75 && player.hp < player.maxHp) {
                const regenMult = player.food > (player.maxFood || 100) ? 1.05 : 1.0; // +5% regen na 2ª barra
                player.hp = Math.min(player.maxHp, player.hp + 0.04 * regenMult * state.dt);
            }

            if (player.food <= 0 && !hintSystem.activeAlert) {
                hintSystem.show("PERIGO: Você está morrendo de fome!", "alert");
            } else if (player.food < 25 && !hintSystem.activeAlert) {
                hintSystem.show("AVISO: Você está ficando com fome. Procure alimento.", "alert");
            }

            if (player.hp > 0 && player.hp <= player.maxHp * 0.20) {
                if (agora - state.ultimoBatimento >= 2000) {
                    state.flashSangue = 0.45;
                    state.ultimoBatimento = agora;
                }
            }

            if (state.flashSangue > 0) {
                state.flashSangue -= 0.01 * state.dt;
                if (state.flashSangue < 0) state.flashSangue = 0;
            }

            if (player.hp <= 0 && !player.dead) {
                devolverItemArrastado();
                if (state.activeChest) {
                    if (state.activeChest.id && state.isMultiplayer) enviarFecharBau(state.activeChest.id);
                    state.activeChest = null;
                }
                state.inventoryOpen = false;
                state.craftingOpen = false;

                player.hp = 0;
                player.dead = true;
                player.pinnedUntil = 0;
                player.pinnedBy = null;
                state.flashSangue = 0;
                criarLapideAoMorrer();

                let recorde = Number(localStorage.getItem("zumi_record_dias")) || 1;
                if (state.dayCount > recorde) {
                    localStorage.setItem("zumi_record_dias", state.dayCount);
                    recorde = state.dayCount;
                }
                const causeEl = document.getElementById("deathCause");
                if (causeEl) causeEl.textContent = player.lastDamageCause || "💀 Você não resistiu aos perigos da floresta!";
                
                document.getElementById("deathMsg").innerHTML = `Você sobreviveu por ${state.dayCount} dias!<br>Seu Recorde: ${recorde} dias.`;
                prepararTelaDeMorte();
                document.getElementById("gameOver").style.display = "flex";
                avisarMorteServidor();
            }
        }

        if (player.stamina <= 0) { player.stamina = 0; player.exhausted = true; }
        if (player.exhausted && player.stamina >= player.maxStamina - 0.1) { player.stamina = player.maxStamina; player.exhausted = false; }
        if (isSprinting) player.stamina -= 0.8 * state.dt;
        else if (player.stamina < player.maxStamina) player.stamina = Math.min(player.stamina + 0.4 * state.dt, player.maxStamina);

        let moveSpeed = (isSprinting && !player.exhausted && isMoving) ? player.speed * 1.8 : player.speed;
        moveSpeed *= player.speedMultiplier;
        moveSpeed *= (player.coldSlow || 1.0);
        if (inWater) moveSpeed /= 2;

        if (vx !== 0 || vy !== 0) {
            const dist = Math.hypot(vx, vy);
            vx /= dist; vy /= dist;
            player.x += vx * moveSpeed * state.dt;
            player.y += vy * moveSpeed * state.dt;
        }

        if (isMobile && touchMove.active && !preso) {
            const len = Math.hypot(touchMove.dx, touchMove.dy) || 1;
            const nx = touchMove.dx / len;
            const ny = touchMove.dy / len;
            const speedFactor = Math.min(len / joystick.radius, 1);
            player.x += nx * moveSpeed * speedFactor * state.dt;
            player.y += ny * moveSpeed * speedFactor * state.dt;
        }

        if (player.knockVX || player.knockVY) {
            player.x += player.knockVX * state.dt;
            player.y += player.knockVY * state.dt;
            const atrito = Math.pow(0.82, state.dt);
            player.knockVX *= atrito;
            player.knockVY *= atrito;
            if (Math.hypot(player.knockVX, player.knockVY) < 0.2) { player.knockVX = 0; player.knockVY = 0; }
        }

        player.x = Math.max(player.r, Math.min(MAP - player.r, player.x));
        player.y = Math.max(player.r, Math.min(MAP - player.r, player.y));

        atualizarSomPassos(
            isMoving && !state.inventoryOpen && !state.craftingOpen,
            inWater,
            isSprinting,
            isInSand(player.x, player.y),
            state.dt,
            player.inCabin,
            estaNoBiomaFrio()
        );

        let distFogueiraPerto = Infinity, dxFogueira = 0;
        for (let fi = state._staticResCount || 0; fi < state.resources.length; fi++) {
            const rf = state.resources[fi];
            if (rf.alive && (rf.type === "campfire" || rf.type === "campfire_coal")) {
                const df = Math.hypot(player.x - rf.x, player.y - rf.y);
                if (df < distFogueiraPerto) {
                    distFogueiraPerto = df;
                    dxFogueira = rf.x - player.x;
                }
            }
        }
        atualizarSomFogueira(true, distFogueiraPerto, dxFogueira);
        const agua = aguaMaisPerto(player.x, player.y);
        atualizarSomRio(true, agua.dist, agua.dx);
    }

    const nearbyStuff = SpatialGrid.getNearby(player.x, player.y);
    nearbyStuff.forEach(res => {
        if (!res.alive) return;
        if (res.type === "stick" || res.type === "feather") return;
        if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) return;
        if (res.type === "gate_wood" && podeAtravessarPortao(res)) {
            const aberto = Math.hypot(player.x - res.x, player.y - res.y) < 80;
            if (res._wasOpen !== undefined && res._wasOpen !== aberto) {
                tocarSom(SONS.portao, { x: res.x, y: res.y });
            }
            res._wasOpen = aberto;
            return;
        }

        const escFaseC = res.stage === 0 ? 0.62 : (res.stage === 1 ? 0.82 : 1);
        const dx = player.x - res.x;
        const dy = player.y - (res.type === "palm" ? res.y + 10 * escFaseC : res.y);
        const dist = Math.hypot(dx, dy);
        const colRadius = ((res.type === "palm") ? 20 : (res.r || 20)) * ((res.type === "tree" || res.type === "palm") ? escFaseC : 1);

        if (dist < player.r + colRadius) {
            const angle = Math.atan2(dy, dx);
            const overlap = (player.r + colRadius) - dist;
            player.x += Math.cos(angle) * overlap;
            player.y += Math.sin(angle) * overlap;
        }
    });

    Object.keys(otherPlayers).forEach(id => {
        const op = otherPlayers[id];
        if (!op || op.dead) return;
        const dx = player.x - op.x;
        const dy = player.y - op.y;
        const dist = Math.hypot(dx, dy);
        const minDist = player.r + 20;
        if (dist < minDist && dist > 0) {
            const angleCol = Math.atan2(dy, dx);
            const overlap = minDist - dist;
            player.x += Math.cos(angleCol) * overlap;
            player.y += Math.sin(angleCol) * overlap;
        }
    });

    for (let fi = state._staticResCount || 0; fi < state.resources.length; fi++) {
        const fog = state.resources[fi];
        if (!fog.alive || (fog.type !== "campfire" && fog.type !== "campfire_coal")) continue;
        const pertoFog = SpatialGrid.getNearby(fog.x, fog.y);
        for (let oi = 0; oi < pertoFog.length; oi++) {
            const obj = pertoFog[oi];
            if (fog === obj || !obj.alive || obj.type === "stick" || obj.type === "feather" || ESTRUTURAS_ATRAVESSAVEIS.includes(obj.type)) continue;
            const dx = fog.x - obj.x, dy = fog.y - obj.y;
            const dist = Math.hypot(dx, dy);
            const minDist = fog.r + (obj.r || 20);
            if (dist < minDist && dist > 0) {
                const angle = Math.atan2(dy, dx);
                const overlap = minDist - dist;
                fog.x += Math.cos(angle) * overlap;
                fog.y += Math.sin(angle) * overlap;
            }
        }
    }

    state.animals.forEach(ani => {
        if (!ani.alive || ani.isInHole) return;
        const dx = player.x - ani.x, dy = player.y - ani.y;
        const dist = Math.hypot(dx, dy);
        if (dist < player.r + ani.r) {
            const angle = Math.atan2(dy, dx);
            const overlap = (player.r + ani.r) - dist;
            player.x += Math.cos(angle) * overlap;
            player.y += Math.sin(angle) * overlap;
        }
    });
    rabbitHoles.forEach(h => {
        if (!h.occupied) return; // Toca vazia é atravessável; ocupada bloqueia passagem
        const dx = player.x - h.x;
        const dy = player.y - h.y;
        const dist = Math.hypot(dx, dy);
        const minDist = player.r + (h.r || 18);
        if (dist < minDist && dist > 0) {
            const angle = Math.atan2(dy, dx);
            const overlap = minDist - dist;
            player.x += Math.cos(angle) * overlap;
            player.y += Math.sin(angle) * overlap;
        }
    });
    birds.forEach(b => {
        if (!b.active || !b.resting) return;
        const dist = Math.hypot(player.x - b.x, player.y - b.y);
        const minDist = player.r + b.r;
        if (dist < minDist) {
            const angle = Math.atan2(player.y - b.y, player.x - b.x);
            const overlap = minDist - dist;
            player.x += Math.cos(angle) * overlap;
            player.y += Math.sin(angle) * overlap;
        }
    });

    jaguars.forEach(j => {
        if (!j.alive) return;
        const dx = player.x - j.x;
        const dy = player.y - j.y;
        const dist = Math.hypot(dx, dy);
        const minDist = player.r + (j.r || 25);
        if (dist < minDist && dist > 0) {
            const ang = Math.atan2(dy, dx);
            player.x += Math.cos(ang) * (minDist - dist);
            player.y += Math.sin(ang) * (minDist - dist);
        }
    });
    for (let wi = 0; wi < state.wolves.length; wi++) {
        const w = state.wolves[wi];
        if (!w.alive) continue;
        const dx = player.x - w.x, dy = player.y - w.y;
        const minDist = player.r + (w.r || 20);
        if (Math.abs(dx) < minDist && Math.abs(dy) < minDist) {
            const dist = Math.hypot(dx, dy);
            if (dist < minDist && dist > 0) {
                const ang = Math.atan2(dy, dx);
                player.x += Math.cos(ang) * (minDist - dist);
                player.y += Math.sin(ang) * (minDist - dist);
            }
        }
    }

    state.zombies.forEach(z => {
        if (!z.active) return;
        const dx = player.x - z.x;
        const dy = player.y - z.y;
        const dist = Math.hypot(dx, dy);
        const minDist = player.r + (z.r || 22);
        if (dist < minDist && dist > 0) {
            const ang = Math.atan2(dy, dx);
            player.x += Math.cos(ang) * (minDist - dist);
            player.y += Math.sin(ang) * (minDist - dist);
        }
    });

    const offlineNet = estaOfflineMultiplayer();
    if (!offlineNet) {
        SpatialGrid.getNearby(player.x, player.y).forEach(res => {
            if (!res.alive) return;
            if (res.type === "stick" && Math.hypot(player.x - res.x, player.y - res.y) < player.r + res.r) {
                if (adicionarAoInventario("sticks", 1, true)) {
                    res.alive = false;
                    if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                    res.respawnTimer = 0;
                    createParticles(res.x, res.y, "#8b5a2b", 4, 0.5);
                }
            } else if (res.type === "dropped_item" && res.item && Math.hypot(player.x - res.x, player.y - res.y) < player.r + 22) {
                if (res.pickupWaitUntil && agora < res.pickupWaitUntil) return;
                if (res._collectingUntil && agora < res._collectingUntil) return;
                const maxTake = espacoDisponivelPara(res.item.id);
                if (maxTake > 0) {
                    res._collectingUntil = agora + 1400;
                    enviarEvento("collect-drop", { id: res.id, maxTake });
                }
            }
        });
    }

    if (state.gpState && Math.hypot(state.gpState.aimX, state.gpState.aimY) > 0.15) {
        player.angle = Math.atan2(state.gpState.aimY, state.gpState.aimX);
    } else if (state.gpState && Math.hypot(state.gpState.moveX, state.gpState.moveY) > 0.15) {
        player.angle = Math.atan2(state.gpState.moveY, state.gpState.moveX);
    } else if (isMobile) {
        if (touchAim.active && Math.hypot(touchAim.dx, touchAim.dy) > 5) {
            player.angle = Math.atan2(touchAim.dy, touchAim.dx);
        }
    } else {
        const screenPlayerX = player.x - camX();
        const screenPlayerY = player.y - camY();
        player.angle = Math.atan2(mouse.y - screenPlayerY, mouse.x - screenPlayerX);
    }

    const presoPelaOnca = Boolean(player.pinnedUntil) && Date.now() < player.pinnedUntil + 1500;
    const tentandoAtacarBruto = (!isMobile && mouse.down) || (isMobile && state.touchAttack) || (state.gpState && state.gpState.atacar && !state.inventoryOpen && !state.craftingOpen);

    // 🐆 Presa pela onça: cada "aperto" novo (ataque ou movimento) é um tranco que encurta a prisão
    if (presoPelaOnca) {
        const apertando = Boolean(tentandoAtacarBruto || isMoving);
        if (apertando && !state._apertouPreso && agora - (state._ultimoDebater || 0) > 90) {
            state._ultimoDebater = agora;
            enviarEvento("struggle", {});
            createParticles(player.x, player.y, "#ffffff", 3, 1.2);
            state.screenShake = Math.max(state.screenShake, 3);
        }
        state._apertouPreso = apertando;
        player.attacking = false;
        player.bowCharge = 0;
    } else {
        state._apertouPreso = false;
    }
    const uiBloqueandoAtaque = state.craftingOpen || state.inventoryOpen || state.chatOpen || claAbertoGP;
    const tentandoAtacar = tentandoAtacarBruto && !presoPelaOnca && !uiBloqueandoAtaque;

    const totalFlechas = contarFlechas();
    if (offlineNet) {
        player.bowCharge = 0;
        player._bowStage = 0;
        if (tentandoAtacar && !player.attacking && player.atkTimer <= 0) {
            player.atkTimer = 25;
            tocarSom(SONS.erro);
            if (!hintSystem.activeAlert) hintSystem.show("⚠️ Sem conexão! Mineração e ataques pausados até reconectar.", "alert");
        }
    } else if (player.weapon === 8 && !player.dead && !uiBloqueandoAtaque) {
        if (tentandoAtacar && totalFlechas > 0 && !player.attacking) {
            player.bowCharge = Math.min(1.0, (player.bowCharge || 0) + 0.03 * state.dt);
            if (player.bowCharge >= 0.12 && (player._bowStage || 0) < 1) {
                player._bowStage = 1;
                tocarSom(SONS.arco_esticar);
            } else if (player.bowCharge >= 0.55 && player._bowStage < 2) {
                player._bowStage = 2;
                tocarSom(SONS.arco_esticar);
            }
        } else if (!tentandoAtacar && player.bowCharge > 0) {
            shootArrowCharged(player.bowCharge);
            player.attacking = true;
            player.atkTimer = weapons[8].speed;
            player.bowCharge = 0;
            player._bowStage = 0;
        } else {
            player.bowCharge = 0;
            player._bowStage = 0;
        }
    } else if (player.bowCharge > 0) {
        player.bowCharge = 0;
        player._bowStage = 0;
    }

    if (!offlineNet && tentandoAtacar && !player.attacking && player.atkTimer <= 0) {
        const w = weapons[player.weapon];

        if (w.style !== "bow" && w.style !== "fishing_rod") {
            player.attacking = true;
            player.atkTimer = w.speed;
            player.attackProgress = 1;
            tocarSom(SONS.swing);

            const hx = player.x + Math.cos(player.angle) * w.range;
            const hy = player.y + Math.sin(player.angle) * w.range;

            const checarArbustoGolpe = (b) => {
                if (b.dead) return false;
                const maxReach = b.r + 25;
                if (Math.abs(hx - b.x) >= maxReach || Math.abs(hy - b.y) >= maxReach) return false;
                if (Math.hypot(hx - b.x, hy - b.y) >= maxReach) return false;

                if (w.style === "torch") {
                    if (state.isRaining) {
                        tocarSom(SONS.erro);
                        if (!hintSystem.activeAlert) hintSystem.show("🌧️ A chuva impede de queimar arbustos!", "alert");
                        return true;
                    }
                    if (!b.burning && b._bushIdx !== undefined) {
                        enviarEvento("ignite-bush", { bushIdx: b._bushIdx });
                        return true;
                    }
                    return false;
                }
                if (!b.hasFruit || b.burning) return false;

                b.hasFruit = false;
                let fruitId = "apple";
                if (b.variant === "grape") fruitId = "grape";
                if (b.variant === "pepper") fruitId = "pepper";

                const coletado = adicionarAoInventario(fruitId, 1);
                if (coletado) {
                    if (b._bushIdx !== undefined) enviarArbustoColhido(b._bushIdx);
                    tocarSom(SONS.fruta);
                    createParticles(hx, hy, b.fruitColor || "#ff4d4d", 8, 1, null, true);
                } else {
                    b.hasFruit = true;
                    tocarSom(SONS.erro);
                    hintSystem.show("INVENTÁRIO CHEIO!", "alert");
                }
                return true;
            };

            if (state.bushGrid && state.bushGrid.size > 0) {
                const bx0 = Math.floor((hx - 70) / 500), bx1 = Math.floor((hx + 70) / 500);
                const by0 = Math.floor((hy - 70) / 500), by1 = Math.floor((hy + 70) / 500);
                let acertouArbusto = false;
                for (let cx = bx0; cx <= bx1 && !acertouArbusto; cx++) {
                    for (let cy = by0; cy <= by1 && !acertouArbusto; cy++) {
                        const cell = state.bushGrid.get(`${cx},${cy}`);
                        if (!cell) continue;
                        for (let k = 0; k < cell.length; k++) {
                            if (checarArbustoGolpe(cell[k])) { acertouArbusto = true; break; }
                        }
                    }
                }
            } else {
                for (let i = 0; i < bushes.length; i++) {
                    if (checarArbustoGolpe(bushes[i])) break;
                }
            }

            const recursosPertoDoGolpe = SpatialGrid.getNearby(hx, hy);
            for (let i = 0; i < recursosPertoDoGolpe.length; i++) {
                const res = recursosPertoDoGolpe[i];
                if (!res.alive) continue;
                const reach = (res.r || 20) + 15;
                if (Math.abs(hx - res.x) > reach || Math.abs(hy - res.y) > reach) continue;
                if (Math.hypot(hx - res.x, hy - res.y) > reach) continue;

                if (res.type === "tree" || res.type === "palm") {
                    if (w.style === "axe" || w.style === "hand") {
                        res.hp -= w.damage;
                        tocarSom(SONS.madeira);
                        createParticles(hx, hy, res.type === "tree" ? "#6d4c41" : "#27ae60", 6, 1.0, player.angle);

                        if (res.hp <= 0) {
                            tocarSom(SONS.arvoreCaiu, { x: res.x, y: res.y });
                            if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                            res.alive = false;
                            res.respawnTimer = 0;
                            state.screenShake = Math.max(state.screenShake, 11);

                            const faseR = res.stage ?? 2;
                            if (res.type === "tree") {
                                const ehPinheiro = (res.yield || 1) >= 3;
                                const madeiraGanha = faseR === 0 ? (ehPinheiro ? 2 : 1) : (faseR === 1 ? (ehPinheiro ? 3 : 2) : (ehPinheiro ? 4 : 2));
                                const gravetoGanho = faseR === 2 ? 2 : (faseR === 1 && !ehPinheiro && Math.random() < 0.5 ? 2 : 1);
                                adicionarAoInventario("wood", madeiraGanha);
                                adicionarAoInventario("sticks", gravetoGanho);
                            } else {
                                const madPalma = faseR === 2 ? 2 : 1;
                                adicionarAoInventario("wood", madPalma);
                                adicionarAoInventario("sticks", 1);
                                if (faseR >= 1) {
                                    adicionarAoInventario("coconut", 1);
                                    createParticles(res.x, res.y, "#ffffff", 8, 1.2, player.angle);
                                }
                            }
                        } else if (res._mapIdx !== undefined) {
                            enviarRecursoDanificado(res._mapIdx, res.hp);
                        }
                    } else if (w.style === "torch" && !res.burning && res._mapIdx !== undefined) {
                        enviarEvento("ignite-tree", { mapIdx: res._mapIdx });
                        tocarSom(SONS.tocha_equipar, { x: res.x, y: res.y });
                    }
                } else if (res.type === "stone" || res.type === "coal" || res.type === "iron" || res.type === "gold" || res.type === "diamond") {
                    if (w.style === "pickaxe") {
                        if (res.type === "diamond" && player.weapon !== 16 && player.weapon !== 23) {
                            feedbackFerramentaFraca(
                                hx, hy,
                                "Você precisa de uma picareta de ferro para minerar diamante!",
                                "#00e5ff"
                            );
                        } else if (player.weapon === 2 && (res.type === "gold" || res.type === "iron")) {
                            feedbackFerramentaFraca(
                                hx, hy,
                                res.type === "gold" ? "Você precisa de uma picareta de pedra para minerar ouro!" : "Você precisa de uma picareta de pedra para minerar ferro!",
                                res.type === "gold" ? "#FFD700" : "#cfd8dc"
                            );
                        } else {
                            res.hp -= w.damage;
                            tocarSom(SONS.picareta, { material: res.type });
                            const corPart = res.type === "diamond" ? "#00e5ff"
                                : (res.type === "gold" ? "#FFD700"
                                : (res.type === "coal" ? "#2c3138"
                                : (res.type === "iron" ? "#cfd8dc" : "#7f8c8d")));
                            createParticles(hx, hy, corPart, 8, 1.0, player.angle);

                            if (res.hp <= 0) {
                                tocarSom(SONS.pedraQuebra, { x: res.x, y: res.y });
                                if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                                res.alive = false;
                                res.respawnTimer = 0;
                                state.screenShake = Math.max(state.screenShake, res.type === "diamond" ? 17 : 14);
                                const faseMin = res.stage ?? 2;
                                const qtdMinerio = res.type === "diamond"
                                    ? (faseMin < 2 ? 1 : (Math.random() < 0.45 ? 2 : 1))
                                    : (faseMin < 2 ? 1 : 2);
                                if (res.type === "diamond") {
                                    adicionarAoInventario("diamond", qtdMinerio);
                                    tocarSom(SONS.item_raro);
                                }
                                if (res.type === "coal") adicionarAoInventario("coal", qtdMinerio);
                                if (res.type === "gold") adicionarAoInventario("gold", qtdMinerio);
                                if (res.type === "iron") adicionarAoInventario("iron", qtdMinerio);
                                if (res.type === "stone") adicionarAoInventario("stone", qtdMinerio);
                                if (res.ref) res.ref.active = false;
                            } else if (res._mapIdx !== undefined) {
                                enviarRecursoDanificado(res._mapIdx, res.hp);
                            }
                        }
                    } else if (res.type === "iron" || res.type === "gold" || res.type === "diamond") {
                        feedbackFerramentaFraca(
                            hx, hy,
                            res.type === "diamond" ? "Use uma picareta de ferro para minerar diamante!"
                                : (res.type === "gold" ? "Use uma picareta para minerar ouro!" : "Use uma picareta para minerar ferro!"),
                            res.type === "diamond" ? "#00e5ff" : (res.type === "gold" ? "#FFD700" : "#cfd8dc")
                        );
                    }
                } else if (["wall_wood", "gate_wood", "campfire", "campfire_coal", "chest", "cabin", "bed", "base_marker"].includes(res.type)) {
                    if (w.style === "hammer") {
                        const maxHp = res.maxHp || 400;
                        if (res.hp < maxHp) {
                            res.hp = Math.min(maxHp, res.hp + (w.repairAmount || 45));
                            tocarMarteloReparo(res.x, res.y);
                            createParticles(hx, hy, "#2ecc71", 6, 1.0, player.angle);
                            createParticles(hx, hy, "#f1c40f", 4, 0.8, player.angle);
                            if (res.id) enviarDanoEstrutura(res.id, res.hp);
                        } else {
                            tocarSom(SONS.selecionar);
                        }
                    } else {
                        res.hp -= w.damage;
                        createParticles(hx, hy, (res.type === "campfire" || res.type === "campfire_coal") ? "#e67e22" : "#8d6e63", 5, 1.0, player.angle);
                        if (res.hp <= 0) destruirEstrutura(res);
                        else if (res.id) enviarDanoEstrutura(res.id, res.hp);
                    }
                }
            }

            const comTochaNaMao = (w.style === "torch");
            const aplicarDanoEnt = (kind, id, dano, burn = false) => {
                if (state.isMultiplayer) enviarDanoEntidade(kind, id, dano, burn);
                else localSimHitEntity(kind, id, dano, burn);
            };

            state.zombies.forEach(z => {
                if (!z.active) return;
                if (Math.hypot(hx - z.x, hy - z.y) < z.r + 15) {
                    const dano = w.damage * luaMult("dano");
                    tocarSom(SONS.acerto, { x: z.x, y: z.y });
                    createParticles(hx, hy, "#6aff6a", 6, 1.0, player.angle, true);
                    if (comTochaNaMao) createParticles(z.x, z.y, "#ff5722", 6, 1.1);
                    aplicarDanoEnt("zombie", z.id, dano, comTochaNaMao);
                }
            });

            jaguars.forEach(j => {
                if (!j.alive) return;
                if (Math.hypot(hx - j.x, hy - j.y) < j.r + 15) {
                    tocarSom(SONS.acerto, { x: j.x, y: j.y });
                    createParticles(hx, hy, "#d3a625", 6, 1.0, player.angle, true);
                    if (comTochaNaMao) createParticles(j.x, j.y, "#ff5722", 6, 1.1);
                    aplicarDanoEnt("jaguar", j.id, w.damage, comTochaNaMao);
                }
            });
            for (let wi = 0; wi < state.wolves.length; wi++) {
                const lw = state.wolves[wi];
                if (!lw.alive) continue;
                if (Math.hypot(hx - lw.x, hy - lw.y) < lw.r + 15) {
                    tocarSom(SONS.acerto, { x: lw.x, y: lw.y });
                    createParticles(hx, hy, "#90a4ae", 6, 1.0, player.angle, true);
                    if (comTochaNaMao) createParticles(lw.x, lw.y, "#ff5722", 6, 1.1);
                    aplicarDanoEnt("wolf", lw.id, w.damage, comTochaNaMao);
                }
            }

            birds.forEach(b => {
                if (!b.active) return;
                if (Math.hypot(hx - b.x, hy - b.y) < (b.r || 10) + 18) {
                    tocarSom(SONS.acerto, { x: b.x, y: b.y });
                    createParticles(hx, hy, "#ff0000", 8, 1.0, player.angle, true);
                    aplicarDanoEnt("bird", b.id, w.damage, comTochaNaMao);
                }
            });

            state.animals.forEach(ani => {
                if (!ani.alive) return;
                if (Math.hypot(hx - ani.x, hy - ani.y) < ani.r + 15) {
                    tocarSom(SONS.acerto, { x: ani.x, y: ani.y });
                    createParticles(hx, hy, "#fce4ec", 6, 1.0, player.angle, true);
                    if (comTochaNaMao) createParticles(ani.x, ani.y, "#ff5722", 5, 1.0);
                    aplicarDanoEnt("animal", ani.id, w.damage, comTochaNaMao);
                }
            });

            if (w.style !== "hoe" && w.style !== "hammer") {
                fishes.forEach(f => {
                    if (!f.alive || f.presoNoAnzol) return;
                    if (Math.hypot(hx - f.x, hy - f.y) < (f.r || 13) + 18) {
                        tocarSom(SONS.agua_anzol, { x: f.x, y: f.y });
                        createParticles(f.x, f.y, "#4fc3f7", 6, 0.9, player.angle, false, true);
                        aplicarDanoEnt("fish", f.id, w.damage, false);
                    }
                });
            }

            rabbitHoles.forEach(h => {
                if (Math.hypot(hx - h.x, hy - h.y) < (h.r || 18) + 16) {
                    h._hitUntil = agora + 5000;
                    tocarSom(SONS.plantar);
                    createParticles(hx, hy, "#6d4c41", 6, 0.9, player.angle);
                    aplicarDanoEnt("hole", h.id, w.damage);
                }
            });
            birdNests.forEach(n => {
                if (Math.hypot(hx - n.x, hy - n.y) < (n.r || 16) + 14) {
                    tocarSom(SONS.madeira);
                    createParticles(hx, hy, "#8d6e63", 5, 0.8, player.angle);
                    aplicarDanoEnt("nest", n.id, w.damage);
                }
            });
            Object.keys(otherPlayers).forEach(id => {
                const op = otherPlayers[id];
                if (op.clanId && player.clanId && op.clanId === player.clanId) return;
                const distHit = Math.hypot(hx - op.x, hy - op.y);
                if (distHit < 40) {
                    causarDanoPvP(id, w.damage, comTochaNaMao);
                    tocarSom(SONS.acerto, { x: op.x, y: op.y });
                    createParticles(hx, hy, "#ff4d4d", 6, 1.0, player.angle, true);
                    if (comTochaNaMao) createParticles(op.x, op.y, "#ff5722", 6, 1.1);
                }
            });

            if (w.style === "torch") {
                const inicioDin = state._staticResCount || 0;
                for (let i = inicioDin; i < state.resources.length; i++) {
                    const res = state.resources[i];
                    if (res.alive && res.type === "plantacao" && !res.burning && Math.hypot(hx - res.x, hy - res.y) < res.r + 22) {
                        enviarEvento("ignite-plantation", { id: res.id });
                        break;
                    }
                }
            }

            if (w.style === "hoe" || w.style === "hand") {
                // 🌱 plantar (enxada) e colher (enxada ou mão) no arbusto frutífero persistente
                let plantacaoAlvo = null;
                const inicioDin = state._staticResCount || 0;
                for (let i = inicioDin; i < state.resources.length; i++) {
                    const res = state.resources[i];
                    if (res.alive && res.type === "plantacao" && res.ready && !res.burning && Math.hypot(hx - res.x, hy - res.y) < res.r + 18) {
                        plantacaoAlvo = res;
                        break;
                    }
                }

                if (plantacaoAlvo) {
                    enviarEvento("harvest-plantation", { id: plantacaoAlvo.id });
                } else if (w.style === "hoe") {
                    let slotSemente = -1;
                    const sementesAceitas = ["apple", "grape", "pepper"];
                    for (let i = 0; i < player.slots.length; i++) {
                        const s = player.slots[i];
                        if (s && sementesAceitas.includes(s.id)) { slotSemente = i; break; }
                    }
                    let temObstaculo = SpatialGrid.getNearby(hx, hy).some(res => res.alive && Math.hypot(hx - res.x, hy - res.y) < (res.r || 20) + 15);
                    if (!temObstaculo) {
                        for (let i = inicioDin; i < state.resources.length; i++) {
                            const res = state.resources[i];
                            if (res.alive && res.type === "plantacao" && Math.hypot(hx - res.x, hy - res.y) < (res.r || 20) + 15) {
                                temObstaculo = true;
                                break;
                            }
                        }
                    }
                    if (!temObstaculo) {
                        if (state.bushGrid && state.bushGrid.size > 0) {
                            const cx0 = Math.floor((hx - 60) / 500), cx1 = Math.floor((hx + 60) / 500);
                            const cy0 = Math.floor((hy - 60) / 500), cy1 = Math.floor((hy + 60) / 500);
                            for (let cx = cx0; cx <= cx1 && !temObstaculo; cx++) {
                                for (let cy = cy0; cy <= cy1 && !temObstaculo; cy++) {
                                    const cell = state.bushGrid.get(`${cx},${cy}`);
                                    if (cell && cell.some(b => !b.dead && Math.hypot(hx - b.x, hy - b.y) < (b.r || 20) + 15)) temObstaculo = true;
                                }
                            }
                        } else if (bushes.some(b => !b.dead && Math.hypot(hx - b.x, hy - b.y) < (b.r || 20) + 15)) {
                            temObstaculo = true;
                        }
                    }
                    const naAgua = isInRiver(hx, hy);
                    const naAreia = isInSand(hx, hy);
                    const naNeve = isInColdBiome(hx, hy);

                    if (naAreia || naNeve) {
                        tocarSom(SONS.erro);
                        hintSystem.show(naNeve ? "NÃO DÁ PARA PLANTAR NA NEVE!" : "NÃO DÁ PARA PLANTAR NA AREIA!", "alert");
                    } else if (slotSemente !== -1 && !temObstaculo && !naAgua) {
                        const item = player.slots[slotSemente];
                        const fruitId = item.id;
                        item.count--;
                        if (item.count <= 0) player.slots[slotSemente] = null;
                        createParticles(hx, hy, "#8d6e63", 6, 0.8, player.angle);
                        tocarSom(SONS.plantar);
                        enviarEvento("plant-seed", { x: hx, y: hy, fruitId });
                    } else if (!temObstaculo && !naAgua && slotSemente === -1) {
                        tocarSom(SONS.erro);
                        hintSystem.show("PRECISA DE UMA FRUTA NA MOCHILA PRA PLANTAR!", "alert");
                    }
                }
            }
        }
    }

    if (state.screenShake > 0) {
        state.screenShake -= 0.4 * state.dt;
        if (state.screenShake < 0) state.screenShake = 0;
    }

    if (player.atkTimer > 0) {
        if (player.weapon === 7 && state.isFishing) {
            player.atkTimer = Math.max(player.atkTimer, 60);
        } else {
            player.atkTimer -= 1 * state.dt;
            if (player.atkTimer <= 0) { player.atkTimer = 0; player.attacking = false; }
        }
    }

    if (player.attackProgress > 0) {
        player.attackProgress -= 0.06 * state.dt;
        if (player.attackProgress < 0) player.attackProgress = 0;
    }

    updateParticles(state.dt);

    for (let i = arrows.length - 1; i >= 0; i--) {
        const a = arrows[i];
        a.x += a.vx * state.dt;
        a.y += a.vy * state.dt;
        a.dist += Math.hypot(a.vx, a.vy) * state.dt;

        if (a.dist > a.maxDist) a.active = false;
        if (a.active) flechaBateuEmObstaculo(a);

        const checarAlvos = (lista, ehBichoVivo, tipo) => {
            for (let j = 0; j < lista.length; j++) {
                if (!a.active) break;
                const obj = lista[j];
                const estaAtivo = ehBichoVivo ? obj.alive : obj.active;
                if (!estaAtivo) continue;

                const dx = a.x - obj.x, dy = a.y - obj.y;
                const raioAcerto = (obj.r || 20) + 10;
                if (dx * dx + dy * dy < raioAcerto * raioAcerto) {
                    a.active = false;
                    createParticles(obj.x, obj.y, "#ff0000", 5);
                    tocarSomFlechaAcerto("carne", obj.x, obj.y);
                    if (a.isRemote) return;

                    const dano = (a.damage || 25) * (tipo === "zombie" ? luaMult("dano") : 1);
                    if (state.isMultiplayer) {
                        enviarDanoEntidade(tipo, obj.id, dano);
                    } else {
                        localSimHitEntity(tipo, obj.id, dano);
                    }
                }
            }
        };

        checarAlvos(state.zombies, false, "zombie");
        checarAlvos(state.wolves, true, "wolf");
        checarAlvos(jaguars, true, "jaguar");
        checarAlvos(state.animals, true, "animal");
        checarAlvos(birds, false, "bird");
        checarAlvos(fishes, true, "fish");

        if (!a.isRemote && a.active) {
            Object.keys(otherPlayers).forEach(id => {
                if (!a.active) return;
                const op = otherPlayers[id];
                if (op.dead) return;
                if (op.clanId && player.clanId && op.clanId === player.clanId) return;
                if (Math.hypot(a.x - op.x, a.y - op.y) < 30) {
                    causarDanoPvP(id, a.damage || 25);
                    a.active = false;
                    createParticles(op.x, op.y, "#ff4d4d", 6, 1.0, a.angle, true);
                    tocarSomFlechaAcerto("carne", op.x, op.y);
                }
            });
        }

        if (!a.active) arrows.splice(i, 1);
    }

    for (let i = zombieSpits.length - 1; i >= 0; i--) {
        const s = zombieSpits[i];
        s.x += s.vx * state.dt;
        s.y += s.vy * state.dt;
        if (s.isRadioactive && Math.random() < 0.7) {
            createParticles(s.x, s.y, "#76ff03", 1, 0.4);
        }
        if (s.isFire && Math.random() < 0.6) {
            createParticles(s.x, s.y, "#ff5722", 1, 0.4);
        }
        s.dist += Math.hypot(s.vx, s.vy) * state.dt;
        if (s.dist > s.maxDist) s.active = false;

        const d = Math.hypot(player.x - s.x, player.y - s.y);
        if (d < player.r + 6 && s.active) {
            player.hp -= s.damage;
            player.lastDamageCause = s.isRadioactive ? "☢️ Morto por ácido radioativo!" : (s.isFire ? "🔥 Queimado por ácido em chamas!" : "🧪 Morto por um Zumbi Cuspidor!");
            s.active = false;
            createParticles(player.x, player.y, s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71"), 8, 0.9);
            tocarSom(SONS.cuspe_acerto, { x: s.x, y: s.y });
            state._playedHitSfxThisFrame = true;
            if (s.isFire && !isInRiver(player.x, player.y)) {
                player.burnTimer = 150;
                hintSystem.show("VOCÊ ESTÁ PEGANDO FOGO! ENTRE NA ÁGUA!", "alert");
            }
            if (s.isRadioactive) {
                player.radTimer = 360;
                player.radTickTimer = 90;
                createParticles(player.x, player.y, "#76ff03", 8, 0.9);
                hintSystem.show(s.isFire ? "FOGO RADIOATIVO! ENTRE NA ÁGUA!" : "VOCÊ FOI ENVENENADO POR RADIAÇÃO!", "alert");
            }
        }

        const pertoCuspe = SpatialGrid.getNearby(s.x, s.y);
        for (let ri = 0; ri < pertoCuspe.length; ri++) {
            const res = pertoCuspe[ri];
            if (!res.alive || !s.active) continue;
            if (res.type === "tree" || res.type === "palm" || res.type === "stone" || res.type === "coal" || res.type === "gold" || res.type === "iron" || res.type === "diamond") {
                if (Math.hypot(s.x - res.x, s.y - res.y) < (res.r || 20) + 6) {
                    s.active = false;
                    createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#2ecc71", 5, 0.7);
                    break;
                }
            }
            if (res.type === "campfire" || res.type === "campfire_coal") {
                if (Math.hypot(s.x - res.x, s.y - res.y) < res.r + 25 && !s.isFire) {
                    s.isFire = true; s.damage += 8;
                    createParticles(s.x, s.y, "#ff5722", 8, 1.2);
                }
            }
            if (!s.isFire) {
                for (let fi = 0; fi < weatherState.fireZones.length; fi++) {
                    const fz = weatherState.fireZones[fi];
                    if (Math.hypot(s.x - fz.x, s.y - fz.y) < fz.r + 15) {
                        s.isFire = true;
                        s.damage += 8;
                        createParticles(s.x, s.y, "#ff5722", 8, 1.2);
                        break;
                    }
                }
            }
            if (res.type === "wall_wood" || res.type === "gate_wood") {
                if (Math.hypot(s.x - res.x, s.y - res.y) < res.r + 6) {
                    if (!state.isMultiplayer) {
                        res.hp -= s.damage;
                        if (res.hp <= 0) destruirEstrutura(res);
                        else if (res.id) enviarDanoEstrutura(res.id, res.hp);
                    }
                    s.active = false;
                    createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#8d6e63", 6, 0.8);
                    break;
                }
            }
        }

        if (!s.active) zombieSpits.splice(i, 1);
    }

    // 🐇 Poeira na fuga acelerada (a cada ~17 frames) e terra voando enquanto o coelho cava a toca
    state.animals.forEach(a => {
        if (!a.alive || a.isInHole) return;
        if (Math.abs(a.x - player.x) > 900 || Math.abs(a.y - player.y) > 700) return;
        if (a.digging) {
            if (Math.random() < 0.35) {
                const px = a.x + Math.cos(a.angle) * 10;
                const py = a.y + Math.sin(a.angle) * 10;
                createParticles(px, py, Math.random() < 0.5 ? "#6d4c41" : "#8d6e63", 2, 0.85, a.angle + Math.PI);
            }
        } else if (a.run) {
            a._dustTimer = (a._dustTimer || 0) + state.dt;
            if (a._dustTimer >= 17) {
                a._dustTimer = 0;
                createParticles(a.x - Math.cos(a.angle) * 14, a.y - Math.sin(a.angle) * 14, "#d7c7a1", 3, 0.55, a.angle + Math.PI);
            }
        } else {
            a._dustTimer = 17; // solta logo no início da próxima fuga, depois a cada 17 frames
        }
    });

    // 🫧 Bolhas circulares transparentes na água quando o peixe foge do jogador
    for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        if (!f.alive || f.presoNoAnzol) continue;
        const d = Math.hypot(f.x - player.x, f.y - player.y);
        if (d > 650) continue;
        const iq = f.genes?.iq ?? 0.5;
        const raioFuga = 110 + iq * 125;
        if (f.isBoosting || (!f.aggro && d < raioFuga)) {
            f._bubbleTimer = (f._bubbleTimer || 0) + state.dt;
            if (f._bubbleTimer >= (f.isBoosting ? 4 : 7)) {
                f._bubbleTimer = 0;
                const caudaX = f.x - Math.cos(f.angle || 0) * ((f.r || 13) + 2);
                const caudaY = f.y - Math.sin(f.angle || 0) * ((f.r || 13) + 2);
                createParticles(caudaX, caudaY, "rgba(215, 245, 255, 0.75)", 1, 0.35, (f.angle || 0) + Math.PI, false, true, "bubble");
            }
        } else {
            f._bubbleTimer = 5;
        }
    }

    if (player.attacking && weapons[player.weapon].style === "fishing_rod") {
        const ax = player.anzolDestX, ay = player.anzolDestY;
        if (ax == null || ay == null || Math.hypot(player.x - ax, player.y - ay) > 250) {
            resetPesca(true);
        } else if (isInRiver(ax, ay)) {
            if (!state.isFishing) {
                state.isFishing = true;
                state.fishBite = false;
            }
            player.attackProgress = 1;

            if (state.fishBite && !pescaGame.ativa) iniciarMinigamePesca();
            if (pescaGame.ativa) atualizarMinigamePesca(state.dt);

            if (Math.random() < (state.fishBite ? 0.8 : 0.15)) {
                createParticles(ax, ay, "rgba(255,255,255,0.7)", 1, 0.4);
            }
        } else {
            resetPesca(false);
        }
    } else if (state.isFishing && !player.attacking) {
        resetPesca(false);
    }

    player.oldX = player.x;
    player.oldY = player.y;

    hintSystem.update();
    gerenciarSonsNoturnos();
    gerenciarSonsDiurnos(passouUmSegundo);
    atualizarVagalumes();

    if (!player.dead && (hpAntesFrame - player.hp) >= 2.0 && !state._playedHitSfxThisFrame) {
        tocarSom(SONS.dano_jogador);
    }
}