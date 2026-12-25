// 🐊 JACARÉ: predador de emboscada, ectotérmico, territorial.
// Toma sol para esquentar, caça conforme a fome, arrasta a presa pra água, digere,
// disputa território, guarda rancor de quem o feriu e recua quando está mal.
// Flags no snapshot: run = investida, digging = boca aberta, crippled = submerso.
import { MAP } from "../constants.js";
import { pontoEmPantano, raioPantano } from "../world.js";
import { RACAS_JACARE, distCor, herdarGenes, sortearGenes } from "./genetica.js";

export const JAC = {
    MAX: 14,
    R: 30,
    HP: 520,
    VEL_TERRA: 1.05,
    VEL_INVESTIDA: 5.6,
    VEL_NADO: 2.1,
    VEL_BOTE_AGUA: 6.4,
    VISAO: 520,
    TERRITORIO: 850,
    BOTE: 230,
    MORDIDA_DANO: 32,
    GIRO_DANO: 7,
    RANCOR_MS: 120000,
    FOME_CACA: 0.38,     // abaixo disso ignora animais (jacaré cheio convive com capivara)
    COLEIRA: 500         // o quanto para fora do pântano ele aceita ir atrás de uma presa
};

const EMBOSCAR = 0, PATRULHAR = 1, SOLEAR = 2, ESPREITAR = 3, AVISAR = 4, BOTE = 5,
    ARRASTAR = 6, COMER = 7, DIGERIR = 8, RECUAR = 9, DISPLAY = 10, DUELO = 11, RECUPERAR = 12, VOLTAR = 13;

const P_NENHUMA = 0, P_JOGADOR = 1, P_CAPIVARA = 2, P_COELHO = 3, P_PEIXE = 4, P_ZUMBI = 5;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);

function girarPara(k, alvo, taxa, dt) {
    let d = alvo - k.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    k.angle += d * Math.min(1, taxa * dt);
}

