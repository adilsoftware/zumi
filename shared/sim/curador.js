// 🧪 IA DO ZUMBI CURADOR (versão tática)
// - Prioriza chefes (fire_boss / blood) e cura de longe, mantendo distância.
// - Sem ninguém ferido, escolta o chefe mais próximo.
// - Se o jogador chega perto, se esconde atrás de um brute (tanque). Só morde se encurralado.
// - A poça deixada pela poção dura alguns segundos:
//     zumbis: velocidade extra + regeneração leve
//     jogador: lentidão + ácido fraco
// - Extras: poção de emergência (autocura), preferência por grupos feridos (cura em área).
// Unidades: dt em frames, velocidade em px/frame, `now` em ms.

export const CURADOR_CFG = {
    hp: 120,
    r: 17,
    speed: 1.3,
    alcanceAtaque: 110,     // só reage ao jogador dentro desta distância
    dano: 7,
    recargaMordida: 55,     // frames

    // --- Cura / arremesso ---
    visaoFerido: 420,       // procura zumbis feridos até aqui
    alcanceArremesso: 240,
    recargaPocao: 4500,     // ms
    preparoPocao: 500,      // ms de animação antes de soltar
    vooPocao: 550,          // ms no ar
    raioCura: 75,
    cura: 45,
    bonusGrupo: 0.15,       // bônus na nota do paciente por cada outro ferido dentro do raio da poção (máx 3)

    // --- Chefes ---
    visaoChefe: 620,        // enxerga chefe ferido de mais longe
    limiarChefe: 0.9,       // chefe abaixo de 90% de vida vira prioridade absoluta
    alcanceChefe: 320,      // cura chefes de mais longe que os demais
    distMinChefe: 140,      // se chegar mais perto que isso do chefe, recua
    visaoEscolta: 800,      // sem feridos: segue o chefe mais próximo dentro desta distância
    distEscolta: 190,       // distância que mantém do chefe ao escoltar

    // --- Esconder atrás do tanque ---
    buscaTanque: 340,       // distância máxima para procurar um brute
    folgaAtrasTanque: 10,   // px extras atrás do brute
    velCorrida: 1.25,       // multiplicador de velocidade ao correr para trás do tanque

    // --- Poça ---
    duracaoPoca: 4000,      // ms que a poça fica no chão (antes era 900)
    duracaoEstouro: 900,    // ms da animação de estouro (use p.kEstouro 0..1 no desenho)
    regenPoca: 8,           // hp/segundo para zumbis feridos dentro da poça
    buffVelMul: 1.2,        // velocidade de zumbis dentro da poça
    buffVelDuracao: 1500,   // ms que o buff dura depois de sair da poça
    lentidaoMul: 0.65,      // velocidade do jogador dentro da poça
    lentidaoDuracao: 700,   // ms de lentidão depois de sair
    acidoDano: 2,           // dano por pulso no jogador
    acidoIntervalo: 500,    // ms entre pulsos

    // --- Poção de emergência ---
    limiarAutoCura: 0.35,   // bebe quando a vida cai abaixo disso
    autoCura: 35,
    recargaAutoCura: 14000  // ms
};

/** Aplica os atributos do curador em um zumbi recém-criado. */
export function configurarCurador(z) {
    z.type = "healer";
    z.hp = z.maxHp = CURADOR_CFG.hp;
    z.r = CURADOR_CFG.r;
    z.speed = CURADOR_CFG.speed;
    return z;
}

/* ---------- Helpers públicos de velocidade (use no seu mover/atualização de player) ---------- */

/** Multiplique a velocidade do zumbi por isto (buff da poça). */
export function multVelZumbi(z, now) {
    return now < (z.buffVelAte || 0) ? (z.buffVelMul || 1) : 1;
}

/** Multiplique a velocidade do jogador por isto (lentidão da poça). */
export function multVelJogador(p, now) {
    return now < (p.slowAte || 0) ? (p.slowMul || 1) : 1;
}

/* ---------- Utilidades internas ---------- */

const vivo = (z) => Boolean(z.active) && z.hp > 0;
const ehChefe = (z) => z.type === "fire_boss" || z.type === "blood";
const ferido = (z) => vivo(z) && z.hp < (z.maxHp || 150);
// Curadores não entram como pacientes: a poção não cura curadores.
const paciente_ok = (z) => ferido(z) && z.type !== "healer";
const jogadorAlvoValido = (p) => !p.dead && !p.inCabin && !p.hidden;

const vel = (z, now, f = 1) => z.speed * f * multVelZumbi(z, now);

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

/** Quantos outros feridos (não curadores) a poção também pegaria ao redor de `alvo`. */
function vizinhosFeridos(lista, alvo, raio) {
    let n = 0;
    const r2 = raio * raio;
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (e === alvo || !paciente_ok(e)) continue;
        const dx = e.x - alvo.x, dy = e.y - alvo.y;
        if (dx * dx + dy * dy <= r2) { if (++n >= 3) break; }
    }
    return n;
}

