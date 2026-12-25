// 🧍 JOGADOR (movimento, sobrevivência, colisões, coleta, mira)

import { SONS, atualizarSomFogueira, atualizarSomPassos, tocarSom, atualizarSomRio } from '../audio/sounds.js';
import { MAP, NIGHT_DURATION } from './constants.js';
import { getWorldZoom } from './camera.js';
import { DAY_DURATION } from '../../shared/constants.js';
import { getWeaponIndexFromKey, weapons } from '../data/weapons.js';
import { isInFrozenRiver, isInMud, isInRiver, isInSand } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { estaNoBiomaFrio } from '../audio/music.js';
import { birds, canvas, isMobile, jaguars, rabbitHoles, state } from './state.js';
import { luaMult } from '../entities/enemies.js';
import { createParticles, trackSteps } from '../entities/particles.js';
import { ESTRUTURAS_ATRAVESSAVEIS, adicionarAoInventario, camX, camY, criarLapideAoMorrer, espacoDisponivelPara, player, resetPesca } from '../entities/player.js';
import { hintSystem } from '../ui/hud.js';
import { joystick, keys, mouse, touchAim, touchMove } from '../ui/input.js';
import { devolverItemArrastado, prepararTelaDeMorte } from '../ui/menus.js';
import { otherPlayers, avisarMorteServidor, enviarEvento, enviarFecharBau, enviarRecursoDestruido, estaOfflineMultiplayer, podeAtravessarPortao } from '../net/multiplayer.js';
import { aguaMaisPerto, empurrarDeCirculo, getCanvasTransform } from './updateUtils.js';
import { t, tPlural, formatNum, triggerFirstTimeTip } from '../lang/i18n.js';
import { spawnTextoFlutuante } from './render/avisos.js';
import { portalGameplayStop } from '../net/portals.js';

export function finalizarMorteJogador() {
    if (player.dead) return;
    devolverItemArrastado();
    if (state.activeChest) {
        if (state.activeChest.id && state.isMultiplayer) enviarFecharBau(state.activeChest.id);
        state.activeChest = null;
    }
    state.inventoryOpen = false;
    state.craftingOpen = false;
    state.placingStructure = null;
    state.chatOpen = false;
    try {
        const chatBox = document.getElementById("chatContainer");
        if (chatBox) chatBox.style.display = "none";
        const mobileKb = document.getElementById("mobileKb");
        if (mobileKb) mobileKb.style.display = "none";
        const clanBox = document.getElementById("clanPanel");
        if (clanBox) clanBox.style.display = "none";
        const radioBox = document.getElementById("radioPanel");
        if (radioBox) radioBox.style.display = "none";
        if (state.configPanel) state.configPanel.style.display = "none";
    } catch (e) {}

    player.hp = 0;
    player.dead = true;
    player.pinnedUntil = 0;
    player.pinnedBy = null;
    player.bowCharge = 0;
    player._bowStage = 0;
    if (state.isFishing) resetPesca(false);
    state.flashSangue = 0;
    criarLapideAoMorrer();

    const diasSobrev = Math.max(1, player.daysSurvived || 1);
    let recorde = 1;
    try {
        recorde = Number(localStorage.getItem("zumi_record_dias")) || 1;
        if (diasSobrev > recorde) {
            localStorage.setItem("zumi_record_dias", diasSobrev);
            recorde = diasSobrev;
        }
        const recEl = document.getElementById("menuRecordDays");
        if (recEl) recEl.textContent = formatNum(recorde);
        const unitEl = document.getElementById("menuRecordUnit");
        if (unitEl) unitEl.textContent = tPlural("ui.menu.daysUnit", recorde);
    } catch (e) {}
    const causeEl = document.getElementById("deathCause");
    if (causeEl) causeEl.textContent = player.lastDamageCause || t("death.unknown");
    const deathMsgEl = document.getElementById("deathMsg");
    if (deathMsgEl) {
        const daysLabel = diasSobrev === 1 ? t("death.daySingular") : t("death.dayPlural");
        const recordLabel = recorde === 1 ? t("death.daySingular") : t("death.dayPlural");
        deathMsgEl.innerHTML = t("death.survivedSummary", {
            days: formatNum(diasSobrev), daysLabel,
            record: formatNum(recorde), recordLabel
        });
    }
    prepararTelaDeMorte();
    const goEl = document.getElementById("gameOver");
    if (goEl) goEl.style.display = "flex";
    portalGameplayStop();
    avisarMorteServidor();
}

