// 🐺 IA DE MATILHA DOS LOBOS (Bioma de Frio)
// Estados: patrol → stalk_howl → encircle ⇄ lunge → regroup → encircle | flee
// Unidades: dt em frames (~1 a 60fps), velocidade em px/frame, `now` em ms.

const PI = Math.PI;
const hip = Math.hypot;
const atan = Math.atan2;
const cos = Math.cos;
const sin = Math.sin;
const rand = Math.random;

// ⚙️ Balanceamento em um só lugar
export const LOBO_CFG = {
    visao: 400,            // distância em que um lobo avista o jogador
    alcanceAlerta: 950,    // alcance do aviso entre membros
    alcanceUivo: 1600,     // o uivo chama membros ainda mais distantes
    duracaoAlerta: 14000,
    raioCerco: 160,
    raioEspreita: 300,
    tempoEspreitaMax: 4500,
    tempoUivo: 1100,
    botePreparo: 320,      // agachado: é a janela para o jogador reagir
    boteDuracao: 340,
    boteRecuo: 450,        // vulnerável depois do salto
    boteVel: 8.2,
    boteIntervalo: 1000,   // intervalo entre botes da matilha
    raioTocha: 130,
    vantagemPorDefensor: 3, // lobos por jogador para perder o medo do fogo
    reagruparMs: 3000,
    reagruparRecarga: 10000,
    danoMordida: { alfa: 12, comum: 8 },
    danoBote: { alfa: 16, comum: 11 }
};

export function criarEstadoLobos() {
    return { matilhas: new Map(), rastros: new Map(), _zonasMedo: [], _zonasCorajosa: [], _zonasTick: -1 };
}

const _estadoPadrao = criarEstadoLobos();

/** Chame ao reiniciar o mundo ou carregar um save. */
export function resetarMatilhas(estado = _estadoPadrao) {
    estado.matilhas.clear();
    estado.rastros.clear();
    estado._zonasTick = -1;
}

// ⚠️ Ajuste aqui para o nome que o seu player usa quando segura uma tocha
function temTocha(p) {
    return Boolean(p.hasTorch || p.torchLit || p.holding === "torch" || p.weapon === 6 || p.weapon === "torch" || p.weapon === "tocha" || p.accessory === "torch");
}

function acharTocaDoPack(tocas, packId) {
    for (let i = 0; i < tocas.length; i++) {
        if (tocas[i].packId === packId) return tocas[i];
    }
    return null;
}

export function criarLobo(opts = {}, nextIdFn = () => Date.now()) {
    const isPup = Boolean(opts.isPup);
    const isAlpha = !isPup && Boolean(opts.isAlpha);
    const maxHp = isPup ? 60 : (isAlpha ? 260 : 185);
    return {
        id: "w_" + nextIdFn(),
        packId: opts.packId || "pack_1",
        isAlpha,
        isPup,
        x: opts.x || 1000,
        y: opts.y || 1000,
        r: isPup ? 11 : (isAlpha ? 22 : 19),
        hp: maxHp,
        maxHp,
        hpAnt: maxHp,
        alive: true,
        angle: rand() * PI * 2,
        speed: isPup ? 2.4 : (isAlpha ? 3.45 : 3.30),
        mode: "patrol",
        timer: 2 + rand() * 4,
        flankAngle: opts.flankAngle || 0,
        slotAngle: opts.slotAngle ?? rand() * PI * 2,
        slotDist: opts.slotDist || 65,
        cercoOffset: 0,
        packTargetPid: null,
        packAlertUntil: 0,
        biteCooldown: 0,
        // bote
        lungeFase: null,   // "preparo" | "bote" | "recuo"
        lungeAte: 0,
        lungeAng: 0,
        lungeAcertou: false,
        isDashing: false,
        // animação (para o render)
        atk: 0,
        paw: 1,
        howl: 0,           // 0..1 cabeça erguida uivando
        crouch: 0,         // 0..1 agachado (espreita / preparo do bote)
        medo: false,       // rosnando para o fogo
        burnTimer: 0
    };
}

