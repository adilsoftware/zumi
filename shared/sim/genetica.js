// 🧬 GENÉTICA E RAÇAS (Coelhos, Pássaros e Peixes) — extraído de worldSim.js
// 🧬 RAÇAS PURAS & GENÉTICA HÍBRIDA (Coelhos, Pássaros e Peixes)
// b = cor principal, s = cor secundária/marcas, pt = padrão, f1/f2 = traços físicos, ey = olho, sz = porte
export const RACAS_COELHO = [
    { b: "#9c7a65", s: "#dfc8b4", pt: 0, f1: 0, f2: 0, ey: "#1c1c1c", sz: 1.00 }, // Selvagem
    { b: "#f7f9fb", s: "#dce3ea", pt: 0, f1: 1, f2: 1, ey: "#e53935", sz: 1.02 }, // Branco Neve (Albino)
    { b: "#26282e", s: "#454a57", pt: 0, f1: 1, f2: 0, ey: "#ffb300", sz: 1.01 }, // Negro Ônix
    { b: "#f5efe6", s: "#5c3d2e", pt: 2, f1: 0, f2: 2, ey: "#3e2723", sz: 0.98 }, // Malhado Holandês
    { b: "#d69454", s: "#f6deb9", pt: 3, f1: 2, f2: 1, ey: "#4e342e", sz: 1.05 }, // Lop Caramelo (Orelha Caída)
    { b: "#7c8b99", s: "#cbd5df", pt: 1, f1: 3, f2: 0, ey: "#1e88e5", sz: 0.94 }  // Chinchila Cinza-Azul
];

export const RACAS_PASSARO = [
    { b: "#ffd54f", s: "#f5a623", pt: 1, f1: 0, f2: 0, ey: "#111111", sz: 1.00 }, // Canário
    { b: "#d93829", s: "#8e1c14", pt: 2, f1: 1, f2: 1, ey: "#111111", sz: 1.05 }, // Cardeal com Topete
    { b: "#2979ff", s: "#bbdefb", pt: 1, f1: 1, f2: 2, ey: "#111111", sz: 1.08 }, // Arara-Azul Cauda Longa
    { b: "#232730", s: "#4b5466", pt: 0, f1: 0, f2: 1, ey: "#ffb300", sz: 1.12 }, // Corvo / Melro
   { b: "#1abc9c", s: "#00e5ff", pt: 3, f1: 3, f2: 2, ey: "#111111", sz: 0.68 }, // Beija-Flor Esmeralda (bem pequeno)
    { b: "#2d3138", s: "#ffb300", pt: 1, f1: 2, f2: 0, ey: "#29b6f6", sz: 1.14 }  // Tucaninho Dourado
];

export const RACAS_PEIXE = [
    { b: "#ff6f00", s: "#ffffff", pt: 1, f1: 0, f2: 0, ey: "#000000", sz: 1.00, iq: 0.22, ag: 0 }, // Palhaço Coral (fácil)
    { b: "#1e88e5", s: "#00e5ff", pt: 3, f1: 4, f2: 1, ey: "#000000", sz: 0.94, iq: 0.18, ag: 0 }, // Neon Azul (bem fácil)
    { b: "#f5f5f5", s: "#e53935", pt: 2, f1: 2, f2: 3, ey: "#111111", sz: 1.08, iq: 0.30, ag: 0 }, // Carpa Koi (fácil)
    { b: "#f1c40f", s: "#263238", pt: 1, f1: 3, f2: 1, ey: "#b71c1c", sz: 1.14, iq: 0.78, ag: 0 }, // Tucunaré (esperto)
    { b: "#388e3c", s: "#aed581", pt: 4, f1: 1, f2: 0, ey: "#ffeb3b", sz: 1.06, iq: 0.72, ag: 0 }, // Enguia-Lúcio (esperto)
    { b: "#8e24aa", s: "#ce93d8", pt: 0, f1: 0, f2: 2, ey: "#111111", sz: 1.02, iq: 0.52, ag: 0 }, // Beta Véu (médio)
    { b: "#ffe082", s: "#37474f", pt: 1, f1: 2, f2: 2, ey: "#000000", sz: 0.96, iq: 0.66, ag: 0 }, // Peixe-Anjo (esperto)
    { b: "#b71c1c", s: "#ff8a65", pt: 4, f1: 0, f2: 1, ey: "#ffeb3b", sz: 0.95, iq: 0.64, ag: 1 }, // Piranha Rubra (predador menor)
    { b: "#37474f", s: "#76ff03", pt: 3, f1: 3, f2: 0, ey: "#ff5252", sz: 1.15, iq: 0.88, ag: 1 }  // Traíra Abissal (predador raro e muito esperto)
];

export function hexParaRgb(hex) {
    if (typeof hex !== "string" || !hex.startsWith("#")) return [140, 140, 140];
    const h = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
    const n = parseInt(h.slice(1), 16);
    return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [140, 140, 140];
}

export function rgbParaHex(r, g, b) {
    const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return `#${h(r)}${h(g)}${h(b)}`;
}

export function misturarCorHex(c1, c2, t, mutar = false) {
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

export function distCor(c1, c2) {
    const [r1, g1, b1] = hexParaRgb(c1), [r2, g2, b2] = hexParaRgb(c2);
    return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

export function sortearGenes(racas) {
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

export function herdarGenes(gM, gP, racas) {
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
