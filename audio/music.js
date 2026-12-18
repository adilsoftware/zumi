// 🎵 MÚSICA PROCEDURAL: ponto de entrada (loop principal, iniciar e parar)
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
import { estaNoBiomaFrio } from './musica/bioma.js';
import { ordens, misturas } from './musica/selecao.js';
import { S } from './musica/estado.js';
import { tocarDespedida, planejar } from './musica/planejador.js';
import { reiniciarNovosSons, estadoPassaros } from './musica/sons/fauna.js';
import { vozesZumbi } from './musica/sons/zumbis.js';
import { gerenciarAmbiente } from './musica/sons/ambiente.js';

// 🍃 chame uma vez ao carregar a tela inicial: o vento calmo começa no primeiro clique/toque/tecla
export { iniciarVentoMenu };
// o resto do jogo continua importando tudo daqui
export { definirBiomaFrio, estaNoBiomaFrio } from './musica/bioma.js';
export { iniciarDroneDiurno, pararDroneDiurno, iniciarDroneNoturno, pararDroneNoturno, gerenciarSonsNoturnos, gerenciarSonsDiurnos } from './musica/natureza.js';
export { definirRegiaoMusical } from './musica/selecao.js';

let ultimoSangue = false;
let ultimoFrio = null;
let chefeAnterior = null;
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
            S.cfgAtual = null; S.pedirVitoria = false;
            atualizarSomTocha(false);
            atualizarSomRio(false);
            atualizarSomAbelhas(false);
            atualizarAmbienteCabana(false);
            atualizarSomArbustoQueimando(false);
            atualizarSomArco(0);
            atualizarAmbienteFrio(false);
            atualizarSomLava(false);
            S.chefeMusica = null; chefeAnterior = null; S.chefeDerrotado = false; S.ultimaChegadaSangue = 0;
            ultimoFrio = null;
            S.estavaNaCabana = null;
            estadoPassaros.clear();
            reiniciarNovosSons();
            if (!state.isGameStarted) garantirVentoMenu(); // menu inicial: ventinho de floresta (após o 1º clique)
            vozesZumbi.clear();
            S.zumbiIniciado = false;
            S.mordeuAntes = false;
            S.ultimoDia = null;
        } else {
            if (S.barrasMorte > 0) { S.barrasMorte = 0; S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.tProx = 0; }
            const ctx = getAudioContext();
            const agora = ctx.currentTime;
            pararVentoMenu(); // partida em andamento: o vento do menu sai de cena
            gerenciarAmbiente(Date.now());

            const meuId = getMeuSocketId();
            let onca = false;
            for (let ji = 0; ji < jaguars.length; ji++) {
                const j = jaguars[ji];
                if (j.alive && (j.chasingPlayerId === meuId || j.cp === meuId)) {
                    onca = true;
                    break;
                }
            }

            // Detecta transições (sempre atualiza os marcadores, mesmo com música desligada)
            const sangue = !!state.isBloodMoon;
            if (S.ultimoDia === null) { S.ultimoDia = state.isDay; ultimoSangue = sangue; }
            const mudouDia = state.isDay !== S.ultimoDia;
            const mudouSangue = sangue !== ultimoSangue;
            S.ultimoDia = state.isDay;
            ultimoSangue = sangue;
            // 🌅 sobreviveu à Lua de Sangue: comemora quando o dia chega
            if (sangue) S.houveLuaSangue = true;
            const venceuLua = S.houveLuaSangue && state.isDay && !sangue;
            if (venceuLua) { S.houveLuaSangue = false; S.pedirVitoria = true; S.cfgAtual = null; tocarSobreviveuLuaDeSangue(); }
            if (mudouDia && state.isDay) setTimeout(() => { if (state.isGameStarted && !player.dead) tocarCoroDaManha(); }, venceuLua ? 5500 : 3200);
            const chuvaAgora = !!state.isRaining;
            if (S.ultimaChuva === null) S.ultimaChuva = chuvaAgora;
            if (chuvaAgora !== S.ultimaChuva) {
                S.ultimaChuva = chuvaAgora;
                if (!onca) tocarStinger(chuvaAgora ? 'chuva_inicio' : 'chuva_fim');
            }

            // ❄️ entrou ou saiu do bioma de frio: troca a trilha na hora, com um toque de transição
            const frio = estaNoBiomaFrio();
            if (ultimoFrio === null) ultimoFrio = frio;
            const mudouFrio = frio !== ultimoFrio;
            ultimoFrio = frio;

            if (!state.musicEnabled) {
                S.tProx = 0;
                proximo = 200;
            } else {
                if (S.tProx === 0 || S.tProx < agora - 0.15) {
                    S.tProx = agora + 0.06;
                    S.passo = 0;
                }

                // Reage rápido à onça mesmo durante pausas longas
                if (onca && state.estadoPerseguicao !== "cacando" && S.tProx > agora + 0.5) {
                    S.tProx = agora + 0.05;
                    S.passo = 0;
                    state.tocandoEsperanca = false;
                    S.notaIdx = 0;
                }

                // Troca dia/noite ou início/fim da Lua de Sangue: stinger + música nova
                if ((mudouDia || mudouSangue) && !S.chefeMusica && !onca && state.estadoPerseguicao === "normal") {
                    S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.notaIdx = 0;
                    state.tocandoEsperanca = false;
                    if (mudouDia) {
                        S.musicaIdx++;
                        // na entrada da Lua de Sangue não toca a flauta calma do anoitecer
                        const stinger = state.isDay ? (Math.random() < 0.5 ? 'amanhecer2' : 'amanhecer') : (sangue ? null : (Math.random() < 0.5 ? 'anoitecer2' : 'anoitecer'));
                        if (venceuLua) {
                            S.tProx = agora + 6.0; // a fanfarra da vitória toca sozinha
                        } else if (stinger) {
                            tocarStinger(stinger);
                            S.tProx = agora + 3.0; // deixa o stinger respirar antes da trilha
                        } else {
                            S.tProx = Math.min(S.tProx, agora + 0.8);
                        }
                    } else {
                        S.tProx = venceuLua ? agora + 6.0 : Math.min(S.tProx, agora + 0.8);
                    }
                }

                // ⚔️ começo e fim da luta contra um chefe
                const chefeAgora = S.chefeMusica ? S.chefeMusica.tipo : null;
                if (chefeAgora !== chefeAnterior) {
                    S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.notaIdx = 0;
                    S.cfgAtual = null;
                    state.tocandoEsperanca = false;
                    state.estadoPerseguicao = "normal";
                    if (chefeAgora) {
                        tocarStinger('boss_' + chefeAgora);
                        S.tProx = agora + 1.1;
                    } else if (S.chefeDerrotado) {
                        tocarStinger('boss_vitoria');
                        S.tProx = agora + 5.0;
                    } else {
                        S.tProx = Math.min(S.tProx, agora + 1.5);
                    }
                    chefeAnterior = chefeAgora;
                }
                S.chefeDerrotado = false;

                if (mudouFrio && !S.chefeMusica && !onca && !sangue && state.estadoPerseguicao === "normal") {
                    S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.notaIdx = 0;
                    state.tocandoEsperanca = false;
                    tocarStinger(frio ? 'frio_entrar' : 'frio_sair');
                    S.tProx = agora + 2.2;
                }

                let n = 0;
                while (S.tProx < agora + 0.35 && n++ < 8) planejar(onca);
            }
        }
    } catch (e) {}
    state.melodiaInterval = setTimeout(tick, proximo);
}
export function iniciarMusicaProcedural() {
    if (state.melodiaInterval) return;
    S.musicaIdx = 0; S.barra = 0; S.passo = 0; S.repeticoesCiclo = 0; S.notaIdx = 0;
    reiniciarNovosSons();
    ordens.clear(); misturas.clear(); S.baseAtual = null; S.pedirVitoria = false; S.barrasMorte = 0;
    S.tProx = 0; S.melodiaBar = {}; S.arpK = 0; S.ultimoM = null; S.motivo = null; S.ultimoDia = null; ultimoSangue = false;
    S.cfgAtual = null; ultimoFrio = null; S.chefeMusica = null; chefeAnterior = null; S.chefeDerrotado = false; S.ultimaChegadaSangue = 0; S.zumbisPerto = 0; S.zumbiMaisPerto = Infinity; S.hpBaixo = false; S.proxCoracao = 0; S.ultimaChuva = null;
    state.estadoPerseguicao = "normal";
    state.passoPerseguicao = 0;
    state.fadeAcalmandoPasso = 0;
    state.tocandoEsperanca = false;
    tick();
}
export function pararMusicaProcedural() {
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
