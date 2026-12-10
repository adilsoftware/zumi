// 🐺 IA DE MATILHA DOS LOBOS (Bioma de Frio — andam em grupos e atacam em conjunto)

const PI = Math.PI;
const hip = Math.hypot;
const atan = Math.atan2;
const cos = Math.cos;
const sin = Math.sin;

export function criarLobo(opts = {}, nextIdFn = () => Date.now()) {
    const isAlpha = Boolean(opts.isAlpha);
    const maxHp = isAlpha ? 260 : 185;
    return {
        id: "w_" + nextIdFn(),
        packId: opts.packId || "pack_1",
        isAlpha,
        x: opts.x || 1000,
        y: opts.y || 1000,
        r: isAlpha ? 22 : 19,
        hp: maxHp,
        maxHp,
        alive: true,
        angle: Math.random() * PI * 2,
        speed: isAlpha ? 3.45 : 3.30,
        mode: "patrol", // patrol | chase | flee
        timer: 2 + Math.random() * 4,
        flankAngle: opts.flankAngle || 0,
        slotAngle: opts.slotAngle || 0,
        slotDist: opts.slotDist || 65,
        packTargetPid: null,
        packAlertUntil: 0,
        biteCooldown: 0,
        lastDash: 0,
        dashEndTime: 0,
        isDashing: false,
        atk: 0,
        paw: 1,
        burnTimer: 0,
        fireAvoidUntil: 0,
        fireAwayAng: 0
    };
}

export function alertarMatilha(wolves, packId, ox, oy, targetPid, now) {
    if (!packId || !targetPid) return;
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive || w.packId !== packId || w.mode === "flee") continue;
        if (hip(w.x - ox, w.y - oy) <= 950) {
            w.packTargetPid = targetPid;
            w.packAlertUntil = now + 14000;
            w.mode = "chase";
        }
    }
}