/** Toca na neve: a matilha a defende, descansa e se cura nela. */
export function criarToca({ x, y, packId = "pack_1" }) {
    return { x, y, packId, r: 45 };
}

export function alertarMatilha(wolves, packId, ox, oy, targetPid, now, alcance = LOBO_CFG.alcanceAlerta) {
    if (!packId || !targetPid) return;
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive || w.isPup || w.packId !== packId || w.mode === "flee") continue;
        if (hip(w.x - ox, w.y - oy) <= alcance) {
            w.packTargetPid = targetPid;
            w.packAlertUntil = now + LOBO_CFG.duracaoAlerta;
            if (w.mode === "patrol" || w.mode === "chase") w.mode = "stalk_howl";
        }
    }
}

// ---------- utilidades ----------

function difAng(a, b) {
    return atan(sin(a - b), cos(a - b));
}

function acharJogadorVivo(players, id) {
    for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p.id === id && !p.dead) return p;
    }
    return null;
}

function rastrearJogadores(players, dt, now, rastros) {
    for (let i = 0; i < players.length; i++) {
        const p = players[i];
        let t = rastros.get(p.id);
        if (!t) {
            rastros.set(p.id, { x: p.x, y: p.y, vx: 0, vy: 0, visto: now });
            continue;
        }
        let vx = (p.x - t.x) / Math.max(dt, 0.001);
        let vy = (p.y - t.y) / Math.max(dt, 0.001);
        if (hip(vx, vy) > 12) { vx = 0; vy = 0; } // teleporte / respawn
        t.vx = t.vx * 0.75 + vx * 0.25;
        t.vy = t.vy * 0.75 + vy * 0.25;
        t.x = p.x;
        t.y = p.y;
        t.visto = now;
    }
    for (const [id, t] of rastros) if (t.visto !== now) rastros.delete(id);
}

function prever(p, frames, rastros) {
    const t = rastros.get(p.id);
    return t ? { x: p.x + t.vx * frames, y: p.y + t.vy * frames } : { x: p.x, y: p.y };
}

/** Zonas de fogo que este lobo teme agora. Com coragem, a tocha é ignorada e a fogueira encolhe. */
function zonasDeMedo(env, corajoso, estado) {
    if (estado._zonasTick !== env.now) {
        estado._zonasTick = env.now;
        estado._zonasMedo.length = 0;
        estado._zonasCorajosa.length = 0;
        const fires = env.fires || [];
        for (let i = 0; i < fires.length; i++) {
            const f = fires[i];
            const r = f.r || 160;
            estado._zonasMedo.push({ x: f.x, y: f.y, r });
            estado._zonasCorajosa.push({ x: f.x, y: f.y, r: Math.min(30, r) });
        }
        for (let i = 0; i < env.players.length; i++) {
            const p = env.players[i];
            if (!p.dead && !p.inCabin && temTocha(p)) {
                estado._zonasMedo.push({ x: p.x, y: p.y, r: LOBO_CFG.raioTocha });
            }
        }
    }
    return corajoso ? estado._zonasCorajosa : estado._zonasMedo;
}

function dentroDeZona(x, y, zonas) {
    for (const z of zonas) if (hip(x - z.x, y - z.y) < z.r) return true;
    return false;
}

/** Move o lobo desviando do fogo (contorna pela borda em vez de atravessar). */
function mover(w, ang, vel, env, zonas) {
    const v = (env.emRio(w.x, w.y) ? vel * 0.5 : vel) * env.dt;
    for (const z of zonas) {
        const d = hip(w.x - z.x, w.y - z.y);
        const nd = hip(w.x + cos(ang) * v - z.x, w.y + sin(ang) * v - z.y);
        if (nd >= z.r) continue;
        const fora = atan(w.y - z.y, w.x - z.x);
        if (d < z.r * 0.92) {
            ang = fora; // já está dentro: recua
            w.medo = true;
        } else if (nd < d) {
            const t1 = fora + PI / 2, t2 = fora - PI / 2;
            ang = Math.abs(difAng(t1, ang)) < Math.abs(difAng(t2, ang)) ? t1 : t2;
            w.medo = true;
        }
    }
    w.x += cos(ang) * v;
    w.y += sin(ang) * v;
}

