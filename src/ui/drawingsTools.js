// 🪓 DESENHOS DE FERRAMENTAS

import { TAU, PALETAS_MATERIAL, caboVert, caboHoriz, enrolarVert, enrolarHoriz, amarracaoVert, rebite, brilhinho, gotaHoriz } from "./drawingsBase.js";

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
        for (let l = -1; l <= 1; l += 2) {
            c.beginPath();
            c.moveTo(comp - 1, l * 3.6); c.lineTo(comp - 3, l * 8.6); c.lineTo(comp + 5, l * 5); c.lineTo(comp + 3, l * 3.6);
            c.closePath(); c.fill(); c.stroke();
        }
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

const PASSADORES_VARA = [[38, -1.8], [52, -1.5], [67, -1.2], [82, -1]];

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
    for (let x = 28; x <= 56; x += 28) {
        const e = 2.8 - (2.1 * x) / 85;
        c.fillRect(x - 1.4, -e - 0.4, 2.8, (e + 0.4) * 2);
    }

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
    for (let i = 0; i < PASSADORES_VARA.length; i++) {
        const p = PASSADORES_VARA[i];
        c.beginPath(); c.arc(p[0], p[1], 1.4, 0, TAU); c.stroke();
    }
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
    for (let lado = -1; lado <= 1; lado += 2) {
        c.beginPath();
        c.moveTo(-12, 0);
        c.lineTo(-20, lado * 6.2);
        c.lineTo(-14, lado * 6.6);
        c.lineTo(-7, 0);
        c.closePath(); c.fill(); c.stroke();
    }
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
    for (let l = -1; l <= 1; l += 2) { c.beginPath(); c.arc(0, l * 25, 2.1, 0, TAU); c.fill(); c.stroke(); }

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
