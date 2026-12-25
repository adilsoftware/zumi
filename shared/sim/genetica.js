// 🧬 GENÉTICA E RAÇAS (Coelhos, Pássaros e Peixes) — extraído de worldSim.js
// 🧬 RAÇAS PURAS & GENÉTICA HÍBRIDA (Coelhos, Pássaros e Peixes)
// b = cor principal, s = cor secundária/marcas, pt = padrão, f1/f2 = traços físicos, ey = olho, sz = porte
export const RACAS_COELHO = [
    { b: "#9c7a65", s: "#dfc8b4", pt: 0, f1: 0, f2: 0, ey: "#1c1c1c", sz: 1.00, sp: 1.00, dm: 1.00 }, // Selvagem
    { b: "#f7f9fb", s: "#dce3ea", pt: 0, f1: 1, f2: 1, ey: "#e53935", sz: 1.02, sp: 1.02, dm: 0.96 }, // Branco Neve (Albino)
    { b: "#26282e", s: "#454a57", pt: 0, f1: 1, f2: 0, ey: "#ffb300", sz: 1.01, sp: 1.05, dm: 1.10 }, // Negro Onix
    { b: "#f5efe6", s: "#5c3d2e", pt: 2, f1: 0, f2: 2, ey: "#3e2723", sz: 0.98, sp: 1.03, dm: 0.98 }, // Malhado Holandes
    { b: "#d69454", s: "#f6deb9", pt: 3, f1: 2, f2: 1, ey: "#4e342e", sz: 1.06, sp: 0.94, dm: 1.02 }, // Lop Caramelo
    { b: "#7c8b99", s: "#cbd5df", pt: 1, f1: 3, f2: 0, ey: "#1e88e5", sz: 0.94, sp: 1.08, dm: 0.94 }, // Chinchila Cinza-Azul
    { b: "#c65a28", s: "#f7dec0", pt: 1, f1: 1, f2: 2, ey: "#3e2723", sz: 0.96, sp: 1.12, dm: 1.04 }, // Ruivo Raposa (veloz)
    { b: "#e3b448", s: "#fff4d2", pt: 5, f1: 0, f2: 1, ey: "#5d4037", sz: 1.08, sp: 0.98, dm: 1.06 }, // Rex Dourado
    { b: "#f2e7d5", s: "#c2a88a", pt: 4, f1: 4, f2: 1, ey: "#8e24aa", sz: 1.10, sp: 0.91, dm: 0.95 }, // Angora Creme (peludo)
    { b: "#546e7a", s: "#eceff1", pt: 6, f1: 0, f2: 0, ey: "#29b6f6", sz: 0.99, sp: 1.06, dm: 1.01 }, // Blue Merle
    { b: "#d9b99b", s: "#3d2817", pt: 2, f1: 2, f2: 2, ey: "#1c1c1c", sz: 1.03, sp: 0.97, dm: 1.05 }, // Arlequim Canela
    { b: "#b08b63", s: "#f5ebd6", pt: 5, f1: 1, f2: 0, ey: "#ffb300", sz: 0.90, sp: 1.18, dm: 0.92 }  // Lebre-do-Campo (super rapida)
];

