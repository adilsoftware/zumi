// 🧰 BASE DOS DESENHOS (Paletas e auxiliares)

export const TAU = Math.PI * 2;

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
export function caboVert(c, x, yTopo, yBase, w) {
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
export function caboHoriz(c, x, yc, comp, esp) {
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
export function enrolarVert(c, x, y0, y1, w, cor, cor2) {
    c.save();
    c.beginPath(); c.rect(x, y0, w, y1 - y0); c.clip();
    c.fillStyle = cor; c.fillRect(x - 1, y0, w + 2, y1 - y0);
    c.strokeStyle = cor2; c.lineWidth = 1.2;
    c.beginPath();
    for (let y = y0 - w; y < y1; y += 3) { c.moveTo(x - 1, y + w * 0.7); c.lineTo(x + w + 1, y); }
    c.stroke();
    c.restore();
}
export function enrolarHoriz(c, x0, x1, yc, esp, cor, cor2) {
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
export function amarracaoVert(c, x0, x1, y0, y1) {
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

export function rebite(c, x, y, r, pal) {
    c.fillStyle = pal.sombra;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = pal.brilho;
    c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, TAU); c.fill();
}

export function brilhinho(c, x, y, r, fase = 0) {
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
export function gotaHoriz(c, x, r, comp, wob, cor) {
    c.fillStyle = cor;
    c.beginPath();
    c.moveTo(x, -r);
    c.bezierCurveTo(x + r * 1.2, -r, x + comp * 0.7 + wob, -r * 0.4, x + comp + wob, wob * 0.4);
    c.bezierCurveTo(x + comp * 0.7 + wob, r * 0.4, x + r * 1.2, r, x, r);
    c.arc(x, 0, r, Math.PI / 2, Math.PI * 1.5);
    c.closePath();
    c.fill();
}
