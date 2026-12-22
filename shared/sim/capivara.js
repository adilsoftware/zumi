// 🦫 CAPIVARA: presa social com bando, sentinela, memória, personalidade e ciclo de vida.
// Roda em shared/ (singleplayer + servidor). dt em frames (1 = 16,67 ms), igual ao worldSim.
// Flags reaproveitadas do snapshot de coelho: run = correndo, digging = comendo, crippled = nadando.
import { MAP } from "../constants.js";
import { pontoEmPantano, raioPantano } from "../world.js";
import { RACAS_CAPIVARA, sortearGenes, herdarGenes } from "./genetica.js";

export const CAP = {
    MAX: 18,
    BANDOS: 4,
    R: 22,
    R_FILHOTE: 13,
    HP: 190,
    HP_FILHOTE: 70,
    VEL: 1.15,
    VEL_TROTE: 2.25,
    VEL_FUGA: 4.35,
    VEL_AGUA: 3.55,
    VISAO: 390,
    VISAO_SENTINELA: 620,
    CONE: -0.35,                 // olhos laterais: campo de visão bem largo
    AUDICAO: 230,
    CRESCE_MS: 180000,
    GESTACAO_MS: 75000,
    CIO_COOLDOWN_MS: 190000,
    VIDA_MIN_MS: 1500000,
    VIDA_VAR_MS: 900000,
    // Temperamento com jogadores: calma até ser agredida, depois em pânico com o agressor
    TRAUMA_MS: 100000,           // por quanto tempo o bando teme quem atacou
    VISAO_TRAUMA: 820,           // distância em que reconhece o agressor
    DIST_SEGURA: 900,            // só para de correr depois de abrir essa distância
    PANICO_RAIO: 1500,           // companheiras que entram em pânico junto
    TESTEMUNHA_RAIO: 650,        // capivaras de outros bandos que viram o ataque
    PESSOAL: 85,                 // jogador calmo mais perto que isso: ela dá uns passos pro lado
    ATENCAO: 190                 // jogador calmo mais perto que isso: ela levanta a cabeça e olha
};

// Estados
const PASTAR = 0, ANDAR = 1, VIGIAR = 2, ALERTA = 3, FUGIR = 4, MERGULHAR = 5,
    BEBER = 6, BANHO = 7, DORMIR = 8, SEGUIR = 9, DEFENDER = 10, LUTO = 11, BRINCAR = 12, ESQUIVAR = 13, CABECADA = 14;

const MEM = 4; // lembranças de perigo por capivara (anel fixo, nunca realoca)
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);

function girarPara(c, alvo, taxa, dt) {
    let d = alvo - c.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    c.angle += d * Math.min(1, taxa * dt);
}