// ⌨️ Lê teclado, gamepad e toque
export function lerMovimento(agora) {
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
    let gpMoveX = 0, gpMoveY = 0;
    if (moveUp) vy -= 1;
    if (moveDown) vy += 1;
    if (moveLeft) vx -= 1;
    if (moveRight) vx += 1;

    if (state.gpState && (state.gpState.moveX !== 0 || state.gpState.moveY !== 0)) {
        const temTeclado = Boolean(
            keys.w || keys.a || keys.s || keys.d || keys.z || keys.q ||
            keys.arrowup || keys.arrowdown || keys.arrowleft || keys.arrowright
        );
        if (!temTeclado) {
            vx = 0;
            vy = 0;
            gpMoveX = state.gpState.moveX;
            gpMoveY = state.gpState.moveY;
        }
    }

    const preso = Boolean(player.pinnedUntil) && agora < player.pinnedUntil + 1500;
    if (!preso) player.pinnedUntil = 0;
    if (preso) { vx = 0; vy = 0; gpMoveX = 0; gpMoveY = 0; }

    const inWater = isInRiver(player.x, player.y);
    const hasGpMove = gpMoveX !== 0 || gpMoveY !== 0;
    const isMoving = !preso && (vx !== 0 || vy !== 0 || hasGpMove || (isMobile && touchMove.active));
    player.isMoving = isMoving;

    if (inWater && isMoving && Math.random() < 0.22) {
        createParticles(player.x, player.y, "rgba(173, 216, 230, 0.4)", 1, 0.6, null, false, true);
        createParticles(player.x, player.y, "rgba(255, 255, 255, 0.35)", 1, 0.4, null, false, true);
    }

    const isSprinting = isMoving && !player.exhausted && player.stamina > 0 && (
        (!isMobile && (keys.shift || (state.gpState && state.gpState.correr))) ||
        (isMobile && Boolean(state.mobileSprint))
    );

    return { vx, vy, gpMoveX, gpMoveY, preso, inWater, isMoving, isSprinting };
}

