// MUSICA PROCEDURAL: ponto de entrada (loop principal, iniciar e parar)
import './musica/trilhas/index.js';
import {
    pararDroneAmbiente,
    getAudioContext,
    tocarStinger,
    atualizarSomTocha,
    atualizarSomRio,
    tocarCoroDaManha,
    atualizarSomAbelhas,
    garantirVentoMenu,
    iniciarVentoMenu,
    pararVentoMenu,
    atualizarSomArco,
    atualizarSomArbustoQueimando,
    atualizarAmbienteCabana,
    atualizarAmbienteFrio,
    atualizarSomLava,
    tocarSobreviveuLuaDeSangue
} from './sounds.js';
import { jaguars, state } from '../core/state.js';
import { player } from '../entities/player.js';
import { getMeuSocketId } from '../net/multiplayer.js';
import { estaNoBiomaFrio, obterBiomaMusical, reiniciarCacheBioma } from './musica/bioma.js';
import { ordens, misturas } from './musica/selecao.js';
import { S } from './musica/estado.js';
import { tocarDespedida, planejar } from './musica/planejador.js';
import { iniciarFadeOutSaida, resetarTransicaoMusical } from './musica/transicao.js';
import { reiniciarNovosSons, estadoPassaros } from './musica/sons/fauna.js';
import { vozesZumbi } from './musica/sons/zumbis.js';
import { gerenciarAmbiente } from './musica/sons/ambiente.js';

export { iniciarVentoMenu };
export { definirBiomaFrio, estaNoBiomaFrio, estaNoBiomaPantano, estaNoBiomaFloresta, obterBiomaMusical } from './musica/bioma.js';
export { iniciarDroneDiurno, pararDroneDiurno, iniciarDroneNoturno, pararDroneNoturno, gerenciarSonsNoturnos, gerenciarSonsDiurnos } from './musica/natureza.js';
export { definirRegiaoMusical } from './musica/selecao.js';

let ultimoSangue = false;
let ultimoBioma = null;
let biomaCandidato = null;
let biomaCandidatoDesdeMs = 0;
let ultimoStingerBiomaMs = 0;
let chefeAnterior = null;
let coroManhaTimer = null;

function limparCoroManha() {
    if (coroManhaTimer) {
        clearTimeout(coroManhaTimer);
        coroManhaTimer = null;
    }
}

