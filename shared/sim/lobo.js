// IA DE MATILHA DOS LOBOS (Bioma de Frio)
// Estados: patrol -> stalk_howl -> encircle <-> lunge -> regroup -> encircle | flee
// Unidades: dt em frames (~1 a 60fps), velocidade em px/frame, `now` em ms.
import { fatorDanoGenes } from "./genetica.js";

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
    return {
        matilhas: new Map(),
        rastros: new Map(),
        _zonasMedo: [],
        _zonasCorajosa: [],
        _poolMedo: [],
        _poolCorajosa: [],
        _zonasTick: -1
    };
}

const _estadoPadrao = criarEstadoLobos();

/** Chame ao reiniciar o mundo ou carregar um save. */
export function resetarMatilhas(estado = _estadoPadrao) {
    estado.matilhas.clear();
    estado.rastros.clear();
    estado._zonasTick = -1;
}

// Buffers reutilizáveis para zero alocação no loop da matilha (60 FPS na RPi 3)
const _ativosBuf = [];
const _livresBuf = [];
const _futuroBuf = { x: 0, y: 0 };

// ⚠️ Ajuste aqui para o nome que o seu player usa quando segura uma tocha
function temTocha(p) {
    if (p.holding === "torch" || p.weapon === 6 || p.weapon === "torch" || p.weapon === "tocha" || p.accessory === "torch") return true;
    if (p.torchLit !== undefined) return Boolean(p.torchLit && p.hasTorch !== false);
    return Boolean(p.hasTorch);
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
    const g = opts.genes || null;
    const sz = g?.sz || 1;
    const sp = g?.sp || 1;
    const maxHp = isPup ? 60 : Math.round((isAlpha ? 260 : 185) * (0.85 + (sz - 0.85) * 0.9));
    return {
        id: "w_" + nextIdFn(),
        packId: opts.packId || "pack_1",
        isAlpha,
        isPup,
        sex: opts.sex || (rand() < 0.5 ? "M" : "F"),
        growAt: isPup ? (opts.now || Date.now()) + 180000 : 0,
        motherId: opts.motherId || null,
        fatherId: opts.fatherId || null,
        loveUntil: 0,
        mateCooldownAt: (opts.now || Date.now()) + 40000,
        courtWith: null,
        courtSec: 0,
        genes: g,
        x: opts.x || 1000,
        y: opts.y || 1000,
        r: isPup ? 11 : Math.round((isAlpha ? 22 : 19) * Math.max(0.88, Math.min(1.16, sz))),
        hp: maxHp,
        maxHp,
        hpAnt: maxHp,
        alive: true,
        angle: rand() * PI * 2,
        speed: (isPup ? 2.4 : (isAlpha ? 3.45 : 3.30)) * sp,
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
    if (rastros.size > players.length) {
        for (const [id, t] of rastros) if (t.visto !== now) rastros.delete(id);
    }
}

function prever(p, frames, rastros) {
    const t = rastros.get(p.id);
    _futuroBuf.x = t ? p.x + t.vx * frames : p.x;
    _futuroBuf.y = t ? p.y + t.vy * frames : p.y;
    return _futuroBuf;
}

function pushZona(arr, pool, x, y, r) {
    const idx = arr.length;
    let z = pool[idx];
    if (!z) { z = { x: 0, y: 0, r: 0 }; pool[idx] = z; }
    z.x = x; z.y = y; z.r = r;
    arr.push(z);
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
            pushZona(estado._zonasMedo, estado._poolMedo, f.x, f.y, r);
            pushZona(estado._zonasCorajosa, estado._poolCorajosa, f.x, f.y, Math.min(30, r));
        }
        for (let i = 0; i < env.players.length; i++) {
            const p = env.players[i];
            if (!p.dead && !p.inCabin && temTocha(p)) {
                pushZona(estado._zonasMedo, estado._poolMedo, p.x, p.y, LOBO_CFG.raioTocha);
            }
        }
    }
    return corajoso ? estado._zonasCorajosa : estado._zonasMedo;
}

function dentroDeZona(x, y, zonas) {
    for (let i = 0; i < zonas.length; i++) {
        const z = zonas[i];
        const dx = x - z.x, dy = y - z.y;
        if (dx * dx + dy * dy < z.r * z.r) return true;
    }
    return false;
}

