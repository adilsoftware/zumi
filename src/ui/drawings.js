// 🎨 DESENHOS VISUAIS ESTÁTICOS (Construções, Ferramentas e Itens)

const TAU = Math.PI * 2;

// ═══════════════════════════════════════════════════════════════════════════
// 🧰 PALETAS E AUXILIARES
// ═══════════════════════════════════════════════════════════════════════════
export const PALETAS_MATERIAL = {
    wood:    { base: "#9a7452", luz: "#c19a72", sombra: "#6a4a30", borda: "#3b2616", brilho: "rgba(255,240,210,0.40)" },
    stone:   { base: "#8b979a", luz: "#bcc7ca", sombra: "#5a666a", borda: "#2d3639", brilho: "rgba(255,255,255,0.45)" },
    iron:    { base: "#c5d0d6", luz: "#f5f9fb", sombra: "#7d8f99", borda: "#34444d", brilho: "rgba(255,255,255,0.80)" },
    gold:    { base: "#f1c40f", luz: "#fff59d", sombra: "#b07d00", borda: "#6b4a00", brilho: "rgba(255,255,255,0.85)" },
    diamond: { base: "#00d8f6", luz: "#b2f7ff", sombra: "#0083a8", borda: "#00465e", brilho: "rgba(220,252,255,0.92)" }
};

export function materialDaChave(key) {
    if (!key) return "wood";
    if (key.includes("diamond")) return "diamond";
    if (key.includes("gold")) return "gold";
    if (key.includes("iron")) return "iron";
    if (key.includes("stone")) return "stone";
    return "wood";
}

const CABO = { luz: "#9a6e47", base: "#6f4b2e", sombra: "#47301c", borda: "#2a1a0d" };

// Cabo vertical (x = canto esquerdo, de yTopo até yBase)
function caboVert(c, x, yTopo, yBase, w) {
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, CABO.luz);
    g.addColorStop(0.5, CABO.base);
    g.addColorStop(1, CABO.sombra);
    c.fillStyle = g;
    c.beginPath(); c.roundRect(x, yTopo, w, yBase - yTopo, w / 2.4); c.fill();
    c.strokeStyle = CABO.borda; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.22)"; c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(x + w * 0.35, yTopo + 3); c.lineTo(x + w * 0.3, yBase - 3);
    c.moveTo(x + w * 0.72, yTopo + 6); c.lineTo(x + w * 0.76, yBase - 8);
    c.stroke();
}

// Cabo horizontal (x = início, yc = centro)
function caboHoriz(c, x, yc, comp, esp) {
    const g = c.createLinearGradient(0, yc - esp / 2, 0, yc + esp / 2);
    g.addColorStop(0, CABO.luz);
    g.addColorStop(0.5, CABO.base);
    g.addColorStop(1, CABO.sombra);
    c.fillStyle = g;
    c.beginPath(); c.roundRect(x, yc - esp / 2, comp, esp, esp / 2.4); c.fill();
    c.strokeStyle = CABO.borda; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.22)"; c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(x + 3, yc - esp * 0.15); c.lineTo(x + comp - 3, yc - esp * 0.2);
    c.moveTo(x + 6, yc + esp * 0.25); c.lineTo(x + comp - 8, yc + esp * 0.22);
    c.stroke();
}

// Empunhadura de couro enrolado
function enrolarVert(c, x, y0, y1, w, cor, cor2) {
    c.save();
    c.beginPath(); c.rect(x, y0, w, y1 - y0); c.clip();
    c.fillStyle = cor; c.fillRect(x - 1, y0, w + 2, y1 - y0);
    c.strokeStyle = cor2; c.lineWidth = 1.2;
    c.beginPath();
    for (let y = y0 - w; y < y1; y += 3) { c.moveTo(x - 1, y + w * 0.7); c.lineTo(x + w + 1, y); }
    c.stroke();
    c.restore();
}
function enrolarHoriz(c, x0, x1, yc, esp, cor, cor2) {
    c.save();
    c.beginPath(); c.rect(x0, yc - esp / 2, x1 - x0, esp); c.clip();
    c.fillStyle = cor; c.fillRect(x0, yc - esp / 2 - 1, x1 - x0, esp + 2);
    c.strokeStyle = cor2; c.lineWidth = 1.2;
    c.beginPath();
    for (let x = x0 - esp; x < x1; x += 3) { c.moveTo(x, yc + esp / 2 + 1); c.lineTo(x + esp * 0.7, yc - esp / 2 - 1); }
    c.stroke();
    c.restore();
}

// Amarração de corda (faixa vertical de voltas)
function amarracaoVert(c, x0, x1, y0, y1) {
    c.save();
    c.lineCap = "round";
    for (let y = y0; y <= y1; y += 2.6) {
        c.strokeStyle = "#4a3722"; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y + 1.6); c.stroke();
        c.strokeStyle = "#d8c79b"; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y + 1.6); c.stroke();
    }
    c.restore();
}

function rebite(c, x, y, r, pal) {
    c.fillStyle = pal.sombra;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = pal.brilho;
    c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, TAU); c.fill();
}

function brilhinho(c, x, y, r, fase = 0) {
    const t = 0.5 + 0.5 * Math.sin(Date.now() * 0.006 + fase);
    const s = r * (0.55 + 0.45 * t);
    c.save();
    c.globalAlpha *= 0.35 + 0.65 * t;
    c.fillStyle = "#ffffff";
    c.beginPath();
    for (let k = 0; k < 4; k++) {
        const a = (Math.PI / 2) * k;
        c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
        c.lineTo(x + Math.cos(a + Math.PI / 4) * s * 0.28, y + Math.sin(a + Math.PI / 4) * s * 0.28);
    }
    c.closePath(); c.fill();
    c.restore();
}

// Gota de chama apontando para +x (use rotate para apontar para outro lado)
function gotaHoriz(c, x, r, comp, wob, cor) {
    c.fillStyle = cor;
    c.beginPath();
    c.moveTo(x, -r);
    c.bezierCurveTo(x + r * 1.2, -r, x + comp * 0.7 + wob, -r * 0.4, x + comp + wob, wob * 0.4);
    c.bezierCurveTo(x + comp * 0.7 + wob, r * 0.4, x + r * 1.2, r, x, r);
    c.arc(x, 0, r, Math.PI / 2, Math.PI * 1.5);
    c.closePath();
    c.fill();
}

// ═══════════════════════════════════════════════════════════════════════════
// 🪓 FERRAMENTAS (orientação canônica: cabo vertical, cabeça no topo / ou eixo X)
// ═══════════════════════════════════════════════════════════════════════════

// Reflexo de luz que "corre" pelo fio da lâmina (só metais nobres)
function brilhoLamina(c, x0, y0, x1, y1, fase = 0) {
    const t = (Date.now() * 0.0006 + fase) % 2.2;
    if (t > 1) return;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    const a = Math.sin(t * Math.PI);
    c.save();
    c.globalAlpha *= a;
    const g = c.createRadialGradient(x, y, 0, x, y, 6);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill();
    c.restore();
}

// Cabo de y=-47 até y=18 (x 0..6), lâmina de barba voltada para +x, cantos em ponta afiada
export function desenharMachado(c, material = "wood") {
    const pal = PALETAS_MATERIAL[material] || PALETAS_MATERIAL.wood;
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    caboVert(c, 0, -47, 18, 6);
    enrolarVert(c, 0, 4, 17, 6, "#7b4a2a", "#3e2414");
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.2;
    c.beginPath(); c.arc(3, 19.5, 3.6, 0, TAU); c.fill(); c.stroke();

    // nuca (martelo traseiro)
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(1, -44); c.lineTo(-6, -42); c.lineTo(-6, -31); c.lineTo(1, -29); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = pal.brilho; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-5, -41); c.lineTo(-5, -32); c.stroke();

    const tracar = () => {
        c.beginPath();
        c.moveTo(5, -46);
        c.lineTo(12, -51);
        c.quadraticCurveTo(22, -56, 33, -59);      // chifre superior (ponta)
        c.quadraticCurveTo(25.5, -36, 33, -11);    // fio côncavo
        c.quadraticCurveTo(21, -17, 12, -22);      // chifre inferior
        c.lineTo(5, -27);
        c.closePath();
    };
    tracar();
    const g = c.createLinearGradient(5, 0, 33, 0);
    g.addColorStop(0, pal.sombra); g.addColorStop(0.55, pal.base); g.addColorStop(1, pal.luz);
    c.fillStyle = g; c.fill();

    c.save();
    tracar(); c.clip();
    c.fillStyle = "rgba(255,255,255,0.13)"; c.fillRect(5, -60, 30, 14);
    c.fillStyle = "rgba(0,0,0,0.13)"; c.fillRect(5, -30, 30, 20);
    // bisel do fio: faixa clara que afina até as pontas
    c.strokeStyle = pal.luz; c.globalAlpha = 0.85; c.lineWidth = 7;
    c.beginPath(); c.moveTo(33, -59); c.quadraticCurveTo(25.5, -36, 33, -11); c.stroke();
    c.globalAlpha = 1;
    c.strokeStyle = "rgba(0,0,0,0.28)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(28.6, -53); c.quadraticCurveTo(21.6, -36, 28.6, -17); c.stroke();
    if (material === "wood") {
        c.strokeStyle = "rgba(40,22,8,0.35)"; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(7, -44); c.lineTo(22, -48); c.moveTo(7, -38); c.lineTo(22, -38); c.moveTo(7, -31); c.lineTo(20, -27); c.stroke();
    } else if (material === "stone") {
        c.strokeStyle = "rgba(20,28,30,0.5)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(11, -49); c.lineTo(15, -41); c.lineTo(12, -35); c.moveTo(18, -24); c.lineTo(16, -30); c.stroke();
        c.fillStyle = "rgba(255,255,255,0.2)";
        c.beginPath(); c.arc(18, -48, 2.2, 0, TAU); c.fill();
    } else if (material === "iron") {
        c.fillStyle = "rgba(255,255,255,0.3)";
        c.beginPath(); c.moveTo(9, -46); c.lineTo(15, -48); c.lineTo(10, -30); c.lineTo(7, -30); c.closePath(); c.fill();
    }
    c.restore();
    tracar(); c.strokeStyle = pal.borda; c.lineWidth = 1.6; c.stroke();

    // gume reluzente
    c.strokeStyle = "#ffffff"; c.globalAlpha = 0.9; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(32.6, -57); c.quadraticCurveTo(25.3, -36, 32.6, -13); c.stroke();
    c.globalAlpha = 1;
    // pontas cintilantes
    c.fillStyle = "#ffffff";
    c.beginPath(); c.arc(32.5, -58, 1.3, 0, TAU); c.arc(32.5, -12, 1.3, 0, TAU); c.fill();

    if (material === "iron" || material === "gold" || material === "diamond") {
        c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.2;
        c.beginPath(); c.roundRect(-1.8, -46, 9.6, 18, 2); c.fill(); c.stroke();
        rebite(c, 3, -42, 1.5, pal);
        rebite(c, 3, -32, 1.5, pal);
        brilhoLamina(c, 32, -57, 32, -13, material === "gold" ? 1 : 0);
    } else {
        amarracaoVert(c, -1.5, 7.5, -44, -28);
    }
    if (material === "gold" || material === "diamond") brilhinho(c, 30, -55, 5, 0);
    c.restore();
}

// Cabo de y=-40 até y=18, cabeça arqueada com duas pontas de agulha (x -33..39)
export function desenharPicareta(c, material = "wood") {
    const pal = PALETAS_MATERIAL[material] || PALETAS_MATERIAL.wood;
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    caboVert(c, 0, -40, 18, 6);
    enrolarVert(c, 0, 4, 17, 6, "#7b4a2a", "#3e2414");
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.2;
    c.beginPath(); c.arc(3, 19.5, 3.6, 0, TAU); c.fill(); c.stroke();

    const tracar = () => {
        c.beginPath();
        c.moveTo(-34, -17);
        c.quadraticCurveTo(3, -68, 40, -17);
        c.quadraticCurveTo(3, -37, -34, -17);
        c.closePath();
    };
    tracar();
    const g = c.createLinearGradient(0, -48, 0, -24);
    g.addColorStop(0, pal.luz); g.addColorStop(0.5, pal.base); g.addColorStop(1, pal.sombra);
    c.fillStyle = g; c.fill();

    c.save();
    tracar(); c.clip();
    // pontas temperadas: mais claras e frias, afinando
    const gp = c.createLinearGradient(-34, 0, 40, 0);
    gp.addColorStop(0, "rgba(255,255,255,0.55)"); gp.addColorStop(0.2, "rgba(255,255,255,0)");
    gp.addColorStop(0.8, "rgba(255,255,255,0)"); gp.addColorStop(1, "rgba(255,255,255,0.55)");
    c.fillStyle = gp; c.fillRect(-36, -70, 78, 56);
    // sombra na face interna
    c.strokeStyle = "rgba(0,0,0,0.28)"; c.lineWidth = 5;
    c.beginPath(); c.moveTo(-34, -17); c.quadraticCurveTo(3, -37, 40, -17); c.stroke();
    // nervura central
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-26, -21); c.quadraticCurveTo(3, -52, 32, -21); c.stroke();
    if (material === "wood") {
        c.strokeStyle = "rgba(40,22,8,0.35)"; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(-22, -26); c.quadraticCurveTo(3, -49, 28, -26); c.stroke();
    } else if (material === "stone") {
        c.strokeStyle = "rgba(20,28,30,0.5)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-10, -42); c.lineTo(-7, -36); c.lineTo(-10, -32); c.stroke();
    }
    c.restore();
    tracar(); c.strokeStyle = pal.borda; c.lineWidth = 1.6; c.stroke();

    // brilho do dorso
    c.strokeStyle = pal.brilho; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-24, -24); c.quadraticCurveTo(3, -56, 30, -24); c.stroke();
    // pontas de agulha reluzentes
    c.fillStyle = "#ffffff";
    c.beginPath(); c.arc(-33, -17.6, 1.3, 0, TAU); c.arc(39, -17.6, 1.3, 0, TAU); c.fill();

    if (material === "iron" || material === "gold" || material === "diamond") {
        c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.2;
        c.beginPath(); c.roundRect(-2.4, -44, 10.8, 20, 2); c.fill(); c.stroke();
        rebite(c, 3, -40, 1.5, pal);
        rebite(c, 3, -28, 1.5, pal);
        brilhoLamina(c, -33, -17, 39, -17, material === "gold" ? 1.2 : 0.3);
    } else {
        amarracaoVert(c, -1.5, 7.5, -42, -27);
    }
    if (material === "gold" || material === "diamond") { brilhinho(c, -30, -19, 5, 1.7); brilhinho(c, 36, -19, 4, 0.5); }
    c.restore();
}

