// 🌿 Fachada única das espécies novas (o worldSim só conhece este arquivo)
import { criarCapivarasSim } from "./capivara.js";
import { criarJacaresSim } from "./jacare.js";
import { criarSaposSim } from "./sapo.js";

export function criarFaunaSim(ctx) {
    const capivaras = criarCapivarasSim(ctx);
    const jacares = criarJacaresSim(ctx, capivaras);
    const sapos = criarSaposSim(ctx);
    // env persistente: mutado a cada tick, nunca recriado
    const env = { dt: 1, now: 0, vivos: [], fogos: [], chovendo: false, jacares: jacares.lista };
    const vivosSeg = [];
    let iniciado = false;

    function iniciar(now) {
        if (iniciado) return;
        iniciado = true;
        capivaras.popular(now);
        jacares.popular(now);
        sapos.popular(now);
    }

    function tick(dt, now, vivos, fogos, chovendo) {
        iniciar(now);
        env.dt = dt; env.now = now; env.vivos = vivos; env.fogos = fogos; env.chovendo = chovendo;
        env.insetos = ctx.sim.bees;
        jacares.tick(env);
        capivaras.tick(env);
        sapos.tick(env);
    }

    const vivosSegPool = [];
    function tickSecond(now) {
        if (!iniciado) return;
        env.now = now;
        // tickSecond não recebe "vivos" pronto: monta a lista 1x por segundo
        vivosSeg.length = 0;
        const ps = ctx.sim.players;
        for (const pid in ps) {
            const p = ps[pid];
            if (!p || p.dead) continue;
            const idx = vivosSeg.length;
            let pair = vivosSegPool[idx];
            if (!pair) { pair = [pid, p]; vivosSegPool[idx] = pair; }
            else { pair[0] = pid; pair[1] = p; }
            vivosSeg.push(pair);
        }
        env.vivos = vivosSeg;
        jacares.tickSecond(env);
        capivaras.tickSecond(env);
        sapos.tickSecond(env);
    }

    function moduloPorId(id) {
        const c = id.charCodeAt(0);
        if (c === 106) return jacares; // "jac_"
        if (c === 115) return sapos;   // "sap_"
        return capivaras;              // "cap_"
    }

    function hit(id, damage, killerId, now, burn) {
        const mod = moduloPorId(id);
        const l = mod.lista;
        for (let i = 0; i < l.length; i++) {
            if (l[i].id === id && l[i].alive) return mod.dano(l[i], damage, killerId, now, burn);
        }
        return false;
    }

    const dono = (id) => typeof id === "string" && (id.startsWith("cap_") || id.startsWith("jac_") || id.startsWith("sap_"));

    function achar(id) {
        if (typeof id !== "string") return null;
        const l = moduloPorId(id).lista;
        for (let i = 0; i < l.length; i++) {
            if (l[i].id === id && l[i].alive) return l[i];
        }
        return null;
    }

    function juntar(l, out, agoraSnap) {
        for (let i = 0; i < l.length; i++) {
            const e = l[i];
            if (!e.alive) continue;
            let o = e._net;
            if (!o) {
                o = e._net = {
                    id: e.id, x: 0, y: 0, r: 0, hp: 0, maxHp: 0, angle: 0,
                    h: 0, cr: 0, run: 0, dig: 0, bn: 0, gn: null, bb: 0, lv: 0,
                    tg: 0, tx: 0, ty: 0, av: 0, gd: 0
                };
            }
            o.x = Math.round(e.x); o.y = Math.round(e.y); o.r = e.r;
            o.hp = Math.round(e.hp); o.maxHp = e.maxHp; o.angle = Math.round(e.angle * 100) / 100;
            o.cr = e.crippled ? 1 : 0; o.run = e.run ? 1 : 0; o.dig = e.digging ? 1 : 0;
            o.bn = e.burnTimer > 0 ? 1 : 0; o.gn = e.genes || null; o.bb = e.isBaby ? 1 : 0; o.lv = (e.loveUntil > agoraSnap) ? 1 : 0;
            if (e.tongueT > 0) {
                o.tg = 1; o.tx = Math.round(e.tongueX); o.ty = Math.round(e.tongueY);
            } else {
                o.tg = 0;
            }
            o.av = e.aviso ? 1 : 0;
            o.gd = e.gordo ? 1 : 0;
            out.push(o);
        }
    }

    // Entram no mesmo array dos coelhos: rede, interpolação e hitbox já existentes
    function snapshot(out, agoraSnap = Date.now()) {
        juntar(capivaras.lista, out, agoraSnap);
        juntar(jacares.lista, out, agoraSnap);
        juntar(sapos.lista, out, agoraSnap);
    }

    return { tick, tickSecond, hit, dono, achar, snapshot, capivaras, jacares, sapos };
}