/** Move o lobo desviando do fogo (contorna pela borda em vez de atravessar). */
function mover(w, ang, vel, env, zonas) {
    const v = (env.emRio(w.x, w.y) ? vel * 0.5 : vel) * env.dt;
    for (let zi = 0; zi < zonas.length; zi++) {
        const z = zonas[zi];
        const dxz = w.x - z.x, dyz = w.y - z.y;
        const limZ = z.r + v + 2;
        if (Math.abs(dxz) > limZ || Math.abs(dyz) > limZ) continue;
        const d = hip(dxz, dyz);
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
            if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2);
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
        toca: null, temFilhotes: false, defendendoFilhotes: false,
        pupX: 0, pupY: 0, ferida: false, hpMax: 0, algumFerido: false,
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
    for (let i = 0; i < m.membros.length; i++) {
        const w = m.membros[i];
        w.packTargetPid = null;
        w.packAlertUntil = 0;
        cancelarBote(w);
    }
    m.alvo = null;
    m.jaUivou = false;
    m.defendendoFilhotes = false;
    mudarFase(m, "patrol", now);
}

function montarMatilhas(wolves, env, matilhas, tocas) {
    const { now, dt } = env;
    for (const m of matilhas.values()) {
        m.membros.length = 0;
        m.filhotes.length = 0;
        m.toca = null;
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
        m.toca = tocas.length ? acharTocaDoPack(tocas, id) : null;
        m.temFilhotes = m.filhotes.length > 0;
        if (m.toca) {
            m.pupX = m.toca.x;
            m.pupY = m.toca.y;
        } else if (m.temFilhotes) {
            let sx = 0, sy = 0;
            for (let fi = 0; fi < m.filhotes.length; fi++) {
                sx += m.filhotes[fi].x; sy += m.filhotes[fi].y;
            }
            m.pupX = sx / m.filhotes.length;
            m.pupY = sy / m.filhotes.length;
        }

        let alfa = null;
        let melhorFallback = null;
        let hpMax = 0;
        let ferida = false;
        let algumFerido = false;
        for (let i = 0; i < m.membros.length; i++) {
            const w = m.membros[i];
            hpMax += w.maxHp;
            if (w.hp < w.maxHp) algumFerido = true;
            if (w.hp < w.maxHp * 0.6) ferida = true;
            if (w.id === m.alfaId) alfa = w;
            if (!melhorFallback || (w.isAlpha && !melhorFallback.isAlpha) || (!melhorFallback.isAlpha && w.hp > melhorFallback.hp)) {
                melhorFallback = w;
            }
        }
        m.hpMax = hpMax;
        m.ferida = ferida;
        m.algumFerido = algumFerido;

        if (!alfa && melhorFallback) {
            const perdeuAlfa = m.alfaId !== null;
            alfa = melhorFallback;
            if (!alfa.isAlpha) {
                alfa.isAlpha = true;
                const szA = alfa.genes?.sz || 1;
                const spA = alfa.genes?.sp || 1;
                alfa.r = Math.round((alfa.loneSurvivor ? 25 : 22) * Math.max(0.88, Math.min(1.25, szA)));
                alfa.maxHp = Math.round(260 * (0.85 + (szA - 0.85) * 0.9)) + (alfa.loneGrowLevel || 0) * 45;
                alfa.hp = alfa.hpAnt = Math.min(alfa.maxHp, alfa.hp + 40);
                alfa.speed = 3.45 * spA * (alfa.honored ? 1.08 : 1.0);
            }
            m.alfaId = alfa.id;
            if (perdeuAlfa && m.alvo) reagrupar(m, now);
        }
        for (let i = 0; i < m.membros.length; i++) {
            if (m.membros[i] !== alfa) m.membros[i].isAlpha = false;
        }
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

const _CERCO_OFFSETS = [PI, 1.92, -1.92, 0.95, -0.95, 2.55, -2.55];

/** Distribui os lobos em volta da presa: alfa pressiona, depois corta a fuga (180°) e os lados (±110°). */
function distribuirCerco(m, alvo, lobos) {
    const base = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x);
    _livresBuf.length = 0;
    for (let i = 0; i < lobos.length; i++) {
        if (lobos[i] !== m.alfa) _livresBuf.push(lobos[i]);
    }
    m.alfa.cercoOffset = 0;
    for (let s = 0; _livresBuf.length; s++) {
        const off = _CERCO_OFFSETS[s % _CERCO_OFFSETS.length];
        let melhor = 0, md = Infinity;
        for (let i = 0; i < _livresBuf.length; i++) {
            const a = atan(_livresBuf[i].y - alvo.y, _livresBuf[i].x - alvo.x);
            const d = Math.abs(difAng(a, base + off));
            if (d < md) { md = d; melhor = i; }
        }
        _livresBuf[melhor].cercoOffset = off;
        _livresBuf.splice(melhor, 1);
    }
}

/** Escolhe quem dá o bote: prefere quem está pelas costas da presa (ou mais rápido se defendendo filhotes). */
function escolherBote(m, alvo, env, zonas, rastros) {
    const { now } = env;
    if (now < m.proximoBote || (!m.corajosa && dentroDeZona(alvo.x, alvo.y, zonas))) return;
    let saltando = 0;
    for (let i = 0; i < m.membros.length; i++) if (m.membros[i].lungeFase) saltando++;
    const maxSaltando = m.defendendoFilhotes ? (m.membros.length >= 2 ? 2 : 1) : (m.membros.length >= 4 ? 2 : 1);
    if (saltando >= maxSaltando) return;

    const t = rastros.get(alvo.id);
    const andando = t && (t.vx * t.vx + t.vy * t.vy) > 0.36;
    const costas = andando ? atan(-t.vy, -t.vx) : null;

    let melhor = null, nota = -Infinity;
    for (let i = 0; i < m.membros.length; i++) {
        const w = m.membros[i];
        if (w.lungeFase || w.mode === "flee" || w.biteCooldown > 0) continue;
        const dx = alvo.x - w.x, dy = alvo.y - w.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 4900 || d2 > 62500) continue;
        const d = Math.sqrt(d2);
        let n = rand() * 0.8 - Math.abs(d - 150) / 150;
        if (costas !== null) n += 1.5 * cos(difAng(atan(w.y - alvo.y, w.x - alvo.x), costas));
        if (n > nota) { nota = n; melhor = w; }
    }
    if (!melhor) return;
    melhor.lungeFase = "preparo";
    melhor.lungeAte = now + (m.defendendoFilhotes ? Math.round(LOBO_CFG.botePreparo * 0.78) : LOBO_CFG.botePreparo);
    melhor.lungeAcertou = false;
    m.proximoBote = now + (m.defendendoFilhotes ? Math.round(LOBO_CFG.boteIntervalo * 0.65) : LOBO_CFG.boteIntervalo);
}

