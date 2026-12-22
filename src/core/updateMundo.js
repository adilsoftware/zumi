// 🌍 MUNDO E AMBIENTE (menus, música, avisos, recursos, efeitos)

import { SONS, tocarCoelhoCavando, tocarCoelhoSusto, tocarSom, tocarSomPavio } from '../audio/sounds.js';
import { t } from '../lang/i18n.js';
import { DAY_DURATION, HOTBAR_SIZE, MAP, NIGHT_DURATION } from './constants.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { iniciarDroneDiurno, iniciarDroneNoturno, pararDroneDiurno, pararDroneNoturno } from '../audio/music.js';
import { canvas, fishes, isMobile, jaguars, state } from './state.js';
import { createParticles } from '../entities/particles.js';
import { player } from '../entities/player.js';
import { hintSystem } from '../ui/hud.js';
import { atualizarControleMenusEAcoes, selecionarSlotHotbar } from '../ui/input.js';
import { bauMaisProximo, devolverItemArrastado, fecharInventario, removerSacola, solicitarAberturaBau } from '../ui/menus.js';
import { estaRadioAberto, fecharRadioTatico } from '../ui/radio.js';
import { corPicker } from '../entities/player.js';
import { enviarFecharBau, estaOfflineMultiplayer, fecharPainelCla } from '../net/multiplayer.js';

const FORMAS_TITAN = ["diamond", "star", "ring"];
const CORES_TITAN = ["#ad1457", "#c2185b", "#ce93d8", "#ba68c8"];

// 🦫 opções reutilizadas pelos sons contínuos da capivara (nenhum objeto criado por frame)
const OPT_CAPIVARA = { x: 0, y: 0, alcance: 520 };

function somCapivara(a, agora) {
    const agua = a.crippled;
    if (!(agua ? (a.run || a.digging) : (a.digging && !a.run))) return;
    if (agora < (a._somAt || 0)) return;
    a._somAt = agora + (agua ? (a.run ? 450 : 900) : 1300) + Math.random() * 700;
    OPT_CAPIVARA.x = a.x; OPT_CAPIVARA.y = a.y;
    tocarSom(agua ? SONS.capivara_chapinhar : SONS.capivara_mastigando, OPT_CAPIVARA);
}

function emitirFogoSePerto(ent, chance, vel) {
    if (Math.abs(ent.x - player.x) > 950 || Math.abs(ent.y - player.y) > 750) return;
    if (Math.random() < chance) {
        createParticles(ent.x, ent.y, state.isRaining ? "#e0e0e0" : "#ff5722", 1, vel);
    }
}

// Gamepad: mochila, crafting, troca de slot e fechamento de paineis DOM
export function atualizarMenusEControle(claAbertoGP, dtSafe = state.dt) {
    if (!state.gpState) return;
    if (state.configPanel && state.configPanel.style.display === "flex") {
        if (state.gpState.voltar && state.closeConfigBtn) {
            state.closeConfigBtn.click();
            tocarSom(SONS.selecionar);
        }
        return;
    }
    if (claAbertoGP) {
        if (state.gpState.voltar) {
            fecharPainelCla();
            tocarSom(SONS.selecionar);
        }
        return;
    }
    if (state.isGameStarted && !player.dead) {
        if (state.gpState.abrirMochila) {
            fecharRadioTatico();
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
            fecharRadioTatico();
            state.craftingOpen = !state.craftingOpen;
            if (state.craftingOpen) fecharInventario();
            tocarSom(SONS.selecionar);
        }
        if ((state.gpState.proximoSlot || state.gpState.slotAnterior) && !state.craftingOpen && !state.inventoryOpen && !estaRadioAberto() && !corPicker.ativo) {
            const delta = state.gpState.proximoSlot ? 1 : -1;
            selecionarSlotHotbar(state.activeSlot + delta);
        }
        atualizarControleMenusEAcoes(state.gpState, dtSafe);
    }
}

// 🎥 Câmera passeando no menu inicial
export function atualizarCameraMenu(agora, dtSafe = state.dt) {
    if (!state.isGameStarted) {
        const dx = state.targetCamX - state.menuCamX;
        const dy = state.targetCamY - state.menuCamY;
        if (dx * dx + dy * dy < 2500 || agora - state.lastCamChange > 30000) {
            state.targetCamX = Math.random() * Math.max(1, MAP - canvas.width);
            state.targetCamY = Math.random() * Math.max(1, MAP - canvas.height);
            state.lastCamChange = agora;
        }
        const fMenu = Math.min(1, 0.001 * dtSafe);
        state.menuCamX += dx * fMenu;
        state.menuCamY += dy * fMenu;
    }
}