/** Vai até um ponto; retorna a distância que faltava. */
function irPara(w, x, y, vel, env, zonas, folga = 10) {
    const d = hip(x - w.x, y - w.y);
    if (d > folga) mover(w, atan(y - w.y, x - w.x), Math.min(vel, d / Math.max(env.dt, 0.001)), env, zonas);
    return d;
}

function separar(wolves, dt) {
    for (let i = 0; i < wolves.length; i++) {
        const a = wolves[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < wolves.length; j++) {
            const b = wolves[j];
            if (!b.alive) continue;
            const dx = b.x - a.x, dy = b.y - a.y;
            const min = a.r + b.r;
            const d = hip(dx, dy);
            if (d >= min) continue;
            const ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0;
            const emp = Math.min((min - d) * 0.5, 0.8 * dt);
            a.x -= ux * emp; a.y -= uy * emp;
            b.x += ux * emp; b.y += uy * emp;
        }
    }
}

// ---------- cérebro da matilha ----------

function novaMatilha() {
    return {
        membros: [], filhotes: [], alfa: null, alfaId: null,
        alvo: null, fase: "patrol", faseDesde: 0,
        uivoAte: 0, jaUivou: false,
        proximoBote: 0, proximoCerco: 0, proximoReagrupar: 0,
        danoRecente: 0, corajosa: false,
        coelho: null, coelhoAte: 0, proximaCaca: 0
    };
}

function mudarFase(m, fase, now) {
    if (m.fase === fase) return;
    m.fase = fase;
    m.faseDesde = now;
}

function cancelarBote(w) {
    w.lungeFase = null;
    w.isDashing = false;
}

function esquecerAlvo(m, now) {
    for (const w of m.membros) {
        w.packTargetPid = null;
        w.packAlertUntil = 0;
        cancelarBote(w);
    }
    m.alvo = null;
    m.jaUivou = false;
    mudarFase(m, "patrol", now);
}

function montarMatilhas(wolves, env, matilhas) {
    const { now, dt } = env;
    for (const m of matilhas.values()) {
        m.membros.length = 0;
        m.filhotes.length = 0;
    }
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive) continue;
        let m = matilhas.get(w.packId);
        if (!m) matilhas.set(w.packId, m = novaMatilha());
        // dano sofrido desde o último frame
        m.danoRecente += Math.max(0, (w.hpAnt ?? w.hp) - w.hp);
        w.hpAnt = w.hp;
        (w.isPup ? m.filhotes : m.membros).push(w);
    }

    for (const [id, m] of matilhas) {
        if (!m.membros.length && !m.filhotes.length) { matilhas.delete(id); continue; }
        m.danoRecente = Math.max(0, m.danoRecente - 0.6 * dt);

        let alfa = m.membros.find(w => w.id === m.alfaId) || null;
        if (!alfa && m.membros.length) {
            const perdeuAlfa = m.alfaId !== null;
            alfa = m.membros.find(w => w.isAlpha)
                || m.membros.reduce((a, b) => (b.hp > a.hp ? b : a));
            if (!alfa.isAlpha) {
                alfa.isAlpha = true;
                alfa.r = 22;
                alfa.maxHp = 260;
                alfa.hp = alfa.hpAnt = Math.min(260, alfa.hp + 40);
                alfa.speed = 3.45;
            }
            m.alfaId = alfa.id;
            if (perdeuAlfa && m.alvo) reagrupar(m, now);
        }
        for (const w of m.membros) if (w !== alfa) w.isAlpha = false;
        m.alfa = alfa;
    }
}

