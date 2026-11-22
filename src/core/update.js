// 🔄 LÓGICA DO JOGO (um frame)

import { SONS, atualizarSomFogueira, atualizarSomPassos, iniciarSomChuva, pararSomChuva, tocarSom, tocarSomLua, tocarSomPavio } from '../audio/sounds.js';
import { BLOOD_MOON_CHANCE, BLOOD_MOON_DURATION, DAY_DURATION, HOTBAR_SIZE, MAP, NIGHT_DURATION } from './constants.js';
import { LIMITES, recipes } from '../data/recipes.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { isInRiver, isInSand, rivers } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { updateWeather, weatherState } from '../world/weather.js';
import { gerenciarSonsDiurnos, gerenciarSonsNoturnos, iniciarDroneDiurno, iniciarDroneNoturno, pararDroneDiurno, pararDroneNoturno, pararMusicaProcedural } from '../audio/music.js';
import { arrows, birds, bushes, canvas, dayGains, dayOscs, droneGains, droneOscs, fishes, isMobile, jaguars, particles, rabbitHoles, state, zombieSpits } from './state.js';
import { explodirZumbi, luaMult, sortearLuaDaNoite, spawnZombie, spawnarZumbisEmBandos } from '../entities/enemies.js';
import { createParticles } from '../entities/particles.js';
import { ESTRUTURAS_ATRAVESSAVEIS, ESTRUTURAS_BASE, adicionarAoInventario, atualizarMinigamePesca, camX, camY, contarFlechas, destruirEstrutura, feedbackFerramentaFraca, flechaBateuEmObstaculo, iniciarMinigamePesca, pescaGame, player, resetPesca, shootArrowCharged } from '../entities/player.js';
import { atualizarVagalumes, cleanDeadFishes, handleFishRespawn, spawnAnimal, spawnBird, spawnJaguar, verificarPanicoOnca } from '../entities/wildlife.js';
import { hintSystem } from '../ui/hud.js';
import { atualizarControleMenusEAcoes, joystick, keys, lerGamepad, mouse, touchAim, touchMove } from '../ui/input.js';
import { atualizarCursorGamepad, bauMaisProximo, devolverItemArrastado, fecharInventario, prepararTelaDeMorte, removerSacola, renascerNaCama } from '../ui/menus.js';
import { otherPlayers, causarDanoPvP, avisarMorteServidor, enviarArbustoColhido, enviarDanoEntidade, enviarDanoEstrutura, enviarRecursoDanificado, enviarRecursoDestruido, interpolarEntidadesRede, podeAtravessarPortao } from '../net/multiplayer.js';