export const RACAS_PASSARO = [
    { b: "#ffd54f", s: "#f5a623", pt: 1, f1: 0, f2: 0, ey: "#111111", sz: 1.00, sp: 1.02, dm: 0.95 }, // Canario
    { b: "#d93829", s: "#8e1c14", pt: 2, f1: 1, f2: 1, ey: "#111111", sz: 1.05, sp: 1.00, dm: 1.02 }, // Cardeal com Topete
    { b: "#2979ff", s: "#bbdefb", pt: 1, f1: 1, f2: 2, ey: "#111111", sz: 1.08, sp: 1.06, dm: 1.06 }, // Arara-Azul
    { b: "#232730", s: "#4b5466", pt: 0, f1: 0, f2: 1, ey: "#ffb300", sz: 1.12, sp: 0.96, dm: 1.08 }, // Corvo / Melro
    { b: "#1abc9c", s: "#00e5ff", pt: 3, f1: 3, f2: 2, ey: "#111111", sz: 0.68, sp: 1.24, dm: 0.72 }, // Beija-Flor Esmeralda
    { b: "#2d3138", s: "#ffb300", pt: 1, f1: 2, f2: 0, ey: "#29b6f6", sz: 1.14, sp: 0.92, dm: 1.04 }, // Tucaninho Dourado
    { b: "#e53935", s: "#ffd54f", pt: 4, f1: 1, f2: 3, ey: "#111111", sz: 1.12, sp: 1.04, dm: 1.10 }, // Arara-Vermelha Real
    { b: "#8d6e63", s: "#ffeb3b", pt: 5, f1: 0, f2: 0, ey: "#111111", sz: 1.00, sp: 1.08, dm: 1.00 }, // Bem-te-vi
    { b: "#795548", s: "#e67e22", pt: 1, f1: 0, f2: 1, ey: "#111111", sz: 1.03, sp: 1.02, dm: 0.98 }, // Sabia Laranjeira
    { b: "#607d8b", s: "#eceff1", pt: 6, f1: 4, f2: 2, ey: "#ffd54f", sz: 1.18, sp: 1.18, dm: 1.18 }, // Falcao Cinzento (rapido e forte)
    { b: "#2ecc71", s: "#a3e635", pt: 3, f1: 0, f2: 3, ey: "#111111", sz: 0.88, sp: 1.14, dm: 0.90 }, // Periquito Jade
    { b: "#212121", s: "#ff1744", pt: 2, f1: 1, f2: 0, ey: "#ffffff", sz: 1.04, sp: 1.05, dm: 1.05 }  // Pica-Pau Real
];

export const RACAS_PEIXE = [
    { b: "#ff6f00", s: "#ffffff", pt: 1, f1: 0, f2: 0, ey: "#000000", sz: 1.00, sp: 0.98, dm: 0.92, iq: 0.22, ag: 0 }, // Palhaco Coral
    { b: "#1e88e5", s: "#00e5ff", pt: 3, f1: 4, f2: 1, ey: "#000000", sz: 0.92, sp: 1.16, dm: 0.88, iq: 0.18, ag: 0 }, // Neon Azul (veloz)
    { b: "#f5f5f5", s: "#e53935", pt: 2, f1: 2, f2: 3, ey: "#111111", sz: 1.08, sp: 0.92, dm: 0.98, iq: 0.30, ag: 0 }, // Carpa Koi
    { b: "#f1c40f", s: "#263238", pt: 1, f1: 3, f2: 1, ey: "#b71c1c", sz: 1.14, sp: 1.06, dm: 1.08, iq: 0.78, ag: 0 }, // Tucunare
    { b: "#388e3c", s: "#aed581", pt: 4, f1: 1, f2: 0, ey: "#ffeb3b", sz: 1.06, sp: 1.18, dm: 1.05, iq: 0.72, ag: 0 }, // Enguia-Lucio
    { b: "#8e24aa", s: "#ce93d8", pt: 0, f1: 0, f2: 2, ey: "#111111", sz: 1.02, sp: 0.90, dm: 0.96, iq: 0.52, ag: 0 }, // Beta Veu
    { b: "#ffe082", s: "#37474f", pt: 1, f1: 2, f2: 2, ey: "#000000", sz: 0.96, sp: 0.95, dm: 0.92, iq: 0.66, ag: 0 }, // Peixe-Anjo
    { b: "#ffb300", s: "#fff176", pt: 5, f1: 3, f2: 1, ey: "#111111", sz: 1.22, sp: 1.12, dm: 1.12, iq: 0.74, ag: 0 }, // Dourado Real (grande)
    { b: "#6d4c41", s: "#d7ccc8", pt: 4, f1: 5, f2: 3, ey: "#ffeb3b", sz: 1.16, sp: 0.86, dm: 1.06, iq: 0.58, ag: 0 }, // Bagre Pintado (com bigodes)
    { b: "#546e7a", s: "#90a4ae", pt: 6, f1: 2, f2: 0, ey: "#ffd54f", sz: 1.12, sp: 0.84, dm: 1.04, iq: 0.45, ag: 0 }, // Cascudo Blindado (resistente)
    { b: "#b0bec5", s: "#ff8a80", pt: 7, f1: 0, f2: 1, ey: "#111111", sz: 1.08, sp: 1.20, dm: 1.00, iq: 0.62, ag: 0 }, // Salmao Prateado (muito rapido)
    { b: "#fff59d", s: "#00acc1", pt: 6, f1: 2, f2: 3, ey: "#000000", sz: 0.94, sp: 1.04, dm: 0.90, iq: 0.48, ag: 0 }, // Peixe-Borboleta
    { b: "#cfd8dc", s: "#29b6f6", pt: 3, f1: 4, f2: 4, ey: "#000000", sz: 0.84, sp: 1.26, dm: 0.84, iq: 0.28, ag: 0 }, // Lambari Veloz
    { b: "#26a69a", s: "#a7ffeb", pt: 5, f1: 3, f2: 4, ey: "#ffd54f", sz: 1.18, sp: 0.94, dm: 1.06, iq: 0.68, ag: 0 }, // Pacu Esmeralda
    { b: "#b71c1c", s: "#ff8a65", pt: 4, f1: 0, f2: 1, ey: "#ffeb3b", sz: 0.96, sp: 1.14, dm: 1.06, iq: 0.64, ag: 1 }, // Piranha Rubra (predador)
    { b: "#37474f", s: "#76ff03", pt: 3, f1: 3, f2: 4, ey: "#ff5252", sz: 1.20, sp: 1.18, dm: 1.18, iq: 0.88, ag: 1 }  // Traira Abissal (predador grande)
];