function reagrupar(m, now) {
    if (now < m.proximoReagrupar) return;
    m.proximoReagrupar = now + LOBO_CFG.reagruparRecarga;
    m.danoRecente = 0;
    for (const w of m.membros) cancelarBote(w);
    mudarFase(m, "regroup", now);
}

/** Distribui os lobos em volta da presa: alfa pressiona, depois corta a fuga (180°) e os lados (±110°). */
function distribuirCerco(m, alvo, lobos) {
    const base = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x);
    const offsets = [PI, 1.92, -1.92, 0.95, -0.95, 2.55, -2.55];
    const livres = lobos.filter(w => w !== m.alfa);
    m.alfa.cercoOffset = 0;
    for (let s = 0; livres.length; s++) {
        const off = offsets[s % offsets.length];
        let melhor = 0, md = Infinity;
        for (let i = 0; i < livres.length; i++) {
            const a = atan(livres[i].y - alvo.y, livres[i].x - alvo.x);
            const d = Math.abs(difAng(a, base + off));
            if (d < md) { md = d; melhor = i; }
        }
        livres[melhor].cercoOffset = off;
        livres.splice(melhor, 1);
    }
}

/** Escolhe quem dá o bote: prefere quem está pelas costas da presa. */
function escolherBote(m, alvo, env, zonas, rastros) {
    const { now } = env;
    if (now < m.proximoBote || (!m.corajosa && dentroDeZona(alvo.x, alvo.y, zonas))) return;
    let saltando = 0;
    for (let i = 0; i < m.membros.length; i++) if (m.membros[i].lungeFase) saltando++;
    if (saltando >= (m.membros.length >= 4 ? 2 : 1)) return;

    const t = rastros.get(alvo.id);
    const andando = t && hip(t.vx, t.vy) > 0.6;
    const costas = andando ? atan(-t.vy, -t.vx) : null;

    let melhor = null, nota = -Infinity;
    for (const w of m.membros) {
        if (w.lungeFase || w.mode === "flee" || w.biteCooldown > 0) continue;
        const d = hip(alvo.x - w.x, alvo.y - w.y);
        if (d < 70 || d > 250) continue;
        let n = rand() * 0.8 - Math.abs(d - 150) / 150;
        if (costas !== null) n += 1.5 * cos(difAng(atan(w.y - alvo.y, w.x - alvo.x), costas));
        if (n > nota) { nota = n; melhor = w; }
    }
    if (!melhor) return;
    melhor.lungeFase = "preparo";
    melhor.lungeAte = now + LOBO_CFG.botePreparo;
    melhor.lungeAcertou = false;
    m.proximoBote = now + LOBO_CFG.boteIntervalo;
}