function planejar(m, wolves, env, estado) {
    const { now, players, noBiomaFrio } = env;
    if (!m.alfa) return;

    // alvo da matilha = o alerta mais recente
    let pid = null, ate = now;
    for (let i = 0; i < m.membros.length; i++) {
        const w = m.membros[i];
        if (w.packTargetPid && w.packAlertUntil > ate) { ate = w.packAlertUntil; pid = w.packTargetPid; }
    }
    const alvo = pid ? acharJogadorVivo(players, pid) : null;

    if (alvo) {
        let dMin = Infinity;
        for (let i = 0; i < m.membros.length; i++) {
            const w = m.membros[i];
            const d = hip(alvo.x - w.x, alvo.y - w.y);
            if (d < dMin) dMin = d;
        }
        const pertoNinho = m.temFilhotes && ((alvo.x - m.pupX) * (alvo.x - m.pupX) + (alvo.y - m.pupY) * (alvo.y - m.pupY)) < 313600;
        const saiuDoFrio = !noBiomaFrio(alvo.x, alvo.y) && dMin > (pertoNinho ? 540 : 420);
        const escondido = alvo.hidden && dMin > (pertoNinho ? 220 : 150);
        if (alvo.inCabin || saiuDoFrio || escondido) { esquecerAlvo(m, now); return; }
        m.defendendoFilhotes = pertoNinho;
    } else {
        if (m.alvo || m.fase !== "patrol") esquecerAlvo(m, now);
        else m.defendendoFilhotes = false;
        return;
    }
    m.alvo = alvo;
    m.coelho = null;

    // quem ouviu o alerta depois também entra
    for (let i = 0; i < m.membros.length; i++) {
        const w = m.membros[i];
        if (w.mode === "flee") continue;
        w.packTargetPid = pid;
        w.packAlertUntil = ate;
    }

    _ativosBuf.length = 0;
    let perto = 0;
    for (let i = 0; i < m.membros.length; i++) {
        const w = m.membros[i];
        if (w.mode === "flee") continue;
        _ativosBuf.push(w);
        const dx = alvo.x - w.x, dy = alvo.y - w.y;
        if (dx * dx + dy * dy < 176400) perto++;
    }
    let defensores = 0;
    for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.dead && !p.inCabin) {
            const dx = p.x - alvo.x, dy = p.y - alvo.y;
            if (dx * dx + dy * dy < 62500) defensores++;
        }
    }
    const ativos = _ativosBuf;
    let temHonrado = false;
    for (let i = 0; i < ativos.length; i++) {
        if (ativos[i].loneSurvivor || ativos[i].honored) { temHonrado = true; break; }
    }
    // Na defesa da toca ou com um Veterano Honrado na matilha, perde o medo mais facilmente
    m.corajosa = m.defendendoFilhotes || (perto >= Math.max(2, LOBO_CFG.vantagemPorDefensor - (temHonrado ? 1 : 0)) * Math.max(1, defensores));

    if (!m.defendendoFilhotes && m.danoRecente > m.hpMax * 0.28) reagrupar(m, now);

    const dAlfa = hip(alvo.x - m.alfa.x, alvo.y - m.alfa.y);

    if (m.fase === "patrol") mudarFase(m, "stalk_howl", now);

    if (m.fase === "stalk_howl") {
        const sozinhoPack = ativos.length <= 1;
        // uiva quando chega a distancia de espreita (ou imediatamente se defendendo filhotes)
        if (!m.jaUivou && (m.defendendoFilhotes || sozinhoPack || dAlfa < LOBO_CFG.raioEspreita + 80)) {
            m.jaUivou = true;
            m.uivoAte = now + (m.defendendoFilhotes ? 650 : (sozinhoPack ? 450 : LOBO_CFG.tempoUivo));
            alertarMatilha(wolves, m.alfa.packId, m.alfa.x, m.alfa.y, pid, now, LOBO_CFG.alcanceUivo);
            env.acoes.uivo?.(m.alfa.x, m.alfa.y, m.alfa.packId);
        }
        const terminouUivo = m.jaUivou && now >= m.uivoAte;
        if ((m.defendendoFilhotes || sozinhoPack) ? (terminouUivo || dAlfa < 200) : (terminouUivo || dAlfa < 130 || m.algumFerido || now - m.faseDesde > LOBO_CFG.tempoEspreitaMax)) {
            mudarFase(m, "encircle", now);
        }
    } else if (m.fase === "regroup" && now - m.faseDesde > LOBO_CFG.reagruparMs) {
        m.jaUivou = true;
        m.uivoAte = now + 700;
        env.acoes.uivo?.(m.alfa.x, m.alfa.y, m.alfa.packId);
        mudarFase(m, "encircle", now);
    }

    if (m.fase === "encircle") {
        if (now >= m.proximoCerco && m.alfa.mode !== "flee") {
            m.proximoCerco = now + 450;
            distribuirCerco(m, alvo, ativos);
        }
        escolherBote(m, alvo, env, zonasDeMedo(env, m.corajosa, estado), estado.rastros);
    }
}

