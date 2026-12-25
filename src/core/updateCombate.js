// ⚔️ COMBATE E FERRAMENTAS (ataque, arco, mineração, plantio, pesca)

import { SONS, tocarInventarioCheio, tocarMarteloReparo, tocarSom } from '../audio/sounds.js';
import { weapons } from '../data/weapons.js';
import { isInColdBiome, isInRiver, isInSand } from '../world/map.js';
import { SpatialGrid } from '../world/spatialGrid.js';
import { birdNests, birds, fishes, isMobile, jaguars, rabbitHoles, state } from './state.js';
import { luaMult } from '../entities/enemies.js';
import { createParticles } from '../entities/particles.js';
import { adicionarAoInventario, atualizarMinigamePesca, contarFlechas, destruirEstrutura, espacoDisponivelPara, feedbackFerramentaFraca, iniciarMinigamePesca, pescaGame, player, resetPesca, shootArrowCharged } from '../entities/player.js';
import { hintSystem } from '../ui/hud.js';
import { mouse } from '../ui/input.js';
import { otherPlayers, causarDanoPvP, ehMeuOuDoCla, enviarArbustoColhido, enviarDanoEntidade, enviarEvento, enviarDanoEstrutura, enviarRecursoDanificado, enviarRecursoDestruido } from '../net/multiplayer.js';
import { localSimHitEntity } from './localSim.js';
import { distPontoSegmento, acharArbustoPerto } from './updateUtils.js';
import { spawnTextoFlutuante } from './render/avisos.js';

const ESTRUTURAS_DESTRUTIVEIS = new Set([
    "wall_wood", "gate_wood", "campfire", "campfire_coal", "chest", "cabin", "bed", "base_marker"
]);
const SEMENTES_FRUTA = new Set(["apple", "grape", "pepper", "blueberry"]);

function passaroAcertavelNoMelee(b) {
    if (!b.active) return false;
    if (b.resting || b.hovering || b.isBaby || b.speed <= 0.35) return true;
    // Permite acertar no corpo-a-corpo quando o falcão mergulha em rasante na direção do jogador
    if (b.speed > (b.maxSpeed || 2) * 2.2) {
        return Math.cos((b.angle || 0) - Math.atan2(player.y - b.y, player.x - b.x)) > 0.4;
    }
    return false;
}

function encontrarSlotSemente() {
    for (let i = 0; i < player.slots.length; i++) {
        const s = player.slots[i];
        if (s && SEMENTES_FRUTA.has(s.id)) return i;
    }
    return -1;
}

const CHANCE_DUPLO_MINERIO_F2 = { stone: 0.85, coal: 0.75, iron: 0.65, gold: 0.55, diamond: 0.45 };
const CHANCE_DUPLO_MINERIO_F1 = { stone: 0.35, coal: 0.25, iron: 0.15, gold: 0.10, diamond: 0 };

function qtdMinerioDrop(type, fase) {
    if (fase <= 0) return 1;
    const chance = fase >= 2 ? (CHANCE_DUPLO_MINERIO_F2[type] ?? 0.5) : (CHANCE_DUPLO_MINERIO_F1[type] ?? 0);
    return Math.random() < chance ? 2 : 1;
}

function acertarEntidades(lista, kind, { sx, sy, hx, hy, dano, comTochaNaMao, ativoFn, raioPadrao, margem, corSangue, sfx = SONS.acerto, ehAgua = false, podeQueimar = true }) {
    const aplicarDanoEnt = state.isMultiplayer ? enviarDanoEntidade : localSimHitEntity;
    let acertou = false;
    const hitUntil = Date.now() + 135;
    for (let i = 0; i < lista.length; i++) {
        const ent = lista[i];
        if (!ativoFn(ent)) continue;
        if (distPontoSegmento(ent.x, ent.y, sx, sy, hx, hy) < (ent.r || raioPadrao) + margem) {
            acertou = true;
            ent._hitUntil = hitUntil;
            tocarSom(sfx, { x: ent.x, y: ent.y });
            if (ehAgua) {
                createParticles(ent.x, ent.y, corSangue, 6, 0.9, player.angle, false, true);
            } else {
                let corHit = corSangue;
                if (kind === "animal" && typeof ent.id === "string") {
                    if (ent.id.startsWith("sap_")) corHit = ent.genes?.ps ? "#b2ff59" : "#7cb342";
                    else if (ent.id.startsWith("cap_")) corHit = "#a1887f";
                    else if (ent.id.startsWith("jac_")) corHit = "#558b2f";
                }
                createParticles(hx, hy, corHit, kind === "bird" ? 8 : 6, 1.0, player.angle, true);
                if (podeQueimar && comTochaNaMao) createParticles(ent.x, ent.y, "#ff5722", kind === "animal" ? 5 : 6, kind === "animal" ? 1.0 : 1.1);
            }
            aplicarDanoEnt(kind, ent.id, dano, podeQueimar && comTochaNaMao);
        }
    }
    return acertou;
}

