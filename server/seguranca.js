// 🛡️ SEGURANÇA, HEADERS/CSP, RATE LIMIT E ANTI-CHEAT DO SERVIDOR
import { MAP } from "../shared/constants.js";
import { gridNearby } from "../shared/grid.js";
import { getLimiteItem, recipes } from "../src/data/recipes.js";
import { weapons } from "../src/data/weapons.js";

export const ITENS_VALIDOS = new Set([
    ...Object.keys(recipes),
    "wood", "stone", "coal", "sticks", "feather", "jaguar_pelt", "iron", "gold", "diamond",
    "apple", "grape", "pepper", "blueberry", "coconut", "honeycomb", "meat", "small_meat", "fish_small", "fish", "fish_big"
]);
const MARTELOS_REPARO = new Set([18, 19, 20, 21, 25]);

export function registrarStrikeCheat(socket, peso = 1) {
    if (!socket || !socket.data) return false;
    const n = (socket.data._cheatStrikes || 0) + peso;
    socket.data._cheatStrikes = n;
    if (n >= 40) {
        socket.disconnect(true);
        return true;
    }
    return false;
}

export function armaDoJogador(p) {
    const idx = p && Number.isInteger(p.weapon) ? p.weapon : 0;
    return weapons[idx] || weapons[0];
}

export function registrarDanoServidor(p, damage, agora = Date.now()) {
    if (!p || p.dead || !(damage > 0)) return;
    const cur = Number.isFinite(p._serverHp) ? p._serverHp : (p.hp || 100);
    p._serverHp = Math.max(0, cur - damage);
    p._lastDmgAt = agora;
}

function extrairIpHeaders(headers, fallback) {
    const cf = headers?.["cf-connecting-ip"];
    if (typeof cf === "string" && cf.trim()) return cf.trim();
    const fwd = headers?.["x-forwarded-for"];
    if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
    return fallback || "unknown";
}

const _apiHits = new Map();
export function checkRateHttp(req, maxCount = 30, windowMs = 10000) {
    const ip = extrairIpHeaders(req.headers, req.socket?.remoteAddress);
    const now = Date.now();
    if (_apiHits.size > 500) {
        for (const [k, v] of _apiHits) {
            if (now >= v.resetAt) _apiHits.delete(k);
        }
    }
    let rec = _apiHits.get(ip);
    if (!rec || now >= rec.resetAt) {
        rec = { count: 0, resetAt: now + windowMs };
        _apiHits.set(ip, rec);
    }
    return ++rec.count <= maxCount;
}

// Headers HTTP e CSP compatível com Socket.io, PWA e portais (CrazyGames / Poki)
export function aplicarHeadersSeguranca(app) {
    app.disable("x-powered-by");
    app.use((req, res, next) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
        res.setHeader(
            "Content-Security-Policy",
            "default-src 'self'; " +
            "script-src 'self' 'unsafe-inline' https://cdn.socket.io https://sdk.crazygames.com https://game-cdn.poki.com https://static.cloudflareinsights.com; " +
            "style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data: blob:; " +
            "connect-src 'self' ws: wss: https://cdn.socket.io https://*.crazygames.com https://*.poki.com https://cloudflareinsights.com; " +
            "frame-ancestors 'self' https://*.crazygames.com https://*.poki.com https://*.poki-gdn.com;"
        );
        next();
    });
}

// Rate limit leve por socket (zero alocações por pacote para a Raspberry Pi 3)
export function checkRate(socket, key, maxCount, windowMs) {
    const now = Date.now();
    let rl = socket.data._rl;
    if (!rl) rl = socket.data._rl = Object.create(null);
    let rec = rl[key];
    if (!rec || now >= rec.resetAt) {
        if (!rec) rec = rl[key] = { count: 0, resetAt: now + windowMs };
        else { rec.count = 0; rec.resetAt = now + windowMs; }
    }
    return ++rec.count <= maxCount;
}

const CONEXOES_POR_IP = new Map();
const MAX_CONEXOES_POR_IP = 10;