// ---------- comportamento individual ----------

function morder(w, alvo, dano, env, furia = false) {
    w.biteCooldown = furia ? (w.isAlpha ? 34 : 42) : (w.isAlpha ? 44 : 52);
    w.atk = 1;
    w.paw *= -1;
    const ehVeterano = Boolean(w.loneSurvivor || w.honored);
    const bonusVeterano = w.loneSurvivor ? 2 + (w.loneGrowLevel || 0) * 2 : 0;
    const danoFinal = Math.max(5, Math.round((dano + (furia ? 3 : 0) + bonusVeterano) * fatorDanoGenes(w.genes)));
    env.acoes.danoJogador(alvo.id, danoFinal, atan(alvo.y - w.y, alvo.x - w.x), ehVeterano);
    w.packAlertUntil = Math.max(w.packAlertUntil, env.now + 10000);
}

function executarBote(w, alvo, env, zonas, rastros, furia = false) {
    const { now } = env;
    const alcance = w.r + (alvo.r || 20) + 2;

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
        mover(w, w.lungeAng, LOBO_CFG.boteVel * (furia ? 1.08 : 1), env, zonas);
        if (!w.lungeAcertou && hip(alvo.x - w.x, alvo.y - w.y) <= alcance) {
            w.lungeAcertou = true;
            morder(w, alvo, w.isAlpha ? LOBO_CFG.danoBote.alfa : LOBO_CFG.danoBote.comum, env, furia);
        }
        if (now >= w.lungeAte || w.lungeAcertou || w.medo) {
            w.lungeFase = "recuo";
            w.lungeAte = now + (furia ? Math.round(LOBO_CFG.boteRecuo * 0.72) : LOBO_CFG.boteRecuo);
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
    const furia = Boolean(m.defendendoFilhotes);
    const zonas = zonasDeMedo(env, m.corajosa, estado);
    const d = hip(alvo.x - w.x, alvo.y - w.y);
    const angAlvo = atan(alvo.y - w.y, alvo.x - w.x);
    const contato = w.r + (alvo.r || 20);
    const multFuria = furia ? 1.14 : 1.0;

    w.mode = w.lungeFase ? "lunge" : m.fase;
    w.angle = angAlvo;
    if (w.lungeFase) { executarBote(w, alvo, env, zonas, estado.rastros, furia); return; }

    if (m.fase === "stalk_howl") {
        if (w === m.alfa && env.now < m.uivoAte) { w.howl = 1; return; }
        w.crouch = w === m.alfa ? 0.6 : 0.7;
        // abre em leque para ninguém ficar na frente do outro
        const i = m.membros.indexOf(w);
        const leque = w === m.alfa ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
        const a = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x) + leque;
        irPara(w, alvo.x + cos(a) * LOBO_CFG.raioEspreita, alvo.y + sin(a) * LOBO_CFG.raioEspreita,
            (d > 500 || furia ? w.speed : w.speed * 0.55) * multFuria, env, zonas);
    } else if (m.fase === "regroup") {
        // junta-se atrás do alfa, longe da presa
        const fuga = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x);
        const ang = fuga + (w === m.alfa ? 0 : difAng(w.slotAngle, 0) * 0.25);
        irPara(w, alvo.x + cos(ang) * 340, alvo.y + sin(ang) * 340, w.speed * 1.2, env, zonas, 25);
    } else {
        // Na defesa furiosa da toca/filhotes, até metade da matilha pressiona de frente sem rodear
        const pressiona = (w === m.alfa || (furia && (w.slotAngle >= 0))) && (m.corajosa || !dentroDeZona(alvo.x, alvo.y, zonas));
        if (pressiona) {
            const futuro = prever(alvo, Math.min(20, d / 12), estado.rastros);
            if (d > contato + 2) irPara(w, futuro.x, futuro.y, w.speed * 1.18 * multFuria, env, zonas);
        } else {
            // cortadores miram à frente da presa; o anel cresce para ficar fora do fogo
            const centro = prever(alvo, 25, estado.rastros);
            let raio = furia ? Math.round(LOBO_CFG.raioCerco * 0.82) : LOBO_CFG.raioCerco;
            for (let zi = 0; zi < zonas.length; zi++) {
                const z = zonas[zi];
                const dz = hip(z.x - alvo.x, z.y - alvo.y);
                if (dz < z.r) raio = Math.max(raio, z.r - dz + 30);
            }
            const atual = atan(w.y - centro.y, w.x - centro.x);
            const desejado = atan(m.alfa.y - alvo.y, m.alfa.x - alvo.x) + w.cercoOffset;
            // contorna pelo anel em vez de cortar por cima da presa
            const passo = Math.max(-0.8, Math.min(0.8, difAng(desejado, atual)));
            irPara(w, centro.x + cos(atual + passo) * raio, centro.y + sin(atual + passo) * raio,
                w.speed * (d > 360 ? 1.35 : (d > 300 ? 1.28 : 1.15)) * multFuria, env, zonas);

            w.angle = atan(alvo.y - w.y, alvo.x - w.x);
        }
    }

    if (hip(alvo.x - w.x, alvo.y - w.y) <= contato + 2 && w.biteCooldown <= 0) {
        morder(w, alvo, w.isAlpha ? LOBO_CFG.danoMordida.alfa : LOBO_CFG.danoMordida.comum, env, furia);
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
            let md = 320, md2 = 102400;
            for (let ri = 0; ri < rabbits.length; ri++) {
                const a = rabbits[ri];
                if (!a.alive || a.isInHole) continue;
                const dx = a.x - w.x, dy = a.y - w.y;
                if (Math.abs(dx) >= md || Math.abs(dy) >= md) continue;
                const d2 = dx * dx + dy * dy;
                if (d2 < md2 && noBiomaFrio(a.x, a.y)) { md2 = d2; md = Math.sqrt(d2); m.coelho = a; m.coelhoAte = now + 6000; }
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
        acoes.danoCoelho(c, Math.round(65 * fatorDanoGenes(w.genes)));
    }
    return true;
}