export function criarCapivarasSim(ctx) {
    const { sim, emit, isInRiver, inMountain, acharSpawnLivre, empurrarDeObstaculos, estruturasPerto, ESTRUTURAS_BLOQUEIO } = ctx;
    const lista = [];
    const bandos = [];
    // Resultado de percepção reutilizado: nenhuma alocação por tick
    const ameaca = { x: 0, y: 0, forca: 0, dist: 0, tipo: 0, ref: null, pid: null };
    // Jogador pacífico mais próximo: não entra como ameaça, só gera curiosidade ou incômodo
    const vizinho = { x: 0, y: 0, dist: Infinity, amizade: 0 };
    let frame = 0;

    function novoBando(x, y) {
        const b = {
            id: sim.nextEntityId++, x, y, lider: null, n: 0,
            sentinela: null, trocaSentinelaAt: 0, panicoAt: 0,
            margemX: x, margemY: y, temMargem: false,
            alarmeAt: 0, alarmeX: 0, alarmeY: 0,
            migrarAt: 0, pastoX: x, pastoY: y
        };
        bandos.push(b);
        return b;
    }

    function criar(bando, x, y, now, mae = null, paiGenes = null) {
        const filhote = mae !== null;
        const genes = filhote ? herdarGenes(mae.genes, paiGenes, RACAS_CAPIVARA) : sortearGenes(RACAS_CAPIVARA);
        const sz = genes.sz || 1;
        const hpAdulto = Math.round(CAP.HP * (0.86 + (sz - 0.85) * 0.95));
        const hpCap = filhote ? Math.round(CAP.HP_FILHOTE * sz) : hpAdulto;
        const c = {
            id: "cap_" + (sim.nextEntityId++),
            x, y, r: filhote ? Math.round(CAP.R_FILHOTE * sz) : Math.round(CAP.R * sz),
            hp: hpCap,
            maxHp: hpCap,
            adultMaxHp: hpAdulto,
            speedMult: genes.sp || 1,
            alive: true, angle: rand(0, Math.PI * 2),
            run: false, digging: false, crippled: false,
            isBaby: filhote, growAt: filhote ? now + CAP.CRESCE_MS : 0,
            mae, bando, sex: Math.random() < 0.5 ? "M" : "F",
            estado: PASTAR, desde: now, ate: now + rand(2000, 7000),
            fome: rand(0.1, 0.6), sede: rand(0.1, 0.5), calor: rand(0, 0.4),
            sono: rand(0, 0.3), medo: 0, folego: 1,
            coragem: mae ? clamp(mae.coragem + rand(-0.15, 0.15), 0, 1) : Math.random(),
            curiosidade: mae ? clamp(mae.curiosidade + rand(-0.15, 0.15), 0, 1) : Math.random(),
            sociavel: mae ? clamp(mae.sociavel + rand(-0.15, 0.15), 0.1, 1) : rand(0.3, 1),
            confianca: 0, confiaEm: null,
            traumaPid: null, traumaAte: 0,
            memX: new Float32Array(MEM), memY: new Float32Array(MEM), memF: new Float32Array(MEM), memI: 0,
            alvoX: x, alvoY: y, ameacaX: x, ameacaY: y, ameacaTipo: 0,
            reagirAt: 0, travado: 0, ultX: x, ultY: y, desvio: 0,
            prenheAt: 0, cioAt: now + rand(40000, CAP.CIO_COOLDOWN_MS),
            morreAt: now + CAP.VIDA_MIN_MS + Math.random() * CAP.VIDA_VAR_MS,
            burnTimer: 0, fase: (Math.random() * 12) | 0,
            agarrada: false, genes
        };
        lista.push(c);
        bando.n++;
        if (!bando.lider && !filhote) {
            bando.lider = c;
            c.genes.ld = 1;
        }
        return c;
    }

    function mudar(c, estado, now, dur) {
        c.estado = estado;
        c.desde = now;
        c.ate = now + dur;
    }

    // ---------- Memória de perigos ----------
    function lembrar(c, x, y, forca) {
        for (let i = 0; i < MEM; i++) {
            if (c.memF[i] > 0.05 && Math.abs(c.memX[i] - x) < 180 && Math.abs(c.memY[i] - y) < 180) {
                c.memF[i] = Math.min(1, c.memF[i] + forca * 0.5);
                return;
            }
        }
        const i = c.memI;
        c.memI = (i + 1) % MEM;
        c.memX[i] = x; c.memY[i] = y; c.memF[i] = forca;
    }

    function custoMemoria(c, x, y) {
        let custo = 0;
        for (let i = 0; i < MEM; i++) {
            if (c.memF[i] < 0.05) continue;
            const dx = c.memX[i] - x, dy = c.memY[i] - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 360000) custo += c.memF[i] * (1 - d2 / 360000);
        }
        return custo;
    }

    // ---------- Percepção ----------
    function avaliar(c, x, y, forca, alcance, barulho, tipo, ref, pid) {
        const dx = x - c.x, dy = y - c.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > alcance * alcance) return;
        const d = Math.sqrt(d2) || 1;
        const frente = (dx * Math.cos(c.angle) + dy * Math.sin(c.angle)) / d;
        const ve = frente > CAP.CONE;
        const ouve = d < CAP.AUDICAO * barulho;
        if (!ve && !ouve) return;
        const f = forca * (1 - d / alcance);
        if (f <= ameaca.forca) return;
        ameaca.x = x; ameaca.y = y; ameaca.forca = f; ameaca.dist = d;
        ameaca.tipo = tipo; ameaca.ref = ref; ameaca.pid = pid;
    }

    function perceber(c, env) {
        ameaca.forca = 0; ameaca.ref = null; ameaca.pid = null; ameaca.tipo = 0;
        vizinho.dist = Infinity;
        const sentinela = c.bando.sentinela === c;
        let alcance = sentinela ? CAP.VISAO_SENTINELA : CAP.VISAO;
        if (c.estado === DORMIR) alcance *= 0.4;
        if (env.chovendo) alcance *= 0.78;
        if (!sim.isDay && !sentinela) alcance *= 0.8;

        const js = sim.jaguars;
        for (let i = 0; i < js.length; i++) {
            const j = js[i];
            if (!j.alive || j.isBaby || j.inBush) continue;
            avaliar(c, j.x, j.y, j.mode === "crouch" ? 0.75 : 1.5, alcance, j.mode === "crouch" ? 0.3 : 1, 1, j, null);
        }
        const ws = sim.wolves;
        for (let i = 0; i < ws.length; i++) {
            const w = ws[i];
            if (w.alive) avaliar(c, w.x, w.y, 1.35, alcance, 1, 2, w, null);
        }
        const zs = sim.zombies;
        for (let i = 0; i < zs.length; i++) {
            const z = zs[i];
            if (z.active) avaliar(c, z.x, z.y, 1.1, alcance, 1.2, 3, z, null);
        }
        const jac = env.jacares;
        for (let i = 0; i < jac.length; i++) {
            const k = jac[i];
            // jacaré submerso é quase invisível: é isso que faz a emboscada funcionar
            if (!k.alive) continue;
            if (k.crippled) avaliar(c, k.x, k.y, 1.2, 85, 0.25, 4, k, null);
            else avaliar(c, k.x, k.y, k.run ? 1.7 : 0.65, alcance, k.run ? 1.4 : 0.4, 4, k, null);
        }
        const vivos = env.vivos;
        for (let i = 0; i < vivos.length; i++) {
            const pid = vivos[i][0], p = vivos[i][1];
            if (p.hidden || p.inCabin) continue;
            if (c.traumaPid === pid && env.now < c.traumaAte) {
                // agressor conhecido: reconhece de longe, de qualquer lado (cheiro e barulho)
                avaliar(c, p.x, p.y, 2.6, CAP.VISAO_TRAUMA, 4, 5, p, pid);
                continue;
            }
            const d = Math.hypot(p.x - c.x, p.y - c.y);
            if (d < vizinho.dist) {
                vizinho.dist = d; vizinho.x = p.x; vizinho.y = p.y;
                vizinho.amizade = c.confiaEm === pid ? c.confianca : 0;
            }
        }
        const fogos = env.fogos;
        for (let i = 0; i < fogos.length; i++) {
            avaliar(c, fogos[i].x, fogos[i].y, 1.25, fogos[i].r + 110, 0.8, 6, null, null);
        }
    }

    function alarmar(c, now) {
        const b = c.bando;
        if (now - b.alarmeAt < 900) return;
        b.alarmeAt = now; b.alarmeX = ameaca.x; b.alarmeY = ameaca.y;
        emit("fauna-event", { id: c.id, x: c.x, y: c.y, ev: "capivara_alarme" });
        for (let i = 0; i < lista.length; i++) {
            const o = lista[i];
            if (o.bando !== b || o === c || !o.alive || o.estado === FUGIR || o.estado === MERGULHAR) continue;
            const d = Math.abs(o.x - c.x) + Math.abs(o.y - c.y);
            if (d > 1100) continue;
            // O aviso se espalha em onda: quem está longe reage depois
            o.reagirAt = now + 120 + d * 0.7;
            o.ameacaX = ameaca.x; o.ameacaY = ameaca.y; o.ameacaTipo = ameaca.tipo;
        }
    }

    // Agressão de um jogador: o bando inteiro (e quem viu) passa a temer essa pessoa
    function panico(vitima, pid, p, now) {
        const b = vitima.bando;
        const rPan2 = CAP.PANICO_RAIO * CAP.PANICO_RAIO;
        const rTest2 = CAP.TESTEMUNHA_RAIO * CAP.TESTEMUNHA_RAIO;
        for (let i = 0; i < lista.length; i++) {
            const o = lista[i];
            if (!o.alive) continue;
            const dxo = o.x - vitima.x, dyo = o.y - vitima.y;
            const lim2 = o.bando === b ? rPan2 : rTest2;
            if (dxo * dxo + dyo * dyo > lim2) continue;
            o.traumaPid = pid;
            o.traumaAte = now + CAP.TRAUMA_MS * rand(0.85, 1.2);
            if (o.confiaEm === pid) { o.confianca = 0; o.confiaEm = null; }
            o.ameacaX = p.x; o.ameacaY = p.y; o.ameacaTipo = 5;
            o.medo = 1;
            lembrar(o, p.x, p.y, 0.8);
            if (o === vitima || o.agarrada || o.estado === FUGIR || o.estado === MERGULHAR || o.estado === CABECADA) continue;
            if (o === b.lider && !o.isBaby && now >= (o.cabCdAt || 0) && dxo * dxo + dyo * dyo < 320 * 320) {
                o.cabCdAt = now + 11000;
                o.cabPid = pid;
                o.cabFase = "embalo";
                o.cabFaseAte = now + 420;
                mudar(o, CABECADA, now, 2800);
            } else {
                mudar(o, FUGIR, now, rand(4500, 7000));
            }
        }
        if (vitima === b.lider && !vitima.isBaby && !vitima.agarrada && now >= (vitima.cabCdAt || 0)) {
            vitima.cabCdAt = now + 11000;
            vitima.cabPid = pid;
            vitima.cabFase = "embalo";
            vitima.cabFaseAte = now + 420;
            mudar(vitima, CABECADA, now, 2800);
        }
        if (now - b.alarmeAt >= 900) {
            b.alarmeAt = now; b.alarmeX = p.x; b.alarmeY = p.y;
            emit("fauna-event", { id: vitima.id, x: vitima.x, y: vitima.y, ev: "capivara_alarme" });
        }
        // O bando muda de pasto pro lado oposto ao agressor
        if (now - b.panicoAt < 3000) return;
        b.panicoAt = now;
        const base = Math.atan2(b.y - p.y, b.x - p.x);
        for (let t = 0; t < 14; t++) {
            const a = base + (t === 0 ? 0 : rand(-1.3, 1.3));
            const dist = rand(850, 1500);
            const x = vitima.x + Math.cos(a) * dist, y = vitima.y + Math.sin(a) * dist;
            if (x < 100 || y < 100 || x > MAP - 100 || y > MAP - 100 || inMountain(x, y, 40) || isInRiver(x, y)) continue;
            if (temPantano() && !pontoEmPantano(sim.layout, x, y, -80)) continue;
            b.pastoX = x; b.pastoY = y;
            b.migrarAt = now + rand(60000, 100000);
            break;
        }
    }

    // Mordida de predador aplicada por fora de dano() (jacaré)
    function atacada(c, predador, tipo, now) {
        c.ameacaX = predador.x; c.ameacaY = predador.y; c.ameacaTipo = tipo;
        c.medo = 1;
        ameaca.x = predador.x; ameaca.y = predador.y; ameaca.tipo = tipo;
        alarmar(c, now);
    }

    function temPantano() {
        const ps = sim.layout && sim.layout.pantanos;
        return !!ps && ps.length > 0;
    }

    // ---------- Terreno ----------
    function procurarMargem(b) {
        // amostragem radial barata; roda 1x por segundo por bando, nunca por frame
        for (let raio = 150; raio <= 2400; raio += 150) {
            for (let k = 0; k < 12; k++) {
                const a = k * Math.PI / 6 + raio;
                const x = b.x + Math.cos(a) * raio, y = b.y + Math.sin(a) * raio;
                if (x < 60 || y < 60 || x > MAP - 60 || y > MAP - 60) continue;
                if (isInRiver(x, y)) { b.margemX = x; b.margemY = y; b.temMargem = true; return; }
            }
        }
        b.temMargem = false;
    }

    function escolherPasto(c) {
        const b = c.bando;
        let melhor = Infinity;
        const espalha = 110 + (1 - c.sociavel) * 260;
        for (let t = 0; t < 6; t++) {
            const a = Math.random() * Math.PI * 2, d = Math.random() * espalha;
            const x = clamp(b.pastoX + Math.cos(a) * d, 70, MAP - 70);
            const y = clamp(b.pastoY + Math.sin(a) * d, 70, MAP - 70);
            if (inMountain(x, y, 30) || isInRiver(x, y)) continue;
            const fora = temPantano() && !pontoEmPantano(sim.layout, x, y) ? 2 : 0;
            const custo = custoMemoria(c, x, y) + fora + Math.random() * 0.2;
            if (custo < melhor) { melhor = custo; c.alvoX = x; c.alvoY = y; }
        }
    }

    function direcaoDeFuga(c) {
        const base = Math.atan2(c.y - c.ameacaY, c.x - c.ameacaX);
        const b = c.bando;
        let melhorA = base, melhor = -Infinity;
        for (let k = -3; k <= 3; k++) {
            const a = base + k * 0.42;
            const x = c.x + Math.cos(a) * 210, y = c.y + Math.sin(a) * 210;
            if (x < 40 || y < 40 || x > MAP - 40 || y > MAP - 40 || inMountain(x, y, 20)) continue;
            let nota = -Math.abs(k) * 0.16 - custoMemoria(c, x, y) * 0.6;
            // água é refúgio, a menos que o perigo seja justamente um jacaré
            if (isInRiver(x, y)) nota += c.ameacaTipo === 4 ? -1.4 : 0.9;
            if (b.temMargem && c.ameacaTipo !== 4) {
                nota += Math.cos(a - Math.atan2(b.margemY - c.y, b.margemX - c.x)) * 0.45;
            }
            if (nota > melhor) { melhor = nota; melhorA = a; }
        }
        return melhorA;
    }

    // ---------- Decisão ----------
    function decidir(c, env) {
        const now = env.now, b = c.bando;
        perceber(c, env);
        if (ameaca.forca > 0.12) {
            c.ameacaX = ameaca.x; c.ameacaY = ameaca.y; c.ameacaTipo = ameaca.tipo;
            c.medo = Math.min(1, c.medo + ameaca.forca * 0.55);
            // com o agressor por perto não existe "fugir um pouquinho"
            if (ameaca.tipo === 5 && ameaca.dist < CAP.VISAO_TRAUMA) c.medo = 1;
        }
        if (c.reagirAt > 0 && now >= c.reagirAt) {
            c.reagirAt = 0;
            c.medo = Math.min(1, c.medo + 0.85);
        }

        // Mãe defende filhote ameaçado em vez de fugir
        if (!c.isBaby && c.sex === "F" && ameaca.ref && c.coragem > 0.4 && ameaca.tipo !== 6 && ameaca.tipo !== 4) {
            for (let i = 0; i < lista.length; i++) {
                const f = lista[i];
                if (f.alive && f.mae === c && Math.abs(f.x - ameaca.x) + Math.abs(f.y - ameaca.y) < 190) {
                    if (c.estado !== DEFENDER) mudar(c, DEFENDER, now, 3500);
                    return;
                }
            }
        }

        if (c.estado === CABECADA) return;
        const limiteFuga = 0.5 + c.coragem * 0.28;
        if (c.medo > limiteFuga && c.estado !== FUGIR && c.estado !== MERGULHAR && c.estado !== DEFENDER) {
            alarmar(c, now);
            lembrar(c, c.ameacaX, c.ameacaY, 0.6);
            mudar(c, FUGIR, now, rand(2600, 4600));
            return;
        }
        if (c.medo > 0.22 && c.medo <= limiteFuga &&
            (c.estado === PASTAR || c.estado === ANDAR || c.estado === DORMIR || c.estado === BRINCAR)) {
            mudar(c, ALERTA, now, rand(900, 2000));
            return;
        }
        // Jogador que nunca fez nada: calma, só presta atenção e abre espaço
        if (ameaca.forca <= 0.12 && vizinho.dist < CAP.ATENCAO &&
            (c.estado === PASTAR || c.estado === ANDAR || c.estado === ALERTA || c.estado === BRINCAR)) {
            const folga = 1 - vizinho.amizade * 0.75;
            if (vizinho.dist < CAP.PESSOAL * folga) {
                c.ameacaX = vizinho.x; c.ameacaY = vizinho.y; c.ameacaTipo = 5;
                mudar(c, ESQUIVAR, now, rand(900, 1600));
                return;
            }
            if (c.estado !== ALERTA && vizinho.dist < CAP.ATENCAO * folga * (1.2 - c.coragem * 0.5) && Math.random() < 0.08) {
                c.ameacaX = vizinho.x; c.ameacaY = vizinho.y; c.ameacaTipo = 5;
                mudar(c, ALERTA, now, rand(700, 1500));
                return;
            }
        }
        if (now < c.ate) return;

        switch (c.estado) {
            case FUGIR:
                if (c.medo > 0.35) { c.ate = now + 1200; return; }
                if (c.traumaPid !== null && now < c.traumaAte) {
                    const ag = sim.players[c.traumaPid];
                    if (ag && !ag.dead && !ag.hidden && !ag.inCabin &&
                        Math.abs(ag.x - c.x) < CAP.DIST_SEGURA && Math.abs(ag.y - c.y) < CAP.DIST_SEGURA &&
                        (ag.x - c.x) * (ag.x - c.x) + (ag.y - c.y) * (ag.y - c.y) < CAP.DIST_SEGURA * CAP.DIST_SEGURA) {
                        c.ameacaX = ag.x; c.ameacaY = ag.y; c.ameacaTipo = 5;
                        c.ate = now + 900;
                        return;
                    }
                }
                mudar(c, ALERTA, now, 2200);
                return;
            case MERGULHAR:
                if (c.medo > 0.25 && c.folego > 0.15) { c.ate = now + 1500; return; }
                break;
            case DORMIR:
                if (!sim.isDay && c.fome < 0.85 && c.medo < 0.1) { c.ate = now + 5000; return; }
                break;
        }

        if (c.isBaby && c.mae && c.mae.alive) {
            const d = Math.abs(c.mae.x - c.x) + Math.abs(c.mae.y - c.y);
            if (d > 150) { mudar(c, SEGUIR, now, 2500); return; }
            if (Math.random() < 0.35) {
                c.alvoX = c.mae.x + rand(-130, 130); c.alvoY = c.mae.y + rand(-130, 130);
                mudar(c, BRINCAR, now, rand(1500, 3500));
                return;
            }
        }
        // Rivalidade territorial entre capivaras adultas de bandos diferentes
        if (!c.isBaby && now >= (c.rivalCdAt || 0) && (c.estado === PASTAR || c.estado === ANDAR || c.estado === VIGIAR)) {
            for (let i = 0; i < lista.length; i++) {
                const o = lista[i];
                if (!o.alive || o.isBaby || o.bando === b) continue;
                const d2 = (o.x - c.x) * (o.x - c.x) + (o.y - c.y) * (o.y - c.y);
                if (d2 < 145 * 145) {
                    c.rivalCdAt = now + 18000;
                    o.rivalCdAt = now + 18000;
                    c.ameacaX = o.x; c.ameacaY = o.y; c.ameacaTipo = 0;
                    o.ameacaX = c.x; o.ameacaY = c.y; o.ameacaTipo = 0;
                    mudar(c, DEFENDER, now, 2600);
                    mudar(o, DEFENDER, now, 2600);
                    emit("fauna-event", { id: c.id, x: c.x, y: c.y, ev: "capivara_alarme" });
                    return;
                }
            }
        }

        if (b.sentinela === c && !c.isBaby) { mudar(c, VIGIAR, now, rand(3000, 6000)); return; }

        // Utilidade: a necessidade mais forte vence
        const uFome = c.fome * 1.1;
        const uSede = b.temMargem ? c.sede * 1.2 : 0;
        const uCalor = b.temMargem && sim.isDay && !env.chovendo ? c.calor : 0;
        const uSono = sim.isDay ? c.sono * 0.55 : c.sono * 1.35;
        const max = Math.max(uFome, uSede, uCalor, uSono);
        if (max < 0.32) {
            escolherPasto(c);
            mudar(c, ANDAR, now, rand(2500, 6000));
        } else if (max === uSono) {
            mudar(c, DORMIR, now, rand(9000, 20000));
        } else if (max === uSede) {
            c.alvoX = b.margemX; c.alvoY = b.margemY;
            mudar(c, BEBER, now, 14000);
        } else if (max === uCalor) {
            c.alvoX = b.margemX + rand(-70, 70); c.alvoY = b.margemY + rand(-70, 70);
            mudar(c, BANHO, now, rand(10000, 17000));
        } else {
            escolherPasto(c);
            mudar(c, PASTAR, now, rand(5000, 11000));
        }
    }

    // ---------- Locomoção ----------
    function irAte(c, x, y, vel, dt, parada) {
        const dx = x - c.x, dy = y - c.y;
        if (dx * dx + dy * dy < parada * parada) return true;
        girarPara(c, Math.atan2(dy, dx) + c.desvio, 0.14, dt);
        c.x += Math.cos(c.angle) * vel * dt;
        c.y += Math.sin(c.angle) * vel * dt;
        return false;
    }

    function separar(c, dt) {
        let fx = 0, fy = 0;
        for (let i = 0; i < lista.length; i++) {
            const o = lista[i];
            if (o === c || !o.alive) continue;
            const dx = c.x - o.x, dy = c.y - o.y, min = c.r + o.r + 8;
            if (dx > min || dx < -min || dy > min || dy < -min) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 > min * min || d2 < 0.01) continue;
            const d = Math.sqrt(d2), p = (min - d) / min;
            fx += dx / d * p; fy += dy / d * p;
        }
        c.x += fx * 1.6 * dt; c.y += fy * 1.6 * dt;
    }

    function agir(c, env) {
        const dt = env.dt, now = env.now, b = c.bando;
        const agua = c.crippled;
        c.run = false; c.digging = false;
        const cansaco = (0.6 + c.folego * 0.4) * (c.speedMult || 1);
        switch (c.estado) {
            case PASTAR:
                if (irAte(c, c.alvoX, c.alvoY, CAP.VEL, dt, 14)) {
                    if (!agua) {
                        c.digging = true;
                        c.fome = Math.max(0, c.fome - 0.0011 * dt);
                        c.hp = Math.min(c.maxHp, c.hp + 0.025 * dt);
                        if (Math.random() < 0.004 * dt) escolherPasto(c);
                    } else escolherPasto(c);
                }
                break;
            case ANDAR:
            case BRINCAR: {
                const v = c.estado === BRINCAR ? CAP.VEL_TROTE : CAP.VEL;
                c.run = c.estado === BRINCAR;
                if (irAte(c, c.alvoX, c.alvoY, v, dt, 18)) c.ate = Math.min(c.ate, now);
                break;
            }
            case VIGIAR:
                c.angle += Math.sin(now * 0.0011 + c.fase) * 0.025 * dt;
                break;
            case ALERTA:
                girarPara(c, Math.atan2(c.ameacaY - c.y, c.ameacaX - c.x), 0.11, dt);
                break;
            case FUGIR: {
                c.run = true;
                girarPara(c, direcaoDeFuga(c) + c.desvio, 0.2, dt);
                const v = (agua ? CAP.VEL_AGUA : CAP.VEL_FUGA) * cansaco * (c.isBaby ? 0.88 : 1);
                c.x += Math.cos(c.angle) * v * dt;
                c.y += Math.sin(c.angle) * v * dt;
                c.folego = Math.max(0, c.folego - 0.0022 * dt);
                // com o agressor colado ela atravessa nadando; só mergulha depois de abrir distância
                if (agua && c.ameacaTipo !== 4 && now - c.desde > 700 &&
                    (c.ameacaTipo !== 5 || Math.abs(c.x - c.ameacaX) + Math.abs(c.y - c.ameacaY) > 650)) {
                    mudar(c, MERGULHAR, now, rand(3500, 6500));
                }
                break;
            }
            case MERGULHAR:
                if (c.medo > 0.6) {
                    // ainda assustada: desliza pra longe do perigo, sem sair da água
                    const a = Math.atan2(c.y - c.ameacaY, c.x - c.ameacaX);
                    if (isInRiver(c.x + Math.cos(a) * 55, c.y + Math.sin(a) * 55)) {
                        girarPara(c, a, 0.12, dt);
                        c.x += Math.cos(c.angle) * CAP.VEL_AGUA * 0.35 * dt;
                        c.y += Math.sin(c.angle) * CAP.VEL_AGUA * 0.35 * dt;
                    }
                } else irAte(c, b.margemX, b.margemY, CAP.VEL_AGUA * 0.35, dt, 40);
                c.folego = Math.max(0, c.folego - 0.0016 * dt);
                break;
            case BEBER:
                if (irAte(c, c.alvoX, c.alvoY, CAP.VEL_TROTE * 0.75, dt, 12) || agua) {
                    c.digging = true;
                    c.sede = Math.max(0, c.sede - 0.0032 * dt);
                    if (c.sede <= 0.03) c.ate = Math.min(c.ate, now);
                }
                break;
            case BANHO:
                if (agua) {
                    c.calor = Math.max(0, c.calor - 0.0022 * dt);
                    c.sede = Math.max(0, c.sede - 0.001 * dt);
                    c.angle += Math.sin(now * 0.0007 + c.fase) * 0.012 * dt;
                    c.x += Math.cos(c.angle) * 0.35 * dt;
                    c.y += Math.sin(c.angle) * 0.35 * dt;
                } else irAte(c, c.alvoX, c.alvoY, CAP.VEL_TROTE * 0.7, dt, 8);
                break;
            case DORMIR:
                c.sono = Math.max(0, c.sono - 0.00085 * dt);
                c.hp = Math.min(c.maxHp, c.hp + 0.018 * dt);
                break;
            case SEGUIR:
                if (!c.mae || !c.mae.alive) { c.ate = now; break; }
                c.run = c.mae.run;
                if (irAte(c, c.mae.x, c.mae.y, c.mae.run ? CAP.VEL_FUGA * 0.92 : CAP.VEL_TROTE, dt, 62)) c.ate = now;
                break;
            case DEFENDER:
                c.run = true;
                irAte(c, c.ameacaX, c.ameacaY, CAP.VEL_TROTE, dt, 105);
                girarPara(c, Math.atan2(c.ameacaY - c.y, c.ameacaX - c.x), 0.2, dt);
                c.digging = Math.sin(now * 0.012) > 0.3; // bate os dentes
                break;
            case ESQUIVAR: {
                const a = Math.atan2(c.y - c.ameacaY, c.x - c.ameacaX);
                girarPara(c, a + c.desvio, 0.12, dt);
                c.x += Math.cos(c.angle) * CAP.VEL * 1.35 * dt;
                c.y += Math.sin(c.angle) * CAP.VEL * 1.35 * dt;
                break;
            }
            case CABECADA: {
                const ag = c.cabPid ? sim.players[c.cabPid] : null;
                if (!ag || ag.dead || ag.inCabin || now >= c.ate) {
                    mudar(c, FUGIR, now, rand(4200, 6200));
                    break;
                }
                c.run = true;
                if (c.cabFase === "embalo") {
                    const aFuga = Math.atan2(c.y - ag.y, c.x - ag.x);
                    girarPara(c, aFuga, 0.25, dt);
                    c.x += Math.cos(c.angle) * CAP.VEL_FUGA * 0.85 * dt;
                    c.y += Math.sin(c.angle) * CAP.VEL_FUGA * 0.85 * dt;
                    if (now >= c.cabFaseAte) {
                        c.cabFase = "investida";
                        c.cabFaseAte = now + 1500;
                        emit("fauna-event", { id: c.id, x: c.x, y: c.y, ev: "capivara_alarme" });
                    }
                } else {
                    const dx = ag.x - c.x, dy = ag.y - c.y;
                    const ang = Math.atan2(dy, dx);
                    girarPara(c, ang, 0.28, dt);
                    c.x += Math.cos(c.angle) * CAP.VEL_FUGA * 1.18 * dt;
                    c.y += Math.sin(c.angle) * CAP.VEL_FUGA * 1.18 * dt;
                    const alc = c.r + (ag.r || 20) + 12;
                    if (dx * dx + dy * dy <= alc * alc) {
                        emit("take-damage", { targetId: c.cabPid, damage: 11, knockAngle: ang, knockForce: 9, fromCapybara: true });
                        c.ameacaX = ag.x; c.ameacaY = ag.y; c.ameacaTipo = 5;
                        mudar(c, FUGIR, now, rand(4800, 6800));
                    } else if (now >= c.cabFaseAte) {
                        c.ameacaX = ag.x; c.ameacaY = ag.y; c.ameacaTipo = 5;
                        mudar(c, FUGIR, now, rand(4500, 6500));
                    }
                }
                break;
            }
            case LUTO:
                irAte(c, c.alvoX, c.alvoY, CAP.VEL * 0.6, dt, 38);
                break;
        }
    }

    function corpoEMundo(c, env) {
        const dt = env.dt;
        c.crippled = isInRiver(c.x, c.y);
        c.fome = Math.min(1, c.fome + 0.000045 * dt);
        c.sede = Math.min(1, c.sede + 0.00006 * dt);
        c.sono = Math.min(1, c.sono + (sim.isDay ? 0.000022 : 0.00007) * dt);
        if (sim.isDay && !env.chovendo && !c.crippled) c.calor = Math.min(1, c.calor + 0.000055 * dt);
        c.medo = Math.max(0, c.medo - 0.0028 * dt);
        if (c.estado !== FUGIR && c.estado !== MERGULHAR) c.folego = Math.min(1, c.folego + 0.0018 * dt);

        if (c.burnTimer > 0) {
            if (c.crippled) c.burnTimer = 0;
            else {
                c.burnTimer -= (env.chovendo ? 4 : 1) * dt;
                c.hp -= 0.35 * dt;
                c.medo = 1;
                if (c.hp <= 0) { matar(c, null, env.now); return; }
            }
        }
        if (((frame + c.fase) & 3) === 0) {
            empurrarDeObstaculos(c, c.r);
            const est = estruturasPerto(c.x, c.y, 140);
            for (let i = 0; i < est.length; i++) {
                const s = est[i];
                if (!ESTRUTURAS_BLOQUEIO.has(s.type)) continue;
                const dx = c.x - s.x, dy = c.y - s.y, min = c.r + (s.r || 24);
                const d2 = dx * dx + dy * dy;
                if (d2 >= min * min || d2 < 0.01) continue;
                const d = Math.sqrt(d2);
                c.x = s.x + dx / d * min; c.y = s.y + dy / d * min;
            }
        }
        c.x = clamp(c.x, c.r, MAP - c.r);
        c.y = clamp(c.y, c.r, MAP - c.r);

        // Anti-travamento: se quer andar e não sai do lugar, tenta contornar
        if (((frame + c.fase) & 31) === 0) {
            const quer = c.estado === FUGIR || c.estado === ANDAR || c.estado === SEGUIR || c.estado === BEBER;
            const andou = Math.abs(c.x - c.ultX) + Math.abs(c.y - c.ultY);
            c.travado = quer && andou < 7 ? c.travado + 1 : 0;
            c.desvio = c.travado > 0 ? (c.fase & 1 ? 1 : -1) * Math.min(1.9, c.travado * 0.65) : c.desvio * 0.4;
            if (c.travado > 6) { c.travado = 0; escolherPasto(c); }
            c.ultX = c.x; c.ultY = c.y;
        }
    }

    function matar(c, killerId, now) {
        if (!c.alive) return;
        c.alive = false; c.hp = 0;
        const b = c.bando;
        b.n--;
        if (b.lider === c) b.lider = null;
        if (b.sentinela === c) b.sentinela = null;
        for (let i = 0; i < lista.length; i++) {
            const o = lista[i];
            if (!o.alive || o.bando !== b) continue;
            lembrar(o, c.x, c.y, 1);
            if (o.mae === c) o.mae = null;
            if (c.mae === o && o.medo < 0.3) {
                o.alvoX = c.x; o.alvoY = c.y;
                mudar(o, LUTO, now, 12000);
            }
        }
        const assassino = killerId ? sim.players[killerId] : null;
        if (assassino) panico(c, killerId, assassino, now);
        emit("entity-killed", { kind: "animal", id: c.id, killerId, x: c.x, y: c.y, isBaby: c.isBaby });
    }

    function dano(c, qtd, killerId, now, burn = false) {
        if (!c.alive || !(qtd > 0)) return false;
        c.hp -= qtd;
        if (c.hp <= 0) { matar(c, killerId, now); return true; }
        if (burn) c.burnTimer = Math.max(c.burnTimer, 150);
        const p = killerId ? sim.players[killerId] : null;
        c.medo = 1;
        if (p) panico(c, killerId, p, now);
        else {
            ameaca.x = c.ameacaX; ameaca.y = c.ameacaY; ameaca.tipo = c.ameacaTipo;
            alarmar(c, now);
        }
        if (c.estado !== CABECADA) mudar(c, FUGIR, now, 4200);
        return true;
    }

    // ---------- Vida social, 1x por segundo ----------
    function segundoBando(b, now) {
        let sx = 0, sy = 0, n = 0, candidato = null, melhor = -1;
        for (let i = 0; i < lista.length; i++) {
            const c = lista[i];
            if (!c.alive || c.bando !== b) continue;
            sx += c.x; sy += c.y; n++;
            if (c.isBaby) continue;
            if (!b.lider) { b.lider = c; c.genes.ld = 1; }
            else if (c !== b.lider && c.genes.ld) c.genes.ld = 0;
            const nota = c.folego + c.coragem - c.sono - c.fome + Math.random() * 0.6;
            if (nota > melhor) { melhor = nota; candidato = c; }
        }
        b.n = n;
        if (n === 0) return;
        b.x = sx / n; b.y = sy / n;
        if (!b.sentinela || now >= b.trocaSentinelaAt) {
            const antigo = b.sentinela;
            b.sentinela = n > 1 ? candidato : null;
            if (antigo && antigo !== b.sentinela && antigo.estado === VIGIAR) antigo.ate = now;
            b.trocaSentinelaAt = now + rand(14000, 26000);
        }
        if (!b.temMargem || Math.random() < 0.02) procurarMargem(b);
        if (now >= b.migrarAt && b.lider) {
            b.migrarAt = now + rand(45000, 90000);
            let custoMin = Infinity;
            for (let t = 0; t < 8; t++) {
                const a = Math.random() * Math.PI * 2, d = rand(250, 800);
                let x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
                if (b.temMargem) { x = x * 0.55 + b.margemX * 0.45; y = y * 0.55 + b.margemY * 0.45; }
                if (x < 100 || y < 100 || x > MAP - 100 || y > MAP - 100 || inMountain(x, y, 40) || isInRiver(x, y)) continue;
                const fora = temPantano() && !pontoEmPantano(sim.layout, x, y, -80) ? 10 : 0;
                const custo = custoMemoria(b.lider, x, y) + fora;
                if (custo < custoMin) { custoMin = custo; b.pastoX = x; b.pastoY = y; }
            }
        }
    }

    function segundoIndividuo(c, env) {
        const now = env.now;
        for (let i = 0; i < MEM; i++) c.memF[i] *= 0.994; // esquece aos poucos
        if (c.traumaPid !== null && now >= c.traumaAte) c.traumaPid = null;
        if (c.isBaby && now >= c.growAt) {
            c.isBaby = false;
            c.r = Math.round(CAP.R * (c.genes?.sz || 1));
            c.maxHp = c.adultMaxHp || CAP.HP;
            c.hp = c.maxHp;
            c.mae = null;
        }
        if (now >= c.morreAt && c.estado === DORMIR) { matar(c, null, now); return; }
        if (c.fome >= 1) { c.hp -= 1.5; if (c.hp <= 0) { matar(c, null, now); return; } }
        else if (c.hp < c.maxHp && c.medo < 0.25 && c.estado !== FUGIR && c.estado !== CABECADA) {
            c.hp = Math.min(c.maxHp, c.hp + 1.8);
        }

        // Domesticação passiva: ficar perto, calmo e sem atacar faz ela se acostumar
        const vivos = env.vivos;
        let pertoId = null;
        for (let i = 0; i < vivos.length; i++) {
            const p = vivos[i][1];
            if (c.traumaPid === vivos[i][0] && now < c.traumaAte) continue;
            if (Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 520) { pertoId = vivos[i][0]; break; }
        }
        if (pertoId !== null && c.curiosidade > 0.35 && c.estado !== FUGIR) {
            if (c.confiaEm !== pertoId) { c.confiaEm = pertoId; c.confianca = 0; }
            c.confianca = Math.min(0.9, c.confianca + 0.008 * c.curiosidade);
        } else c.confianca = Math.max(0, c.confianca - 0.002);

        // Reprodução: precisa estar alimentada, calma e com um macho do bando por perto
        if (c.prenheAt > 0 && now >= c.prenheAt && c.medo < 0.3) {
            c.prenheAt = 0;
            c.cioAt = now + CAP.CIO_COOLDOWN_MS;
            const ninhada = 1 + ((Math.random() * 3) | 0);
            for (let k = 0; k < ninhada && lista.length < CAP.MAX; k++) {
                criar(c.bando, c.x + rand(-35, 35), c.y + rand(-35, 35), now, c, c._paiGenes || null);
            }
            c._paiGenes = null;
        } else if (c.sex === "F" && !c.isBaby && c.prenheAt === 0 && now >= c.cioAt &&
            c.fome < 0.55 && c.medo < 0.15 && lista.length < CAP.MAX) {
            for (let i = 0; i < lista.length; i++) {
                const m = lista[i];
                if (m.alive && m.sex === "M" && !m.isBaby && m.bando === c.bando &&
                    Math.abs(m.x - c.x) + Math.abs(m.y - c.y) < 300) {
                    c.prenheAt = now + CAP.GESTACAO_MS;
                    c._paiGenes = m.genes || null;
                    break;
                }
            }
        }
    }

    // Ponto seco dentro de um pântano, de preferência na beira de uma poça
    function spawnNoPantano() {
        const ps = sim.layout.pantanos;
        let reserva = null;
        for (let t = 0; t < 400; t++) {
            const s = ps[(Math.random() * ps.length) | 0];
            const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * raioPantano(s, a) * 0.85;
            const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
            if (isInRiver(x, y) || inMountain(x, y, 40)) continue;
            if (isInRiver(x + 350, y) || isInRiver(x - 350, y) || isInRiver(x, y + 350) || isInRiver(x, y - 350)) return { x, y };
            if (!reserva) reserva = { x, y };
        }
        return reserva;
    }

    function acharNinho() {
        if (temPantano()) return spawnNoPantano();
        let pos = acharSpawnLivre(sim.layout, true);
        for (let t = 0; t < 120; t++) { // prefere nascer perto de água
            const p = acharSpawnLivre(sim.layout, true);
            if (isInRiver(p.x + 350, p.y) || isInRiver(p.x - 350, p.y) || isInRiver(p.x, p.y + 350) || isInRiver(p.x, p.y - 350)) { pos = p; break; }
        }
        return pos;
    }

    function popular(now) {
        let tentativas = 0;
        while (bandos.length < CAP.BANDOS && tentativas < 30) {
            tentativas++;
            const pos = acharNinho();
            if (!pos) return;
            if (bandos.some(b => Math.hypot(b.x - pos.x, b.y - pos.y) < 950) && tentativas < 24) continue;
            const b = novoBando(pos.x, pos.y);
            const q = 3 + ((Math.random() * 2) | 0);
            for (let i = 0; i < q; i++) {
                const c = criar(b, pos.x + rand(-90, 90), pos.y + rand(-90, 90), now);
                c.sex = i === 0 ? "M" : (i === 1 ? "F" : c.sex);
            }
            procurarMargem(b);
        }
        if (lista.length < 4 && bandos.length > 0 && lista.length < CAP.MAX) {
            let alvoB = bandos[0];
            for (let i = 1; i < bandos.length; i++) {
                if (bandos[i].n < alvoB.n) alvoB = bandos[i];
            }
            const temM = lista.some(c => c.alive && c.bando === alvoB && c.sex === "M");
            const cNovo = criar(alvoB, alvoB.x + rand(-60, 60), alvoB.y + rand(-60, 60), now);
            cNovo.sex = temM ? "F" : "M";
        }
    }

    function tick(env) {
        frame++;
        for (let i = 0; i < lista.length; i++) {
            const c = lista[i];
            if (!c.alive || c.agarrada) continue;
            // decisões escalonadas: cada capivara pensa 1 a cada 6 frames
            if ((frame + c.fase) % 6 === 0) decidir(c, env);
            agir(c, env);
            if (((frame + c.fase) & 1) === 0) separar(c, env.dt * 2);
            corpoEMundo(c, env);
        }
    }

    function tickSecond(env) {
        let w = 0;
        for (let i = 0; i < lista.length; i++) if (lista[i].alive) lista[w++] = lista[i];
        lista.length = w;
        for (let i = 0; i < lista.length; i++) if (lista[i].alive) segundoIndividuo(lista[i], env);
        for (let i = bandos.length - 1; i >= 0; i--) {
            segundoBando(bandos[i], env.now);
            if (bandos[i].n === 0) bandos.splice(i, 1);
        }
        if (bandos.length < 2 || lista.length < 4) popular(env.now);
    }

    return { lista, bandos, popular, tick, tickSecond, dano, matar, atacada };
}