function melhorPaciente(lista, x, y, raio, ignorar) {
    const C = CURADOR_CFG;
    let melhor = null, melhorNota = -Infinity;
    const r2 = raio * raio;
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (e === ignorar || !paciente_ok(e)) continue;
        const dx = e.x - x, dy = e.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        const prio = ehChefe(e) ? 2.0 : (e.type === "brute" ? 1.5 : 1.0);
        let nota = prio * (1 - e.hp / (e.maxHp || 150)) - Math.sqrt(d2) / (raio * 2);
        nota += vizinhosFeridos(lista, e, C.raioCura) * C.bonusGrupo; // prefere acertar grupos
        if (nota > melhorNota) { melhorNota = nota; melhor = e; }
    }
    return melhor;
}

/** Chefe ferido tem prioridade absoluta (dentro da visão maior de chefes). */
function chefeFerido(lista, x, y, ignorar) {
    const C = CURADOR_CFG;
    let melhor = null, md = C.visaoChefe;
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (e === ignorar || !ehChefe(e) || !ferido(e)) continue;
        if (e.hp >= (e.maxHp || 150) * C.limiarChefe) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < md) { md = d; melhor = e; }
    }
    return melhor;
}

/** Escolhe o paciente com cache de 200ms para não varrer a lista de zumbis todo frame. */
function escolherPaciente(z, zombies, now) {
    const C = CURADOR_CFG;
    if (now < (z.proxBusca || 0)) {
        const a = z.pacienteAtual;
        return a && paciente_ok(a) ? a : null;
    }
    z.proxBusca = now + 200;
    z.pacienteAtual = chefeFerido(zombies, z.x, z.y, z)
        || melhorPaciente(zombies, z.x, z.y, C.visaoFerido, z);
    return z.pacienteAtual;
}

function acharTanque(zombies, z, jogador, raio) {
    return maisProximo(
        zombies, z.x, z.y, raio,
        (e) => e.type === "brute" && vivo(e),
        z
    );
}

function iniciarArremesso(z, alvo, now) {
    const C = CURADOR_CFG;
    z.cast = "potion";
    z.castAte = now + C.preparoPocao;
    z.alvoX = alvo.x;
    z.alvoY = alvo.y;
}

function soltarPocao(z, now, pocoes) {
    const C = CURADOR_CFG;
    z.cast = null;
    z.proximaPocao = now + C.recargaPocao;
    pocoes.push({
        id: z.id + "_" + Math.floor(now),
        x: z.x, y: z.y, x0: z.x, y0: z.y, tx: z.alvoX, ty: z.alvoY,
        h: 0, fase: "voo", t0: now
    });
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

    // 0. Poção de emergência: bebe a própria poção quando está quase morrendo
    if (z.hp < z.maxHp * C.limiarAutoCura && now >= (z.proximaAutoCura || 0)) {
        z.hp = Math.min(z.maxHp, z.hp + C.autoCura);
        z.proximaAutoCura = now + C.recargaAutoCura;
        z.bebeuAte = now + 600; // use no desenho para um brilho verde rápido
    }

    // 1. Poção pronta para sair (solta mesmo se o jogador apareceu no meio do preparo)
    if (z.cast === "potion" && now >= z.castAte) {
        soltarPocao(z, now, pocoes);
        return;
    }

    // 2. Jogador perto
    const alvo = maisProximo(players, z.x, z.y, C.alcanceAtaque, jogadorAlvoValido);
    if (alvo) {
        const angAlvo = Math.atan2(alvo.y - z.y, alvo.x - z.x);
        const d = Math.hypot(alvo.x - z.x, alvo.y - z.y);
        const contato = z.r + (alvo.r || 20);

        // Encurralado / em contato: morde
        if (d <= contato + 10) {
            z.cast = null;
            z.angle = angAlvo;
            if (!(z.biteCooldown > 0)) {
                z.biteCooldown = C.recargaMordida;
                z.attackProgress = 1;
                env.danoJogador(alvo.id, C.dano, z.angle);
            }
            return;
        }

        // Prefere se esconder atrás de um brute
        const tanque = acharTanque(zombies, z, alvo, C.buscaTanque);
        if (tanque) {
            // Já preparando poção? Fica parado, protegido
            if (z.cast === "potion") { z.angle = angAlvo; return; }

            // Ponto atrás do tanque, na linha jogador -> tanque
            const ax = tanque.x - alvo.x, ay = tanque.y - alvo.y;
            const L = Math.hypot(ax, ay) || 1;
            const off = tanque.r + z.r + C.folgaAtrasTanque;
            const sx = tanque.x + (ax / L) * off;
            const sy = tanque.y + (ay / L) * off;
            const ds = Math.hypot(sx - z.x, sy - z.y);

            if (ds > 10) {
                z.angle = Math.atan2(sy - z.y, sx - z.x);
                env.mover(z, z.angle, vel(z, now, C.velCorrida));
                return;
            }

            // Abrigado: encara o jogador e continua curando de trás do tanque
            z.angle = angAlvo;
            if (now >= (z.proximaPocao || 0)) {
                const p = escolherPaciente(z, zombies, now);
                if (p) {
                    const dp = Math.hypot(p.x - z.x, p.y - z.y);
                    if (dp <= (ehChefe(p) ? C.alcanceChefe : C.alcanceArremesso)) iniciarArremesso(z, p, now);
                }
            }
            return;
        }

        // Sem tanque: recua para manter distância
        z.cast = null;
        z.angle = angAlvo + Math.PI;
        env.mover(z, z.angle, vel(z, now, 1.15));
        return;
    }

    // 3. Preparando arremesso (sem jogador por perto)
    if (z.cast === "potion") return;

    // 4. Paciente: chefe ferido sempre tem prioridade e é curado de longe
    const paciente = escolherPaciente(z, zombies, now);
    if (paciente) {
        const chefe = ehChefe(paciente);
        const d = Math.hypot(paciente.x - z.x, paciente.y - z.y);
        const ang = Math.atan2(paciente.y - z.y, paciente.x - z.x);
        const alcance = chefe ? C.alcanceChefe : C.alcanceArremesso;
        z.angle = ang;

        if (d > alcance) {
            env.mover(z, ang, vel(z, now));
        } else if (now >= (z.proximaPocao || 0)) {
            iniciarArremesso(z, paciente, now);
        } else if (chefe && d < C.distMinChefe) {
            // Em recarga e perto demais do chefe: abre distância
            env.mover(z, ang + Math.PI, vel(z, now, 1.1));
        }
        return;
    }

    // 5. Ninguém ferido: escolta o chefe mais próximo
    const chefe = maisProximo(zombies, z.x, z.y, C.visaoEscolta, (e) => ehChefe(e) && vivo(e), z);
    if (chefe) {
        const d = Math.hypot(chefe.x - z.x, chefe.y - z.y);
        const ang = Math.atan2(chefe.y - z.y, chefe.x - z.x);
        z.angle = ang;
        if (d > C.distEscolta + 40) env.mover(z, ang, vel(z, now));
        else if (d < C.distEscolta - 40) env.mover(z, ang + Math.PI, vel(z, now, 0.6));
        return;
    }

    // 6. Nada para fazer: vagueia sem ir atrás do jogador
    if (now >= (z.proximoPasso || 0)) {
        z.proximoPasso = now + 2000 + Math.random() * 3000;
        z.angle = Math.random() * Math.PI * 2;
    }
    env.mover(z, z.angle || 0, vel(z, now, 0.5));
}