// Martelo de Reparo em 4 materiais: cabo vertical (y -42..18) e cabeça pesada no topo
export function desenharMartelo(c, material = "stone") {
    const pal = PALETAS_MATERIAL[material] || PALETAS_MATERIAL.stone;
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    caboVert(c, 0, -42, 18, 6);
    enrolarVert(c, 0, 3, 17, 6, "#7b4a2a", "#3e2414");
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.2;
    c.beginPath(); c.arc(3, 19.5, 3.6, 0, TAU); c.fill(); c.stroke();

    const tracar = () => {
        c.beginPath();
        c.roundRect(-14, -46, 36, 16, 3);
    };
    tracar();
    const g = c.createLinearGradient(0, -46, 0, -30);
    g.addColorStop(0, pal.luz); g.addColorStop(0.5, pal.base); g.addColorStop(1, pal.sombra);
    c.fillStyle = g; c.fill();

    c.save();
    tracar(); c.clip();
    if (material === "wood") {
        c.strokeStyle = "rgba(40,22,8,0.38)"; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(-12, -42); c.lineTo(20, -42); c.moveTo(-12, -35); c.lineTo(20, -34); c.stroke();
    } else if (material === "stone") {
        c.strokeStyle = "rgba(20,28,30,0.45)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-8, -45); c.lineTo(-5, -38); c.lineTo(-9, -34); c.moveTo(12, -31); c.lineTo(14, -37); c.stroke();
    }
    c.restore();
    tracar(); c.strokeStyle = pal.borda; c.lineWidth = 1.6; c.stroke();

    // faces batentes reforçadas nas pontas
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.3;
    c.beginPath(); c.roundRect(-17, -47.5, 5, 19, 1.5); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(20, -47.5, 5, 19, 1.5); c.fill(); c.stroke();

    c.strokeStyle = pal.brilho; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-11, -43); c.lineTo(18, -43); c.stroke();

    if (material === "iron" || material === "gold" || material === "diamond") {
        c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.2;
        c.beginPath(); c.roundRect(-2, -47, 10, 18, 2); c.fill(); c.stroke();
        rebite(c, 3, -42.5, 1.4, pal);
        rebite(c, 3, -33.5, 1.4, pal);
        brilhoLamina(c, -12, -43, 18, -43, material === "gold" ? 1.4 : 0.4);
    } else {
        amarracaoVert(c, -2, 8, -45, -31);
    }
    if (material === "gold" || material === "diamond") brilhinho(c, 19, -45, 4.5, 0.7);
    c.restore();
}

// Lança no eixo X: haste de x=0 até comp+4, cabeça única por material (ponta em comp+32)
export function desenharLanca(c, material = "wood", comp = 60) {
    const pal = PALETAS_MATERIAL[material] || PALETAS_MATERIAL.wood;
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    // haste (a de madeira afina para virar a própria ponta)
    caboHoriz(c, 0, 0, comp + (material === "wood" ? -4 : 4), 4.4);
    enrolarHoriz(c, 8, 24, 0, 4.4, "#7b4a2a", "#3e2414");
    // contrapeso traseiro
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-3.5, 0); c.lineTo(1, -3.4); c.lineTo(3, -3.4); c.lineTo(3, 3.4); c.lineTo(1, 3.4); c.closePath(); c.fill(); c.stroke();

    if (material === "wood") {
        // ponta de madeira talhada e endurecida no fogo
        const tracar = () => {
            c.beginPath();
            c.moveTo(comp - 6, -2.3);
            c.quadraticCurveTo(comp + 14, -3.2, comp + 33, 0);
            c.quadraticCurveTo(comp + 14, 3.2, comp - 6, 2.3);
            c.closePath();
        };
        tracar();
        const g = c.createLinearGradient(0, -3.4, 0, 3.4);
        g.addColorStop(0, "#b48a60"); g.addColorStop(0.5, "#8b6540"); g.addColorStop(1, "#5a3d22");
        c.fillStyle = g; c.fill();
        c.save(); tracar(); c.clip();
        const gq = c.createLinearGradient(comp + 12, 0, comp + 33, 0);
        gq.addColorStop(0, "rgba(30,16,6,0)"); gq.addColorStop(1, "rgba(30,16,6,0.85)");
        c.fillStyle = gq; c.fillRect(comp + 12, -5, 23, 10);
        // facetas de talhe
        c.strokeStyle = "rgba(30,16,6,0.4)"; c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(comp - 2, -1.1); c.lineTo(comp + 26, -0.3);
        c.moveTo(comp + 2, 1.5); c.lineTo(comp + 22, 0.9);
        c.stroke();
        c.restore();
        tracar(); c.strokeStyle = pal.borda; c.lineWidth = 1.2; c.stroke();
        // entalhes decorativos
        c.strokeStyle = "#3b2616"; c.lineWidth = 1.1;
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(comp - 1 + k * 4, -2.6); c.lineTo(comp + 1 + k * 4, 2.6); c.stroke(); }
        c.strokeStyle = "rgba(255,240,210,0.5)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(comp + 4, -2.2); c.quadraticCurveTo(comp + 16, -2.4, comp + 26, -0.6); c.stroke();
    }
    else if (material === "stone") {
        // ponta de sílex lascada, serrilhada
        const topo = [[comp - 2, -3], [comp + 2, -6.2], [comp + 4.5, -5.2], [comp + 6.5, -7.6], [comp + 9, -6], [comp + 12, -7.4], [comp + 15, -5.2], [comp + 18, -5.6], [comp + 21, -3.4], [comp + 25, -2.6], [comp + 33, 0]];
        const tracar = () => {
            c.beginPath();
            c.moveTo(topo[0][0], topo[0][1]);
            for (let i = 1; i < topo.length; i++) c.lineTo(topo[i][0], topo[i][1]);
            for (let i = topo.length - 2; i >= 0; i--) c.lineTo(topo[i][0], -topo[i][1]);
            c.closePath();
        };
        tracar();
        const g = c.createLinearGradient(0, -8, 0, 8);
        g.addColorStop(0, "#c7d1d4"); g.addColorStop(0.5, "#8b979a"); g.addColorStop(1, "#58656a");
        c.fillStyle = g; c.fill();
        c.save(); tracar(); c.clip();
        c.strokeStyle = "rgba(20,28,30,0.4)"; c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(comp + 3, -1); c.lineTo(comp + 14, -4); c.moveTo(comp + 3, 1); c.lineTo(comp + 14, 4);
        c.moveTo(comp + 10, 0); c.lineTo(comp + 28, 0);
        c.stroke();
        c.fillStyle = "rgba(255,255,255,0.28)";
        c.beginPath(); c.moveTo(comp + 2, -5.5); c.lineTo(comp + 20, -3.4); c.lineTo(comp + 2, -1); c.closePath(); c.fill();
        c.fillStyle = "rgba(0,0,0,0.16)";
        c.beginPath(); c.moveTo(comp + 2, 5.5); c.lineTo(comp + 20, 3.4); c.lineTo(comp + 2, 1); c.closePath(); c.fill();
        c.restore();
        tracar(); c.strokeStyle = pal.borda; c.lineWidth = 1.2; c.stroke();
        // amarração de tendão
        c.fillStyle = "#b99a6c"; c.strokeStyle = "#4a3722"; c.lineWidth = 1;
        c.beginPath(); c.roundRect(comp - 9, -3.8, 8, 7.6, 1.5); c.fill(); c.stroke();
        c.strokeStyle = "rgba(74,55,34,0.85)"; c.lineWidth = 0.9;
        for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(comp - 8 + k * 2, -3.8); c.lineTo(comp - 6.6 + k * 2, 3.8); c.stroke(); }
        // penas de enfeite
        c.fillStyle = "#eceff1"; c.strokeStyle = "#90a4ae"; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(comp - 9, 3.6); c.quadraticCurveTo(comp - 17, 10, comp - 22, 6.6); c.quadraticCurveTo(comp - 16, 5.4, comp - 9, 2.4); c.closePath(); c.fill(); c.stroke();
    }
    else {
        // ferro e ouro: lâmina em losango com nervura, aletas e colar
        const ouro = material === "gold";
        const lar = ouro ? 9.6 : 7.8;
        const lamina = () => {
            c.beginPath();
            c.moveTo(comp + 1, -3.6);
            c.quadraticCurveTo(comp + 10, -lar, comp + 34, 0);
            c.quadraticCurveTo(comp + 10, lar, comp + 1, 3.6);
            c.closePath();
        };
        // bandeirola (ouro)
        if (ouro) {
            const w = Math.sin(Date.now() * 0.008) * 2.2;
            c.fillStyle = "#c0392b"; c.strokeStyle = "#641e16"; c.lineWidth = 1;
            c.beginPath();
            c.moveTo(comp - 4, -2);
            c.quadraticCurveTo(comp - 12, -7 + w, comp - 22, -5 + w * 1.4);
            c.lineTo(comp - 17, -1 + w * 0.6);
            c.lineTo(comp - 22, 1 + w);
            c.quadraticCurveTo(comp - 12, -1 + w, comp - 4, 2);
            c.closePath(); c.fill(); c.stroke();
        }
        // aletas laterais
        c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.1;
        [-1, 1].forEach(l => {
            c.beginPath();
            c.moveTo(comp - 1, l * 3.6); c.lineTo(comp - 3, l * 8.6); c.lineTo(comp + 5, l * 5); c.lineTo(comp + 3, l * 3.6);
            c.closePath(); c.fill(); c.stroke();
        });
        // lâmina com facetas luz/sombra
        lamina();
        c.fillStyle = pal.base; c.fill();
        c.save(); lamina(); c.clip();
        const gt = c.createLinearGradient(0, -lar, 0, 0);
        gt.addColorStop(0, pal.luz); gt.addColorStop(1, pal.base);
        c.fillStyle = gt; c.fillRect(comp, -lar, 36, lar);
        const gb = c.createLinearGradient(0, 0, 0, lar);
        gb.addColorStop(0, pal.sombra); gb.addColorStop(1, "rgba(0,0,0,0.35)");
        c.fillStyle = gb; c.fillRect(comp, 0, 36, lar);
        if (ouro) {
            c.strokeStyle = "rgba(107,74,0,0.6)"; c.lineWidth = 0.9;
            c.beginPath(); c.moveTo(comp + 6, -3.4); c.quadraticCurveTo(comp + 14, -4.6, comp + 22, -1.4); c.moveTo(comp + 6, 3.4); c.quadraticCurveTo(comp + 14, 4.6, comp + 22, 1.4); c.stroke();
        }
        c.restore();
        lamina(); c.strokeStyle = pal.borda; c.lineWidth = 1.3; c.stroke();
        c.strokeStyle = pal.borda; c.lineWidth = 1; c.globalAlpha = 0.7;
        c.beginPath(); c.moveTo(comp + 1, 0); c.lineTo(comp + 30, 0); c.stroke();
        c.globalAlpha = 1;
        // gume cintilante
        c.strokeStyle = "#ffffff"; c.lineWidth = 1.1; c.globalAlpha = 0.85;
        c.beginPath(); c.moveTo(comp + 6, -5.4); c.quadraticCurveTo(comp + 16, -lar + 0.8, comp + 32, -0.6); c.stroke();
        c.globalAlpha = 1;
        // colar
        c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.2;
        c.beginPath(); c.roundRect(comp - 7, -4.6, 8, 9.2, 2); c.fill(); c.stroke();
        rebite(c, comp - 4.5, -2.2, 1, pal);
        rebite(c, comp - 4.5, 2.2, 1, pal);
        brilhoLamina(c, comp + 4, 0, comp + 32, 0, ouro ? 1.1 : 0);
        if (ouro || material === "diamond") {
            // gema e brilho
            c.fillStyle = material === "diamond" ? "#e0f7fa" : "#e53935";
            c.strokeStyle = material === "diamond" ? "#006064" : "#7f1d1d"; c.lineWidth = 1;
            c.beginPath(); c.moveTo(comp + 4, 0); c.lineTo(comp + 7, -2.2); c.lineTo(comp + 10, 0); c.lineTo(comp + 7, 2.2); c.closePath(); c.fill(); c.stroke();
            c.fillStyle = "rgba(255,255,255,0.7)";
            c.beginPath(); c.arc(comp + 6.2, -0.8, 0.7, 0, TAU); c.fill();
            brilhinho(c, comp + 22, -4.6, 4.6, 0.6);
        }
    }
    c.restore();
}