export function criarJacaresSim(ctx, capivaras) {
    const { sim, emit, isInRiver, inMountain, empurrarDeObstaculos, estruturasPerto, ESTRUTURAS_BLOQUEIO, danoCoelho, danoZumbi } = ctx;
    const lista = [];
    const busca = { tipo: 0, ref: null, pid: null, nota: 0 };
    let frame = 0;

    function temPantano() {
        const ps = sim.layout && sim.layout.pantanos;
        return !!ps && ps.length > 0;
    }
    // Sem pântano no layout, o mapa inteiro vale (comportamento antigo)
    function noHabitat(x, y, pad) {
        return !temPantano() || pontoEmPantano(sim.layout, x, y, pad);
    }
    function temRancor(k) {
        return k.presaTipo === P_JOGADOR && k.rancorPid !== null && k.rancorPid === k.presaPid;
    }
    function largarRival(k) {
        const o = k.rival;
        if (!o) return;
        k.rival = null;
        if (o.rival === k) o.rival = null;
    }

    function acharAgua(out) {
        if (temPantano()) {
            const ps = sim.layout.pantanos;
            for (let t = 0; t < 900; t++) {
                const s = ps[(Math.random() * ps.length) | 0];
                const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * raioPantano(s, a) * 0.9;
                const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
                if (isInRiver(x, y)) { out.x = x; out.y = y; return true; }
            }
            return false;
        }
        for (let t = 0; t < 600; t++) {
            const x = 150 + Math.random() * (MAP - 300), y = 150 + Math.random() * (MAP - 300);
            if (isInRiver(x, y)) { out.x = x; out.y = y; return true; }
        }
        return false;
    }

    function criar(now, opts = {}) {
        const isBaby = Boolean(opts.isBaby);
        const isAlbinoBoss = Boolean(opts.isAlbinoBoss);
        const p = opts.x !== undefined ? { x: opts.x, y: opts.y } : { x: 0, y: 0 };
        if (opts.x === undefined && !acharAgua(p)) return null;
        const genes = opts.genes || sortearGenes(RACAS_JACARE);
        const porte = isAlbinoBoss ? 1.42 : (genes.sz || rand(0.88, 1.22));
        const hpAdulto = isAlbinoBoss ? 960 : Math.round(JAC.HP * porte);
        const hpJac = isBaby ? (isAlbinoBoss ? 190 : Math.round(110 * porte)) : hpAdulto;
        const k = {
            id: "jac_" + (sim.nextEntityId++),
            x: p.x, y: p.y,
            r: isBaby ? Math.round(JAC.R * 0.48 * porte) : Math.round(JAC.R * porte),
            hp: hpJac, maxHp: hpJac, adultMaxHp: hpAdulto,
            speedMult: isAlbinoBoss ? 1.32 : (genes.sp || 1),
            isAlbinoBoss,
            noBreed: Boolean(opts.noBreed || isAlbinoBoss),
            alive: true, angle: rand(0, Math.PI * 2),
            run: false, digging: false, crippled: true,
            porte, casaX: opts.casaX ?? p.x, casaY: opts.casaY ?? p.y, praiaX: p.x, praiaY: p.y, temPraia: false,
            estado: EMBOSCAR, desde: now, ate: now + rand(5000, 15000),
            fome: rand(0.25, 0.75), calor: rand(0.35, 0.8), folego: 1,
            agressao: rand(0.2, 1), paciencia: rand(0.3, 1),
            presaTipo: P_NENHUMA, presa: null, presaPid: null,
            pvx: 0, pvy: 0, pux: 0, puy: 0, rastro: null,
            rancorPid: null, rancorAte: 0, rival: null, duelos: 0,
            alvoX: p.x, alvoY: p.y, mordidaAt: 0, biteAnimUntil: 0, giroAt: 0, danoNoAgarre: 0,
            burnTimer: 0, fase: (Math.random() * 12) | 0,
            ultX: p.x, ultY: p.y, travado: 0, desvio: 0, genes,
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            growAt: isBaby ? now + 180000 : 0,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            nestId: opts.nestId || null,
            loveUntil: 0,
            mateCooldownAt: now + rand(35000, 95000),
            courtWith: null,
            courtSec: 0
        };
        acharPraia(k);
        lista.push(k);
        return k;
    }

    function acharNinhoMae(k) {
        if (!k.nestId || !sim.nests) return null;
        for (let i = 0; i < sim.nests.length; i++) {
            const n = sim.nests[i];
            if (n.id === k.nestId) return n;
        }
        k.nestId = null;
        return null;
    }

    function mudar(k, estado, now, dur) {
        k.estado = estado;
        k.desde = now;
        k.ate = now + dur;
    }

    function acharPraia(k) {
        for (let raio = 80; raio <= 1500; raio += 70) {
            for (let i = 0; i < 16; i++) {
                const a = i * Math.PI / 8 + raio;
                const x = k.casaX + Math.cos(a) * raio, y = k.casaY + Math.sin(a) * raio;
                if (x < 80 || y < 80 || x > MAP - 80 || y > MAP - 80) continue;
                if (!isInRiver(x, y) && !inMountain(x, y, 30)) {
                    k.praiaX = x; k.praiaY = y; k.temPraia = true; return;
                }
            }
        }
        k.temPraia = false;
    }

    function escolherPontoNaAgua(k) {
        for (let t = 0; t < 14; t++) {
            const a = Math.random() * Math.PI * 2, d = rand(100, JAC.TERRITORIO);
            const x = k.casaX + Math.cos(a) * d, y = k.casaY + Math.sin(a) * d;
            if (isInRiver(x, y) && noHabitat(x, y, 0)) { k.alvoX = x; k.alvoY = y; return; }
        }
        k.alvoX = k.casaX; k.alvoY = k.casaY;
    }

    // ---------- Escolha de presa: custo x benefício ----------
    function pontuar(k, tipo, ref, pid, valor) {
        const dx = ref.x - k.x, dy = ref.y - k.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > JAC.VISAO * JAC.VISAO) return;
        const vingando = tipo === P_JOGADOR && k.rancorPid === pid;
        if (!vingando && !noHabitat(ref.x, ref.y, JAC.COLEIRA)) return;
        const d = Math.sqrt(d2);
        let nota = valor * (1 - d / JAC.VISAO);
        if (tipo === P_CAPIVARA && isolada(ref)) nota *= 1.35; // longe do bando é alvo fácil
        const molhada = isInRiver(ref.x, ref.y);
        nota *= molhada ? 1.55 : 0.92;
        if (ref.hp < (ref.maxHp || 100) * 0.4) nota *= 1.45; // presa ferida
        if (ref.isBaby) nota *= 1.25;
        if (!sim.isDay) nota *= 1.3;                 // caça melhor à noite
        const hx = ref.x - k.casaX, hy = ref.y - k.casaY;
        if (hx * hx + hy * hy > JAC.TERRITORIO * JAC.TERRITORIO) nota *= 0.3;
        if (nota > busca.nota) { busca.nota = nota; busca.tipo = tipo; busca.ref = ref; busca.pid = pid; }
    }

    function isolada(c) {
        const caps = capivaras.lista;
        for (let i = 0; i < caps.length; i++) {
            const o = caps[i];
            if (o !== c && o.alive && Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 230) return false;
        }
        return true;
    }

    function procurarPresa(k, env) {
        busca.tipo = P_NENHUMA; busca.ref = null; busca.pid = null; busca.nota = 0;
        if (k.isBaby) return false;
        const ninho = acharNinhoMae(k);
        const defendendoNinho = Boolean(ninho && !ninho.hatched);
        const comFome = defendendoNinho || k.fome > JAC.FOME_CACA;
        const V = JAC.VISAO;
        const caps = capivaras.lista;
        for (let i = 0; comFome && i < caps.length; i++) {
            const c = caps[i];
            if (c.alive && !c.agarrada && Math.abs(c.x - k.x) < V && Math.abs(c.y - k.y) < V) pontuar(k, P_CAPIVARA, c, null, 1.25);
        }
        const coelhos = sim.animals;
        for (let i = 0; comFome && i < coelhos.length; i++) {
            const a = coelhos[i];
            if (a.alive && !a.isInHole && Math.abs(a.x - k.x) < V && Math.abs(a.y - k.y) < V) pontuar(k, P_COELHO, a, null, 0.75);
        }
        if (comFome && k.crippled) {
            const fs = sim.fish;
            for (let i = 0; i < fs.length; i++) {
                const f = fs[i];
                if (f.alive && !f.hookedBy && Math.abs(f.x - k.x) < V && Math.abs(f.y - k.y) < V) pontuar(k, P_PEIXE, f, null, k.fome > 0.5 ? 0.7 : 0.35);
            }
        }
        // Zumbi isolado que chega muito perto do jacare vira alvo de briga territorial
        const zs = sim.zombies;
        for (let i = 0; i < zs.length; i++) {
            const z = zs[i];
            if (!z.active || z.type === "fire_boss" || z.type === "blood") continue;
            const dxk = z.x - k.x, dyk = z.y - k.y;
            if (Math.abs(dxk) > 260 || Math.abs(dyk) > 260 || dxk * dxk + dyk * dyk > 67600) continue;
            let sozinho = true;
            for (let j = 0; j < zs.length; j++) {
                if (j === i || !zs[j].active) continue;
                const dxx = zs[j].x - z.x, dyy = zs[j].y - z.y;
                if (Math.abs(dxx) < 240 && Math.abs(dyy) < 240 && dxx * dxx + dyy * dyy < 57600) { sozinho = false; break; }
            }
            if (sozinho) pontuar(k, P_ZUMBI, z, null, 1.35);
        }
        const vivos = env.vivos;
        for (let i = 0; i < vivos.length; i++) {
            const pid = vivos[i][0], p = vivos[i][1];
            const rancorAtivo = k.rancorPid === pid && env.now < k.rancorAte;
            let invadiuNinho = false;
            if (defendendoNinho) {
                const dxn = p.x - ninho.x, dyn = p.y - ninho.y;
                invadiuNinho = (dxn * dxn + dyn * dyn) < 102400;
            }
            if (p.inCabin || (p.hidden && !rancorAtivo && !invadiuNinho)) continue;
            const dxp = p.x - k.x, dyp = p.y - k.y;
            const pertoBoca = (dxp * dxp + dyp * dyp) < 52900; // 230px: reage mais cedo na terra
            let v = 0.42 + k.agressao * 0.65;
            if (p.torchLit && !invadiuNinho && !pertoBoca) v *= 0.35;
            if (rancorAtivo) v += 1.6;
            if (invadiuNinho) v += 1.5;
            if (pertoBoca) v += 0.85;
            pontuar(k, P_JOGADOR, p, pid, v);
        }
        return busca.tipo !== P_NENHUMA && (defendendoNinho || busca.nota > 0.52 - k.fome * 0.45);
    }

    function presaValida(k, now = Date.now()) {
        const p = k.presa;
        if (!p) return false;
        if (k.presaTipo === P_JOGADOR) {
            if (sim.players[k.presaPid] !== p || p.dead || p.inCabin) return false;
            if (!p.hidden) return true;
            const dx = p.x - k.x, dy = p.y - k.y;
            return k.rancorPid === k.presaPid && now < k.rancorAte && (dx * dx + dy * dy) < 144400;
        }
        if (k.presaTipo === P_ZUMBI) return Boolean(p.active);
        if (k.presaTipo === P_COELHO) return p.alive && !p.isInHole;
        if (k.presaTipo === P_CAPIVARA) return p.alive && (k.estado === ARRASTAR || !p.agarrada);
        return p.alive;
    }

    function soltar(k) {
        if (k.estado === ARRASTAR && k.presaTipo === P_CAPIVARA && k.presa) k.presa.agarrada = false;
        k.presa = null; k.presaPid = null; k.presaTipo = P_NENHUMA; k.danoNoAgarre = 0;
    }

    function ferirPresa(k, qtd, env) {
        const p = k.presa, tipo = k.presaTipo;
        if (tipo === P_JOGADOR) {
            emit("take-damage", {
                targetId: k.presaPid, damage: qtd, knockAngle: k.angle, knockForce: 7,
                fromCaiman: true, fromAlbinoCaiman: Boolean(k.isAlbinoBoss)
            });
            return false;
        }
        if (tipo === P_CAPIVARA) {
            p.hp -= qtd;
            if (p.hp <= 0) { capivaras.matar(p, null, env.now); return true; }
            if (capivaras.atacada) capivaras.atacada(p, k, 4, env.now);
            return false;
        }
        if (tipo === P_ZUMBI) {
            if (danoZumbi) danoZumbi(p, Math.round(qtd * 1.6));
            return !p.active;
        }
        if (tipo === P_COELHO) { danoCoelho(p, qtd * 3); return !p.alive; }
        p.alive = false;
        emit("entity-killed", { kind: "fish", id: p.id, killerId: null, x: p.x, y: p.y });
        return true;
    }

    // ---------- Fogo ----------
    function fogoPerto(k, env) {
        const fs = env.fogos;
        for (let i = 0; i < fs.length; i++) {
            const dx = fs[i].x - k.x, dy = fs[i].y - k.y, r = fs[i].r + 45;
            if (dx * dx + dy * dy < r * r) return fs[i];
        }
        return null;
    }

    function procurarRival(k) {
        for (let i = 0; i < lista.length; i++) {
            const o = lista[i];
            if (o === k || !o.alive || o.rival) continue;
            if (o.estado !== EMBOSCAR && o.estado !== PATRULHAR) continue;
            const dx = o.x - k.x, dy = o.y - k.y;
            if (dx * dx + dy * dy < 270 * 270) return o;
        }
        return null;
    }

    // ---------- Decisão ----------
    function decidir(k, env) {
        const now = env.now;
        const vida = k.hp / k.maxHp;

        const fogo = fogoPerto(k, env);
        if (fogo && k.estado !== RECUAR) {
            soltar(k); largarRival(k);
            k.alvoX = k.casaX; k.alvoY = k.casaY;
            mudar(k, RECUAR, now, 5500);
            return;
        }
        if (vida < 0.28 && k.estado !== RECUAR && k.estado !== RECUPERAR) {
            soltar(k); largarRival(k);
            k.alvoX = k.casaX; k.alvoY = k.casaY;
            mudar(k, RECUAR, now, 9000);
            return;
        }

        switch (k.estado) {
            case ESPREITAR: {
                if (!presaValida(k, now) || now >= k.ate) { soltar(k); voltarARotina(k, env); return; }
                if (!temRancor(k) && !noHabitat(k.x, k.y, JAC.COLEIRA + 200)) {
                    soltar(k); mudar(k, VOLTAR, now, 20000); return;
                }
                const dx = k.presa.x - k.x, dy = k.presa.y - k.y;
                const d2 = dx * dx + dy * dy;
                const durBote = isInRiver(k.x, k.y) ? 850 : 1050;
                if (d2 < 85 * 85) {
                    mudar(k, BOTE, now, durBote);
                } else if (d2 < JAC.BOTE * JAC.BOTE) {
                    if (k.presaTipo === P_JOGADOR) {
                        emit("fauna-event", { id: k.id, x: k.x, y: k.y, ev: "jacare_sibilo" });
                        mudar(k, AVISAR, now, 550);
                    } else mudar(k, BOTE, now, durBote);
                }
                return;
            }
            case AVISAR:
                if (!presaValida(k, now)) { soltar(k); voltarARotina(k, env); return; }
                if (now >= k.ate) mudar(k, BOTE, now, isInRiver(k.x, k.y) ? 850 : 1050);
                return;
            case BOTE:
                if (now >= k.ate) { soltar(k); mudar(k, RECUPERAR, now, 2600); }
                return;
            case ARRASTAR:
                if (!presaValida(k, now)) { soltar(k); mudar(k, COMER, now, 6000); return; }
                if (now >= k.ate) { soltar(k); mudar(k, RECUPERAR, now, 3000); }
                return;
            case COMER:
                if (now >= k.ate) {
                    k.fome = Math.max(0, k.fome - 0.7);
                    k.hp = Math.min(k.maxHp, k.hp + 110);
                    mudar(k, DIGERIR, now, rand(35000, 60000));
                }
                return;
            case RECUAR:
                if (now >= k.ate && !fogo) mudar(k, RECUPERAR, now, 12000);
                return;
            case RECUPERAR:
                if (now >= k.ate && vida > 0.45) voltarARotina(k, env);
                return;
            case DISPLAY: {
                const o = k.rival;
                if (!o || !o.alive || o.rival !== k) { k.rival = null; voltarARotina(k, env); return; }
                if (now < k.ate) return;
                const meu = k.porte * (0.5 + k.agressao) * vida;
                const dele = o.porte * (0.5 + o.agressao) * (o.hp / o.maxHp);
                if (Math.abs(meu - dele) < 0.28) {
                    mudar(k, DUELO, now, 4500); mudar(o, DUELO, now, 4500);
                } else {
                    const perdedor = meu < dele ? k : o, vencedor = perdedor === k ? o : k;
                    ceder(perdedor, vencedor, env);
                }
                return;
            }
            case DUELO: {
                const o = k.rival;
                if (!o || !o.alive || o.rival !== k) { k.rival = null; voltarARotina(k, env); return; }
                if (now >= k.ate || vida < 0.55) ceder(k.hp < o.hp ? k : o, k.hp < o.hp ? o : k, env);
                return;
            }
            case VOLTAR: {
                const dx = k.casaX - k.x, dy = k.casaY - k.y;
                if (dx * dx + dy * dy < 120 * 120 || now >= k.ate) voltarARotina(k, env);
                return;
            }
        }

        // Filhote fica perto da mãe ou da água segura
        if (k.isBaby) {
            let mae = null;
            if (k.motherId) {
                for (let i = 0; i < lista.length; i++) {
                    if (lista[i].alive && lista[i].id === k.motherId) { mae = lista[i]; break; }
                }
            }
            if (mae) {
                const dxm = mae.x - k.x, dym = mae.y - k.y;
                if (dxm * dxm + dym * dym > 22500) {
                    k.alvoX = mae.x; k.alvoY = mae.y;
                    mudar(k, PATRULHAR, now, 3000);
                    return;
                }
            }
        }

        // Mesmo em rotina/sol/digerindo, se uma presa invadir perto, reage
        if (k.estado !== DIGERIR || k.fome > 0.40 || vida < 0.99) {
            if (procurarPresa(k, env)) {
                k.presa = busca.ref; k.presaTipo = busca.tipo; k.presaPid = busca.pid;
                mudar(k, ESPREITAR, now, 6000 + k.paciencia * 9000);
                return;
            }
        }
        const ninho = acharNinhoMae(k);
        if (ninho && !ninho.hatched) {
            const dxn = ninho.x - k.x, dyn = ninho.y - k.y;
            if (dxn * dxn + dyn * dyn > 12100) {
                k.alvoX = ninho.x; k.alvoY = ninho.y;
                mudar(k, SOLEAR, now, 6000);
                return;
            }
        }
        if ((k.estado === EMBOSCAR || k.estado === PATRULHAR) && Math.random() < 0.08) {
            const o = procurarRival(k);
            if (o) {
                k.rival = o; o.rival = k;
                mudar(k, DISPLAY, now, 3200); mudar(o, DISPLAY, now, 3200);
                emit("fauna-event", { id: k.id, x: k.x, y: k.y, ev: "jacare_rugido" });
                return;
            }
        }
        const hx = k.x - k.casaX, hy = k.y - k.casaY;
        if (hx * hx + hy * hy > JAC.TERRITORIO * JAC.TERRITORIO * 1.7) {
            mudar(k, VOLTAR, now, 20000);
            return;
        }
        if (now >= k.ate || (k.estado === SOLEAR && (!sim.isDay || env.chovendo || k.calor > 0.96))) {
            voltarARotina(k, env);
        }
    }

    function voltarARotina(k, env) {
        const now = env.now;
        if (sim.isDay && !env.chovendo && k.temPraia && k.calor < 0.5) {
            k.alvoX = k.praiaX; k.alvoY = k.praiaY;
            mudar(k, SOLEAR, now, rand(25000, 50000));
        } else if (k.fome > 0.45 && Math.random() < 0.6) {
            mudar(k, EMBOSCAR, now, rand(12000, 28000) * (0.6 + k.paciencia));
        } else {
            escolherPontoNaAgua(k);
            mudar(k, PATRULHAR, now, rand(8000, 17000));
        }
    }

    function ceder(perdedor, vencedor, env) {
        perdedor.rival = null; vencedor.rival = null;
        vencedor.duelos++;
        vencedor.agressao = Math.min(1, vencedor.agressao + 0.06);
        perdedor.agressao = Math.max(0.1, perdedor.agressao - 0.12);
        const a = Math.atan2(perdedor.y - vencedor.y, perdedor.x - vencedor.x);
        for (let d = 1400; d >= 500; d -= 150) { // o perdedor procura um novo território
            const x = perdedor.x + Math.cos(a) * d, y = perdedor.y + Math.sin(a) * d;
            if (x > 150 && y > 150 && x < MAP - 150 && y < MAP - 150 && isInRiver(x, y) && noHabitat(x, y, 0)) {
                perdedor.casaX = x; perdedor.casaY = y;
                acharPraia(perdedor);
                break;
            }
        }
        mudar(perdedor, VOLTAR, env.now, 15000);
        mudar(vencedor, PATRULHAR, env.now, 9000);
        escolherPontoNaAgua(vencedor);
    }

    // ---------- Ações ----------
    // Velocidade suavizada da presa, para o bote mirar onde ela vai estar
    function rastrear(k, p, dt) {
        if (k.rastro !== p) {
            k.rastro = p; k.pvx = 0; k.pvy = 0;
        } else if (dt > 0) {
            const vx = (p.x - k.pux) / dt, vy = (p.y - k.puy) / dt;
            if (vx * vx + vy * vy < 144) { // ignora teleporte/respawn
                k.pvx += (vx - k.pvx) * 0.15;
                k.pvy += (vy - k.pvy) * 0.15;
            }
        }
        k.pux = p.x; k.puy = p.y;
    }

    function irAte(k, x, y, vel, dt, parada, taxa) {
        const dx = x - k.x, dy = y - k.y;
        if (dx * dx + dy * dy < parada * parada) return true;
        girarPara(k, Math.atan2(dy, dx) + k.desvio, taxa, dt);
        k.x += Math.cos(k.angle) * vel * dt;
        k.y += Math.sin(k.angle) * vel * dt;
        return false;
    }

    function agir(k, env) {
        const dt = env.dt, now = env.now;
        const agua = isInRiver(k.x, k.y);
        const torpor = (0.72 + k.calor * 0.34) * (k.speedMult || 1) * (k.isBaby ? 0.72 : 1);
        const nado = (agua ? JAC.VEL_NADO : JAC.VEL_TERRA) * torpor;
        k.run = false; k.digging = false;
        k.crippled = agua;
        if (now < (k.biteAnimUntil || 0)) {
            k.digging = true;
            k.run = true;
        }

        // Mordida reativa imediata: quem ficar na frente da boca do jacare (na terra ou agua) leva mordida
        if (!k.isBaby && k.estado !== RECUAR && k.estado !== DUELO && k.estado !== BOTE && k.estado !== ARRASTAR && now >= k.mordidaAt) {
            const cosF = Math.cos(k.angle), sinF = Math.sin(k.angle);
            const vivos = env.vivos;
            for (let vi = 0; vi < vivos.length; vi++) {
                const pid = vivos[vi][0], p = vivos[vi][1];
                if (p.inCabin || (p.hidden && k.rancorPid !== pid)) continue;
                const alcBoca = k.r + (p.r || 20) + 4;
                const dx = p.x - k.x, dy = p.y - k.y;
                const d2 = dx * dx + dy * dy;
                if (d2 >= alcBoca * alcBoca) continue;
                const d = Math.sqrt(d2) || 1;
                const naFrente = (dx * cosF + dy * sinF) / d > 0.15 || d < k.r + 18;
                if (!naFrente) continue;
                k.mordidaAt = now + 1350;
                k.biteAnimUntil = now + 420;
                k.digging = true;
                k.run = true;
                k.angle = Math.atan2(dy, dx);
                k.rancorPid = pid;
                k.rancorAte = now + JAC.RANCOR_MS;
                const multAlb = k.isAlbinoBoss ? 1.32 : 1.0;
                emit("fauna-event", { id: k.id, x: k.x, y: k.y, ev: "jacare_mordida" });
                emit("take-damage", {
                    targetId: pid, damage: Math.round(JAC.MORDIDA_DANO * k.porte * multAlb),
                    knockAngle: k.angle, knockForce: 7,
                    fromCaiman: true, fromAlbinoCaiman: Boolean(k.isAlbinoBoss)
                });
                k.presa = p; k.presaPid = pid; k.presaTipo = P_JOGADOR;
                mudar(k, ESPREITAR, now, 6500);
                break;
            }
        }

        switch (k.estado) {
            case EMBOSCAR:
                k.angle += Math.sin(now * 0.0004 + k.fase) * 0.004 * dt;
                if (!agua) irAte(k, k.casaX, k.casaY, nado, dt, 30, 0.07);
                break;
            case PATRULHAR:
                if (irAte(k, k.alvoX, k.alvoY, nado * 0.7, dt, 40, 0.045)) escolherPontoNaAgua(k);
                break;
            case SOLEAR:
                k.crippled = false;
                if (irAte(k, k.alvoX, k.alvoY, nado, dt, 25, 0.06)) {
                    k.digging = Math.sin(now * 0.0009 + k.fase) > -0.2; // boca aberta termorregulando
                }
                break;
            case DIGERIR:
                k.hp = Math.min(k.maxHp, k.hp + 0.02 * dt);
                if (k.temPraia && sim.isDay) { irAte(k, k.praiaX, k.praiaY, nado * 0.55, dt, 30, 0.04); k.crippled = false; }
                else irAte(k, k.casaX, k.casaY, nado * 0.55, dt, 60, 0.04);
                break;
            case ESPREITAR: {
                const p = k.presa;
                if (!p) break;
                rastrear(k, p, dt);
                irAte(k, p.x, p.y, nado * (agua ? 0.78 : 1.28), dt, 56, 0.11);
                break;
            }
            case AVISAR: {
                const p = k.presa;
                if (!p) break;
                rastrear(k, p, dt);
                k.crippled = false; k.digging = true;
                girarPara(k, Math.atan2(p.y - k.y, p.x - k.x), 0.18, dt);
                break;
            }
            case BOTE: {
                const p = k.presa;
                if (!p || !presaValida(k, now)) break;
                k.run = true; k.digging = true; k.crippled = false;
                const v = (agua ? JAC.VEL_BOTE_AGUA : JAC.VEL_INVESTIDA) * torpor;
                rastrear(k, p, dt);
                const antecipa = Math.min(22, Math.hypot(p.x - k.x, p.y - k.y) / v) * 0.75;
                irAte(k, p.x + k.pvx * antecipa, p.y + k.pvy * antecipa, v, dt, Math.max(12, k.r * 0.65), 0.16);
                k.folego = Math.max(0, k.folego - 0.006 * dt);
                const alcance = k.r + (p.r || 20) + 3;
                const dx = p.x - k.x, dy = p.y - k.y;
                if (dx * dx + dy * dy < alcance * alcance && now >= k.mordidaAt) {
                    k.mordidaAt = now + 1400;
                    k.biteAnimUntil = now + 420;
                    emit("fauna-event", { id: k.id, x: k.x, y: k.y, ev: "jacare_mordida" });
                    const multAlb = k.isAlbinoBoss ? 1.32 : 1.0;
                    const morreu = ferirPresa(k, JAC.MORDIDA_DANO * k.porte * multAlb, env);
                    if (morreu) { soltar(k); mudar(k, COMER, now, 7000); }
                    else if (k.presaTipo === P_CAPIVARA) {
                        k.presa.agarrada = true;
                        mudar(k, ARRASTAR, now, 6500);
                    } else {
                        // jogador não é agarrado: morde, recua e dá tempo de reagir
                        soltar(k);
                        mudar(k, RECUPERAR, now, 2800);
                    }
                }
                break;
            }
            case ARRASTAR: {
                const p = k.presa;
                if (!p || !p.alive) break;
                k.run = true; k.digging = true;
                if (agua) {
                    k.angle += 0.19 * dt; // giro da morte
                    if (now >= k.giroAt) {
                        k.giroAt = now + 650;
                        emit("fauna-event", { id: k.id, x: k.x, y: k.y, ev: "jacare_giro" });
                        if (ferirPresa(k, JAC.GIRO_DANO * 5, env)) { soltar(k); mudar(k, COMER, now, 7000); break; }
                    }
                } else irAte(k, k.casaX, k.casaY, JAC.VEL_TERRA * 1.5, dt, 10, 0.1);
                p.x = k.x + Math.cos(k.angle) * (k.r + p.r * 0.45);
                p.y = k.y + Math.sin(k.angle) * (k.r + p.r * 0.45);
                p.angle = k.angle + Math.PI / 2;
                p.crippled = agua; p.run = false; p.digging = false;
                break;
            }
            case COMER:
                k.digging = Math.sin(now * 0.008) > 0;
                break;
            case RECUAR:
                k.run = true;
                irAte(k, k.casaX, k.casaY, nado * 1.6, dt, 45, 0.13);
                break;
            case RECUPERAR:
                k.folego = Math.min(1, k.folego + 0.003 * dt);
                k.hp = Math.min(k.maxHp, k.hp + 0.035 * dt);
                irAte(k, k.casaX, k.casaY, nado * 0.6, dt, 70, 0.05);
                break;
            case VOLTAR:
                irAte(k, k.casaX, k.casaY, nado, dt, 80, 0.06);
                break;
            case DISPLAY: {
                const o = k.rival;
                if (!o) break;
                k.crippled = false;
                k.digging = Math.sin(now * 0.006) > -0.4;
                girarPara(k, Math.atan2(o.y - k.y, o.x - k.x), 0.1, dt);
                break;
            }
            case DUELO: {
                const o = k.rival;
                if (!o) break;
                k.run = true; k.digging = true; k.crippled = false;
                irAte(k, o.x, o.y, nado * 1.25, dt, k.r + o.r, 0.12);
                if (now >= k.mordidaAt) {
                    const dx = o.x - k.x, dy = o.y - k.y, m = k.r + o.r + 25;
                    if (dx * dx + dy * dy < m * m) {
                        k.mordidaAt = now + rand(900, 1500);
                        o.hp = Math.min(o.hp, Math.max(o.maxHp * 0.3, o.hp - 38 * k.porte)); // duelo ritual, não é até a morte
                    }
                }
                break;
            }
        }
    }

    function corpoEMundo(k, env) {
        const dt = env.dt;
        k.fome = Math.min(1, k.fome + (k.estado === DIGERIR ? 0.000009 : 0.000032) * dt);
        if (sim.isDay && !env.chovendo && !k.crippled) k.calor = Math.min(1, k.calor + 0.00022 * dt);
        else k.calor = Math.max(0.05, k.calor - (sim.isDay ? 0.000035 : 0.000065) * dt);
        if (k.burnTimer > 0) {
            if (k.crippled) k.burnTimer = 0;
            else {
                k.burnTimer -= (env.chovendo ? 4 : 1) * dt;
                k.hp -= 0.35 * dt;
                if (k.hp <= 0) { matar(k, null); return; }
            }
        }
        if (k.estado !== EMBOSCAR || ((frame + k.fase) & 3) === 0) {
            empurrarDeObstaculos(k, k.r);
            const est = estruturasPerto(k.x, k.y, 175);
            for (let i = 0; i < est.length; i++) {
                const s = est[i];
                if (!ESTRUTURAS_BLOQUEIO.has(s.type)) continue;
                const dx = k.x - s.x, dy = k.y - s.y, min = k.r + (s.r || 24);
                const d2 = dx * dx + dy * dy;
                if (d2 >= min * min || d2 < 0.01) continue;
                const d = Math.sqrt(d2);
                k.x = s.x + dx / d * min; k.y = s.y + dy / d * min;
            }
        }
        if (((frame + k.fase) & 31) === 0) {
            const quer = k.estado === VOLTAR || k.estado === RECUAR || k.estado === ESPREITAR;
            const andou = Math.abs(k.x - k.ultX) + Math.abs(k.y - k.ultY);
            k.travado = quer && andou < 6 ? k.travado + 1 : 0;
            k.desvio = k.travado > 0 ? (k.fase & 1 ? 1 : -1) * Math.min(1.8, k.travado * 0.6) : k.desvio * 0.4;
            k.ultX = k.x; k.ultY = k.y;
        }
        k.x = clamp(k.x, k.r, MAP - k.r);
        k.y = clamp(k.y, k.r, MAP - k.r);
    }

    function matar(k, killerId) {
        if (!k.alive) return;
        k.alive = false; k.hp = 0;
        soltar(k);
        if (k.rival) { k.rival.rival = null; k.rival = null; }
        emit("entity-killed", { kind: "animal", id: k.id, killerId, x: k.x, y: k.y, isBaby: Boolean(k.isBaby), isAlbinoBoss: Boolean(k.isAlbinoBoss) });
    }

    function dano(k, qtd, killerId, now, burn = false) {
        if (!k.alive || !(qtd > 0)) return false;
        k.hp -= qtd;
        if (k.hp <= 0) { matar(k, killerId); return true; }
        if (burn) k.burnTimer = Math.max(k.burnTimer, 150);
        const p = killerId ? sim.players[killerId] : null;
        if (k.isBaby) {
            soltar(k);
            k.alvoX = k.casaX; k.alvoY = k.casaY;
            mudar(k, RECUAR, now, 4500);
            return true;
        }
        if (p) {
            k.rancorPid = killerId; k.rancorAte = now + JAC.RANCOR_MS;
            if (k.estado === ARRASTAR) {
                // bater nele enquanto arrasta faz ele largar a presa
                k.danoNoAgarre += qtd;
                if (k.danoNoAgarre >= 60) { soltar(k); mudar(k, RECUAR, now, 4500); }
            } else if ((k.hp > k.maxHp * 0.28 || (p.x - k.x) * (p.x - k.x) + (p.y - k.y) * (p.y - k.y) < 18225) && k.estado !== BOTE && k.estado !== AVISAR) {
                // Se está encurralado (< 135px), mesmo ferido na água revida com bote!
                if (k.rival) { k.rival.rival = null; k.rival = null; }
                soltar(k);
                k.presa = p; k.presaPid = killerId; k.presaTipo = P_JOGADOR;
                emit("fauna-event", { id: k.id, x: k.x, y: k.y, ev: "jacare_sibilo" });
                mudar(k, AVISAR, now, 420);
            }
        }
        return true;
    }

    function popular(now) {
        for (let t = 0; t < 50 && lista.length < 10; t++) if (!criar(now)) break;
    }

    function tick(env) {
        frame++;
        for (let i = 0; i < lista.length; i++) {
            const k = lista[i];
            if (!k.alive) continue;
            if ((frame + k.fase) % 5 === 0) decidir(k, env);
            agir(k, env);
            corpoEMundo(k, env);
        }
    }

    function tickSecond(env) {
        let w = 0;
        for (let i = 0; i < lista.length; i++) if (lista[i].alive) lista[w++] = lista[i];
        lista.length = w;
        for (let i = 0; i < lista.length; i++) {
            const k = lista[i];
            if (k.rancorPid !== null && env.now >= k.rancorAte) k.rancorPid = null;
            if (k.fome >= 1) { k.hp -= 0.6; if (k.hp <= 0) matar(k, null); }
            else if (k.hp < k.maxHp && k.estado !== BOTE && k.estado !== DUELO && k.estado !== ARRASTAR) {
                k.hp = Math.min(k.maxHp, k.hp + 2.5);
            }
        }
        for (let i = 0; i < lista.length; i++) {
            if (lista[i].rastro && !lista[i].presa) lista[i].rastro = null; // não segura referência de presa antiga
        }
        const now = env.now;
        function acharPorId(id) {
            for (let q = 0; q < lista.length; q++) {
                if (lista[q].id === id) return lista[q];
            }
            return null;
        }
        // Crescimento dos filhotes
        for (let i = 0; i < lista.length; i++) {
            const k = lista[i];
            if (k.alive && k.isBaby && now >= k.growAt) {
                k.isBaby = false;
                k.r = Math.round(JAC.R * (k.porte || 1));
                k.maxHp = k.adultMaxHp || Math.round(JAC.HP * (k.porte || 1));
                k.hp = k.maxHp;
                k.nestId = null;
            }
        }

        // Namoro M/F -> femea bota ovos em ninho na praia do pantano
        for (let i = 0; i < lista.length; i++) {
            const e = lista[i];
            if (e.loveUntil > 0 && now >= e.loveUntil) {
                const parc = acharPorId(e.courtWith);
                e.loveUntil = 0; e.courtWith = null; e.courtSec = 0; e.mateCooldownAt = now + 180000;
                if (parc) {
                    parc.loveUntil = 0; parc.courtWith = null; parc.courtSec = 0; parc.mateCooldownAt = now + 180000;
                    if (e.sex !== parc.sex && lista.length < JAC.MAX && sim.nests.length < 70) {
                        const mae = e.sex === "F" ? e : parc;
                        const pai = e.sex === "F" ? parc : e;
                        if (!acharNinhoMae(mae) && mae.temPraia) {
                            const ninho = {
                                id: "nj_" + (sim.nextEntityId++),
                                kind: "caiman",
                                x: Math.round(mae.praiaX), y: Math.round(mae.praiaY), r: 22,
                                onTree: false,
                                eggs: Math.random() < 0.45 ? 3 : 2,
                                hatched: false,
                                hatchAt: now + 55000,
                                expireAt: 0,
                                hp: 90, maxHp: 90,
                                motherId: mae.id, fatherId: pai.id,
                                motherGenes: mae.genes, fatherGenes: pai.genes
                            };
                            sim.nests.push(ninho);
                            mae.nestId = ninho.id;
                            emit("nest-added", { id: ninho.id, kind: "caiman", x: ninho.x, y: ninho.y, r: ninho.r, onTree: false, eggs: ninho.eggs, hatched: false, hp: ninho.hp, maxHp: ninho.maxHp });
                        }
                    }
                }
            }
        }
        if (lista.length < JAC.MAX) {
            for (let i = 0; i < lista.length; i++) {
                const a = lista[i];
                if (!a.alive || a.isBaby || a.loveUntil > now || now < (a.mateCooldownAt || 0) || a.nestId) continue;
                let achou = null;
                for (let j = i + 1; j < lista.length; j++) {
                    const b = lista[j];
                    if (!b.alive || b.isBaby || a.sex === b.sex || b.loveUntil > now || now < (b.mateCooldownAt || 0) || b.nestId) continue;
                    if (Math.abs(a.x - b.x) < 190 && Math.abs(a.y - b.y) < 190 && Math.hypot(a.x - b.x, a.y - b.y) <= 190) {
                        achou = b; break;
                    }
                }
                if (achou) {
                    if (a.courtWith === achou.id && achou.courtWith === a.id) {
                        a.courtSec = (a.courtSec || 0) + 1;
                        achou.courtSec = a.courtSec;
                        if (a.courtSec === 6 && Math.random() < 0.72) {
                            a.loveUntil = now + 3000; achou.loveUntil = now + 3000;
                        } else if (a.courtSec >= 9) {
                            a.courtWith = null; achou.courtWith = null; a.courtSec = 0; achou.courtSec = 0;
                            a.mateCooldownAt = now + 25000; achou.mateCooldownAt = now + 25000;
                        }
                    } else if (!a.courtWith && !achou.courtWith) {
                        a.courtWith = achou.id; achou.courtWith = a.id; a.courtSec = 1; achou.courtSec = 1;
                    }
                } else if (a.courtWith) {
                    const p = acharPorId(a.courtWith);
                    if (!p || Math.hypot(a.x - p.x, a.y - p.y) > 260) {
                        a.courtWith = null; a.courtSec = 0;
                        if (p) { p.courtWith = null; p.courtSec = 0; }
                    }
                }
            }
        }

        // Eclosão dos ninhos de jacaré -> nascem filhotes com herança genética
        for (let i = sim.nests.length - 1; i >= 0; i--) {
            const n = sim.nests[i];
            if (n.kind !== "caiman") continue;
            if (!n.hatched && now >= n.hatchAt) {
                n.hatched = true;
                const qtd = n.eggs || 2;
                n.eggs = 0;
                n.expireAt = now + 90000;
                let mae = null;
                for (let mi = 0; mi < lista.length; mi++) {
                    if (lista[mi].alive && lista[mi].id === n.motherId) { mae = lista[mi]; break; }
                }
                const cruzDiferente = n.motherGenes && n.fatherGenes &&
                    (distCor(n.motherGenes.b, n.fatherGenes.b) > 55 || n.motherGenes.pt !== n.fatherGenes.pt);
                let jaNasceuAlbino = false;
                for (let k = 0; k < qtd && lista.length < JAC.MAX; k++) {
                    const fx = mae ? mae.casaX : n.x;
                    const fy = mae ? mae.casaY : n.y;
                    const nasceAlbinoBoss = cruzDiferente && !jaNasceuAlbino && Math.random() < 0.14;
                    if (nasceAlbinoBoss) jaNasceuAlbino = true;
                    const genesFilho = nasceAlbinoBoss
                        ? { b: "#f3f6ea", s: "#cfd8c0", pt: 0, f1: 2, f2: 1, ey: "#ff1744", sz: 1.42, sp: 1.32, iq: 0.90, ag: 1 }
                        : herdarGenes(n.motherGenes, n.fatherGenes, RACAS_JACARE);
                    criar(now, {
                        isBaby: true,
                        isAlbinoBoss: nasceAlbinoBoss,
                        x: n.x + rand(-24, 24),
                        y: n.y + rand(-24, 24),
                        casaX: fx, casaY: fy,
                        genes: genesFilho,
                        motherId: n.motherId, fatherId: n.fatherId,
                        nestId: n.id
                    });
                }
                emit("nest-updated", { id: n.id, eggs: 0, hatched: true, hp: n.hp, maxHp: n.maxHp });
            } else if (n.hatched && n.expireAt > 0 && now >= n.expireAt) {
                sim.nests.splice(i, 1);
                emit("nest-destroyed", { id: n.id, x: n.x, y: n.y });
            }
        }

        if (lista.length < 4 && Math.random() < 0.03) criar(now);
    }

    return { lista, popular, tick, tickSecond, dano };
}
