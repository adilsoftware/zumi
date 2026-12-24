// 🔄 LÓGICA DO JOGO (um frame) — Singleplayer e Multiplayer usam a mesma simulação (shared/sim/worldSim.js)

import { SONS, atualizarSomFogueira, atualizarSomPassos, iniciarSomChuva, pararSomChuva, atualizarSomRio, tocarSom } from '../audio/sounds.js';
import { t } from '../lang/i18n.js';
import { recipes } from '../data/recipes.js';
import { isInColdBiome } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { updateWeather, weatherState } from '../world/weather.js';
import { gerenciarSonsDiurnos, gerenciarSonsNoturnos, pararMusicaProcedural } from '../audio/music.js';
import { canvas, jaguars, state } from './state.js';
import { createParticles, updateParticles } from '../entities/particles.js';
import { marcadoresBase, player, resetPesca } from '../entities/player.js';
import { atualizarVagalumes } from '../entities/wildlife.js';
import { hintSystem } from '../ui/hud.js';
import { lerGamepad, touchAim } from '../ui/input.js';
import { renascerNaCama } from '../ui/menus.js';
import { enviarPosicaoEspectador, estaOfflineMultiplayer, interpolarEntidadesRede } from '../net/multiplayer.js';

const _spectatorDummy = { dead: true, x: -99999, y: -99999, r: 0 };
const _noopShake = () => {};
import { tickLocalSim } from './localSim.js';
import { acharArbustoPerto } from './updateUtils.js';
import { atualizarNuvensEExplosoes, atualizarProjeteis } from './updateProjeteis.js';
import { atualizarMenusEControle, atualizarCameraMenu, atualizarMusica, atualizarBauEAvisoLapide, avisarDiaENoite, emitirEfeitosDeEntidades, atualizarRecursos, emitirEfeitosDeFuga } from './updateMundo.js';
import { lerMovimento, atualizarSobrevivencia, moverJogador, resolverColisoes, coletarItensDoChao, atualizarMira } from './updateJogador.js';
import { atualizarCombate, atualizarPesca } from './updateCombate.js';

let _clanPanelEl = null;
function _playerNoArbusto(b) {
    if (b.dead) return false;
    const dx = player.x - b.x, dy = player.y - b.y;
    const rEsc = b.r * 1.1;
    return Math.abs(dx) < 45 && Math.abs(dy) < 45 && (dx * dx + dy * dy < rEsc * rEsc);
}