export const RACAS_COELHO_FRIO = [
    { b: "#f7fbff", s: "#dbeafe", pt: 0, f1: 1, f2: 1, ey: "#29b6f6", sz: 1.04, sp: 1.08, dm: 1.02 }, // Lebre Polar Branca
    { b: "#9aa5b1", s: "#eef2f6", pt: 5, f1: 3, f2: 1, ey: "#1c1c1c", sz: 0.98, sp: 1.04, dm: 0.98 }, // Coelho da Tundra
    { b: "#c8b8a6", s: "#f5efe6", pt: 1, f1: 4, f2: 1, ey: "#5d4037", sz: 1.06, sp: 0.98, dm: 1.04 }  // Coelho da Taiga
];

export const RACAS_COELHO_PANTANO = [
    { b: "#5a4d2c", s: "#8c854e", pt: 2, f1: 0, f2: 0, ey: "#3e2723", sz: 1.00, sp: 1.02, dm: 1.02 }, // Coelho-do-Brejo Musgo
    { b: "#3d3522", s: "#7c6d45", pt: 6, f1: 3, f2: 2, ey: "#ffb300", sz: 0.96, sp: 1.06, dm: 1.00 }, // Coelho Palustre Escuro
    { b: "#6d5634", s: "#b9b17c", pt: 4, f1: 0, f2: 0, ey: "#1c1c1c", sz: 1.03, sp: 1.00, dm: 1.05 }  // Coelho Pintado do Mangue
];

export const RACAS_PASSARO_FRIO = [
    { b: "#f4f8fc", s: "#cbd5e1", pt: 4, f1: 4, f2: 1, ey: "#ffd54f", sz: 1.16, sp: 1.08, dm: 1.16 }, // Coruja-das-Neves
    { b: "#78909c", s: "#e0f2fe", pt: 1, f1: 0, f2: 0, ey: "#111111", sz: 0.94, sp: 1.12, dm: 0.92 }, // Tentilhao Artico
    { b: "#38bdf8", s: "#e0f7fa", pt: 2, f1: 1, f2: 2, ey: "#111111", sz: 1.05, sp: 1.14, dm: 1.04 }  // Gaio Azul-Gelo
];