// Faca no eixo X (cabo de x=0..15, lâmina até x~39)
export function desenharFaca(c, material = "gold") {
    const pal = PALETAS_MATERIAL[material] || PALETAS_MATERIAL.gold;
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    caboHoriz(c, 0, 0, 15, 4.8);
    enrolarHoriz(c, 2, 13, 0, 4.8, "#5d3a1f", "#2a1a0d");
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1;
    c.beginPath(); c.arc(-0.5, 0, 3.1, 0, TAU); c.fill(); c.stroke();
    rebite(c, -0.5, 0, 1.2, pal);

    // guarda
    c.fillStyle = "#2d2d2d"; c.strokeStyle = "#111"; c.lineWidth = 1;
    c.beginPath(); c.roundRect(14, -6, 3.2, 12, 1.2); c.fill(); c.stroke();
    c.fillStyle = pal.base;
    c.beginPath(); c.arc(15.6, -6, 1.3, 0, TAU); c.arc(15.6, 6, 1.3, 0, TAU); c.fill();

    // lâmina
    const tracar = () => {
        c.beginPath();
        c.moveTo(17, -3);
        c.lineTo(30, -3.6);
        c.quadraticCurveTo(38, -2.6, 39.5, 1.4);
        c.quadraticCurveTo(28, 3.8, 17, 3);
        c.closePath();
    };
    tracar();
    const g = c.createLinearGradient(0, -4, 0, 4);
    g.addColorStop(0, pal.luz); g.addColorStop(0.55, pal.base); g.addColorStop(1, pal.sombra);
    c.fillStyle = g; c.fill();
    tracar(); c.strokeStyle = pal.borda; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(19, -0.6); c.lineTo(32, -0.9); c.stroke();
    c.strokeStyle = pal.brilho; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(19, 2.2); c.quadraticCurveTo(30, 2.6, 38, 1); c.stroke();
    if (material === "gold" || material === "diamond") brilhinho(c, 33, -1.5, 4.2, 2.4);
    c.restore();
}

// Enxada no eixo X: cabo até x=40, pescoço curvo e lâmina larga e afiada em x 44..58
export function desenharEnxada(c, material = "wood") {
    const pal = PALETAS_MATERIAL[material] || PALETAS_MATERIAL.wood;
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    caboHoriz(c, 0, 0, 42, 4.2);
    enrolarHoriz(c, 3, 16, 0, 4.2, "#7b4a2a", "#3e2414");
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, 3.2, 0, TAU); c.fill(); c.stroke();

    // pescoço curvo ("pescoço de ganso")
    c.strokeStyle = pal.borda; c.lineWidth = 6.4;
    c.beginPath(); c.moveTo(38, 0); c.quadraticCurveTo(46, 0, 47, -6); c.stroke();
    c.strokeStyle = material === "wood" ? "#8b6540" : pal.base; c.lineWidth = 4.2;
    c.beginPath(); c.moveTo(38, 0); c.quadraticCurveTo(46, 0, 47, -6); c.stroke();
    c.strokeStyle = pal.brilho; c.lineWidth = 1;
    c.beginPath(); c.moveTo(40, -1.2); c.quadraticCurveTo(46.4, -1.4, 47.2, -6.4); c.stroke();

    // lâmina: placa trapezoidal com fio chanfrado e cantos pontiagudos
    const tracar = () => {
        c.beginPath();
        c.moveTo(43, -15);
        c.lineTo(50, -13.4);
        c.lineTo(58, -10);        // canto frontal superior (ponta)
        c.lineTo(58, 10);
        c.lineTo(50, 13.4);
        c.lineTo(43, 15);
        c.quadraticCurveTo(41.6, 0, 43, -15);
        c.closePath();
    };
    tracar();
    const g = c.createLinearGradient(43, 0, 58, 0);
    g.addColorStop(0, pal.sombra); g.addColorStop(0.55, pal.base); g.addColorStop(1, pal.luz);
    c.fillStyle = g; c.fill();
    c.save(); tracar(); c.clip();
    // bisel do fio
    c.fillStyle = pal.luz; c.globalAlpha = 0.85;
    c.beginPath(); c.moveTo(54, -11.6); c.lineTo(58, -10); c.lineTo(58, 10); c.lineTo(54, 11.6); c.closePath(); c.fill();
    c.globalAlpha = 1;
    c.fillStyle = "rgba(0,0,0,0.16)"; c.fillRect(43, 0, 16, 16);
    if (material === "wood") {
        c.strokeStyle = "rgba(40,22,8,0.38)"; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(44, -8); c.lineTo(56, -8.4); c.moveTo(44, 0); c.lineTo(56, 0); c.moveTo(44, 8); c.lineTo(56, 8.4); c.stroke();
    } else if (material === "stone") {
        c.strokeStyle = "rgba(20,28,30,0.45)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(47, -12); c.lineTo(50, -6); c.lineTo(48, -1); c.moveTo(52, 12); c.lineTo(50, 6); c.stroke();
    }
    c.restore();
    tracar(); c.strokeStyle = pal.borda; c.lineWidth = 1.5; c.stroke();
    // fio
    c.strokeStyle = "#ffffff"; c.globalAlpha = 0.9; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(58, -9.4); c.lineTo(58, 9.4); c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = "#ffffff";
    c.beginPath(); c.arc(57.6, -9.8, 1.2, 0, TAU); c.arc(57.6, 9.8, 1.2, 0, TAU); c.fill();

    // fixação do pescoço: virola metálica ou amarração
    if (material === "wood" || material === "stone") {
        c.fillStyle = "#b99a6c"; c.strokeStyle = "#4a3722"; c.lineWidth = 1;
        c.beginPath(); c.roundRect(41, -4, 5, 8, 1.4); c.fill(); c.stroke();
        c.strokeStyle = "rgba(74,55,34,0.85)"; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(42.4, -4); c.lineTo(43.4, 4); c.moveTo(44.4, -4); c.lineTo(45.4, 4); c.stroke();
    } else {
        rebite(c, 46, -7, 1.4, pal);
        rebite(c, 46, 7, 1.4, pal);
    }
    // virola no cabo
    c.fillStyle = pal.sombra; c.strokeStyle = pal.borda; c.lineWidth = 1.1;
    c.beginPath(); c.roundRect(31, -3.6, 5, 7.2, 1.4); c.fill(); c.stroke();
    if (material === "iron" || material === "gold") brilhoLamina(c, 58, -9, 58, 9, material === "gold" ? 0.8 : 0);
    if (material === "gold") brilhinho(c, 55, -8.5, 4, 0.9);
    c.restore();
}

// Tocha no eixo X (cabo de x=0 até comp, chama à frente)
export function desenharTocha(c, comp = 25) {
    const now = Date.now();
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    // brilho quente ao redor
    const gl = c.createRadialGradient(comp + 4, 0, 0, comp + 4, 0, 24);
    gl.addColorStop(0, "rgba(255,170,60,0.38)");
    gl.addColorStop(1, "rgba(255,120,30,0)");
    c.fillStyle = gl;
    c.beginPath(); c.arc(comp + 4, 0, 24, 0, TAU); c.fill();

    caboHoriz(c, 0, 0, comp + 2, 6);
    enrolarHoriz(c, 4, comp - 8, 0, 6, "#7b4a2a", "#3e2414");

    // cabeça de pano embebido em resina
    const g = c.createLinearGradient(0, -6.5, 0, 6.5);
    g.addColorStop(0, "#6b5a45"); g.addColorStop(0.5, "#3f3225"); g.addColorStop(1, "#1d150e");
    c.fillStyle = g; c.strokeStyle = "#140d08"; c.lineWidth = 1.3;
    c.beginPath(); c.ellipse(comp, 0, 6.6, 6.2, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = "rgba(190,160,110,0.5)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(comp - 3, -5); c.lineTo(comp - 1, 5); c.moveTo(comp + 1, -5.5); c.lineTo(comp + 3, 5.5); c.stroke();
    c.fillStyle = "rgba(255,120,30,0.5)";
    c.beginPath(); c.ellipse(comp + 3, 0, 3.4, 4.6, 0, 0, TAU); c.fill();

    // chama em camadas
    const f1 = Math.sin(now * 0.021) * 1.8;
    const f2 = Math.sin(now * 0.033 + 1.1) * 1.4;
    const f3 = Math.sin(now * 0.047 + 2.3) * 1.0;
    const alt = 1 + Math.sin(now * 0.017) * 0.08;
    gotaHoriz(c, comp + 2, 8, 20 * alt, f1, "#e65100");
    gotaHoriz(c, comp + 3, 6, 15 * alt, f2, "#ff9800");
    gotaHoriz(c, comp + 4, 3.8, 9.5 * alt, f3, "#fff176");
    c.fillStyle = "#ffffff";
    c.beginPath(); c.arc(comp + 5, 0, 1.8, 0, TAU); c.fill();

    // faíscas
    for (let k = 0; k < 3; k++) {
        const t = ((now * 0.0016 + k / 3) % 1);
        c.globalAlpha = (1 - t) * 0.9;
        c.fillStyle = k % 2 ? "#ffcc80" : "#ff8a3d";
        c.beginPath();
        c.arc(comp + 10 + t * 18, Math.sin(now * 0.01 + k * 2) * 4 * t + (k - 1) * 2.2, 1.3 * (1 - t) + 0.4, 0, TAU);
        c.fill();
    }
    c.globalAlpha = 1;
    c.restore();
}

// Vara de pesca no eixo X: ponta em x=85
export function desenharVaraPesca(c) {
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    // vara afilada
    const g = c.createLinearGradient(0, -3, 0, 3);
    g.addColorStop(0, "#b5733a"); g.addColorStop(0.5, "#8b4513"); g.addColorStop(1, "#5a2c0a");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -2.8); c.lineTo(85, -0.7); c.lineTo(85, 0.7); c.lineTo(0, 2.8);
    c.closePath(); c.fill();
    c.strokeStyle = "#3a1c06"; c.lineWidth = 1; c.stroke();

    // anéis de emenda
    c.fillStyle = "#2b2b2b";
    [28, 56].forEach(x => {
        const e = 2.8 - (2.1 * x) / 85;
        c.fillRect(x - 1.4, -e - 0.4, 2.8, (e + 0.4) * 2);
    });

    // cabo de cortiça
    const gc = c.createLinearGradient(0, -3.4, 0, 3.4);
    gc.addColorStop(0, "#e6c394"); gc.addColorStop(1, "#b88c5a");
    c.fillStyle = gc; c.strokeStyle = "#7a5530"; c.lineWidth = 1;
    c.beginPath(); c.roundRect(-3, -3.4, 25, 6.8, 3); c.fill(); c.stroke();
    c.strokeStyle = "rgba(122,85,48,0.6)"; c.lineWidth = 0.8;
    c.beginPath();
    for (let x = 3; x < 21; x += 4) { c.moveTo(x, -3.2); c.lineTo(x, 3.2); }
    c.stroke();

    // molinete
    c.fillStyle = "#37474f"; c.strokeStyle = "#1c262b"; c.lineWidth = 1;
    c.beginPath(); c.roundRect(11, 2.6, 5, 4, 1); c.fill(); c.stroke();
    c.fillStyle = "#cfd8dc";
    c.beginPath(); c.arc(13.5, 8.6, 4.6, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "#90a4ae";
    c.beginPath(); c.arc(13.5, 8.6, 2.6, 0, TAU); c.fill();
    c.strokeStyle = "#455a64"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(13.5, 8.6); c.lineTo(17.5, 11.6); c.stroke();
    c.fillStyle = "#ff7043";
    c.beginPath(); c.arc(17.8, 11.8, 1.3, 0, TAU); c.fill();

    // passadores de linha
    c.strokeStyle = "#cfd8dc"; c.lineWidth = 0.9;
    [[38, -1.8], [52, -1.5], [67, -1.2], [82, -1]].forEach(p => {
        c.beginPath(); c.arc(p[0], p[1], 1.4, 0, TAU); c.stroke();
    });
    c.fillStyle = "#cfd8dc";
    c.beginPath(); c.arc(85, 0, 1.4, 0, TAU); c.fill();
    c.restore();
}

// Flecha no eixo X (x -20..22)
export function desenharFlecha(c) {
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    // penas traseiras
    c.fillStyle = "#eceff1"; c.strokeStyle = "#90a4ae"; c.lineWidth = 0.9;
    [[-1, 1], [1, 1]].forEach(([lado]) => {
        c.beginPath();
        c.moveTo(-12, 0);
        c.lineTo(-20, lado * 6.2);
        c.lineTo(-14, lado * 6.6);
        c.lineTo(-7, 0);
        c.closePath(); c.fill(); c.stroke();
    });
    c.fillStyle = "#e53935";
    c.beginPath(); c.moveTo(-17, 0); c.lineTo(-20, 3.6); c.lineTo(-17.6, 3.8); c.lineTo(-14.4, 0); c.lineTo(-17.6, -3.8); c.lineTo(-20, -3.6); c.closePath(); c.globalAlpha = 0.9; c.fill(); c.globalAlpha = 1;

    // haste
    const g = c.createLinearGradient(0, -2, 0, 2);
    g.addColorStop(0, "#a1785a"); g.addColorStop(1, "#4e342e");
    c.fillStyle = g;
    c.beginPath(); c.roundRect(-20, -1.7, 33, 3.4, 1.7); c.fill();
    c.strokeStyle = "#2e1d12"; c.lineWidth = 0.8; c.stroke();

    // ponta de aço
    const gp = c.createLinearGradient(0, -6, 0, 6);
    gp.addColorStop(0, "#eceff1"); gp.addColorStop(0.5, "#90a4ae"); gp.addColorStop(1, "#546e7a");
    c.fillStyle = gp; c.strokeStyle = "#37474f"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(23, 0); c.lineTo(11, -6.4); c.lineTo(13.5, 0); c.lineTo(11, 6.4); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(21, -0.4); c.lineTo(13, -4.4); c.stroke();
    c.restore();
}

// Arco: origem no centro da corda, barriga voltada para +x, raio 25
export function desenharArco(c, tensao = 0, flechaEncaixada = false) {
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    // membros
    const tracar = () => {
        c.beginPath();
        c.arc(0, 0, 27, -Math.PI / 2, Math.PI / 2, false);
        c.arc(0, 0, 22.5, Math.PI / 2, -Math.PI / 2, true);
        c.closePath();
    };
    tracar();
    const g = c.createLinearGradient(0, 0, 28, 0);
    g.addColorStop(0, "#5e300c"); g.addColorStop(0.5, "#8b4513"); g.addColorStop(1, "#c08a4f");
    c.fillStyle = g; c.fill();
    c.strokeStyle = "#3a1c06"; c.lineWidth = 1.2; c.stroke();
    // veio claro nos membros
    c.strokeStyle = "rgba(255,225,170,0.45)"; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, 25, -1.35, -0.35); c.stroke();
    c.beginPath(); c.arc(0, 0, 25, 0.35, 1.35); c.stroke();

    // empunhadura de couro
    c.fillStyle = "#4e342e"; c.strokeStyle = "#241408"; c.lineWidth = 1.2;
    c.beginPath(); c.roundRect(21, -6.5, 8.5, 13, 2.5); c.fill(); c.stroke();
    c.strokeStyle = "#8d6e63"; c.lineWidth = 1;
    c.beginPath();
    for (let y = -4.5; y <= 5; y += 3) { c.moveTo(21.5, y); c.lineTo(29, y - 1.2); }
    c.stroke();

    // pontas (nocks)
    c.fillStyle = "#efe2c4"; c.strokeStyle = "#7a5530"; c.lineWidth = 0.9;
    [-1, 1].forEach(l => { c.beginPath(); c.arc(0, l * 25, 2.1, 0, TAU); c.fill(); c.stroke(); });

    // corda
    c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -25); c.lineTo(-tensao, 0); c.lineTo(0, 25); c.stroke();
    c.strokeStyle = "#f2eddc"; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(0, -25); c.lineTo(-tensao, 0); c.lineTo(0, 25); c.stroke();

    // flecha encaixada
    if (flechaEncaixada) {
        c.save();
        c.translate(-tensao + 20, 0);
        desenharFlecha(c);
        c.restore();
    }
    c.restore();
}