// 🎵 Troca a música entre dia e noite
export function atualizarMusica() {
    if (!state.isDay && state.musicaAtiva !== "night" && !state.transicionandoMusica) {
        state.transicionandoMusica = true;
        pararDroneDiurno();
        clearTimeout(state._musicTimeout);
        state._musicTimeout = setTimeout(() => {
            state._musicTimeout = null;
            if (state.isGameStarted && !player.dead && !state.isDay) {
                iniciarDroneNoturno();
                state.musicaAtiva = "night";
            }
            state.transicionandoMusica = false;
        }, 3200);
    } else if (state.isDay && state.musicaAtiva !== "day" && !state.transicionandoMusica) {
        state.transicionandoMusica = true;
        pararDroneNoturno();
        clearTimeout(state._musicTimeout);
        state._musicTimeout = setTimeout(() => {
            state._musicTimeout = null;
            if (state.isGameStarted && !player.dead && state.isDay) {
                iniciarDroneDiurno();
                state.musicaAtiva = "day";
            }
            state.transicionandoMusica = false;
        }, 3200);
    }
}

// 📦 Baú aberto e aviso de lápide
export function atualizarBauEAvisoLapide(agora) {
    if (state.activeChest) {
        const bdx = player.x - state.activeChest.x, bdy = player.y - state.activeChest.y;
        const longeBau = bdx * bdx + bdy * bdy > 12100;
        if (!state.activeChest.alive || longeBau || !state.inventoryOpen) {
            const bauId = state.activeChest.id;
            const morreuOuLonge = !state.activeChest.alive || longeBau;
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

    let pertoJogador = null;
    if (!state.inventoryOpen && !state.craftingOpen && !state.placingStructure && agora - (state._lastGraveHintAt || 0) > 15000) {
        pertoJogador = SpatialGrid.getNearby(player.x, player.y);
        for (let li = 0; li < pertoJogador.length; li++) {
            const g = pertoJogador[li];
            if (!g.alive || g.type !== "gravestone" || !g.hasLoot) continue;
            const gdx = player.x - g.x, gdy = player.y - g.y;
            if (Math.abs(gdx) < 105 && Math.abs(gdy) < 105 && gdx * gdx + gdy * gdy < 11025) {
                state._lastGraveHintAt = agora;
                if (!hintSystem.activeAlert) {
                    const msgL = state.gpState
                        ? t("ui.alerts.gravestoneHintGamepad")
                        : (isMobile ? t("ui.alerts.gravestoneHintMobile") : t("ui.alerts.gravestoneHintDesktop"));
                    hintSystem.show(msgL, "tip");
                }
                break;
            }
        }
    }

    return pertoJogador;
}

// 🌗 Avisos de anoitecer e amanhecer
export function avisarDiaENoite() {
    if (state.isDay && state.worldTime >= (DAY_DURATION - 30) && !state.avisouAnoitecer) {
        hintSystem.show(t("ui.alerts.dusk30s"), "alert");
        state.avisouAnoitecer = true;
    }
    if (!state.isDay && state.worldTime >= (NIGHT_DURATION - 30) && !state.avisouAmanhecer) {
        hintSystem.show(t(state.isBloodMoon ? "ui.alerts.bloodMoonDawn30s" : "ui.alerts.dawn30s"), "alert");
        state.avisouAmanhecer = true;
    }
}

// ✨ Queimadura, pavio do bomber e partículas das mutações
export function emitirEfeitosDeEntidades(agora, passouUmSegundo) {
    // Efeitos visuais/sonoros (queimadura, pavio do bomber, radiação) — igual nos 2 modos
    for (let i = 0; i < jaguars.length; i++) {
        const j = jaguars[i];
        if (j.alive && (j.burning || j.burnTimer > 0)) emitirFogoSePerto(j, 0.25, 0.35);
    }
    for (let i = 0; i < state.wolves.length; i++) {
        const w = state.wolves[i];
        if (w.alive && (w.burning || w.burnTimer > 0)) emitirFogoSePerto(w, 0.25, 0.35);
    }
    for (let i = 0; i < state.animals.length; i++) {
        const a = state.animals[i];
        if (a.alive && !a.isInHole && (a.burning || a.burnTimer > 0)) emitirFogoSePerto(a, 0.25, 0.3);
    }
    for (let i = 0; i < state.zombies.length; i++) {
        const z = state.zombies[i];
        if (!z.active) continue;
        if (z.burning) emitirFogoSePerto(z, 0.25, 0.3);
        if (z.type === "bomber" && z.fuse !== undefined && z.fuse >= 0 && (!z._nextFuseTick || agora >= z._nextFuseTick)) {
            const bdx = player.x - z.x, bdy = player.y - z.y;
            if (Math.abs(bdx) <= 900 && Math.abs(bdy) <= 900 && bdx * bdx + bdy * bdy <= 810000) {
                const prog = Math.max(0, Math.min(1, 1 - z.fuse / 55));
                tocarSomPavio(prog, 1, z.x, z.y);
                z._nextFuseTick = agora + Math.round(340 - prog * 245);
            }
        }
    }

    if (state.pocoes) {
        for (let i = 0; i < state.pocoes.length; i++) {
            const pc = state.pocoes[i];
            if (pc.fase === "poca" && !pc._somCura && (pc.k || 0) < 0.25) {
                pc._somCura = true;
                tocarSom(SONS.cura, { x: pc.x, y: pc.y, alcance: 750 });
            }
        }
    }

    if (passouUmSegundo) {
        for (let i = 0; i < state.zombies.length; i++) {
            const z = state.zombies[i];
            if (!z.active) continue;
            if (Math.abs(z.x - player.x) > 950 || Math.abs(z.y - player.y) > 750) continue;
            if (z.mutation === "radioactive") {
                createParticles(z.x, z.y, "#76ff03", 4, 0.65);
            } else if (z.type === "fire_boss" || z.mutation === "fire") {
                createParticles(z.x, z.y, "#ff6d00", z.type === "fire_boss" ? 5 : 2, 0.55);
                createParticles(z.x, z.y, "#ffd54f", 2, 0.45);
            } else if (z.mutation === "purple_titan") {
                for (let k = 0; k < 3; k++) {
                    const ang = Math.random() * Math.PI * 2;
                    const px = z.x + Math.cos(ang) * (z.r * 0.7);
                    const py = z.y + Math.sin(ang) * (z.r * 0.7);
                    createParticles(px, py, CORES_TITAN[Math.floor(Math.random() * CORES_TITAN.length)], 1, 0.35, ang, false, false, FORMAS_TITAN[k]);
                }
            }
        }
    }
}

// 🌱 Plantações, limpeza de recursos e calor das fogueiras
export function atualizarRecursos(passouUmSegundo, naNeveAgora) {
    let seAquecendo = false;
    let seAquecendoFraco = false;
    let aquecendoCarvao = false;

    // 🌱 Limpeza de mortos + crescimento visual de plantações + calor das fogueiras em uma única varredura por segundo
    if (passouUmSegundo) {
        const inicioDin = state._staticResCount || 0;
        const checarCalor = !estaOfflineMultiplayer();
        const rCampForteSq = naNeveAgora ? 150 * 150 : 200 * 200;
        const rCampFracoSq = naNeveAgora ? 300 * 300 : 420 * 420;
        for (let i = state.resources.length - 1; i >= inicioDin; i--) {
            const r = state.resources[i];
            if (!r.alive) {
                state.resources.splice(i, 1);
                continue;
            }
            if (r.type === "plantacao" && !r.ready) {
                const taxaSolo = (r.fertile ? 1.45 : 1.0) * (state.isRaining ? 1.30 : 1.0);
                r.growTimer = Math.min(r.growTime || 55, (r.growTimer || 0) + taxaSolo);
            } else if (checarCalor && r.type === "campfire") {
                const dx = player.x - r.x, dy = player.y - r.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < rCampForteSq) seAquecendo = true;
                else if (distSq < rCampFracoSq) seAquecendoFraco = true;
            } else if (checarCalor && r.type === "campfire_coal") {
                const dx = player.x - r.x, dy = player.y - r.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < 90000) aquecendoCarvao = true;
                else if (distSq < 336400) seAquecendoFraco = true;
            }
        }
    }

    return { seAquecendo, seAquecendoFraco, aquecendoCarvao };
}