export const RACAS_PASSARO_PANTANO = [
    { b: "#eef2f5", s: "#94a3b8", pt: 5, f1: 2, f2: 0, ey: "#ffd54f", sz: 1.18, sp: 0.98, dm: 1.10 }, // Garca-do-Brejo
    { b: "#0f766e", s: "#d97706", pt: 1, f1: 3, f2: 0, ey: "#111111", sz: 0.92, sp: 1.16, dm: 0.94 }, // Martim-Pescador Esmeralda
    { b: "#573b26", s: "#eab308", pt: 4, f1: 0, f2: 1, ey: "#111111", sz: 1.04, sp: 1.05, dm: 1.00 }  // Jacana-do-Pantano
];

export const RACAS_SABER = [
    { b: "#e6c79c", s: "#5c3d22", pt: 4, f1: 1, f2: 1, ey: "#ffb300", sz: 1.24, sp: 1.15, dm: 1.14 }, // Dente-de-Sabre Creme-Ouro
    { b: "#b0bec5", s: "#263238", pt: 6, f1: 1, f2: 1, ey: "#ff6d00", sz: 1.26, sp: 1.16, dm: 1.18 }, // Dente-de-Sabre Glacial
    { b: "#c88a55", s: "#3e2212", pt: 4, f1: 1, f2: 0, ey: "#ff3d00", sz: 1.22, sp: 1.14, dm: 1.12 }  // Dente-de-Sabre Classico
];

export const RACAS_ONCA = [
    { b: "#d3a625", s: "#3a2408", pt: 0, f1: 0, f2: 0, ey: "#111111", sz: 1.00, sp: 1.00, dm: 1.00 }, // Onca-Pintada Classica
    { b: "#25272e", s: "#0c0d12", pt: 1, f1: 1, f2: 0, ey: "#ffb300", sz: 1.03, sp: 1.06, dm: 1.08 }, // Pantera Negra Melanica
    { b: "#be7e4a", s: "#edd0ac", pt: 2, f1: 0, f2: 1, ey: "#5d4037", sz: 0.97, sp: 1.08, dm: 0.96 }, // Sucuarana / Puma
    { b: "#cfd8dc", s: "#455a64", pt: 3, f1: 1, f2: 2, ey: "#4fc3f7", sz: 1.04, sp: 1.02, dm: 1.04 }, // Leopardo-das-Neves
    { b: "#c86228", s: "#4e1b06", pt: 4, f1: 0, f2: 0, ey: "#ff6d00", sz: 1.06, sp: 0.98, dm: 1.10 }  // Onca-Ruiva Fogo
];

export const RACAS_LOBO = [
    { b: "#607d8b", s: "#cfd8dc", pt: 0, f1: 0, f2: 0, ey: "#ffd54f", sz: 1.00, sp: 1.00, dm: 1.00 }, // Lobo Cinzento Boreal
    { b: "#e3ecf2", s: "#b0bec5", pt: 1, f1: 1, f2: 1, ey: "#29b6f6", sz: 1.04, sp: 1.04, dm: 1.04 }, // Lobo Artico Branco
    { b: "#262b33", s: "#546e7a", pt: 2, f1: 1, f2: 0, ey: "#ffab00", sz: 1.07, sp: 1.03, dm: 1.12 }, // Lobo Negro da Tundra
    { b: "#8d583a", s: "#e5c3a6", pt: 3, f1: 0, f2: 1, ey: "#ffb300", sz: 0.96, sp: 1.08, dm: 0.96 }, // Lobo Ruivo Timber
    { b: "#78909c", s: "#eceff1", pt: 4, f1: 2, f2: 2, ey: "#80deea", sz: 1.02, sp: 1.02, dm: 1.02 }, // Lobo Prata-Azulado
    { b: "#5d4037", s: "#bcaaa4", pt: 5, f1: 0, f2: 0, ey: "#ffd54f", sz: 1.08, sp: 0.96, dm: 1.10 }  // Lobo Castanho da Serra
];