export function update() {
    const agora = Date.now();
    const dtSafe = Math.min(Math.max(state.dt || 0, 0), 4);
    interpolarEntidadesRede(dtSafe);
    if (player.hitTimer > 0) player.hitTimer -= dtSafe;

    state.gpState = lerGamepad();
    if (state.gpState && player.dead && state.bedRespawnDisponivel && state.gpState.confirmar) renascerNaCama();
    if (!_clanPanelEl) _clanPanelEl = document.getElementById("clanPanel");
    const claAbertoGP = _clanPanelEl?.style.display === "flex";
    atualizarMenusEControle(claAbertoGP, dtSafe);

    if (state.isGameStarted && !player.dead) {
        SpatialGrid.clearDynamic();
        for (let i = 0; i < state.zombies.length; i++) if (state.zombies[i].active) SpatialGrid.insertDynamic(state.zombies[i]);
        for (let i = 0; i < state.wolves.length; i++) if (state.wolves[i].alive) SpatialGrid.insertDynamic(state.wolves[i]);
        for (let i = 0; i < state.animals.length; i++) if (state.animals[i].alive) SpatialGrid.insertDynamic(state.animals[i]);
        for (let i = 0; i < jaguars.length; i++) if (jaguars[i].alive) SpatialGrid.insertDynamic(jaguars[i]);
    } else {
        SpatialGrid.clearDynamic();
    }

    if (player.speedBuffTimer > 0) {
        player.speedBuffTimer -= dtSafe;
        player.speedMultiplier = 1.25;
    } else {
        player.speedMultiplier = 1.0;
    }

    if (!state.isGameStarted) atualizarCameraMenu(agora, dtSafe);

    let passouUmSegundo = false;
    if (agora - state.ultimoTickGlobal >= 1000) {
        passouUmSegundo = true;
        state.ultimoTickGlobal = agora;
    }

    if (passouUmSegundo) {
        for (let i = marcadoresBase.length - 1; i >= 0; i--) {
            if (!marcadoresBase[i].alive) marcadoresBase.splice(i, 1);
        }
    }

    if (state.isGameStarted && !player.dead) {
        atualizarMusica();
    } else if (player.dead) {
        clearTimeout(state._musicTimeout);
        state._musicTimeout = null;
        player.attacking = false;
        player.attackProgress = 0;
        player.bowCharge = 0;
        player._bowStage = 0;
        if (state.isFishing) resetPesca(false);
        pararMusicaProcedural();
        pararSomChuva();
        atualizarSomFogueira(false, Infinity);
        atualizarSomRio(false);
        atualizarSomPassos(false, false, false, false, 1);
        state.musicaAtiva = "none";
        state.transicionandoMusica = false;

        if (state.isGameStarted) {
            if (!state.isMultiplayer) tickLocalSim(dtSafe, agora, passouUmSegundo);
            updateWeather(dtSafe, passouUmSegundo, state.dayCount, player, hintSystem, state.isGameStarted, createParticles,
                (val) => { state.screenShake = Math.max(state.screenShake, val); }, true);
            state.isRaining = weatherState.isRaining;
            state.currentWeather = weatherState.current;
            atualizarNuvensEExplosoes(false);
            updateParticles(dtSafe);
            atualizarProjeteis(false);
            if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - 0.4 * dtSafe);
        }
        return;
    }

    if (!state.isGameStarted) {
        if (state.isSpectatingMenu) {
            updateWeather(dtSafe, passouUmSegundo, state.dayCount, _spectatorDummy, hintSystem, true, createParticles, _noopShake, true);
            state.isRaining = weatherState.isRaining;
            state.currentWeather = weatherState.current;
            atualizarNuvensEExplosoes(false);
            updateParticles(dtSafe);
            atualizarProjeteis(false);
            enviarPosicaoEspectador((state.menuCamX || 0) + canvas.width * 0.5, (state.menuCamY || 0) + canvas.height * 0.5);
        }
        if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - 0.4 * dtSafe);
        return;
    }
    const hpAntesFrame = player.hp;
    state._playedHitSfxThisFrame = false;

    const pertoJogador = atualizarBauEAvisoLapide(agora);

    player.hidden = Boolean(acharArbustoPerto(player.x, player.y, 45, _playerNoArbusto));

    player.inCabin = false;
    {
        const perto = pertoJogador || SpatialGrid.getNearby(player.x, player.y);
        for (let ci = 0; ci < perto.length; ci++) {
            const cab = perto[ci];
            if (cab.type !== "cabin" || !cab.alive) continue;
            const dx = player.x - cab.x, dy = player.y - cab.y;
            if (Math.abs(dx) < 85 && Math.abs(dy) < 85 && dx * dx + dy * dy < 7225) {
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
        tickLocalSim(dtSafe, agora, passouUmSegundo);
    }

    avisarDiaENoite();

    updateWeather(
        dtSafe, passouUmSegundo, state.dayCount, player, hintSystem, state.isGameStarted, createParticles,
        (val) => { state.screenShake = Math.max(state.screenShake, val); },
        true
    );
    state.isRaining = weatherState.isRaining;
    state.currentWeather = weatherState.current;

    if (state.isRaining) iniciarSomChuva();
    else pararSomChuva();

    const itemNaMao = player.slots[state.activeSlot];
    if (itemNaMao && recipes[itemNaMao.id] && recipes[itemNaMao.id].isPlaceable && !state.inventoryOpen && !state.craftingOpen) {
        state.placingStructure = itemNaMao.id;
    } else {
        state.placingStructure = null;
    }

    emitirEfeitosDeEntidades(agora, passouUmSegundo);
    atualizarNuvensEExplosoes(true);

    const naNeveAgora = isInColdBiome(player.x, player.y);
    const calor = atualizarRecursos(passouUmSegundo, naNeveAgora);

    const movimento = lerMovimento(agora);
    const { preso, inWater, isMoving, isSprinting } = movimento;
    atualizarSobrevivencia({ agora, dtSafe, passouUmSegundo, naNeveAgora, calor, inWater, isSprinting });
    moverJogador(movimento, dtSafe);
    resolverColisoes();

    // Progressao das 8 missoes iniciais guiadas + banner SOBREVIVA! (sem alocacoes por frame)
    if (!state.starterMissionDone) {
        let step = state.starterMissionStep || 0;
        let avancou = false;

        // 1. Andar nas 4 direcoes (W/S/A/D, setas ou stick)
        if (step === 0) {
            if (isMoving) {
                state._starterMoveFrames = (state._starterMoveFrames || 0) + dtSafe;
                const mx = movimento.vx || movimento.gpMoveX || 0;
                const my = movimento.vy || movimento.gpMoveY || 0;
                let mask = state._movedDirMask || 0;
                if (my < -0.25) mask |= 1;
                if (my > 0.25) mask |= 2;
                if (mx < -0.25) mask |= 4;
                if (mx > 0.25) mask |= 8;
                state._movedDirMask = mask;
            }
            if ((state._movedDirMask === 15 && (state._starterMoveFrames || 0) >= 24) ||
                (state._starterMoveFrames || 0) >= 75 || (player.sticks || 0) > 0 || (player.wood || 0) > 0) {
                step = 1; avancou = true;
            }
        }
        // 2. Correr usando Shift / ANDAR-CORRER / L3
        if (step === 1) {
            if (isSprinting) state._sprintedFrames = (state._sprintedFrames || 0) + dtSafe;
            if ((state._sprintedFrames || 0) >= 12 || (state._craftCount || 0) >= 1) {
                step = 2; avancou = true;
            }
        }
        // 3. Pegar gravetos e madeira
        if (step === 2) {
            if (((player.sticks || 0) >= 1 && (player.wood || 0) >= 1) || (state._craftCount || 0) >= 1) {
                step = 3; avancou = true;
            }
        }
        // 4. Abrir o Craft e fabricar um item
        if (step === 3) {
            if ((state._craftCount || 0) >= 1) {
                step = 4; avancou = true;
            }
        }
        // 5. Abrir o Inventario e mover um item para outro slot
        if (step === 4) {
            if (state._movedInvItem) {
                step = 5; avancou = true;
            }
        }
        // 6. Fabricar uma Fogueira ou uma Tocha
        if (step === 5) {
            if (!state._starterLightChoice) {
                for (let si = 0; si < player.slots.length; si++) {
                    const sl = player.slots[si];
                    if (!sl) continue;
                    if (sl.id === "campfire" || sl.id === "campfire_coal") { state._starterLightChoice = "campfire"; break; }
                    if (sl.id === "torch") { state._starterLightChoice = "torch"; break; }
                }
                if (!state._starterLightChoice && state._placedCampfire) state._starterLightChoice = "campfire";
            }
            if (state._starterLightChoice) {
                step = 6; avancou = true;
            }
        }
        // 7. Colocar a Fogueira no chao OU equipar/segurar a Tocha
        if (step === 6) {
            const escolha = state._starterLightChoice || "campfire";
            let concluiu7 = false;
            if (escolha === "torch") {
                const segurandoTocha = player.slots[state.activeSlot]?.id === "torch";
                if (player.accessory === "torch" || segurandoTocha) concluiu7 = true;
            } else {
                if (!state._placedCampfire && passouUmSegundo) {
                    for (let ri = state._staticResCount || 0; ri < state.resources.length; ri++) {
                        const r = state.resources[ri];
                        if (r && r.alive && (r.type === "campfire" || r.type === "campfire_coal") &&
                            Math.abs(r.x - player.x) < 160 && Math.abs(r.y - player.y) < 160) {
                            state._placedCampfire = true;
                            break;
                        }
                    }
                }
                if (state._placedCampfire) concluiu7 = true;
            }
            if (concluiu7) {
                step = 7; avancou = true;
            }
        }
        // 8. Comer uma fruta ou fabricar arma/cerca
        if (step === 7) {
            if (player.eatAnim > 0 || player.foodCooldown > 0 || (state._craftCount || 0) >= 2) {
                step = 8;
                state.starterMissionStep = 8;
                state._surviveBannerUntil = agora + 5000;
                state._missionFlashAt = agora;
                tocarSom(SONS.compra);
                avancou = false;
            }
        }
        // 9. Exibe SOBREVIVA! por 5 segundos e depois some
        if (step === 8) {
            if (agora >= (state._surviveBannerUntil || 0)) {
                state.starterMissionStep = 9;
                state.starterMissionDone = true;
            }
        }

        if (avancou) {
            state.starterMissionStep = step;
            state._missionFlashAt = agora;
            tocarSom(SONS.selecionar);
        }
    }

    if (!touchAim.active && touchAim.tapUntil && agora >= touchAim.tapUntil) {
        state.touchAttack = false;
        touchAim.tapUntil = 0;
    }

    const offlineNet = estaOfflineMultiplayer();
    coletarItensDoChao(agora, offlineNet);
    atualizarMira();
    atualizarCombate({ agora, dtSafe, preso, isMoving, offlineNet, claAbertoGP });

    updateParticles(dtSafe);
    atualizarProjeteis(true, inWater);
    emitirEfeitosDeFuga(dtSafe);
    atualizarPesca(dtSafe);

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