function tick() {
    let proximo = 60;
    try {
        if (!state.isGameStarted || player.dead) {
            if (state.isGameStarted && player.dead && tocarDespedida()) {
                proximo = 60;
            } else {
                S.tProx = 0;
                proximo = 500;
            }
            limparCoroManha();
            S.cfgAtual = null;
            S.pedirVitoria = false;
            atualizarSomTocha(false);
            atualizarSomRio(false);
            atualizarSomAbelhas(false);
            atualizarAmbienteCabana(false);
            atualizarSomArbustoQueimando(false);
            atualizarSomArco(0);
            atualizarAmbienteFrio(false);
            atualizarSomLava(false);
            S.chefeMusica = null;
            chefeAnterior = null;
            S.chefeDerrotado = false;
            S.ultimaChegadaSangue = 0;
            ultimoBioma = null;
            biomaCandidato = null;
            biomaCandidatoDesdeMs = 0;
            S.biomaConfirmado = null;
            S.transicaoBiomaAtiva = false;
            S.biomaStingerPendente = null;
            S.estavaNaCabana = null;
            estadoPassaros.clear();
            reiniciarNovosSons();
            reiniciarCacheBioma();
            resetarTransicaoMusical();
            if (!state.isGameStarted) garantirVentoMenu();
            vozesZumbi.clear();
            S.zumbiIniciado = false;
            S.mordeuAntes = false;
            S.ultimoDia = null;
        } else {
            if (S.barrasMorte > 0) {
                S.barrasMorte = 0;
                S.barra = 0;
                S.passo = 0;
                S.repeticoesCiclo = 0;
                S.tProx = 0;
            }
            const ctx = getAudioContext();
            const agora = ctx.currentTime;
            const agoraMs = Date.now();
            pararVentoMenu();
            gerenciarAmbiente(agoraMs);

            const meuId = getMeuSocketId();
            let perseguicao = null;
            for (let ji = 0; ji < jaguars.length; ji++) {
                const j = jaguars[ji];
                if (j && j.alive !== false && (j.chasingPlayerId === meuId || j.cp === meuId)) {
                    if (j.isBlackMiniBoss || j.mb) { perseguicao = 'pantera'; break; }
                    if (j.isSabertooth || j.st) { perseguicao = 'sabre'; }
                    else if (!perseguicao) { perseguicao = 'onca'; }
                }
            }
            let lobosPerto = 0;
            let loboAlfa = false;
            if (!perseguicao && Array.isArray(state.wolves) && !player.inCabin) {
                const px = Number(player.x), py = Number(player.y);
                for (let wi = 0; wi < state.wolves.length; wi++) {
                    const w = state.wolves[wi];
                    if (!w || w.alive === false) continue;
                    const cacando = w.packTargetPid !== undefined
                        ? w.packTargetPid === meuId
                        : (w.mode && w.mode !== 'patrol' && w.mode !== 'flee');
                    if (!cacando) continue;
                    const dx = w.x - px, dy = w.y - py;
                    if (dx * dx + dy * dy <= 560 * 560) {
                        lobosPerto++;
                        if (w.isAlpha || w.al) loboAlfa = true;
                    }
                }
                if (lobosPerto > 0) perseguicao = 'lobo';
            }
            S.lobosCacando = lobosPerto;
            S.loboAlfa = loboAlfa;
            const onca = Boolean(perseguicao);

            const sangue = !!state.isBloodMoon;
            if (S.ultimoDia === null) {
                S.ultimoDia = state.isDay;
                ultimoSangue = sangue;
            }
            const mudouDia = state.isDay !== S.ultimoDia;
            const mudouSangue = sangue !== ultimoSangue;
            S.ultimoDia = state.isDay;
            ultimoSangue = sangue;

            if (sangue) S.houveLuaSangue = true;
            const venceuLua = S.houveLuaSangue && state.isDay && !sangue;
            if (venceuLua) {
                S.houveLuaSangue = false;
                S.pedirVitoria = true;
                S.cfgAtual = null;
                tocarSobreviveuLuaDeSangue();
            }
            if (mudouDia && state.isDay) {
                limparCoroManha();
                coroManhaTimer = setTimeout(() => {
                    coroManhaTimer = null;
                    if (state.isGameStarted && !player.dead) tocarCoroDaManha();
                }, venceuLua ? 5500 : 3200);
            }

            const chuvaAgora = !!state.isRaining;
            if (S.ultimaChuva === null) S.ultimaChuva = chuvaAgora;
            if (chuvaAgora !== S.ultimaChuva) {
                S.ultimaChuva = chuvaAgora;
                if (!onca) tocarStinger(chuvaAgora ? 'chuva_inicio' : 'chuva_fim');
            }

            const biomaBruto = estaNoBiomaFrio() ? 'frio' : obterBiomaMusical(agoraMs);
            if (ultimoBioma === null) {
                ultimoBioma = biomaBruto;
                biomaCandidato = biomaBruto;
                biomaCandidatoDesdeMs = agoraMs;
                S.biomaConfirmado = biomaBruto;
            }
            if (biomaBruto !== biomaCandidato) {
                biomaCandidato = biomaBruto;
                biomaCandidatoDesdeMs = agoraMs;
            }
            // So confirma mudanca de bioma apos permanecer 2,2s dentro dele (evita trocas ao raspar bordas)
            let mudouBioma = false;
            let biomaAnterior = ultimoBioma;
            if (biomaBruto !== ultimoBioma && (agoraMs - biomaCandidatoDesdeMs) >= 2200) {
                mudouBioma = true;
                biomaAnterior = ultimoBioma;
                ultimoBioma = biomaBruto;
                S.biomaConfirmado = biomaBruto;
            }

            if (!state.musicEnabled) {
                S.tProx = 0;
                proximo = 200;
            } else {
                if (S.tProx === 0 || S.tProx < agora - 0.15) {
                    S.tProx = agora + 0.06;
                    S.passo = 0;
                }

                if (onca && (state.estadoPerseguicao !== "cacando" || S.perseguicaoTipo !== perseguicao) && S.tProx > agora + 0.5) {
                    S.tProx = agora + 0.05;
                    S.passo = 0;
                    state.tocandoEsperanca = false;
                    S.notaIdx = 0;
                }

                if ((mudouDia || mudouSangue) && !S.chefeMusica && !onca && state.estadoPerseguicao === "normal") {
                    S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.notaIdx = 0;
                    state.tocandoEsperanca = false;
                    if (mudouDia) {
                        S.musicaIdx++;
                        const stinger = state.isDay
                            ? (Math.random() < 0.5 ? 'amanhecer2' : 'amanhecer')
                            : (sangue ? null : (Math.random() < 0.5 ? 'anoitecer2' : 'anoitecer'));
                        if (venceuLua) {
                            S.tProx = agora + 6.0;
                        } else if (stinger) {
                            tocarStinger(stinger);
                            S.tProx = agora + 2.4;
                        } else {
                            S.tProx = Math.min(S.tProx, agora + 0.4);
                        }
                    } else {
                        S.tProx = venceuLua ? agora + 6.0 : Math.min(S.tProx, agora + 0.4);
                    }
                }

                const chefeAgora = S.chefeMusica ? S.chefeMusica.tipo : null;
                if (chefeAgora !== chefeAnterior) {
                    S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.notaIdx = 0;
                    S.cfgAtual = null;
                    state.tocandoEsperanca = false;
                    state.estadoPerseguicao = "normal";
                    if (chefeAgora) {
                        tocarStinger('boss_' + chefeAgora);
                        S.tProx = agora + 0.85;
                    } else if (S.chefeDerrotado) {
                        tocarStinger('boss_vitoria');
                        S.tProx = agora + 4.5;
                    } else {
                        S.tProx = Math.min(S.tProx, agora + 0.8);
                    }
                    chefeAnterior = chefeAgora;
                }
                S.chefeDerrotado = false;

                if (mudouBioma && !S.chefeMusica && !onca && !sangue && state.estadoPerseguicao === "normal") {
                    // Inicia fade-out suave da musica atual sem cortar o compasso no meio
                    S.transicaoBiomaAtiva = true;
                    S.biomaStingerPendente = null;
                    iniciarFadeOutSaida(1.8);
                    if (agoraMs - ultimoStingerBiomaMs > 8000) {
                        if (ultimoBioma === 'frio' || biomaAnterior === 'frio') {
                            ultimoStingerBiomaMs = agoraMs;
                            S.biomaStingerPendente = ultimoBioma === 'frio' ? 'frio_entrar' : 'frio_sair';
                        } else if (ultimoBioma === 'pantano' || biomaAnterior === 'pantano') {
                            ultimoStingerBiomaMs = agoraMs;
                            S.biomaStingerPendente = ultimoBioma === 'pantano' ? 'pantano_entrar' : 'pantano_sair';
                        }
                    }
                }

                let n = 0;
                while (S.tProx < agora + 0.35 && n++ < 8) planejar(perseguicao);
            }
        }
    } catch (e) {}
    state.melodiaInterval = setTimeout(tick, proximo);
}