export const RACAS_CAPIVARA = [
    { b: "#8b5e3c", s: "#4e3020", pt: 0, f1: 0, f2: 0, ey: "#0e0906", sz: 1.00, sp: 1.00, dm: 1.00 }, // Capivara Canela
    { b: "#5c3a21", s: "#2e1a0e", pt: 1, f1: 0, f2: 0, ey: "#0e0906", sz: 1.06, sp: 0.96, dm: 1.08 }, // Capivara Chocolate
    { b: "#c29558", s: "#6e4b25", pt: 2, f1: 1, f2: 1, ey: "#2b1b10", sz: 0.95, sp: 1.06, dm: 0.94 }, // Capivara Dourada
    { b: "#9e4b2a", s: "#4a1e0e", pt: 3, f1: 0, f2: 1, ey: "#1c100a", sz: 1.02, sp: 1.02, dm: 1.04 }, // Capivara Ruiva do Brejo
    { b: "#f0e6d2", s: "#c7b299", pt: 0, f1: 1, f2: 0, ey: "#e53935", sz: 0.98, sp: 1.00, dm: 0.96 }, // Capivara Creme-Albina
    { b: "#a4764c", s: "#3b2313", pt: 4, f1: 0, f2: 1, ey: "#0e0906", sz: 1.04, sp: 1.01, dm: 1.05 }  // Capivara Malhada
];

export const RACAS_PEIXE_FRIO = [
    { b: "#78909c", s: "#ffab91", pt: 4, f1: 0, f2: 1, ey: "#111111", sz: 1.06, sp: 1.15, dm: 1.02, iq: 0.68, ag: 0 }, // Truta Glacial
    { b: "#90a4ae", s: "#ff7043", pt: 7, f1: 3, f2: 1, ey: "#111111", sz: 1.16, sp: 1.24, dm: 1.08, iq: 0.74, ag: 0 }, // Salmao-Rei Artico
    { b: "#b3e5fc", s: "#ffffff", pt: 5, f1: 2, f2: 2, ey: "#0277bd", sz: 0.96, sp: 1.08, dm: 0.94, iq: 0.55, ag: 0 }, // Peixe-Cristal Boreal
    { b: "#cfd8dc", s: "#00e5ff", pt: 3, f1: 1, f2: 4, ey: "#00b0ff", sz: 1.14, sp: 1.22, dm: 1.16, iq: 0.80, ag: 1 }  // Lucio-do-Gelo (predador)
];

export const RACAS_PEIXE_PANTANO = [
    { b: "#4e5d32", s: "#ff5252", pt: 7, f1: 3, f2: 3, ey: "#ffd54f", sz: 1.25, sp: 0.95, dm: 1.18, iq: 0.76, ag: 0 }, // Pirarucu do Pantano
    { b: "#3e3a24", s: "#9e9d24", pt: 4, f1: 5, f2: 0, ey: "#ffeb3b", sz: 1.15, sp: 0.88, dm: 1.06, iq: 0.58, ag: 0 }, // Bagre-do-Lodo (com bigodes)
    { b: "#33691e", s: "#aed581", pt: 3, f1: 1, f2: 0, ey: "#ffeb3b", sz: 1.05, sp: 1.16, dm: 1.00, iq: 0.64, ag: 0 }, // Mucum Esmeralda
    { b: "#6b7028", s: "#d4e157", pt: 6, f1: 6, f2: 3, ey: "#ff1744", sz: 0.86, sp: 1.12, dm: 1.08, iq: 0.62, ag: 0 }, // Peixe-Espinho Venenoso do Pantano
    { b: "#2b3d1f", s: "#c6ff00", pt: 6, f1: 5, f2: 4, ey: "#ff3d00", sz: 1.12, sp: 1.14, dm: 1.15, iq: 0.84, ag: 1 }  // Traira-do-Brejo (predador)
];