function planejar(m, wolves, env, estado) {
    const { now, players, noBiomaFrio } = env;
    if (!m.alfa) return;

    // alvo da matilha = o alerta mais recente
    let pid = null, ate = now;
    for (const w of m.membros) {
        if (w.packTargetPid && w.packAlertUntil > ate) { ate = w.packAlertUntil; pid = w.packTargetPid; }
    }
    const alvo = pid ? acharJogadorVivo(players, pid) : null;

    if (alvo) {
        let dMin = Infinity;
        for (const w of m.membros) dMin = Math.min(dMin, hip(alvo.x - w.x, alvo.y - w.y));
        const saiuDoFrio = !noBiomaFrio(alvo.x, alvo.y) && dMin > 420;
        const escondido = alvo.hidden && dMin > 150;
        if (alvo.inCabin || saiuDoFrio || escondido) { esquecerAlvo(m, now); return; }
    } else {
        if (m.alvo || m.fase !== "patrol") esquecerAlvo(m, now);
        return;
    }
    m.alvo = alvo;
    m.coelho = null;

    // quem ouviu o alerta depois também entra
    for (const w of m.membros) {
        if (w.mode === "flee") continue;
        w.packTargetPid = pid;
        w.packAlertUntil = ate;
    }

    const ativos = m.membros.filter(w => w.mode !== "flee");
    const perto = ativos.filter(w => hip(alvo.x - w.x, alvo.y - w.y) < 420).length;
    const defensores = players.filter(p => !p.dead && !p.inCabin && hip(p.x - alvo.x, p.y - alvo.y) < 250).length;
    m.corajosa = perto >= LOBO_CFG.vantagemPorDefensor * Math.max(1, defensores);

    const hpMax = m.membros.reduce((s, w) => s + w.maxHp, 0);
    if (m.danoRecente > hpMax * 0.28) reagrupar(m, now);

    const dAlfa = hip(alvo.x - m.alfa.x, alvo.y - m.alfa.y);
    const ferido = m.membros.some(w => w.hp < w.maxHp);

    if (m.fase === "patrol") mudarFase(m, "stalk_howl", now);

    if (m.fase === "stalk_howl") {
        // uiva quando chega à distância de espreita
        if (!m.jaUivou && dAlfa < LOBO_CFG.raioEspreita + 80) {
            m.jaUivou = true;
            m.uivoAte = now + LOBO_CFG.tempoUivo;
            alertarMatilha(wolves, m.alfa.packId, m.alfa.x, m.alfa.y, pid, now, LOBO_CFG.alcanceUivo);
            env.acoes.uivo?.(m.alfa.x, m.alfa.y, m.alfa.packId);
        }
        const terminouUivo = m.jaUivou && now >= m.uivoAte;
        if (terminouUivo || dAlfa < 130 || ferido || now - m.faseDesde > LOBO_CFG.tempoEspreitaMax) {
            mudarFase(m, "encircle", now);
        }
    } else if (m.fase === "regroup" && now - m.faseDesde > LOBO_CFG.reagruparMs) {
        m.jaUivou = true;
        m.uivoAte = now + 700;
        env.acoes.uivo?.(m.alfa.x, m.alfa.y, m.alfa.packId);
        mudarFase(m, "encircle", now);
    }

    if (m.fase === "encircle") {
        if (now >= m.proximoCerco && ativos.includes(m.alfa)) {
            m.proximoCerco = now + 450;
            distribuirCerco(m, alvo, ativos);
        }
        escolherBote(m, alvo, env, zonasDeMedo(env, m.corajosa, estado), estado.rastros);
    }
}

// ---------- comportamento individual ----------

function morder(w, alvo, dano, env) {
    w.biteCooldown = w.isAlpha ? 44 : 52;
    w.atk = 1;
    w.paw *= -1;
    env.acoes.danoJogador(alvo.id, dano, atan(alvo.y - w.y, alvo.x - w.x));
    w.packAlertUntil = Math.max(w.packAlertUntil, env.now + 10000);
}

function executarBote(w, alvo, env, zonas, rastros) {
    const { now } = env;
    const alcance = w.r + (alvo.r || 20) + 12;

    if (w.lungeFase === "preparo") {
        w.crouch = 1;
        // mira onde a presa vai estar; a direção trava no salto, então dá para esquivar
        const d = hip(alvo.x - w.x, alvo.y - w.y);
        const futuro = prever(alvo, Math.min(28, d / LOBO_CFG.boteVel), rastros);
        w.angle = w.lungeAng = atan(futuro.y - w.y, futuro.x - w.x);
        if (now >= w.lungeAte) {
            w.lungeFase = "bote";
            w.lungeAte = now + LOBO_CFG.boteDuracao;
            w.isDashing = true;
        }
    } else if (w.lungeFase === "bote") {
        w.angle = w.lungeAng;
        mover(w, w.lungeAng, LOBO_CFG.boteVel, env, zonas);
        if (!w.lungeAcertou && hip(alvo.x - w.x, alvo.y - w.y) <= alcance) {
            w.lungeAcertou = true;
            morder(w, alvo, w.isAlpha ? LOBO_CFG.danoBote.alfa : LOBO_CFG.danoBote.comum, env);
        }
        if (now >= w.lungeAte || w.lungeAcertou || w.medo) {
            w.lungeFase = "recuo";
            w.lungeAte = now + LOBO_CFG.boteRecuo;
            w.isDashing = false;
        }
    } else {
        // recuo: se afasta olhando para a presa
        w.angle = atan(alvo.y - w.y, alvo.x - w.x);
        mover(w, w.angle + PI, w.speed * 0.6, env, zonas);
        if (now >= w.lungeAte) w.lungeFase = null;
    }
}

