// Sequenciador: toca os compassos, perseguicoes distintas (onca, pantera, sabre, lobo) e acentos dinamicos
import { tocarInstrumento, tocarPercussao } from '../sounds.js';
import { setVozPrioridade } from '../sounds/sintese.js';
import { state, isLowPerf } from '../../core/state.js';
import { weatherState } from '../../world/weather.js';
import { estaNoBiomaFrio } from './bioma.js';
import { mtof } from './teoria.js';
import { melodiaEscrita, gerarMelodia, harmonizar, acento, humano, AGUDOS } from './melodia.js';
import { CHASE_PERFIS } from './trilhas/especiais.js';
import { S } from './estado.js';
import { agendarObra } from './agendadorObra.js';

const ARP_TONS = [0, 1, 2, 1];

function temPasso(arr, passo) {
    if (!arr || arr.length === 0) return false;
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] === passo) return true;
    }
    return false;
}

export function agendarBeat(cfg, fator, noturno) {
    if (cfg.compassos) {
        avancar(cfg, agendarObra(cfg, fator), noturno);
        return;
    }
    const sp = 60 / cfg.bpm / 4;
    const ac = cfg.acordes[S.barra % cfg.acordes.length];
    const v = cfg.v;
    const prevPrio = setVozPrioridade(2);

    try {
        if (S.passo === 0) {
            S.melodiaBar = cfg.tema ? melodiaEscrita(cfg) : gerarMelodia(cfg, ac);
            S.arpK = 0;
            const durBar = sp * (cfg.comp || 16) * 1.08;
            if (v.pad > 0 && ac.q) {
                setVozPrioridade(2);
                const limPad = isLowPerf ? Math.min(3, ac.q.length) : ac.q.length;
                const padVol = v.pad * fator * Math.min(1, 3.3 / ac.q.length);
                for (let qi = 0; qi < limPad; qi++) {
                    let m = cfg.raiz + ac.r + ac.q[qi];
                    if (m < 50) m += 12;
                    tocarInstrumento(cfg.padTipo || 'pad', mtof(m), padVol, durBar, true, cfg.padCorte, S.tProx);
                }
            }
            if (noturno && v.pad > 0 && !isLowPerf) {
                setVozPrioridade(1);
                tocarInstrumento(cfg.padTipo || 'pad', mtof(cfg.raiz + ac.r + 12), v.pad * 0.5 * fator, durBar, true, cfg.padCorte * 1.4, S.tProx);
            }
        }

        const emTempestade = weatherState && weatherState.current === 'storm';

        for (let s = 0; s < 4; s++) {
            const i = S.passo + s;
            const t = S.tProx + s * sp + ((i % 2 === 1) ? sp * (cfg.swing || 0) : 0);
            const ac1 = acento(i);
            const bumbo = temPasso(cfg.kick, i);

            const off = cfg.baixo[i];
            if (off !== undefined) {
                setVozPrioridade(3);
                let mb = cfg.raiz - 12 + ac.r + off;
                if (mb < 33) mb += 12;
                const abre = !bumbo ? 1 : cfg.kickTipo === 'taiko' ? 0.8 : 0.88;
                tocarInstrumento('baixo', mtof(mb), v.baixo * fator * abre * (0.5 + ac1 * 0.5), sp * (cfg.baixoLen || 2), true, 800, t);
            }

            if (temPasso(cfg.arp, i)) {
                setVozPrioridade(1);
                const idx = ARP_TONS[S.arpK % ARP_TONS.length];
                const oit = (S.arpK % 8 >= 4) ? 12 : 0;
                let ma = cfg.raiz + 12 + ac.r + ac.q[idx] + oit;
                const agudo = AGUDOS.includes(cfg.arpTipo);
                if (agudo && ma > 88) ma -= 12;
                tocarInstrumento(cfg.arpTipo, mtof(ma), v.arp * fator * ac1 * (agudo ? 0.88 : 1), sp * 3, true, 2200, humano(t));
                S.arpK++;
            }

            const n = S.melodiaBar[i];
            const tm = n ? humano(t) : t;
            const vm = 0.45 + ac1 * 0.55;
            if (n) {
                setVozPrioridade(3);
                tocarInstrumento(cfg.leadTipo, mtof(n.m), v.lead * fator * vm, n.len * sp * 1.1, true, cfg.leadCorte, tm);
                if (cfg.harm && !isLowPerf) {
                    const hm = harmonizar(cfg, n.m);
                    if (hm) {
                        setVozPrioridade(1);
                        tocarInstrumento(cfg.leadTipo, mtof(hm), v.lead * cfg.harm * fator * vm * 0.85, n.len * sp * 1.05, true, cfg.leadCorte, tm + 0.012);
                    }
                }
            }

            const cheio = S.repeticoesCiclo > 0 && !isLowPerf;
            if (n && cfg.dobra && cheio) {
                setVozPrioridade(1);
                tocarInstrumento(cfg.dobra.tipo, mtof(n.m + cfg.dobra.oit), v.lead * cfg.dobra.vol * fator * vm, n.len * sp * 1.05, true, cfg.leadCorte, tm + 0.014);
            }
            if (cfg.camadas) {
                for (let k = 0; k < cfg.camadas.length; k++) {
                    const c = cfg.camadas[k];
                    if (!temPasso(c.passos, i) || (k > 0 && (isLowPerf || (k === cfg.camadas.length - 1 && !cheio)))) continue;
                    setVozPrioridade(k === 0 ? 2 : 1);
                    tocarInstrumento(c.tipo, mtof(cfg.raiz + ac.r + ac.q[c.grau] + c.oit), c.vol * fator * ac1, c.len * sp, true, 2000, humano(t));
                }
            }

            if (cfg.contra && !isLowPerf && S.barra % 2 === 1) {
                setVozPrioridade(1);
                const notasC = cfg.contra.notas;
                for (let ci = 0; ci < notasC.length; ci++) {
                    const nc = notasC[ci];
                    if (nc[0] === i) {
                        tocarInstrumento(cfg.contra.tipo, mtof(cfg.raiz + ac.r + ac.q[nc[1]] + cfg.contra.oit), cfg.contra.vol * fator, nc[2] * sp, true, 1800, humano(t));
                    }
                }
            }

            if (bumbo) {
                setVozPrioridade(3);
                tocarPercussao(cfg.kickTipo || 'kick', v.kick * fator * (i === 0 ? 1.08 : 0.94), t);
            }
            if (temPasso(cfg.snare, i)) {
                setVozPrioridade(3);
                tocarPercussao(noturno ? 'snare' : 'clap', v.snare * fator * (0.95 + Math.random() * 0.1), t);
            }
            if (temPasso(cfg.hat, i)) {
                setVozPrioridade(1);
                tocarPercussao('hat', v.hat * fator * ac1, humano(t));
            }
            if (temPasso(cfg.shaker, i)) {
                setVozPrioridade(1);
                tocarPercussao('shaker', v.hat * 0.55 * fator * ac1, humano(t));
            }

            if (cfg.extra) {
                setVozPrioridade(1);
                for (let ei = 0; ei < cfg.extra.length; ei++) {
                    const e = cfg.extra[ei];
                    if (temPasso(e.passos, i)) tocarPercussao(e.tipo, e.vol * fator * ac1, humano(t));
                }
            }
            if (cfg.fill && S.barra === cfg.acordes.length - 1 && temPasso(cfg.fill.passos, i)) {
                setVozPrioridade(1);
                tocarPercussao(cfg.fill.tipo, cfg.fill.vol * fator, t);
            }

            if (noturno && S.zumbisPerto >= 3) {
                const inten = Math.min(1, (S.zumbisPerto - 2) / 6);
                if (i === 0 || i === 3 || i === 8 || i === 11) {
                    setVozPrioridade(3);
                    tocarPercussao('kickSuave', (0.09 + 0.12 * inten) * fator, t);
                }
                if (i === 0 && inten > 0.5 && S.barra % 2 === 0) {
                    setVozPrioridade(2);
                    tocarInstrumento('stab', mtof(cfg.raiz + ac.r), 0.06 * inten * fator, sp * 3, true, 1600, t);
                }
                if (cfg.sangue && inten > 0.4 && (i === 6 || i === 14)) {
                    setVozPrioridade(1);
                    tocarPercussao('tribal', (0.04 + 0.05 * inten) * fator, t);
                }
            }

            if (emTempestade && i === 0 && S.barra % 2 === 1 && !cfg.sangue) {
                setVozPrioridade(2);
                tocarPercussao('taiko', 0.08 * fator, t);
            }

            if (cfg.stab && temPasso(cfg.stab, i) && S.barra % 2 === 0) {
                setVozPrioridade(2);
                tocarInstrumento('stab', mtof(cfg.raiz + 12 + ac.r), 0.1 * fator, sp * 4, true, 1800, t);
            }
        }
    } finally {
        setVozPrioridade(prevPrio);
    }

    avancar(cfg, sp, noturno);
}