// 🐇 Poeira dos coelhos e bolhas dos peixes
export function emitirEfeitosDeFuga(dtSafe = state.dt) {
    // 🐇 Poeira na fuga acelerada (a cada ~17 frames) e terra voando enquanto o coelho cava a toca
    const agoraFauna = performance.now();
    for (let i = 0; i < state.animals.length; i++) {
        const a = state.animals[i];
        if (!a.alive || a.isInHole) continue;
        if (Math.abs(a.x - player.x) > 900 || Math.abs(a.y - player.y) > 700) continue;
        const ehCapivara = typeof a.id === "string" && a.id.startsWith("cap_");
        const ehSapo = typeof a.id === "string" && a.id.startsWith("sap_");
        const ehJacare = typeof a.id === "string" && a.id.startsWith("jac_");
        const ehCoelho = !ehCapivara && !ehSapo && !ehJacare;
        if (ehCapivara && state.isGameStarted) somCapivara(a, agoraFauna);
        if (ehSapo) {
            if (a.digging) {
                a._dustTimer = (a._dustTimer || 0) + dtSafe;
                if (a._dustTimer >= 22) {
                    a._dustTimer = 0;
                    createParticles(a.x, a.y, "rgba(155, 200, 115, 0.55)", 1, 0.3, 0, false, true, "bubble");
                }
            } else if (a.run) {
                a._dustTimer = (a._dustTimer || 0) + dtSafe;
                if (a._dustTimer >= 12) {
                    a._dustTimer = 0;
                    createParticles(a.x - Math.cos(a.angle) * 7, a.y - Math.sin(a.angle) * 7, a.genes?.ps ? "#aeea00" : "#7cb342", 2, 0.45, a.angle + Math.PI);
                }
            } else {
                a._dustTimer = 12;
            }
        } else if (ehCoelho && a.digging) {
            tocarCoelhoCavando(a.x, a.y);
            if (Math.random() < 0.35) {
                const px = a.x + Math.cos(a.angle) * 10;
                const py = a.y + Math.sin(a.angle) * 10;
                createParticles(px, py, Math.random() < 0.5 ? "#6d4c41" : "#8d6e63", 2, 0.85, a.angle + Math.PI);
            }
        } else if (ehCapivara && a.crippled && (a.run || a.digging)) {
            a._dustTimer = (a._dustTimer || 0) + dtSafe;
            if (a._dustTimer >= 10) {
                a._dustTimer = 0;
                createParticles(a.x - Math.cos(a.angle) * 16, a.y - Math.sin(a.angle) * 16, "rgba(210, 240, 255, 0.65)", 2, 0.45, a.angle + Math.PI, false, true, "bubble");
            }
        } else if (a.run && (ehCoelho || (ehCapivara && !a.crippled))) {
            if (ehCoelho && !a._eraFuga) tocarCoelhoSusto(a.x, a.y);
            a._dustTimer = (a._dustTimer || 0) + dtSafe;
            if (a._dustTimer >= 17) {
                a._dustTimer = 0;
                const corRastro = ehCapivara ? "#6d5233" : "#d7c7a1";
                createParticles(a.x - Math.cos(a.angle) * 14, a.y - Math.sin(a.angle) * 14, corRastro, ehCapivara ? 4 : 3, ehCapivara ? 0.65 : 0.55, a.angle + Math.PI);
            }
        } else {
            a._dustTimer = 17;
        }
        a._eraFuga = Boolean(a.run);
    }

    // 🫧 Bolhas circulares transparentes na água quando o peixe foge do jogador
    for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        if (!f.alive || f.presoNoAnzol) continue;
        const fdx = f.x - player.x, fdy = f.y - player.y;
        if (Math.abs(fdx) > 650 || Math.abs(fdy) > 650) continue;
        const dSq = fdx * fdx + fdy * fdy;
        if (dSq > 422500) continue;
        const iq = f.genes?.iq ?? 0.5;
        const raioFuga = 68 + iq * 72;
        if (f.isBoosting || (!f.aggro && dSq < raioFuga * raioFuga)) {
            f._bubbleTimer = (f._bubbleTimer || 0) + dtSafe;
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
}