// ⚔️ Ataques, arco, golpes, plantio e tempos de recarga
export function atualizarCombate({ agora, dtSafe, preso, isMoving, offlineNet, claAbertoGP }) {
    const presoPelaOnca = preso;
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
    const uiBloqueandoAtaque = state.craftingOpen || state.inventoryOpen || state.chatOpen || claAbertoGP || Boolean(state.placingStructure);
    const tentandoAtacar = tentandoAtacarBruto && !presoPelaOnca && !uiBloqueandoAtaque;

    const armaEquipada = weapons[player.weapon] || weapons[0];
    const totalFlechas = armaEquipada.style === "bow" ? contarFlechas() : 0;
    if (offlineNet) {
        player.bowCharge = 0;
        player._bowStage = 0;
        if (tentandoAtacar && !player.attacking && player.atkTimer <= 0) {
            player.atkTimer = 25;
            tocarSom(SONS.erro);
            if (!hintSystem.activeAlert) hintSystem.show("⚠️ Sem conexão! Mineração e ataques pausados até reconectar.", "alert");
        }
    } else if (armaEquipada.style === "bow" && !player.dead && !uiBloqueandoAtaque) {
        if (tentandoAtacar && totalFlechas > 0 && !player.attacking) {
            player.bowCharge = Math.min(1.0, (player.bowCharge || 0) + 0.03 * dtSafe);
            if (player.bowCharge >= 0.12 && (player._bowStage || 0) < 1) {
                player._bowStage = 1;
                tocarSom(SONS.arco_esticar);
            } else if (player.bowCharge >= 0.55 && player._bowStage < 2) {
                player._bowStage = 2;
                tocarSom(SONS.arco_esticar);
            }
        } else if (tentandoAtacar && totalFlechas <= 0 && !player.attacking && player.atkTimer <= 0) {
            player.atkTimer = 25;
            tocarSom(SONS.erro);
            if (!hintSystem.activeAlert) hintSystem.show("Você está sem flechas!", "alert");
            player.bowCharge = 0;
            player._bowStage = 0;
        } else if (!tentandoAtacar && player.bowCharge > 0) {
            shootArrowCharged(player.bowCharge);
            player.attacking = true;
            player.atkTimer = armaEquipada.speed;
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
        const w = armaEquipada;

        if (w.style !== "bow" && w.style !== "fishing_rod") {
            player.attacking = true;
            player.atkTimer = w.speed;
            player.attackProgress = 1;
            if (w.style === "hand") player._handSide = player._handSide === 1 ? -1 : 1;
            tocarSom(SONS.swing);

            const startDist = Math.min(14, w.range * 0.4);
            const sx = player.x + Math.cos(player.angle) * startDist;
            const sy = player.y + Math.sin(player.angle) * startDist;
            const hx = player.x + Math.cos(player.angle) * w.range;
            const hy = player.y + Math.sin(player.angle) * w.range;

            const checarArbustoGolpe = (b) => {
                if (b.dead) return false;
                const maxReach = b.r + 25;
                if (distPontoSegmento(b.x, b.y, sx, sy, hx, hy) >= maxReach) return false;

                if (w.style === "torch") {
                    if (state.isRaining) {
                        tocarSom(SONS.erro);
                        if (!hintSystem.activeAlert) hintSystem.show("A chuva impede de queimar arbustos!", "alert");
                        return true;
                    }
                    if (!b.burning && b._bushIdx !== undefined) {
                        enviarEvento("ignite-bush", { bushIdx: b._bushIdx });
                        return true;
                    }
                    return false;
                }
                if (!b.hasFruit || b.burning) return false;

                let fruitId = "blueberry";
                let fruitCount = 3;
                if (b.variant === "grape") { fruitId = "grape"; fruitCount = 1; }
                else if (b.variant === "pepper") { fruitId = "pepper"; fruitCount = 1; }

                if (espacoDisponivelPara(fruitId) >= fruitCount && adicionarAoInventario(fruitId, fruitCount)) {
                    b.hasFruit = false;
                    if (b._bushIdx !== undefined) enviarArbustoColhido(b._bushIdx);
                    spawnTextoFlutuante(hx, hy - 14, `+${fruitCount}`, b.fruitColor || "#4f6ef7", fruitId);
                    tocarSom(fruitId === "blueberry" ? SONS.comer_mirtilo : SONS.fruta);
                    createParticles(hx, hy, b.fruitColor || "#4f6ef7", 8, 1, null, true);
                } else {
                    tocarInventarioCheio();
                    hintSystem.show("INVENTÁRIO CHEIO!", "alert");
                }
                return true;
            };

            acharArbustoPerto((sx + hx) * 0.5, (sy + hy) * 0.5, 70 + w.range * 0.5, checarArbustoGolpe);

            const comTochaNaMao = (w.style === "torch");
            const aplicarDanoEnt = state.isMultiplayer ? enviarDanoEntidade : localSimHitEntity;

            // Combate contra entidades vem antes para proteger suas construções durante batalhas
            const acertouZumbi = acertarEntidades(state.zombies, "zombie", {
                sx, sy, hx, hy, dano: w.damage * luaMult("dano"), comTochaNaMao,
                ativoFn: (z) => z.active, raioPadrao: 22, margem: 15, corSangue: "#6aff6a"
            });
            const acertouOnca = acertarEntidades(jaguars, "jaguar", {
                sx, sy, hx, hy, dano: w.damage, comTochaNaMao,
                ativoFn: (j) => j.alive, raioPadrao: 25, margem: 15, corSangue: "#d3a625"
            });
            const acertouLobo = acertarEntidades(state.wolves, "wolf", {
                sx, sy, hx, hy, dano: w.damage, comTochaNaMao,
                ativoFn: (lw) => lw.alive, raioPadrao: 20, margem: 15, corSangue: "#90a4ae"
            });
            acertarEntidades(birds, "bird", {
                sx, sy, hx, hy, dano: w.damage, comTochaNaMao,
                ativoFn: passaroAcertavelNoMelee, raioPadrao: 10, margem: 18, corSangue: "#ff0000", podeQueimar: false
            });
            const acertouAnimal = acertarEntidades(state.animals, "animal", {
                sx, sy, hx, hy, dano: w.damage, comTochaNaMao,
                ativoFn: (ani) => ani.alive && !ani.isInHole, raioPadrao: 15, margem: 15, corSangue: "#fce4ec"
            });
            if (w.style !== "hoe" && w.style !== "hammer") {
                acertarEntidades(fishes, "fish", {
                    sx, sy, hx, hy, dano: w.damage, comTochaNaMao,
                    ativoFn: (f) => f.alive && !f.presoNoAnzol, raioPadrao: 13, margem: 18,
                    corSangue: "#4fc3f7", sfx: SONS.agua_anzol, ehAgua: true, podeQueimar: false
                });
            }

            let acertouPvP = false;
            for (const id in otherPlayers) {
                const op = otherPlayers[id];
                if (!op || op.dead) continue;
                if (op.clanId && player.clanId && op.clanId === player.clanId) continue;
                const distHit = distPontoSegmento(op.x, op.y, sx, sy, hx, hy);
                if (distHit < 40) {
                    acertouPvP = true;
                    op.hitTimer = 8;
                    causarDanoPvP(id, w.damage, comTochaNaMao);
                    tocarSom(SONS.acerto, { x: op.x, y: op.y });
                    createParticles(hx, hy, "#ff4d4d", 6, 1.0, player.angle, true);
                    if (comTochaNaMao) createParticles(op.x, op.y, "#ff5722", 6, 1.1);
                }
            }

            const acertouCombate = acertouZumbi || acertouOnca || acertouLobo || acertouPvP || acertouAnimal;
            if (acertouCombate) state._ultimoCombateAt = agora;
            const emBatalha = acertouCombate || (agora - (state._ultimoCombateAt || 0) < 1500);

            for (let i = 0; i < rabbitHoles.length; i++) {
                const h = rabbitHoles[i];
                if (distPontoSegmento(h.x, h.y, sx, sy, hx, hy) < (h.r || 18) + 16) {
                    h._hitUntil = agora + 5000;
                    tocarSom(SONS.plantar);
                    createParticles(hx, hy, "#6d4c41", 6, 0.9, player.angle);
                    aplicarDanoEnt("hole", h.id, w.damage);
                }
            }
            for (let i = 0; i < birdNests.length; i++) {
                const n = birdNests[i];
                if (distPontoSegmento(n.x, n.y, sx, sy, hx, hy) < (n.r || 16) + 14) {
                    tocarSom(SONS.madeira);
                    createParticles(hx, hy, "#8d6e63", 5, 0.8, player.angle);
                    aplicarDanoEnt("nest", n.id, w.damage);
                }
            }

            const mx = (sx + hx) * 0.5, my = (sy + hy) * 0.5;
            const recursosPertoDoGolpe = SpatialGrid.getNearby(mx, my);
            for (let i = 0; i < recursosPertoDoGolpe.length; i++) {
                const res = recursosPertoDoGolpe[i];
                if (!res.alive) continue;
                const reach = (res.r || 20) + 15;
                if (distPontoSegmento(res.x, res.y, sx, sy, hx, hy) > reach) continue;

                if (res.type === "tree" || res.type === "palm") {
                    if (w.style === "axe" || w.style === "hand") {
                        res.hp -= w.damage;
                        tocarSom(SONS.madeira);
                        createParticles(hx, hy, res.type === "tree" ? (res.snowy && Math.random() < 0.4 ? "#e4f1fb" : "#6d4c41") : "#27ae60", 6, 1.0, player.angle);

                        if (res.hp <= 0) {
                            tocarSom(SONS.arvoreCaiu, { x: res.x, y: res.y });
                            if (res._mapIdx !== undefined) enviarRecursoDestruido(res._mapIdx, res.type);
                            res.alive = false;
                            res.respawnTimer = 0;
                            state.screenShake = Math.max(state.screenShake, 11);

                            const faseR = res.stage ?? 2;
                            if (res.type === "tree") {
                                const ehPinheiro = (res.yield || 1) >= 3;
                                let madeiraGanha = faseR === 0 ? (ehPinheiro ? 2 : 1) : (faseR === 1 ? (ehPinheiro ? 3 : 2) : (ehPinheiro ? 4 : 2));
                                let gravetoGanho = faseR === 2 ? 2 : (faseR === 1 && !ehPinheiro && Math.random() < 0.5 ? 2 : 1);
                                if (res.snowy) {
                                    if (Math.random() < 0.45) madeiraGanha += 1;
                                    if (Math.random() < 0.55) gravetoGanho += 1;
                                    createParticles(res.x, res.y, "#e4f1fb", 7, 1.1, player.angle);
                                }
                                adicionarAoInventario("wood", madeiraGanha);
                                adicionarAoInventario("sticks", gravetoGanho);
                                spawnTextoFlutuante(res.x, res.y - 24, `+${madeiraGanha}`, "#d7a86e", "wood", `+${gravetoGanho}`, "sticks");
                                if (res.hasHive) {
                                    adicionarAoInventario("honeycomb", 1);
                                    createParticles(res.x, res.y, "#f1c40f", 10, 1.2, player.angle);
                                    spawnTextoFlutuante(res.x, res.y - 50, "+1", "#ffd54f", "honeycomb");
                                }
                                if (res.hasApples && faseR >= 1) {
                                    const qtdMaca = faseR >= 2 ? 2 : 1;
                                    adicionarAoInventario("apple", qtdMaca);
                                    createParticles(res.x, res.y, "#e53935", 8, 1.1, player.angle);
                                    spawnTextoFlutuante(res.x, res.y - 44, `+${qtdMaca}`, "#ff6b6b", "apple");
                                }
                            } else {
                                const madPalma = faseR === 2 ? 2 : 1;
                                adicionarAoInventario("wood", madPalma);
                                adicionarAoInventario("sticks", 1);
                                spawnTextoFlutuante(res.x, res.y - 24, `+${madPalma}`, "#d7a86e", "wood", "+1", "sticks");
                                if (faseR >= 1) {
                                    adicionarAoInventario("coconut", 1);
                                    createParticles(res.x, res.y, "#ffffff", 8, 1.2, player.angle);
                                }
                            }
                        } else if (res._mapIdx !== undefined) {
                            enviarRecursoDanificado(res._mapIdx, res.hp);
                        }
                    } else if (w.style === "torch") {
                        if (state.isRaining) {
                            tocarSom(SONS.erro);
                            if (!hintSystem.activeAlert) hintSystem.show("A chuva impede de queimar árvores!", "alert");
                        } else if (!res.burning && res._mapIdx !== undefined) {
                            enviarEvento("ignite-tree", { mapIdx: res._mapIdx });
                            tocarSom(SONS.tocha_equipar, { x: res.x, y: res.y });
                        }
                    }
                } else if (res.type === "stone" || res.type === "coal" || res.type === "iron" || res.type === "gold" || res.type === "diamond") {
                    if (w.style === "pickaxe") {
                        if (res.type === "diamond" && (w.tier || 0) < 4) {
                            feedbackFerramentaFraca(
                                hx, hy,
                                "Você precisa de uma picareta de ferro para minerar diamante!",
                                "#00e5ff"
                            );
                        } else if ((w.tier || 0) < 2 && (res.type === "gold" || res.type === "iron")) {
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
                                const qtdMinerio = qtdMinerioDrop(res.type, faseMin);
                                spawnTextoFlutuante(res.x, res.y - 20, `+${qtdMinerio}`, corPart, res.type);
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
                    } else if (!emBatalha && (res.type === "iron" || res.type === "gold" || res.type === "diamond")) {
                        feedbackFerramentaFraca(
                            hx, hy,
                            res.type === "diamond" ? "Use uma picareta de ferro para minerar diamante!"
                                : (res.type === "gold" ? "Use uma picareta para minerar ouro!" : "Use uma picareta para minerar ferro!"),
                            res.type === "diamond" ? "#00e5ff" : (res.type === "gold" ? "#FFD700" : "#cfd8dc")
                        );
                    }
                } else if (ESTRUTURAS_DESTRUTIVEIS.has(res.type)) {
                    if (w.style === "hammer") {
                        const maxHp = res.maxHp || 400;
                        if (res.hp < maxHp) {
                            const antesRep = res.hp;
                            res.hp = Math.min(maxHp, res.hp + (w.repairAmount || 45));
                            const ganhoRep = Math.round(res.hp - antesRep);
                            if (ganhoRep > 0) {
                                const hamId = player.slots[state.activeSlot]?.id || "repair_hammer";
                                spawnTextoFlutuante(res.x, res.y - 22, `+${ganhoRep}`, "#2ecc71", hamId);
                            }
                            res._hpSom = res.hp;
                            tocarMarteloReparo(res.x, res.y);
                            createParticles(hx, hy, "#2ecc71", 6, 1.0, player.angle);
                            createParticles(hx, hy, "#f1c40f", 4, 0.8, player.angle);
                            if (res.id) enviarDanoEstrutura(res.id, res.hp);
                        } else {
                            tocarSom(SONS.selecionar);
                        }
                    } else if (!emBatalha || !ehMeuOuDoCla(res)) {
                        res.hp -= w.damage;
                        res._hpSom = res.hp;
                        if (res.hp > 0) tocarSom(SONS.estrutura_dano);
                        createParticles(hx, hy, (res.type === "campfire" || res.type === "campfire_coal") ? "#e67e22" : "#8d6e63", 5, 1.0, player.angle);
                        if (res.hp <= 0) {
                            if (state.isMultiplayer && res.id) enviarDanoEstrutura(res.id, 0, w.damage);
                            destruirEstrutura(res);
                        } else if (res.id) {
                            enviarDanoEstrutura(res.id, res.hp, w.damage);
                        }
                    }
                }
            }

            if (w.style === "torch") {
                const inicioDin = state._staticResCount || 0;
                for (let i = inicioDin; i < state.resources.length; i++) {
                    const res = state.resources[i];
                    if (!res.alive || res.type !== "plantacao" || res.burning) continue;
                    const dx = hx - res.x, dy = hy - res.y, rLim = res.r + 22;
                    if (dx * dx + dy * dy < rLim * rLim) {
                        if (state.isRaining) {
                            tocarSom(SONS.erro);
                            if (!hintSystem.activeAlert) hintSystem.show("A chuva impede de queimar plantações!", "alert");
                        } else {
                            enviarEvento("ignite-plantation", { id: res.id });
                        }
                        break;
                    }
                }
            }

            let plantacaoColhida = false;
            let temObstaculoPlantacao = false;
            if (w.style !== "torch") {
                const inicioDin = state._staticResCount || 0;
                for (let i = inicioDin; i < state.resources.length; i++) {
                    const res = state.resources[i];
                    if (!res.alive || res.type !== "plantacao") continue;
                    if (res.ready && !res.burning && distPontoSegmento(res.x, res.y, sx, sy, hx, hy) < (res.r || 22) + 18) {
                        enviarEvento("harvest-plantation", { id: res.id });
                        plantacaoColhida = true;
                        break;
                    }
                    const dx = hx - res.x, dy = hy - res.y, rObs = (res.r || 20) + 15;
                    if (dx * dx + dy * dy < rObs * rObs) temObstaculoPlantacao = true;
                }
            }

            if (!plantacaoColhida && w.style === "hoe") {
                    const slotSemente = encontrarSlotSemente();
                    let temObstaculo = temObstaculoPlantacao;
                    if (!temObstaculo) {
                        const pertoObs = SpatialGrid.getNearby(hx, hy);
                        for (let i = 0; i < pertoObs.length; i++) {
                            const res = pertoObs[i];
                            if (!res.alive) continue;
                            const dx = hx - res.x, dy = hy - res.y, rObs = (res.r || 20) + 15;
                            if (dx * dx + dy * dy < rObs * rObs) { temObstaculo = true; break; }
                        }
                    }
                    if (!temObstaculo) {
                        temObstaculo = Boolean(acharArbustoPerto(hx, hy, 60, (b) => {
                            if (b.dead) return false;
                            const dx = hx - b.x, dy = hy - b.y, rObs = (b.r || 20) + 15;
                            return dx * dx + dy * dy < rObs * rObs;
                        }));
                    }
                    const naAgua = isInRiver(hx, hy);
                    const naAreia = isInSand(hx, hy);
                    const naNeve = isInColdBiome(hx, hy);

                    if (slotSemente !== -1 && !temObstaculo && !naAgua) {
                        if (naAreia || naNeve) {
                            tocarSom(SONS.erro);
                            hintSystem.show(naNeve ? "NÃO DÁ PARA PLANTAR NA NEVE!" : "NÃO DÁ PARA PLANTAR NA AREIA!", "alert");
                        } else {
                            const item = player.slots[slotSemente];
                            const fruitId = item.id;
                            item.count--;
                            if (item.count <= 0) player.slots[slotSemente] = null;
                            createParticles(hx, hy, "#8d6e63", 6, 0.8, player.angle);
                            tocarSom(SONS.semente);
                            enviarEvento("plant-seed", { x: hx, y: hy, fruitId });
                        }
                    } else if (!temObstaculo && !naAgua && !naAreia && !naNeve && slotSemente === -1) {
                        tocarSom(SONS.erro);
                        hintSystem.show("PRECISA DE UMA FRUTA NA MOCHILA PRA PLANTAR!", "alert");
                    }
            }
        }
    }

    if (state.screenShake > 0) {
        state.screenShake = Math.max(0, state.screenShake - 0.4 * dtSafe);
    }

    if (player.atkTimer > 0) {
        if (armaEquipada.style === "fishing_rod" && state.isFishing) {
            player.atkTimer = Math.max(player.atkTimer, 60);
        } else {
            player.atkTimer -= dtSafe;
            if (player.atkTimer <= 0) { player.atkTimer = 0; player.attacking = false; }
        }
    }

    if (player.attackProgress > 0) {
        player.attackProgress -= 0.06 * dtSafe;
        if (player.attackProgress < 0) player.attackProgress = 0;
    }
}

// 🎣 Pesca
export function atualizarPesca(dtSafe = Math.min(Math.max(state.dt || 0, 0), 4)) {
    if (player.attacking && weapons[player.weapon]?.style === "fishing_rod") {
        const ax = player.anzolDestX, ay = player.anzolDestY;
        const dx = ax != null ? player.x - ax : 0;
        const dy = ay != null ? player.y - ay : 0;
        if (ax == null || ay == null || dx * dx + dy * dy > 62500) {
            resetPesca(true);
        } else if (isInRiver(ax, ay)) {
            if (!state.isFishing) {
                state.isFishing = true;
                state.fishBite = false;
            }
            player.attackProgress = 1;

            if (state.fishBite && !pescaGame.ativa) iniciarMinigamePesca();
            if (pescaGame.ativa) atualizarMinigamePesca(dtSafe);

            if (Math.random() < (state.fishBite ? 0.8 : 0.15)) {
                createParticles(ax, ay, "rgba(255,255,255,0.7)", 1, 0.4);
            }
        } else {
            resetPesca(false);
        }
    } else if (state.isFishing) {
        resetPesca(false);
        player.attacking = false;
        player.atkTimer = 0;
    }
}