export function registrarConexaoIP(socket) {
    const ip = extrairIpHeaders(socket.handshake?.headers, socket.handshake?.address);
    const atual = CONEXOES_POR_IP.get(ip) || 0;
    if (atual >= MAX_CONEXOES_POR_IP) {
        socket.emit("server-full", "Muitas conexões simultâneas do mesmo IP.");
        socket.disconnect(true);
        return false;
    }
    CONEXOES_POR_IP.set(ip, atual + 1);
    socket.data._clientIp = ip;
    socket.once("disconnect", () => {
        const n = (CONEXOES_POR_IP.get(ip) || 1) - 1;
        if (n <= 0) CONEXOES_POR_IP.delete(ip);
        else CONEXOES_POR_IP.set(ip, n);
    });
    return true;
}

export function aplicarProtecaoSocket(socket) {
    socket.use((packet, next) => {
        if (!checkRate(socket, "_all", 140, 1000)) {
            if (!checkRate(socket, "_abuse", 320, 1000)) socket.disconnect(true);
            return;
        }
        if (packet[1] === null) packet[1] = undefined;
        next();
    });
}

function jogadorRealmenteNaCabana(p, sim) {
    if (!sim || !sim.structures) return false;
    for (const id in sim.structures) {
        const st = sim.structures[id];
        if (!st || st.type !== "cabin") continue;
        const dx = p.x - st.x, dy = p.y - st.y;
        if (Math.abs(dx) < 105 && Math.abs(dy) < 105 && dx * dx + dy * dy < 11025) return true;
    }
    return false;
}

const _bushSecBuf = [];
const _obsSecBuf = [];

function jogadorRealmenteNoArbusto(p, sim) {
    if (!sim || !sim.bushGrid) return false;
    const perto = gridNearby(sim.bushGrid, p.x, p.y, _bushSecBuf);
    for (let i = 0; i < perto.length; i++) {
        const b = perto[i];
        if (!b || b.dead) continue;
        const dx = p.x - b.x, dy = p.y - b.y;
        if (Math.abs(dx) < 65 && Math.abs(dy) < 65 && dx * dx + dy * dy < 4225) return true;
    }
    return false;
}