/**
 * Chame uma vez por tick (não uma vez por curador).
 * env (opcional, mas necessário para lentidão/ácido no jogador):
 *   { players, danoJogador(id, dano, angulo) }
 * O jogo deve multiplicar a velocidade por multVelZumbi / multVelJogador.
 */
export function atualizarPocoes(pocoes, zombies, now, env = {}) {
    const C = CURADOR_CFG;
    const players = env.players || [];

    for (let i = pocoes.length - 1; i >= 0; i--) {
        const p = pocoes[i];

        if (p.fase === "voo") {
            const t = Math.min(1, (now - p.t0) / C.vooPocao);
            p.x = p.x0 + (p.tx - p.x0) * t;
            p.y = p.y0 + (p.ty - p.y0) * t;
            p.h = Math.sin(t * Math.PI) * 45;
            if (t < 1) continue;

            // Estourou: cura instantânea + vira poça
            p.fase = "poca";
            p.t0 = now;
            p.ultimo = now;
            p.proxAcido = now + C.acidoIntervalo;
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

        // --- Efeitos contínuos da poça ---
        const dtMs = Math.min(100, Math.max(0, now - (p.ultimo ?? now)));
        p.ultimo = now;

        // Zumbis: velocidade extra + regeneração leve
        for (let j = 0; j < zombies.length; j++) {
            const z = zombies[j];
            if (!vivo(z)) continue;
            if (Math.hypot(z.x - p.x, z.y - p.y) > p.r + z.r) continue;
            z.buffVelAte = now + C.buffVelDuracao;
            z.buffVelMul = C.buffVelMul;
            if (z.type !== "healer" && ferido(z)) {
                z.hp = Math.min(z.maxHp || 150, z.hp + C.regenPoca * dtMs / 1000);
            }
        }

        // Jogador: lentidão + ácido fraco
        const pulsoAcido = now >= (p.proxAcido || 0);
        if (pulsoAcido) p.proxAcido = now + C.acidoIntervalo;
        for (let j = 0; j < players.length; j++) {
            const pl = players[j];
            if (pl.dead || pl.inCabin) continue;
            if (Math.hypot(pl.x - p.x, pl.y - p.y) > p.r + (pl.r || 20)) continue;
            pl.slowAte = now + C.lentidaoDuracao;
            pl.slowMul = C.lentidaoMul;
            if (pulsoAcido && env.danoJogador) {
                env.danoJogador(pl.id, C.acidoDano, Math.atan2(pl.y - p.y, pl.x - p.x), C.lentidaoDuracao);
            }
        }

        p.k = (now - p.t0) / C.duracaoPoca;                       // 0..1 vida total da poça
        p.kEstouro = Math.min(1, (now - p.t0) / C.duracaoEstouro); // 0..1 só a animação de estouro
        if (p.k >= 1) pocoes.splice(i, 1);
    }
}