export const RACAS_JACARE = [
    { b: "#4c6b31", s: "#2c4019", pt: 0, f1: 0, f2: 0, ey: "#e7c531", sz: 1.00, sp: 1.00, dm: 1.00 }, // Jacare-Acu Verde
    { b: "#627337", s: "#2e3817", pt: 1, f1: 1, f2: 0, ey: "#d4e157", sz: 0.96, sp: 1.05, dm: 0.96 }, // Jacare-do-Pantanal Oliva
    { b: "#7b6d2d", s: "#3e3410", pt: 2, f1: 0, f2: 1, ey: "#ffb300", sz: 1.08, sp: 0.98, dm: 1.06 }, // Jacare-Coroa Dourado
    { b: "#26331e", s: "#10170c", pt: 3, f1: 2, f2: 1, ey: "#ff7043", sz: 1.15, sp: 0.95, dm: 1.16 }, // Jacare-Negro Gigante
    { b: "#e6ead8", s: "#b8bf9e", pt: 0, f1: 0, f2: 0, ey: "#ff5252", sz: 0.94, sp: 1.02, dm: 0.98 }, // Jacare Albino Perola
    { b: "#3c5e42", s: "#16291a", pt: 4, f1: 1, f2: 1, ey: "#ffd54f", sz: 1.05, sp: 1.04, dm: 1.08 }  // Jacare-Tigre Listado
];

export const RACAS_SAPO = [
    { b: "#4b6f32", s: "#2c401d", pt: 0, f1: 0, f2: 0, ey: "#d4e157", sz: 1.06, sp: 0.95, dm: 1.05, ps: 0 }, // Sapo-Cururu Musgo
    { b: "#6c9a3e", s: "#a3c95b", pt: 1, f1: 0, f2: 1, ey: "#ffeb3b", sz: 0.88, sp: 1.16, dm: 0.90, ps: 0 }, // Perereca-do-Brejo
    { b: "#6e5135", s: "#3e2b18", pt: 2, f1: 1, f2: 0, ey: "#ffab00", sz: 1.14, sp: 0.88, dm: 1.12, ps: 0 }, // Sapo-Boi Castanho
    { b: "#3e7a6d", s: "#1e443d", pt: 1, f1: 0, f2: 0, ey: "#80deea", sz: 0.96, sp: 1.06, dm: 0.98, ps: 0 }  // Sapo-Azul da Lagoa
];

export const RACAS_SAPO_DARDO = [
    { b: "#ffea00", s: "#1565c0", pt: 1, f1: 0, f2: 0, ey: "#ff1744", sz: 1.00, sp: 1.08, dm: 1.06, ps: 1 }, // Dardo-Amarelo Real
    { b: "#ff5722", s: "#1a1a1a", pt: 2, f1: 0, f2: 1, ey: "#00e5ff", sz: 0.94, sp: 1.15, dm: 1.12, ps: 1 }, // Dardo-Fogo Rubro
    { b: "#76ff03", s: "#d500f9", pt: 3, f1: 1, f2: 0, ey: "#ffea00", sz: 1.06, sp: 1.02, dm: 1.18, ps: 1 }  // Dardo-Toxico Neon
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
        const inicioPred = Math.max(0, racas.length - 2);
        idx = Math.random() < 0.14
            ? (inicioPred + (Math.random() < 0.65 ? 0 : 1))
            : Math.floor(Math.random() * inicioPred);
    } else if (racas === RACAS_PEIXE_FRIO || racas === RACAS_PEIXE_PANTANO) {
        idx = Math.random() < 0.20 ? racas.length - 1 : Math.floor(Math.random() * (racas.length - 1));
    } else {
        idx = Math.floor(Math.random() * racas.length);
    }
    const base = racas[idx];
    const iqBase = base.iq ?? 0.5;
    const spBase = base.sp ?? 1.0;
    const dmBase = base.dm ?? 1.0;
    const podeVariarPt = Math.random() < 0.22 ? ((base.pt + 1 + Math.floor(Math.random() * 3)) % 8) : base.pt;
    const res = {
        b: misturarCorHex(base.b, base.b, 0.5, Math.random() < 0.40),
        s: misturarCorHex(base.s, base.s, 0.5, Math.random() < 0.40),
        pt: podeVariarPt, f1: base.f1, f2: base.f2, ey: base.ey,
        sz: Number(Math.max(0.75, Math.min(1.26, base.sz + (Math.random() - 0.5) * 0.12)).toFixed(2)),
        sp: Number(Math.max(0.82, Math.min(1.30, spBase + (Math.random() - 0.5) * 0.10)).toFixed(2)),
        dm: Number(Math.max(0.78, Math.min(1.26, dmBase + (Math.random() - 0.5) * 0.10)).toFixed(2)),
        iq: Number(Math.max(0.10, Math.min(0.95, iqBase + (Math.random() - 0.5) * 0.14)).toFixed(2)),
        ag: base.ag ? 1 : 0
    };
    if (base.ps !== undefined) res.ps = base.ps ? 1 : 0;
    return res;
}