function emCombate(w, m, env, estado) {
    const alvo = m.alvo;
    const zonas = zonasDeMedo(env, m.corajosa, estado);
    const d = hip(alvo.x - w.x, alvo.y - w.y);
    const angAlvo = atan(alvo.y - w.y, alvo.x - w.x);
    const contato = w.r + (alvo.r || 20);

    w.mode = w.lungeFase ? "lunge" : m.fase;
    w.angle = angAlvo;
    if (w.lungeFase) { executarBote(w, alvo, env, zonas, estado.rastros); return; }

    if (m.fase === "stalk_howl") {
        if (w === m.alfa && env.now < m.uivoAte) { w.howl = 1; return; }
        w.crouch = 0.6;
        // abre em leque para ninguém ficar na frente do outro
        const i = m.membros.indexOf(w);
        const leque = w === m.alfa ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
        const a = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x) + leque;
        irPara(w, alvo.x + cos(a) * LOBO_CFG.raioEspreita, alvo.y + sin(a) * LOBO_CFG.raioEspreita,
            d > 500 ? w.speed : w.speed * 0.55, env, zonas);
    } else if (m.fase === "regroup") {
        // junta-se atrás do alfa, longe da presa
        const fuga = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x);
        const ang = fuga + (w === m.alfa ? 0 : difAng(w.slotAngle, 0) * 0.25);
        irPara(w, alvo.x + cos(ang) * 340, alvo.y + sin(ang) * 340, w.speed * 1.2, env, zonas, 25);
    } else {
        const pressiona = w === m.alfa && (m.corajosa || !dentroDeZona(alvo.x, alvo.y, zonas));
        if (pressiona) {
            const futuro = prever(alvo, Math.min(20, d / 12), estado.rastros);
            if (d > contato + 2) irPara(w, futuro.x, futuro.y, w.speed * 1.18, env, zonas);
        } else {
            // cortadores miram à frente da presa; o anel cresce para ficar fora do fogo
            const centro = prever(alvo, 25, estado.rastros);
            let raio = LOBO_CFG.raioCerco;
            for (const z of zonas) {
                const dz = hip(z.x - alvo.x, z.y - alvo.y);
                if (dz < z.r) raio = Math.max(raio, z.r - dz + 30);
            }
            const atual = atan(w.y - centro.y, w.x - centro.x);
            const desejado = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x) + w.cercoOffset;
            // contorna pelo anel em vez de cortar por cima da presa
            const passo = Math.max(-0.8, Math.min(0.8, difAng(desejado, atual)));
            irPara(w, centro.x + cos(atual + passo) * raio, centro.y + sin(atual + passo) * raio,
                w.speed * (d > 300 ? 1.3 : 1.15), env, zonas);
            w.angle = atan(alvo.y - w.y, alvo.x - w.x);
        }
    }

    if (hip(alvo.x - w.x, alvo.y - w.y) <= contato + 12 && w.biteCooldown <= 0) {
        morder(w, alvo, w.isAlpha ? LOBO_CFG.danoMordida.alfa : LOBO_CFG.danoMordida.comum, env);
    }
}

