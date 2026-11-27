// 🎵 MÚSICA PROCEDURAL E SONS AMBIENTE (drones, grilos, passarinhos)

import { iniciarDroneAmbiente, pararDroneAmbiente, tocarCantoDeGrilo, tocarNotaMelodia, tocarPioPassaro } from './sounds.js';
import { DAY_DURATION } from '../core/constants.js';
import { jaguars, state } from '../core/state.js';
import { player } from '../entities/player.js';
import { getMeuSocketId } from '../net/multiplayer.js';

export function iniciarDroneDiurno() {
    iniciarDroneAmbiente("day");
}
export function pararDroneDiurno() {
    pararDroneAmbiente();
}
export function iniciarDroneNoturno() {
    iniciarDroneAmbiente("night");
}
export function pararDroneNoturno() {
    pararDroneAmbiente();
}

export function gerenciarSonsNoturnos() {
    if (!state.isGameStarted || player.dead || state.isDay || state.isRaining) return;
    if (Math.random() < 0.008) {
        tocarCantoDeGrilo();
    }
}

export function gerenciarSonsDiurnos(passouUmSegundo) {
    if (!state.isGameStarted || player.dead || !state.isDay || state.isRaining) return;
    if (passouUmSegundo) {
        state.passaroSoundTimer++;
        if (state.passaroSoundTimer >= 14) {
            state.passaroSoundTimer = 0;
            if (Math.random() < 0.65) {
                tocarPioPassaro();
                if (Math.random() < 0.4) setTimeout(tocarPioPassaro, 220);
            }
        }
    }
}