export function herdarGenes(gM, gP, racas) {
    if (!gM && !gP) return sortearGenes(racas);
    if (!gM) return { ...gP };
    if (!gP) return { ...gM };

    const coresMuitoDiferentes = distCor(gM.b, gP.b) > 85;
    let b, s, pt;

    if (coresMuitoDiferentes && Math.random() < 0.52) {
        const mPrincipal = Math.random() < 0.5;
        b = misturarCorHex(mPrincipal ? gM.b : gP.b, mPrincipal ? gP.b : gM.b, 0.08 + Math.random() * 0.16, Math.random() < 0.18);
        s = misturarCorHex(mPrincipal ? gP.b : gM.b, mPrincipal ? gM.s : gP.s, Math.random() * 0.35, Math.random() < 0.18);
        const padroesHibridos = [1, 2, 3, 4, 5, 6, 7];
        pt = (gM.pt !== 0 && Math.random() < 0.35) ? gM.pt
            : (gP.pt !== 0 && Math.random() < 0.35) ? gP.pt
            : padroesHibridos[Math.floor(Math.random() * padroesHibridos.length)];
    } else {
        b = misturarCorHex(gM.b, gP.b, 0.22 + Math.random() * 0.56, Math.random() < 0.20);
        s = misturarCorHex(gM.s, gP.s, 0.20 + Math.random() * 0.60, Math.random() < 0.20);
        pt = Math.random() < 0.5 ? gM.pt : gP.pt;
        if (Math.random() < 0.14) pt = Math.floor(Math.random() * 8);
    }

    const f1 = Math.random() < 0.5 ? gM.f1 : gP.f1;
    const f2 = Math.random() < 0.5 ? gM.f2 : gP.f2;
    const ey = Math.random() < 0.5 ? gM.ey : gP.ey;
    const szMedia = ((gM.sz || 1) + (gP.sz || 1)) * 0.5 + (Math.random() - 0.5) * 0.08;
    const spMedia = ((gM.sp || 1) + (gP.sp || 1)) * 0.5 + (Math.random() - 0.5) * 0.08;
    const dmMedia = ((gM.dm || 1) + (gP.dm || 1)) * 0.5 + (Math.random() - 0.5) * 0.08;
    const iqMedia = ((gM.iq ?? 0.5) + (gP.iq ?? 0.5)) * 0.5 + (Math.random() - 0.5) * 0.12;
    const ag = (gM.ag || gP.ag) ? (Math.random() < (gM.ag && gP.ag ? 0.92 : 0.45) ? 1 : 0) : 0;

    const out = {
        b, s, pt, f1, f2, ey,
        sz: Number(Math.max(0.75, Math.min(1.26, szMedia)).toFixed(2)),
        sp: Number(Math.max(0.82, Math.min(1.30, spMedia)).toFixed(2)),
        dm: Number(Math.max(0.78, Math.min(1.26, dmMedia)).toFixed(2)),
        iq: Number(Math.max(0.10, Math.min(0.95, iqMedia)).toFixed(2)),
        ag
    };
    if (gM.ps !== undefined || gP.ps !== undefined) {
        out.ps = (gM.ps && gP.ps) ? 1 : ((gM.ps || gP.ps) && Math.random() < 0.5 ? 1 : 0);
    }
    return out;
}

export function fatorDanoGenes(genes, pesoSz = 0.55) {
    if (!genes) return 1;
    const sz = genes.sz || 1;
    const dm = genes.dm || 1;
    return Math.max(0.75, Math.min(1.38, sz * pesoSz + dm * (1 - pesoSz)));
}