// ❤️ Fome, frio, fogo, radiação, regeneração e morte
export function atualizarSobrevivencia({ agora, dtSafe, passouUmSegundo, naNeveAgora, calor, inWater, isSprinting }) {
    let { seAquecendo } = calor;
    const { seAquecendoFraco, aquecendoCarvao } = calor;

    player.biome = naNeveAgora ? "snow" : "forest";

    const itemNoSlot = player.slots[state.activeSlot];
    player.weapon = itemNoSlot ? getWeaponIndexFromKey(itemNoSlot.id) : 0;

    if (!estaOfflineMultiplayer()) {
        const usandoCasaco = (passouUmSegundo || (player.hp > 0 && player.temp <= 0))
            ? (player.coat === "winter_coat" && player.slots.some(s => s && s.id === "winter_coat"))
            : false;

        if (player.foodCooldown > 0) {
            player.foodCooldown -= dtSafe;
        } else {
            const baseDrain = isSprinting ? 0.0072 : 0.0038;
            const extraFoodMult = player.food > (player.maxFood || 100) ? 1.10 : 1.0;
            const durDia = state.isDay ? (DAY_DURATION || 300) : (NIGHT_DURATION || 240);
            const progDia = Math.max(0, Math.min(1, (state.worldTime || 0) / durDia));
            let momentoFomeMult = 1.0;
            if (state.isDay) {
                if (progDia < 0.25) momentoFomeMult = 0.85;
                else if (progDia >= 0.40 && progDia <= 0.68) momentoFomeMult = 1.04;
                else if (progDia > 0.82) momentoFomeMult = 0.88;
            } else {
                if (progDia < 0.28) momentoFomeMult = 0.85;
                else if (progDia >= 0.35 && progDia <= 0.75) {
                    momentoFomeMult = (state.nightTempProfile === "cold" || (player.temp || 0) < 30) ? 1.08 : 1.04;
                } else if (progDia > 0.80) momentoFomeMult = 0.90;
            }
            player.food -= baseDrain * extraFoodMult * momentoFomeMult * dtSafe;
        }
        if (player.food < 0) player.food = 0;

        const temTochaAtiva = (passouUmSegundo || (player.hp > 0 && player.temp <= 0))
            ? (((weapons[player.weapon]?.style === "torch") || player.accessory === "torch") && player.slots.some(s => s && s.id === "torch"))
            : false;

        if (passouUmSegundo) {
            let pertoTochaAliada = false;
            if (!temTochaAtiva) {
                for (const id in otherPlayers) {
                    const op = otherPlayers[id];
                    if (!op || op.dead || !((weapons[op.weapon]?.style === "torch") || op.accessory === "torch")) continue;
                    const dxT = op.x - player.x, dyT = op.y - player.y;
                    if (dxT * dxT + dyT * dyT <= 165 * 165) { pertoTochaAliada = true; break; }
                }
            }
            if (state.isDay && !state.isRaining && !naNeveAgora) seAquecendo = true;

            let deltaTemp = 0;
            const tetoTochaAliada = naNeveAgora ? 32 : (state.isDay ? 48 : 38);
            if (player.inCabin) {
                deltaTemp = naNeveAgora ? 1.4 : 1.5;
            } else if (aquecendoCarvao) {
                deltaTemp = 4.5;
            } else if (seAquecendo) {
                deltaTemp = naNeveAgora ? 1.2 : 3.0;
            } else if (seAquecendoFraco) {
                deltaTemp = player.temp < 10 ? 0.4 : (naNeveAgora ? 0.1 : 0.4);
            } else if (temTochaAtiva && player.temp < (naNeveAgora ? 38 : (state.isDay ? 54 : 44))) {
                deltaTemp = naNeveAgora ? (state.isRaining ? 0.18 : 0.30) : (state.isRaining ? 0.25 : 0.50);
            } else if (pertoTochaAliada && player.temp < tetoTochaAliada) {
                deltaTemp = naNeveAgora ? (state.isRaining ? 0.08 : 0.14) : (state.isRaining ? 0.12 : 0.24);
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
                if (usandoCasaco) perda *= 0.22;
                if (temTochaAtiva) perda *= 0.24;
                else if (pertoTochaAliada) perda *= 0.45;
                deltaTemp = -perda * (!state.isDay ? luaMult("temp") : 1);
            }

            // 🌡️ A temperatura estabiliza e varia em mini-saltos suaves (a cada ~3s, ou imediato ao sair do zero)
            player._tempAcc = (player._tempAcc || 0) + deltaTemp;
            player._tempStepCount = (player._tempStepCount || 0) + 1;
            const sairDoZero = player.temp <= 0 && player._tempAcc > 0;
            if (player._tempStepCount >= 3 || Math.abs(player._tempAcc) >= 3.5 || sairDoZero) {
                player.temp = Math.max(0, Math.min(100, player.temp + player._tempAcc));
                player._tempAcc = 0;
                player._tempStepCount = 0;
            }

            if (player.temp < 35) {
                if (usandoCasaco) {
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
                hintSystem.show(t("ui.alerts.coldWarning"), "alert");
            }

            // 💡 Dicas contextuais de 1ª vez (checadas 1x/segundo)
            if (!hintSystem.activeAlert) {
                if (player.diamond > 0) triggerFirstTimeTip("firstDiamond", (m) => hintSystem.show(m, "tip"));
                else if (player.gold > 0) triggerFirstTimeTip("firstGold", (m) => hintSystem.show(m, "tip"));
                else if (player.iron > 0) triggerFirstTimeTip("firstIron", (m) => hintSystem.show(m, "tip"));
                else if (temTochaAtiva || player.slots.some(s => s && s.id === "torch")) {
                    triggerFirstTimeTip("firstTorch", (m) => hintSystem.show(m, "tip"));
                }
            }
        }

        if (player.hp > 0 && player.food <= 0) {
            player.food = 0;
            player.hp -= 0.075 * dtSafe;
            if (player.hp <= 0) {
                player.lastDamageCause = t("death.hunger");
                player.lastDeathTheme = null;
            }
        }

        if (player.hp > 0 && player.burnTimer > 0) {
            if (inWater || state.currentWeather === "storm") {
                player.burnTimer = 0;
                createParticles(player.x, player.y, "#e0e0e0", 6, 0.8, null, false, true);
            } else {
                const velocidadeApagar = state.isRaining ? 4.0 : 1.0;
                player.burnTimer -= velocidadeApagar * dtSafe;
                player.hp -= 0.12 * dtSafe;
                if (player.hp <= 0) {
                    if (player.lastDeathTheme !== "lightning" && player.lastDeathTheme !== "fire_boss") {
                        player.lastDamageCause = t("death.fire");
                        player.lastDeathTheme = null;
                    }
                }
                if (state.isRaining && Math.random() < 0.25) createParticles(player.x, player.y, "#e0e0e0", 2, 0.5);
                else if (Math.random() < 0.3) createParticles(player.x, player.y, "#ff5722", 2, 0.5);
            }
        }
        if (player.hp > 0 && player.bleedUntil > agora) {
            const pesado = Boolean(player.bleedHeavy);
            player.hp -= (pesado ? 0.015 : 0.006) * dtSafe;
            if (player.hp <= 0) {
                if (player.bleedFromBlack) {
                    player.lastDamageCause = t("death.black_miniboss");
                    player.lastDeathTheme = "black_miniboss";
                } else {
                    player.lastDamageCause = t("death.jaguar");
                    player.lastDeathTheme = null;
                }
            }
            if (Math.random() < (pesado ? 0.28 : 0.10)) {
                createParticles(player.x + (Math.random() - 0.5) * 14, player.y + (Math.random() - 0.5) * 14, pesado ? "#b71c1c" : "#e53935", pesado ? 2 : 1, 0.75, null, true);
            }
        }
        if (player.hp > 0 && player._beeVenomUntil > agora && !player.inCabin && !inWater) {
            if (Math.random() < 0.14) {
                createParticles(player.x + (Math.random() - 0.5) * 16, player.y + (Math.random() - 0.5) * 16, Math.random() < 0.65 ? "#9ccc65" : "#ab47bc", 1, 0.45, null, false, false, "bubble");
            }
        } else if (player.inCabin || inWater) {
            player._beeVenomUntil = 0;
        }
        if (player.hp > 0 && player.radTimer > 0) {
            player.radTimer -= dtSafe;
            player.radTickTimer -= dtSafe;
            if (Math.random() < 0.25) {
                createParticles(player.x, player.y, "#76ff03", 1, 0.55);
            }
            if (player.radTickTimer <= 0) {
                player.hp -= 2.5;
                player.radTickTimer = 90;
                if (player.hp <= 0) {
                    player.lastDamageCause = t("death.radiation");
                    player.lastDeathTheme = null;
                }
                createParticles(player.x, player.y, "#76ff03", 6, 0.85);
                tocarSom(SONS.radiacao_tick);
                state._playedHitSfxThisFrame = true;
            }
        }
        if (player.hp > 0 && player.temp <= 0) {
            player.temp = 0;
            let danoFrio = 0.025;
            if (!state.isDay) {
                if (state.nightTempProfile === "cold") danoFrio = 0.045;
                else if (state.nightTempProfile === "warm") danoFrio = 0.014;
            }
            if (usandoCasaco) danoFrio *= 0.35;
            if (temTochaAtiva) danoFrio *= 0.65;
            player.hp -= danoFrio * dtSafe;
            if (passouUmSegundo && !hintSystem.activeAlert) {
                hintSystem.show(t("ui.alerts.freezingDanger"), "alert");
            }
            if (player.hp <= 0) {
                player.lastDamageCause = t("death.cold");
                player.lastDeathTheme = "freezing";
            }
        }

        const maxFood = player.maxFood || 100;
        if (player.hp > 0 && player.food > maxFood * 0.75 && player.hp < player.maxHp) {
            const regenMult = player.food > maxFood ? 1.05 : 1.0; // +5% regen na 2a barra
            player.hp = Math.min(player.maxHp, player.hp + 0.04 * regenMult * dtSafe);
            player.food = Math.max(0, player.food - 0.015 * dtSafe);
        }

        if (player.food <= 0 && !hintSystem.activeAlert) {
            hintSystem.show(t("ui.alerts.starvingDanger"), "alert");
        } else if (player.food < 25 && !hintSystem.activeAlert) {
            hintSystem.show(t("ui.alerts.hungryWarning"), "alert");
        }

        if (player.hp > 0 && player.hp <= player.maxHp * 0.20) {
            if (agora - state.ultimoBatimento >= 2000) {
                state.flashSangue = 0.45;
                state.ultimoBatimento = agora;
            }
        }

        if (state.flashSangue > 0) {
            state.flashSangue = Math.max(0, state.flashSangue - 0.01 * dtSafe);
        }

        if (player.hp <= 0 && !player.dead) {
            finalizarMorteJogador();
        }
    }
}

// 🏃 Stamina, velocidade, knockback e sons de passos
export function moverJogador({ vx, vy, gpMoveX = 0, gpMoveY = 0, preso, inWater, isMoving, isSprinting }, dtSafe = Math.min(Math.max(state.dt || 0, 0), 4)) {
    if (player.stamina <= 0) { player.stamina = 0; player.exhausted = true; }
    if (player.exhausted && player.stamina >= player.maxStamina - 0.1) { player.stamina = player.maxStamina; player.exhausted = false; }
    if (isSprinting) player.stamina -= 0.8 * dtSafe;
    else if (player.stamina < player.maxStamina) player.stamina = Math.min(player.stamina + 0.4 * dtSafe, player.maxStamina);

    const agoraMov = Date.now();
    const naLama = !inWater && isInMud(player.x, player.y);
    const noGeloRio = !inWater && !naLama && isInFrozenRiver(player.x, player.y);
    if (inWater) player.muddyUntil = 0;
    else if (naLama) player.muddyUntil = agoraMov + 2400;
    const sujoLama = !inWater && (player.muddyUntil || 0) > agoraMov;

    let moveSpeed = (isSprinting && !player.exhausted && isMoving) ? player.speed * 1.8 : player.speed;
    moveSpeed *= player.speedMultiplier;
    moveSpeed *= (player.coldSlow || 1.0);
    if ((player.bleedUntil || 0) > agoraMov) {
        moveSpeed *= player.bleedHeavy ? 0.84 : 0.93;
    }
    if ((player.slowUntil || 0) > agoraMov) {
        moveSpeed *= 0.65;
    }
    if (naLama) moveSpeed *= 0.62;
    else if (sujoLama) moveSpeed *= 0.84;
    if (inWater) moveSpeed /= 2;
    if (naLama && isMoving && Math.random() < 0.22) {
        createParticles(player.x, player.y, "#4e342e", 1, 0.45);
    }

    let desX = 0, desY = 0;
    if (vx !== 0 || vy !== 0) {
        const dist = Math.hypot(vx, vy);
        desX = (vx / dist) * moveSpeed;
        desY = (vy / dist) * moveSpeed;
    } else if ((gpMoveX !== 0 || gpMoveY !== 0) && !preso) {
        const gLen = Math.hypot(gpMoveX, gpMoveY);
        const gScale = gLen > 1 ? (1 / gLen) : 1;
        desX = gpMoveX * gScale * moveSpeed;
        desY = gpMoveY * gScale * moveSpeed;
    } else if (isMobile && touchMove.active && !preso) {
        const len = Math.hypot(touchMove.dx, touchMove.dy) || 1;
        const speedFactor = Math.min(len / joystick.radius, 1);
        desX = (touchMove.dx / len) * moveSpeed * speedFactor;
        desY = (touchMove.dy / len) * moveSpeed * speedFactor;
    }

    if (noGeloRio) {
        const acGelo = 1 - Math.pow(0.84, dtSafe);
        const atGelo = Math.pow(0.94, dtSafe);
        if (desX !== 0 || desY !== 0) {
            player._iceVX = (player._iceVX || 0) + (desX * 1.12 - (player._iceVX || 0)) * acGelo;
            player._iceVY = (player._iceVY || 0) + (desY * 1.12 - (player._iceVY || 0)) * acGelo;
        } else {
            player._iceVX = (player._iceVX || 0) * atGelo;
            player._iceVY = (player._iceVY || 0) * atGelo;
        }
        player.x += player._iceVX * dtSafe;
        player.y += player._iceVY * dtSafe;
        if (Math.hypot(player._iceVX, player._iceVY) > 1.8 && Math.random() < 0.22) {
            createParticles(player.x, player.y, "#e0f7fa", 1, 0.45);
        }
    } else {
        player._iceVX = (player._iceVX || 0) * 0.4;
        player._iceVY = (player._iceVY || 0) * 0.4;
        player.x += desX * dtSafe;
        player.y += desY * dtSafe;
    }

    if (player.knockVX || player.knockVY) {
        player.x += player.knockVX * dtSafe;
        player.y += player.knockVY * dtSafe;
        const atrito = Math.pow(0.82, dtSafe);
        player.knockVX *= atrito;
        player.knockVY *= atrito;
        if (player.knockVX * player.knockVX + player.knockVY * player.knockVY < 0.04) { player.knockVX = 0; player.knockVY = 0; }
    }

    player.x = Math.max(player.r, Math.min(MAP - player.r, player.x));
    player.y = Math.max(player.r, Math.min(MAP - player.r, player.y));

    const naAreiaPasso = isInSand(player.x, player.y);
    const noFrioPasso = estaNoBiomaFrio();
    if (isMoving && !inWater && !player.inCabin) {
        if (naLama) trackSteps(player, player.x, player.y, null, 'mud', 22, 1);
        else if (naAreiaPasso) trackSteps(player, player.x, player.y, null, 'sand', 24, 1);
        else if (noFrioPasso) trackSteps(player, player.x, player.y, null, 'snow', 24, 1);
    }

    atualizarSomPassos(
        isMoving && !state.inventoryOpen && !state.craftingOpen,
        inWater,
        isSprinting,
        naAreiaPasso,
        dtSafe,
        player.inCabin,
        noFrioPasso
    );

    const agua = aguaMaisPerto(player.x, player.y);
    atualizarSomRio(true, agua.dist, agua.dx);
}

// 🧱 Colisões com recursos, jogadores e bichos (e som da fogueira)
export function resolverColisoes() {
    const nearbyStuff = SpatialGrid.getNearby(player.x, player.y);
    for (let i = 0; i < nearbyStuff.length; i++) {
        const res = nearbyStuff[i];
        if (!res.alive) continue;
        if (res.type === "stick" || res.type === "feather" || res.type === "dropped_item") continue;
        if (ESTRUTURAS_ATRAVESSAVEIS.includes(res.type)) continue;
        if (res.type === "gate_wood" && podeAtravessarPortao(res)) {
            const gdx = player.x - res.x, gdy = player.y - res.y;
            const aberto = Math.abs(gdx) < 80 && Math.abs(gdy) < 80 && (gdx * gdx + gdy * gdy < 6400);
            if (res._wasOpen !== undefined && res._wasOpen !== aberto) {
                tocarSom(SONS.portao, { x: res.x, y: res.y });
            }
            res._wasOpen = aberto;
            continue;
        }

        const escFaseC = res.stage === 0 ? 0.62 : (res.stage === 1 ? 0.82 : 1);
        const ry = res.type === "palm" ? res.y + 10 * escFaseC : res.y;
        const colRadius = ((res.type === "palm") ? 20 : (res.r || 20)) * ((res.type === "tree" || res.type === "palm") ? escFaseC : 1);
        empurrarDeCirculo(player, res.x, ry, player.r + colRadius);
    }

    for (const id in otherPlayers) {
        const op = otherPlayers[id];
        if (!op || op.dead) continue;
        empurrarDeCirculo(player, op.x, op.y, player.r + 20);
    }

    let distFogueiraSq = Infinity, dxFogueira = 0;
    for (let fi = state._staticResCount || 0; fi < state.resources.length; fi++) {
        const fog = state.resources[fi];
        if (!fog.alive || (fog.type !== "campfire" && fog.type !== "campfire_coal")) continue;
        if (!state.isMultiplayer) {
            const pertoFog = SpatialGrid.getNearby(fog.x, fog.y);
            for (let oi = 0; oi < pertoFog.length; oi++) {
                const obj = pertoFog[oi];
                if (fog === obj || !obj.alive || obj.type === "stick" || obj.type === "feather" || ESTRUTURAS_ATRAVESSAVEIS.includes(obj.type)) continue;
                empurrarDeCirculo(fog, obj.x, obj.y, fog.r + (obj.r || 20));
            }
        }
        const fdx = fog.x - player.x, fdy = fog.y - player.y;
        const dfSq = fdx * fdx + fdy * fdy;
        if (dfSq < distFogueiraSq) {
            distFogueiraSq = dfSq;
            dxFogueira = fdx;
        }
    }
    atualizarSomFogueira(true, distFogueiraSq === Infinity ? Infinity : Math.sqrt(distFogueiraSq), dxFogueira);

    for (let i = 0; i < state.animals.length; i++) {
        const ani = state.animals[i];
        if (!ani.alive || ani.isInHole || ani.dig) continue;
        if (typeof ani.id === "string" && ani.id.startsWith("sap_")) continue;
        empurrarDeCirculo(player, ani.x, ani.y, player.r + ani.r);
    }
    for (let i = 0; i < rabbitHoles.length; i++) {
        const h = rabbitHoles[i];
        if (h.occupied) empurrarDeCirculo(player, h.x, h.y, player.r + (h.r || 18));
    }
    for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (b.active && b.resting) empurrarDeCirculo(player, b.x, b.y, player.r + b.r);
    }
    for (let i = 0; i < jaguars.length; i++) {
        const j = jaguars[i];
        if (j.alive) empurrarDeCirculo(player, j.x, j.y, player.r + (j.r || 25));
    }
    for (let wi = 0; wi < state.wolves.length; wi++) {
        const w = state.wolves[wi];
        if (w.alive) empurrarDeCirculo(player, w.x, w.y, player.r + (w.r || 20));
    }
    for (let i = 0; i < state.zombies.length; i++) {
        const z = state.zombies[i];
        if (z.active) empurrarDeCirculo(player, z.x, z.y, player.r + (z.r || 22));
    }

    player.x = Math.max(player.r, Math.min(MAP - player.r, player.x));
    player.y = Math.max(player.r, Math.min(MAP - player.r, player.y));
}