// ═══════════════════════════════════════════════════════════════════════════
// 🏕️ CONSTRUÇÕES
// ═══════════════════════════════════════════════════════════════════════════
export function desenharMarcadorBase(c, cor) {
    const cc = cor || "#bdc3c7";
    const agora = Date.now();
    c.save();
    c.lineJoin = "round";

    // anel de terra tracejado girando devagar
    c.save();
    c.translate(0, 10);
    c.globalAlpha = 0.55;
    c.strokeStyle = cc; c.lineWidth = 2;
    c.setLineDash([6, 5]);
    c.lineDashOffset = -agora * 0.01;
    c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.restore();

    // monte de terra + pedras empilhadas
    c.fillStyle = "#5d4037";
    c.beginPath(); c.ellipse(0, 12, 15, 6.4, 0, 0, TAU); c.fill();
    [[-7, 10, 6.6, 4.4, "#8a8782"], [7, 10.5, 6, 4, "#77746f"], [0, 7.5, 6.4, 4.2, "#9a9791"]].forEach(p => {
        c.fillStyle = p[4]; c.strokeStyle = "#3e3b38"; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(p[0], p[1], p[2], p[3], 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,255,255,0.22)";
        c.beginPath(); c.ellipse(p[0] - 1.5, p[1] - 1.2, p[2] * 0.4, p[3] * 0.35, 0, 0, TAU); c.fill();
    });

    // mastro com veios e ponteira metálica
    const gm = c.createLinearGradient(-2.4, 0, 2.4, 0);
    gm.addColorStop(0, "#a98467"); gm.addColorStop(0.5, "#8d6e63"); gm.addColorStop(1, "#5d4037");
    c.fillStyle = gm; c.strokeStyle = "#3e2723"; c.lineWidth = 1.2;
    c.beginPath(); c.roundRect(-2.4, -26, 4.8, 36, 2); c.fill(); c.stroke();
    c.fillStyle = "#cfd8dc"; c.strokeStyle = "#455a64"; c.lineWidth = 1;
    c.beginPath(); c.arc(0, -27.5, 3.2, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.beginPath(); c.arc(-1, -28.5, 1, 0, TAU); c.fill();

    // bandeira ondulando
    const pts = 9;
    const topo = [], base = [];
    for (let i = 0; i <= pts; i++) {
        const t = i / pts;
        const w = Math.sin(agora * 0.006 + t * 4.2) * 3.2 * t;
        topo.push([2.4 + 25 * t, -26 + 8 * t + w]);
        base.push([2.4 + 25 * t, -10 - 8 * t + w]);
    }
    c.beginPath();
    c.moveTo(topo[0][0], topo[0][1]);
    for (let i = 1; i <= pts; i++) c.lineTo(topo[i][0], topo[i][1]);
    for (let i = pts; i >= 0; i--) c.lineTo(base[i][0], base[i][1]);
    c.closePath();
    c.fillStyle = cc; c.fill();
    c.save();
    c.clip();
    c.fillStyle = "rgba(0,0,0,0.20)";
    c.beginPath();
    c.moveTo(base[0][0], base[0][1]);
    for (let i = 1; i <= pts; i++) c.lineTo(base[i][0], base[i][1]);
    for (let i = pts; i >= 0; i--) c.lineTo((topo[i][0] + base[i][0]) / 2, (topo[i][1] + base[i][1]) / 2);
    c.closePath(); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo((topo[0][0] + base[0][0]) / 2, (topo[0][1] + base[0][1]) / 2);
    for (let i = 1; i <= pts - 1; i++) c.lineTo((topo[i][0] + base[i][0]) / 2, (topo[i][1] + base[i][1]) / 2);
    c.stroke();
    // emblema
    c.fillStyle = "rgba(255,255,255,0.75)";
    const ex = (topo[2][0] + base[2][0]) / 2 + 0.5, ey = (topo[2][1] + base[2][1]) / 2;
    c.beginPath(); c.arc(ex, ey, 2.6, 0, TAU); c.fill();
    c.restore();
    c.strokeStyle = "rgba(0,0,0,0.45)"; c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(topo[0][0], topo[0][1]);
    for (let i = 1; i <= pts; i++) c.lineTo(topo[i][0], topo[i][1]);
    for (let i = pts; i >= 0; i--) c.lineTo(base[i][0], base[i][1]);
    c.closePath(); c.stroke();
    c.restore();
}

export function desenharCabana(c) {
    const w = 58, h = 46, base = h * 0.6;
    const agora = Date.now();
    c.save();
    c.lineJoin = "round";

    // chaminé de pedra (atrás do telhado) + fumaça
    c.fillStyle = "#7b7f83"; c.strokeStyle = "#3d4144"; c.lineWidth = 1.6;
    c.beginPath(); c.rect(15, -44, 12, 24); c.fill(); c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.8;
    c.beginPath();
    for (let y = -39, i = 0; y < -20; y += 5, i++) {
        c.moveTo(15, y); c.lineTo(27, y);
        c.moveTo(i % 2 ? 19 : 23, y); c.lineTo(i % 2 ? 19 : 23, y + 5);
    }
    c.stroke();
    c.fillStyle = "#565a5e"; c.strokeStyle = "#3d4144"; c.lineWidth = 1.4;
    c.beginPath(); c.rect(13, -47, 16, 4); c.fill(); c.stroke();
    for (let k = 0; k < 3; k++) {
        const t = ((agora * 0.0004 + k / 3) % 1);
        const sx = 21 + Math.sin(t * 5 + k) * 4 + t * 8;
        const sy = -52 - t * 30;
        c.fillStyle = `rgba(225,225,225,${(1 - t) * 0.5})`;
        c.beginPath(); c.arc(sx, sy, 3 + t * 7, 0, TAU); c.fill();
    }

    // fundação de pedras
    for (let x = -52; x <= 52; x += 13) {
        c.fillStyle = (x / 13) % 2 ? "#8a8782" : "#77746f";
        c.strokeStyle = "#3e3b38"; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(x, base + 1.5, 8, 4.4, 0, 0, TAU); c.fill(); c.stroke();
    }

    // telhado em telhas de madeira (duas águas, com luz e sombra)
    const agua = (lado) => {
        c.save();
        c.beginPath(); c.moveTo(0, -h); c.lineTo(lado * w, base); c.lineTo(0, base); c.closePath(); c.clip();
        const g = c.createLinearGradient(0, -h, lado * w, base);
        if (lado < 0) { g.addColorStop(0, "#8d6e63"); g.addColorStop(1, "#6b4f43"); }
        else { g.addColorStop(0, "#b39a8f"); g.addColorStop(1, "#8f766b"); }
        c.fillStyle = g; c.fillRect(Math.min(0, lado * w), -h, w, h + base);
        const fileiras = 8;
        for (let f = 1; f <= fileiras; f++) {
            const y = -h + ((base + h) * f) / fileiras;
            for (let sx = f % 2 ? 0 : 5.5; sx < w + 6; sx += 11) {
                c.beginPath();
                c.arc(lado * sx, y - 5.5, 5.5, 0, Math.PI);
                c.fillStyle = (Math.floor(sx / 11) + f) % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
                c.fill();
                c.strokeStyle = "rgba(62,39,35,0.55)"; c.lineWidth = 1.1;
                c.stroke();
            }
        }
        c.restore();
    };
    agua(-1);
    agua(1);

    // contorno e cumeeira
    c.strokeStyle = "#4e342e"; c.lineWidth = 3.2; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-w, base); c.lineTo(0, -h); c.lineTo(w, base); c.closePath(); c.stroke();
    c.strokeStyle = "rgba(62,39,35,0.7)"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -h); c.lineTo(0, base); c.stroke();
    c.fillStyle = "#6d4c41"; c.strokeStyle = "#3e2723"; c.lineWidth = 1.3;
    c.beginPath(); c.arc(0, -h + 1, 3.4, 0, TAU); c.fill(); c.stroke();

    // janelas acesas
    [-27, 27].forEach(wx => {
        const gj = c.createRadialGradient(wx, 6, 0, wx, 6, 8);
        gj.addColorStop(0, "rgba(255,210,120,0.35)"); gj.addColorStop(1, "rgba(255,210,120,0)");
        c.fillStyle = gj; c.beginPath(); c.arc(wx, 6, 8, 0, TAU); c.fill();
        const luz = 0.82 + 0.18 * Math.sin(agora * 0.011 + wx);
        c.fillStyle = `rgba(255,${Math.round(190 + 30 * luz)},${Math.round(90 + 40 * luz)},1)`; c.strokeStyle = "#3e2723"; c.lineWidth = 1.8;
        c.beginPath(); c.arc(wx, 6, 5, 0, TAU); c.fill(); c.stroke();
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(wx - 5, 6); c.lineTo(wx + 5, 6); c.moveTo(wx, 1); c.lineTo(wx, 11); c.stroke();
    });

    // porta em arco com tábuas
    c.fillStyle = "#3e2723"; c.strokeStyle = "#241410"; c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-15, base); c.lineTo(-15, 4);
    c.quadraticCurveTo(0, -22, 15, 4);
    c.lineTo(15, base); c.closePath(); c.fill(); c.stroke();
    c.save();
    c.beginPath();
    c.moveTo(-14, base); c.lineTo(-14, 4); c.quadraticCurveTo(0, -20, 14, 4); c.lineTo(14, base); c.closePath(); c.clip();
    c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-7, -20); c.lineTo(-7, base); c.moveTo(0, -20); c.lineTo(0, base); c.moveTo(7, -20); c.lineTo(7, base); c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.10)";
    c.beginPath(); c.moveTo(-6, -20); c.lineTo(-6, base); c.moveTo(1, -20); c.lineTo(1, base); c.moveTo(8, -20); c.lineTo(8, base); c.stroke();
    c.fillStyle = "#37474f";
    c.fillRect(-14, 6, 28, 2.6); c.fillRect(-14, 18, 28, 2.6);
    c.restore();
    c.fillStyle = "#f1c40f"; c.strokeStyle = "#7d6608"; c.lineWidth = 1;
    c.beginPath(); c.arc(9, 14, 1.9, 0, TAU); c.fill(); c.stroke();

    // degrau
    c.fillStyle = "#8a8782"; c.strokeStyle = "#3e3b38"; c.lineWidth = 1.2;
    c.beginPath(); c.roundRect(-17, base - 1, 34, 5, 2); c.fill(); c.stroke();

    // bandeira no topo
    c.fillStyle = "#5d4037"; c.fillRect(-1, -h - 14, 2, 14);
    const wv = Math.sin(agora * 0.007) * 2.2;
    c.fillStyle = "#e74c3c"; c.strokeStyle = "#7b241c"; c.lineWidth = 1;
    c.beginPath();
    c.moveTo(1, -h - 14);
    c.quadraticCurveTo(8, -h - 15 + wv, 15, -h - 9 + wv * 0.6);
    c.quadraticCurveTo(8, -h - 8 + wv, 1, -h - 4);
    c.closePath(); c.fill(); c.stroke();
    c.restore();
}