// Anti-cheat de movimento (teleporte/speedhack) + trava de atributos (HP, stamina, cabana, arbusto, dias)
export function atualizarMovimentoSeguro(p, data, dayCount, agora, sanitizarNomeFn, sim = null) {
    if (agora - (p._lastMovePacketAt || 0) < 20) return false;
    p._lastMovePacketAt = agora;

    const estavaNoMato = Boolean(p.hidden && !p.inCabin);
    const primeiroSpawn = Boolean(p._allowFirstSpawn);
    if (Number.isFinite(data.x) && Number.isFinite(data.y)) {
        const nx = Math.max(0, Math.min(MAP, data.x));
        const ny = Math.max(0, Math.min(MAP, data.y));
        const podeTp = p.dead || p._allowFirstSpawn || (p._allowTeleportUntil && agora <= p._allowTeleportUntil);
        if (podeTp) {
            p.x = nx;
            p.y = ny;
            p._lastMoveAt = agora;
            p._allowFirstSpawn = false;
            p._allowTeleportUntil = 0;
            p._serverStamina = 100;
            p._serverExhausted = false;
        } else {
            const elapsedSec = Math.min(4.0, Math.max(0.02, (agora - (p._lastMoveAt || agora)) / 1000));
            const movedDist = Math.hypot(nx - p.x, ny - p.y);
            const speedPxSec = movedDist / elapsedSec;
            const emKnockback = agora <= ((p._lastDmgAt || 0) + 850);

            if (!emKnockback) {
                if (speedPxSec > 420) {
                    p._serverStamina = Math.max(0, (p._serverStamina ?? 100) - 40 * elapsedSec);
                    if (p._serverStamina <= 0) p._serverExhausted = true;
                } else {
                    p._serverStamina = Math.min(100, (p._serverStamina ?? 100) + 28 * elapsedSec);
                    if (p._serverExhausted && p._serverStamina >= 95) p._serverExhausted = false;
                }
            }

            const baseMax = p._serverExhausted && !emKnockback
                ? (elapsedSec * 460 + 160)   // exausto: limita velocidade sem congelar por lag
                : (elapsedSec * 720 + 180);  // comporta sprint (432) + pimenta (540) + gelo + knockback + jitter
            if (movedDist <= baseMax) {
                p.x = nx;
                p.y = ny;
            } else if (movedDist > 0) {
                // Avança até o teto permitido na direção do cliente para nunca travar em dessincronia permanente
                const ratio = baseMax / movedDist;
                p.x += (nx - p.x) * ratio;
                p.y += (ny - p.y) * ratio;
            }
            p._lastMoveAt = agora;
        }
    }

    if (Number.isFinite(data.angle)) p.angle = data.angle;
    const wNum = Number(data.weapon);
    const novaArma = (Number.isInteger(wNum) && wNum >= 0 && wNum <= 26) ? wNum : 0;
    if (novaArma !== p.weapon) p._lastWeaponSwapAt = agora;
    p.weapon = novaArma;
    p.accessory = data.accessory === "torch" ? "torch" : null;
    p.coat = data.coat === "winter_coat" ? "winter_coat" : null;
    p.torchLit = Boolean(p.accessory === "torch" || p.weapon === 6);
    p.hasTorch = p.torchLit;
    p.attacking = Boolean(data.attacking);
    p.attackProgress = Number.isFinite(data.attackProgress) ? Math.max(0, Math.min(1, data.attackProgress)) : 0;

    // Impede auto-revive hack, godmode (ignorar take-damage) e cura instantânea por script
    if (!p.dead) {
        const maxHpSafe = (Number.isFinite(data.maxHp) && data.maxHp > 0) ? Math.min(120, data.maxHp) : (p.maxHp || 100);
        p.maxHp = maxHpSafe;
        if (Number.isFinite(data.hp)) {
            let hpNovo = Math.max(0, Math.min(maxHpSafe, data.hp));
            const podeCurarLivre = primeiroSpawn || (p._allowHealUntil && agora <= p._allowHealUntil);
            const dtHpSec = Math.min(2.0, Math.max(0.02, (agora - (p._lastHpSyncAt || agora)) / 1000));
            p._lastHpSyncAt = agora;

            if (podeCurarLivre || !Number.isFinite(p._serverHp)) {
                p._serverHp = hpNovo;
                p._healBucket = 26;
                p._zeroHpSince = 0;
            } else {
                p._healBucket = Math.min(26, (p._healBucket ?? 26) + 14 * dtHpSec);
                if (hpNovo <= p._serverHp) {
                    p._serverHp = hpNovo; // dano local (fome/fogo/frio) sincroniza para baixo normalmente
                } else {
                    const pedido = hpNovo - p._serverHp;
                    const aceito = Math.min(pedido, p._healBucket);
                    p._healBucket -= aceito;
                    p._serverHp = Math.min(maxHpSafe, p._serverHp + aceito);
                    hpNovo = p._serverHp;
                }
            }

            if (p._serverHp <= 0) {
                if (!p._zeroHpSince) p._zeroHpSince = agora;
                else if (agora - p._zeroHpSince > 1200) {
                    hpNovo = 0;
                    p.dead = true;
                    p._forceEliminated = true;
                }
            } else {
                p._zeroHpSince = 0;
            }
            p.hp = hpNovo;
        }
        if (data.dead) p.dead = true;
    }

    // Valida no servidor se o jogador está realmente dentro de uma cabana ou arbusto
    p.inCabin = Boolean(data.inCabin) && (!sim || jogadorRealmenteNaCabana(p, sim));
    p.hidden = p.inCabin || (Boolean(data.hidden) && (!sim || jogadorRealmenteNoArbusto(p, sim)));
    if (p.hidden && !p.inCabin && !estavaNoMato) p.bushSession = (p.bushSession || 0) + 1;

    if (Number.isFinite(data.stamina)) p.stamina = Math.max(0, Math.min(200, data.stamina));
    if (Number.isFinite(data.maxStamina)) p.maxStamina = Math.max(1, Math.min(200, data.maxStamina));
    p.exhausted = Boolean(data.exhausted);
    p.moving = Boolean(data.moving);
    p.hook = (data.hook && Number.isFinite(data.hook.x) && Number.isFinite(data.hook.y))
        ? { x: data.hook.x, y: data.hook.y } : null;

    if (Number.isFinite(data.daysSurvived)) {
        p.daysSurvived = Math.max(1, Math.min((dayCount || 1) + 1, Math.floor(data.daysSurvived)));
    }
    if (Number.isFinite(data.kills)) p.kills = Math.max(0, Math.floor(data.kills));
    if (data.name !== undefined && sanitizarNomeFn) p.name = sanitizarNomeFn(data.name);
    return true;
}