function cacarCoelho(w, m, env, zonas) {
    const { now, rabbits, noBiomaFrio, acoes } = env;

    if (w === m.alfa) {
        const c = m.coelho;
        if (c && (!c.alive || c.isInHole || now > m.coelhoAte || hip(c.x - w.x, c.y - w.y) > 500)) {
            m.coelho = null;
            m.proximaCaca = now + 5000;
        }
        if (!m.coelho && now >= m.proximaCaca) {
            let md = 320;
            for (const a of rabbits) {
                if (!a.alive || a.isInHole || !noBiomaFrio(a.x, a.y)) continue;
                const d = hip(a.x - w.x, a.y - w.y);
                if (d < md) { md = d; m.coelho = a; m.coelhoAte = now + 6000; }
            }
        }
    }

    const c = m.coelho;
    if (!c || !c.alive || c.isInHole) return false;

    const d = hip(c.x - w.x, c.y - w.y);
    if (w === m.alfa) {
        irPara(w, c.x, c.y, w.speed * 1.08, env, zonas, 4);
    } else {
        const i = m.membros.indexOf(w);
        const ang = w.slotAngle + i * (PI * 2 / m.membros.length);
        const raio = d > 140 ? 90 : 15; // cerca primeiro, fecha depois
        irPara(w, c.x + cos(ang) * raio, c.y + sin(ang) * raio, w.speed * 1.1, env, zonas, 4);
    }
    w.angle = atan(c.y - w.y, c.x - w.x);

    if (d < w.r + (c.r || 15) + 8 && w.biteCooldown <= 0) {
        w.biteCooldown = 50;
        w.atk = 1;
        w.paw *= -1;
        acoes.danoCoelho(c, 65);
    }
    return true;
}

function patrulhar(w, m, env, toca, estado) {
    const { dt, noBiomaFrio } = env;
    const zonas = zonasDeMedo(env, false, estado);
    w.mode = "patrol";

    if (toca && hip(toca.x - w.x, toca.y - w.y) < 180) w.hp = Math.min(w.maxHp, w.hp + 0.05 * dt);

    if (m.alfa && cacarCoelho(w, m, env, zonas)) return;

    // alfa ferido (ou matilha ferida) volta para a toca
    const ferida = m.membros.some(x => x.hp < x.maxHp * 0.6);
    if (toca && ferida) {
        irPara(w, toca.x + cos(w.slotAngle) * 80, toca.y + sin(w.slotAngle) * 80, 2.2, env, zonas, 20);
        return;
    }

    const alfa = m.alfa;
    if (alfa && w !== alfa) {
        const destX = alfa.x + cos(alfa.angle + w.slotAngle) * w.slotDist;
        const destY = alfa.y + sin(alfa.angle + w.slotAngle) * w.slotDist;
        const d = hip(destX - w.x, destY - w.y);
        if (d > 28) {
            w.angle = atan(destY - w.y, destX - w.x);
            mover(w, w.angle, d > 180 ? w.speed * 1.15 : (d > 60 ? 2.6 : 1.9), env, zonas);
        } else {
            w.angle = alfa.angle;
        }
        return;
    }

    w.timer -= dt / 60;
    if (!noBiomaFrio(w.x, w.y)) {
        w.angle = -PI / 2 + (rand() - 0.5) * 0.7; // volta para o norte
        w.timer = 2.5;
    } else if (w.timer <= 0) {
        // com toca, a ronda tende a voltar para perto dela
        w.angle = toca && hip(toca.x - w.x, toca.y - w.y) > 600
            ? atan(toca.y - w.y, toca.x - w.x)
            : rand() * PI * 2;
        w.timer = 3 + rand() * 4;
    }
    mover(w, w.angle, 2.0, env, zonas);
}