export function desenharCama(c) {
    c.save();
    c.lineJoin = "round";

    // estrutura de madeira
    const gm = c.createLinearGradient(-18, 0, 18, 0);
    gm.addColorStop(0, "#8a6246"); gm.addColorStop(0.5, "#6d4c41"); gm.addColorStop(1, "#52372c");
    c.fillStyle = gm; c.strokeStyle = "#3e2723"; c.lineWidth = 2;
    c.beginPath(); c.roundRect(-18, -28, 36, 56, 3); c.fill(); c.stroke();

    // cabeceira com pontas torneadas
    c.fillStyle = "#5d4037";
    c.beginPath(); c.roundRect(-19, -32, 38, 8, 3); c.fill(); c.stroke();
    [-17, 17].forEach(x => {
        c.fillStyle = "#8d6e63";
        c.beginPath(); c.arc(x, -32, 3, 0, TAU); c.fill(); c.stroke();
    });
    c.strokeStyle = "rgba(255,255,255,0.15)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-14, -29); c.lineTo(14, -29); c.stroke();
    // peseira
    c.fillStyle = "#5d4037"; c.strokeStyle = "#3e2723"; c.lineWidth = 1.6;
    c.beginPath(); c.roundRect(-19, 25, 38, 5, 2); c.fill(); c.stroke();

    // colchão
    const gc = c.createLinearGradient(0, -24, 0, 24);
    gc.addColorStop(0, "#f7f4ed"); gc.addColorStop(1, "#dcd7ca");
    c.fillStyle = gc; c.strokeStyle = "#a89f8a"; c.lineWidth = 1;
    c.beginPath(); c.roundRect(-14.5, -24, 29, 49, 3); c.fill(); c.stroke();

    // travesseiro com costura
    const gt = c.createLinearGradient(0, -22, 0, -11);
    gt.addColorStop(0, "#ffffff"); gt.addColorStop(1, "#e3e8ec");
    c.fillStyle = gt; c.strokeStyle = "#aeb8bf"; c.lineWidth = 1;
    c.beginPath(); c.roundRect(-11.5, -22, 23, 12, 5); c.fill(); c.stroke();
    c.strokeStyle = "rgba(120,135,145,0.55)"; c.lineWidth = 0.8;
    c.setLineDash([2, 1.6]);
    c.beginPath(); c.roundRect(-9.5, -20, 19, 8, 3.5); c.stroke();
    c.setLineDash([]);
    c.fillStyle = "rgba(0,0,0,0.06)";
    c.beginPath(); c.ellipse(0, -16, 6, 2.6, 0, 0, TAU); c.fill();

    // cobertor xadrez
    const gb = c.createLinearGradient(0, -6, 0, 24);
    gb.addColorStop(0, "#d6453a"); gb.addColorStop(1, "#a52e25");
    c.fillStyle = gb; c.strokeStyle = "#6b1a14"; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(-14.5, -6, 29, 31, 3); c.fill(); c.stroke();
    c.save();
    c.beginPath(); c.roundRect(-14.5, -6, 29, 31, 3); c.clip();
    c.strokeStyle = "rgba(255,255,255,0.20)"; c.lineWidth = 1.4;
    c.beginPath();
    for (let x = -9; x <= 9; x += 6) { c.moveTo(x, -6); c.lineTo(x, 25); }
    for (let y = 2; y <= 22; y += 6) { c.moveTo(-14.5, y); c.lineTo(14.5, y); }
    c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.18)"; c.lineWidth = 1;
    c.beginPath();
    for (let x = -6; x <= 12; x += 6) { c.moveTo(x, -6); c.lineTo(x, 25); }
    c.stroke();
    // dobra do cobertor
    c.fillStyle = "#f0675b"; c.fillRect(-15, -6, 30, 7);
    c.fillStyle = "rgba(0,0,0,0.18)"; c.fillRect(-15, 1, 30, 1.6);
    c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 0.9;
    c.setLineDash([2.4, 2]);
    c.beginPath(); c.moveTo(-12, -3); c.lineTo(12, -3); c.stroke();
    c.setLineDash([]);
    c.restore();
    c.strokeStyle = "#6b1a14"; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(-14.5, -6, 29, 31, 3); c.stroke();
    // franjas
    c.strokeStyle = "#f1c40f"; c.lineWidth = 1;
    c.beginPath();
    for (let x = -12; x <= 12; x += 3) { c.moveTo(x, 25); c.lineTo(x, 27.5); }
    c.stroke();
    c.restore();
}

export function desenharBau(c) {
    c.save();
    c.translate(0, 2);
    c.lineJoin = "round";

    // corpo com tábuas verticais
    const gc = c.createLinearGradient(0, -2, 0, 20);
    gc.addColorStop(0, "#9a6234"); gc.addColorStop(1, "#6e4220");
    c.fillStyle = gc;
    c.fillRect(-22, -2, 44, 22);
    c.strokeStyle = "rgba(40,22,8,0.55)"; c.lineWidth = 1.2;
    c.beginPath();
    for (let i = 1; i < 5; i++) { const x = -22 + (44 / 5) * i; c.moveTo(x, -2); c.lineTo(x, 20); }
    c.stroke();
    c.strokeStyle = "rgba(255,225,170,0.14)"; c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < 5; i++) { const x = -22 + (44 / 5) * i + 2; c.moveTo(x, 0); c.lineTo(x, 18); }
    c.stroke();

    // tampa arredondada
    const tampa = () => {
        c.beginPath();
        c.moveTo(-22, -2); c.lineTo(-22, -10);
        c.quadraticCurveTo(0, -26, 22, -10);
        c.lineTo(22, -2); c.closePath();
    };
    tampa();
    const gt = c.createLinearGradient(0, -20, 0, -2);
    gt.addColorStop(0, "#d19a52"); gt.addColorStop(1, "#a8703a");
    c.fillStyle = gt; c.fill();
    c.save();
    tampa(); c.clip();
    c.strokeStyle = "rgba(60,35,15,0.5)"; c.lineWidth = 1;
    c.beginPath();
    for (let i = 1; i < 5; i++) { const x = -22 + (44 / 5) * i; c.moveTo(x, -22); c.lineTo(x, -2); }
    c.stroke();
    c.strokeStyle = "rgba(255,240,200,0.4)"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-17, -10); c.quadraticCurveTo(0, -22, 17, -10); c.stroke();
    c.restore();

    // cantoneiras e faixas metálicas
    [-18, 13].forEach(x => {
        const gf = c.createLinearGradient(x, 0, x + 5, 0);
        gf.addColorStop(0, "#90a4ae"); gf.addColorStop(0.5, "#78909c"); gf.addColorStop(1, "#546e7a");
        c.fillStyle = gf;
        c.fillRect(x, -14, 5, 34);
        c.strokeStyle = "#37474f"; c.lineWidth = 1; c.strokeRect(x, -14, 5, 34);
        c.fillStyle = "#cfd8dc";
        [-10, 4, 15].forEach(y => { c.beginPath(); c.arc(x + 2.5, y, 1, 0, TAU); c.fill(); });
    });

    // contorno
    c.strokeStyle = "#4e2c10"; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-22, 20); c.lineTo(-22, -10);
    c.quadraticCurveTo(0, -26, 22, -10);
    c.lineTo(22, 20); c.closePath(); c.stroke();
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(-22, -2); c.lineTo(22, -2); c.stroke();

    // fechadura dourada
    const gl = c.createLinearGradient(-5, -7, 5, 5);
    gl.addColorStop(0, "#fff0a0"); gl.addColorStop(1, "#c79a10");
    c.fillStyle = gl; c.strokeStyle = "#6b4a00"; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(-5.5, -7.5, 11, 13, 2.5); c.fill(); c.stroke();
    c.fillStyle = "#2b2b2b";
    c.beginPath(); c.arc(0, -2, 2, 0, TAU); c.fill();
    c.fillRect(-0.8, -2, 1.6, 5);
    brilhinho(c, 4, -7, 5, 0.9);
    // frestas com moedas douradas aparecendo
    c.fillStyle = "rgba(241,196,15,0.75)";
    c.fillRect(-12, -3, 3, 1.2); c.fillRect(9, -3, 3, 1.2);
    c.restore();
}

export function desenharSacola(c) {
    const agora = Date.now();
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";

    // sombra de contato
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.beginPath(); c.ellipse(1, 17, 15, 4.4, 0, 0, TAU); c.fill();

    // corpo de couro
    const g = c.createRadialGradient(-5, -2, 2, 0, 4, 20);
    g.addColorStop(0, "#c2a79a"); g.addColorStop(1, "#8d6e63");
    c.fillStyle = g;
    c.beginPath(); c.ellipse(0, 4, 17, 15, 0, 0, TAU); c.fill();
    c.strokeStyle = "#5d4037"; c.lineWidth = 2.5; c.stroke();

    // costuras
    c.strokeStyle = "rgba(62,39,35,0.6)"; c.lineWidth = 1;
    c.setLineDash([2.4, 2]);
    c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(-3, 6, 0, 18); c.stroke();
    c.setLineDash([]);
    // remendo
    c.fillStyle = "#6d4c41";
    c.beginPath(); c.roundRect(3, 5, 8, 7, 1.5); c.fill();
    c.strokeStyle = "rgba(230,200,160,0.8)"; c.lineWidth = 0.8;
    c.setLineDash([1.6, 1.4]);
    c.beginPath(); c.roundRect(3.8, 5.8, 6.4, 5.4, 1); c.stroke();
    c.setLineDash([]);

    // pescoço amarrado + babado
    c.fillStyle = "#7b5b4f";
    c.beginPath(); c.moveTo(-8, -7); c.lineTo(8, -7); c.lineTo(6, -14); c.lineTo(-6, -14); c.closePath(); c.fill();
    c.strokeStyle = "#5d4037"; c.lineWidth = 2; c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-3, -8); c.lineTo(-2.5, -13); c.moveTo(3, -8); c.lineTo(2.5, -13); c.stroke();

    // corda dourada com nó e pontas
    c.strokeStyle = "#f1c40f"; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(-8, -9); c.quadraticCurveTo(0, -6.5, 8, -9); c.stroke();
    c.strokeStyle = "#a67c00"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-8, -8.4); c.quadraticCurveTo(0, -5.9, 8, -8.4); c.stroke();
    c.strokeStyle = "#f1c40f"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(1, -8); c.quadraticCurveTo(5, -3, 3, 0); c.moveTo(0, -8); c.quadraticCurveTo(-4, -3, -3, 1); c.stroke();
    c.fillStyle = "#ffe066"; c.strokeStyle = "#a67c00"; c.lineWidth = 1;
    c.beginPath(); c.arc(0, -8, 2.2, 0, TAU); c.fill(); c.stroke();

    // brilho do couro
    c.fillStyle = "rgba(255,255,255,0.18)";
    c.beginPath(); c.ellipse(-6, 0, 4, 7, 0.3, 0, TAU); c.fill();

    // faísca chamando atenção
    c.save();
    c.translate(10, -10 + Math.sin(agora * 0.004) * 1.2);
    brilhinho(c, 0, 0, 5, 0.4);
    c.restore();
    c.restore();
}

export function desenharLapide(c) {
    const agora = Date.now();
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    // Monte de terra remexida com torrões e tufos de grama
    c.fillStyle = "#5d4037";
    c.beginPath(); c.ellipse(0, 14, 20, 7, 0, 0, TAU); c.fill();
    c.fillStyle = "#4e342e";
    c.beginPath(); c.ellipse(-3, 14.5, 12, 4, 0.1, 0, TAU); c.fill();
    c.fillStyle = "#6d4c41";
    [[-13, 13.5, 2.4, 1.4], [12, 15, 2.2, 1.3], [6, 17.2, 1.8, 1.1], [-6, 17.4, 1.6, 1]].forEach(([x, y, rx, ry]) => {
        c.beginPath(); c.ellipse(x, y, rx, ry, 0.3, 0, TAU); c.fill();
    });
    c.strokeStyle = "#43a047"; c.lineWidth = 1.4;
    [[-17, 13.5], [16, 14.5], [-9.5, 18.4], [10, 18.8]].forEach(([x, y]) => {
        c.beginPath();
        c.moveTo(x, y); c.quadraticCurveTo(x - 1, y - 3, x - 2.5, y - 4.5);
        c.moveTo(x, y); c.quadraticCurveTo(x + 0.5, y - 3.4, x + 1.6, y - 5);
        c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - 2, x + 4, y - 3);
        c.stroke();
    });

    // Lápide de pedra levemente torta, com chanfro iluminado
    c.save();
    c.translate(0, 13); c.rotate(-0.035); c.translate(0, -13);

    const tracarLapide = (ins = 0) => {
        c.beginPath();
        c.moveTo(-14 + ins, 13);
        c.lineTo(-14 + ins, -8);
        c.arc(0, -8, 14 - ins, Math.PI, 0, false);
        c.lineTo(14 - ins, 13);
        c.closePath();
    };

    // sombra projetada pela pedra
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.beginPath(); c.ellipse(6, 13, 17, 4.5, 0, 0, TAU); c.fill();

    const g = c.createLinearGradient(-14, -22, 14, 14);
    g.addColorStop(0, "#bcc4cc");
    g.addColorStop(0.55, "#84919a");
    g.addColorStop(1, "#4f5d69");
    c.fillStyle = g;
    c.strokeStyle = "#2c3e50";
    c.lineWidth = 2.4;
    tracarLapide();
    c.fill();
    c.stroke();

    c.save();
    tracarLapide();
    c.clip();
    // faixa de luz na esquerda e sombra na direita (volume)
    c.fillStyle = "rgba(255,255,255,0.20)";
    c.fillRect(-14, -24, 6, 40);
    c.fillStyle = "rgba(0,0,0,0.20)";
    c.fillRect(8, -24, 8, 40);
    // textura de pedra (poros)
    c.fillStyle = "rgba(30,40,50,0.22)";
    [[-6, -16, 0.9], [5, -12, 0.7], [-2, 8, 0.8], [8, 5, 0.9], [-9, 2, 0.7], [3, -19, 0.7]].forEach(([x, y, r]) => {
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    });
    // líquen claro no topo
    c.fillStyle = "rgba(190, 205, 150, 0.35)";
    c.beginPath(); c.ellipse(-6, -17, 3.4, 1.6, -0.5, 0, TAU); c.ellipse(7, -15, 2, 1.1, 0.4, 0, TAU); c.fill();
    c.restore();

    // borda interna chanfrada
    c.strokeStyle = "rgba(255,255,255,0.26)"; c.lineWidth = 1.2;
    tracarLapide(3);
    c.stroke();

    // rachadura com lasca
    c.strokeStyle = "rgba(30,40,50,0.5)"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(8, -18); c.lineTo(4.5, -11.5); c.lineTo(7, -8); c.lineTo(5, -4.5); c.stroke();
    c.beginPath(); c.moveTo(4.5, -11.5); c.lineTo(1.5, -10.5); c.stroke();

    // cruz entalhada (sulco escuro + brilho abaixo)
    const cruz = () => {
        c.beginPath();
        c.moveTo(0, -17); c.lineTo(0, -6);
        c.moveTo(-3.8, -13.2); c.lineTo(3.8, -13.2);
    };
    c.lineWidth = 2;
    c.strokeStyle = "rgba(255,255,255,0.28)";
    c.save(); c.translate(0.7, 0.9); cruz(); c.stroke(); c.restore();
    c.strokeStyle = "rgba(28,38,48,0.7)";
    cruz(); c.stroke();

    // inscrição R.I.P entalhada
    c.font = "bold 9px Arial";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.fillText("R.I.P", 0.7, 2.6);
    c.fillStyle = "#2c3e50";
    c.fillText("R.I.P", 0, 1.8);

    // musgo escorrendo na base e trepadeira
    c.fillStyle = "rgba(46, 125, 50, 0.62)";
    c.beginPath(); c.ellipse(-9, 11, 4.8, 2.3, -0.2, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(-4, 12, 3, 1.5, 0.1, 0, TAU); c.fill();
    c.strokeStyle = "rgba(46, 125, 50, 0.8)"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-12, 10); c.quadraticCurveTo(-13.5, 3, -11, -3); c.stroke();
    c.fillStyle = "#43a047";
    [[-13.2, 6], [-12.8, 0.5], [-11.4, -3]].forEach(([x, y]) => {
        c.beginPath(); c.ellipse(x, y, 1.9, 1, 0.6, 0, TAU); c.fill();
    });
    c.restore();

    // base de pedra assentada no chão
    c.fillStyle = "#6c7a80"; c.strokeStyle = "#2c3e50"; c.lineWidth = 1.6;
    c.beginPath(); c.roundRect(-17, 10.5, 34, 6, 2); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.2)";
    c.fillRect(-15.5, 11.2, 31, 1.3);

    // buquê de flores murchando à esquerda
    c.strokeStyle = "#2e7d32"; c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-20, 15); c.quadraticCurveTo(-21.5, 11, -22, 8.5);
    c.moveTo(-20, 15); c.quadraticCurveTo(-19.5, 10, -18, 6.5);
    c.moveTo(-20, 15); c.quadraticCurveTo(-17.5, 12, -15.5, 9.5);
    c.stroke();
    c.fillStyle = "#43a047";
    c.beginPath(); c.ellipse(-21, 12, 2.2, 1, -0.9, 0, TAU); c.ellipse(-17.5, 12.5, 2.2, 1, 0.7, 0, TAU); c.fill();
    [["#e57373", -22, 8], ["#fff176", -18, 6], ["#f8bbd0", -15.5, 9]].forEach(([cor, x, y]) => {
        c.fillStyle = cor; c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.7;
        for (let p = 0; p < 5; p++) {
            const a = (TAU / 5) * p + 0.4;
            c.beginPath(); c.ellipse(x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9 + 0.4, 1.5, 1.1, a, 0, TAU); c.fill(); c.stroke();
        }
        c.fillStyle = "#f9a825";
        c.beginPath(); c.arc(x, y + 0.4, 1, 0, TAU); c.fill();
    });
    // pétala caída
    c.fillStyle = "#e57373";
    c.beginPath(); c.ellipse(-12.5, 17.2, 1.4, 0.8, 0.4, 0, TAU); c.fill();

    // vela acesa à direita, tremulando
    const fl = 1 + Math.sin(agora * 0.017 + 1.3) * 0.18 + Math.sin(agora * 0.041) * 0.1;
    const brilho = c.createRadialGradient(19.5, 7, 0, 19.5, 7, 15 * fl);
    brilho.addColorStop(0, "rgba(255, 200, 100, 0.42)");
    brilho.addColorStop(1, "rgba(255, 140, 40, 0)");
    c.fillStyle = brilho;
    c.beginPath(); c.arc(19.5, 7, 15 * fl, 0, TAU); c.fill();
    c.fillStyle = "#f3e9d2"; c.strokeStyle = "#8d7b5a"; c.lineWidth = 1;
    c.beginPath(); c.roundRect(17, 9, 5, 7.5, 1.2); c.fill(); c.stroke();
    c.fillStyle = "#e5d3a6";
    c.beginPath(); c.ellipse(19.5, 9, 2.5, 1, 0, 0, TAU); c.fill();
    c.strokeStyle = "#3e2723"; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(19.5, 9); c.lineTo(19.5, 7.6); c.stroke();
    const bal = Math.sin(agora * 0.012) * 0.7;
    c.fillStyle = "#ff9800";
    c.beginPath();
    c.moveTo(19.5, 8);
    c.bezierCurveTo(17.4, 6.4, 18.4 + bal * 0.3, 4.8, 19.5 + bal, 2.8 * (2 - fl));
    c.bezierCurveTo(20.8 + bal * 0.3, 4.8, 21.6, 6.4, 19.5, 8);
    c.fill();
    c.fillStyle = "#ffe082";
    c.beginPath(); c.ellipse(19.5 + bal * 0.3, 6.1, 0.9, 1.7, 0, 0, TAU); c.fill();

    c.restore();
}