export function iniciarMusicaProcedural() {
    if (state.melodiaInterval) return;

    // ☀️ FAIXAS DO DIA
    const trilhasDia = [
        [
            { f: 261.63, d: 1.4 }, { f: 329.63, d: 1.0 }, { f: 392.00, d: 1.2 }, { f: 523.25, d: 2.2 },
            { f: 329.63, d: 1.2 }, { f: 392.00, d: 1.0 }, { f: 493.88, d: 1.4 }, { f: 587.33, d: 2.0 },
            { f: 349.23, d: 1.2 }, { f: 440.00, d: 1.0 }, { f: 523.25, d: 1.4 }, { f: 659.25, d: 2.2 },
            { f: 392.00, d: 1.4 }, { f: 493.88, d: 1.2 }, { f: 587.33, d: 1.4 }, { f: 523.25, d: 3.5 }
        ],
        [
            { f: 440.00, d: 1.8 }, { f: 392.00, d: 1.5 }, { f: 329.63, d: 2.0 }, { f: 261.63, d: 2.8 },
            { f: 293.66, d: 1.4 }, { f: 349.23, d: 1.2 }, { f: 440.00, d: 1.8 }, { f: 392.00, d: 2.4 },
            { f: 329.63, d: 1.5 }, { f: 392.00, d: 1.5 }, { f: 523.25, d: 2.2 }, { f: 440.00, d: 3.2 }
        ],
        [
            { f: 523.25, d: 1.6 }, { f: 440.00, d: 1.4 }, { f: 392.00, d: 2.0 }, { f: 329.63, d: 2.5 },
            { f: 349.23, d: 1.5 }, { f: 392.00, d: 1.5 }, { f: 440.00, d: 2.0 }, { f: 523.25, d: 3.0 },
            { f: 659.25, d: 1.8 }, { f: 587.33, d: 1.5 }, { f: 523.25, d: 2.2 }, { f: 392.00, d: 4.0 }
        ]
    ];

    // 🌙 FAIXAS LONGAS DA NOITE
    const trilhasNoite = [
        [
            { f: 146.83, d: 2.6 }, { f: 174.61, d: 2.2 }, { f: 220.00, d: 2.8 }, { f: 233.08, d: 3.0 },
            { f: 220.00, d: 2.4 }, { f: 174.61, d: 2.5 }, { f: 164.81, d: 2.8 }, { f: 146.83, d: 3.5 },
            { f: 130.81, d: 2.8 }, { f: 146.83, d: 2.4 }, { f: 174.61, d: 2.8 }, { f: 220.00, d: 3.2 },
            { f: 196.00, d: 2.5 }, { f: 164.81, d: 2.8 }, { f: 146.83, d: 4.5 }
        ],
        [
            { f: 110.00, d: 3.0 }, { f: 130.81, d: 2.6 }, { f: 164.81, d: 2.8 }, { f: 155.56, d: 3.2 },
            { f: 146.83, d: 2.6 }, { f: 123.47, d: 2.8 }, { f: 110.00, d: 3.8 }, { f: 130.81, d: 2.8 },
            { f: 164.81, d: 3.0 }, { f: 220.00, d: 3.5 }, { f: 196.00, d: 2.8 }, { f: 164.81, d: 3.0 },
            { f: 130.81, d: 3.2 }, { f: 110.00, d: 5.0 }
        ]
    ];

    // 🌿 TEMA RARO DE ESPERANÇA (ESTILO GREEN HELL)
    const trilhaEsperancaGreenHell = [
        { f: 293.66, d: 0.9, w: 750 },
        { f: 349.23, d: 0.8, w: 750 },
        { f: 440.00, d: 1.5, w: 1400 },
        { f: 523.25, d: 0.9, w: 750 },
        { f: 440.00, d: 0.8, w: 750 },
        { f: 392.00, d: 0.8, w: 750 },
        { f: 440.00, d: 1.8, w: 1600 },

        { f: 392.00, d: 0.9, w: 750 },
        { f: 349.23, d: 0.8, w: 750 },
        { f: 329.63, d: 1.2, w: 1100 },
        { f: 293.66, d: 1.6, w: 1400 },
        { f: 261.63, d: 1.1, w: 900 },
        { f: 293.66, d: 3.2, w: 2800 },

        { f: 349.23, d: 0.9, w: 750 },
        { f: 392.00, d: 0.8, w: 750 },
        { f: 440.00, d: 1.2, w: 1100 },
        { f: 523.25, d: 1.1, w: 900 },
        { f: 587.33, d: 1.8, w: 1600 },
        { f: 523.25, d: 1.2, w: 1100 },
        { f: 440.00, d: 1.5, w: 1300 },
        { f: 392.00, d: 1.4, w: 1200 },
        { f: 293.66, d: 3.8, w: 3400 }
    ];

    // 🐆 RITMO CRAVADO DA ONÇA
    const ritmoOnca = [
        { f: 110.00, d: 0.22, w: 230 },
        { f: 110.00, d: 0.22, w: 230 },
        { f: 110.00, d: 0.22, w: 230 },
        { f: 146.83, d: 0.12, w: 125 },
        { f: 146.83, d: 0.12, w: 125 },
        { f: 164.81, d: 0.12, w: 125 },
        { f: 146.83, d: 0.12, w: 125 },
        { f: 130.81, d: 0.12, w: 125 },
        { f: 98.00,  d: 0.32, w: 360 }
    ];

    let musicaIdx = 0;
    let notaIdx = 0;
    let repeticoesCiclo = 0;

    function proximoPasso() {
        if (!state.isGameStarted || player.dead || !state.musicEnabled) {
            state.melodiaInterval = setTimeout(proximoPasso, 1000);
            return;
        }

        // 1. PERSEGUIÇÃO DA ONÇA (Exclusivamente quando está caçando o JOGADOR)
        const meuId = getMeuSocketId();
        const oncaAtiva = jaguars.some(j => j.alive && (j.chasingPlayerId === meuId || j.cp === meuId));
        
        if (oncaAtiva) {
            state.estadoPerseguicao = "cacando";
            state.fadeAcalmandoPasso = 0;

            const passo = ritmoOnca[state.passoPerseguicao % ritmoOnca.length];
            tocarNotaMelodia(passo.f, 0.22, passo.d, 'sawtooth', 750, state.musicEnabled);

            state.passoPerseguicao++;
            state.melodiaInterval = setTimeout(proximoPasso, passo.w);
            return;
        }

        if (state.estadoPerseguicao === "cacando") {
            state.estadoPerseguicao = "acalmando";
            state.fadeAcalmandoPasso = 0;
        }

        if (state.estadoPerseguicao === "acalmando") {
            const notasFinais = [
                { f: 110.00, vol: 0.16, w: 320 },
                { f: 98.00,  vol: 0.10, w: 420 },
                { f: 82.41,  vol: 0.05, w: 600 }
            ];

            if (state.fadeAcalmandoPasso < notasFinais.length) {
                const n = notasFinais[state.fadeAcalmandoPasso];
                tocarNotaMelodia(n.f, n.vol, 0.5, 'triangle', 550, state.musicEnabled);
                state.fadeAcalmandoPasso++;
                state.melodiaInterval = setTimeout(proximoPasso, n.w);
                return;
            }

            state.estadoPerseguicao = "cooldown";
            state.timerCooldownOnca = Date.now() + 5000;
            state.melodiaInterval = setTimeout(proximoPasso, 5000);
            return;
        }

        if (state.estadoPerseguicao === "cooldown") {
            if (Date.now() < state.timerCooldownOnca) {
                state.melodiaInterval = setTimeout(proximoPasso, 400);
                return;
            }
            state.estadoPerseguicao = "normal";
            state.passoPerseguicao = 0;
        }

        // 2. TEMA DE ESPERANÇA (GREEN HELL)
        if (state.tocandoEsperanca) {
            const item = trilhaEsperancaGreenHell[notaIdx];
            tocarNotaMelodia(item.f, 0.22, item.d, 'violao', 1500, state.musicEnabled);
            notaIdx++;

            if (notaIdx >= trilhaEsperancaGreenHell.length) {
                notaIdx = 0;
                state.tocandoEsperanca = false;
                const silencioPos = 10000 + Math.random() * 4000;
                state.melodiaInterval = setTimeout(proximoPasso, silencioPos);
                return;
            }

            state.melodiaInterval = setTimeout(proximoPasso, item.w);
            return;
        }

        // 3. TRILHA NORMAL (DIA OU NOITE)
        if (state.isDay) {
            let fatorVolumeDia = 1.0;
            const tempoAnoitecer = DAY_DURATION - 20;
            if (state.worldTime >= tempoAnoitecer) {
                fatorVolumeDia = Math.max(0.05, (DAY_DURATION - state.worldTime) / 20);
            }

            const trilhaAtual = trilhasDia[musicaIdx % trilhasDia.length];
            const item = trilhaAtual[notaIdx];

            tocarNotaMelodia(item.f, 0.19 * fatorVolumeDia, item.d, 'kalimba', 1600, state.musicEnabled);
            notaIdx++;

            if (notaIdx >= trilhaAtual.length) {
                notaIdx = 0;
                repeticoesCiclo++;

                if (repeticoesCiclo >= 2) {
                    repeticoesCiclo = 0;
                    musicaIdx++;

                    if (Math.random() < 0.10) {
                        state.tocandoEsperanca = true;
                    }

                    const pausaAgradavel = 8000 + Math.random() * 6000;
                    state.melodiaInterval = setTimeout(proximoPasso, pausaAgradavel);
                    return;
                }

                state.melodiaInterval = setTimeout(proximoPasso, 2500);
                return;
            }

            state.melodiaInterval = setTimeout(proximoPasso, 850 + Math.random() * 350);

        } else {
            // NOITE
            const trilhaAtual = trilhasNoite[musicaIdx % trilhasNoite.length];
            const item = trilhaAtual[notaIdx];

            tocarNotaMelodia(item.f, 0.22, item.d, 'triangle', 950, state.musicEnabled);
            notaIdx++;

            if (notaIdx >= trilhaAtual.length) {
                notaIdx = 0;
                repeticoesCiclo++;

                if (repeticoesCiclo >= 2) {
                    repeticoesCiclo = 0;
                    musicaIdx++;

                    if (Math.random() < 0.10) {
                        state.tocandoEsperanca = true;
                    }

                    const pausaNoturna = 10000 + Math.random() * 6000;
                    state.melodiaInterval = setTimeout(proximoPasso, pausaNoturna);
                    return;
                }

                state.melodiaInterval = setTimeout(proximoPasso, 2500);
                return;
            }

            state.melodiaInterval = setTimeout(proximoPasso, 1300 + Math.random() * 300);
        }
    }

    proximoPasso();
}

export function pararMusicaProcedural() {
    pararDroneAmbiente();
    if (state.melodiaInterval) {
        clearTimeout(state.melodiaInterval);
        state.melodiaInterval = null;
    }
}