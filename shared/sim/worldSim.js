// 🧠 SIMULAÇÃO UNIFICADA DO MUNDO (Servidor Multiplayer + Cliente Singleplayer)
import {
    MAP, SAFE_SPAWN_DIST, ZOMBIE_SPREAD_DIST,
    DAY_DURATION, NIGHT_DURATION, BLOOD_MOON_DURATION, BLOOD_MOON_CHANCE
} from "../constants.js";
import { criarPRNG } from "../seed.js";
import { luaMod, sortearLua } from "../moons.js";
import { gridInsert, gridNearby } from "../grid.js";
import { gerarMundo, isInRiver, inMountain, RIO_RETANGULO, RIO_CIRCULAR } from "../world.js";
import { ONCA, estadoInicialOnca, atualizarOnca, provocarOnca, aliviarPin } from "./onca.js";

export { ONCA };
const FRUTAS_SEMENTE = ["apple", "grape", "pepper"];
const MAX_RABBITS = 64;
const MAX_JAGUARS = 24;
const MAX_FISH = 160;
const MAX_BIRDS = 320;
const TEMPO_CRESCIMENTO_PASSARO_MS = 90000; // 1 min 30s
const TEMPO_CRESCIMENTO_COELHO_MS = 120000; // 2 min
const TEMPO_CRESCIMENTO_ONCA_MS = 210000;   // 3,5 min
const TEMPO_CRESCIMENTO_PEIXE_MS = 100000;  // 1 min 40s

// 🧬 RAÇAS PURAS & GENÉTICA HÍBRIDA (Coelhos, Pássaros e Peixes)
// b = cor principal, s = cor secundária/marcas, pt = padrão, f1/f2 = traços físicos, ey = olho, sz = porte
const RACAS_COELHO = [
    { b: "#9c7a65", s: "#dfc8b4", pt: 0, f1: 0, f2: 0, ey: "#1c1c1c", sz: 1.00 }, // Selvagem
    { b: "#f7f9fb", s: "#dce3ea", pt: 0, f1: 1, f2: 1, ey: "#e53935", sz: 1.02 }, // Branco Neve (Albino)
    { b: "#26282e", s: "#454a57", pt: 0, f1: 1, f2: 0, ey: "#ffb300", sz: 1.01 }, // Negro Ônix
    { b: "#f5efe6", s: "#5c3d2e", pt: 2, f1: 0, f2: 2, ey: "#3e2723", sz: 0.98 }, // Malhado Holandês
    { b: "#d69454", s: "#f6deb9", pt: 3, f1: 2, f2: 1, ey: "#4e342e", sz: 1.05 }, // Lop Caramelo (Orelha Caída)
    { b: "#7c8b99", s: "#cbd5df", pt: 1, f1: 3, f2: 0, ey: "#1e88e5", sz: 0.94 }  // Chinchila Cinza-Azul
];

const RACAS_PASSARO = [
    { b: "#ffd54f", s: "#f5a623", pt: 1, f1: 0, f2: 0, ey: "#111111", sz: 1.00 }, // Canário
    { b: "#d93829", s: "#8e1c14", pt: 2, f1: 1, f2: 1, ey: "#111111", sz: 1.05 }, // Cardeal com Topete
    { b: "#2979ff", s: "#bbdefb", pt: 1, f1: 1, f2: 2, ey: "#111111", sz: 1.08 }, // Arara-Azul Cauda Longa
    { b: "#232730", s: "#4b5466", pt: 0, f1: 0, f2: 1, ey: "#ffb300", sz: 1.12 }, // Corvo / Melro
    { b: "#1abc9c", s: "#00e5ff", pt: 3, f1: 3, f2: 2, ey: "#111111", sz: 0.90 }, // Beija-Flor Esmeralda
    { b: "#2d3138", s: "#ffb300", pt: 1, f1: 2, f2: 0, ey: "#29b6f6", sz: 1.14 }  // Tucaninho Dourado
];

const RACAS_PEIXE = [
    { b: "#ff6f00", s: "#ffffff", pt: 1, f1: 0, f2: 0, ey: "#000000", sz: 1.00, iq: 0.22, ag: 0 }, // Palhaço Coral (fácil)
    { b: "#1e88e5", s: "#00e5ff", pt: 3, f1: 4, f2: 1, ey: "#000000", sz: 0.94, iq: 0.18, ag: 0 }, // Neon Azul (bem fácil)
    { b: "#f5f5f5", s: "#e53935", pt: 2, f1: 2, f2: 3, ey: "#111111", sz: 1.08, iq: 0.30, ag: 0 }, // Carpa Koi (fácil)
    { b: "#f1c40f", s: "#263238", pt: 1, f1: 3, f2: 1, ey: "#b71c1c", sz: 1.14, iq: 0.78, ag: 0 }, // Tucunaré (esperto)
    { b: "#388e3c", s: "#aed581", pt: 4, f1: 1, f2: 0, ey: "#ffeb3b", sz: 1.06, iq: 0.72, ag: 0 }, // Enguia-Lúcio (esperto)
    { b: "#8e24aa", s: "#ce93d8", pt: 0, f1: 0, f2: 2, ey: "#111111", sz: 1.02, iq: 0.52, ag: 0 }, // Beta Véu (médio)
    { b: "#ffe082", s: "#37474f", pt: 1, f1: 2, f2: 2, ey: "#000000", sz: 0.96, iq: 0.66, ag: 0 }, // Peixe-Anjo (esperto)
    { b: "#b71c1c", s: "#ff8a65", pt: 4, f1: 3, f2: 1, ey: "#ffeb3b", sz: 0.95, iq: 0.64, ag: 1 }, // Piranha Rubra (predador raro)
    { b: "#37474f", s: "#76ff03", pt: 3, f1: 3, f2: 0, ey: "#ff5252", sz: 1.15, iq: 0.88, ag: 1 }  // Traíra Abissal (predador raro e muito esperto)
];

function hexParaRgb(hex) {
    if (typeof hex !== "string" || !hex.startsWith("#")) return [140, 140, 140];
    const h = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
    const n = parseInt(h.slice(1), 16);
    return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [140, 140, 140];
}

function rgbParaHex(r, g, b) {
    const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return `#${h(r)}${h(g)}${h(b)}`;
}

function misturarCorHex(c1, c2, t, mutar = false) {
    const [r1, g1, b1] = hexParaRgb(c1);
    const [r2, g2, b2] = hexParaRgb(c2);
    let r = r1 + (r2 - r1) * t;
    let g = g1 + (g2 - g1) * t;
    let b = b1 + (b2 - b1) * t;
    if (mutar) {
        r += (Math.random() - 0.5) * 44;
        g += (Math.random() - 0.5) * 44;
        b += (Math.random() - 0.5) * 44;
    }
    return rgbParaHex(r, g, b);
}

function distCor(c1, c2) {
    const [r1, g1, b1] = hexParaRgb(c1), [r2, g2, b2] = hexParaRgb(c2);
    return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function sortearGenes(racas) {
    let idx;
    if (racas === RACAS_PEIXE) {
        // Predadores (índices 7 e 8) nascem raros (~14% no total)
        idx = Math.random() < 0.14
            ? (7 + (Math.random() < 0.65 ? 0 : 1))
            : Math.floor(Math.random() * 7);
    } else {
        idx = Math.floor(Math.random() * racas.length);
    }
    const base = racas[idx];
    const iqBase = base.iq ?? 0.5;
    return {
        b: misturarCorHex(base.b, base.b, 0.5, Math.random() < 0.25),
        s: misturarCorHex(base.s, base.s, 0.5, Math.random() < 0.25),
        pt: base.pt, f1: base.f1, f2: base.f2, ey: base.ey,
        sz: Number((base.sz + (Math.random() - 0.5) * 0.08).toFixed(2)),
        iq: Number(Math.max(0.10, Math.min(0.95, iqBase + (Math.random() - 0.5) * 0.14)).toFixed(2)),
        ag: base.ag ? 1 : 0
    };
}

function herdarGenes(gM, gP, racas) {
    if (!gM && !gP) return sortearGenes(racas);
    if (!gM) return { ...gP };
    if (!gP) return { ...gM };

    const coresMuitoDiferentes = distCor(gM.b, gP.b) > 85;
    let b, s, pt;

    if (coresMuitoDiferentes && Math.random() < 0.52) {
        const mPrincipal = Math.random() < 0.5;
        b = misturarCorHex(mPrincipal ? gM.b : gP.b, mPrincipal ? gP.b : gM.b, 0.08 + Math.random() * 0.12, Math.random() < 0.10);
        s = misturarCorHex(mPrincipal ? gP.b : gM.b, mPrincipal ? gM.s : gP.s, Math.random() * 0.35, Math.random() < 0.10);
        const padroesHibridos = [1, 2, 3, 4];
        pt = (gM.pt !== 0 && Math.random() < 0.35) ? gM.pt
            : (gP.pt !== 0 && Math.random() < 0.35) ? gP.pt
            : padroesHibridos[Math.floor(Math.random() * padroesHibridos.length)];
    } else {
        b = misturarCorHex(gM.b, gP.b, 0.22 + Math.random() * 0.56, Math.random() < 0.14);
        s = misturarCorHex(gM.s, gP.s, 0.20 + Math.random() * 0.60, Math.random() < 0.14);
        pt = Math.random() < 0.5 ? gM.pt : gP.pt;
        if (Math.random() < 0.08) pt = Math.floor(Math.random() * 5);
    }

    const f1 = Math.random() < 0.5 ? gM.f1 : gP.f1;
    const f2 = Math.random() < 0.5 ? gM.f2 : gP.f2;
    const ey = Math.random() < 0.5 ? gM.ey : gP.ey;
    const szMedia = ((gM.sz || 1) + (gP.sz || 1)) * 0.5 + (Math.random() - 0.5) * 0.08;
    const iqMedia = ((gM.iq ?? 0.5) + (gP.iq ?? 0.5)) * 0.5 + (Math.random() - 0.5) * 0.12;
    const ag = (gM.ag || gP.ag) ? (Math.random() < (gM.ag && gP.ag ? 0.92 : 0.45) ? 1 : 0) : 0;

    return {
        b, s, pt, f1, f2, ey,
        sz: Number(Math.max(0.84, Math.min(1.20, szMedia)).toFixed(2)),
        iq: Number(Math.max(0.10, Math.min(0.95, iqMedia)).toFixed(2)),
        ag
    };
}
const _sapBuf = [];
function resolverColisoesGrupo(lista, ativoFn, raioFn, empuxo = 0.5, filtroFn = null, aoColidir = null) {
    _sapBuf.length = 0;
    let maxR = 0;
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (!ativoFn(e)) continue;
        const r = raioFn(e);
        if (r > maxR) maxR = r;
        _sapBuf.push(e);
    }
    const n = _sapBuf.length;
    if (n < 2) return;
    _sapBuf.sort((a, b) => a.x - b.x);
    const limX = maxR * 2 + 4;

    for (let i = 0; i < n; i++) {
        const e1 = _sapBuf[i];
        const r1 = raioFn(e1);
        for (let k = i + 1; k < n; k++) {
            const e2 = _sapBuf[k];
            const dx = e2.x - e1.x;
            if (dx > limX) break;
            if (filtroFn && !filtroFn(e1, e2)) continue;
            const r2 = raioFn(e2);
            const minD = r1 + r2;
            if (dx >= minD) continue;
            const dy = e2.y - e1.y;
            if (dy >= minD || dy <= -minD) continue;
            const d = Math.hypot(dx, dy);
            if (d < minD) {
                const ang = d > 0 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
                const ov = (minD - d) * empuxo;
                const cx = Math.cos(ang) * ov, cy = Math.sin(ang) * ov;
                e1.x -= cx; e1.y -= cy;
                e2.x += cx; e2.y += cy;
                if (aoColidir) aoColidir(e1, e2);
            }
        }
    }
}

function manterPeixeNaAgua(f, refletir = true) {
    const RIO = RIO_RETANGULO;
    const CIRC = RIO_CIRCULAR;
    const r = f.r || 13;
    const naFaixa = f.x >= RIO.x + r && f.x <= RIO.x + RIO.w - r && f.y >= RIO.y + r && f.y <= RIO.y + RIO.h - r;
    const noCirc = Math.hypot(f.x - CIRC.x, f.y - CIRC.y) <= CIRC.r - r;
    if (naFaixa || noCirc) return;

    const rx = Math.max(RIO.x + r, Math.min(RIO.x + RIO.w - r, f.x));
    const ry = Math.max(RIO.y + r, Math.min(RIO.y + RIO.h - r, f.y));
    const dRect = Math.hypot(f.x - rx, f.y - ry);

    const dc = Math.hypot(f.x - CIRC.x, f.y - CIRC.y) || 1;
    const maxRc = CIRC.r - r;
    const cx = CIRC.x + ((f.x - CIRC.x) / dc) * maxRc;
    const cy = CIRC.y + ((f.y - CIRC.y) / dc) * maxRc;
    const dCirc = Math.max(0, dc - maxRc);

    if (dRect <= dCirc) {
        if (refletir) {
            if (f.x !== rx) f.angle = Math.PI - f.angle;
            if (f.y !== ry) f.angle = -f.angle;
        }
        f.x = rx; f.y = ry;
    } else {
        f.x = cx; f.y = cy;
        if (refletir) f.angle = Math.atan2(CIRC.y - f.y, CIRC.x - f.x) + (Math.random() - 0.5) * 0.8;
    }
}
function gerarObstaculos(seed) {
    const mundo = gerarMundo(criarPRNG(seed));
    const obsGrid = new Map();
    for (const r of mundo.recursos) {
        if (r.type === "stick") continue;
        gridInsert(obsGrid, { type: r.type, x: r.x, y: r.y, r: r.colR ?? r.r, mapIdx: r.mapIdx });
    }
    return { obsGrid, arbustos: mundo.arbustos.map(b => ({ x: b.x, y: b.y, r: b.r })) };
}

function acharSpawnLivre() {
    for (let i = 0; i < 80; i++) {
        const x = Math.random() * MAP;
        const y = Math.random() * MAP;
        if (!isInRiver(x, y) && !inMountain(x, y, 40)) return { x, y };
    }
    return { x: 15000, y: 12000 };
}

function verificarPanicoOnca(j) {
    if (j.panicChecked || !j.alive || j.hp <= 0) return;
    if (j.hp < j.maxHp * 0.10) {
        j.panicChecked = true;
        j.fleeing = Math.random() < 0.55;
    }
}

