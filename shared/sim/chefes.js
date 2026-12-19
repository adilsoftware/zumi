// 👹 CHEFES — habilidades do fire_boss e do Gigante de Sangue (blood)
// Os tempos de recarga e de aviso são em "frames" (dt = 1 equivale a 1/60 s), como o resto dos zumbis.
import { MAP } from "../constants.js";

const MS_POR_FRAME = 1000 / 60;
const VEL_INVESTIDA = 11;
const DUR_INVESTIDA = 34;

const _estAreaBuf = [];

export function criarChefesSim({ sim, emit, isInRiver, estruturasPerto, danoEstrutura, ESTRUTURAS_BLOQUEIO, invocar }) {
    let proxDanoFogo = 0;

    function criarFogo(x, y, r, now, ms = 4000) {
        if (isInRiver(x, y)) return;
        sim.fireZones.push({ x, y, r, expiresAt: now + ms, isBoss: true });
        emit("boss-fire", { x: Math.round(x), y: Math.round(y), r, ms });
    }

    function avisar(z, kind, frames, extra) {
        emit("boss-telegraph", { id: z.id, kind, x: Math.round(z.x), y: Math.round(z.y), ms: Math.round(frames * MS_POR_FRAME), ...extra });
    }

    // Dano em área: jogadores (queda com a distância) + estruturas
    function golpeArea(x, y, r, { dano, forca, danoEst, fogo, tipo }, vivos) {
        for (let i = 0; i < vivos.length; i++) {
            const [pid, p] = vivos[i];
            const d = Math.hypot(p.x - x, p.y - y);
            if (d >= r + 20) continue;
            const f = 1 - d / (r + 20);
            const payload = {
                targetId: pid, damage: Math.round(dano * (0.55 + 0.45 * f)), fromZombie: true, zombieType: tipo,
                knockAngle: Math.atan2(p.y - y, p.x - x), knockForce: forca
            };
            if (fogo) payload.isFireHit = true;
            emit("take-damage", payload);
        }
        const perto = estruturasPerto(x, y, r + 40);
        _estAreaBuf.length = 0;
        for (let i = 0; i < perto.length; i++) _estAreaBuf.push(perto[i]);
        const r2 = r * r;
        for (let i = 0; i < _estAreaBuf.length; i++) {
            const st = _estAreaBuf[i];
            if (ESTRUTURAS_BLOQUEIO.has(st.type) || st.type === "cabin" || st.type === "bed") {
                const dx = st.x - x, dy = st.y - y;
                if (dx * dx + dy * dy < r2) danoEstrutura(st, danoEst);
            }
        }
    }

    // ── 🔥 BOSS DE FOGO ────────────────────────────────────────────────
    function faseDoFogo(z) {
        const pct = z.hp / z.maxHp;
        return pct > 0.66 ? 1 : (pct > 0.33 ? 2 : 3);
    }

    function iniciarInvestida(z, alvo, frames) {
        const ang = Math.atan2(alvo.y - z.y, alvo.x - z.x);
        if (!z._chargeSet) z._chargeSet = new Set();
        else z._chargeSet.clear();
        z.cast = { kind: "charge", etapa: "aviso", t: frames, ang, acertados: z._chargeSet, rastro: 0 };
        z.angle = ang;
        avisar(z, "charge", frames, { angle: ang, length: VEL_INVESTIDA * DUR_INVESTIDA, width: z.r * 2 });
    }

    function tickInvestida(z, c, dt, now, vivos) {
        if (c.etapa === "aviso") {
            c.t -= dt;
            if (c.t <= 0) { c.etapa = "corrida"; c.t = DUR_INVESTIDA; }
            return;
        }
        const passo = VEL_INVESTIDA * dt * (isInRiver(z.x, z.y) ? 0.5 : 1);
        z.x = Math.max(z.r, Math.min(MAP - z.r, z.x + Math.cos(c.ang) * passo));
        z.y = Math.max(z.r, Math.min(MAP - z.r, z.y + Math.sin(c.ang) * passo));
        c.rastro += passo;
        if (c.rastro >= 42) { c.rastro = 0; criarFogo(z.x, z.y, 38, now); }

        for (let i = 0; i < vivos.length; i++) {
            const [pid, p] = vivos[i];
            if (p.inCabin || c.acertados.has(pid) || Math.hypot(p.x - z.x, p.y - z.y) >= z.r + 24) continue;
            c.acertados.add(pid);
            emit("take-damage", { targetId: pid, damage: 28, fromZombie: true, zombieType: z.type, isFireHit: true, knockAngle: c.ang, knockForce: 12 });
        }

        c.t -= dt;
        const perto = estruturasPerto(z.x, z.y, 120);
        for (let i = 0; i < perto.length; i++) {
            const st = perto[i];
            if (!sim.structures[st.id]) continue;
            if (!ESTRUTURAS_BLOQUEIO.has(st.type) && st.type !== "cabin" && st.type !== "bed") continue;
            if (Math.hypot(st.x - z.x, st.y - z.y) < z.r + (st.r || 24)) {
                danoEstrutura(st, 60);
                c.t = 0;
                break;
            }
        }

        if (c.t <= 0) {
            z.cast = null;
            z.cdInvestida = z.fase === 3 ? 300 : (z.fase === 2 ? 360 : 480);
        }
    }

    function tickBossFogo(z, { dt, now, vivos, alvoP, dist, veJogador }) {
        const fase = Math.max(z.fase || 1, faseDoFogo(z)); // fase nunca volta
        if (fase !== (z.fase || 1)) {
            if (fase === 3) z.speed *= 1.15;
            emit("boss-phase", { id: z.id, fase, x: Math.round(z.x), y: Math.round(z.y) });
        }
        z.fase = fase;

        // Invocações: mais rápidas e numerosas a cada fase
        if (now >= (z.nextSummonAt || 0)) {
            z.nextSummonAt = now + (fase === 3 ? 5000 : (fase === 2 ? 6000 : 6500));
            invocar(z, fase === 3 ? 3 : 2);
        }

        if (z.cdInvestida > 0) z.cdInvestida -= dt;
        if (z.cdNova > 0) z.cdNova -= dt;

        const c = z.cast;
        if (c) {
            if (c.kind === "charge") {
                tickInvestida(z, c, dt, now, vivos);
                // Fase 3: emenda uma segunda investida
                if (!z.cast && z.fase === 3 && !c.segunda && alvoP && !alvoP.inCabin && dist < 520) {
                    iniciarInvestida(z, alvoP, 28);
                    z.cast.segunda = true;
                }
            } else {
                c.t -= dt;
                if (c.t <= 0) {
                    golpeArea(z.x, z.y, c.r, { dano: 26, forca: 9, danoEst: 45, fogo: true, tipo: z.type }, vivos);
                    emit("boss-impact", { kind: "nova", x: Math.round(z.x), y: Math.round(z.y), r: c.r });
                    if (z.fase === 3) {
                        for (let k = 0; k < 8; k++) {
                            const a = (Math.PI * 2 / 8) * k;
                            criarFogo(z.x + Math.cos(a) * c.r * 0.75, z.y + Math.sin(a) * c.r * 0.75, 40, now);
                        }
                    }
                    z.cast = null;
                    z.cdNova = z.fase === 3 ? 330 : 420;
                }
            }
            return true;
        }

        if (!veJogador || !alvoP) return false;
        const raioNova = fase === 3 ? 210 : 170;
        if ((fase >= 2 || alvoP.inCabin) && !(z.cdNova > 0) && dist < raioNova - 10) {
            z.cast = { kind: "nova", t: 60, r: raioNova };
            avisar(z, "nova", 60, { r: raioNova });
            return true;
        }
        if (!(z.cdInvestida > 0) && dist > 120 && dist < 440) {
            iniciarInvestida(z, alvoP, 45);
            return true;
        }
        return false;
    }

    // ── GIGANTE DE SANGUE ───────────────────────────────────────────
    function tickGigante(z, { dt, vivos, alvoP, dist, veJogador }) {
        const emFuria = z.hp < z.maxHp * 0.5;
        if (emFuria && (z.fase || 1) < 2) {
            z.fase = 2;
            z.speed *= 1.15;
            emit("boss-phase", { id: z.id, fase: 2, x: Math.round(z.x), y: Math.round(z.y) });
        }
        const furia = emFuria ? 0.7 : 1;
        if (z.cdPisao > 0) z.cdPisao -= dt;
        if (z.cdPedra > 0) z.cdPedra -= dt;

        const c = z.cast;
        if (c) {
            c.t -= dt;
            if (c.t > 0) return true;
            if (c.kind === "stomp") {
                golpeArea(z.x, z.y, c.r, { dano: 30, forca: 16, danoEst: 90, tipo: z.type }, vivos);
                emit("boss-impact", { kind: "stomp", x: Math.round(z.x), y: Math.round(z.y), r: c.r });
                z.cdPisao = 360 * furia;
            } else {
                golpeArea(c.x, c.y, c.r, { dano: 28, forca: 10, danoEst: 80, tipo: z.type }, vivos);
                emit("boss-impact", { kind: "throw", x: Math.round(c.x), y: Math.round(c.y), r: c.r });
                z.cdPedra = 420 * furia;
            }
            z.cast = null;
            return true;
        }

        if (!alvoP) return false;
        if (!(z.cdPisao > 0) && dist < 200) {
            z.cast = { kind: "stomp", t: 55, r: 230 };
            z.attackProgress = 1.0;
            avisar(z, "stomp", 55, { r: 230 });
            return true;
        }
        if (veJogador && !alvoP.inCabin && !(z.cdPedra > 0) && dist > 260 && dist < 800) {
            // A pedra cai onde o jogador ESTAVA: dá para desviar correndo
            const frames = 85;
            z.cast = { kind: "throw", t: frames, x: alvoP.x, y: alvoP.y, r: 110 };
            z.angle = Math.atan2(alvoP.y - z.y, alvoP.x - z.x);
            z.attackProgress = 1.0;
            avisar(z, "throw", frames, { r: 110, tx: Math.round(alvoP.x), ty: Math.round(alvoP.y) });
            return true;
        }
        return false;
    }

    // Retorna true enquanto o chefe está executando uma habilidade (não anda nem morde)
    function tick(z, info) {
        if (z.type === "fire_boss") return tickBossFogo(z, info);
        if (z.type !== "blood") return false;
        if (info.queimando) { z.cast = null; return false; } // o sol interrompe o Gigante
        return tickGigante(z, info);
    }

    // Fogo deixado pelos chefes fere o jogador (no maximo 1 vez a cada 0,5 s, mesmo com zonas sobrepostas)
    function tickFogo(now, vivos) {
        if (now < proxDanoFogo || sim.fireZones.length === 0) return;
        proxDanoFogo = now + 500;
        const fzs = sim.fireZones;
        for (let i = 0; i < vivos.length; i++) {
            const [pid, p] = vivos[i];
            if (p.inCabin) continue;
            for (let k = 0; k < fzs.length; k++) {
                const fz = fzs[k];
                if (!fz.isBoss) continue;
                const lim = fz.r + 14;
                const dx = p.x - fz.x, dy = p.y - fz.y;
                if (Math.abs(dx) < lim && Math.abs(dy) < lim && dx * dx + dy * dy < lim * lim) {
                    emit("take-damage", { targetId: pid, damage: 5, fromZombie: true, isFireHit: true });
                    break;
                }
            }
        }
    }

    return { tick, tickFogo };
}