// Fogueira: fogueira comum (sem pedras) ou fogueira melhorada de carvão (com anel de pedras + carvão)
export function desenharFogueiraTroncos(c, comPedras = false) {
    const agora = Date.now();
    c.save();
    c.lineJoin = "round";

    if (comPedras) {
        // pedras em volta (Fogueira de Carvão)
        const N = 10;
        for (let i = 0; i < N; i++) {
            const a = (TAU / N) * i + 0.2;
            const px = Math.cos(a) * 26, py = Math.sin(a) * 25;
            c.fillStyle = i % 2 ? "#8f9a9c" : "#78848a";
            c.strokeStyle = "#3e484b"; c.lineWidth = 1.5;
            c.beginPath(); c.ellipse(px, py, 6.4, 4.8, a, 0, TAU); c.fill(); c.stroke();
            c.fillStyle = "rgba(255,255,255,0.22)";
            c.beginPath(); c.ellipse(px - 1.4, py - 1.4, 2.6, 1.6, a, 0, TAU); c.fill();
        }
    }

    // cinzas e carvão
    const gc = c.createRadialGradient(0, 0, 2, 0, 0, 20);
    gc.addColorStop(0, "rgba(40,30,24,0.9)"); gc.addColorStop(1, "rgba(30,24,20,0)");
    c.fillStyle = gc;
    c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill();

    // toras
    [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].forEach((ang, i) => {
        c.save();
        c.rotate(ang);
        const g = c.createLinearGradient(0, -4.6, 0, 4.6);
        g.addColorStop(0, i % 2 ? "#7b5236" : "#6d4c41");
        g.addColorStop(0.5, "#5d4037");
        g.addColorStop(1, "#3e2a20");
        c.fillStyle = g; c.strokeStyle = "#2b1a12"; c.lineWidth = 1.4;
        c.beginPath(); c.roundRect(-22, -4.6, 44, 9.2, 4.2); c.fill(); c.stroke();
        // casca
        c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(-17, -1.6); c.lineTo(-6, -1.2); c.moveTo(4, 1.8); c.lineTo(16, 1.5); c.moveTo(-12, 2.4); c.lineTo(-2, 2.7); c.stroke();
        // carbonizado no centro
        const gk = c.createLinearGradient(-22, 0, 22, 0);
        gk.addColorStop(0, "rgba(0,0,0,0)"); gk.addColorStop(0.5, "rgba(0,0,0,0.5)"); gk.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = gk; c.fillRect(-22, -4.4, 44, 8.8);
        // pontas cortadas
        [-1, 1].forEach(l => {
            c.fillStyle = "#d2a679"; c.strokeStyle = "#8a6240"; c.lineWidth = 0.9;
            c.beginPath(); c.ellipse(l * 21.2, 0, 2.2, 3.8, 0, 0, TAU); c.fill(); c.stroke();
            c.beginPath(); c.ellipse(l * 21.2, 0, 1, 1.9, 0, 0, TAU); c.stroke();
        });
        c.restore();
    });

    if (comPedras) {
        // pedaços de carvão em brasa no miolo
        [[-6, -3], [5, -4], [-3, 5], [6, 4], [0, 0]].forEach(([cx, cy], k) => {
            c.fillStyle = k % 2 ? "#1f2428" : "#2b3036";
            c.strokeStyle = "#ff6d00"; c.lineWidth = 0.9;
            c.beginPath(); c.ellipse(cx, cy, 4.2, 3.1, k, 0, TAU); c.fill(); c.stroke();
        });
    }

    // brasas no miolo
    const p = 0.5 + 0.5 * Math.sin(agora * 0.006);
    const gb = c.createRadialGradient(0, 0, 0, 0, 0, comPedras ? 15 : 11);
    gb.addColorStop(0, `rgba(255,150,40,${(comPedras ? 0.65 : 0.45) + 0.3 * p})`);
    gb.addColorStop(1, "rgba(255,80,10,0)");
    c.fillStyle = gb;
    c.beginPath(); c.arc(0, 0, comPedras ? 15 : 11, 0, TAU); c.fill();
    c.restore();
}

// Cerca de estacas: x -22..22, y -28..10. dano = 0..1 (rachaduras)
export function desenharCercaCorpo(c, dano = 0) {
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";

    // monte de terra
    c.fillStyle = "rgba(60,40,25,0.35)";
    c.beginPath(); c.ellipse(0, 10, 25, 4.6, 0, 0, TAU); c.fill();

    // tufos de grama e pedrinhas na base
    c.strokeStyle = "#4f9a3c"; c.lineWidth = 1.5;
    [[-21, 10], [-9, 11], [8, 11], [21, 10]].forEach(([gx, gy]) => {
        c.beginPath();
        c.moveTo(gx - 2.4, gy); c.lineTo(gx - 3.4, gy - 5);
        c.moveTo(gx, gy); c.lineTo(gx + 0.4, gy - 6.4);
        c.moveTo(gx + 2.4, gy); c.lineTo(gx + 3.6, gy - 4.6);
        c.stroke();
    });
    c.fillStyle = "#9aa3a6"; c.strokeStyle = "#4a5356"; c.lineWidth = 1;
    c.beginPath(); c.ellipse(-3.5, 11, 3, 1.8, 0, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(14, 11.5, 2.2, 1.4, 0, 0, TAU); c.fill(); c.stroke();

    // estacas afiadas (bordas em ±19 para encostar e fechar cantos de 90°)
    [-19, 0, 19].forEach((posX, i) => {
        const gs = c.createLinearGradient(posX - 4.5, 0, posX + 4.5, 0);
        gs.addColorStop(0, "#7e5a45"); gs.addColorStop(0.5, "#6d4c41"); gs.addColorStop(1, "#4a342b");
        c.fillStyle = gs; c.strokeStyle = "#3b2616"; c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(posX - 4.5, -18);
        c.lineTo(posX - 0.8, -28);
        c.lineTo(posX + 0.8, -28);
        c.lineTo(posX + 4.5, -18);
        c.lineTo(posX + 4.5, 10);
        c.lineTo(posX - 4.5, 10);
        c.closePath(); c.fill(); c.stroke();
        // ponta chamuscada
        c.fillStyle = "rgba(30,18,10,0.55)";
        c.beginPath(); c.moveTo(posX - 2.8, -22.5); c.lineTo(posX - 0.8, -28); c.lineTo(posX + 0.8, -28); c.lineTo(posX + 2.8, -22.5); c.closePath(); c.fill();
        // veios
        c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(posX - 1.5, -17 + i); c.lineTo(posX - 1.8, 8);
        c.moveTo(posX + 2, -14); c.lineTo(posX + 2.2, 6);
        c.stroke();
        c.strokeStyle = "rgba(255,230,190,0.2)"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(posX - 3.2, -16); c.lineTo(posX - 3.2, 8); c.stroke();
    });

    // travessas (47px de largura para sobrepor sem fresta entre cercas encaixadas)
    [-6, 4].forEach((posY, k) => {
        const gr = c.createLinearGradient(0, posY - 4, 0, posY + 4);
        gr.addColorStop(0, "#a58a7d"); gr.addColorStop(0.5, "#8d6e63"); gr.addColorStop(1, "#6b4f43");
        c.fillStyle = gr; c.strokeStyle = "#4e342e"; c.lineWidth = 1.5;
        c.beginPath(); c.roundRect(-23.5, posY - 4, 47, 8, 2.4); c.fill(); c.stroke();
        c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(-21, posY - 1.2); c.lineTo(-7, posY - 1); c.moveTo(-3, posY + 1.8); c.lineTo(12, posY + 1.6);
        c.stroke();
        // nó de madeira
        c.fillStyle = "rgba(60,35,20,0.5)";
        c.beginPath(); c.ellipse(k ? 10 : -10, posY + 0.4, 1.8, 1.2, 0, 0, TAU); c.fill();
        // pregos
        [-19, 0, 19].forEach(px => {
            c.fillStyle = "#cfd8dc"; c.strokeStyle = "#455a64"; c.lineWidth = 0.8;
            c.beginPath(); c.arc(px, posY, 1.7, 0, TAU); c.fill(); c.stroke();
            c.fillStyle = "rgba(255,255,255,0.8)";
            c.beginPath(); c.arc(px - 0.5, posY - 0.5, 0.5, 0, TAU); c.fill();
        });
    });

    // amarração de corda na estaca central
    for (let y = -9.5; y <= 7; y += 3) {
        c.strokeStyle = "rgba(60,40,22,0.8)"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-4.8, y); c.lineTo(4.8, y + 1.2); c.stroke();
    }
    for (let y = -9.5; y <= 7; y += 3) {
        c.strokeStyle = "#d8c79b"; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(-4.8, y); c.lineTo(4.8, y + 1.2); c.stroke();
    }

    // rachaduras conforme leva dano
    if (dano > 0.3) {
        c.strokeStyle = "rgba(15,8,4,0.8)"; c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(-18, -14); c.lineTo(-15, -8); c.lineTo(-17, -2);
        c.moveTo(6, -10); c.lineTo(9, -4); c.lineTo(7, 2);
        c.stroke();
    }
    if (dano > 0.65) {
        c.strokeStyle = "rgba(15,8,4,0.85)"; c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(-2, -20); c.lineTo(1, -12); c.lineTo(-1, -6);
        c.moveTo(14, -16); c.lineTo(17, -9); c.lineTo(15, 0);
        c.moveTo(-8, 3); c.lineTo(-3, 6);
        c.stroke();
    }
    c.restore();
}