export function update(){
    interpolarEntidadesRede(state.dt);
    const agora = Date.now();

    state.gpState = lerGamepad();
    if (state.gpState && player.dead && state.bedRespawnDisponivel && state.gpState.confirmar) renascerNaCama();
    const claAbertoGP = document.getElementById("clanPanel")?.style.display === "flex";
    if (state.gpState && state.isGameStarted && !player.dead && !claAbertoGP) {
        if (state.gpState.abrirMochila) {
            if (state.inventoryOpen) {
                fecharInventario();
            } else {
                state.inventoryOpen = true;
                state.craftingOpen = false;
                const bauPerto = state.placingStructure ? null : bauMaisProximo();
                if (bauPerto) state.activeChest = bauPerto;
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

    SpatialGrid.clearDynamic();
    state.zombies.forEach(z => { if(z.active) SpatialGrid.insertDynamic(z); });
    state.animals.forEach(a => { if(a.alive) SpatialGrid.insertDynamic(a); });
    jaguars.forEach(j => { if(j.alive) SpatialGrid.insertDynamic(j); });

    if (player.speedBuffTimer > 0) {
        player.speedBuffTimer -= state.dt;
        player.speedMultiplier = 1.25;
    } else {
        player.speedMultiplier = 1.0;
    }

    if (!state.isGameStarted) {
        let distToTarget = Math.hypot(state.targetCamX - state.menuCamX, state.targetCamY - state.menuCamY);
        if (distToTarget < 50 || Date.now() - state.lastCamChange > 30000) {
            state.targetCamX = Math.random() * (MAP - canvas.width);
            state.targetCamY = Math.random() * (MAP - canvas.height);
            state.lastCamChange = Date.now();
        }
        state.menuCamX += (state.targetCamX - state.menuCamX) * 0.001;
        state.menuCamY += (state.targetCamY - state.menuCamY) * 0.001;
    }

    let passouUmSegundo = false;
    if (agora - state.ultimoTickGlobal >= 1000) {
        passouUmSegundo = true;
        state.ultimoTickGlobal = agora;
    }

    if (!state.isMultiplayer && passouUmSegundo && state.isGameStarted && !player.dead) state.worldTime++;

    if (passouUmSegundo) {
        state.resources = state.resources.filter(r => r.alive || (r.type !== "wall_wood" && r.type !== "gate_wood" && r.type !== "campfire" && r.type !== "loot_bag" && !ESTRUTURAS_BASE.includes(r.type)));
    }

    if (state.isGameStarted && !player.dead) {
        if (!state.isDay && state.musicaAtiva !== "night" && !state.transicionandoMusica) {
            state.transicionandoMusica = true;
            if (dayGains.length > 0 || dayOscs.length > 0) pararDroneDiurno();
            setTimeout(() => {
                iniciarDroneNoturno();
                state.musicaAtiva = "night";
                state.transicionandoMusica = false;
            }, 3200);
        } else if (state.isDay && state.musicaAtiva !== "day" && !state.transicionandoMusica) {
            state.transicionandoMusica = true;
            if (droneGains.length > 0 || droneOscs.length > 0) pararDroneNoturno();
            setTimeout(() => {
                iniciarDroneDiurno();
                state.musicaAtiva = "day";
                state.transicionandoMusica = false;
            }, 3200);
        }
    } else {
        if (player.dead) {
            player.attacking = false;
            player.attackProgress = 0;
            pararMusicaProcedural();
            pararSomChuva();
            atualizarSomFogueira(false, Infinity);
            atualizarSomPassos(false, false, false, false, 1);
            state.musicaAtiva = "none";
            state.transicionandoMusica = false;
            return;
        }
    }

    if (!state.isGameStarted || player.dead) return;
    const hpAntesFrame = player.hp;
    state._playedHitSfxThisFrame = false;

    if (state.activeChest) {
        const distBau = Math.hypot(player.x - state.activeChest.x, player.y - state.activeChest.y);
        if (!state.activeChest.alive || distBau > 110) {
            devolverItemArrastado();
            state.activeChest = null;
            state.inventoryOpen = false;
        } else if (!state.inventoryOpen) {
            devolverItemArrastado();
            state.activeChest = null;
        } else if (state.activeChest.type === "loot_bag" && player.draggingItem === null && state.activeChest.slots.every(s => s === null)) {
            removerSacola(state.activeChest);
            state.activeChest = null;
            state.inventoryOpen = false;
        }
    }

    atualizarCursorGamepad();
    player.hidden = false;
    for (let i = 0; i < bushes.length; i++) {
        const b = bushes[i];
        if (Math.abs(player.x - b.x) < 45 && Math.abs(player.y - b.y) < 45) {
            if (Math.hypot(player.x - b.x, player.y - b.y) < b.r * 1.1) {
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
    if (!state.isMultiplayer) {
        if (state.isDay && state.worldTime >= DAY_DURATION) {
            state.isDay = false;
            state.worldTime = 0;
            state.jaTestouSorteNoPeriodo = false;
            state.isRaining = false;
            state.zombieSpawnTimer = 0;
            state.avisouAnoitecer = false;

            if (state.dayCount >= 5 && Math.random() < BLOOD_MOON_CHANCE) {
                state.isBloodMoon = true;
                state.bloodMoonTimer = 0;
                state.showBloodMoonText = 180;
                for (let i = 0; i < 3; i++) spawnZombie("blood");
                tocarSomLua(null, true);
            } else {
                state.isBloodMoon = false;
            }

            sortearLuaDaNoite();

            let qtdInvasao = state.isBloodMoon ? 12 : 5;
            qtdInvasao = Math.max(1, Math.round(qtdInvasao * luaMult("spawn")));
            spawnarZumbisEmBandos(qtdInvasao);
        }
        else if (!state.isDay && state.worldTime >= NIGHT_DURATION) {
            state.isDay = true;
            state.worldTime = 0;
            state.dayCount++;
            state.jaTestouSorteNoPeriodo = false;
            state.isRaining = false;
            state.zombieSpawnTimer = 0;
            state.isBloodMoon = false;
            state.avisouAmanhecer = false;
            state.currentMoon = null;
        }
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
        state.isMultiplayer
    );
    state.isRaining = weatherState.isRaining;
    state.currentWeather = weatherState.current;

    if (!state.isMultiplayer && !state.isDay && passouUmSegundo) {
        state.zombieSpawnTimer++;
        if (state.isBloodMoon) {
            state.bloodMoonTimer++;
            if (state.bloodMoonTimer >= BLOOD_MOON_DURATION) state.isBloodMoon = false;
        }
        if (state.zombieSpawnTimer >= 45) {
            let normalCount = (state.dayCount >= 1) ? (state.isBloodMoon ? 12 : 4) : 0;
            let bloodCount = state.isBloodMoon ? 2 : 0;
            normalCount = Math.round(normalCount * luaMult("spawn"));
            spawnarZumbisEmBandos(normalCount);
            for (let i = 0; i < bloodCount; i++) spawnZombie("blood");
            state.zombieSpawnTimer = 0;
        }
    }

    if (state.isRaining && state.isGameStarted && !player.dead) iniciarSomChuva();
    else pararSomChuva();

    const itemNaMao = player.slots[state.activeSlot];
    if (itemNaMao && recipes[itemNaMao.id] && recipes[itemNaMao.id].isPlaceable && !state.inventoryOpen && !state.craftingOpen) {
        state.placingStructure = itemNaMao.id;
    } else {
        state.placingStructure = null;
    }

    function cuspidorTemVisaoLivre(origX, origY, alvoX, alvoY) {
        const passos = 6;
        for (let i = 1; i <= passos; i++) {
            const px = origX + (alvoX - origX) * (i / passos);
            const py = origY + (alvoY - origY) * (i / passos);
            const perto = SpatialGrid.getNearby(px, py);
            for (const r of perto) {
                if (!r.alive) continue;
                const ehObstaculo = r.type === "tree" || r.type === "palm" || r.type === "stone" || r.type === "gold" || r.type === "wall_wood" || r.type === "gate_wood" || r.type === "campfire" || r.type === "chest" || r.type === "iron";
                if (ehObstaculo && Math.hypot(px - r.x, py - r.y) < (r.r || 20)) return false;
            }
        }
        return true;
    }

    if (!state.isMultiplayer) {
        state.zombies.forEach(z => {
            if(!z.active) return;

            const dist = Math.hypot(player.x - z.x, player.y - z.y);
            if (state.isDay && dist > 2200) { z.active = false; z.noExplode = true; return; }

            if (z.angle === undefined) z.angle = 0;
            if (z.attackProgress === undefined) z.attackProgress = 0;
            if (z.atkCooldown === undefined) z.atkCooldown = 0;
            if (z.rainBehavior === undefined) z.rainBehavior = Math.random() < 0.5 ? "flee" : "attack";
            if (z.atkCooldown > 0) z.atkCooldown -= 1 * state.dt;
            if (z.isSaboteur === undefined) z.isSaboteur = Math.random() < 0.20;

            let alvoX = player.x;
            let alvoY = player.y;

            let ignoraPeloMato = false;
            if (player.hidden && !player.inCabin) {
                if (z.bushSession !== state.bushSession) {
                    z.bushSession = state.bushSession;
                    z.bushIgnora = Math.random() < 0.25;
                }
                ignoraPeloMato = z.bushIgnora && dist > 60;
            } else {
                z.bushSession = null;
                z.bushIgnora = false;
            }

            if ((player.inCabin && z.type !== "blood") || ignoraPeloMato) {
                if (z.wanderTimer === undefined || z.wanderTimer <= 0) {
                    z.wanderAng = Math.random() * Math.PI * 2;
                    z.wanderTimer = 120 + Math.random() * 120;
                }
                z.wanderTimer -= 1 * state.dt;
                alvoX = z.x + Math.cos(z.wanderAng) * 600;
                alvoY = z.y + Math.sin(z.wanderAng) * 600;
            }

            if (z.isSaboteur && dist > 110) {
                const estruturasPerto = SpatialGrid.getNearby(z.x, z.y);
                const alvoEstrutura = estruturasPerto.find(r => r.alive && (r.type === "wall_wood" || r.type === "gate_wood" || r.type === "campfire" || r.type === "cabin" || r.type === "bed" || r.type === "chest"));
                if (alvoEstrutura) { alvoX = alvoEstrutura.x; alvoY = alvoEstrutura.y; }
            }
            let presaFera = null, presaKind = null;
            if (z.alertJaguar) {
                if (z.alertJaguar.alive && agora < z.alertUntil && Math.hypot(z.alertJaguar.x - z.x, z.alertJaguar.y - z.y) < 1200) {
                    presaFera = z.alertJaguar; presaKind = "jaguar";
                } else {
                    z.alertJaguar = null;
                }
            }
            if (!presaFera && z.isMad) {
                let melhorD = 600;
                for (const jg of jaguars) {
                    if (!jg.alive) continue;
                    const dj = Math.hypot(jg.x - z.x, jg.y - z.y);
                    if (dj < melhorD) { melhorD = dj; presaFera = jg; presaKind = "jaguar"; }
                }
                for (const ani of state.animals) {
                    if (!ani.alive || ani.isInHole) continue;
                    const da = Math.hypot(ani.x - z.x, ani.y - z.y);
                    if (da < melhorD) { melhorD = da; presaFera = ani; presaKind = "animal"; }
                }
                for (const bd of birds) {
                    if (!bd.active) continue;
                    const db = Math.hypot(bd.x - z.x, bd.y - z.y);
                    if (db < melhorD) { melhorD = db; presaFera = bd; presaKind = "bird"; }
                }
            }
            if (presaFera) { alvoX = presaFera.x; alvoY = presaFera.y; }

            let inWaterZombie = isInRiver(z.x, z.y);
            let speedZ = z.speed;
            if (inWaterZombie) speedZ /= 2;

            let isBurning = state.isDay && !inWaterZombie;
            let angle;

            if (isBurning) {
                let damageFactor = state.isRaining ? 0.25 : (state.currentWeather === "cloudy" ? 0.50 : 1.0);
                z.hp -= 0.8 * damageFactor * state.dt;
                if (z.hp <= 0) { z.active = false; z.noExplode = true; }
                let deveFugir = !state.isRaining || (z.rainBehavior === "flee");
                angle = deveFugir ? Math.atan2(z.y - player.y, z.x - player.x) : Math.atan2(alvoY - z.y, alvoX - z.x);
                if (Math.random() < 0.25) createParticles(z.x, z.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, 0.3);
            } else {
                angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            }
            z.angle = angle;

            let distAoAlvo = Math.hypot(alvoX - z.x, alvoY - z.y);
            let deveAndar = true;
            if (z.type === "spitter" && distAoAlvo < 420 && !isBurning) {
                if (cuspidorTemVisaoLivre(z.x, z.y, alvoX, alvoY)) deveAndar = false;
            }
            let speedMultDash = 1.0;
            let moveAngle = angle;
            if (z.type === "runner" && z.mutation === "blue_dash" && !isBurning) {
                if (z.dashCooldown > 0) z.dashCooldown -= 1 * state.dt;
                if (z.dashState === "idle" && z.dashCooldown <= 0 && distAoAlvo >= 110 && distAoAlvo <= 280 && !player.inCabin) {
                    z.dashState = "charging";
                    z.dashTimer = 30; // para por 0.5 segundo
                    z.dashAngle = Math.atan2(alvoY - z.y, alvoX - z.x);
                } else if (z.dashState === "charging") {
                    deveAndar = false;
                    z.angle = z.dashAngle;
                    z.dashTimer -= 1 * state.dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "dashing";
                        z.dashTimer = 22;
                    }
                } else if (z.dashState === "dashing") {
                    speedMultDash = 2.3;
                    moveAngle = z.dashAngle;
                    z.angle = z.dashAngle;
                    z.dashTimer -= 1 * state.dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "idle";
                        z.dashCooldown = 180;
                    }
                }
            }
            if (deveAndar) {
                z.x += Math.cos(moveAngle) * speedZ * speedMultDash * state.dt;
                z.y += Math.sin(moveAngle) * speedZ * speedMultDash * state.dt;
            }

            if (z.attackProgress > 0) {
                z.attackProgress -= 0.05 * state.dt;
                if (z.attackProgress < 0) z.attackProgress = 0;
            }

            if (z.type === "spitter" && distAoAlvo < 450 && !isBurning && !deveAndar) {
                if (z.spitTimer === undefined) z.spitTimer = 0;
                if (z.spitTimer > 0) z.spitTimer -= 1 * state.dt;
                else {
                    const pertoFogoRaio = weatherState.fireZones.some(fz => Math.hypot(z.x - fz.x, z.y - fz.y) < fz.r + 45);
                    zombieSpits.push({
                        x: z.x, y: z.y,
                        vx: Math.cos(z.angle) * 8.5,
                        vy: Math.sin(z.angle) * 8.5,
                        dist: 0, maxDist: 450, active: true,
                        damage: pertoFogoRaio ? 20 : 12,
                        isFire: pertoFogoRaio,
                        isRadioactive: z.mutation === "radioactive"
                    });
                    if (Math.hypot(z.x - player.x, z.y - player.y) < 900) tocarSom(SONS.cuspe_disparo);
                    z.attackProgress = 1.0;
                    z.spitTimer = 110 + Math.random() * 60;
                }
            }
                        if (presaFera && z.atkCooldown <= 0 && Math.hypot(presaFera.x - z.x, presaFera.y - z.y) < z.r + (presaFera.r || 15) + 6) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                createParticles(presaFera.x, presaFera.y, "#ff4d4d", 4, 1.0, z.angle, true);
                if (presaKind === "jaguar") {
                    if (z.isMad) {
                        state.zombies.forEach(o => {
                            if (o.active && o.type !== "spitter" && Math.hypot(o.x - z.x, o.y - z.y) <= 400) {
                                o.alertJaguar = presaFera;
                                o.alertUntil = agora + 15000;
                            }
                        });
                    }
                    presaFera.hp -= (z.type === "blood" ? 18 : 10);
                    verificarPanicoOnca(presaFera);
                    if (presaFera.hp <= 0) presaFera.alive = false;
                } else if (presaKind === "animal") {
                    presaFera.hp -= 25;
                    if (presaFera.hp <= 0) presaFera.alive = false;
                } else {
                    presaFera.hp -= 25;
                    if (presaFera.hp <= 0) presaFera.active = false;
                }
            }
            const obstaculosPerto = SpatialGrid.getNearby(z.x, z.y);
            obstaculosPerto.forEach(res => {
                if (!res.alive || res.type === "stick" || res.type === "feather") return;
                if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) {
                    if ((res.type === "cabin" || res.type === "bed") && z.isSaboteur && z.atkCooldown <= 0 &&
                        Math.hypot(z.x - res.x, z.y - res.y) < (res.r || 30) + z.r) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        createParticles(res.x, res.y, "#8d6e63", 4, 0.8);
                        if (res.hp <= 0) destruirEstrutura(res);
                    }
                    return;
                }
                const rDx = z.x - res.x, rDy = z.y - res.y;
                const rDist = Math.hypot(rDx, rDy);
                const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
                const minDist = z.r + colRadius;
                if (rDist < minDist) {
                    const angleCol = Math.atan2(rDy, rDx);
                    z.x += Math.cos(angleCol) * (minDist - rDist);
                    z.y += Math.sin(angleCol) * (minDist - rDist);

                    if ((res.type === "wall_wood" || res.type === "gate_wood" || res.type === "campfire" || res.type === "chest") && z.atkCooldown <= 0 && dist > 70) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        createParticles(res.x, res.y, (res.type === "wall_wood" || res.type === "gate_wood") ? "#8d6e63" : "#e67e22", 4, 0.8);
                        if (res.type === "campfire") {
                            z.burnTimer = 60;
                            createParticles(z.x, z.y, "#ff5722", 8, 1.2);
                        }
                        if (res.hp <= 0) destruirEstrutura(res);
                    }
                }
            });

            state.zombies.forEach(other => {
                if (other === z || !other.active) return;
                const zdx = z.x - other.x, zdy = z.y - other.y;
                const zDist = Math.hypot(zdx, zdy);
                const minZDist = z.r + other.r;
                if (zDist < minZDist && zDist > 0) {
                    const pushAngle = Math.atan2(zdy, zdx);
                    const overlap = (minZDist - zDist) / 2;
                    z.x += Math.cos(pushAngle) * overlap; z.y += Math.sin(pushAngle) * overlap;
                    other.x -= Math.cos(pushAngle) * overlap; other.y -= Math.sin(pushAngle) * overlap;
                }
            });

            if (z.type === "bomber" && !isBurning) {
                if (z.fuse === undefined) z.fuse = -1;
                if (z.fuse < 0 && dist < 80 && !player.inCabin) z.fuse = 55;
                if (z.fuse >= 0) {
                    z.fuse -= 1 * state.dt;
                    if (z.fuse <= 0) { z.hp = 0; z.active = false; }
                }
            }

            if (z.type !== "bomber" && !(player.inCabin && z.type !== "blood") && dist < player.r + z.r) {
                if (z.atkCooldown <= 0) {
                    z.attackProgress = 1.0;
                    let baseDmg = (z.type === "blood") ? 12.0 : (z.type === "brute") ? 16.0 : (z.type === "runner") ? 3.5 : 5.0;
                    if (z.mutation === "red_eyes") baseDmg *= 1.10;
                    player.hp -= baseDmg;
                    createParticles(player.x, player.y, "#ff4d4d", 5, 1.2, z.angle, true);
                    z.atkCooldown = (z.type === "brute") ? 80 : 60;
                    if (player.hidden && !player.inCabin) {
                        state.zombies.forEach(o => {
                            if (o.active && Math.hypot(o.x - z.x, o.y - z.y) <= 450) o.bushIgnora = false;
                        });
                    }
                }
            }

            if (z.burnTimer > 0) {
                if (inWaterZombie) {
                    z.burnTimer = 0;
                    createParticles(z.x, z.y, "#e0e0e0", 4, 0.6);
                } else {
                    let velocidadeApagarZ = state.isRaining ? 2.5 : 1.0;
                    z.burnTimer -= velocidadeApagarZ * state.dt;
                    z.hp -= 0.40 * state.dt;
                    if (state.isRaining && Math.random() < 0.25) createParticles(z.x, z.y, "#e0e0e0", 2, 0.5);
                    else if (Math.random() < 0.35) createParticles(z.x, z.y, "#ff5722", 2, 0.6);
                    if (z.hp <= 0) z.active = false;
                }
            }
        });

        let houveExplosao = true;
        while (houveExplosao) {
            houveExplosao = false;
            state.zombies.forEach(z => {
                if (!z.active && z.type === "bomber" && !z.exploded && !z.noExplode) {
                    explodirZumbi(z);
                    houveExplosao = true;
                }
            });
        }
        state.zombies = state.zombies.filter(z => z.active);
    }
        if (state.isMultiplayer) {
        state.zombies.forEach(z => {
            if (!z.active || !z.burning) return;
            if (Math.random() < 0.25) {
                createParticles(z.x, z.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, 0.3);
            }
        });
    }
    state.zombies.forEach(z => {
        if (!z.active || z.type !== "bomber" || z.fuse === undefined || z.fuse < 0) return;
        const distSom = Math.hypot(player.x - z.x, player.y - z.y);
        if (distSom > 900) return;
        if (!z._nextFuseTick || agora >= z._nextFuseTick) {
            const prog = Math.max(0, Math.min(1, 1 - z.fuse / 55));
            tocarSomPavio(prog, Math.max(0.15, 1 - distSom / 900));
            z._nextFuseTick = agora + Math.round(340 - prog * 245);
        }
    });
    if (passouUmSegundo) {
        state.zombies.forEach(z => {
            if (z.active && z.mutation === "radioactive") {
                createParticles(z.x, z.y, "#76ff03", 4, 0.65);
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
        if (!state.isMultiplayer && !player.dead && Math.hypot(player.x - tc.x, player.y - tc.y) < tc.r + player.r) {
            tc.tickTimer -= 1 * state.dt;
            if (tc.tickTimer <= 0) {
                player.hp -= 3.5; // entre 3 e 4 HP por segundo
                tc.tickTimer = 60;
                createParticles(player.x, player.y, "#76ff03", 4, 0.7);
            }
        }
        if (tc.life <= 0) state.toxicClouds.splice(ti, 1);
    }

    for (let ei = state.explosions.length - 1; ei >= 0; ei--) {
        state.explosions[ei].life -= 1 * state.dt;
        if (state.explosions[ei].life <= 0) state.explosions.splice(ei, 1);
    }

    if (!state.isMultiplayer) {
        bushes.forEach(b => {
            if (b.isBerryBush && !b.hasFruit) {
                if (passouUmSegundo) b.respawnTimer++;
                if (passouUmSegundo && !state.isDay && state.currentMoon && state.currentMoon.id === "harvest") b.respawnTimer++;
                if (b.respawnTimer >= 120) { b.hasFruit = true; b.respawnTimer = 0; }
            }
        });
        state.resources.forEach(res => {
            if (!res.alive) {
                if (passouUmSegundo) res.respawnTimer++;
                let tempoNecessario = (res.type === "gold") ? 180 : (res.type === "iron" ? 150 : 120);
                if (res.respawnTimer >= tempoNecessario) {
                    res.alive = true;
                    res.respawnTimer = 0;
                    res.hp = res.maxHp || 100;
                    if (res.ref) res.ref.active = true;
                }
            }
        });
    }

    state.resources.forEach(res => {
        if (res.alive && res.type === "plantacao" && !res.ready) {
            if (passouUmSegundo) res.growTimer++;
            if (res.growTimer >= res.growTime) res.ready = true;
        }
    });

    let inWater = isInRiver(player.x, player.y);
    let isMoving = keys.w || keys.s || keys.a || keys.d || (isMobile && touchMove.active);

    if (inWater && isMoving && Math.random() < 0.22) {
        createParticles(player.x, player.y, "rgba(173, 216, 230, 0.4)", 1, 0.6, null, false, true);
        createParticles(player.x, player.y, "rgba(255, 255, 255, 0.35)", 1, 0.4, null, false, true);
    }

    let isSprinting =
        (!isMobile && keys.shift && !player.exhausted && player.stamina > 0) ||
        (isMobile && touchMove.active && Math.hypot(touchMove.dx, touchMove.dy) > joystick.radius * 0.8 && !player.exhausted);

    if (state.isGameStarted && !player.dead) {
        const itemNoSlot = player.slots[state.activeSlot];
        player.weapon = itemNoSlot ? getWeaponIndexFromKey(itemNoSlot.id) : 0;
    }

    if (state.isGameStarted && !player.dead) {
        if (player.foodCooldown > 0) {
            player.foodCooldown -= 1 * state.dt;
        } else {
            let foodDrain = isSprinting ? 0.018 : 0.009;
            player.food -= foodDrain * state.dt;
        }
        if (player.food < 0) player.food = 0;

        if (passouUmSegundo) {
            let seAquecendo = false;
            let seAquecendoFraco = false;

            state.resources.forEach(res => {
                if (res.type === "campfire" && res.alive) {
                    const dist = Math.hypot(player.x - res.x, player.y - res.y);
                    if (dist < 200) seAquecendo = true;
                    else if (dist < 420) seAquecendoFraco = true;
                }
            });

            const temTochaAtiva = player.slots.some(s => s && s.id === "torch");
            if ((player.weapon === 6 || player.accessory === "torch") && temTochaAtiva) seAquecendo = true;
            if (state.isDay && !state.isRaining) seAquecendo = true;

            if (player.inCabin) {
                player.temp = Math.min(100, player.temp + 1.5);
            } else if (seAquecendo) {
                player.temp = Math.min(100, player.temp + 3.0);
            } else if (seAquecendoFraco) {
                player.temp = Math.min(100, Math.max(8, player.temp + 0.4));
            } else {
                let perda = 0.42;
                if (state.isRaining && state.isDay) perda = 1.05;
                if (!state.isDay && !state.isRaining) perda = 1.95;
                if (!state.isDay && state.isRaining) perda = 3.5;
                player.temp = Math.max(0, player.temp - perda * (!state.isDay ? luaMult("temp") : 1));
            }

            player.coldSlow = (player.temp < 30) ? 0.85 : 1.0;
            if (player.temp < 30 && !hintSystem.activeAlert) {
                hintSystem.show("AVISO: Você está com frio! Procure uma fogueira ou use uma tocha.", "alert");
            }
        }

        if (player.food <= 0) {
            player.food = 0;
            player.hp -= 0.075 * state.dt;
            if (agora - state.ultimoRonco >= 6000) {
                tocarSom("SINTETIZADOR_FOME");
                state.ultimoRonco = agora;
            }
        }

        if (player.burnTimer > 0) {
            if (inWater) {
                player.burnTimer = 0;
                createParticles(player.x, player.y, "#e0e0e0", 6, 0.8, null, false, true);
            } else {
                let velocidadeApagar = state.isRaining ? 2.5 : 1.0;
                player.burnTimer -= velocidadeApagar * state.dt;
                player.hp -= 0.12 * state.dt;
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
                createParticles(player.x, player.y, "#76ff03", 6, 0.85);
                tocarSom(SONS.radiacao_tick);
                state._playedHitSfxThisFrame = true;
            }
        }
        if (player.temp <= 0) {
            player.temp = 0;
            player.hp -= 0.025 * state.dt;
            if (passouUmSegundo && !hintSystem.activeAlert) {
                hintSystem.show("PERIGO: Você está congelando! Aproxime-se de uma fogueira ou equipe uma tocha!", "alert");
            }
        }

        if (player.food > player.maxFood * 0.75 && player.hp < player.maxHp) {
            player.hp = Math.min(player.maxHp, player.hp + 0.04 * state.dt);
        }

        if (player.food <= 0 && !hintSystem.activeAlert) {
            hintSystem.show("PERIGO: Você está morrendo de fome!", "alert");
        } else if (player.food < 25 && !hintSystem.activeAlert) {
            hintSystem.show("AVISO: Você está ficando com fome. Procure alimento.", "alert");
        }

        if (player.hp > 0 && player.hp <= player.maxHp * 0.20) {
            if (agora - state.ultimoBatimento >= 2000) {
                tocarSom("SINTETIZADOR_CORACAO");
                state.flashSangue = 0.45;
                state.ultimoBatimento = agora;
            }
        }

        if (state.flashSangue > 0) {
            state.flashSangue -= 0.01 * state.dt;
            if (state.flashSangue < 0) state.flashSangue = 0;
        }

        if (player.hp <= 0 && !player.dead) {
            player.hp = 0;
            player.dead = true;
            state.flashSangue = 0;

            let recorde = localStorage.getItem("zumi_record_dias") || 1;
            if (state.dayCount > recorde) {
                localStorage.setItem("zumi_record_dias", state.dayCount);
                recorde = state.dayCount;
            }

            document.getElementById("deathMsg").innerHTML = `Você sobreviveu por ${state.dayCount} dias!<br>Seu Recorde: ${recorde} dias.`;
            prepararTelaDeMorte();
            document.getElementById("gameOver").style.display = "flex";
            avisarMorteServidor();
        }

        const estavaExausto = player.exhausted;
        if (player.stamina <= 0) { player.stamina = 0; player.exhausted = true; }
        if (player.exhausted && player.stamina >= player.maxStamina - 0.1) { player.stamina = player.maxStamina; player.exhausted = false; }
        if (isSprinting) player.stamina -= 0.8 * state.dt;
        else if (player.stamina < player.maxStamina) player.stamina = Math.min(player.stamina + 0.4 * state.dt, player.maxStamina);

        if (!estavaExausto && player.exhausted) {
            tocarSom(SONS.ofegante);
            player._nextPantAt = agora + 2200;
        } else if (player.exhausted && isMoving && agora >= (player._nextPantAt || 0)) {
            tocarSom(SONS.ofegante);
            player._nextPantAt = agora + 2400;
        }
        let moveSpeed = (isSprinting && !player.exhausted && isMoving) ? player.speed * 1.8 : player.speed;
        moveSpeed *= player.speedMultiplier;
        moveSpeed *= (player.coldSlow || 1.0);
        if (inWater) moveSpeed /= 2;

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

        if (vx !== 0 || vy !== 0) {
            const dist = Math.hypot(vx, vy);
            vx /= dist; vy /= dist;
            player.x += vx * moveSpeed * state.dt;
            player.y += vy * moveSpeed * state.dt;
        }

        if (isMobile && touchMove.active) {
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
            state.dt
        );

        let distFogueiraPerto = Infinity;
        for (let fi = 0; fi < state.resources.length; fi++) {
            const rf = state.resources[fi];
            if (rf.alive && rf.type === "campfire") {
                const df = Math.hypot(player.x - rf.x, player.y - rf.y);
                if (df < distFogueiraPerto) distFogueiraPerto = df;
            }
        }
        atualizarSomFogueira(true, distFogueiraPerto);
    }
    const nearbyStuff = SpatialGrid.getNearby(player.x, player.y);
    nearbyStuff.forEach(res => {
        if (!res.alive) return;
        if (res.type === "stick" || res.type === "feather") return;
        if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) return;
        if (res.type === "gate_wood" && podeAtravessarPortao(res)) {
            const aberto = Math.hypot(player.x - res.x, player.y - res.y) < 80;
            if (res._wasOpen !== undefined && res._wasOpen !== aberto) {
                tocarSom(SONS.portao);
            }
            res._wasOpen = aberto;
            return;
        }
        const dx = player.x - res.x;
        const dy = player.y - (res.type === "palm" ? res.y + 10 : res.y);
        const dist = Math.hypot(dx, dy);
        let colRadius = (res.type === "palm") ? 20 : (res.r || 20);

        if (dist < player.r + colRadius) {
            const angle = Math.atan2(dy, dx);
            const overlap = (player.r + colRadius) - dist;
            player.x += Math.cos(angle) * overlap;
            player.y += Math.sin(angle) * overlap;
        }
    });

    Object.keys(otherPlayers).forEach(id => {
        const op = otherPlayers[id];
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

    for (let fi = 0; fi < state.resources.length; fi++) {
        const fog = state.resources[fi];
        if (!fog.alive || fog.type !== "campfire") continue;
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
        if (!ani.alive) return;
        const dx = player.x - ani.x, dy = player.y - ani.y;
        const dist = Math.hypot(dx, dy);
        if (dist < player.r + ani.r) {
            const angle = Math.atan2(dy, dx);
            const overlap = (player.r + ani.r) - dist;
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

    fishes.forEach(f => {
        if (!f.alive) return;
        const dx = f.x - player.x, dy = f.y - player.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 1000) {
            if (f.assustado) {
                f.isBoosting = true; f.lastBoost = agora;
                f.angle = Math.atan2(f.y - player.y, f.x - player.x);
                f.assustado = false; f.recusouIsca = true;
                setTimeout(() => { f.isBoosting = false; f.recusouIsca = false; }, 1500);
            }

            if (!f.presoNoAnzol) {
                if (dist < 220) {
                    if (dist < 120 && agora - (f.lastBoost || 0) > 2000) {
                        f.isBoosting = true; f.lastBoost = agora;
                        f.angle = Math.atan2(dy, dx);
                        setTimeout(() => { f.isBoosting = false; }, 600);
                    }
                    let anguloFuga = Math.atan2(dy, dx);
                    let diff = anguloFuga - f.angle;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    f.angle += diff * 0.1;
                }

                if (state.isFishing && !state.fishBite && !f.recusouIsca) {
                    const dAnzol = Math.hypot(f.x - player.anzolDestX, f.y - player.anzolDestY);
                    if (dAnzol < 200) {
                        if (Math.random() < 0.005) {
                            f.recusouIsca = true; f.angle += Math.PI;
                            setTimeout(() => { f.recusouIsca = false; }, 8000);
                            return;
                        }
                        let angIsca = Math.atan2(player.anzolDestY - f.y, player.anzolDestX - f.x);
                        let diff = angIsca - f.angle;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        f.angle += diff * 0.1;
                        if (dAnzol < 15) { state.fishBite = true; f.presoNoAnzol = true; state.fishTimer = 180; }
                    }
                }

                let moveSpeed = f.isBoosting ? 9.5 : (dist < 220 ? 3.5 : 1.2);
                f.x += Math.cos(f.angle) * moveSpeed;
                f.y += Math.sin(f.angle) * moveSpeed;
            } else {
                if (player.anzolDestX !== null && !isNaN(player.anzolDestX)) {
                    f.x = player.anzolDestX; f.y = player.anzolDestY; f.angle += 0.25;
                } else {
                    f.presoNoAnzol = false;
                }
            }

            if (dist < player.r + f.r) {
                const angP = Math.atan2(dy, dx);
                const overlapP = (player.r + f.r) - dist;
                player.x -= Math.cos(angP) * (overlapP * 0.2);
                player.y -= Math.sin(angP) * (overlapP * 0.2);
                f.x += Math.cos(angP) * (overlapP * 0.8);
                f.y += Math.sin(angP) * (overlapP * 0.8);
            }

            fishes.forEach(other => {
                if (other === f || !other.alive) return;
                if (Math.abs(f.x - other.x) < 30 && Math.abs(f.y - other.y) < 30) {
                    const dxF = other.x - f.x, dyF = other.y - f.y;
                    const distF = Math.hypot(dxF, dyF);
                    if (distF < f.r + other.r) {
                        const angF = Math.atan2(dyF, dxF);
                        const overlapF = (f.r + other.r) - distF;
                        f.x -= Math.cos(angF) * (overlapF / 2); f.y -= Math.sin(angF) * (overlapF / 2);
                        other.x += Math.cos(angF) * (overlapF / 2); other.y += Math.sin(angF) * (overlapF / 2);
                    }
                }
            });

            const obstaculosPerto = SpatialGrid.getNearby(f.x, f.y);
            for (let i = 0; i < obstaculosPerto.length; i++) {
                let res = obstaculosPerto[i];
                if (!res.alive || res.type === "stick" || res.type === "feather") continue;
                const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
                const minDist = f.r + colRadius;
                const rDx = f.x - res.x, rDy = f.y - res.y;
                if (Math.abs(rDx) < minDist && Math.abs(rDy) < minDist) {
                    const rDist = Math.hypot(rDx, rDy);
                    if (rDist < minDist && rDist > 0) {
                        const angleCol = Math.atan2(rDy, rDx);
                        const overlap = minDist - rDist;
                        f.x += Math.cos(angleCol) * overlap; f.y += Math.sin(angleCol) * overlap;
                        f.angle = angleCol + (Math.random() - 0.5);
                    }
                }
            }
        } else {
            f.x += Math.cos(f.angle) * 1.2;
            f.y += Math.sin(f.angle) * 1.2;
        }

        const r = rivers[0];
        if (r) {
            if (f.x < r.x + f.r) { f.x = r.x + f.r; f.angle = 0; }
            if (f.x > r.x + r.w - f.r) { f.x = r.x + r.w - f.r; f.angle = Math.PI; }
            if (f.y < r.y + f.r) { f.y = r.y + f.r; f.angle = Math.PI / 2; }
            if (f.y > r.y + r.h - f.r) { f.y = r.y + r.h - f.r; f.angle = -Math.PI / 2; }
        }
    });

    if (!state.isMultiplayer) {
        jaguars.forEach(j => {
            if (!j.alive) return;
            if (j.biteCooldown > 0) j.biteCooldown -= 1 * state.dt;
            if (j.zBiteCooldown > 0) j.zBiteCooldown -= 1 * state.dt;
            
            const dx = player.x - j.x, dy = player.y - j.y;
            const distToPlayer = Math.hypot(dx, dy);

            if (distToPlayer <= 2000) {
                let podeVerPlayer = player.inCabin ? false : (!player.hidden || distToPlayer < 80);
                let moveSpeed = 0;

                if (j.fleeing) {
                    j.isDashing = false;
                    j.estado = "vadiando";
                    if (distToPlayer < 900) {
                        j.angle = Math.atan2(-dy, -dx);
                        moveSpeed = j.speed * 0.8;
                    } else {
                        if (passouUmSegundo) j.timer--;
                        if (!j.timer || j.timer <= 0) { j.angle = Math.random() * Math.PI * 2; j.timer = 3 + Math.random() * 5; }
                        moveSpeed = 2.5 * 0.8;
                    }
                } else if (distToPlayer < 500 && podeVerPlayer) {
                    j.estado = "cacando";
                    j.angle = Math.atan2(dy, dx);
                    if (agora - j.lastDash > 2000 && !j.isDashing) {
                        j.isDashing = true; j.lastDash = agora; j.dashEndTime = agora + 400;
                    }
                    if (j.isDashing && agora > j.dashEndTime) j.isDashing = false;
                    moveSpeed = j.isDashing ? j.speed * 1.8 : j.speed;

                    if (distToPlayer < j.r + player.r) {
                        if (j.biteCooldown === undefined) j.biteCooldown = 0;
                        if (j.biteCooldown <= 0) {
                            player.hp -= 12; j.biteCooldown = 45; j.isDashing = false; j.lastDash = agora;
                            const angKB = Math.atan2(player.y - j.y, player.x - j.x);
                            player.knockVX = Math.cos(angKB) * 9;
                            player.knockVY = Math.sin(angKB) * 9;
                            createParticles(player.x, player.y, "#ff4d4d", 8, 1.4, angKB, true);
                            state.screenShake = Math.max(state.screenShake, 9);
                        }
                    }
                } else {
                    j.estado = "vadiando"; j.isDashing = false;
                    if (passouUmSegundo) j.timer--;
                    if (!j.timer || j.timer <= 0) { j.angle = Math.random() * Math.PI * 2; j.timer = 3 + Math.random() * 5; }
                    moveSpeed = 2.5;
                }

                let inWaterJaguar = isInRiver(j.x, j.y);
                if (inWaterJaguar) {
                    moveSpeed /= 2;
                    if (j.estado === "cacando" && Math.random() < 0.15) createParticles(j.x, j.y, "#a0d8ef", 1, 0.3);
                }

                if (distToPlayer > 10 || j.estado === "vadiando") {
                    j.x += Math.cos(j.angle) * moveSpeed * state.dt;
                    j.y += Math.sin(j.angle) * moveSpeed * state.dt;
                }

                const obstaculosOnca = SpatialGrid.getNearby(j.x, j.y);
                for (let oIdx = 0; oIdx < obstaculosOnca.length; oIdx++) {
                    const res = obstaculosOnca[oIdx];
                    if (!res.alive || res.type === "stick" || res.type === "feather") continue;
                    if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) continue;
                    const rDx = j.x - res.x, rDy = j.y - res.y;
                    const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
                    const minDist = j.r + colRadius;
                    if (Math.abs(rDx) < minDist && Math.abs(rDy) < minDist) {
                        const rDist = Math.hypot(rDx, rDy);
                        if (rDist < minDist && rDist > 0) {
                            const angle = Math.atan2(rDy, rDx);
                            j.x += Math.cos(angle) * (minDist - rDist);
                            j.y += Math.sin(angle) * (minDist - rDist);
                            j.angle = angle + (Math.random() - 0.5);
                        }
                    }
                }

                if (distToPlayer < player.r + j.r) {
                    const angleP = Math.atan2(dy, dx);
                    const overlapP = (player.r + j.r) - distToPlayer;
                    player.x += Math.cos(angleP) * (overlapP / 2); player.y += Math.sin(angleP) * (overlapP / 2);
                    j.x -= Math.cos(angleP) * (overlapP / 2); j.y -= Math.sin(angleP) * (overlapP / 2);
                }

                jaguars.forEach(other => {
                    if (other === j || !other.alive) return;
                    const dxJ = other.x - j.x, dyJ = other.y - j.y;
                    const distJ = Math.hypot(dxJ, dyJ);
                    if (distJ < j.r + other.r) {
                        const angJ = Math.atan2(dyJ, dxJ);
                        const overlapJ = (j.r + other.r) - distJ;
                        j.x -= Math.cos(angJ) * (overlapJ / 2); j.y -= Math.sin(angJ) * (overlapJ / 2);
                        other.x += Math.cos(angJ) * (overlapJ / 2); other.y += Math.sin(angJ) * (overlapJ / 2);
                    }
                });

                state.animals.forEach(ani => {
                    if (!ani.alive) return;
                    let d = Math.hypot(ani.x - j.x, ani.y - j.y);
                    if (d < ani.r + j.r) {
                        let angleCol = Math.atan2(ani.y - j.y, ani.x - j.x);
                        let overlap = (ani.r + j.r) - d;
                        j.x -= Math.cos(angleCol) * overlap * 0.5; j.y -= Math.sin(angleCol) * overlap * 0.5;
                        ani.x += Math.cos(angleCol) * overlap * 0.5; ani.y += Math.sin(angleCol) * overlap * 0.5;
                    }
                });
                state.zombies.forEach(zb => {
                    if (!zb.active) return;
                    const zdx = zb.x - j.x, zdy = zb.y - j.y;
                    const zd = Math.hypot(zdx, zdy);
                    const minZD = j.r + zb.r;
                    if (zd < minZD && zd > 0) {
                        const angZ = Math.atan2(zdy, zdx);
                        const ovZ = (minZD - zd) * 0.5;
                        j.x -= Math.cos(angZ) * ovZ; j.y -= Math.sin(angZ) * ovZ;
                        zb.x += Math.cos(angZ) * ovZ; zb.y += Math.sin(angZ) * ovZ;
                        if ((j.zBiteCooldown || 0) <= 0) {
                            j.zBiteCooldown = 45;
                            zb.hp -= 25;
                            createParticles(zb.x, zb.y, "#6aff6a", 5, 0.8, angZ, true);
                            if (zb.hp <= 0) zb.active = false;
                        }
                    }
                });
                birds.forEach(b => {
                    if (!b.active || !b.resting) return;
                    let d = Math.hypot(b.x - j.x, b.y - j.y);
                    if (d < b.r + j.r) {
                        let angleCol = Math.atan2(b.y - j.y, b.x - j.x);
                        let overlap = (b.r + j.r) - d;
                        j.x -= Math.cos(angleCol) * overlap * 0.5; j.y -= Math.sin(angleCol) * overlap * 0.5;
                        b.x += Math.cos(angleCol) * overlap * 0.5; b.y += Math.sin(angleCol) * overlap * 0.5;
                    }
                });
            } else {
                j.estado = "vadiando"; j.isDashing = false;
                j.x += Math.cos(j.angle) * 1.5 * state.dt;
                j.y += Math.sin(j.angle) * 1.5 * state.dt;
            }

            let batendoNaBordaJ = false;
            if (j.x <= j.r) { j.x = j.r; batendoNaBordaJ = true; }
            if (j.x >= MAP - j.r) { j.x = MAP - j.r; batendoNaBordaJ = true; }
            if (j.y <= j.r) { j.y = j.r; batendoNaBordaJ = true; }
            if (j.y >= MAP - j.r) { j.y = MAP - j.r; batendoNaBordaJ = true; }
            if (batendoNaBordaJ) {
                j.angle = Math.atan2(MAP/2 - j.y, MAP/2 - j.x) + (Math.random() - 0.5) * 0.5;
                j.timer = 3 + Math.random() * 5;
            }
        });
    }
      if (state.isMultiplayer) {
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
      }
      state.zombies.forEach(z => {
        if (!z.active) return;
        const dx = player.x - z.x;
        const dy = player.y - z.y;
        const dist = Math.hypot(dx, dy);
        const minDist = player.r + (z.r || 22);
        if (dist < minDist && dist > 0) {
            const ang = Math.atan2(dy, dx);
            const overlap = minDist - dist;
            if (state.isMultiplayer) {
                player.x += Math.cos(ang) * overlap;
                player.y += Math.sin(ang) * overlap;
            } else {
                player.x += Math.cos(ang) * (overlap * 0.5);
                player.y += Math.sin(ang) * (overlap * 0.5);
                z.x -= Math.cos(ang) * (overlap * 0.5);
                z.y -= Math.sin(ang) * (overlap * 0.5);
            }
        }
    });
    state.resources.forEach(res => {
        if (!res.alive) return;
        if (res.type === "stick") {
            if (Math.hypot(player.x - res.x, player.y - res.y) < player.r + res.r) {
                if (player.sticks < LIMITES.recursos) {
                    res.alive = false;
                    if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                    res.respawnTimer = 0;
                    player.sticks = Math.min(LIMITES.recursos, player.sticks + 1);
                    adicionarAoInventario("sticks", 1);
                    createParticles(res.x, res.y, "#8b5a2b", 4, 0.5);
                }
            }
        }
    });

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

    const tentandoAtacar = (!isMobile && mouse.down) || (isMobile && state.touchAttack) || (state.gpState && state.gpState.atacar && !state.inventoryOpen && !state.craftingOpen);

    const totalFlechas = contarFlechas();
    if (player.weapon === 8 && !player.dead) {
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
    }

    if (tentandoAtacar && !player.attacking && player.atkTimer <= 0 && !state.craftingOpen && !state.inventoryOpen) {
        const w = weapons[player.weapon];

        if (w.style !== "bow" && w.style !== "fishing_rod") {
            player.attacking = true;
            player.atkTimer = w.speed;
            player.attackProgress = 1;
            tocarSom(SONS.swing);
            
            const hx = player.x + Math.cos(player.angle) * w.range;
            const hy = player.y + Math.sin(player.angle) * w.range;

            for (let i = 0; i < bushes.length; i++) {
                const b = bushes[i];
                if (!b.hasFruit) continue;
                const maxReach = b.r + 25;
                if (Math.abs(hx - b.x) < maxReach && Math.abs(hy - b.y) < maxReach) {
                    if (Math.hypot(hx - b.x, hy - b.y) < maxReach) {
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
                        break;
                    }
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
                        if (player.weapon === 1 && res.hp >= 300) {
                            feedbackFerramentaFraca(hx, hy, "Este machado é muito fraco para esta árvore!");
                        } else {
                            res.hp -= w.damage;
                            tocarSom(SONS.madeira);
                            createParticles(hx, hy, res.type === "tree" ? "#6d4c41" : "#27ae60", 6, 1.0, player.angle);

                            if (res.hp <= 0) {
                                tocarSom(SONS.arvoreCaiu);
                                if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                                res.alive = false;
                                res.respawnTimer = 0;
                                state.screenShake = Math.max(state.screenShake, 11);

                                if (res.type === "tree") {
                                    const madeiraGanha = res.yield || 1;
                                    player.wood = Math.min(LIMITES.recursos, player.wood + madeiraGanha);
                                    player.sticks = Math.min(LIMITES.recursos, player.sticks + 2);
                                    adicionarAoInventario("wood", madeiraGanha);
                                    adicionarAoInventario("sticks", 2);
                                } else {
                                    player.wood = Math.min(LIMITES.recursos, player.wood + 2);
                                    player.sticks = Math.min(LIMITES.recursos, player.sticks + 1);
                                    adicionarAoInventario("wood", 2);
                                    adicionarAoInventario("sticks", 1);
                                    adicionarAoInventario("coconut", 1);
                                    createParticles(res.x, res.y, "#ffffff", 8, 1.2, player.angle);
                                }
                            } else if (res._mapIdx !== undefined) {
                                enviarRecursoDanificado(res._mapIdx, res.hp);
                            }
                        }
                    }
                } else if (res.type === "stone" || res.type === "iron" || res.type === "gold") {
                    if (w.style === "pickaxe") {
                        if (player.weapon === 2 && (res.type === "gold" || res.type === "iron")) {
                            feedbackFerramentaFraca(
                                hx, hy,
                                res.type === "gold" ? "Você precisa de uma picareta de pedra para minerar ouro!" : "Você precisa de uma picareta de pedra para minerar ferro!",
                                res.type === "gold" ? "#FFD700" : "#cfd8dc"
                            );
                        } else {
                            res.hp -= w.damage;
                            tocarSom(SONS.picareta);
                            createParticles(hx, hy, res.type === "gold" ? "#FFD700" : (res.type === "iron" ? "#cfd8dc" : "#7f8c8d"), 8, 1.0, player.angle);

                            if (res.hp <= 0) {
                                tocarSom(SONS.pedraQuebra);
                                if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                                res.alive = false;
                                res.respawnTimer = 0;
                                state.screenShake = Math.max(state.screenShake, 14);
                                if (res.type === "gold") {
                                    player.gold = Math.min(LIMITES.recursos, player.gold + 1);
                                    adicionarAoInventario("gold", 1);
                                }
                                if (res.type === "iron") {
                                    player.iron = Math.min(LIMITES.recursos, player.iron + 1);
                                    adicionarAoInventario("iron", 1);
                                }
                                if (res.type === "stone") {
                                    player.stone = Math.min(LIMITES.recursos, player.stone + 1);
                                    adicionarAoInventario("stone", 1);
                                }
                                if (res.ref) res.ref.active = false;
                            } else if (res._mapIdx !== undefined) {
                                enviarRecursoDanificado(res._mapIdx, res.hp);
                            }
                        }
                    }
                    else if (res.type === "iron" || res.type === "gold") {
                        feedbackFerramentaFraca(
                            hx, hy,
                            res.type === "gold" ? "Use uma picareta para minerar ouro!" : "Use uma picareta para minerar ferro!",
                            res.type === "gold" ? "#FFD700" : "#cfd8dc"
                        );
                    }                   
                } else if (["wall_wood", "gate_wood", "campfire", "chest", "cabin", "bed", "base_marker"].includes(res.type)) {
                    res.hp -= w.damage;
                    createParticles(hx, hy, res.type === "campfire" ? "#e67e22" : "#8d6e63", 5, 1.0, player.angle);
                    if (res.hp <= 0) destruirEstrutura(res);
                    else if (res.id) enviarDanoEstrutura(res.id, res.hp);
                }
            }

            state.zombies.forEach(z => {
                if (!z.active) return;
                if (Math.hypot(hx - z.x, hy - z.y) < z.r + 15) {
                    const dano = w.damage * luaMult("dano");
                    tocarSom(SONS.acerto);
                    createParticles(hx, hy, "#6aff6a", 6, 1.0, player.angle, true);
                    if (state.isMultiplayer) {
                        enviarDanoEntidade("zombie", z.id, dano);
                    } else {
                        z.hp -= dano;
                        if (z.hp <= 0) z.active = false;
                    }
                }
            });

            jaguars.forEach(j => {
                if (!j.alive) return;
                if (Math.hypot(hx - j.x, hy - j.y) < j.r + 15) {
                    tocarSom(SONS.acerto);
                    createParticles(hx, hy, "#d3a625", 6, 1.0, player.angle, true);
                    if (state.isMultiplayer) {
                        enviarDanoEntidade("jaguar", j.id, w.damage);
                    } else {
                        j.hp -= w.damage;
                        verificarPanicoOnca(j);
                        if (j.hp <= 0) {
                            j.alive = false;
                            adicionarAoInventario("meat", 2);
                            createParticles(j.x, j.y, "#d3a625", 8, 1.0, null, true);
                        }
                    }
                }
            });

            birds.forEach(b => {
                if (!b.active || !b.resting) return;
                if (Math.hypot(hx - b.x, hy - b.y) < b.r + 15) {
                    b.hp -= w.damage;
                    tocarSom(SONS.acerto);
                    createParticles(hx, hy, "#ff0000", 8, 1.0, player.angle, true);
                    if (b.hp <= 0) {
                        b.active = false;
                        adicionarAoInventario("meat", 1);
                        let multiplicador = (player.weapon === 13) ? 1.5 : 1.0;
                        let qtdPenas = Math.round((Math.random() < 0.5 ? 8 : 10) * multiplicador);
                        player.feather = Math.min(LIMITES.penas, player.feather + qtdPenas);
                        adicionarAoInventario("feather", qtdPenas);
                    } else {
                        b.resting = false;
                        b.stamina = 5;
                        b.angle = Math.atan2(b.y - player.y, b.x - player.x);
                    }
                }
            });

            state.animals.forEach(ani => {
                if (!ani.alive || ani.isInHole) return;
                if (Math.hypot(hx - ani.x, hy - ani.y) < ani.r + 15) {
                    tocarSom(SONS.acerto);
                    createParticles(hx, hy, "#fce4ec", 6, 1.0, player.angle, true);
                    if (state.isMultiplayer) {
                        enviarDanoEntidade("animal", ani.id, w.damage);
                    } else {
                        ani.hp -= w.damage;
                        if (ani.hp <= 0) {
                            ani.alive = false;
                            adicionarAoInventario("meat", 1);
                        }
                    }
                }
            });

            Object.keys(otherPlayers).forEach(id => {
                const op = otherPlayers[id];
                if (op.clanId && player.clanId && op.clanId === player.clanId) return;
                const distHit = Math.hypot(hx - op.x, hy - op.y);
                if (distHit < 40) {
                    causarDanoPvP(id, w.damage);
                    tocarSom(SONS.acerto);
                    createParticles(hx, hy, "#ff4d4d", 6, 1.0, player.angle, true);
                }
            });

            if (w.style === "hoe") {
                const plantacaoAlvo = state.resources.find(res => res.alive && res.type === "plantacao" && res.ready &&
                    Math.hypot(hx - res.x, hy - res.y) < res.r + 15);

                if (plantacaoAlvo) {
                    adicionarAoInventario(plantacaoAlvo.fruitId, 3);
                    plantacaoAlvo.alive = false;
                    createParticles(plantacaoAlvo.x, plantacaoAlvo.y, "#8bc34a", 8, 1.0, player.angle);
                    tocarSom(SONS.fruta);
                } else {
                    let slotSemente = -1;
                    const sementesAceitas = ["apple", "grape", "pepper"];
                    for (let i = 0; i < player.slots.length; i++) {
                        const s = player.slots[i];
                        if (s && sementesAceitas.includes(s.id)) { slotSemente = i; break; }
                    }
                    const temObstaculo = state.resources.some(res => res.alive && Math.hypot(hx - res.x, hy - res.y) < (res.r || 20) + 15)
                        || bushes.some(b => Math.hypot(hx - b.x, hy - b.y) < (b.r || 20) + 15);
                    const naAgua = isInRiver(hx, hy);

                    if (slotSemente !== -1 && !temObstaculo && !naAgua) {
                        const item = player.slots[slotSemente];
                        state.resources.push({
                            x: hx, y: hy, r: 16, hp: 1, maxHp: 1, alive: true,
                            type: "plantacao", fruitId: item.id,
                            growTimer: 0, growTime: 90, ready: false
                        });
                        createParticles(hx, hy, "#8d6e63", 6, 0.8, player.angle);
                        item.count--;
                        if (item.count <= 0) player.slots[slotSemente] = null;
                        tocarSom(SONS.plantar);
                    } else if (!temObstaculo && !naAgua && slotSemente === -1) {
                        tocarSom(SONS.erro);
                        state._playedHitSfxThisFrame = true;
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
        player.atkTimer -= 1 * state.dt;
        if (player.atkTimer <= 0) { player.atkTimer = 0; player.attacking = false; }
    }

    if (player.attackProgress > 0) {
        player.attackProgress -= 0.06 * state.dt;
        if (player.attackProgress < 0) player.attackProgress = 0;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        if (p.isWater) {
            p.vx *= 0.94; p.vy *= 0.94; p.r += 0.22 * state.dt;
        } else if (p.gravity) {
            p.vy += p.gravity;
        }
        p.y += p.vy;
        if (p.spin) p.angle += p.spin;
        p.life -= 1 * state.dt;
        if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = arrows.length - 1; i >= 0; i--) {
        let a = arrows[i];
        a.x += a.vx;
        a.y += a.vy;
        a.dist += Math.hypot(a.vx, a.vy);

        if (a.dist > a.maxDist) a.active = false;
        if (a.active) flechaBateuEmObstaculo(a);

        const checarAlvos = (lista, ehBichoVivo, tipo) => {
            lista.forEach(obj => {
                if (!a.active) return;
                const estaAtivo = ehBichoVivo ? obj.alive : obj.active;
                if (!estaAtivo) return;
                if (tipo === "animal" && obj.isInHole) return;

                const d = Math.hypot(a.x - obj.x, a.y - obj.y);
                const raioAcerto = (obj.r || 20) + 10;

                if (d < raioAcerto) {
                    a.active = false;
                    createParticles(obj.x, obj.y, "#ff0000", 5);
                    if (a.isRemote) return;

                    const dano = (a.damage || 25) * (tipo === "zombie" ? luaMult("dano") : 1);
                    if (state.isMultiplayer && tipo !== "bird") {
                        enviarDanoEntidade(tipo, obj.id, dano);
                    } else {
                        obj.hp -= dano;
                        if (tipo === "jaguar") verificarPanicoOnca(obj);
                        if (obj.hp <= 0) {
                            if (ehBichoVivo) obj.alive = false; else obj.active = false;
                            if (tipo === "jaguar") adicionarAoInventario("meat", 2);
                            else if (tipo === "bird") {
                                adicionarAoInventario("meat", 1);
                                let qtd = Math.random() < 0.5 ? 8 : 10;
                                player.feather = Math.min(LIMITES.penas, player.feather + qtd);
                                adicionarAoInventario("feather", qtd);
                            } else if (tipo === "animal") {
                                adicionarAoInventario("meat", 1);
                            }
                        }
                    }
                }
            });
        };

        checarAlvos(state.zombies, false, "zombie");
        checarAlvos(jaguars, true, "jaguar");
        checarAlvos(state.animals, true, "animal");
        checarAlvos(birds, false, "bird");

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
                }
            });
        }

        if (!a.active) arrows.splice(i, 1);
    }

    for (let i = zombieSpits.length - 1; i >= 0; i--) {
        let s = zombieSpits[i];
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

        let d = Math.hypot(player.x - s.x, player.y - s.y);
        if (d < player.r + 6 && s.active) {
            player.hp -= s.damage;
            s.active = false;
            createParticles(player.x, player.y, s.isFire ? "#ff5722" : (s.isRadioactive ? "#76ff03" : "#2ecc71"), 8, 0.9);
            tocarSom(SONS.cuspe_acerto);
            state._playedHitSfxThisFrame = true;
            if (s.isFire && !isInRiver(player.x, player.y)) {
                player.burnTimer = 150;
                hintSystem.show("VOCÊ ESTÁ PEGANDO FOGO! ENTRE NA ÁGUA!", "alert");
            }
            if (s.isRadioactive) {
                player.radTimer = 360;    // 6 segundos
                player.radTickTimer = 90; // primeiro dano extra após 1.5s
                createParticles(player.x, player.y, "#76ff03", 8, 0.9);
                hintSystem.show(s.isFire ? "FOGO RADIOATIVO! ENTRE NA ÁGUA!" : "VOCÊ FOI ENVENENADO POR RADIAÇÃO!", "alert");
            }
        }

        state.resources.forEach(res => {
            if (!res.alive || !s.active) return;
                        if (res.type === "tree" || res.type === "palm" || res.type === "stone" || res.type === "gold" || res.type === "iron") {
                if (Math.hypot(s.x - res.x, s.y - res.y) < (res.r || 20) + 6) {
                    s.active = false;
                    createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#2ecc71", 5, 0.7);
                    return;
                }
            }
            if (res.type === "campfire") {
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
                    if (!state.isMultiplayer) res.hp -= s.damage;
                    s.active = false;
                    createParticles(s.x, s.y, s.isFire ? "#ff5722" : "#8d6e63", 6, 0.8);
                    if (!state.isMultiplayer && res.hp <= 0) destruirEstrutura(res);
                    return;
                }
            }
        });

        if (!s.active) zombieSpits.splice(i, 1);
    }

    if (!state.isMultiplayer) {
        state.animals.forEach(a => {
            if (!a.alive) return;
            if (a.isInHole) {
                const distPlayer = Math.hypot(player.x - a.x, player.y - a.y);
                if (state.isDay && distPlayer > 400) a.isInHole = false;
                return;
            }

            const dx = player.x - a.x, dy = player.y - a.y;
            const dist = Math.hypot(dx, dy);

            if (dist < 1000) {
                let currentSpeed = 0;
                let inWaterAnimal = isInRiver(a.x, a.y);

                if (dist < 300) {
                    if (a.stamina < 100) a.stamina += 0.3;
                    if (a.stamina >= 50) a.isExhausted = false;

                    let foiParaToca = false;
                    if (a.myHole && rabbitHoles.includes(a.myHole)) {
                        if (Math.hypot(a.x - a.myHole.x, a.y - a.myHole.y) < 400) {
                            a.angle = Math.atan2(a.myHole.y - a.y, a.myHole.x - a.x);
                            foiParaToca = true;
                        }
                    }
                    if (!foiParaToca) a.angle = Math.atan2(-dy, -dx);

                    let tocaPerto = rabbitHoles.find(h => Math.hypot(a.x - h.x, a.y - h.y) < 12);
                    if (tocaPerto) {
                        let coelhosDentro = state.animals.filter(ani => ani.alive && ani.isInHole && Math.hypot(ani.x - tocaPerto.x, ani.y - tocaPerto.y) < 15).length;
                        if (coelhosDentro < 2) { a.x = tocaPerto.x; a.y = tocaPerto.y; a.isInHole = true; }
                    }

                    if (a.stamina > 0 && !a.isExhausted) {
                        currentSpeed = player.speed * 1.5;
                        a.stamina -= 1.35;
                        if (a.stamina <= 0) a.isExhausted = true;
                        if (Math.random() < 0.15) createParticles(a.x, a.y, inWaterAnimal ? "#a0d8ef" : "#d2b48c", 1, 0.3);
                    } else {
                        currentSpeed = (player.speed * 0.90) * 0.5;
                    }
                } else {
                    if (a.stamina < 100) a.stamina += 0.4;
                    if (a.stamina >= 50) a.isExhausted = false;
                    if (passouUmSegundo) a.timer--;
                    if (a.timer <= 0) { a.angle = Math.random() * Math.PI * 2; a.timer = 3 + Math.random() * 4; }
                    currentSpeed = player.speed * 0.60;
                }

                if (inWaterAnimal) currentSpeed /= 2;
                a.x += Math.cos(a.angle) * currentSpeed;
                a.y += Math.sin(a.angle) * currentSpeed;

                const obstaculosCoelho = SpatialGrid.getNearby(a.x, a.y);
                for (let cIdx = 0; cIdx < obstaculosCoelho.length; cIdx++) {
                    const res = obstaculosCoelho[cIdx];
                    if (!res.alive || res.type === "stick" || res.type === "feather") continue;
                    if (res.type === "tree" || res.type === "stone" || res.type === "gold" || res.type === "palm" || res.type === "wall_wood" || res.type === "gate_wood" || res.type === "iron") {
                        const rDx = a.x - res.x, rDy = a.y - res.y;
                        const colRadius = (res.type === "palm") ? 20 : (res.r || 20);
                        const minDist = a.r + colRadius + 2;
                        if (Math.abs(rDx) < minDist && Math.abs(rDy) < minDist) {
                            const rDist = Math.hypot(rDx, rDy);
                            if (rDist < minDist && rDist > 0) {
                                const angle = Math.atan2(rDy, rDx);
                                a.x += Math.cos(angle) * (minDist - rDist);
                                a.y += Math.sin(angle) * (minDist - rDist);
                                a.angle = angle + (Math.random() - 0.5);
                            }
                        }
                    }
                }

                let cooldown = (state.animals.filter(ani => ani.alive).length < 10) ? 60 : 300;
                let gTime = typeof state.worldTime !== 'undefined' ? state.worldTime : 0;
                let jaPodeCavar = (gTime - (a.lastBuildTime || 0)) > cooldown;
                if (!a.isBuilding && !a.myHole && jaPodeCavar && !inWaterAnimal && dist > 500) {
                    if (Math.random() < 0.001) { a.isBuilding = true; a.buildTimer = 0; }
                }
                if (a.isBuilding) {
                    a.buildTimer++;
                    if (Math.random() < 0.2) createParticles(a.x, a.y, "#d2b48c", 2, 0.5, true);
                    if (a.buildTimer >= 600) {
                        let t = { x: a.x, y: a.y, r: 12, life: 300, owner: a };
                        rabbitHoles.push(t);
                        a.myHole = t; a.isBuilding = false; a.lastBuildTime = gTime;
                    }
                    return;
                }
            } else {
                if (a.stamina < 100) a.stamina += 0.4;
                a.x += Math.cos(a.angle) * (player.speed * 0.3);
                a.y += Math.sin(a.angle) * (player.speed * 0.3);
            }

            let batendoNaBordaA = false;
            if (a.x <= a.r) { a.x = a.r; batendoNaBordaA = true; }
            if (a.x >= MAP - a.r) { a.x = MAP - a.r; batendoNaBordaA = true; }
            if (a.y <= a.r) { a.y = a.r; batendoNaBordaA = true; }
            if (a.y >= MAP - a.r) { a.y = MAP - a.r; batendoNaBordaA = true; }
            if (batendoNaBordaA) {
                a.angle = Math.atan2(MAP/2 - a.y, MAP/2 - a.x) + (Math.random() - 0.5) * 0.5;
                a.timer = 3 + Math.random() * 4;
            }
        });
    }

    if (passouUmSegundo) {
        if (!state.isMultiplayer) {
            rabbitHoles.forEach((h, i) => {
                if (h.owner && h.owner.isInHole) return;
                h.life--;
                if (h.life <= 0) {
                    if (h.owner) h.owner.myHole = null;
                    rabbitHoles.splice(i, 1);
                }
            });

            if (state.animals.filter(ani => ani.alive).length < 15) spawnAnimal();
            if (jaguars.filter(j => j.alive).length < 5 && Math.random() < 0.15) spawnJaguar();
        }

        if (birds.filter(b => b.active).length < 100) {
            for (let i = 0; i < 5; i++) spawnBird();
        }
    }

    for (let i = 0; i < birds.length; i++) {
        let b = birds[i];
        if (!b.active) continue;
        const distPlayer = Math.hypot(player.x - b.x, player.y - b.y);
        const dt = 0.016 * state.dt;

        if (distPlayer < 1000) {
            if (b.resting) {
                b.speed = 0;
                b.restTimer += dt;
                if (b.restTimer >= 2) { b.resting = false; b.restTimer = 0; b.stamina = 8 + Math.random() * 4; }
            } else {
                if (distPlayer < 250) {
                    b.angle = Math.atan2(b.y - player.y, b.x - player.x);
                    b.speed = b.maxSpeed * 3;
                    b.stamina -= dt;
                    if (Math.random() > 0.8) particles.push({ x: b.x, y: b.y, life: 15, color: "#d2b48c" });
                } else {
                    b.speed = b.maxSpeed * 0.5;
                    b.timer -= dt;
                    if (b.timer <= 0) { b.angle = Math.random() * Math.PI * 2; b.timer = 3 + Math.random() * 5; }
                    if (b.stamina < 8) b.stamina += dt * 0.1;
                }
                b.x += Math.cos(b.angle) * b.speed * state.dt;
                b.y += Math.sin(b.angle) * b.speed * state.dt;
                b.stamina -= 0.005 * state.dt;
                if (b.stamina <= 0) b.resting = true;
            }
        } else {
            b.x += Math.cos(b.angle) * (b.maxSpeed * 0.5 * state.dt);
            b.y += Math.sin(b.angle) * (b.maxSpeed * 0.5 * state.dt);
        }

        let batendoNaBordaB = false;
        if (b.x <= 50) { b.x = 50; batendoNaBordaB = true; }
        if (b.x >= MAP - 50) { b.x = MAP - 50; batendoNaBordaB = true; }
        if (b.y <= 50) { b.y = 50; batendoNaBordaB = true; }
        if (b.y >= MAP - 50) { b.y = MAP - 50; batendoNaBordaB = true; }
        if (batendoNaBordaB) {
            b.angle = Math.atan2(MAP/2 - b.y, MAP/2 - b.x) + (Math.random() - 0.5) * 0.5;
            b.timer = 3 + Math.random() * 5;
        }

        if (b.hp <= 0 && b.active) {
            b.active = false;
            createParticles(b.x, b.y, "#ff4d4d", 10, 1.0, null, true);
            createParticles(b.x, b.y, "#ffffff", 5);
        }
    }

    if (player.attacking && weapons[player.weapon].style === "fishing_rod") {
        const ax = player.anzolDestX, ay = player.anzolDestY;
        if (Math.hypot(player.x - ax, player.y - ay) > 250) {
            resetPesca(true);
        } else if (isInRiver(ax, ay) || isInSand(ax, ay)) {
            if (!state.isFishing) {
                state.isFishing = true;
                state.fishTimer = 150 + Math.random() * 200;
                state.fishBite = false;
            }
            player.attackProgress = 1;
            if (state.fishTimer > 0) state.fishTimer--;
            else state.fishBite = true;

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

    handleFishRespawn();
    cleanDeadFishes();
    hintSystem.update();
    gerenciarSonsNoturnos();
    gerenciarSonsDiurnos(passouUmSegundo);
    atualizarVagalumes();
    
    if (!player.dead && (hpAntesFrame - player.hp) >= 2.0 && !state._playedHitSfxThisFrame) {
        tocarSom(SONS.dano_jogador);
    }
}