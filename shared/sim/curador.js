// 🧪 IA DO ZUMBI CURADOR
// Não persegue o jogador: fica perto dos zumbis feridos e arremessa poções.
// Só ataca quando o jogador chega perto.
// Unidades: dt em frames, velocidade em px/frame, `now` em ms.

export const CURADOR_CFG = {
    hp: 120,
    r: 17,
    speed: 1.3,
    alcanceAtaque: 110,    // só reage ao jogador dentro desta distância
    dano: 7,
    recargaMordida: 55,    // frames
    visaoFerido: 420,      // procura zumbis feridos até aqui
    alcanceArremesso: 240,
    recargaPocao: 4500,    // ms
    preparoPocao: 500,     // ms de animação antes de soltar
    vooPocao: 550,         // ms no ar
    raioCura: 75,
    cura: 45,
    duracaoPoca: 900       // ms que a poça fica visível
};

/** Aplica os atributos do curador em um zumbi recém-criado. */
export function configurarCurador(z) {
    z.type = "healer";
    z.hp = z.maxHp = CURADOR_CFG.hp;
    z.r = CURADOR_CFG.r;
    z.speed = CURADOR_CFG.speed;
    return z;
}

function maisProximo(lista, x, y, raio, filtro, ignorar = null) {
    let melhor = null, md = raio;
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (e === ignorar || !filtro(e)) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < md) { md = d; melhor = e; }
    }
    return melhor;
}

const ferido = (z) => Boolean(z.active) && z.hp > 0 && z.hp < (z.maxHp || 150);
const jogadorAlvoValido = (p) => !p.dead && !p.inCabin && !p.hidden;

function melhorPaciente(lista, x, y, raio, ignorar) {
    let melhor = null, melhorNota = -Infinity;
    const r2 = raio * raio;
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (e === ignorar || !ferido(e)) continue;
        const dx = e.x - x, dy = e.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        const prio = (e.type === "fire_boss" || e.type === "blood") ? 2.0 : (e.type === "brute" ? 1.5 : 1.0);
        const nota = prio * (1 - e.hp / (e.maxHp || 150)) - Math.sqrt(d2) / (raio * 2);
        if (nota > melhorNota) { melhorNota = nota; melhor = e; }
    }
    return melhor;
}

/**
 * env = { now, dt, players, zombies, pocoes,
 *         mover(z, angulo, vel),        // use o movimento com colisao dos outros zumbis
 *         danoJogador(id, dano, angulo) }
 */
export function atualizarCurador(z, env) {
    const { now, dt, players, zombies, pocoes } = env;
    const C = CURADOR_CFG;

    if (z.biteCooldown > 0) z.biteCooldown -= dt;
    if (z.attackProgress > 0) z.attackProgress = Math.max(0, z.attackProgress - 0.09 * dt);

    // 1. Jogador perto: tenta recuar para manter distancia, mas morde se encurralado
    const alvo = maisProximo(players, z.x, z.y, C.alcanceAtaque, jogadorAlvoValido);
    if (alvo) {
        z.cast = null;
        const angAlvo = Math.atan2(alvo.y - z.y, alvo.x - z.x);
        const d = Math.hypot(alvo.x - z.x, alvo.y - z.y);
        const contato = z.r + (alvo.r || 20);
        if (d > contato + 14) {
            z.angle = angAlvo + Math.PI;
            env.mover(z, z.angle, z.speed * 1.15);
        } else {
            z.angle = angAlvo;
            if (d <= contato + 10 && !(z.biteCooldown > 0)) {
                z.biteCooldown = C.recargaMordida;
                z.attackProgress = 1;
                env.danoJogador(alvo.id, C.dano, z.angle);
            }
        }
        return;
    }

    // 2. Terminando um arremesso
    if (z.cast === "potion") {
        if (now >= z.castAte) {
            z.cast = null;
            z.proximaPocao = now + C.recargaPocao;
            pocoes.push({
                id: z.id + "_" + Math.floor(now),
                x: z.x, y: z.y, x0: z.x, y0: z.y, tx: z.alvoX, ty: z.alvoY,
                h: 0, fase: "voo", t0: now
            });
        }
        return;
    }

    // 3. Procura o zumbi ferido prioritario (curadores nao curam a si mesmos)
    const paciente = melhorPaciente(zombies, z.x, z.y, C.visaoFerido, z);
    if (paciente) {
        const d = Math.hypot(paciente.x - z.x, paciente.y - z.y);
        z.angle = Math.atan2(paciente.y - z.y, paciente.x - z.x);
        if (d > C.alcanceArremesso) {
            env.mover(z, z.angle, z.speed);
        } else if (now >= (z.proximaPocao || 0)) {
            z.cast = "potion";
            z.castAte = now + C.preparoPocao;
            z.alvoX = paciente.x;
            z.alvoY = paciente.y;
        }
        return;
    }

    // 4. Ninguém para curar: vagueia sem ir atrás do jogador
    if (now >= (z.proximoPasso || 0)) {
        z.proximoPasso = now + 2000 + Math.random() * 3000;
        z.angle = Math.random() * Math.PI * 2;
    }
    env.mover(z, z.angle || 0, z.speed * 0.5);
}

/** Chame uma vez por tick (não uma vez por curador). */
export function atualizarPocoes(pocoes, zombies, now) {
    const C = CURADOR_CFG;
    for (let i = pocoes.length - 1; i >= 0; i--) {
        const p = pocoes[i];
        if (p.fase === "voo") {
            const t = Math.min(1, (now - p.t0) / C.vooPocao);
            p.x = p.x0 + (p.tx - p.x0) * t;
            p.y = p.y0 + (p.ty - p.y0) * t;
            p.h = Math.sin(t * Math.PI) * 45;
            if (t < 1) continue;
            p.fase = "poca";
            p.t0 = now;
            p.h = 0;
            p.r = C.raioCura;
            p.recemEstourou = true;
            for (let j = 0; j < zombies.length; j++) {
                const z = zombies[j];
                if (z.type === "healer" || !ferido(z)) continue;
                if (Math.hypot(z.x - p.x, z.y - p.y) > C.raioCura + z.r) continue;
                z.hp = Math.min(z.maxHp || 150, z.hp + C.cura);
            }
        }
        p.k = (now - p.t0) / C.duracaoPoca; // 0..1, usado pelo desenho
        if (p.k >= 1) pocoes.splice(i, 1);
    }
}