function fugir(w, env, estado) {
    const { dt, noBiomaFrio, players } = env;
    const zonas = zonasDeMedo(env, false, estado);
    let perto = null, md = 700;
    for (const p of players) {
        if (p.dead) continue;
        const d = hip(p.x - w.x, p.y - w.y);
        if (d < md) { md = d; perto = p; }
    }
    if (perto) {
        w.angle = atan(w.y - perto.y, w.x - perto.x);
        mover(w, w.angle, w.speed * 1.15, env, zonas);
    } else {
        w.hp = Math.min(w.maxHp, w.hp + 0.04 * dt); // lambe as feridas em segurança
        w.timer -= dt / 60;
        if (w.timer <= 0) {
            w.angle = noBiomaFrio(w.x, w.y) ? rand() * PI * 2 : -PI / 2;
            w.timer = 2 + rand() * 3;
        }
        mover(w, w.angle, w.speed * 0.8, env, zonas);
    }
}

function filhote(w, m, env, toca, estado) {
    const zonas = zonasDeMedo(env, false, estado);
    const casa = toca || m.alfa;
    if (!casa) return;
    w.timer -= env.dt / 60;
    if (w.timer <= 0) {
        w.slotAngle = rand() * PI * 2;
        w.timer = 1 + rand() * 2;
    }
    const raio = m.alvo ? 8 : 40; // com perigo, se encolhe na toca
    w.crouch = m.alvo ? 1 : 0;
    const d = irPara(w, casa.x + cos(w.slotAngle) * raio, casa.y + sin(w.slotAngle) * raio,
        m.alvo ? 3 : 1.2, env, zonas, 6);
    if (d > 6) w.angle = atan(casa.y - w.y, casa.x - w.x);
}

// ---------- loop principal ----------

export function atualizarLobos(wolves, env) {
    const { now, dt, noBiomaFrio, players } = env;
    const estado = env.estado || _estadoPadrao;
    const tocas = env.tocas || [];

    rastrearJogadores(players, dt, now, estado.rastros);
    montarMatilhas(wolves, env, estado.matilhas);

    // 1. Temporizadores e fuga individual
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive) continue;
        w.howl = 0;
        w.crouch = 0;
        w.medo = false;
        if (w.biteCooldown > 0) w.biteCooldown -= dt;
        if (w.atk > 0) w.atk = Math.max(0, w.atk - 0.09 * dt);
        if (w.isPup) continue;
        if (w.hp < w.maxHp * 0.14) {
            w.mode = "flee";
            cancelarBote(w);
        } else if (w.mode === "flee" && w.hp >= w.maxHp * 0.30) {
            w.mode = "patrol";
        }
    }

    // 2. Percepção e defesa da toca
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive || w.isPup || w.mode === "flee") continue;
        const m = estado.matilhas.get(w.packId);
        if (m && m.alvo && w.packTargetPid && w.packAlertUntil > now + LOBO_CFG.duracaoAlerta - 500) continue;
        const toca = tocas.length ? acharTocaDoPack(tocas, w.packId) : null;
        for (let pi = 0; pi < players.length; pi++) {
            const p = players[pi];
            if (p.dead || p.inCabin || !noBiomaFrio(p.x, p.y)) continue;
            const d = hip(p.x - w.x, p.y - w.y);
            if (p.hidden && d > w.r + 36) continue;
            const invadiuToca = toca && hip(p.x - toca.x, p.y - toca.y) < 320;
            if (d < LOBO_CFG.visao || invadiuToca) {
                alertarMatilha(wolves, w.packId, w.x, w.y, p.id, now,
                    invadiuToca ? LOBO_CFG.alcanceUivo : LOBO_CFG.alcanceAlerta);
                break;
            }
        }
    }

    // 3. Plano de cada matilha
    for (const m of estado.matilhas.values()) planejar(m, wolves, env, estado);

    // 4. Execução
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive) continue;
        const m = estado.matilhas.get(w.packId);
        const toca = tocas.length ? acharTocaDoPack(tocas, w.packId) : null;
        if (w.isPup) filhote(w, m, env, toca, estado);
        else if (w.mode === "flee") fugir(w, env, estado);
        else if (m.alvo) emCombate(w, m, env, estado);
        else patrulhar(w, m, env, toca, estado);
    }

    separar(wolves, dt);
}