export function createWorldSim({ seed, onEmit }) {
    const emit = onEmit || (() => {});
    const obstaculos = gerarObstaculos(seed);
    const sim = {
        seed,
        obsGrid: obstaculos.obsGrid,
        arbustos: obstaculos.arbustos,
        players: {},
        structures: {},
        destroyedResources: {},
        pickedBushes: {},
        worldTime: 0,
        isDay: true,
        dayCount: 1,
        isBloodMoon: false,
        bloodMoonTimer: 0,
        currentMoonId: null,
        weather: "clear",
        weatherTimer: 120 + Math.random() * 60,
        nextLightningAt: 0,
        zombieSpawnTimer: 0,
        zombies: [],
        jaguars: [],
        animals: [],
        nextEntityId: 1,
        fireZones: [],
        toxicClouds: [],
        tocas: [],
        nests: [],
        plantations: {},
        birds: [],
        fish: [],
        nextFishRespawnAt: 0,
        lastStruggleAt: {}
    };

   function criarCoelho(opts = {}) {
        const genes = opts.genes || sortearGenes(RACAS_COELHO);
        const isBaby = Boolean(opts.isBaby);
        const pos = opts.x !== undefined ? { x: opts.x, y: opts.y } : acharSpawnLivre();
        const now = opts.now || Date.now();
        sim.animals.push({
            id: "r_" + (sim.nextEntityId++),
            x: pos.x, y: pos.y, r: isBaby ? 10 : 15,
            hp: isBaby ? 50 : 160, maxHp: isBaby ? 50 : 160, alive: true,
            stamina: 100, isExhausted: false,
            genes,
            color: genes.b,
            angle: Math.random() * Math.PI * 2,
            timer: 2 + Math.random() * 4,
            evadeAngle: 0,
            evadeTimer: 0,
            isInHole: false, holeUntil: 0, holeId: null,
            knownHoles: Array.isArray(opts.knownHoles) ? [...opts.knownHoles] : [],
            digging: false, digTimer: 0, digTarget: null, digTargetTimer: 0,
            digCooldown: 300 + Math.random() * 600,
            burrowBanUntil: 0,
            crippled: false, run: false,
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_COELHO_MS : 0,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 20000, courtWith: null, courtSec: 0
        });
    }

    function criarPassaro(opts = {}) {
        const genes = opts.genes || sortearGenes(RACAS_PASSARO);
        const isBaby = Boolean(opts.isBaby);
        let x = opts.x, y = opts.y;
        if (x === undefined || y === undefined) {
            x = Math.random() * MAP; y = Math.random() * MAP;
            for (let t = 0; t < 30 && inMountain(x, y, 10); t++) { x = Math.random() * MAP; y = Math.random() * MAP; }
        }
        const now = opts.now || Date.now();
        sim.birds.push({
            id: "b_" + (sim.nextEntityId++),
            x, y,
            r: isBaby ? 7 : 10,
            hp: isBaby ? 8 : 15,
            maxHp: isBaby ? 8 : 15,
            maxSpeed: 1.5 + Math.random(), speed: 1.5,
            angle: Math.random() * Math.PI * 2,
            timer: Math.random() * 10,
            stamina: 8 + Math.random() * 4,
            resting: false, restTimer: 0, active: true,
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            genes,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_PASSARO_MS : 0,
            nestId: opts.nestId || null,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 20000, courtWith: null, courtSec: 0
        });
    }

    function criarPeixe(opts = {}) {
        const r = RIO_RETANGULO;
        const isBaby = Boolean(opts.isBaby);
        const now = opts.now || Date.now();
        const genes = opts.genes || sortearGenes(RACAS_PEIXE);
        const cor = opts.color || genes.b;
        sim.fish.push({
            id: "f_" + (sim.nextEntityId++),
            x: opts.x !== undefined ? opts.x : (r.x + Math.random() * r.w),
            y: opts.y !== undefined ? opts.y : (r.y + Math.random() * r.h),
            r: isBaby ? 8 : 13, angle: Math.random() * Math.PI * 2,
            color: cor,
            pele: opts.pele !== undefined ? opts.pele : Math.floor(Math.random() * 3),
            forma: opts.forma !== undefined ? opts.forma : genes.f1,
            genes,
            iq: genes.iq ?? 0.5,
            aggro: genes.ag ? 1 : 0,
            biteCooldown: 0,
            inspectTimer: 0,
            alive: true, isBoosting: false, boostUntil: 0, lastBoost: 0,
            refuseUntil: 0, hookedBy: null,
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_PEIXE_MS : 0,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 20000, courtWith: null, courtSec: 0
        });
    }

    function criarOnca(opts = {}) {
        const isBaby = Boolean(opts.isBaby);
        const pos = opts.x !== undefined ? { x: opts.x, y: opts.y } : acharSpawnLivre();
        const now = opts.now || Date.now();
        sim.jaguars.push({
            id: "j_" + (sim.nextEntityId++),
            x: pos.x, y: pos.y, r: isBaby ? 16 : 25,
            hp: isBaby ? 240 : 750, maxHp: isBaby ? 240 : 750, alive: true,
            angle: Math.random() * Math.PI * 2,
            speed: isBaby ? 3.85 : 4.05,
            estado: "vadiando",
            timer: 3 + Math.random() * 5,
            lastDash: now,
            dashEndTime: 0,
            isDashing: false,
            ...estadoInicialOnca(),
            sex: opts.sex || (Math.random() < 0.5 ? "M" : "F"),
            isBaby,
            growAt: isBaby ? now + TEMPO_CRESCIMENTO_ONCA_MS : 0,
            motherId: opts.motherId || null,
            fatherId: opts.fatherId || null,
            loveUntil: 0, mateCooldownAt: now + 30000, courtWith: null, courtSec: 0
        });
    }
    function acharPosSpawnZumbi(vivos) {
        const ancora = vivos[Math.floor(Math.random() * vivos.length)];
        const etapas = [SAFE_SPAWN_DIST, 1450, 1100, 800];
        for (const minDist of etapas) {
            for (let t = 0; t < 25; t++) {
                let x, y;
                if (t < 15) {
                    const ang = Math.random() * Math.PI * 2;
                    const dist = minDist + Math.random() * 650;
                    x = Math.max(80, Math.min(MAP - 80, ancora.x + Math.cos(ang) * dist));
                    y = Math.max(80, Math.min(MAP - 80, ancora.y + Math.sin(ang) * dist));
                } else {
                    x = 80 + Math.random() * (MAP - 160);
                    y = 80 + Math.random() * (MAP - 160);
                }
                if (isInRiver(x, y) || inMountain(x, y, 30)) continue;
                const pertoDeAlguem = vivos.some(p => Math.hypot(x - p.x, y - p.y) < minDist);
                const pertoDeZumbi = sim.zombies.some(z => Math.hypot(x - z.x, y - z.y) < ZOMBIE_SPREAD_DIST);
                if (!pertoDeAlguem && !pertoDeZumbi) return { x, y };
            }
        }
        return null;
    }

    function criarZumbi(type = "normal", forcedPos = null) {
        if (sim.zombies.length >= 60) return;
        const vivos = Object.values(sim.players).filter(p => !p.dead);
        if (vivos.length === 0) return;

        const pos = forcedPos || acharPosSpawnZumbi(vivos);
        if (!pos) return;
        const x = pos.x, y = pos.y;

        const variant = Math.random() < 0.25 ? 0 : Math.floor(Math.random() * 7) + 1;
        if (type === "normal" && Math.random() < 0.25) type = "spitter";
        if (type === "normal") {
            const sorte = Math.random();
            if (sim.dayCount >= 2 && sorte < 0.12) type = "bomber";
            else if (sim.dayCount >= 3 && sorte < 0.22) type = "brute";
            else if (sim.dayCount >= 2 && sorte < 0.34) type = "runner";
        }

        const hpMult = luaMod(sim.currentMoonId, "hp");
        const velMult = luaMod(sim.currentMoonId, "vel");

        let mutation = null;
        if (type === "normal" && Math.random() < 0.10) mutation = "radioactive";
        else if (type === "spitter" && Math.random() < 0.18) mutation = "radioactive";
        else if (type === "runner" && Math.random() < 0.10) mutation = "blue_dash";
        else if (type === "bomber" && Math.random() < 0.15) mutation = "toxic";
        else if (type === "brute" && Math.random() < 0.10) mutation = "purple_titan";

        const isLeader = (type === "normal" && !mutation && Math.random() < 0.08);

        const z = {
            id: "z_" + (sim.nextEntityId++),
            x, y, r: 22,
            hp: sim.isBloodMoon ? 300 : 150,
            maxHp: sim.isBloodMoon ? 300 : 150,
            speed: sim.isBloodMoon ? 3.3 : 2.3,
            active: true,
            type,
            clothesVariant: variant,
            angle: 0,
            attackProgress: 0,
            atkCooldown: 0,
            isSaboteur: Math.random() < 0.20,
            rainBehavior: Math.random() < 0.5 ? "flee" : "attack",
            spitTimer: 120 + Math.random() * 60,
            fuse: -1,
            wanderAng: Math.random() * Math.PI * 2,
            wanderTimer: 0,
            huntsAnimals: Math.random() < 0.05,
            mutation,
            isLeader,
            leadTargetPid: null,
            dashState: "idle",
            dashTimer: 0,
            dashCooldown: 0,
            dashAngle: 0,
            isMad: Math.random() < 0.01,
            alertJaguarId: null,
            alertUntil: 0,
            bushKey: null,
            bushIgnora: false,
            burning: false
        };

        if (type === "blood") {
            z.r = 66; z.hp = 450; z.maxHp = 450; z.speed = 0.96;
        } else if (type === "spitter") {
            z.r = 20; z.hp = 120; z.maxHp = 120; z.speed = 1.6;
        } else if (type === "bomber") {
            z.r = 21; z.hp = 90; z.maxHp = 90; z.speed = 2.9; z.clothesVariant = 0;
        } else if (type === "brute") {
            z.r = 36; z.hp = 420; z.maxHp = 420; z.speed = 1.1; z.clothesVariant = 0;
        } else if (type === "runner") {
            z.r = 17; z.hp = 55; z.maxHp = 55; z.speed = 3.7;
        }
        if (mutation === "purple_titan") {
            z.hp = Math.round(z.hp * 1.2);
            z.maxHp = z.hp;
        }
        z.hp = Math.round(z.hp * hpMult);
        z.maxHp = Math.round(z.maxHp * hpMult);
        z.speed = z.speed * velMult;
        sim.zombies.push(z);
    }

    function criarBando(qtd) {
        const vivos = Object.values(sim.players).filter(p => !p.dead);
        if (vivos.length === 0 || sim.zombies.length >= 60) return;
        const centro = acharPosSpawnZumbi(vivos);
        if (!centro) return;
        for (let k = 0; k < qtd; k++) {
            const ang = Math.random() * Math.PI * 2;
            const d = k === 0 ? 0 : 50 + Math.random() * 90;
            const x = Math.max(80, Math.min(MAP - 80, centro.x + Math.cos(ang) * d));
            const y = Math.max(80, Math.min(MAP - 80, centro.y + Math.sin(ang) * d));
            if (isInRiver(x, y) || inMountain(x, y, 30)) continue;
            criarZumbi("normal", { x, y });
        }
    }

    function spawnarZumbisEmBandos(total) {
        let restantes = total;
        while (restantes > 0) {
            const emBando = Math.random() < 0.70;
            const qtd = emBando ? 5 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
            criarBando(qtd);
            restantes -= qtd;
        }
    }

    function explodirZumbi(z, now) {
        if (z.exploded) return;
        z.exploded = true;
        const R = 140;
        const isToxic = z.mutation === "toxic";
        emit("zombie-exploded", { id: z.id, x: z.x, y: z.y, r: R, toxic: isToxic });

        if (isToxic) {
            sim.toxicClouds.push({ x: z.x, y: z.y, r: R, expiresAt: now + 5000, nextTickAt: now + 1000 });
        }

        Object.entries(sim.players).forEach(([pid, p]) => {
            if (p.dead) return;
            const dp = Math.hypot(p.x - z.x, p.y - z.y);
            if (dp < R + 20) {
                const f = 1 - Math.min(1, dp / (R + 20));
                const dmg = 10 + 30 * f;
                emit("take-damage", { targetId: pid, damage: dmg, fromZombie: true, fromBomber: true });
            }
        });

        sim.zombies.forEach(o => {
            if (o === z || !o.active) return;
            const dz = Math.hypot(o.x - z.x, o.y - z.y);
            if (dz < R) {
                o.hp -= 70 * (1 - dz / R);
                if (o.hp <= 0) o.active = false;
            }
        });

        Object.values(sim.structures).forEach(res => {
            if (!["wall_wood", "gate_wood", "campfire", "cabin", "bed", "chest"].includes(res.type)) return;
            const dr = Math.hypot(res.x - z.x, res.y - z.y);
            if (dr < R) {
                res.hp -= 20 + 80 * (1 - dr / R);
                if (res.hp <= 0) {
                    delete sim.structures[res.id];
                    emit("structure-destroyed", { id: res.id });
                } else {
                    emit("structure-damaged", { id: res.id, hp: res.hp });
                }
            }
        });
    }

    function empurrarDeObstaculos(ent, radiusEnt) {
        let colidiuAng = null;
        const perto = gridNearby(sim.obsGrid, ent.x, ent.y);
        for (let i = 0; i < perto.length; i++) {
            const obs = perto[i];
            if (sim.destroyedResources[obs.mapIdx]) continue;
            const dx = ent.x - obs.x;
            const dy = ent.y - (obs.type === "palm" ? obs.y + 10 : obs.y);
            const minD = radiusEnt + obs.r;
            if (Math.abs(dx) < minD && Math.abs(dy) < minD) {
                const d = Math.hypot(dx, dy);
                if (d < minD && d > 0) {
                    const ang = Math.atan2(dy, dx);
                    ent.x += Math.cos(ang) * (minD - d);
                    ent.y += Math.sin(ang) * (minD - d);
                    colidiuAng = ang;
                }
            }
        }
        return colidiuAng;
    }

    function spitterTemVisaoLivre(ox, oy, ax, ay) {
        const estruturas = Object.values(sim.structures);
        for (let i = 1; i <= 6; i++) {
            const px = ox + (ax - ox) * (i / 6);
            const py = oy + (ay - oy) * (i / 6);
            const perto = gridNearby(sim.obsGrid, px, py);
            for (const obs of perto) {
                if (sim.destroyedResources[obs.mapIdx]) continue;
                if (Math.hypot(px - obs.x, py - obs.y) < obs.r) return false;
            }
            for (const st of estruturas) {
                if (["wall_wood", "gate_wood", "campfire", "chest"].includes(st.type) &&
                    Math.hypot(px - st.x, py - st.y) < (st.r || 24)) return false;
            }
        }
        return true;
    }

    function danoNaOnca(j, dano, quem = null, now = Date.now()) {
        j.hp -= dano;
        if (quem && j.hp > 0) provocarOnca(j, quem, now);
        if (j.hp <= 0) {
            j.hp = 0;
            j.alive = false;
            soltarPresaDaOnca(j);
            emit("entity-killed", { kind: "jaguar", id: j.id, killerId: null, x: j.x, y: j.y });
            return;
        }
        verificarPanicoOnca(j);
    }

    function alertarZumbisContraOnca(origem, jaguar, now) {
        const vivosLocal = Object.values(sim.players).filter(p => !p.dead);
        sim.zombies.forEach(o => {
            if (!o.active) return;
            if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 450) {
                const playerExtremamentePerto = vivosLocal.some(p => !p.inCabin && Math.hypot(p.x - o.x, p.y - o.y) < 180);
                // Minoria (~18%) mantém o foco no jogador se ele estiver colado; o bando foca na onça
                if (playerExtremamentePerto && Math.random() < 0.18) return;
                o.alertJaguarId = jaguar.id;
                o.alertUntil = now + 15000;
            }
        });
    }

    function atualizarOcupacaoToca(holeId) {
        if (!holeId) return;
        const t = sim.tocas.find(q => q.id === holeId);
        if (!t) return;
        const agoraOcupada = sim.animals.some(a => a.alive && a.isInHole && a.holeId === holeId);
        if (Boolean(t.occupied) !== agoraOcupada) {
            t.occupied = agoraOcupada;
            emit("hole-updated", { id: t.id, hp: t.hp, maxHp: t.maxHp, occupied: t.occupied });
        }
    }

    function tocaMaisPerto(x, y, max) {
        let melhor = null, md = max;
        for (const t of sim.tocas) {
            const d = Math.hypot(t.x - x, t.y - y);
            if (d < md) { md = d; melhor = t; }
        }
        return melhor;
    }
    function emHorarioDeCavar() {
        // Depois de um tempo (15s) ao começar a amanhecer ou ao começar a anoitecer
        return sim.worldTime >= 15 && sim.worldTime <= 75;
    }

    function aprenderToca(a, holeId) {
        if (!holeId) return;
        if (!Array.isArray(a.knownHoles)) a.knownHoles = [];
        a.knownHoles = a.knownHoles.filter(id => sim.tocas.some(t => t.id === id));
        if (!a.knownHoles.includes(holeId)) {
            if (a.knownHoles.length >= 6) a.knownHoles.shift();
            a.knownHoles.push(holeId);
        }
    }

    function contarNaToca(holeId) {
        let n = 0;
        for (const r of sim.animals) {
            if (r.alive && r.isInHole && r.holeId === holeId) n++;
        }
        return n;
    }

    function tocaConhecidaMaisPerto(a, max) {
        if (!a.knownHoles || a.knownHoles.length === 0) return null;
        let melhor = null, md = max;
        for (const t of sim.tocas) {
            if (!a.knownHoles.includes(t.id)) continue;
            if (contarNaToca(t.id) >= 4) continue;
            const d = Math.hypot(t.x - a.x, t.y - a.y);
            if (d < md) { md = d; melhor = t; }
        }
        return melhor;
    }

    function acharLocalCavarPertoArbusto(ax, ay) {
        if (Math.random() >= 0.80 || sim.arbustos.length === 0) return null;
        let candidatos = [];
        for (let i = 0; i < sim.arbustos.length; i++) {
            const b = sim.arbustos[i];
            const d = Math.hypot(b.x - ax, b.y - ay);
            if (d < 460 && !tocaMaisPerto(b.x, b.y, 320)) {
                candidatos.push(b);
                if (candidatos.length >= 8) break;
            }
        }
        if (candidatos.length === 0) return null;
        const arb = candidatos[Math.floor(Math.random() * candidatos.length)];
        for (let t = 0; t < 6; t++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = (arb.r || 40) + 22;
            const tx = Math.max(80, Math.min(MAP - 80, arb.x + Math.cos(ang) * dist));
            const ty = Math.max(80, Math.min(MAP - 80, arb.y + Math.sin(ang) * dist));
            if (isInRiver(tx, ty) || inMountain(tx, ty, 60)) continue;
            const obs = gridNearby(sim.obsGrid, tx, ty).some(o =>
                !sim.destroyedResources[o.mapIdx] && Math.hypot(tx - o.x, ty - o.y) < o.r + 18
            );
            if (!obs) return { x: Math.round(tx), y: Math.round(ty) };
        }
        return null;
    }

    function criarNovaTocaEm(a) {
        if (sim.tocas.length >= 95 || tocaMaisPerto(a.x, a.y, 300)) return null;
        const toca = {
            id: "t_" + (sim.nextEntityId++),
            x: Math.round(a.x),
            y: Math.round(a.y),
            r: 18,
            hp: 800,
            maxHp: 800,
            age: 0,
            occupied: false
        };
        sim.tocas.push(toca);
        aprenderToca(a, toca.id);
        emit("hole-added", { ...toca });
        return toca;
    }
    function acharLocalNinho(x, y) {
        for (let t = 0; t < 16; t++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = t === 0 ? 0 : 40 + t * 25;
            const nx = Math.max(100, Math.min(MAP - 100, x + Math.cos(ang) * dist));
            const ny = Math.max(100, Math.min(MAP - 100, y + Math.sin(ang) * dist));
            if (isInRiver(nx, ny) || inMountain(nx, ny, 50)) continue;
            if (sim.nests.some(n => Math.hypot(n.x - nx, n.y - ny) < 180)) continue;
            return { x: Math.round(nx), y: Math.round(ny) };
        }
        return null;
    }
    function alertarZumbisDoMato(origem) {
        sim.zombies.forEach(o => {
            if (!o.active) return;
            if (Math.hypot(o.x - origem.x, o.y - origem.y) <= 450) o.bushIgnora = false;
        });
    }

    function matarEntidade(kind, ent, killerId = null) {
        emit("entity-killed", { kind, id: ent.id, killerId, x: ent.x, y: ent.y });
    }

    function soltarPresaDaOnca(j) {
        if (j.pinPid != null) { acoesOnca.soltarJogador(j.pinPid, j.angle); j.pinPid = null; }
    }

    // O que a IA da onça (onca.js) pode fazer no mundo
    const acoesOnca = {
        danoJogador(id, dano, ang) {
        emit("take-damage", { targetId: id, damage: dano, knockAngle: ang, fromJaguar: true });
        },
        prenderJogador(id, j, ms) {
            const p = sim.players[id];
            if (p) p.pinnedBy = j.id;
            emit("player-pinned", { targetId: id, jaguarId: j.id, ms });
        },
        soltarJogador(id, ang) {
            const p = sim.players[id];
            if (p) p.pinnedBy = null;
            emit("player-released", { targetId: id, knockAngle: ang });
        },
        danoCoelho(a, dano) {
            a.hp -= dano;
            if (a.hp <= 0) { a.hp = 0; a.alive = false; matarEntidade("animal", a); }
        },
        matarCoelho(a) {
            if (!a.alive) return;
            a.hp = 0; a.alive = false;
            matarEntidade("animal", a);
        },
        danoZumbi(z, dano) {
            z.hp -= dano;
            if (z.hp <= 0) {
                z.hp = 0; z.active = false;
                if (z.type === "bomber" && !z.exploded) explodirZumbi(z, Date.now());
                matarEntidade("zombie", z);
            }
        }
    };

    for (let i = 0; i < 40; i++) criarCoelho();
    for (let i = 0; i < 260; i++) criarPassaro();
    for (let i = 0; i < 120; i++) criarPeixe();
    for (let i = 0; i < 14; i++) criarOnca();

    sim.resetCycle = () => {
        sim.worldTime = 0;
        sim.isDay = true;
        sim.dayCount = 1;
        sim.isBloodMoon = false;
        sim.bloodMoonTimer = 0;
        sim.currentMoonId = null;
        sim.zombieSpawnTimer = 0;
        sim.zombies = [];
    };

    sim.tickSecond = (now = Date.now()) => {
        for (const [idx, info] of Object.entries(sim.destroyedResources)) {
            if (now >= info.respawnAt) {
                delete sim.destroyedResources[idx];
                emit("resource-respawned", { mapIdx: Number(idx) });
            }
        }

        const harvestBonus = (!sim.isDay && sim.currentMoonId === "harvest") ? 1000 : 0;
        for (const [idx, info] of Object.entries(sim.pickedBushes)) {
            if (harvestBonus && info.respawnAt) info.respawnAt -= harvestBonus;
            if (now >= info.respawnAt) {
                delete sim.pickedBushes[idx];
                emit("bush-respawned", { bushIdx: Number(idx) });
            }
        }
        // 🕳️ Vida útil da toca: perde vida progressivamente até desmoronar
        for (let i = sim.tocas.length - 1; i >= 0; i--) {
            const t = sim.tocas[i];
            t.age = (t.age || 0) + 1;
            const desgaste = 2 + Math.min(6, Math.floor(t.age / 45));
            t.hp = (t.hp ?? 800) - desgaste;

            if (t.hp <= 0) {
                for (const a of sim.animals) {
                    if (a.alive && a.isInHole && a.holeId === t.id) {
                        a.isInHole = false;
                        a.holeId = null;
                        a.holeUntil = 0;
                        a.angle = Math.random() * Math.PI * 2;
                    }
                }
                sim.tocas.splice(i, 1);
                emit("hole-destroyed", { id: t.id, x: t.x, y: t.y });
            } else if (t.age % 5 === 0) {
                emit("hole-updated", { id: t.id, hp: Math.round(t.hp), maxHp: t.maxHp || 800, occupied: Boolean(t.occupied) });
            }
        }
        const listaPlayers = Object.values(sim.players);
        if (listaPlayers.length === 0) return;
        if (!listaPlayers.some(p => !p.dead)) return;

        sim.worldTime++;
        if (sim.isDay && sim.worldTime >= DAY_DURATION) {
            sim.isDay = false;
            sim.worldTime = 0;
            sim.zombieSpawnTimer = 0;

            if (sim.dayCount >= 5 && Math.random() < BLOOD_MOON_CHANCE) {
                sim.isBloodMoon = true;
                sim.bloodMoonTimer = 0;
                sim.currentMoonId = null;
                for (let i = 0; i < 3; i++) criarZumbi("blood");
            } else {
                sim.isBloodMoon = false;
                const lua = sortearLua(sim.dayCount);
                sim.currentMoonId = lua.id;
            }

            const spawnMult = luaMod(sim.currentMoonId, "spawn");
            const qtdInvasao = Math.max(1, Math.round((sim.isBloodMoon ? 12 : 5) * spawnMult));
            spawnarZumbisEmBandos(qtdInvasao);
        } else if (!sim.isDay && sim.worldTime >= NIGHT_DURATION) {
            sim.isDay = true;
            sim.worldTime = 0;
            sim.dayCount++;
            sim.isBloodMoon = false;
            sim.currentMoonId = null;
            sim.zombieSpawnTimer = 0;
        }

        sim.weatherTimer--;
        if (sim.weatherTimer <= 0) {
            if (sim.weather === "clear") {
                sim.weather = Math.random() < 0.45 ? "cloudy" : "clear";
                sim.weatherTimer = 90 + Math.random() * 90;
            } else if (sim.weather === "cloudy") {
                if (sim.dayCount === 1) sim.weather = Math.random() < 0.5 ? "clear" : "cloudy";
                else {
                    const r = Math.random();
                    sim.weather = r < 0.35 ? "clear" : r < 0.75 ? "rain" : "storm";
                }
                sim.weatherTimer = 80 + Math.random() * 80;
            } else if (sim.weather === "rain") {
                sim.weather = Math.random() < 0.35 ? "storm" : "cloudy";
                sim.weatherTimer = 70 + Math.random() * 70;
            } else {
                sim.weather = "rain";
                sim.weatherTimer = 60 + Math.random() * 60;
            }
        }

        if (sim.weather === "storm" && now >= sim.nextLightningAt) {
            sim.nextLightningAt = now + 5000 + Math.random() * 7000;
            const vivos = listaPlayers.filter(p => !p.dead);
            if (vivos.length > 0) {
                const alvo = vivos[Math.floor(Math.random() * vivos.length)];
                const rx = Math.random() < 0.04 ? alvo.x + (Math.random() - 0.5) * 60 : alvo.x + (Math.random() - 0.5) * 900;
                const ry = Math.random() < 0.04 ? alvo.y + (Math.random() - 0.5) * 60 : alvo.y + (Math.random() - 0.5) * 700;
                emit("weather-lightning", { x: rx, y: ry });
                if (!isInRiver(rx, ry)) {
                    sim.fireZones.push({ x: rx, y: ry, r: 44, expiresAt: now + 4000 });
                }
            }
        }

        if (!sim.isDay) {
            sim.zombieSpawnTimer++;
            if (sim.isBloodMoon) {
                sim.bloodMoonTimer++;
                if (sim.bloodMoonTimer >= BLOOD_MOON_DURATION) sim.isBloodMoon = false;
            }
            if (sim.zombieSpawnTimer >= 45) {
                const spawnMult = luaMod(sim.currentMoonId, "spawn");
                const normalCount = Math.round((sim.isBloodMoon ? 12 : 4) * spawnMult);
                const bloodCount = sim.isBloodMoon ? 2 : 0;
                spawnarZumbisEmBandos(normalCount);
                for (let i = 0; i < bloodCount; i++) criarZumbi("blood");
                sim.zombieSpawnTimer = 0;
            }
        }

        for (const pl of Object.values(sim.plantations)) {
            if (pl.ready) continue;
            pl.growTimer++;
            if (pl.growTimer >= pl.growTime) {
                pl.ready = true;
                emit("plantation-ready", { id: pl.id });
            }
        }
        sim.birds = sim.birds.filter(b => b.active);
        sim.fish = sim.fish.filter(f => f.alive);
        sim.animals = sim.animals.filter(a => a.alive);
        sim.jaguars = sim.jaguars.filter(j => j.alive);

        // 🌱 1. CRESCIMENTO DOS FILHOTES
        for (const a of sim.animals) {
            if (a.isBaby && now >= a.growAt) {
                a.isBaby = false; a.r = 15; a.maxHp = 160; a.hp = 160;
            }
        }
        for (const j of sim.jaguars) {
            if (j.isBaby && now >= j.growAt) {
                j.isBaby = false; j.r = 25; j.maxHp = 750; j.hp = Math.min(750, j.hp + 510); j.speed = 4.05;
            }
        }
        for (const f of sim.fish) {
            if (f.isBaby && now >= f.growAt) {
                f.isBaby = false; f.r = 13;
            }
        }
        for (const b of sim.birds) {
            if (b.isBaby && now >= b.growAt) {
                b.isBaby = false; b.r = 10; b.maxHp = 15; b.hp = 15; b.nestId = null;
            }
        }
        // ❤️ 2. NAMORO E REPRODUÇÃO NATURAL (apenas Macho + Fêmea adultos)
        const processarNamoro = (lista, maxPop, distPerto, cooldownMs, chance, aptoFn, aoNascerFn) => {
            if (lista.length >= maxPop) return;
            for (const e of lista) {
                if (e.loveUntil > 0 && now >= e.loveUntil) {
                    const parceiro = lista.find(o => o.id === e.courtWith);
                    e.loveUntil = 0; e.courtWith = null; e.courtSec = 0;
                    e.mateCooldownAt = now + cooldownMs;
                    if (parceiro) {
                        parceiro.loveUntil = 0; parceiro.courtWith = null; parceiro.courtSec = 0;
                        parceiro.mateCooldownAt = now + cooldownMs;
                        if (e.sex !== parceiro.sex && lista.length < maxPop) {
                            const mae = e.sex === "F" ? e : parceiro;
                            const pai = e.sex === "F" ? parceiro : e;
                            aoNascerFn(mae, pai);
                        }
                    }
                }
            }
            for (let i = 0; i < lista.length; i++) {
                const a = lista[i];
                if (!aptoFn(a) || a.loveUntil > now || now < (a.mateCooldownAt || 0)) continue;
                let achou = null;
                for (let k = i + 1; k < lista.length; k++) {
                    const b = lista[k];
                    if (a.sex === b.sex || !aptoFn(b) || b.loveUntil > now || now < (b.mateCooldownAt || 0)) continue;
                    if (Math.hypot(a.x - b.x, a.y - b.y) <= distPerto) { achou = b; break; }
                }
                if (achou) {
                    if (a.courtWith === achou.id && achou.courtWith === a.id) {
                        a.courtSec = (a.courtSec || 0) + 1;
                        achou.courtSec = a.courtSec;
                        // Ficam 10s juntos: aos 7s, se houver chance, entram no namoro (coração + olhos rosados por 3s) e nasce aos 10s!
                        if (a.courtSec === 7 && Math.random() < chance) {
                            a.loveUntil = now + 3000;
                            achou.loveUntil = now + 3000;
                        } else if (a.courtSec >= 10) {
                            a.courtWith = null; achou.courtWith = null; a.courtSec = 0; achou.courtSec = 0;
                            a.mateCooldownAt = now + 20000; achou.mateCooldownAt = now + 20000;
                        }
                    } else if (!a.courtWith && !achou.courtWith) {
                        a.courtWith = achou.id; achou.courtWith = a.id;
                        a.courtSec = 1; achou.courtSec = 1;
                    }
                } else if (a.courtWith) {
                    const p = lista.find(o => o.id === a.courtWith);
                    if (!p || Math.hypot(a.x - p.x, a.y - p.y) > distPerto * 1.4) {
                        a.courtWith = null; a.courtSec = 0;
                        if (p) { p.courtWith = null; p.courtSec = 0; }
                    }
                }
            }
        };

        // Onças (10s perto -> 1 filhote)
        processarNamoro(
            sim.jaguars, MAX_JAGUARS, 180, 210000, 0.70,
            (j) => j.alive && !j.isBaby && !j.fleeing && j.mode === "wander",
            (mae, pai) => {
                criarOnca({
                    isBaby: true, x: mae.x + (Math.random() - 0.5) * 30, y: mae.y + (Math.random() - 0.5) * 30,
                    motherId: mae.id, fatherId: pai.id, now
                });
            }
        );

        // Coelhos (10s perto -> ninhada de 2 a 3 filhotes)
        processarNamoro(
            sim.animals, MAX_RABBITS, 110, 120000, 0.80,
            (a) => a.alive && !a.isBaby && !a.isInHole && !a.run && !a.crippled,
            (mae, pai) => {
                const qtd = Math.random() < 0.60 ? 2 : 3;
                const tocasPais = [...new Set([...(mae.knownHoles || []), ...(pai.knownHoles || [])])];
                for (let k = 0; k < qtd && sim.animals.length < MAX_RABBITS; k++) {
                    criarCoelho({
                        genes: herdarGenes(mae.genes, pai.genes, RACAS_COELHO),
                        isBaby: true, x: mae.x + (Math.random() - 0.5) * 28, y: mae.y + (Math.random() - 0.5) * 28,
                        motherId: mae.id, fatherId: pai.id, knownHoles: tocasPais, now
                    });
                }
            }
        );

        // Peixes (10s perto -> 1 a 2 filhotes com herança de raça/tamanho)
        processarNamoro(
            sim.fish, MAX_FISH, 110, 90000, 0.85,
            (f) => f.alive && !f.isBaby && !f.hookedBy,
            (mae, pai) => {
                let formaFilho;
                if (mae.forma === 3 && pai.forma === 3) formaFilho = 3;
                else if (mae.forma === 4 && pai.forma === 4) formaFilho = 4;
                else formaFilho = Math.random() < 0.5 ? mae.forma : pai.forma;
                const donoPele = Math.random() < 0.5 ? mae : pai;
                const qtd = Math.random() < 0.55 ? 1 : 2;
                for (let k = 0; k < qtd && sim.fish.length < MAX_FISH; k++) {
                    const genesFilho = herdarGenes(mae.genes, pai.genes, RACAS_PEIXE);
                    if ((mae.forma === 3 && pai.forma === 3) || (mae.forma === 4 && pai.forma === 4)) {
                        genesFilho.f1 = formaFilho;
                    } else {
                        formaFilho = genesFilho.f1;
                    }
                    criarPeixe({
                        isBaby: true,
                        x: Math.max(RIO_RETANGULO.x + 20, Math.min(RIO_RETANGULO.x + RIO_RETANGULO.w - 20, mae.x + (Math.random() - 0.5) * 24)),
                        y: Math.max(RIO_RETANGULO.y + 20, Math.min(RIO_RETANGULO.y + RIO_RETANGULO.h - 20, mae.y + (Math.random() - 0.5) * 24)),
                        forma: formaFilho, pele: donoPele.pele, color: genesFilho.b, genes: genesFilho,
                        motherId: mae.id, fatherId: pai.id, now
                    });
                }
            }
        );
        // 🐦 Pássaros (10s perto -> constroem Ninho com 1 a 2 ovos)
        processarNamoro(
            sim.birds, MAX_BIRDS, 140, 120000, 0.75,
            (b) => b.active && !b.isBaby,
            (mae, pai) => {
                if (sim.nests.length >= 55) return;
                const posN = acharLocalNinho(mae.x, mae.y);
                if (!posN) return;
                const ninho = {
                    motherGenes: mae.genes,
                    fatherGenes: pai.genes,
                    id: "n_" + (sim.nextEntityId++),
                    x: posN.x, y: posN.y, r: 16,
                    eggs: Math.random() < 0.60 ? 2 : 1,
                    hatched: false,
                    hatchAt: now + 50000, // 50s de incubação
                    expireAt: 0,
                    hp: 40, maxHp: 40,
                    motherId: mae.id, fatherId: pai.id
                };
                sim.nests.push(ninho);
                emit("nest-added", { ...ninho });
            }
        );

        // 🪺 Incubação dos ovos e vida útil do ninho
        for (let i = sim.nests.length - 1; i >= 0; i--) {
            const n = sim.nests[i];
            if (!n.hatched && now >= n.hatchAt) {
                n.hatched = true;
                const qtdOvos = n.eggs || 1;
                n.eggs = 0;
                n.expireAt = now + 105000; // fica de base enquanto os filhotes crescem
                for (let k = 0; k < qtdOvos && sim.birds.length < MAX_BIRDS; k++) {
                    criarPassaro({
                        genes: (n.motherGenes || n.fatherGenes) ? herdarGenes(n.motherGenes, n.fatherGenes, RACAS_PASSARO) : sortearGenes(RACAS_PASSARO),
                        isBaby: true,
                        x: n.x + (Math.random() - 0.5) * 14,
                        y: n.y + (Math.random() - 0.5) * 14,
                        nestId: n.id, motherId: n.motherId, fatherId: n.fatherId, now
                    });
                }
                emit("nest-updated", { id: n.id, eggs: 0, hatched: true, hp: n.hp, maxHp: n.maxHp });
            } else if (n.hatched && n.expireAt > 0 && now >= n.expireAt) {
                sim.nests.splice(i, 1);
                emit("nest-destroyed", { id: n.id, x: n.x, y: n.y });
            }
        }
        // 🛡️ 3. PROTEÇÃO DE EMERGÊNCIA (se uma espécie chegar a 0, nascem de 1 a 5 casais conforme nº de jogadores)
        const numCasaisEmerg = Math.min(5, Math.max(1, Object.keys(sim.players).length));
        if (sim.animals.length === 0) {
            for (let c = 0; c < numCasaisEmerg; c++) {
                const pos = acharSpawnLivre();
                criarCoelho({ x: pos.x - 20, y: pos.y, sex: "M", now });
                criarCoelho({ x: pos.x + 20, y: pos.y, sex: "F", now });
            }
        }
        if (sim.jaguars.length === 0) {
            for (let c = 0; c < numCasaisEmerg; c++) {
                const pos = acharSpawnLivre();
                criarOnca({ x: pos.x - 30, y: pos.y, sex: "M", now });
                criarOnca({ x: pos.x + 30, y: pos.y, sex: "F", now });
            }
        }
        if (sim.fish.length === 0) {
            const R = RIO_RETANGULO;
            for (let c = 0; c < numCasaisEmerg; c++) {
                const fx = R.x + 60 + Math.random() * (R.w - 120);
                const fy = R.y + 40 + Math.random() * (R.h - 80);
                criarPeixe({ x: fx - 18, y: fy, sex: "M", now });
                criarPeixe({ x: fx + 18, y: fy, sex: "F", now });
            }
        }
        if (sim.birds.length === 0) {
            for (let c = 0; c < numCasaisEmerg; c++) {
                const bx = 200 + Math.random() * (MAP - 400);
                const by = 200 + Math.random() * (MAP - 400);
                criarPassaro({ x: bx - 15, y: by, sex: "M", now });
                criarPassaro({ x: bx + 15, y: by, sex: "F", now });
            }
        }
        emit("world-state", {
            worldTime: sim.worldTime,
            isDay: sim.isDay,
            dayCount: sim.dayCount,
            isBloodMoon: sim.isBloodMoon,
            currentMoonId: sim.currentMoonId,
            weather: sim.weather
        });
    };

    sim.tickStep = (dt, now = Date.now()) => {
        const vivos = Object.entries(sim.players).filter(([, p]) => !p.dead);

        if (sim.fireZones.length > 0) {
            sim.fireZones = sim.fireZones.filter(fz => now < fz.expiresAt);
        }
        if (sim.toxicClouds.length > 0) {
            sim.toxicClouds = sim.toxicClouds.filter(tc => now < tc.expiresAt);
            sim.toxicClouds.forEach(tc => {
                if (now >= tc.nextTickAt) {
                    tc.nextTickAt = now + 1000;
                    vivos.forEach(([pid, p]) => {
                        if (Math.hypot(p.x - tc.x, p.y - tc.y) < tc.r + 20) {
                            emit("take-damage", { targetId: pid, damage: 3.5, fromZombie: true, fromToxic: true });
                        }
                    });
                }
            });
        }

        if (Object.keys(sim.players).length === 0) return;

        const estruturasSolidas = Object.values(sim.structures);
        const chovendo = (sim.weather === "rain" || sim.weather === "storm");
        const TWO_SCREENS = 2500;

        sim.zombies.forEach(z => {
            if (!z.active) return;

            let alvoPid = null, alvoP = null, dist = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const d2 = Math.hypot(vivos[i][1].x - z.x, vivos[i][1].y - z.y);
                if (d2 < dist) { dist = d2; alvoPid = vivos[i][0]; alvoP = vivos[i][1]; }
            }

            if (sim.isDay && vivos.length > 0 && dist > 2200) { z.active = false; z.noExplode = true; return; }
            if (z.atkCooldown > 0) z.atkCooldown -= dt;

            const inWater = isInRiver(z.x, z.y);
            const speedZ = inWater ? z.speed / 2 : z.speed;
            const isBurning = sim.isDay && !inWater;
            const sunFactor = chovendo ? 0.25 : (sim.weather === "cloudy" ? 0.50 : 1.0);
            z.burning = Boolean(isBurning || z.burnTimer > 0);

            let ignoraPeloMato = false;
            if (alvoP && alvoP.hidden && !alvoP.inCabin) {
                const chaveMato = alvoPid + ":" + (alvoP.bushSession || 0);
                if (z.bushKey !== chaveMato) {
                    z.bushKey = chaveMato;
                    z.bushIgnora = Math.random() < 0.25;
                }
                ignoraPeloMato = z.bushIgnora && dist > 60;
            } else {
                z.bushKey = null;
                z.bushIgnora = false;
            }

            const veJogador = Boolean(alvoP && dist <= TWO_SCREENS && !(alvoP.inCabin && z.type !== "blood") && !ignoraPeloMato);
          
            let presaFera = null, presaKind = null;
            if (z.alertJaguarId && now < z.alertUntil) {
                const jj = sim.jaguars.find(j => j.alive && j.id === z.alertJaguarId);
                if (jj && Math.hypot(jj.x - z.x, jj.y - z.y) < 1200) { presaFera = jj; presaKind = "jaguar"; }
            } else if (z.alertJaguarId) {
                z.alertJaguarId = null;
            }

            if (!presaFera && z.isMad) {
                let melhorD = 600;
                for (const j of sim.jaguars) {
                    if (!j.alive) continue;
                    const dj = Math.hypot(j.x - z.x, j.y - z.y);
                    if (dj < melhorD) { melhorD = dj; presaFera = j; presaKind = "jaguar"; }
                }
                for (const a of sim.animals) {
                    if (!a.alive || a.isInHole || isInRiver(a.x, a.y)) continue;
                    const da = Math.hypot(a.x - z.x, a.y - z.y);
                    if (da < melhorD) { melhorD = da; presaFera = a; presaKind = "animal"; }
                }
            }
            if (z.isLeader) {
                z.leadTargetPid = veJogador ? alvoPid : null;
            }
            // Se um Líder próximo estiver comandando um ataque, zumbis próximos convergem no mesmo alvo
            let liderAlvoPid = null, liderAlvoP = null;
            if (!z.isLeader && !z.isMad && !z.alertJaguarId) {
                for (let li = 0; li < sim.zombies.length; li++) {
                    const ld = sim.zombies[li];
                    if (!ld.active || !ld.isLeader || !ld.leadTargetPid) continue;
                    if (Math.hypot(ld.x - z.x, ld.y - z.y) <= 380) {
                        const pAlvo = sim.players[ld.leadTargetPid];
                        if (pAlvo && !pAlvo.dead && !pAlvo.inCabin) {
                            liderAlvoPid = ld.leadTargetPid;
                            liderAlvoP = pAlvo;
                        }
                        break;
                    }
                }
            }
            let alvoX = z.x, alvoY = z.y;
            let perseguindoCoelho = null;
            let vagando = false;

            if (isBurning && alvoP) {
                z.hp -= 0.8 * sunFactor * dt;
                if (z.hp <= 0) { z.active = false; z.noExplode = true; return; }
                alvoX = alvoP.x; alvoY = alvoP.y;
                z.angle = (z.rainBehavior === "flee" || !chovendo)
                    ? Math.atan2(z.y - alvoP.y, z.x - alvoP.x)
                    : Math.atan2(alvoY - z.y, alvoX - z.x);
            } else if (presaFera) {
                alvoX = presaFera.x; alvoY = presaFera.y;
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            } else if (veJogador || liderAlvoP) {
                const alvoEfetivo = liderAlvoP || alvoP;
                const distEfetivo = liderAlvoP ? Math.hypot(alvoEfetivo.x - z.x, alvoEfetivo.y - z.y) : dist;
                alvoX = alvoEfetivo.x; alvoY = alvoEfetivo.y;
                if (z.isSaboteur && distEfetivo > 110) {
                    const estPerto = estruturasSolidas.find(r =>
                        ["wall_wood", "gate_wood", "campfire", "cabin", "bed", "chest"].includes(r.type) &&
                        Math.hypot(z.x - r.x, z.y - r.y) < 350
                    );
                    if (estPerto) { alvoX = estPerto.x; alvoY = estPerto.y; }
                }
                z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
            } else {
                vagando = true;
                if (z.huntsAnimals) {
                    let melhorD = 350;
                    for (let ai = 0; ai < sim.animals.length; ai++) {
                        const a = sim.animals[ai];
                        if (!a.alive || a.isInHole || isInRiver(a.x, a.y)) continue;
                        const da = Math.hypot(a.x - z.x, a.y - z.y);
                        if (da < melhorD) { melhorD = da; perseguindoCoelho = a; }
                    }
                }
                if (perseguindoCoelho) {
                    alvoX = perseguindoCoelho.x;
                    alvoY = perseguindoCoelho.y;
                    z.angle = Math.atan2(alvoY - z.y, alvoX - z.x);
                } else {
                    if (z.wanderTimer <= 0) {
                        z.wanderAng = Math.random() * Math.PI * 2;
                        z.wanderTimer = 120 + Math.random() * 180;
                    }
                    z.wanderTimer -= dt;
                    alvoX = z.x + Math.cos(z.wanderAng) * 600;
                    alvoY = z.y + Math.sin(z.wanderAng) * 600;
                    z.angle = z.wanderAng;
                }
            }

            const distAlvo = Math.hypot(alvoX - z.x, alvoY - z.y);
            const spitterParado = (!vagando && z.type === "spitter" && distAlvo < 420 && !isBurning && spitterTemVisaoLivre(z.x, z.y, alvoX, alvoY));
            const moveMult = (vagando && !perseguindoCoelho) ? 0.55 : 1.0;

            let moveMultDash = 1.0;
            let moveAng = z.angle;
            let podeMover = !spitterParado && (isBurning || vagando || distAlvo > z.r + 16);
            if (!vagando && !isBurning && z.type === "runner" && z.mutation === "blue_dash" && alvoP) {
                if (z.dashCooldown > 0) z.dashCooldown -= dt;
                if (z.dashState === "idle" && z.dashCooldown <= 0 && distAlvo >= 110 && distAlvo <= 280 && !alvoP.inCabin) {
                    z.dashState = "charging";
                    z.dashTimer = 30;
                    z.dashAngle = Math.atan2(alvoY - z.y, alvoX - z.x);
                    podeMover = false;
                } else if (z.dashState === "charging") {
                    podeMover = false;
                    z.angle = z.dashAngle;
                    z.dashTimer -= dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "dashing";
                        z.dashTimer = 22;
                    }
                } else if (z.dashState === "dashing") {
                    podeMover = true;
                    moveMultDash = 2.3;
                    moveAng = z.dashAngle;
                    z.angle = z.dashAngle;
                    z.dashTimer -= dt;
                    if (z.dashTimer <= 0) {
                        z.dashState = "idle";
                        z.dashCooldown = 180;
                    }
                }
            }
            if (podeMover) {
                z.x += Math.cos(moveAng) * speedZ * moveMult * moveMultDash * dt;
                z.y += Math.sin(moveAng) * speedZ * moveMult * moveMultDash * dt;
            }
            if (z.attackProgress > 0) z.attackProgress = Math.max(0, z.attackProgress - 0.05 * dt);

            if (spitterParado) {
                if (z.spitTimer > 0) z.spitTimer -= dt;
                else {
                    const pertoFogoRaio = sim.fireZones.some(fz => Math.hypot(z.x - fz.x, z.y - fz.y) < fz.r + 45);
                    emit("zombie-spit", {
                        x: z.x, y: z.y,
                        vx: Math.cos(z.angle) * 8.5,
                        vy: Math.sin(z.angle) * 8.5,
                        damage: pertoFogoRaio ? 20 : 12,
                        isFire: pertoFogoRaio,
                        isRadioactive: z.mutation === "radioactive"
                    });
                    z.attackProgress = 1.0;
                    z.spitTimer = 110 + Math.random() * 60;
                }
            }

            if (perseguindoCoelho && perseguindoCoelho.alive &&
                Math.hypot(perseguindoCoelho.x - z.x, perseguindoCoelho.y - z.y) < z.r + perseguindoCoelho.r + 6 &&
                z.atkCooldown <= 0) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                perseguindoCoelho.hp -= 25;
                if (perseguindoCoelho.hp <= 0) {
                    perseguindoCoelho.alive = false;
                    emit("entity-killed", { kind: "animal", id: perseguindoCoelho.id, killerId: null, x: perseguindoCoelho.x, y: perseguindoCoelho.y });
                }
            }

            if (presaFera && z.atkCooldown <= 0 &&
                Math.hypot(presaFera.x - z.x, presaFera.y - z.y) < z.r + presaFera.r + 6) {
                z.attackProgress = 1.0;
                z.atkCooldown = 60;
                if (presaKind === "jaguar") {
                    alertarZumbisContraOnca(z, presaFera, now);
                    danoNaOnca(presaFera, z.type === "blood" ? 18 : 10, { kind: "zombie", ref: z }, now);
                } else {
                    presaFera.hp -= 25;
                    if (presaFera.hp <= 0) {
                        presaFera.alive = false;
                        emit("entity-killed", { kind: "animal", id: presaFera.id, killerId: null, x: presaFera.x, y: presaFera.y });
                    }
                }
            }

            empurrarDeObstaculos(z, z.r);

            for (const t of sim.tocas) {
                if (!t.occupied) continue;
                const dxt = z.x - t.x, dyt = z.y - t.y;
                const dtoc = Math.hypot(dxt, dyt);
                const minT = z.r + t.r;
                if (dtoc < minT && dtoc > 0) {
                    const angT = Math.atan2(dyt, dxt);
                    z.x += Math.cos(angT) * (minT - dtoc);
                    z.y += Math.sin(angT) * (minT - dtoc);
                }
            }
            for (const res of estruturasSolidas) {
                if (!sim.structures[res.id]) continue;
                if (["base_marker", "cabin", "bed", "loot_bag"].includes(res.type)) {
                    if ((res.type === "cabin" || res.type === "bed") && z.isSaboteur && z.atkCooldown <= 0 &&
                        Math.hypot(z.x - res.x, z.y - res.y) < (res.r || 30) + z.r) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        res.hp -= (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (res.hp <= 0) {
                            delete sim.structures[res.id];
                            emit("structure-destroyed", { id: res.id });
                        } else {
                            emit("structure-damaged", { id: res.id, hp: res.hp });
                        }
                    }
                    continue;
                }
                const dx = z.x - res.x, dy = z.y - res.y;
                const d = Math.hypot(dx, dy);
                const minD = z.r + (res.r || 24);
                if (d < minD && d > 0) {
                    const ang = Math.atan2(dy, dx);
                    z.x += Math.cos(ang) * (minD - d);
                    z.y += Math.sin(ang) * (minD - d);
                    if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type) && z.atkCooldown <= 0) {
                        z.attackProgress = 1.0; z.atkCooldown = 55;
                        let danoEst = (z.type === "blood" ? 18 : z.type === "brute" ? 22 : z.type === "runner" ? 5 : 9);
                        if (z.mutation === "purple_titan") danoEst = Math.round(danoEst * 1.4);
                        res.hp -= danoEst;                        
                        if (res.type === "campfire") z.burnTimer = 60;
                        if (res.hp <= 0) {
                            delete sim.structures[res.id];
                            emit("structure-destroyed", { id: res.id });
                        } else {
                            emit("structure-damaged", { id: res.id, hp: res.hp });
                        }
                    }
                }
            }

            if (z.burnTimer > 0) {
                if (inWater) {
                    z.burnTimer = 0;
                } else {
                    z.burnTimer -= (chovendo ? 2.5 : 1.0) * dt;
                    z.hp -= 0.40 * dt;
                    if (z.hp <= 0) { z.active = false; z.noExplode = true; return; }
                }
            }

            if (z.type === "bomber" && !isBurning && alvoP) {
                if (z.fuse < 0 && dist < 80 && !alvoP.inCabin) z.fuse = 55;
                if (z.fuse >= 0) {
                    z.fuse -= dt;
                    if (z.fuse <= 0) { z.hp = 0; z.active = false; }
                }
            }

            if (alvoP && z.type !== "bomber" && !(alvoP.inCabin && z.type !== "blood") && dist < 24 + z.r && z.atkCooldown <= 0) {
                z.attackProgress = 1.0;
                z.atkCooldown = (z.type === "brute") ? 80 : 60;
                let dmg = (z.type === "blood") ? 12 : (z.type === "brute") ? 16 : (z.type === "runner") ? 3.5 : 5;
                if (z.mutation === "purple_titan") dmg = Math.round(dmg * 1.15);

                const payloadDano = { targetId: alvoPid, damage: dmg, fromZombie: true, zombieType: z.type };
                if (z.type === "normal" && z.mutation === "radioactive") {
                    payloadDano.isRadioactive = true;
                }
                if (z.type === "brute" && z.mutation === "purple_titan") {
                    payloadDano.knockAngle = z.angle;
                    payloadDano.knockForce = 11;
                    payloadDano.fromPurpleBrute = true;
                }
                emit("take-damage", payloadDano);
                if (alvoP.hidden && !alvoP.inCabin) alertarZumbisDoMato(z);
            }

            if (z.x <= z.r || z.x >= MAP - z.r || z.y <= z.r || z.y >= MAP - z.r) {
                z.x = Math.max(z.r, Math.min(MAP - z.r, z.x));
                z.y = Math.max(z.r, Math.min(MAP - z.r, z.y));
                z.wanderAng = Math.atan2(MAP / 2 - z.y, MAP / 2 - z.x);
            }
        });

        resolverColisoesGrupo(sim.zombies, (z) => z.active, (z) => z.r, 0.5);

        let houveExplosao = true;
        while (houveExplosao) {
            houveExplosao = false;
            sim.zombies.forEach(z => {
                if (!z.active && z.type === "bomber" && !z.exploded && !z.noExplode) {
                    explodirZumbi(z, now);
                    houveExplosao = true;
                }
            });
        }
        sim.zombies = sim.zombies.filter(z => z.active);

        const playersEnv = vivos.map(([id, p]) => ({
            id, x: p.x, y: p.y, r: 20, hidden: p.hidden, inCabin: p.inCabin,
            exhausted: p.exhausted, stamina: p.stamina, maxStamina: p.maxStamina, hp: p.hp, dead: false
        }));
        const envOnca = { now, dt, emRio: isInRiver, players: playersEnv, rabbits: sim.animals, jaguars: sim.jaguars, acoes: acoesOnca };

        sim.jaguars.forEach(j => {
            if (!j.alive) return;
            atualizarOnca(j, envOnca);

            // efeitos sonoros: só avisa quando o modo muda ou ela ataca
            if (j._pm !== j.mode) {
                if (j.mode === "crouch") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "agachar" });
                else if (j.mode === "pounce") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "pulo" });
                else if (j.mode === "pin") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "mordida" });
                else if (j.mode === "serious") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "rugido" });
                j._pm = j.mode;
            }
            if (j.atk > (j._pa || 0) && j.mode !== "pounce") emit("jaguar-event", { id: j.id, x: j.x, y: j.y, ev: "mordida" });
            j._pa = j.atk;

            if (j.mode !== "pin") {
                const angObsJ = empurrarDeObstaculos(j, j.r);
                if (angObsJ !== null && (j.mode === "wander" || j.mode === "flee")) {
                    j.angle = angObsJ + (Math.random() - 0.5) * 0.8;
                    j.timer = Math.max(j.timer, 1.0);
                }
                for (const res of estruturasSolidas) {
                    if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type)) {
                        const dx = j.x - res.x, dy = j.y - res.y;
                        const d = Math.hypot(dx, dy);
                        const minD = j.r + (res.r || 24);
                        if (d < minD && d > 0) {
                            const ang = Math.atan2(dy, dx);
                            j.x += Math.cos(ang) * (minD - d);
                            j.y += Math.sin(ang) * (minD - d);
                            if (j.mode === "wander" || j.mode === "flee") j.angle = ang + (Math.random() - 0.5);
                        }
                    }
                }
                for (const t of sim.tocas) {
                    if (!t.occupied) continue;
                    const dx = j.x - t.x, dy = j.y - t.y;
                    const d = Math.hypot(dx, dy);
                    const minD = j.r + t.r;
                    if (d < minD && d > 0) {
                        const ang = Math.atan2(dy, dx);
                        j.x += Math.cos(ang) * (minD - d);
                        j.y += Math.sin(ang) * (minD - d);
                        if (j.mode === "wander" || j.mode === "flee") j.angle = ang + (Math.random() - 0.5);
                    }
                }
            }

            if (j.x <= j.r || j.x >= MAP - j.r || j.y <= j.r || j.y >= MAP - j.r) {
                j.x = Math.max(j.r, Math.min(MAP - j.r, j.x));
                j.y = Math.max(j.r, Math.min(MAP - j.r, j.y));
                if (j.mode === "wander" || j.mode === "flee") j.angle = Math.atan2(MAP / 2 - j.y, MAP / 2 - j.x);
            }
        });
        resolverColisoesGrupo(sim.jaguars, (j) => j.alive, (j) => j.r, 0.5);
        for (let i = 0; i < sim.jaguars.length; i++) {
            const j1 = sim.jaguars[i];
            if (!j1.alive) continue;
            for (let ai = 0; ai < sim.animals.length; ai++) {
                const a = sim.animals[ai];
                if (!a.alive || a.isInHole) continue;
                const d = Math.hypot(a.x - j1.x, a.y - j1.y);
                if (d < a.r + j1.r && d > 0) {
                    const ang = Math.atan2(a.y - j1.y, a.x - j1.x);
                    const ov = (a.r + j1.r - d) * 0.5;
                    j1.x -= Math.cos(ang) * ov; j1.y -= Math.sin(ang) * ov;
                    a.x += Math.cos(ang) * ov; a.y += Math.sin(ang) * ov;
                }
            }
            for (let zi = 0; zi < sim.zombies.length; zi++) {
                const zb = sim.zombies[zi];
                if (!zb.active) continue;
                const dxz = zb.x - j1.x, dyz = zb.y - j1.y;
                const minZ = j1.r + zb.r;
                if (Math.abs(dxz) >= minZ || Math.abs(dyz) >= minZ) continue;
                const dz = Math.hypot(dxz, dyz);
                if (dz >= minZ) continue;
                const angZ = dz > 0 ? Math.atan2(dyz, dxz) : Math.random() * Math.PI * 2;
                const ovZ = (minZ - dz) * 0.5;
                j1.x -= Math.cos(angZ) * ovZ; j1.y -= Math.sin(angZ) * ovZ;
                zb.x += Math.cos(angZ) * ovZ; zb.y += Math.sin(angZ) * ovZ;
                const emCombateComZumbi =
                    j1.mode === "serious" &&
                    j1.provoker && j1.provoker.kind === "zombie" &&
                    (j1.provoker.ref === zb || zb.alertJaguarId === j1.id);

                if (emCombateComZumbi && (j1.zBiteCooldown || 0) <= 0) {
                    j1.zBiteCooldown = 45;
                    j1.atk = 1;
                    j1.paw *= -1;
                    zb.hp -= 25;
                    alertarZumbisContraOnca(zb, j1, now);
                    if (zb.hp <= 0) {
                        zb.hp = 0;
                        zb.active = false;
                        if (zb.type === "bomber" && !zb.exploded) explodirZumbi(zb, now);
                        emit("entity-killed", { kind: "zombie", id: zb.id, killerId: null, x: zb.x, y: zb.y });
                    }
                }
            }
        }

        sim.animals.forEach(a => {
            if (!a.alive) return;

            // na toca: sai de dia, quando não há perigo por perto
            if (a.isInHole) {
                a.run = false;
                a.digging = false;
                a.digTarget = null;
                const toca = sim.tocas.find(t => t.id === a.holeId);
                if (!toca) {
                    a.isInHole = false;
                    a.holeId = null;
                } else if (sim.isDay && now >= a.holeUntil) {
                    const perigo = vivos.some(([, p]) => Math.hypot(p.x - a.x, p.y - a.y) < 400) ||
                        sim.jaguars.some(j => j.alive && (j.mode === "crouch" || j.mode === "pounce" || j.mode === "finish") &&
                            Math.hypot(j.x - a.x, j.y - a.y) < 300) ||
                        sim.zombies.some(z => z.active && Math.hypot(z.x - a.x, z.y - a.y) < 260);
                    if (!perigo) {
                        const oldId = a.holeId;
                        a.isInHole = false;
                        a.holeId = null;
                        a.stamina = 100;
                        a.isExhausted = false;
                        atualizarOcupacaoToca(oldId);
                    }
                }
                return;
            }

            // 🕳️ Se esbarrar numa toca desconhecida pelo caminho, guarda na memória!
            for (let ti = 0; ti < sim.tocas.length; ti++) {
                const tc = sim.tocas[ti];
                if (Math.hypot(tc.x - a.x, tc.y - a.y) < (tc.r || 18) + a.r + 16) {
                    aprenderToca(a, tc.id);
                }
            }

            // quem está ameaçando este coelho? (Jogador, Onça e Zumbis)
            const gA = a.genes || {};
            const velMult = gA.sz && gA.sz < 0.98 ? 1.07 : 1.0;
            const raioMedo = (gA.f1 === 2) ? 245 : 300; // Lop (orelha caída) é um pouco mais calmo

            let amea = null, distAm = Infinity;
            for (let i = 0; i < vivos.length; i++) {
                const p = vivos[i][1];
                const d2 = Math.hypot(p.x - a.x, p.y - a.y);
                if (d2 < raioMedo && d2 < distAm) { distAm = d2; amea = p; }
            }
            for (const j of sim.jaguars) {
                if (!j.alive) continue;
                const d2 = Math.hypot(j.x - a.x, j.y - a.y);
                const lim = (j.mode === "pounce" || j.mode === "finish") ? 260 : 200;
                if (d2 < lim && d2 < distAm) { distAm = d2; amea = j; }
            }
            const conheceAlguma = Boolean(tocaConhecidaMaisPerto(a, 550));
            for (const z of sim.zombies) {
                if (!z.active) continue;
                const d2 = Math.hypot(z.x - a.x, z.y - a.y);
                const limZ = (z.isMad || z.huntsAnimals) ? 260 : (conheceAlguma ? 230 : 155);
                if (d2 < limZ && d2 < distAm) { distAm = d2; amea = z; }
            }

            if ((a.alertUntil || 0) > now && !amea) {
                amea = { x: a.x - Math.cos(a.alertAngle || 0) * 120, y: a.y - Math.sin(a.alertAngle || 0) * 120 };
                distAm = 120;
            }
            const estavaCorrendo = Boolean(a.run);
            const fugindo = Boolean(amea) && !a.crippled;
            let spd = 2.4;
            let alvoToca = null;
            a.run = false;
            if (a.evadeTimer > 0) a.evadeTimer -= dt;
            if (fugindo) {
                a.digging = false;
                a.digTimer = 0;
                a.digTarget = null;
                a.bushTarget = null;
                a.grazeUntil = 0;
            }

            // 🕳️ IA de escavação: só inicia no amanhecer/anoitecer e na maioria das vezes perto de arbustos
            if (!a.isBaby && !fugindo && !a.crippled && !isInRiver(a.x, a.y) && !inMountain(a.x, a.y, 60)) {
                if (a.digging) {
                    a.digTimer -= dt;
                    if (a.digTimer <= 0) {
                        a.digging = false;
                        a.digCooldown = 1800 + Math.random() * 1800;
                        criarNovaTocaEm(a);
                    }
                    return;
                }
                if (emHorarioDeCavar()) {
                    if (a.digTarget) {
                        a.digTargetTimer -= dt;
                        const dtarg = Math.hypot(a.digTarget.x - a.x, a.digTarget.y - a.y);
                        if (dtarg < 18) {
                            a.digTarget = null;
                            a.digging = true;
                            a.digTimer = 180 + Math.random() * 60;
                            a.digCooldown = 1800;
                            return;
                        } else if (a.digTargetTimer <= 0) {
                            a.digTarget = null;
                            a.digCooldown = 300;
                        }
                    } else if (a.digCooldown > 0) {
                        a.digCooldown -= dt;
                    } else if (sim.tocas.length < 95 && !tocaMaisPerto(a.x, a.y, 350) && Math.random() < 0.015 * dt) {
                        const localArbusto = acharLocalCavarPertoArbusto(a.x, a.y);
                        if (localArbusto) {
                            a.digTarget = localArbusto;
                            a.digTargetTimer = 320;
                        } else {
                            a.digging = true;
                            a.digTimer = 180 + Math.random() * 60;
                            a.digCooldown = 1800;
                            return;
                        }
                    }
                } else {
                    a.digTarget = null;
                    if (a.digCooldown > 0) a.digCooldown -= dt;
                }
            }

            const podeUsarToca = now >= (a.burrowBanUntil || 0);

            if (a.crippled) {
                spd = 0.35;
                a.timer -= dt / 60;
                if (a.timer <= 0) { a.angle = Math.random() * Math.PI * 2; a.timer = 2 + Math.random() * 3; }
            } else if (fugindo) {
                const toca = podeUsarToca ? tocaConhecidaMaisPerto(a, 550) : null;
                if (toca) {
                    alvoToca = toca;
                    a.angle = (a.evadeTimer > 0) ? a.evadeAngle : Math.atan2(toca.y - a.y, toca.x - a.x);
                } else if (a.evadeTimer > 0) {
                    a.angle = a.evadeAngle;
                } else {
                    const zig = distAm < 150 ? Math.sin(now * 0.0085 + (a._zig || (a._zig = Math.random() * 6))) * 0.55 : 0;
                    a.angle = Math.atan2(a.y - amea.y, a.x - amea.x) + zig;
                }
                if (a.stamina > 0 && !a.isExhausted) {
                    spd = 6.0 * velMult;
                    a.run = true;
                    if (!estavaCorrendo) {
                        for (let ri = 0; ri < sim.animals.length; ri++) {
                            const o = sim.animals[ri];
                            if (o === a || !o.alive || o.isInHole || o.crippled) continue;
                            if (Math.abs(o.x - a.x) < 175 && Math.abs(o.y - a.y) < 175 && Math.hypot(o.x - a.x, o.y - a.y) < 175) {
                                o.alertUntil = now + 1800;
                                o.alertAngle = a.angle;
                            }
                        }
                    }
                    a.stamina -= 1.05 * dt;
                    if (a.stamina <= 0) { a.stamina = 0; a.isExhausted = true; }
                } else {
                    spd = 1.8;
                    a.stamina = Math.min(100, a.stamina + 0.3 * dt);
                    if (a.stamina >= 50) a.isExhausted = false;
                }
            } else if (a.digTarget) {
                spd = 2.6;
                a.angle = Math.atan2(a.digTarget.y - a.y, a.digTarget.x - a.x);
            } else {
                a.stamina = Math.min(100, a.stamina + 0.45 * dt);
                if (a.stamina >= 50) a.isExhausted = false;
                const casa = (!sim.isDay && podeUsarToca) ? tocaConhecidaMaisPerto(a, 3500) : null;
                if (casa) {
                    alvoToca = casa;
                    a.angle = (a.evadeTimer > 0) ? a.evadeAngle : Math.atan2(casa.y - a.y, casa.x - a.x);
                } else if (a.isBaby) {
                    const pai = sim.animals.find(p => p.alive && (p.id === a.motherId || p.id === a.fatherId));
                    if (pai) {
                        if (pai.isInHole && pai.holeId) {
                            aprenderToca(a, pai.holeId);
                            const tPai = sim.tocas.find(t => t.id === pai.holeId);
                            if (tPai) { alvoToca = tPai; a.angle = Math.atan2(tPai.y - a.y, tPai.x - a.x); }
                        } else if (Math.hypot(pai.x - a.x, pai.y - a.y) > 42) {
                            a.angle = Math.atan2(pai.y - a.y, pai.x - a.x);
                            spd = Math.min(4.2, Math.hypot(pai.x - a.x, pai.y - a.y) > 120 ? 4.2 : 2.6);
                        } else {
                            spd = 0.6;
                        }
                    } else {
                        a.timer -= dt / 60;
                        if (a.timer <= 0) { a.angle = Math.random() * Math.PI * 2; a.timer = 3 + Math.random() * 4; }
                    }
                } else {
                    if ((a.grazeUntil || 0) > now) {
                        spd = 0;
                    } else if (!a.bushTarget && Math.random() < 0.008 * dt && sim.arbustos.length > 0) {
                        for (let k = 0; k < 6; k++) {
                            const arb = sim.arbustos[Math.floor(Math.random() * sim.arbustos.length)];
                            const da = Math.hypot(arb.x - a.x, arb.y - a.y);
                            if (da > 55 && da < 360) { a.bushTarget = arb; a.bushTargetUntil = now + 5000; break; }
                        }
                    }
                    if ((a.grazeUntil || 0) <= now) {
                        if (a.bushTarget) {
                            const db = Math.hypot(a.bushTarget.x - a.x, a.bushTarget.y - a.y);
                            if (now > a.bushTargetUntil || db < (a.bushTarget.r || 40) + 16) {
                                if (db < (a.bushTarget.r || 40) + 22) a.grazeUntil = now + 2200 + Math.random() * 2000;
                                a.bushTarget = null;
                            } else {
                                a.angle = Math.atan2(a.bushTarget.y - a.y, a.bushTarget.x - a.x);
                                spd = 2.1;
                            }
                        } else {
                            a.timer -= dt / 60;
                            if (a.timer <= 0) {
                                a.angle = Math.random() * Math.PI * 2;
                                a.timer = 3 + Math.random() * 4;
                            }
                        }
                    }
                }
            }

            if (alvoToca && Math.hypot(alvoToca.x - a.x, alvoToca.y - a.y) < 16 + spd * dt && contarNaToca(alvoToca.id) < 4) {
                a.isInHole = true;
                a.holeId = alvoToca.id;
                aprenderToca(a, alvoToca.id);
                a.digging = false;
                a.digTarget = null;
                a.bushTarget = null;
                a.x = alvoToca.x; a.y = alvoToca.y;
                a.holeUntil = fugindo ? now + 6000 + Math.random() * 6000 : 0;
                a.run = false;
                atualizarOcupacaoToca(alvoToca.id);
                return;
            }

            if (isInRiver(a.x, a.y)) spd /= 2;
            a.x += Math.cos(a.angle) * spd * dt;
            a.y += Math.sin(a.angle) * spd * dt;

            let angCol = empurrarDeObstaculos(a, a.r + 2);
            for (const res of estruturasSolidas) {
                if (["wall_wood", "gate_wood", "campfire", "chest"].includes(res.type)) {
                    const d = Math.hypot(a.x - res.x, a.y - res.y);
                    const minD = a.r + (res.r || 24);
                    if (d < minD && d > 0) {
                        const ang = Math.atan2(a.y - res.y, a.x - res.x);
                        a.x += Math.cos(ang) * (minD - d);
                        a.y += Math.sin(ang) * (minD - d);
                        angCol = ang;
                    }
                }
            }

            if (angCol !== null) {
                const rumo = alvoToca ? Math.atan2(alvoToca.y - a.y, alvoToca.x - a.x)
                    : (fugindo ? Math.atan2(a.y - amea.y, a.x - amea.x) : null);
                if (rumo !== null) {
                    const t1 = angCol + Math.PI / 2;
                    const t2 = angCol - Math.PI / 2;
                    const d1 = Math.cos(t1 - rumo);
                    const d2 = Math.cos(t2 - rumo);
                    a.evadeAngle = d1 >= d2 ? t1 : t2;
                    a.evadeTimer = 18;
                    a.angle = a.evadeAngle;
                } else {
                    a.angle = angCol + (Math.random() - 0.5) * 1.0;
                    a.timer = Math.max(a.timer, 1.0);
                }
            }

            // Não atravessar tocas ocupadas (a não ser que esteja entrando na própria toca alvo)
            for (let ti = 0; ti < sim.tocas.length; ti++) {
                const tc = sim.tocas[ti];
                if (!tc.occupied || (alvoToca && alvoToca.id === tc.id)) continue;
                const d = Math.hypot(a.x - tc.x, a.y - tc.y);
                const minD = a.r + (tc.r || 18);
                if (d < minD && d > 0) {
                    const ang = Math.atan2(a.y - tc.y, a.x - tc.x);
                    a.x += Math.cos(ang) * (minD - d);
                    a.y += Math.sin(ang) * (minD - d);
                }
            }

            // Empurrão suave se esbarrar em zumbi
            for (let zi = 0; zi < sim.zombies.length; zi++) {
                const zb = sim.zombies[zi];
                if (!zb.active) continue;
                const dx = a.x - zb.x, dy = a.y - zb.y;
                const minD = a.r + zb.r;
                if (Math.abs(dx) >= minD || Math.abs(dy) >= minD) continue;
                const d = Math.hypot(dx, dy);
                if (d < minD && d > 0) {
                    const ang = Math.atan2(dy, dx);
                    const ov = (minD - d) * 0.6;
                    a.x += Math.cos(ang) * ov; a.y += Math.sin(ang) * ov;
                }
            }

            if (a.x <= a.r || a.x >= MAP - a.r || a.y <= a.r || a.y >= MAP - a.r) {
                a.x = Math.max(a.r, Math.min(MAP - a.r, a.x));
                a.y = Math.max(a.r, Math.min(MAP - a.r, a.y));
                a.angle = Math.atan2(MAP / 2 - a.y, MAP / 2 - a.x);
                a.evadeTimer = 0;
            }
        });
        resolverColisoesGrupo(sim.animals, (a) => a.alive && !a.isInHole, (a) => a.r, 0.5);
       // 🐦 PÁSSAROS (bando, decolagem em cadeia, pouso fora da água, defesa de ninho e colisões)
     const dtS = 0.016 * dt;
     for (const b of sim.birds) {
         if (!b.active) continue;
         let dP = Infinity, pP = null;
         for (let i = 0; i < vivos.length; i++) {
             const p = vivos[i][1];
             const d2 = Math.hypot(p.x - b.x, p.y - b.y);
             if (d2 < dP) { dP = d2; pP = p; }
         }

         if (b.isBaby) {
             const ninho = sim.nests.find(n => n.id === b.nestId);
             const pai = sim.birds.find(o => o.active && (o.id === b.motherId || o.id === b.fatherId));
             const ancora = ninho || pai;
             if (ancora) {
                    const da = Math.hypot(ancora.x - b.x, ancora.y - b.y);
                    if (b.resting) {
                        b.speed = 0;
                        b.restTimer += dtS;
                        if (dP < 150 || da > 40 || b.restTimer >= 1.8 || isInRiver(b.x, b.y)) {
                            b.resting = false; b.restTimer = 0;
                        }
                    } else if (da > 55) {
                        b.angle = Math.atan2(ancora.y - b.y, ancora.x - b.x);
                        b.speed = 1.6;
                    } else if (dP < 150) {
                        b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
                        b.speed = 1.9;
                    } else {
                        b.timer -= dtS;
                        if (b.timer <= 0) { b.angle = Math.random() * Math.PI * 2; b.timer = 1.5 + Math.random() * 2.5; }
                        b.speed = da > 22 ? 0.7 : 0.3;
                        if (da < 16 && !isInRiver(b.x, b.y) && Math.random() < 0.006 * dt) {
                            b.resting = true; b.restTimer = 0;
                        }
                    }
                    if (!b.resting) {
                        b.x += Math.cos(b.angle) * b.speed * dt;
                        b.y += Math.sin(b.angle) * b.speed * dt;
                    }
                    continue;
                }
         }

         const meuNinho = !b.isBaby ? sim.nests.find(n => !n.hatched && (n.motherId === b.id || n.fatherId === b.id)) : null;

         if (dP < 1000) {
             if (b.resting) {
                 b.speed = 0;
                 b.restTimer += dtS;
                 // Assusta com jogador, zumbi, onça ou coelho colando nele
                 const susto = dP < 230 ||
                     sim.zombies.some(z => z.active && Math.abs(z.x - b.x) < 95 && Math.hypot(z.x - b.x, z.y - b.y) < 95) ||
                     sim.jaguars.some(j => j.alive && Math.abs(j.x - b.x) < 120 && Math.hypot(j.x - b.x, j.y - b.y) < 120);
                 if (susto || b.restTimer >= 2.6 || isInRiver(b.x, b.y)) {
                     b.resting = false; b.restTimer = 0; b.stamina = 8 + Math.random() * 4;
                     if (susto && pP && dP < 230) {
                         b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
                         // Alarme em cadeia: acorda outros pássaros descansando perto
                         for (let k = 0; k < sim.birds.length; k++) {
                             const o = sim.birds[k];
                             if (o !== b && o.active && o.resting && Math.abs(o.x - b.x) < 140 && Math.hypot(o.x - b.x, o.y - b.y) < 140) {
                                 o.resting = false; o.restTimer = 0; o.stamina = 7;
                                 o.angle = b.angle + (Math.random() - 0.5) * 0.5;
                             }
                         }
                     }
                 } else {
                     empurrarDeObstaculos(b, b.r);
                 }
             } else {
                 const intrusoNinho = meuNinho && pP && Math.hypot(pP.x - meuNinho.x, pP.y - meuNinho.y) < 110;
                 if (intrusoNinho && dP > 36) {
                     // Rasante circular tentando distrair quem chega perto dos ovos
                     const angN = Math.atan2(pP.y - b.y, pP.x - b.x);
                     b.angle = angN + 0.55;
                     b.speed = b.maxSpeed * 2.3;
                 } else if (dP < 230) {
                     b.angle = Math.atan2(b.y - pP.y, b.x - pP.x);
                     b.speed = b.maxSpeed * 3;
                     b.stamina -= dtS;
                 } else if (meuNinho && Math.hypot(meuNinho.x - b.x, meuNinho.y - b.y) > 120) {
                     b.angle = Math.atan2(meuNinho.y - b.y, meuNinho.x - b.x);
                     b.speed = b.maxSpeed * 0.9;
                 } else {
                     b.speed = b.maxSpeed * 0.58;
                     b.timer -= dtS;
                     if (b.timer <= 0) { b.angle = Math.random() * Math.PI * 2; b.timer = 3 + Math.random() * 5; }
                     if (b.stamina < 8) b.stamina += dtS * 0.1;
                 }
                 b.x += Math.cos(b.angle) * b.speed * dt;
                 b.y += Math.sin(b.angle) * b.speed * dt;
                 b.stamina -= 0.005 * dt;
                 if (b.stamina <= 0 && !isInRiver(b.x, b.y) && !inMountain(b.x, b.y, 10)) b.resting = true;
             }
         } else if (meuNinho && Math.hypot(meuNinho.x - b.x, meuNinho.y - b.y) > 120) {
             b.angle = Math.atan2(meuNinho.y - b.y, meuNinho.x - b.x);
             b.x += Math.cos(b.angle) * (b.maxSpeed * 0.8 * dt);
             b.y += Math.sin(b.angle) * (b.maxSpeed * 0.8 * dt);
         } else {
             b.x += Math.cos(b.angle) * (b.maxSpeed * 0.5 * dt);
             b.y += Math.sin(b.angle) * (b.maxSpeed * 0.5 * dt);
         }
         let borda = false;
         if (b.x <= 50) { b.x = 50; borda = true; }
         if (b.x >= MAP - 50) { b.x = MAP - 50; borda = true; }
         if (b.y <= 50) { b.y = 50; borda = true; }
         if (b.y >= MAP - 50) { b.y = MAP - 50; borda = true; }
         if (borda) {
             b.angle = Math.atan2(MAP / 2 - b.y, MAP / 2 - b.x) + (Math.random() - 0.5) * 0.5;
             b.timer = 3 + Math.random() * 5;
         }
     }

     // Separação entre pássaros + alinhamento de bando no voo (via Sweep-and-Prune)
     resolverColisoesGrupo(
         sim.birds, (b) => b.active, (b) => b.r + 3, 0.35,
         (b1, b2) => Boolean(b1.resting) === Boolean(b2.resting),
         (b1, b2) => {
             if (!b1.resting && !b2.resting && !b1.isBaby && !b2.isBaby) {
                 // Bando alinha levemente a direção de voo
                 let diff = b1.angle - b2.angle;
                 while (diff < -Math.PI) diff += Math.PI * 2;
                 while (diff > Math.PI) diff -= Math.PI * 2;
                 b2.angle += diff * 0.08;
                 b1.angle -= diff * 0.08;
             }
         }
     );

        // 🐟 PEIXES (predadores raros, inteligência na pesca, rio+lago circular e colisões)
     for (const f of sim.fish) {
         if (!f.alive) continue;
         if (f.biteCooldown > 0) f.biteCooldown -= dt;
         const iq = f.iq ?? (f.genes?.iq ?? 0.5);

         let dP = Infinity, pP = null, pPid = null;
         for (let i = 0; i < vivos.length; i++) {
             const p = vivos[i][1];
             const d2 = Math.hypot(p.x - f.x, p.y - f.y);
             if (d2 < dP) { dP = d2; pP = p; pPid = vivos[i][0]; }
         }

         if (dP <= 1050) {
             if (f.hookedBy) {
                 const dono = sim.players[f.hookedBy];
                 if (dono && dono.hook && !dono.dead) {
                     f.x = dono.hook.x; f.y = dono.hook.y; f.angle += (0.20 + iq * 0.18) * dt;
                 } else {
                     f.hookedBy = null;
                 }
             }
             if (!f.hookedBy) {
                 if (f.isBoosting && now > f.boostUntil) f.isBoosting = false;
                 const virar = (alvoAng, taxa = 0.1) => {
                     let diff = alvoAng - f.angle;
                     while (diff < -Math.PI) diff += Math.PI * 2;
                     while (diff > Math.PI) diff -= Math.PI * 2;
                     f.angle += diff * Math.min(1, taxa * dt);
                 };

                 let cacandoJogador = false;

                 // 1) Peixe predador raro (Piranha / Traíra) ataca jogador dentro da água!
                 if (f.aggro && !f.isBaby && pP && isInRiver(pP.x, pP.y) && dP < 310) {
                     cacandoJogador = true;
                     const angP = Math.atan2(pP.y - f.y, pP.x - f.x);
                     virar(angP, 0.16);
                     if (dP < 180 && !f.isBoosting && f.biteCooldown <= 0 && now - f.lastBoost > 1800) {
                         f.isBoosting = true;
                         f.boostUntil = now + 550;
                         f.lastBoost = now;
                     }
                     if (dP < f.r + 22 && f.biteCooldown <= 0) {
                         f.biteCooldown = 110; // ~1.8s entre mordidas
                         f.isBoosting = false;
                         const dano = (f.genes?.sz || 1) > 1.05 ? 7 : 4;
                         emit("take-damage", { targetId: pPid, damage: dano, knockAngle: angP, knockForce: 5, fromFish: true });
                         f.angle = angP + Math.PI + (Math.random() - 0.5) * 0.8;
                     }
                 }

                 // 2) Filhotes seguem os pais
                 if (!cacandoJogador && f.isBaby && dP >= 200) {
                     const paiP = sim.fish.find(o => o.alive && (o.id === f.motherId || o.id === f.fatherId));
                     if (paiP && Math.hypot(paiP.x - f.x, paiP.y - f.y) > 40) {
                         virar(Math.atan2(paiP.y - f.y, paiP.x - f.x));
                     }
                 }

                 // 3) Reação ao anzol baseada na inteligência (iq)
                 let inspecionando = false;
                 if (!cacandoJogador && !f.isBaby && now >= f.refuseUntil) {
                     for (const [pid, p] of vivos) {
                         if (!p.hook || p.fishOn) continue;
                         const dA = Math.hypot(f.x - p.hook.x, f.y - p.hook.y);
                         const raioDet = 240 - iq * 75; // burros veem de longe; espertos só perto
                         if (dA >= raioDet) continue;

                         const angIsca = Math.atan2(p.hook.y - f.y, p.hook.x - f.x);
                         if (iq >= 0.55) {
                             // Peixe esperto: rodeia e desconfia antes de morder!
                             const dJogadorAnzol = Math.hypot(p.x - p.hook.x, p.y - p.hook.y);
                             const chanceRecusa = (dJogadorAnzol < 95 ? 0.018 : 0.008) * iq * dt;
                             if (Math.random() < chanceRecusa) {
                                 f.refuseUntil = now + 9000;
                                 f.isBoosting = true; f.boostUntil = now + 700;
                                 f.angle = angIsca + Math.PI;
                                 f.inspectTimer = 0;
                                 break;
                             }
                             if (dA < 65 && f.inspectTimer < 55 * iq) {
                                 f.inspectTimer += dt;
                                 virar(angIsca + Math.PI * 0.42, 0.14); // circula a isca
                                 inspecionando = true;
                                 break;
                             }
                         } else {
                             // Peixe burro: quase nunca recusa e vai direto!
                             if (Math.random() < 0.0012 * dt) {
                                 f.refuseUntil = now + 4000; f.angle += Math.PI; break;
                             }
                         }

                         virar(angIsca, iq < 0.4 ? 0.15 : 0.10);
                         if (dA < 16) {
                             f.hookedBy = pid;
                             f.inspectTimer = 0;
                             p.fishOn = f.id;
                             emit("fish-bite", { targetId: pid, fishId: f.id, iq, aggro: f.aggro ? 1 : 0 });
                         }
                         break;
                     }
                 }

                 // 4) Fuga do jogador dentro ou na beira da água (espertos fogem antes e com turbo)
                 const raioFuga = 110 + iq * 125;
                 if (!cacandoJogador && !inspecionando && pP && dP < raioFuga) {
                     const angFuga = Math.atan2(f.y - pP.y, f.x - pP.x);
                     virar(angFuga, 0.14);
                     if (iq > 0.6 && !f.isBoosting && now - f.lastBoost > 3000) {
                         f.isBoosting = true; f.boostUntil = now + 500; f.lastBoost = now;
                     }
                 }

                 // Colisão leve: empurra o peixe para longe de jogadores na água
                 if (pP && dP < f.r + 20 && dP > 0) {
                     const angEmp = Math.atan2(f.y - pP.y, f.x - pP.x);
                     const ov = (f.r + 20 - dP) * 0.65;
                     f.x += Math.cos(angEmp) * ov;
                     f.y += Math.sin(angEmp) * ov;
                 }

                 const velBase = inspecionando ? 1.8 : (dP < raioFuga ? (2.5 + iq * 1.8) : 1.25);
                 const v = f.isBoosting ? 8.5 : (cacandoJogador ? 4.2 : velBase);
                 f.x += Math.cos(f.angle) * v * dt;
                 f.y += Math.sin(f.angle) * v * dt;
             }
         } else {
             f.x += Math.cos(f.angle) * 1.2 * dt;
             f.y += Math.sin(f.angle) * 1.2 * dt;
         }
         manterPeixeNaAgua(f, true);
     }

     // Colisão suave entre peixes (via Sweep-and-Prune, mantendo todos dentro da água)
     resolverColisoesGrupo(sim.fish, (f) => f.alive && !f.hookedBy, (f) => f.r + 2, 0.4, null, (f1, f2) => {
         manterPeixeNaAgua(f1, false);
         manterPeixeNaAgua(f2, false);
     });
    };

    sim.hitEntity = (kind, id, damage, killerId = null, now = Date.now()) => {
        if (kind === "hole") {
            if (!(damage > 0)) return false;
            const idx = sim.tocas.findIndex(t => t.id === id);
            if (idx === -1) return false;
            const toca = sim.tocas[idx];
            toca.hp = (toca.hp ?? 800) - damage;

            // Expulsa qualquer coelho que esteja escondido nesta toca
            const p = killerId ? sim.players[killerId] : null;
            for (const a of sim.animals) {
                if (a.alive && a.isInHole && a.holeId === toca.id) {
                    a.isInHole = false;
                    a.holeId = null;
                    a.holeUntil = 0;
                    a.burrowBanUntil = now + 8000;
                    a.stamina = Math.max(a.stamina, 60);
                    a.isExhausted = false;
                    const ang = p ? Math.atan2(a.y - p.y, a.x - p.x) : Math.random() * Math.PI * 2;
                    a.angle = ang;
                    a.x = toca.x + Math.cos(ang) * (toca.r + a.r + 6);
                    a.y = toca.y + Math.sin(ang) * (toca.r + a.r + 6);
                }
            }
            toca.occupied = false;

            if (toca.hp <= 0) {
                sim.tocas.splice(idx, 1);
                emit("hole-destroyed", { id: toca.id, x: toca.x, y: toca.y });
            } else {
                emit("hole-updated", { id: toca.id, hp: Math.round(toca.hp), maxHp: toca.maxHp || 800, occupied: false });
            }
            return true;
        }
        if (kind === "nest") {
            if (!(damage > 0)) return false;
            const idx = sim.nests.findIndex(n => n.id === id);
            if (idx === -1) return false;
            const nest = sim.nests[idx];
            nest.hp = (nest.hp ?? 40) - damage;
            if (nest.hp <= 0) {
                sim.nests.splice(idx, 1);
                emit("nest-destroyed", { id: nest.id, x: nest.x, y: nest.y });
            } else {
                emit("nest-updated", { id: nest.id, eggs: nest.eggs, hatched: nest.hatched, hp: Math.round(nest.hp), maxHp: nest.maxHp || 40 });
            }
            return true;
        }
        const list = kind === "zombie" ? sim.zombies : kind === "jaguar" ? sim.jaguars
            : kind === "bird" ? sim.birds : kind === "animal" ? sim.animals : null;
        if (!list || !(damage > 0)) return false;
        const ativo = (kind === "zombie" || kind === "bird") ? (e => e.active) : (e => e.alive);
        const ent = list.find(e => e.id === id && ativo(e));
        if (!ent) return false;
        if (kind === "animal" && ent.isInHole) return false;

        ent.hp -= damage;
        if (kind === "jaguar") {
            verificarPanicoOnca(ent);
            if (killerId && sim.players[killerId]) {
                if (ent.hp > 0) provocarOnca(ent, { kind: "player", id: killerId }, now);
                if (ent.isBaby) {
                    const mae = sim.jaguars.find(p => p.alive && !p.isBaby && p.id === ent.motherId)
                             || sim.jaguars.find(p => p.alive && !p.isBaby && p.id === ent.fatherId);
                    if (mae) provocarOnca(mae, { kind: "player", id: killerId }, now);
                }
            }
        }
        if (kind === "bird" && ent.hp > 0) {
            ent.resting = false;
            ent.stamina = 5;
            const p = killerId ? sim.players[killerId] : null;
            if (p) ent.angle = Math.atan2(ent.y - p.y, ent.x - p.x);
            return true;
        }
        if (ent.hp <= 0) {
            ent.hp = 0;
            if (kind === "zombie" || kind === "bird") ent.active = false;
            else ent.alive = false;
            if (kind === "jaguar") soltarPresaDaOnca(ent);

            if (kind === "zombie" && ent.type === "bomber" && !ent.exploded) {
                explodirZumbi(ent, now);
            }
            emit("entity-killed", { kind, id, killerId, x: ent.x, y: ent.y, isBaby: Boolean(ent.isBaby) });
        }
        return true;
    };

    // 🌱 PLANTAÇÕES (enxada)
    const plantacaoPublica = (pl) => ({ id: pl.id, x: pl.x, y: pl.y, r: pl.r, fruitId: pl.fruitId, growTimer: pl.growTimer, growTime: pl.growTime, ready: pl.ready });

    sim.plantSeed = (pid, d) => {
        const p = sim.players[pid];
        const recusar = () => { if (d && d.fruitId) emit("plant-rejected", { targetId: pid, fruitId: d.fruitId }); return false; };
        if (!p || p.dead || !d) return false;
        const x = Number(d.x), y = Number(d.y);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !FRUTAS_SEMENTE.includes(d.fruitId)) return recusar();
        if (Math.hypot(p.x - x, p.y - y) > 320 || x < 0 || y < 0 || x > MAP || y > MAP) return recusar();
        if (isInRiver(x, y)) return recusar();
        for (const o of gridNearby(sim.obsGrid, x, y)) {
            if (sim.destroyedResources[o.mapIdx]) continue;
            if (Math.hypot(x - o.x, y - o.y) < o.r + 15) return recusar();
        }
        for (const b of sim.arbustos) if (Math.hypot(x - b.x, y - b.y) < b.r + 15) return recusar();
        for (const st of Object.values(sim.structures)) {
            if (["base_marker", "cabin", "bed", "loot_bag"].includes(st.type)) continue;
            if (Math.hypot(x - st.x, y - st.y) < (st.r || 20) + 15) return recusar();
        }
        let minhas = 0;
        for (const pl of Object.values(sim.plantations)) {
            if (Math.hypot(x - pl.x, y - pl.y) < 30) return recusar();
            if (pl.ownerId === pid) minhas++;
        }
        if (minhas >= 40) return recusar();
        const id = "p_" + (sim.nextEntityId++);
        const pl = { id, x, y, r: 16, fruitId: d.fruitId, growTimer: 0, growTime: 90, ready: false, ownerId: pid };
        sim.plantations[id] = pl;
        emit("plantation-added", plantacaoPublica(pl));
        return true;
    };

    sim.harvestPlantation = (pid, id) => {
        const p = sim.players[pid];
        const pl = sim.plantations[id];
        if (!p || p.dead || !pl || !pl.ready) return false;
        if (Math.hypot(p.x - pl.x, p.y - pl.y) > 160) return false;
        delete sim.plantations[id];
        emit("plantation-removed", { id, harvesterId: pid, fruitId: pl.fruitId, x: pl.x, y: pl.y });
        return true;
    };

    // 🛏️ Renascer na cama: zumbis e onças por perto são afastados (agora vale nos dois modos)
    sim.respawnAtBed = (pid, bedId) => {
        const bed = sim.structures[bedId];
        const p = sim.players[pid];
        if (!bed || bed.type !== "bed" || !p) return false;
        if (bed.ownerId && bed.ownerId !== pid) return false;
        for (const z of sim.zombies) {
            if (z.active && Math.hypot(z.x - bed.x, z.y - bed.y) < 350) { z.active = false; z.noExplode = true; }
        }
        for (const j of sim.jaguars) {
            if (!j.alive || Math.hypot(j.x - bed.x, j.y - bed.y) >= 350) continue;
            soltarPresaDaOnca(j);
            const ang = Math.atan2(j.y - bed.y, j.x - bed.x);
            j.x = Math.max(60, Math.min(MAP - 60, bed.x + Math.cos(ang) * 600));
            j.y = Math.max(60, Math.min(MAP - 60, bed.y + Math.sin(ang) * 600));
            j.mode = "wander"; j.seriousUntil = 0; j.provoker = null; j.chasePid = null; j.estado = "vadiando";
        }
        p.dead = false;
        p.pinnedBy = null;
        return true;
    };

    // 🐆 o jogador se debate quando a onça o prende
    sim.struggle = (pid, now = Date.now()) => {
        if (now - (sim.lastStruggleAt[pid] || 0) < 100) return false;
        sim.lastStruggleAt[pid] = now;
        for (const j of sim.jaguars) {
            if (j.alive && j.mode === "pin" && j.pinPid === pid) { aliviarPin(j, 220); return true; }
        }
        return false;
    };

    // 🎣 PESCA: o servidor decide qual peixe morde; o minigame continua no cliente
    sim.fishCaught = (pid) => {
        const p = sim.players[pid];
        if (!p) return false;
        let f = sim.fish.find(q => q.alive && q.hookedBy === pid);
        if (!f && p.hook) {
            let md = 400;
            for (const q of sim.fish) {
                if (!q.alive) continue;
                const d = Math.hypot(q.x - p.hook.x, q.y - p.hook.y);
                if (d < md) { md = d; f = q; }
            }
        }
        p.fishOn = null;
        if (!f) return false;
        f.alive = false; f.hookedBy = null;
        emit("entity-killed", { kind: "fish", id: f.id, killerId: pid, x: f.x, y: f.y });
        return true;
    };

    sim.fishReleased = (pid, now = Date.now()) => {
        const p = sim.players[pid];
        if (p) p.fishOn = null;
        for (const f of sim.fish) {
            if (f.alive && f.hookedBy === pid) {
                f.hookedBy = null;
                f.isBoosting = true; f.boostUntil = now + 1500; f.lastBoost = now; f.refuseUntil = now + 8000;
                f.angle = Math.random() * Math.PI * 2;
            }
        }
    };

    // Despachante único dos eventos que o jogador envia (servidor e singleplayer usam o MESMO caminho)
    sim.clientEvent = (pid, ev, data, now = Date.now()) => {
        switch (ev) {
            case "plant-seed": return sim.plantSeed(pid, data);
            case "harvest-plantation": return sim.harvestPlantation(pid, data && data.id);
            case "respawn-bed": return sim.respawnAtBed(pid, data && data.bedId);
            case "struggle": return sim.struggle(pid, now);
            case "fish-caught": return sim.fishCaught(pid);
            case "fish-released": return sim.fishReleased(pid, now);
            default: return false;
        }
    };
    sim.CLIENT_EVENTS = ["plant-seed", "harvest-plantation", "respawn-bed", "struggle", "fish-caught", "fish-released"];

    sim.placeStructure = (obj) => {
        if (!obj || !obj.id || !obj.type) return null;
        sim.structures[obj.id] = { ...obj };
        return sim.structures[obj.id];
    };

    sim.damageStructure = (id, hp) => {
        if (sim.structures[id]) sim.structures[id].hp = hp;
    };

    sim.destroyStructure = (id) => {
        delete sim.structures[id];
    };

    sim.destroyResource = (mapIdx, type, now = Date.now()) => {
        if (mapIdx === undefined) return;
        const tempoMs = type === "gold" ? 180000 : (type === "iron" ? 150000 : 120000);
        sim.destroyedResources[mapIdx] = { respawnAt: now + tempoMs, type };
    };

    sim.pickBush = (bushIdx, now = Date.now()) => {
        if (bushIdx === undefined) return;
        sim.pickedBushes[bushIdx] = { respawnAt: now + 120000 };
    };

    sim.getEntitiesSnapshot = () => {
        const agoraSnap = Date.now();
        return {
            zombies: sim.zombies.filter(z => z.active).map(z => ({
                id: z.id, x: Math.round(z.x), y: Math.round(z.y), r: z.r,
                hp: Math.round(z.hp), maxHp: z.maxHp, angle: Number(z.angle.toFixed(2)),
                type: z.type, clothesVariant: z.clothesVariant,
                attackProgress: Number(z.attackProgress.toFixed(2)), fuse: z.fuse,
                burning: Boolean(z.burning),
                isMad: Boolean(z.isMad),
                mutation: z.mutation || null,
                ld: Boolean(z.isLeader),
                dashState: z.dashState || "idle"
            })),
            jaguars: sim.jaguars.filter(j => j.alive).map(j => ({
                id: j.id, x: Math.round(j.x), y: Math.round(j.y), r: j.r,
                hp: Math.round(j.hp), maxHp: j.maxHp, angle: Number(j.angle.toFixed(2)),
                fleeing: Boolean(j.fleeing),
                estado: j.estado, isDashing: j.isDashing,
                mode: j.mode, atk: Number((j.atk || 0).toFixed(2)), paw: j.paw, lp: Number((j.lp || 0).toFixed(2)),
                cp: j.chasingPlayerId || null,
                bb: j.isBaby ? 1 : 0,
                lv: (j.loveUntil > agoraSnap) ? 1 : 0
            })),
            animals: sim.animals.filter(a => a.alive).map(a => ({
                id: a.id, x: Math.round(a.x), y: Math.round(a.y), r: a.r,
                hp: Math.round(a.hp), maxHp: a.maxHp, angle: Number(a.angle.toFixed(2)),
                h: a.isInHole ? 1 : 0, cr: a.crippled ? 1 : 0, run: a.run ? 1 : 0, dig: a.digging ? 1 : 0,
                gn: a.genes || null,
                bb: a.isBaby ? 1 : 0,
                lv: (a.loveUntil > agoraSnap) ? 1 : 0
            }))
        };
    };

    // Pássaros e peixes só vão para quem está perto (rede leve)
    sim.getWildlifeFor = (p, raio = 1300) => {
        const px = p ? p.x : 0, py = p ? p.y : 0;
        const agoraSnap = Date.now();
        const perto = (e) => Math.abs(e.x - px) < raio && Math.abs(e.y - py) < raio;
        return {
            birds: sim.birds.filter(b => b.active && perto(b)).map(b => ({
                id: b.id, x: Math.round(b.x), y: Math.round(b.y), a: Number(b.angle.toFixed(2)),
                rs: b.resting ? 1 : 0, sp: Number(b.speed.toFixed(2)), ms: Number(b.maxSpeed.toFixed(2)), hp: b.hp,
                gn: b.genes || null,
                bb: b.isBaby ? 1 : 0, lv: (b.loveUntil > agoraSnap) ? 1 : 0
            })),
            fish: sim.fish.filter(f => f.alive && perto(f)).map(f => ({
                id: f.id, x: Math.round(f.x), y: Math.round(f.y), a: Number(f.angle.toFixed(2)),
                b: f.isBoosting ? 1 : 0, p: f.hookedBy ? 1 : 0, c: f.color, pl: f.pele, fm: f.forma || 0,
                gn: f.genes || null, ag: f.aggro ? 1 : 0,
                bb: f.isBaby ? 1 : 0, lv: (f.loveUntil > agoraSnap) ? 1 : 0
            }))

        };
    };

    // Dados estáticos/lentos que o cliente precisa ao entrar
    sim.getWorldExtras = () => ({
        tocas: sim.tocas,
        nests: sim.nests.map(n => ({ id: n.id, x: n.x, y: n.y, r: n.r || 16, eggs: n.eggs, hatched: n.hatched, hp: n.hp, maxHp: n.maxHp })),
        plantations: Object.values(sim.plantations).map(plantacaoPublica)
    });

    return sim;
}