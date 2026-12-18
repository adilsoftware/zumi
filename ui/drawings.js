// 🎨 DESENHOS: ponto de entrada + prévias de itens

import { TAU, materialDaChave, brilhinho, gotaHoriz } from "./drawingsBase.js";
import { desenharMachado, desenharPicareta, desenharMartelo, desenharLanca, desenharFaca, desenharEnxada, desenharTocha, desenharVaraPesca, desenharFlecha, desenharArco } from "./drawingsTools.js";
import { desenharMarcadorBase, desenharFogueiraTroncos, desenharCercaCorpo } from "./drawingsBuildings.js";
import { desenharCabana, desenharCama, desenharBau, desenharPortaoCorpo } from "../core/render/estruturas-desenho.js";

// Reexporta tudo: os outros arquivos continuam importando de "./drawings.js"
export { PALETAS_MATERIAL, materialDaChave } from "./drawingsBase.js";
export * from "./drawingsTools.js";
export { desenharMarcadorBase, desenharFogueiraTroncos, desenharCercaCorpo, desenharSacola, desenharLapide } from "./drawingsBuildings.js";
export { desenharBau, desenharCabana, desenharCama, desenharPortaoCorpo };

// ═══════════════════════════════════════════════════════════════════════════
// 🎒 PRÉVIAS DE ITENS (inventário, hotbar e mão do jogador)
// ═══════════════════════════════════════════════════════════════════════════
const GRAVETOS_CONV = [[-16, -6, -6, 6], [-16, 6, -6, -6]];
const UVAS_POS = [
    { x: -5, y: -6, r: 4.5 }, { x: 0, y: -7, r: 4.5 }, { x: 5, y: -6, r: 4.5 },
    { x: -3, y: -1, r: 4.5 }, { x: 3, y: -1, r: 4.5 }, { x: 0, y: 5, r: 4 }
];
const MIRTILOS_POS = [
    { x: -5.2, y: 2.5, r: 5.4 }, { x: 5.2, y: 2.5, r: 5.4 }, { x: 0, y: -4.2, r: 5.8 }
];
const ROSETAS_PELE = [
    [-6, -6, 2.7, 0.2], [6, -6, 2.7, -0.3], [0, -4, 2.9, 0],
    [-7, 1, 3.1, 0.4], [7, 1, 3.1, -0.4], [0, 3, 3.2, 0.1],
    [-6, 8, 2.6, 0.3], [6, 8, 2.6, -0.3], [0, 9, 2.4, 0]
];
const PINTAS_PELE = [[-11, -9], [11, -9], [-12, 10], [12, 10], [-2, 13], [2, 13]];
const ROSETAS_CASACO = [[-4, 2, 2.3], [4, 3, 2.4], [-3, 8, 2.2], [4, 8, 2.2], [0, 5, 2.0]];
const GOLA_CASACO_EXT = [[-7, -11], [-3.5, -12], [0, -12.5], [3.5, -12], [7, -11]];
const GOLA_CASACO_INT = [[-5.5, -9], [-2, -9.5], [2, -9.5], [5.5, -9]];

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
        ctx.scale(0.68, 0.68);
        ctx.translate(0, 4);
        desenharPortaoCorpo(ctx, 0);
    }
    else if (key === "chest") {
        ctx.save(); ctx.scale(0.92, 0.92); ctx.translate(0, 1); desenharBau(ctx, 0); ctx.restore();
    }
    else if (key === "base_marker") {
        ctx.save(); ctx.scale(0.8, 0.8); ctx.translate(-6, 0); desenharMarcadorBase(ctx, "#2ecc71"); ctx.restore();
    }
    else if (key === "cabin") {
        ctx.save(); ctx.scale(0.45, 0.45); ctx.translate(0, 14); desenharCabana(ctx, 0, false); ctx.restore();
    }
    else if (key === "bed") {
        ctx.save(); ctx.scale(0.62, 0.62); ctx.translate(2, 5); desenharCama(ctx, 0); ctx.restore();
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
        for (let i = 0; i < GRAVETOS_CONV.length; i++) {
            const p = GRAVETOS_CONV[i];
            ctx.strokeStyle = "#4e342e"; ctx.lineWidth = 4.2;
            ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.stroke();
            ctx.strokeStyle = "#a07442"; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.stroke();
        }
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
    else if (key === "blueberry") {
        ctx.save();
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.beginPath(); ctx.ellipse(0, 10.5, 9.5, 2.6, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = "#43a047"; ctx.strokeStyle = "#1b5e20"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-2, -8); ctx.quadraticCurveTo(-11, -15, -13, -7); ctx.quadraticCurveTo(-6, -5, -2, -8);
        ctx.moveTo(2, -8); ctx.quadraticCurveTo(11, -15, 13, -7); ctx.quadraticCurveTo(6, -5, 2, -8);
        ctx.fill(); ctx.stroke();
        for (let i = 0; i < MIRTILOS_POS.length; i++) {
            const m = MIRTILOS_POS[i];
            const g = ctx.createRadialGradient(m.x - 1.8, m.y - 1.8, 0.6, m.x, m.y, m.r);
            g.addColorStop(0, "#8ea8ff"); g.addColorStop(0.55, "#3b5bdb"); g.addColorStop(1, "#1b2870");
            ctx.fillStyle = g; ctx.strokeStyle = "#101748"; ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "#22307a";
            ctx.beginPath(); ctx.arc(m.x, m.y - m.r * 0.48, 1.8, 0, TAU); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.68)";
            ctx.beginPath(); ctx.arc(m.x - 1.8, m.y - 1.8, 1.1, 0, TAU); ctx.fill();
        }
        ctx.restore();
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
        for (let i = 0; i < UVAS_POS.length; i++) {
            const u = UVAS_POS[i];
            const g = ctx.createRadialGradient(u.x - 1.4, u.y - 1.4, 0.5, u.x, u.y, u.r);
            g.addColorStop(0, "#b370d0"); g.addColorStop(1, "#4a235a");
            ctx.fillStyle = g; ctx.strokeStyle = "#2e1440"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,0.7)";
            ctx.beginPath(); ctx.arc(u.x - 1.5, u.y - 1.6, 0.9, 0, TAU); ctx.fill();
        }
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
        // osso robusto com epífise dupla e medula
        ctx.fillStyle = "#f7f2e7"; ctx.strokeStyle = "#8d7b68"; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-5, -2); ctx.lineTo(-14, -8.5); ctx.lineTo(-14, -4); ctx.lineTo(-5, 3.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-14.5, -9.6, 3.2, 0, TAU); ctx.arc(-16.2, -4.5, 3.1, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#d7c4b0"; ctx.beginPath(); ctx.arc(-15.2, -7.2, 1.2, 0, TAU); ctx.fill();

        // peça de carne com volume e marmorização
        const g = ctx.createRadialGradient(2, -3, 1, 3, 2, 15);
        g.addColorStop(0, "#ef6c57"); g.addColorStop(0.55, "#c0392b"); g.addColorStop(1, "#691b14");
        ctx.fillStyle = g; ctx.strokeStyle = "#440e08"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(3, 1, 13.5, 9.5, Math.PI / 6, 0, TAU); ctx.fill(); ctx.stroke();

        // marmorização de gordura
        ctx.strokeStyle = "rgba(255, 238, 230, 0.75)"; ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-4, 0); ctx.quadraticCurveTo(2, -4.5, 8, -2);
        ctx.moveTo(-1, 4.5); ctx.quadraticCurveTo(5, 1.5, 11, 4.2);
        ctx.moveTo(3, -2); ctx.lineTo(5, 1);
        ctx.stroke();

        // capa externa de gordura suave
        ctx.strokeStyle = "rgba(255, 230, 215, 0.45)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(3, 1, 12, -0.6, 0.8); ctx.stroke();

        ctx.fillStyle = "rgba(255,255,255,0.32)";
        ctx.beginPath(); ctx.ellipse(0, -4.5, 4.5, 2.2, 0.4, 0, TAU); ctx.fill();
    }
    else if (key === "small_meat") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.fillStyle = "#f7f2e7"; ctx.strokeStyle = "#8d7b68"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(-10, -5.8); ctx.lineTo(-10, -2.5); ctx.lineTo(-4, 2.2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-11, -7, 2.4, 0, TAU); ctx.arc(-12.2, -2.8, 2.3, 0, TAU); ctx.fill(); ctx.stroke();
        const g = ctx.createRadialGradient(1, -2, 1, 2, 1, 11);
        g.addColorStop(0, "#f28b82"); g.addColorStop(0.58, "#d9534f"); g.addColorStop(1, "#8a2424");
        ctx.fillStyle = g; ctx.strokeStyle = "#5a1313"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(2, 1, 10, 7, Math.PI / 6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,240,235,0.7)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-2, 1); ctx.quadraticCurveTo(2, -2.2, 7.5, -0.2); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath(); ctx.ellipse(0, -2.8, 3, 1.4, 0.4, 0, TAU); ctx.fill();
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
    else if (key === "honeycomb") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        const g = ctx.createLinearGradient(-12, -12, 12, 12);
        g.addColorStop(0, "#ffe082"); g.addColorStop(0.55, "#f39c12"); g.addColorStop(1, "#b9770e");
        ctx.fillStyle = g; ctx.strokeStyle = "#6e4306"; ctx.lineWidth = 1.6;
        // pedaço hexagonal de favo
        ctx.beginPath();
        ctx.moveTo(0, -13); ctx.lineTo(12, -6); ctx.lineTo(12, 6);
        ctx.lineTo(0, 13); ctx.lineTo(-12, 6); ctx.lineTo(-12, -6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // alvéolos hexagonais internos
        ctx.fillStyle = "#d97706"; ctx.strokeStyle = "#92400e"; ctx.lineWidth = 0.9;
        const cels = [[0, -5.5], [-5.2, 0], [5.2, 0], [0, 5.5]];
        for (let ci = 0; ci < cels.length; ci++) {
            const cx = cels[ci][0], cy = cels[ci][1];
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
                const a = (TAU / 6) * k + Math.PI / 6;
                const px = cx + Math.cos(a) * 3.1, py = cy + Math.sin(a) * 3.1;
                if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // gota de mel dourada escorrendo embaixo
        ctx.fillStyle = "#ffd54f"; ctx.strokeStyle = "#8e5100"; ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(5, 7.5);
        ctx.quadraticCurveTo(9, 13, 6.2, 16);
        ctx.quadraticCurveTo(3.2, 15.5, 4.2, 11);
        ctx.closePath(); ctx.fill(); ctx.stroke();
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
        ctx.rotate(0.42);
        // silhueta elegante com recortes suaves de barbas
        const g = ctx.createLinearGradient(-7, -10, 7, 10);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.6, "#e4eaf0"); g.addColorStop(1, "#9cb0bc");
        ctx.fillStyle = g; ctx.strokeStyle = "#5f7684"; ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.bezierCurveTo(9, -12, 9.5, -4, 6.5, 0);
        ctx.lineTo(8.5, 1);
        ctx.bezierCurveTo(9, 6, 6, 10, 1.2, 12);
        ctx.lineTo(-1.2, 12);
        ctx.bezierCurveTo(-6, 9.5, -9, 5, -6.8, 1);
        ctx.lineTo(-8.5, 0);
        ctx.bezierCurveTo(-9.5, -5, -8.5, -12, 0, -16);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // estrias/farpas finas
        ctx.strokeStyle = "rgba(125, 150, 168, 0.45)"; ctx.lineWidth = 0.85;
        ctx.beginPath();
        for (let y = -11; y <= 8; y += 3) {
            const wL = 6.5 - Math.abs(y) * 0.22;
            ctx.moveTo(0, y); ctx.lineTo(wL, y - 2.6);
            ctx.moveTo(0, y); ctx.lineTo(-wL, y - 2.6);
        }
        ctx.stroke();

        // ráquis / cálamo central
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 15.5); ctx.stroke();
        ctx.strokeStyle = "#607d8b"; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 16); ctx.stroke();
        ctx.fillStyle = "#eceff1";
        ctx.beginPath(); ctx.ellipse(0, 16, 0.9, 1.6, 0, 0, TAU); ctx.fill();
        ctx.restore();
    }
    else if (key === "jaguar_pelt") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        // pele de onça curtida e esticada: patas abertas, cauda, cabeça e formato orgânico
        const g = ctx.createLinearGradient(-14, -14, 14, 14);
        g.addColorStop(0, "#f9d868"); g.addColorStop(0.5, "#e0aa26"); g.addColorStop(1, "#b37b12");
        ctx.fillStyle = g; ctx.strokeStyle = "#5a3a0a"; ctx.lineWidth = 1.6;

        ctx.beginPath();
        // cabeça e orelhas no topo
        ctx.moveTo(-3, -15);
        ctx.lineTo(-6, -17.5); ctx.lineTo(-4.5, -13);
        ctx.lineTo(-12, -12); // pata dianteira esquerda
        ctx.lineTo(-15, -8); ctx.lineTo(-9, -6);
        ctx.lineTo(-8.5, 0); // cintura
        ctx.lineTo(-14, 8);  // pata traseira esquerda
        ctx.lineTo(-11, 12); ctx.lineTo(-6, 9.5);
        ctx.lineTo(-2.5, 12.5); // base da cauda
        ctx.lineTo(0, 18);   // cauda
        ctx.lineTo(2.5, 12.5);
        ctx.lineTo(6, 9.5);  // pata traseira direita
        ctx.lineTo(11, 12);  ctx.lineTo(14, 8);
        ctx.lineTo(8.5, 0);  // cintura
        ctx.lineTo(9, -6);   // pata dianteira direita
        ctx.lineTo(15, -8);  ctx.lineTo(12, -12);
        ctx.lineTo(4.5, -13); ctx.lineTo(6, -17.5); // orelha direita
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // barriga / ventre mais claro no centro
        ctx.fillStyle = "rgba(255, 245, 210, 0.38)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 8.5, 0, 0, TAU);
        ctx.fill();

        // garrinhas escuras nas 4 patas
        ctx.fillStyle = "#2c1c08";
        for (let i = 0; i < PINTAS_PELE.length; i++) {
            ctx.beginPath(); ctx.arc(PINTAS_PELE[i][0], PINTAS_PELE[i][1], 0.9, 0, TAU); ctx.fill();
        }

        // rosetas detalhadas com contorno recortado e miolo dourado
        for (let i = 0; i < ROSETAS_PELE.length; i++) {
            const rx = ROSETAS_PELE[i][0], ry = ROSETAS_PELE[i][1], sz = ROSETAS_PELE[i][2], ang = ROSETAS_PELE[i][3];
            ctx.save();
            ctx.translate(rx, ry);
            ctx.rotate(ang);
            ctx.fillStyle = "#3e2406";
            ctx.beginPath();
            for (let k = 0; k < 5; k++) {
                const a = (TAU / 5) * k;
                const d = sz * (0.8 + ((k % 2) * 0.3));
                ctx.arc(Math.cos(a) * d, Math.sin(a) * d, sz * 0.38, 0, TAU);
            }
            ctx.fill();
            ctx.fillStyle = "#e0aa26";
            ctx.beginPath(); ctx.arc(0, 0, sz * 0.52, 0, TAU); ctx.fill();
            ctx.fillStyle = "#3e2406";
            ctx.beginPath(); ctx.arc(0.4, -0.3, sz * 0.22, 0, TAU); ctx.fill();
            ctx.restore();
        }
    }
    else if (key === "winter_coat") {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        const g = ctx.createLinearGradient(0, -14, 0, 15);
        g.addColorStop(0, "#f3c84f"); g.addColorStop(0.55, "#d69820"); g.addColorStop(1, "#a86f10");
        ctx.fillStyle = g; ctx.strokeStyle = "#4d3008"; ctx.lineWidth = 1.7;

        // corpo do casaco com caimento natural
        ctx.beginPath();
        ctx.moveTo(-7, -11);
        ctx.lineTo(-16, -2.5); ctx.lineTo(-12, 4); ctx.lineTo(-8.5, 0.5);
        ctx.lineTo(-9.5, 14); ctx.lineTo(9.5, 14); ctx.lineTo(8.5, 0.5);
        ctx.lineTo(12, 4); ctx.lineTo(16, -2.5);
        ctx.lineTo(7, -11);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // punhos de couro dobrados nas mangas
        ctx.fillStyle = "#5d3d1a"; ctx.strokeStyle = "#3e260e"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(-15.5, -0.5, 4.5, 5.5, 1.2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(11, -0.5, 4.5, 5.5, 1.2); ctx.fill(); ctx.stroke();

        // rosetas de onça no tecido
        for (let i = 0; i < ROSETAS_CASACO.length; i++) {
            const rx = ROSETAS_CASACO[i][0], ry = ROSETAS_CASACO[i][1], sz = ROSETAS_CASACO[i][2];
            ctx.fillStyle = "#3e2406";
            ctx.beginPath(); ctx.arc(rx, ry, sz, 0, TAU); ctx.fill();
            ctx.fillStyle = "#e0aa26";
            ctx.beginPath(); ctx.arc(rx, ry, sz * 0.48, 0, TAU); ctx.fill();
        }

        // gola dupla fofíssima de plumas brancas com sombra
        ctx.fillStyle = "rgba(40, 24, 10, 0.25)";
        for (let i = 0; i < GOLA_CASACO_EXT.length; i++) {
            ctx.beginPath(); ctx.arc(GOLA_CASACO_EXT[i][0], GOLA_CASACO_EXT[i][1] + 2, 4.2, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = "#e2e9ef"; ctx.strokeStyle = "#7c8e99"; ctx.lineWidth = 1.1;
        for (let i = 0; i < GOLA_CASACO_EXT.length; i++) {
            const p = GOLA_CASACO_EXT[i];
            ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, TAU); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < GOLA_CASACO_INT.length; i++) {
            const p = GOLA_CASACO_INT[i];
            ctx.beginPath(); ctx.arc(p[0], p[1], 3.2, 0, TAU); ctx.fill(); ctx.stroke();
        }

        // abertura frontal com fecho de tendão
        ctx.strokeStyle = "#3e2406"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 14); ctx.stroke();
        ctx.fillStyle = "#3e2406";
        for (let y = -2; y <= 10; y += 4) {
            ctx.beginPath(); ctx.arc(0, y, 1.1, 0, TAU); ctx.fill();
        }
    }

    ctx.restore();
}