const LIMITES_EST = {
    campfire:      { r: 30, maxHp: 420 },
    campfire_coal: { r: 32, maxHp: 650 },
    wall_wood:     { r: 24, maxHp: 400 },
    gate_wood:     { r: 24, maxHp: 450 },
    base_marker:   { r: 14, maxHp: 100 },
    cabin:         { r: 55, maxHp: 600 },
    bed:           { r: 26, maxHp: 250 },
    chest:         { r: 24, maxHp: 400 }
};

export function validarEstruturaColocada(obj, p, socketId) {
    if (!obj || typeof obj.id !== "string" || !/^[a-zA-Z0-9_-]{4,64}$/.test(obj.id)) return null;
    const spec = LIMITES_EST[obj.type];
    const x = Number(obj.x), y = Number(obj.y);
    if (!spec || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (x < 30 || x > MAP - 30 || y < 30 || y > MAP - 30) return null;
    if (Math.hypot(p.x - x, p.y - y) > 280) return null;

    const payload = {
        id: obj.id,
        type: obj.type,
        x, y,
        r: spec.r,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        ownerId: socketId,
        clanId: p.clanId || null
    };
    if (obj.angle !== undefined && Number.isFinite(Number(obj.angle))) payload.angle = Number(obj.angle);
    if (obj.type === "base_marker" && typeof obj.color === "string") payload.color = obj.color.slice(0, 20);
    if (obj.type === "chest") payload.slots = new Array(10).fill(null);
    return payload;
}

export function podeAtualizarCorEstrutura(st, p, socketId) {
    if (!st) return false;
    const ehDonoOuCla = st.ownerId === socketId || (p.clanId && st.clanId && p.clanId === st.clanId);
    return ehDonoOuCla && Math.hypot(p.x - st.x, p.y - st.y) <= 350;
}

// 🛡️ Cooldown mínimo real por arma + trava anti-macro de troca instantânea
export function validarCooldownMelee(p, alvoKey, agora) {
    if (!p) return false;
    if (p._lastWeaponSwapAt && agora - p._lastWeaponSwapAt < 90) return false;
    const w = armaDoJogador(p);
    const cdMin = w.style === "bow" ? 160 : Math.max(130, Math.round((w.speed || 18) * 9.5));

    if (!p._swingWinStart || agora - p._swingWinStart > 220) {
        p._swingWinStart = agora;
        p._swingHits = 0;
    }
    if (++p._swingHits > 6) return false;

    if (!p._meleeTargetAt) p._meleeTargetAt = new Map();
    const ultimo = p._meleeTargetAt.get(alvoKey) || 0;
    if (agora - ultimo < cdMin) return false;

    if (p._meleeTargetAt.size > 40) {
        for (const [k, ts] of p._meleeTargetAt) {
            if (agora - ts > 1500) p._meleeTargetAt.delete(k);
        }
    }
    p._meleeTargetAt.set(alvoKey, agora);
    return true;
}

export function alcanceMaxPorArma(p, tiroRecente = false, baseMargin = 75) {
    if (tiroRecente) return 900;
    const w = armaDoJogador(p);
    return (w.range || 30) + baseMargin;
}

export function limitarDanoPorArma(p, dmg, isZombie = false, tiroRecente = false) {
    if (!p || !Number.isFinite(dmg) || dmg <= 0) return 0;
    const w = armaDoJogador(p);
    if (w.style === "fishing_rod" && !tiroRecente) return 0;
    const baseMax = tiroRecente ? 40 : (w.damage || 3);
    const mult = isZombie ? 1.30 : 1.05; // +25% Lua do Caçador só contra zumbis
    return Math.min(baseMax * mult, dmg);
}

export function idSeguro(v) {
    return typeof v === "string" && v.length >= 2 && v.length <= 64 && v !== "__proto__" && v !== "constructor" && v !== "prototype";
}

export function acharEntidadeSim(sim, kind, id) {
    if (!sim || !idSeguro(id)) return null;
    if (kind === "zombie") return sim.zombies.find(z => z.active && z.id === id) || null;
    if (kind === "jaguar") return sim.jaguars.find(j => j.alive && j.id === id) || null;
    if (kind === "wolf") return sim.wolves.find(w => w.alive && w.id === id) || null;
    if (kind === "animal") return sim.animals.find(a => a.alive && a.id === id) || (sim.fauna ? sim.fauna.achar(id) : null);
    if (kind === "bird") return sim.birds.find(b => b.active && b.id === id) || null;
    if (kind === "fish") return sim.fish.find(f => f.alive && f.id === id) || null;
    if (kind === "hole") return sim.tocas.find(t => t.id === id) || null;
    if (kind === "nest") return sim.nests.find(n => n.id === id) || null;
    return null;
}

export function distanciaEntidadeSim(sim, kind, id, p) {
    if (!p) return Infinity;
    const ent = acharEntidadeSim(sim, kind, id);
    if (!ent) return Infinity;
    return Math.hypot(p.x - ent.x, p.y - ent.y) - (ent.r || 24);
}

const ESTRUTURAS_PAREDE_TIRO = new Set(["wall_wood", "gate_wood", "chest"]);
export function arcoTemVisaoLivre(sim, ox, oy, ax, ay) {
    if (!sim) return true;
    const dist = Math.hypot(ax - ox, ay - oy);
    if (dist < 50) return true;
    const passos = Math.min(28, Math.max(6, Math.ceil(dist / 32)));
    for (let i = 1; i < passos; i++) {
        const frac = i / passos;
        const px = ox + (ax - ox) * frac;
        const py = oy + (ay - oy) * frac;
        if (sim.obsGrid) {
            const obsPerto = gridNearby(sim.obsGrid, px, py, _obsSecBuf);
            for (let oi = 0; oi < obsPerto.length; oi++) {
                const obs = obsPerto[oi];
                if (obs._moved || sim.destroyedResources?.[obs.mapIdx] || obs.type === "stick") continue;
                const rObs = (obs.type === "tree" || obs.type === "palm") ? (obs.r || 25) * 0.55 : (obs.r || 22) * 0.85;
                const dx = px - obs.x, dy = py - obs.y;
                if (dx * dx + dy * dy < rObs * rObs) return false;
            }
        }
        if (sim.structures) {
            for (const id in sim.structures) {
                const st = sim.structures[id];
                if (!st || !ESTRUTURAS_PAREDE_TIRO.has(st.type)) continue;
                const sr = (st.r || 24) * 0.90;
                const dx = px - st.x, dy = py - st.y;
                if (dx * dx + dy * dy < sr * sr) return false;
            }
        }
    }
    return true;
}

export function sanitizarSlotsBau(slots, tamEsperado = 10) {
    if (!Array.isArray(slots) || slots.length !== tamEsperado) return null;
    return slots.map(s => {
        if (!s || typeof s.id !== "string" || !ITENS_VALIDOS.has(s.id)) return null;
        const n = Math.floor(Number(s.count));
        if (!Number.isFinite(n) || n <= 0) return null;
        return { id: s.id, count: Math.min(getLimiteItem(s.id), n) };
    });
}


export function validarDanoEstrutura(st, p, socketId, novoHp, agora) {
    if (!st || !p || !Number.isFinite(novoHp)) return null;
    const w = armaDoJogador(p);
    const tiroRecente = p.weapon === 8 || (agora - (p._lastShotAt || 0) <= 2500);
    const maxAlc = (st.r || 24) + (tiroRecente ? 840 : (w.range || 30) + 90);
    if (Math.hypot(p.x - st.x, p.y - st.y) > maxAlc) return null;

    const maxHp = st.maxHp || 1000;
    const clamped = Math.max(0, Math.min(maxHp, novoHp));

    if (clamped < st.hp) {
        const aliado = st.ownerId === socketId || (p.clanId && st.clanId && p.clanId === st.clanId);
        if (aliado) return null;
        if (w.style === "fishing_rod" && !tiroRecente) return null;
        if (!validarCooldownMelee(p, "st:" + st.id, agora)) return null;
        const maxDmg = tiroRecente ? 40 : ((w.damage || 3) + 1);
        return Math.max(clamped, st.hp - maxDmg);
    }
    if (clamped > st.hp) {
        if (!MARTELOS_REPARO.has(p.weapon) || !w.repairAmount) return null;
        if (!validarCooldownMelee(p, "rep:" + st.id, agora)) return null;
        return Math.min(clamped, st.hp + w.repairAmount);
    }
    return null;
}

export function capSessoesDesconectadas(disconnectedSessions, max = 100) {
    if (!disconnectedSessions) return;
    const keys = Object.keys(disconnectedSessions);
    if (keys.length < max) return;
    const apagar = keys.length - max + 1;
    for (let i = 0; i < apagar; i++) delete disconnectedSessions[keys[i]];
}

export function podeDestruirEstrutura(st, p = null) {
    if (!st) return false;
    if (st.type === "loot_bag" || st.type === "gravestone" || st.type === "base_marker") return true;
    if (!p) return (st.hp || 0) <= 55;
    const w = armaDoJogador(p);
    const maxDmg = (w.style === "bow" ? 40 : (w.damage || 3)) + 5;
    return (st.hp || 0) <= maxDmg;
}

export function podeMinerarRecurso(res, p) {
    if (!res || !p) return false;
    const w = armaDoJogador(p);
    if (res.type === "stick") return true;
    if (res.type === "tree" || res.type === "palm") {
        return w.style === "axe" || w.style === "hand";
    }
    if (res.type === "stone" || res.type === "coal" || res.type === "iron" || res.type === "gold" || res.type === "diamond") {
        if (w.style !== "pickaxe") return false;
        if (res.type === "diamond" && (w.tier || 0) < 4) return false;
        if ((res.type === "gold" || res.type === "iron") && (w.tier || 0) < 2) return false;
        return true;
    }
    return false;
}

export function validarDanoRecurso(res, p, novoHp, agora) {
    if (!res || !p || !Number.isFinite(novoHp) || novoHp < 0) return null;
    if (!podeMinerarRecurso(res, p)) return null;
    const w = armaDoJogador(p);
    if (Math.hypot(p.x - res.x, p.y - res.y) > (res.origR || res.r || 40) + (w.range || 30) + 150) return null;
    if (!validarCooldownMelee(p, "res:" + res.mapIdx, agora)) return null;
    const maxDmg = (w.damage || 3) + 2;
    return Math.max(0, Math.max(novoHp, (res.hp || 0) - maxDmg));
}

export function sanitizarClientEvent(ev, data) {
    if (!data || typeof data !== "object") return data;
    if (ev === "drop-item") {
        const it = data.item;
        if (!it || typeof it.id !== "string" || !ITENS_VALIDOS.has(it.id)) return null;
        const count = Math.floor(Number(it.count));
        if (!Number.isFinite(count) || count <= 0) return null;
        return { ...data, item: { id: it.id, count: Math.min(getLimiteItem(it.id), count) } };
    }
    if (ev === "collect-drop") {
        if (!idSeguro(data.id)) return null;
        const mt = Math.floor(Number(data.maxTake));
        if (!Number.isFinite(mt) || mt <= 0) return null;
        return { id: data.id, maxTake: Math.min(100, mt) };
    }
    if (ev === "create-gravestone") {
        const limpos = Array.isArray(data.items)
            ? data.items.filter(s => s && typeof s.id === "string" && ITENS_VALIDOS.has(s.id) && Number(s.count) > 0)
                .slice(0, 27)
                .map(s => ({ id: s.id, count: Math.min(getLimiteItem(s.id), Math.floor(Number(s.count))) }))
            : [];
        return { ...data, items: limpos };
    }
    return data;
}