// Portão: postes em x ±20, folha com dobradiça em x=-16
export function desenharPortaoCorpo(c, aberto = false) {
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";

    // postes com capitel
    [-24, 16].forEach(px => {
        const gp = c.createLinearGradient(px, 0, px + 8, 0);
        gp.addColorStop(0, "#7e5a45"); gp.addColorStop(0.5, "#6d4c41"); gp.addColorStop(1, "#4a342b");
        c.fillStyle = gp; c.strokeStyle = "#2b1a12"; c.lineWidth = 1.6;
        c.beginPath(); c.roundRect(px, -8, 8, 16, 2); c.fill(); c.stroke();
        c.fillStyle = "#8d6e63";
        c.beginPath(); c.roundRect(px - 1, -9.5, 10, 4, 1.6); c.fill(); c.stroke();
        c.fillStyle = "#78909c"; c.strokeStyle = "#37474f"; c.lineWidth = 1;
        c.fillRect(px, 1, 8, 2.6); c.strokeRect(px, 1, 8, 2.6);
        c.fillStyle = "rgba(255,255,255,0.18)";
        c.fillRect(px + 1, -7, 1.6, 14);
    });

    // lanterna pendurada no poste direito
    {
        const bal = Math.sin(Date.now() * 0.003) * 0.12;
        c.save();
        c.translate(20, -9);
        c.rotate(bal);
        c.strokeStyle = "#37474f"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 3); c.stroke();
        const gl = c.createRadialGradient(0, 8, 0, 0, 8, 12);
        gl.addColorStop(0, "rgba(255,200,100,0.45)"); gl.addColorStop(1, "rgba(255,200,100,0)");
        c.fillStyle = gl; c.beginPath(); c.arc(0, 8, 12, 0, TAU); c.fill();
        c.fillStyle = "#455a64"; c.strokeStyle = "#1c262b"; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-3.6, 3); c.lineTo(3.6, 3); c.lineTo(2.4, 5); c.lineTo(-2.4, 5); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#ffcf70";
        c.beginPath(); c.roundRect(-2.6, 5, 5.2, 6, 1); c.fill(); c.stroke();
        c.fillStyle = "#fff6c8"; c.beginPath(); c.arc(0, 8, 1.3 + Math.sin(Date.now() * 0.02) * 0.3, 0, TAU); c.fill();
        c.fillStyle = "#455a64"; c.fillRect(-3, 11, 6, 1.8);
        c.restore();
    }

    // folha do portão (gira 75° quando aberto para aliado)
    c.save();
    c.translate(-16, 0);
    if (aberto) c.rotate(-1.3);
    const gf = c.createLinearGradient(0, -5, 0, 5);
    gf.addColorStop(0, aberto ? "#b9a398" : "#a1887f");
    gf.addColorStop(0.5, aberto ? "#a1887f" : "#8d6e63");
    gf.addColorStop(1, "#6b4f43");
    c.fillStyle = gf;
    c.strokeStyle = aberto ? "#2ecc71" : "#3e2723";
    c.lineWidth = 2;
    c.beginPath(); c.roundRect(0, -5, 32, 10, 2); c.fill(); c.stroke();
    // tábuas
    c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 0.9;
    c.beginPath();
    for (let x = 6.4; x < 32; x += 6.4) { c.moveTo(x, -4.6); c.lineTo(x, 4.6); }
    c.stroke();
    // reforço em X
    c.strokeStyle = "rgba(60,38,25,0.65)"; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(3, -3.6); c.lineTo(29, 3.6); c.moveTo(3, 3.6); c.lineTo(29, -3.6); c.stroke();
    // dobradiças de ferro
    c.fillStyle = "#546e7a"; c.strokeStyle = "#263238"; c.lineWidth = 0.9;
    [2, 12].forEach(hx => { c.beginPath(); c.roundRect(hx - 1, -5, 7, 10, 1.4); c.fill(); c.stroke(); });
    c.fillStyle = "#cfd8dc";
    [2.5, 12.5].forEach(hx => { c.beginPath(); c.arc(hx + 2, 0, 1, 0, TAU); c.fill(); });
    // argola da maçaneta
    c.fillStyle = "#f1c40f"; c.strokeStyle = "#7d6608"; c.lineWidth = 1;
    c.beginPath(); c.arc(26, 0, 2.7, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "#7d6608";
    c.beginPath(); c.arc(26, 0, 1, 0, TAU); c.fill();
    c.restore();
    c.restore();
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎒 PRÉVIAS DE ITENS (inventário, hotbar e mão do jogador)
// ═══════════════════════════════════════════════════════════════════════════
export function drawItemPreview(ctx, x, y, key, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const material = materialDaChave(key);

    if (key.includes("pickaxe")) {
        ctx.rotate(-Math.PI / 4);
        ctx.scale(0.55, 0.55);
        ctx.translate(-3, 12);
        desenharPicareta(ctx, material);
    }
    else if (key.includes("axe")) {
        ctx.rotate(-Math.PI / 4);
        ctx.scale(0.55, 0.55);
        ctx.translate(-10, 12);
        desenharMachado(ctx, material);
    }
    else if (key === "hoe_wood") {
        ctx.rotate(-Math.PI / 4);
        ctx.scale(0.5, 0.5);
        ctx.translate(-28, 0);
        desenharEnxada(ctx, material);
    }
    else if (key.startsWith("repair_hammer")) {
        const matMartelo = key === "repair_hammer" ? "stone" : material;
        ctx.rotate(-Math.PI / 4);
        ctx.scale(0.55, 0.55);
        ctx.translate(-3, 12);
        desenharMartelo(ctx, matMartelo);
    }
    else if (key.includes("spear")) {
        ctx.scale(0.62, 0.62);
        ctx.translate(-46, 0);
        desenharLanca(ctx, material, 60);
    }
    else if (key === "torch") {
        ctx.scale(0.8, 0.8);
        ctx.translate(-16, 0);
        desenharTocha(ctx, 25);
    }
    else if (key === "arrow") {
        ctx.rotate(-Math.PI / 4);
        ctx.scale(0.9, 0.9);
        desenharFlecha(ctx);
    }
    else if (key === "fishing_rod") {
        ctx.scale(0.45, 0.45);
        ctx.translate(-42, 0);
        desenharVaraPesca(ctx);
        // linha e boia
        ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(85, 0); ctx.quadraticCurveTo(92, 14, 90, 30); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#555"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(90, 34, 4.4, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e53935";
        ctx.beginPath(); ctx.arc(90, 34, 4.4, Math.PI, TAU); ctx.fill();
    }
    else if (key === "campfire" || key === "campfire_coal") {
        const melhorada = key === "campfire_coal";
        ctx.scale(0.62, 0.62);
        desenharFogueiraTroncos(ctx, melhorada);
        ctx.save();
        ctx.translate(0, 2);
        ctx.rotate(-Math.PI / 2);
        const t = Date.now();
        const escC = melhorada ? 1.2 : 1;
        gotaHoriz(ctx, 0, 11 * escC, 34 * escC, Math.sin(t * 0.02) * 2, "#e65100");
        gotaHoriz(ctx, 1, 8 * escC, 25 * escC, Math.sin(t * 0.03 + 1) * 1.6, "#ff9800");
        gotaHoriz(ctx, 2, 4.6 * escC, 14 * escC, Math.sin(t * 0.04 + 2) * 1.2, melhorada ? "#fff59d" : "#ffe082");
        ctx.restore();
    }
    else if (key === "wall_wood") {
        ctx.scale(0.75, 0.75);
        ctx.translate(0, 6);
        desenharCercaCorpo(ctx, 0);
    }
    else if (key === "gate_wood") {
        ctx.scale(0.72, 0.72);
        desenharPortaoCorpo(ctx, false);
    }
    else if (key === "chest") {
        ctx.save(); ctx.scale(0.95, 0.95); desenharBau(ctx); ctx.restore();
    }
    else if (key === "base_marker") {
        ctx.save(); ctx.scale(0.8, 0.8); ctx.translate(-6, 0); desenharMarcadorBase(ctx, "#2ecc71"); ctx.restore();
    }
    else if (key === "cabin") {
        ctx.save(); ctx.scale(0.5, 0.5); ctx.translate(0, 8); desenharCabana(ctx); ctx.restore();
    }
    else if (key === "bed") {
        ctx.save(); ctx.scale(0.62, 0.62); desenharCama(ctx); ctx.restore();
    }
    else if (key === "bow") {
        ctx.scale(0.62, 0.62);
        ctx.translate(-8, 0);
        desenharArco(ctx, 0, false);
    }
    else if (key === "knife_gold" || key === "knife_diamond") {
        ctx.scale(0.62, 0.62);
        ctx.translate(-20, 0);
        desenharFaca(ctx, key === "knife_diamond" ? "diamond" : "gold");
    }
    else if (key === "wood_convert") {
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        // gravetos (esquerda)
        [[-16, -6, -6, 6], [-16, 6, -6, -6]].forEach(([x0, y0, x1, y1]) => {
            ctx.strokeStyle = "#4e342e"; ctx.lineWidth = 4.2;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.strokeStyle = "#a07442"; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        });
        // setinha verde
        ctx.fillStyle = "#2ecc71"; ctx.strokeStyle = "#145a32"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-3, -2); ctx.lineTo(1, -2); ctx.lineTo(1, -5);
        ctx.lineTo(6, 0); ctx.lineTo(1, 5); ctx.lineTo(1, 2); ctx.lineTo(-3, 2);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // madeira refinada (tora + anéis à direita)
        const g = ctx.createLinearGradient(0, -6, 0, 6);
        g.addColorStop(0, "#a87c53"); g.addColorStop(1, "#5d3d24");
        ctx.fillStyle = g; ctx.strokeStyle = "#2b1a12"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.roundRect(7, -6, 10, 12, 2.5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e0b987"; ctx.strokeStyle = "#8a6240"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(17, 0, 2.8, 6, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(17, 0, 1.3, 3, 0, 0, TAU); ctx.stroke();
    }
    else if (key === "apple") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.beginPath(); ctx.ellipse(1.5, 13.4, 10, 2.8, 0, 0, TAU); ctx.fill();
        const g = ctx.createRadialGradient(-4, -2, 1, 0, 3, 14);
        g.addColorStop(0, "#ff8a80"); g.addColorStop(0.5, "#e53935"); g.addColorStop(1, "#a31515");
        ctx.fillStyle = g; ctx.strokeStyle = "#6e1010"; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.bezierCurveTo(8, -13, 15, -4, 11, 5);
        ctx.bezierCurveTo(8, 13, 3, 14, 0, 12);
        ctx.bezierCurveTo(-3, 14, -8, 13, -11, 5);
        ctx.bezierCurveTo(-15, -4, -8, -13, 0, -8);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath(); ctx.ellipse(-6, -2, 2.4, 4, 0.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#5d4037"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(1, -12, 3, -14); ctx.stroke();
        ctx.fillStyle = "#43a047"; ctx.strokeStyle = "#1b5e20"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(1.5, -11); ctx.quadraticCurveTo(8, -17, 12, -11); ctx.quadraticCurveTo(6, -8, 1.5, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    else if (key === "grape") {
        ctx.save();
        ctx.lineCap = "round";
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.beginPath(); ctx.ellipse(0, 10.4, 9, 2.6, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#4a2e18"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(1, -12, 4, -15); ctx.stroke();
        ctx.fillStyle = "#43a047"; ctx.strokeStyle = "#1b5e20"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(2, -12); ctx.quadraticCurveTo(10, -18, 13, -11); ctx.quadraticCurveTo(7, -8, 2, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
        const uvas = [
            { x: -5, y: -6, r: 4.5 }, { x: 0, y: -7, r: 4.5 }, { x: 5, y: -6, r: 4.5 },
            { x: -3, y: -1, r: 4.5 }, { x: 3, y: -1, r: 4.5 }, { x: 0, y: 5, r: 4 }
        ];
        uvas.forEach(u => {
            const g = ctx.createRadialGradient(u.x - 1.4, u.y - 1.4, 0.5, u.x, u.y, u.r);
            g.addColorStop(0, "#b370d0"); g.addColorStop(1, "#4a235a");
            ctx.fillStyle = g; ctx.strokeStyle = "#2e1440"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.7)";
            ctx.beginPath(); ctx.arc(u.x - 1.5, u.y - 1.6, 0.9, 0, TAU); ctx.fill();
        });
        ctx.restore();
    }
    else if (key === "pepper") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.beginPath(); ctx.ellipse(2, 15.6, 9, 2.4, 0, 0, TAU); ctx.fill();
        const g = ctx.createLinearGradient(-8, 0, 8, 0);
        g.addColorStop(0, "#ff6b5a"); g.addColorStop(0.45, "#e60000"); g.addColorStop(1, "#8a0000");
        ctx.fillStyle = g; ctx.strokeStyle = "#5a0000"; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-6, -9);
        ctx.bezierCurveTo(6, -11, 12, -2, 7, 7);
        ctx.quadraticCurveTo(5, 12, 1, 16);
        ctx.bezierCurveTo(-1, 9, -10, 2, -9, -4);
        ctx.quadraticCurveTo(-9, -8, -6, -9);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath(); ctx.ellipse(-4, -3, 1.6, 4, 0.2, 0, TAU); ctx.fill();
        ctx.fillStyle = "#2e7d32"; ctx.strokeStyle = "#1b5e20"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-1, -12); ctx.lineTo(5, -9); ctx.lineTo(0, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#2e7d32"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-2, -11); ctx.quadraticCurveTo(-1, -15, 3, -16); ctx.stroke();
    }
    else if (key === "meat") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        // osso
        ctx.fillStyle = "#f5f0e6"; ctx.strokeStyle = "#a8a08c"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-13, -8); ctx.lineTo(-13, -4); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-14, -9.4, 2.7, 0, TAU); ctx.arc(-15.6, -4.6, 2.7, 0, TAU); ctx.fill(); ctx.stroke();
        // carne
        const g = ctx.createRadialGradient(2, -3, 1, 3, 1, 14);
        g.addColorStop(0, "#e57368"); g.addColorStop(0.6, "#c0392b"); g.addColorStop(1, "#7b1d14");
        ctx.fillStyle = g; ctx.strokeStyle = "#5a120c"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(3, 1, 13, 9, Math.PI / 6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,225,215,0.55)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-3, 0); ctx.quadraticCurveTo(3, -4, 9, -1); ctx.moveTo(-1, 5); ctx.quadraticCurveTo(5, 2, 11, 5); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.beginPath(); ctx.ellipse(0, -4, 4, 2, 0.5, 0, TAU); ctx.fill();
    }
    else if (key === "small_meat") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.fillStyle = "#f5f0e6"; ctx.strokeStyle = "#a8a08c"; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(-9.5, -5.5); ctx.lineTo(-9.5, -2.6); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-10.4, -6.6, 2, 0, TAU); ctx.arc(-11.6, -2.8, 2, 0, TAU); ctx.fill(); ctx.stroke();
        const g = ctx.createRadialGradient(1, -2, 1, 2, 1, 10);
        g.addColorStop(0, "#f09a94"); g.addColorStop(0.6, "#e57373"); g.addColorStop(1, "#a83232");
        ctx.fillStyle = g; ctx.strokeStyle = "#7b1c1c"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(2, 1, 9.5, 6.5, Math.PI / 6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,235,230,0.55)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-2, 1); ctx.quadraticCurveTo(2, -2, 7, 0); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath(); ctx.ellipse(0, -2.6, 2.6, 1.3, 0.5, 0, TAU); ctx.fill();
    }
    else if (key === "fish" || key === "fish_small" || key === "fish_big") {
        ctx.save();
        if (key === "fish_small") ctx.scale(0.78, 0.78);
        else if (key === "fish_big") ctx.scale(1.16, 1.16);
        const palP = key === "fish_big"
            ? { fin: "#d97706", border: "#78350f", top: "#f59e0b", mid: "#fcd34d", bot: "#fef3c7" }
            : (key === "fish_small"
                ? { fin: "#0891b2", border: "#164e63", top: "#06b6d4", mid: "#67e8f9", bot: "#ecfeff" }
                : { fin: "#1f6fa8", border: "#124a73", top: "#1e88e5", mid: "#64b5f6", bot: "#e3f2fd" });

        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.fillStyle = palP.fin; ctx.strokeStyle = palP.border; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-14, -2, -19, -8); ctx.quadraticCurveTo(-16, 0, -19, 8); ctx.quadraticCurveTo(-14, 2, -10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-3, -6); ctx.quadraticCurveTo(1, -12, 6, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-2, 6); ctx.quadraticCurveTo(1, 11, 5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        const g = ctx.createLinearGradient(0, -8, 0, 8);
        g.addColorStop(0, palP.top); g.addColorStop(0.55, palP.mid); g.addColorStop(1, palP.bot);
        ctx.fillStyle = g; ctx.strokeStyle = palP.border; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(0, -11, 13, -1); ctx.quadraticCurveTo(0, 10, -11, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(18,74,115,0.4)"; ctx.lineWidth = 0.8;
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
            ctx.beginPath(); ctx.arc(-5 + k * 4 + (r % 2) * 2, -2 + r * 3, 2.1, -0.2, Math.PI + 0.2); ctx.stroke();
        }
        ctx.strokeStyle = palP.border; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(5, -4); ctx.quadraticCurveTo(3.4, 0, 5, 4); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(8.6, -1.6, 2.3, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(9.1, -1.6, 1, 0, TAU); ctx.fill();
        ctx.restore();
    }
    else if (key === "coconut") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13);
        g.addColorStop(0, "#9a7058"); g.addColorStop(1, "#4a2f22");
        ctx.fillStyle = g; ctx.strokeStyle = "#2b1a12"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill(); ctx.stroke();
        // fibras da casca
        ctx.strokeStyle = "rgba(30,16,8,0.45)"; ctx.lineWidth = 0.9;
        ctx.beginPath();
        for (let a = 0; a < TAU; a += 0.55) { ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a + 0.25) * 6, Math.sin(a + 0.25) * 6); }
        ctx.stroke();
        // miolo exposto
        ctx.fillStyle = "#faf6ee"; ctx.strokeStyle = "#cdbfa4"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, 7.4, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(120,200,255,0.45)";
        ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fill();
        // três olhos
        ctx.fillStyle = "#2b1a12";
        ctx.beginPath(); ctx.arc(-3, -9.6, 1.6, 0, TAU); ctx.arc(3, -9.6, 1.6, 0, TAU); ctx.arc(0, -6.8, 1.4, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath(); ctx.ellipse(-6, -4, 2, 3.2, 0.5, 0, TAU); ctx.fill();
    }
    else if (key === "wood") {
        // tora cortada com anéis de crescimento na ponta
        const g = ctx.createLinearGradient(0, -9, 0, 9);
        g.addColorStop(0, "#9a6e47"); g.addColorStop(0.5, "#7a5230"); g.addColorStop(1, "#4e3320");
        ctx.fillStyle = g; ctx.strokeStyle = "#2b1a12"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(-13, -9, 23, 18, 4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(4, -4.5); ctx.moveTo(-10, 2); ctx.lineTo(2, 2.4); ctx.moveTo(-8, 6); ctx.lineTo(6, 6); ctx.stroke();
        ctx.fillStyle = "#e0b987"; ctx.strokeStyle = "#8a6240"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(10, 0, 4.6, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.ellipse(10, 0, 2.8, 5.8, 0, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(10, 0, 1.1, 2.4, 0, 0, TAU); ctx.stroke();
    }
    else if (key === "stone") {
        const g = ctx.createLinearGradient(-12, -12, 12, 12);
        g.addColorStop(0, "#c3cdd0"); g.addColorStop(1, "#5f6b6e");
        ctx.fillStyle = g; ctx.strokeStyle = "#3a4548"; ctx.lineWidth = 1.6; ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-12, 3); ctx.lineTo(-8, -7); ctx.lineTo(0, -12); ctx.lineTo(10, -8); ctx.lineTo(13, 2); ctx.lineTo(6, 11); ctx.lineTo(-6, 11);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath(); ctx.moveTo(-8, -7); ctx.lineTo(0, -12); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(13, 2); ctx.lineTo(6, 11); ctx.lineTo(-6, 11); ctx.closePath(); ctx.fill();
    }
    else if (key === "iron") {
        ctx.lineJoin = "round";
        ctx.fillStyle = "#e3eaee"; ctx.strokeStyle = "#34444d"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(13, -8); ctx.lineTo(9, -3); ctx.lineTo(-13, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
        const g = ctx.createLinearGradient(0, -3, 0, 9);
        g.addColorStop(0, "#9fb0b9"); g.addColorStop(1, "#5e7380");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(-13, -3); ctx.lineTo(9, -3); ctx.lineTo(11, 8); ctx.lineTo(-15, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#6f8591";
        ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(13, -8); ctx.lineTo(15, 3); ctx.lineTo(11, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-10, 1); ctx.lineTo(0, 1); ctx.stroke();
    }
    else if (key === "gold") {
        ctx.lineJoin = "round";
        const g = ctx.createLinearGradient(-12, -10, 12, 10);
        g.addColorStop(0, "#fff1a8"); g.addColorStop(0.5, "#f1c40f"); g.addColorStop(1, "#b88400");
        ctx.fillStyle = g; ctx.strokeStyle = "#6b4a00"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-11, 2); ctx.lineTo(-7, -7); ctx.lineTo(1, -11); ctx.lineTo(10, -6); ctx.lineTo(12, 3); ctx.lineTo(5, 10); ctx.lineTo(-5, 9);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(1, -11); ctx.lineTo(-1, -2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(120,80,0,0.28)";
        ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(12, 3); ctx.lineTo(5, 10); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fill();
        brilhinho(ctx, 7, -8, 5, 0.3);
    }
    else if (key === "coal") {
        ctx.lineJoin = "round";
        const g = ctx.createLinearGradient(-12, -12, 12, 12);
        g.addColorStop(0, "#4c535c"); g.addColorStop(0.5, "#262a30"); g.addColorStop(1, "#121518");
        ctx.fillStyle = g; ctx.strokeStyle = "#090b0d"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-12, 3); ctx.lineTo(-8, -8); ctx.lineTo(1, -12); ctx.lineTo(11, -7); ctx.lineTo(12, 4); ctx.lineTo(4, 11); ctx.lineTo(-6, 10);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(1, -12); ctx.lineTo(2, -2); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(4, -7); ctx.stroke();
    }
    else if (key === "diamond") {
        ctx.lineJoin = "round";
        const g = ctx.createLinearGradient(-12, -12, 12, 12);
        g.addColorStop(0, "#d4fcff"); g.addColorStop(0.45, "#00e5ff"); g.addColorStop(1, "#0083a8");
        ctx.fillStyle = g; ctx.strokeStyle = "#00465e"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-7, -10); ctx.lineTo(7, -10); ctx.lineTo(13, -2); ctx.lineTo(0, 13); ctx.lineTo(-13, -2);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-13, -2); ctx.lineTo(13, -2);
        ctx.moveTo(-7, -10); ctx.lineTo(-4, -2); ctx.lineTo(0, 13);
        ctx.moveTo(7, -10); ctx.lineTo(4, -2); ctx.lineTo(0, 13);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(0, -10); ctx.lineTo(-4, -2); ctx.lineTo(-13, -2); ctx.closePath(); ctx.fill();
        brilhinho(ctx, 8, -9, 5, 0.2);
    }
    else if (key === "sticks") {
        ctx.lineCap = "round";
        const graveto = (x0, y0, x1, y1) => {
            ctx.strokeStyle = "#4e342e"; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.strokeStyle = "#a07442"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.strokeStyle = "rgba(255,230,180,0.4)"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x0, y0 - 1); ctx.lineTo(x1, y1 - 1); ctx.stroke();
        };
        graveto(-12, 3, 12, -3);
        graveto(-10, -4, 11, 5);
        ctx.strokeStyle = "#4e342e"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(2, -1); ctx.lineTo(7, -8); ctx.stroke();
        ctx.fillStyle = "#4e342e";
        ctx.beginPath(); ctx.arc(-3, 1.6, 1.3, 0, TAU); ctx.fill();
    }
    else if (key === "feather") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.save();
        ctx.rotate(0.4);
        const g = ctx.createLinearGradient(-5, 0, 5, 0);
        g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#b0bec5");
        ctx.fillStyle = g; ctx.strokeStyle = "#78909c"; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.bezierCurveTo(9, -10, 8, 4, 0.8, 11);
        ctx.lineTo(-0.8, 11);
        ctx.bezierCurveTo(-8, 4, -9, -10, 0, -15);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(120,144,156,0.7)"; ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let i = -9; i <= 7; i += 4) { ctx.moveTo(0, i); ctx.lineTo(5 - Math.abs(i) * 0.25, i - 3); ctx.moveTo(0, i); ctx.lineTo(-5 + Math.abs(i) * 0.25, i - 3); }
        ctx.stroke();
        ctx.strokeStyle = "#eceff1"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 15); ctx.stroke();
        ctx.strokeStyle = "#90a4ae"; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 15); ctx.stroke();
        ctx.restore();
    }
    else if (key === "jaguar_pelt") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        const g = ctx.createLinearGradient(-13, -12, 13, 12);
        g.addColorStop(0, "#f3cf55"); g.addColorStop(1, "#c4911d");
        ctx.fillStyle = g; ctx.strokeStyle = "#6e4e0a"; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-6, -13); ctx.lineTo(0, -10); ctx.lineTo(6, -13);
        ctx.lineTo(13, -7); ctx.lineTo(9, 0); ctx.lineTo(13, 8);
        ctx.lineTo(6, 13); ctx.lineTo(0, 10); ctx.lineTo(-6, 13);
        ctx.lineTo(-13, 8); ctx.lineTo(-9, 0); ctx.lineTo(-13, -7);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Rosetas da onça
        [[-5, -4], [5, -3], [0, 2], [-5, 6], [5, 6]].forEach(([rx, ry]) => {
            ctx.fillStyle = "#4a2c08";
            ctx.beginPath(); ctx.arc(rx, ry, 2.7, 0, TAU); ctx.fill();
            ctx.fillStyle = "#d3a625";
            ctx.beginPath(); ctx.arc(rx, ry, 1.2, 0, TAU); ctx.fill();
        });
    }
    else if (key === "winter_coat") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        const g = ctx.createLinearGradient(0, -13, 0, 14);
        g.addColorStop(0, "#e8be42"); g.addColorStop(1, "#b88418");
        ctx.fillStyle = g; ctx.strokeStyle = "#5c3b08"; ctx.lineWidth = 1.6;
        // Corpo e mangas do casaco
        ctx.beginPath();
        ctx.moveTo(-6, -11); ctx.lineTo(-15, -3); ctx.lineTo(-11, 3); ctx.lineTo(-8, 0);
        ctx.lineTo(-9, 13); ctx.lineTo(9, 13); ctx.lineTo(8, 0);
        ctx.lineTo(11, 3); ctx.lineTo(15, -3); ctx.lineTo(6, -11);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Rosetas no casaco
        [[-4, 3], [4, 4], [-3, 9], [4, 9]].forEach(([rx, ry]) => {
            ctx.fillStyle = "#4a2c08";
            ctx.beginPath(); ctx.arc(rx, ry, 2.2, 0, TAU); ctx.fill();
            ctx.fillStyle = "#d3a625";
            ctx.beginPath(); ctx.arc(rx, ry, 0.9, 0, TAU); ctx.fill();
        });
        // Gola fofa de penas brancas
        ctx.fillStyle = "#f5f7fa"; ctx.strokeStyle = "#90a4ae"; ctx.lineWidth = 1.2;
        [[-5, -10], [0, -11], [5, -10], [-2.5, -8], [2.5, -8]].forEach(([fx, fy]) => {
            ctx.beginPath(); ctx.arc(fx, fy, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
        });
        // Abertura frontal
        ctx.strokeStyle = "#4a2c08"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 13); ctx.stroke();
    }

    ctx.restore();
}