export function iniciarMusicaProcedural() {
    if (state.melodiaInterval) return;
    let idxInicial = (Math.random() * 60) | 0;
    if (idxInicial % 5 === 2) idxInicial++; // comeca sempre por uma trilha normal variada, nao por obra
    S.musicaIdx = idxInicial;
    S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.notaIdx = 0;
    S.perseguicaoTipo = null; S.lobosCacando = 0; S.loboAlfa = false;
    reiniciarNovosSons();
    reiniciarCacheBioma();
    resetarTransicaoMusical();
    ordens.clear();
    misturas.clear();
    S.baseAtual = null; S.pedirVitoria = false; S.barrasMorte = 0;
    S.tProx = 0; S.arpK = 0; S.ultimoM = null; S.motivo = null; S.ultimoDia = null; ultimoSangue = false;
    S.cfgAtual = null; ultimoBioma = null; biomaCandidato = null; biomaCandidatoDesdeMs = 0; ultimoStingerBiomaMs = 0;
    S.biomaConfirmado = null; S.transicaoBiomaAtiva = false; S.biomaStingerPendente = null;
    S.chefeMusica = null; chefeAnterior = null; S.chefeDerrotado = false; S.ultimaChegadaSangue = 0;
    S.zumbisPerto = 0; S.zumbiMaisPerto = Infinity; S.hpBaixo = false; S.proxCoracao = 0; S.ultimaChuva = null;
    state.estadoPerseguicao = "normal";
    state.passoPerseguicao = 0;
    state.fadeAcalmandoPasso = 0;
    state.tocandoEsperanca = false;
    tick();
}

export function pararMusicaProcedural() {
    limparCoroManha();
    pararDroneAmbiente();
    atualizarSomTocha(false);
    atualizarSomRio(false);
    atualizarSomAbelhas(false);
    atualizarAmbienteCabana(false);
    atualizarSomArbustoQueimando(false);
    atualizarSomArco(0);
    atualizarAmbienteFrio(false);
    atualizarSomLava(false);
    if (state.melodiaInterval) {
        clearTimeout(state.melodiaInterval);
        state.melodiaInterval = null;
    }
}