export function atualizarLobos(wolves, env) {
    const { now, dt, emRio, noBiomaFrio, players, rabbits, fires, acoes } = env;

    // 1. Garante que cada matilha ativa tenha um Alfa vivo
    const alphasPorPack = new Map();
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive) continue;
        if (w.isAlpha && !alphasPorPack.has(w.packId)) {
            alphasPorPack.set(w.packId, w);
        }
    }
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive) continue;
        if (!alphasPorPack.has(w.packId)) {
            w.isAlpha = true;
            w.r = 22;
            w.maxHp = 260;
            w.hp = Math.min(w.maxHp, w.hp + 40);
            w.speed = 3.45;
            w.flankAngle = 0;
            alphasPorPack.set(w.packId, w);
        } else if (w !== alphasPorPack.get(w.packId) && w.isAlpha) {
            w.isAlpha = false;
        }
    }

    // 2. Qualquer lobo que avistar um jogador no frio alerta toda a matilha
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive || w.mode === "flee") continue;
        for (let pi = 0; pi < players.length; pi++) {
            const p = players[pi];
            if (p.dead || p.inCabin) continue;
            if (!noBiomaFrio(p.x, p.y)) continue;
            const d = hip(p.x - w.x, p.y - w.y);
            if (p.hidden && d > w.r + 36) continue;
            if (d < 400) {
                alertarMatilha(wolves, w.packId, w.x, w.y, p.id, now);
                break;
            }
        }
    }

    // 3. Atualiza cada lobo
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive) continue;

        if (w.biteCooldown > 0) w.biteCooldown -= dt;
        if (w.atk > 0) w.atk = Math.max(0, w.atk - 0.09 * dt);

        if (w.hp < w.maxHp * 0.14) {
            w.mode = "flee";
        } else if (w.mode === "flee" && w.hp >= w.maxHp * 0.30) {
            w.mode = "patrol";
        }

        const andarLobo = (ang, vel) => {
            const v = emRio(w.x, w.y) ? vel * 0.5 : vel;
            w.x += cos(ang) * v * dt;
            w.y += sin(ang) * v * dt;
        };

        // Fuga se estiver com pouquíssima vida
        if (w.mode === "flee") {
            let pPerto = null, md = 700;
            for (let pi = 0; pi < players.length; pi++) {
                const p = players[pi];
                if (p.dead) continue;
                const d = hip(p.x - w.x, p.y - w.y);
                if (d < md) { md = d; pPerto = p; }
            }
            if (pPerto) {
                w.angle = atan(w.y - pPerto.y, w.x - pPerto.x);
                andarLobo(w.angle, w.speed * 1.15);
            } else {
                w.timer -= dt / 60;
                if (w.timer <= 0) {
                    w.angle = noBiomaFrio(w.x, w.y) ? Math.random() * PI * 2 : PI * 0.5;
                    w.timer = 2 + Math.random() * 3;
                }
                andarLobo(w.angle, w.speed * 0.8);
            }
            continue;
        }

        // Ataque em conjunto da matilha
        if (w.mode === "chase") {
            const alvo = players.find(p => p.id === w.packTargetPid && !p.dead);
            const saiuDoFrio = alvo && !noBiomaFrio(alvo.x, alvo.y) && hip(alvo.x - w.x, alvo.y - w.y) > 420;
            const escondidoLonge = alvo && alvo.hidden && hip(alvo.x - w.x, alvo.y - w.y) > 150;

            if (!alvo || alvo.inCabin || saiuDoFrio || escondidoLonge || now > w.packAlertUntil) {
                w.packTargetPid = null;
                w.mode = "patrol";
                w.isDashing = false;
            } else {
                const d = hip(alvo.x - w.x, alvo.y - w.y);
                const angDireto = atan(alvo.y - w.y, alvo.x - w.x);

                // Alfa vai direto; outros flanqueiam pelos lados para cercar em conjunto
                const usarFlanco = !w.isAlpha && d > 95 && d < 420;
                const angMov = usarFlanco ? (angDireto + w.flankAngle) : angDireto;
                w.angle = angDireto;

                if (d < 240 && now - (w.lastDash || 0) > 2200 && !w.isDashing) {
                    w.isDashing = true;
                    w.lastDash = now;
                    w.dashEndTime = now + 380;
                }
                if (w.isDashing && now > w.dashEndTime) w.isDashing = false;

                const vel = w.speed * (w.isDashing ? 1.55 : 1.18);
                if (d > w.r + (alvo.r || 20) + 2) {
                    andarLobo(angMov, vel);
                }

                if (d <= w.r + (alvo.r || 20) + 12 && w.biteCooldown <= 0) {
                    w.biteCooldown = w.isAlpha ? 44 : 52;
                    w.atk = 1;
                    w.paw *= -1;
                    w.isDashing = false;
                    acoes.danoJogador(alvo.id, w.isAlpha ? 12 : 8, angDireto);
                    // Renova o alerta da matilha enquanto houver contato
                    w.packAlertUntil = now + 10000;
                }
                continue;
            }
        }

        // Evita fogo quando está só patrulhando
        if (w.fireAvoidUntil > now) {
            w.angle = w.fireAwayAng;
            andarLobo(w.angle, w.speed * 0.9);
            continue;
        }
        if (fires && fires.length > 0) {
            for (let fi = 0; fi < fires.length; fi++) {
                const f = fires[fi];
                if (hip(f.x - w.x, f.y - w.y) < (f.r || 160)) {
                    w.fireAvoidUntil = now + 2000;
                    w.fireAwayAng = atan(w.y - f.y, w.x - f.x);
                    break;
                }
            }
        }

        // Patrulha em grupo dentro do bioma de frio
        const alpha = alphasPorPack.get(w.packId);
        if (!w.isAlpha && alpha && alpha.alive) {
            const destX = alpha.x + cos(alpha.angle + w.slotAngle) * w.slotDist;
            const destY = alpha.y + sin(alpha.angle + w.slotAngle) * w.slotDist;
            const dSlot = hip(destX - w.x, destY - w.y);
            if (dSlot > 28) {
                w.angle = atan(destY - w.y, destX - w.x);
                const velSeg = dSlot > 180 ? w.speed * 1.15 : (dSlot > 60 ? 2.6 : 1.9);
                andarLobo(w.angle, velSeg);
            } else {
                w.angle = alpha.angle;
            }
        } else {
            // Alfa patrulha a neve (e caça coelho próximo ocasionalmente)
            let coelhoPerto = null, mdC = 220;
            for (let ri = 0; ri < rabbits.length; ri++) {
                const a = rabbits[ri];
                if (!a.alive || a.isInHole || !noBiomaFrio(a.x, a.y)) continue;
                const da = hip(a.x - w.x, a.y - w.y);
                if (da < mdC) { mdC = da; coelhoPerto = a; }
            }
            if (coelhoPerto) {
                w.angle = atan(coelhoPerto.y - w.y, coelhoPerto.x - w.x);
                andarLobo(w.angle, w.speed * 1.05);
                if (mdC < w.r + (coelhoPerto.r || 15) + 8 && w.biteCooldown <= 0) {
                    w.biteCooldown = 50;
                    w.atk = 1;
                    w.paw *= -1;
                    acoes.danoCoelho(coelhoPerto, 65);
                }
            } else {
                w.timer -= dt / 60;
                if (!noBiomaFrio(w.x, w.y)) {
                    // Volta para o norte (bioma frio)
                    w.angle = -PI / 2 + (Math.random() - 0.5) * 0.7;
                    w.timer = 2.5;
                } else if (w.timer <= 0) {
                    w.angle = Math.random() * PI * 2;
                    w.timer = 3 + Math.random() * 4;
                }
                andarLobo(w.angle, 2.0);
            }
        }
    }
}