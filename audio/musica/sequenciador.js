// 🥁 Sequenciador: toca os compassos e a perseguição
import { tocarInstrumento, tocarPercussao } from '../sounds.js';
import { state, isLowPerf } from '../../core/state.js';
import { estaNoBiomaFrio } from './bioma.js';
import { mtof } from './teoria.js';
import { melodiaEscrita, gerarMelodia, harmonizar, acento, humano, AGUDOS } from './melodia.js';
import { CHASE_BPM, CHASE_BAIXO, CHASE_BAIXO_B } from './trilhas/especiais.js';
import { S } from './estado.js';
import { agendarObra } from './agendadorObra.js';

// ───────────────────────── SEQUENCIADOR ─────────────────────────

const ARP_TONS = [0, 1, 2, 1];

export function agendarBeat(cfg, fator, noturno) {
    if (cfg.compassos) { avancar(cfg, agendarObra(cfg, fator), noturno); return; }
    const sp = 60 / cfg.bpm / 4; // duração de 1/16
    const ac = cfg.acordes[S.barra % cfg.acordes.length];
    const v = cfg.v;

    if (S.passo === 0) {
        S.melodiaBar = cfg.tema ? melodiaEscrita(cfg) : gerarMelodia(cfg, ac);
        S.arpK = 0;
        const durBar = sp * (cfg.comp || 16) * 1.08;
        if (v.pad > 0 && ac.q) {
            const padVol = v.pad * fator * Math.min(1, 3.3 / ac.q.length);
            for (let qi = 0; qi < ac.q.length; qi++) {
                let m = cfg.raiz + ac.r + ac.q[qi];
                if (m < 50) m += 12; // abaixo disso o acorde embola com o baixo
                tocarInstrumento(cfg.padTipo || 'pad', mtof(m), padVol, durBar, true, cfg.padCorte, S.tProx);
            }
        }
        if (noturno && v.pad > 0) {
            tocarInstrumento(cfg.padTipo || 'pad', mtof(cfg.raiz + ac.r + 12), v.pad * 0.5 * fator, durBar, true, cfg.padCorte * 1.4, S.tProx);
        }
    }

    for (let s = 0; s < 4; s++) {
        const i = S.passo + s;
        const t = S.tProx + s * sp + ((i % 2 === 1) ? sp * (cfg.swing || 0) : 0);
        const ac1 = acento(i);
        const bumbo = cfg.kick.includes(i);

        // Baixo
        const off = cfg.baixo[i];
        if (off !== undefined) {
            let mb = cfg.raiz - 12 + ac.r + off;
            if (mb < 33) mb += 12;
            const abre = !bumbo ? 1 : cfg.kickTipo === 'taiko' ? 0.8 : 0.88; // cede espaço ao bumbo
            tocarInstrumento('baixo', mtof(mb), v.baixo * fator * abre * (0.5 + ac1 * 0.5), sp * (cfg.baixoLen || 2), true, 800, t);
        }

        // Arpejo
        if (cfg.arp.includes(i)) {
            const idx = ARP_TONS[S.arpK % ARP_TONS.length];
            const oit = (S.arpK % 8 >= 4) ? 12 : 0;
            let ma = cfg.raiz + 12 + ac.r + ac.q[idx] + oit;
            const agudo = AGUDOS.includes(cfg.arpTipo);
            if (agudo && ma > 88) ma -= 12;
            tocarInstrumento(cfg.arpTipo, mtof(ma), v.arp * fator * ac1 * (agudo ? 0.88 : 1), sp * 3, true, 2200, humano(t));
            S.arpK++;
        }

        // Melodia
        const n = S.melodiaBar[i];
        const tm = n ? humano(t) : t;
        const vm = 0.45 + ac1 * 0.55; // a melodia acentua com mais delicadeza
        if (n) {
            tocarInstrumento(cfg.leadTipo, mtof(n.m), v.lead * fator * vm, n.len * sp * 1.1, true, cfg.leadCorte, tm);
            if (cfg.harm) {
                const hm = harmonizar(cfg, n.m);
                if (hm) tocarInstrumento(cfg.leadTipo, mtof(hm), v.lead * cfg.harm * fator * vm * 0.85, n.len * sp * 1.05, true, cfg.leadCorte, tm + 0.012);
            }
        }

        // 🎻 Dobra da melodia e camadas extras (aparelhos fracos ficam só com a 1ª camada)
        const cheio = S.repeticoesCiclo > 0 && !isLowPerf;
        if (n && cfg.dobra && cheio) {
            tocarInstrumento(cfg.dobra.tipo, mtof(n.m + cfg.dobra.oit), v.lead * cfg.dobra.vol * fator * vm, n.len * sp * 1.05, true, cfg.leadCorte, tm + 0.014);
        }
        if (cfg.camadas) {
            for (let k = 0; k < cfg.camadas.length; k++) {
                const c = cfg.camadas[k];
                if (!c.passos.includes(i) || (k > 0 && (isLowPerf || (k === cfg.camadas.length - 1 && !cheio)))) continue;
                tocarInstrumento(c.tipo, mtof(cfg.raiz + ac.r + ac.q[c.grau] + c.oit), c.vol * fator * ac1, c.len * sp, true, 2000, humano(t));
            }
        }

        // 🎼 Contramelodia: entra só nos compassos de resposta (aparelhos fracos pulam)
        if (cfg.contra && !isLowPerf && S.barra % 2 === 1) {
            for (const [p, grau, len] of cfg.contra.notas) {
                if (p === i) tocarInstrumento(cfg.contra.tipo, mtof(cfg.raiz + ac.r + ac.q[grau] + cfg.contra.oit), cfg.contra.vol * fator, len * sp, true, 1800, humano(t));
            }
        }

        // Percussão
        if (cfg.kick.includes(i)) tocarPercussao(cfg.kickTipo || 'kick', v.kick * fator * (i === 0 ? 1.08 : 0.94), t);
        if (cfg.snare.length && cfg.snare.includes(i)) tocarPercussao(noturno ? 'snare' : 'clap', v.snare * fator * (0.95 + Math.random() * 0.1), t);
        if (cfg.hat.length && cfg.hat.includes(i)) tocarPercussao('hat', v.hat * fator * ac1, humano(t));
        if (cfg.shaker.includes(i)) tocarPercussao('shaker', v.hat * 0.55 * fator * ac1, humano(t));

        // Percussões extras da trilha (bongô, conga, madeira...)
        if (cfg.extra) {
            for (let ei = 0; ei < cfg.extra.length; ei++) {
                const e = cfg.extra[ei];
                if (e.passos.includes(i)) tocarPercussao(e.tipo, e.vol * fator * ac1, humano(t));
            }
        }
        // Virada de bateria no último compasso do ciclo
        if (cfg.fill && S.barra === cfg.acordes.length - 1 && cfg.fill.passos.includes(i)) {
            tocarPercussao(cfg.fill.tipo, cfg.fill.vol * fator, t);
        }
        // 🧟 Tensão dinâmica: perto de uma horda à noite entra um batimento cardíaco grave
        if (noturno && S.zumbisPerto >= 3) {
            const inten = Math.min(1, (S.zumbisPerto - 2) / 6);
            if (i === 0 || i === 3 || i === 8 || i === 11) tocarPercussao('kickSuave', (0.09 + 0.12 * inten) * fator, t);
            if (i === 0 && inten > 0.5 && S.barra % 2 === 0) {
                tocarInstrumento('stab', mtof(cfg.raiz + ac.r), 0.06 * inten * fator, sp * 3, true, 1600, t);
            }
        }

        // Stabs dissonantes (Lua de Sangue): a cada dois compassos
        if (cfg.stab && cfg.stab.includes(i) && S.barra % 2 === 0) {
            tocarInstrumento('stab', mtof(cfg.raiz + 12 + ac.r), 0.1 * fator, sp * 4, true, 1800, t);
        }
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
                    // pausa entre músicas (o drone ambiente continua)
                    S.tProx += noturno ? 7 + Math.random() * 4 : 4 + Math.random() * 3;
                }
            }
        }
    }
}
export function agendarPerseguicao() {
    const sp = 60 / CHASE_BPM / 4;
    for (let s = 0; s < 4; s++) {
        const i = S.passo + s;
        const t = S.tProx + s * sp;

        const b = (S.chaseVar ? CHASE_BAIXO_B : CHASE_BAIXO)[i];
        if (b !== undefined) tocarInstrumento('sawtooth', mtof(b), 0.22, sp * 1.7, true, 800, t);

        if (i % 4 === 0) tocarPercussao('kick', 0.26, t);
        if (S.chaseVar && (i === 6 || i === 14)) tocarPercussao('tom', 0.1, t);
        if (i === 10) tocarPercussao('kick', 0.18, t);
        if (i === 4 || i === 12) tocarPercussao('snare', 0.12, t);
        if (i % 2 === 0) tocarPercussao('hat', 0.045, t);
        else tocarPercussao('shaker', 0.02, t);

        // Stabs dissonantes para tensão
        if (i === 0 && S.barra % 2 === 0) tocarInstrumento('stab', mtof(57), 0.12, sp * 3, true, 2200, t);
        if (i === 8 && S.barra % 2 === 1) tocarInstrumento('stab', mtof(56), 0.12, sp * 3, true, 2200, t);
    }
    S.passo += 4;
    S.tProx += sp * 4;
    if (S.passo >= 16) {
        S.passo = 0;
        S.barra = (S.barra + 1) % 4;
    }
    state.passoPerseguicao++;
}