function avancar(cfg, sp, noturno) {
    S.passo += 4;
    S.tProx += sp * 4;

    if (S.passo >= (cfg.comp || 16)) {
        S.passo = 0;
        S.barra++;
        const totalBarras = cfg.compassos ? cfg.compassos.length : (cfg.acordes ? cfg.acordes.length : 1);
        if (S.barra >= totalBarras) {
            S.barra = 0;
            S.repeticoesCiclo++;
            if (S.repeticoesCiclo >= (cfg.vezes || 2)) {
                S.repeticoesCiclo = 0;
                S.musicaIdx++;
                if (!cfg.sangue) {
                    if (!estaNoBiomaFrio() && Math.random() < 0.10) state.tocandoEsperanca = true;
                    S.tProx += noturno ? 7 + Math.random() * 4 : 4 + Math.random() * 3;
                }
            }
        }
    }
}

export function agendarPerseguicao(tipo = 'onca') {
    const perfil = CHASE_PERFIS[tipo] || CHASE_PERFIS.onca;
    const sp = 60 / perfil.bpm / 4;
    const baixos = perfil.baixos;
    const baixoMap = baixos[(S.chaseVar + (S.barra >> 1)) % baixos.length];
    const matilhaCheia = tipo === 'lobo' && (S.lobosCacando >= 2 || S.loboAlfa);
    const prevPrio = setVozPrioridade(3);

    try {
        for (let s = 0; s < 4; s++) {
            const i = S.passo + s;
            const t = S.tProx + s * sp;

            const b = baixoMap[i];
            if (b !== undefined) {
                setVozPrioridade(3);
                tocarInstrumento(perfil.baixoInst, mtof(b), tipo === 'pantera' ? 0.23 : 0.21, sp * 1.7, true, 850, t);
            }

            if (temPasso(perfil.kickPassos, i)) {
                setVozPrioridade(3);
                tocarPercussao(perfil.kickInst, tipo === 'pantera' ? 0.25 : 0.24, t);
            }
            if (temPasso(perfil.snarePassos, i)) {
                setVozPrioridade(3);
                tocarPercussao('snare', 0.12, t);
            }
            if (temPasso(perfil.extraPassos, i)) {
                setVozPrioridade(2);
                tocarPercussao(perfil.extraInst, tipo === 'sabre' ? 0.045 : 0.09, t);
            }

            // Frase melodica tensa nos tempos fortes para diferenciar bem cada predador
            if (i % 2 === 0 && (S.barra % 2 === 1 || tipo === 'pantera' || matilhaCheia)) {
                const nIdx = ((S.barra * 4 + (i >> 1)) % perfil.leadNotas.length);
                const freqLead = mtof(perfil.leadNotas[nIdx]);
                setVozPrioridade(2);
                tocarInstrumento(perfil.leadInst, freqLead, tipo === 'pantera' ? 0.085 : 0.095, sp * 1.9, true, 1600, t);
            }

            if (i % 2 === 0) {
                setVozPrioridade(1);
                tocarPercussao('hat', 0.042, t);
            } else if (!isLowPerf) {
                setVozPrioridade(1);
                tocarPercussao('shaker', 0.02, t);
            }

            if (i === 0 && S.barra % 2 === 0) {
                setVozPrioridade(2);
                tocarInstrumento('stab', mtof(perfil.stabNotas[0]), 0.11, sp * 3, true, 2200, t);
            }
            if ((perfil.comp === 12 ? i === 6 : i === 8) && S.barra % 2 === 1) {
                setVozPrioridade(2);
                tocarInstrumento('stab', mtof(perfil.stabNotas[1]), 0.11, sp * 3, true, 2200, t);
            }
        }
    } finally {
        setVozPrioridade(prevPrio);
    }

    S.passo += 4;
    S.tProx += sp * 4;
    if (S.passo >= perfil.comp) {
        S.passo = 0;
        S.barra = (S.barra + 1) % 4;
    }
    state.passoPerseguicao++;
}