function patrulhar(w, m, env, toca, estado) {
    const { dt, noBiomaFrio } = env;
    const zonas = zonasDeMedo(env, false, estado);
    w.mode = "patrol";

    if (w.hp < w.maxHp) {
        const pertoToca = toca && hip(toca.x - w.x, toca.y - w.y) < 180;
        w.hp = Math.min(w.maxHp, w.hp + (pertoToca ? 0.05 : 0.02) * dt);
    }

    if (m.alfa && cacarCoelho(w, m, env, zonas)) return;

    if (env.now < (w.investigateUntil || 0)) {
        w.angle = w.investigateAng;
        mover(w, w.angle, 2.5, env, zonas);
        return;
    }

    // alfa ferido (ou matilha ferida) volta para a toca
    if (toca && m.ferida) {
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
    let perto = null, md2 = 490000;
    for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p.dead) continue;
        const dx = p.x - w.x, dy = p.y - w.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < md2) { md2 = d2; perto = p; }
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
    montarMatilhas(wolves, env, estado.matilhas, tocas);

    // 1. Temporizadores, fuga individual e evolucao rara do Lobo Sobrevivente Solitario
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive) continue;
        w.howl = 0;
        w.crouch = 0;
        w.medo = false;
        if (w.biteCooldown > 0) w.biteCooldown -= dt;
        if (w.atk > 0) w.atk = Math.max(0, w.atk - 0.09 * dt);
        if (w.isPup) continue;
        const m = estado.matilhas.get(w.packId);
        const sozinho = Boolean(m && m.membros.length === 1 && m.filhotes.length === 0);

        if (sozinho && !w.loneChecked && w.mode === "flee") {
            if (!w.loneFleeSince) w.loneFleeSince = now;
            if (now - w.loneFleeSince >= 16000) {
                w.loneChecked = true;
                if (rand() < 0.22) {
                    w.loneSurvivor = true;
                    w.loneGrowLevel = 0;
                    w.nextLoneGrowAt = now + 20000;
                    if (!w.genes) w.genes = { b: "#607d8b", s: "#cfd8dc", pt: 0, f1: 0, f2: 0, ey: "#ffd54f", sz: 1.0, sp: 1.0 };
                    w.genes.sc = 1;
                }
            }
        } else if (!sozinho) {
            w.loneFleeSince = 0;
        }

        if (w.loneSurvivor) {
            if ((w.loneGrowLevel || 0) < 3 && now >= (w.nextLoneGrowAt || 0)) {
                w.loneGrowLevel = (w.loneGrowLevel || 0) + 1;
                w.nextLoneGrowAt = now + 24000;
                if (!w.genes) w.genes = { b: "#607d8b", s: "#cfd8dc", pt: 0, f1: 0, f2: 0, ey: "#ffab00", sz: 1.0, sp: 1.0 };
                w.genes.sz = Number(Math.min(1.36, (w.genes.sz || 1.0) + 0.08).toFixed(2));
                w.genes.sc = w.loneGrowLevel;
                w.r = Math.min(27, Math.round(w.r + 1.5));
                w.maxHp += 55;
                w.hp = w.hpAnt = Math.min(w.maxHp, w.hp + 55);
                w.speed *= 1.05;
            }
            // Se esta sozinho e encontra outra matilha viva, junta-se como veterano honrado
            if (sozinho && w.mode === "patrol") {
                for (let j = 0; j < wolves.length; j++) {
                    const o = wolves[j];
                    if (o === w || !o.alive || o.isPup || o.packId === w.packId) continue;
                    const dx = o.x - w.x, dy = o.y - w.y;
                    if (dx * dx + dy * dy < 1050 * 1050) {
                        w.packId = o.packId;
                        w.honored = true;
                        w.isAlpha = false;
                        if (w.genes) w.genes.hn = 1;
                        break;
                    }
                }
            }
        }

        const limFuga = w.loneSurvivor ? 0.06 : ((m && m.temFilhotes && m.alvo) ? 0.05 : 0.14);
        if (w.hp < w.maxHp * limFuga) {
            w.mode = "flee";
            cancelarBote(w);
        } else if (w.mode === "flee" && w.hp >= w.maxHp * 0.30) {
            if (sozinho && !w.loneChecked) {
                w.loneChecked = true;
                if (rand() < 0.22) {
                    w.loneSurvivor = true;
                    w.loneGrowLevel = 0;
                    w.nextLoneGrowAt = now + 20000;
                    if (!w.genes) w.genes = { b: "#607d8b", s: "#cfd8dc", pt: 0, f1: 0, f2: 0, ey: "#ffd54f", sz: 1.0, sp: 1.0 };
                    w.genes.sc = 1;
                }
            }
            w.mode = "patrol";
        }
    }

    // 2. Percepção e defesa furiosa da toca / ninhada
    for (let i = 0; i < wolves.length; i++) {
        const w = wolves[i];
        if (!w.alive || w.isPup || w.mode === "flee") continue;
        const m = estado.matilhas.get(w.packId);
        if (m && m.alvo && w.packTargetPid && w.packAlertUntil > now + LOBO_CFG.duracaoAlerta - 500) continue;
        const toca = m ? m.toca : null;
        const temDefesa = Boolean(toca || (m && m.temFilhotes));
        const defX = toca ? toca.x : (m ? m.pupX : 0);
        const defY = toca ? toca.y : (m ? m.pupY : 0);
        const raioDef2 = (m && m.temFilhotes) ? 144400 : 102400; // 380px com filhotes, 320px sem
        for (let pi = 0; pi < players.length; pi++) {
            const p = players[pi];
            if (p.dead || p.inCabin) continue;
            const dx = p.x - w.x, dy = p.y - w.y;
            const d2 = dx * dx + dy * dy;
            if (!noBiomaFrio(p.x, p.y) && d2 > 260 * 260) continue;
            let invadiuToca = false;
            if (temDefesa) {
                const dtx = p.x - defX, dty = p.y - defY;
                invadiuToca = (dtx * dtx + dty * dty) < raioDef2;
            }
            const visaoEf = p.moving ? 470 : LOBO_CFG.visao;
            if (p.hidden) {
                const pertoMato = d2 <= (w.r + 36) * (w.r + 36);
                const mexendoMato = Boolean(p.moving) && d2 < 145 * 145;
                const invadiuMatoToca = invadiuToca && (p.x - defX) * (p.x - defX) + (p.y - defY) * (p.y - defY) < 19600;
                if (!pertoMato && !mexendoMato && !invadiuMatoToca) {
                    if (p.moving && d2 < 235 * 235) {
                        w.investigateAng = atan(p.y - w.y, p.x - w.x);
                        w.investigateUntil = now + 900;
                    }
                    continue;
                }
            }
            if (d2 < visaoEf * visaoEf || invadiuToca) {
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
        const toca = m ? m.toca : null;
        if (w.isPup) filhote(w, m, env, toca, estado);
        else if (w.mode === "flee") fugir(w, env, estado);
        else if (m.alvo) emCombate(w, m, env, estado);
        else patrulhar(w, m, env, toca, estado);
    }

    separar(wolves, dt);
}