// 🎒 Pega gravetos e itens dropados
export function coletarItensDoChao(agora, offlineNet) {
    if (!offlineNet) {
        const pertoColeta = SpatialGrid.getNearby(player.x, player.y);
        for (let i = 0; i < pertoColeta.length; i++) {
            const res = pertoColeta[i];
            if (!res.alive) continue;
            const cdx = player.x - res.x, cdy = player.y - res.y;
            const cDistSq = cdx * cdx + cdy * cdy;
            const rStick = player.r + res.r;
            const rDrop = player.r + 22;
            if (res.type === "stick" && cDistSq < rStick * rStick) {
                if (adicionarAoInventario("sticks", 1, true)) {
                    spawnTextoFlutuante(res.x, res.y - 12, "+1", "#d2b48c", "sticks");
                    res.alive = false;
                    if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                    res.respawnTimer = 0;
                    createParticles(res.x, res.y, "#8b5a2b", 4, 0.5);
                }
            } else if (res.type === "dropped_item" && res.item && cDistSq < rDrop * rDrop) {
                if (res.pickupWaitUntil && agora < res.pickupWaitUntil) continue;
                if (res._collectingUntil && agora < res._collectingUntil) continue;
                const maxTake = espacoDisponivelPara(res.item.id);
                if (maxTake > 0) {
                    res._collectingUntil = agora + 1400;
                    enviarEvento("collect-drop", { id: res.id, maxTake });
                }
            }
        }
    }
}

// 🎯 Para onde o jogador está olhando
export function atualizarMira() {
    if (state.gpState && Math.hypot(state.gpState.aimX, state.gpState.aimY) > 0.15) {
        player.angle = Math.atan2(state.gpState.aimY, state.gpState.aimX);
    } else if (state.gpState && Math.hypot(state.gpState.moveX, state.gpState.moveY) > 0.15) {
        player.angle = Math.atan2(state.gpState.moveY, state.gpState.moveX);
    } else if (isMobile) {
        if (touchAim.active && Math.hypot(touchAim.dx, touchAim.dy) > 5) {
            player.angle = Math.atan2(touchAim.dy, touchAim.dx);
        }
    } else {
        const t = getCanvasTransform(canvas);
        const mx = (mouse.x - t.left) * t.sx;
        const my = (mouse.y - t.top) * t.sy;
        const zoom = getWorldZoom(canvas.width, canvas.height);
        const screenPlayerX = (player.x - camX()) * zoom;
        const screenPlayerY = (player.y - camY()) * zoom;
        player.angle = Math.atan2(my - screenPlayerY, mx - screenPlayerX);
    }
}
