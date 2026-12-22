// 🏕️ DESENHOS DE CONSTRUÇÕES

import { TAU, brilhinho } from "./drawingsBase.js";

// ═══════════════════════════════════════════════════════════════════════════
// 🏕️ CONSTRUÇÕES
// ═══════════════════════════════════════════════════════════════════════════
const PEDRAS_MARCADOR = [[-7, 10, 6.6, 4.4, "#8a8782"], [7, 10.5, 6, 4, "#77746f"], [0, 7.5, 6.4, 4.2, "#9a9791"]];
const _flagX = new Float64Array(10);
const _flagTopY = new Float64Array(10);
const _flagBotY = new Float64Array(10);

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
    for (let i = 0; i < PEDRAS_MARCADOR.length; i++) {
        const p = PEDRAS_MARCADOR[i];
        c.fillStyle = p[4]; c.strokeStyle = "#3e3b38"; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(p[0], p[1], p[2], p[3], 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,255,255,0.22)";
        c.beginPath(); c.ellipse(p[0] - 1.5, p[1] - 1.2, p[2] * 0.4, p[3] * 0.35, 0, 0, TAU); c.fill();
    }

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
    for (let i = 0; i <= pts; i++) {
        const t = i / pts;
        const w = Math.sin(agora * 0.006 + t * 4.2) * 3.2 * t;
        _flagX[i] = 2.4 + 25 * t;
        _flagTopY[i] = -26 + 8 * t + w;
        _flagBotY[i] = -10 - 8 * t + w;
    }
    const tracarBandeira = () => {
        c.beginPath();
        c.moveTo(_flagX[0], _flagTopY[0]);
        for (let i = 1; i <= pts; i++) c.lineTo(_flagX[i], _flagTopY[i]);
        for (let i = pts; i >= 0; i--) c.lineTo(_flagX[i], _flagBotY[i]);
        c.closePath();
    };
    tracarBandeira();
    c.fillStyle = cc; c.fill();
    c.save();
    c.clip();
    c.fillStyle = "rgba(0,0,0,0.20)";
    c.beginPath();
    c.moveTo(_flagX[0], _flagBotY[0]);
    for (let i = 1; i <= pts; i++) c.lineTo(_flagX[i], _flagBotY[i]);
    for (let i = pts; i >= 0; i--) c.lineTo(_flagX[i], (_flagTopY[i] + _flagBotY[i]) * 0.5);
    c.closePath(); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(_flagX[0], (_flagTopY[0] + _flagBotY[0]) * 0.5);
    for (let i = 1; i <= pts - 1; i++) c.lineTo(_flagX[i], (_flagTopY[i] + _flagBotY[i]) * 0.5);
    c.stroke();
    // emblema
    c.fillStyle = "rgba(255,255,255,0.75)";
    const ex = _flagX[2] + 0.5, ey = (_flagTopY[2] + _flagBotY[2]) * 0.5;
    c.beginPath(); c.arc(ex, ey, 2.6, 0, TAU); c.fill();
    c.restore();
    c.strokeStyle = "rgba(0,0,0,0.45)"; c.lineWidth = 1.5;
    tracarBandeira();
    c.stroke();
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
    for (let wx = -27; wx <= 27; wx += 54) {
        const gj = c.createRadialGradient(wx, 6, 0, wx, 6, 8);
        gj.addColorStop(0, "rgba(255,210,120,0.35)"); gj.addColorStop(1, "rgba(255,210,120,0)");
        c.fillStyle = gj; c.beginPath(); c.arc(wx, 6, 8, 0, TAU); c.fill();
        const luz = 0.82 + 0.18 * Math.sin(agora * 0.011 + wx);
        c.fillStyle = `rgba(255,${Math.round(190 + 30 * luz)},${Math.round(90 + 40 * luz)},1)`; c.strokeStyle = "#3e2723"; c.lineWidth = 1.8;
        c.beginPath(); c.arc(wx, 6, 5, 0, TAU); c.fill(); c.stroke();
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(wx - 5, 6); c.lineTo(wx + 5, 6); c.moveTo(wx, 1); c.lineTo(wx, 11); c.stroke();
    }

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
    for (let x = -17; x <= 17; x += 34) {
        c.fillStyle = "#8d6e63";
        c.beginPath(); c.arc(x, -32, 3, 0, TAU); c.fill(); c.stroke();
    }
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
    for (let x = -18; x <= 13; x += 31) {
        const gf = c.createLinearGradient(x, 0, x + 5, 0);
        gf.addColorStop(0, "#90a4ae"); gf.addColorStop(0.5, "#78909c"); gf.addColorStop(1, "#546e7a");
        c.fillStyle = gf;
        c.fillRect(x, -14, 5, 34);
        c.strokeStyle = "#37474f"; c.lineWidth = 1; c.strokeRect(x, -14, 5, 34);
        c.fillStyle = "#cfd8dc";
        c.beginPath(); c.arc(x + 2.5, -10, 1, 0, TAU); c.fill();
        c.beginPath(); c.arc(x + 2.5, 4, 1, 0, TAU); c.fill();
        c.beginPath(); c.arc(x + 2.5, 15, 1, 0, TAU); c.fill();
    }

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

const TORROES_LAPIDE = [[-13, 13.5, 2.4, 1.4], [12, 15, 2.2, 1.3], [6, 17.2, 1.8, 1.1], [-6, 17.4, 1.6, 1]];
const GRAMA_LAPIDE = [[-17, 13.5], [16, 14.5], [-9.5, 18.4], [10, 18.8]];
const POROS_LAPIDE = [[-6, -16, 0.9], [5, -12, 0.7], [-2, 8, 0.8], [8, 5, 0.9], [-9, 2, 0.7], [3, -19, 0.7]];
const FOLHAS_LAPIDE = [[-13.2, 6], [-12.8, 0.5], [-11.4, -3]];
const FLORES_LAPIDE = [["#e57373", -22, 8], ["#fff176", -18, 6], ["#f8bbd0", -15.5, 9]];
const ANGS_FOGUEIRA = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4];
const CARVOES_FOGUEIRA = [[-6, -3], [5, -4], [-3, 5], [6, 4], [0, 0]];
const GRAMA_CERCA = [[-21, 10], [-9, 11], [8, 11], [21, 10]];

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
    for (let i = 0; i < TORROES_LAPIDE.length; i++) {
        const t = TORROES_LAPIDE[i];
        c.beginPath(); c.ellipse(t[0], t[1], t[2], t[3], 0.3, 0, TAU); c.fill();
    }
    c.strokeStyle = "#43a047"; c.lineWidth = 1.4;
    for (let i = 0; i < GRAMA_LAPIDE.length; i++) {
        const x = GRAMA_LAPIDE[i][0], y = GRAMA_LAPIDE[i][1];
        c.beginPath();
        c.moveTo(x, y); c.quadraticCurveTo(x - 1, y - 3, x - 2.5, y - 4.5);
        c.moveTo(x, y); c.quadraticCurveTo(x + 0.5, y - 3.4, x + 1.6, y - 5);
        c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - 2, x + 4, y - 3);
        c.stroke();
    }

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
    for (let i = 0; i < POROS_LAPIDE.length; i++) {
        const p = POROS_LAPIDE[i];
        c.beginPath(); c.arc(p[0], p[1], p[2], 0, TAU); c.fill();
    }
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
    for (let i = 0; i < FOLHAS_LAPIDE.length; i++) {
        const f = FOLHAS_LAPIDE[i];
        c.beginPath(); c.ellipse(f[0], f[1], 1.9, 1, 0.6, 0, TAU); c.fill();
    }    c.restore();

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
    for (let i = 0; i < FLORES_LAPIDE.length; i++) {
        const cor = FLORES_LAPIDE[i][0], x = FLORES_LAPIDE[i][1], y = FLORES_LAPIDE[i][2];
        c.fillStyle = cor; c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 0.7;
        for (let p = 0; p < 5; p++) {
            const a = (TAU / 5) * p + 0.4;
            c.beginPath(); c.ellipse(x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9 + 0.4, 1.5, 1.1, a, 0, TAU); c.fill(); c.stroke();
        }
        c.fillStyle = "#f9a825";
        c.beginPath(); c.arc(x, y + 0.4, 1, 0, TAU); c.fill();
    }
    // pétala caída
    c.fillStyle = "#e57373";
    c.beginPath(); c.ellipse(-12.5, 17.2, 1.4, 0.8, 0.4, 0, TAU); c.fill();

    // vela acesa com halo suave, cera escorrendo e chama com pavio e base azulada
    const fl = 1 + Math.sin(agora * 0.017 + 1.3) * 0.18 + Math.sin(agora * 0.041) * 0.1;
    const brilho = c.createRadialGradient(19.5, 6, 1, 19.5, 6, 16 * fl);
    brilho.addColorStop(0, "rgba(255, 215, 120, 0.52)");
    brilho.addColorStop(0.5, "rgba(255, 150, 40, 0.22)");
    brilho.addColorStop(1, "rgba(255, 120, 30, 0)");
    c.fillStyle = brilho;
    c.beginPath(); c.arc(19.5, 6, 16 * fl, 0, TAU); c.fill();

    // corpo da vela com cera escorrida
    c.fillStyle = "#f5ebd5"; c.strokeStyle = "#8d7955"; c.lineWidth = 1;
    c.beginPath(); c.roundRect(17, 8.5, 5, 8, 1.2); c.fill(); c.stroke();
    c.fillStyle = "#fff8e7";
    c.beginPath(); c.ellipse(19.5, 8.6, 2.4, 1.1, 0, 0, TAU); c.fill();
    c.fillStyle = "#ebd6af";
    c.beginPath(); c.roundRect(16.5, 10, 1.2, 4.2, 0.6); c.fill();

    // pavio escuro
    c.strokeStyle = "#2b1c10"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(19.5, 8.6); c.lineTo(19.5, 6.8); c.stroke();

    // chama com base azulada e miolo quente
    const bal = Math.sin(agora * 0.012) * 0.75;
    c.fillStyle = "rgba(41, 128, 185, 0.6)";
    c.beginPath(); c.ellipse(19.5, 7.6, 1.4, 0.9, 0, 0, TAU); c.fill();
    c.fillStyle = "#ff8f00";
    c.beginPath();
    c.moveTo(19.5, 7.4);
    c.bezierCurveTo(17.2, 5.8, 18.2 + bal * 0.3, 3.8, 19.5 + bal, 1.6 * (2 - fl));
    c.bezierCurveTo(20.9 + bal * 0.3, 3.8, 21.8, 5.8, 19.5, 7.4);
    c.fill();
    c.fillStyle = "#fff9c4";
    c.beginPath(); c.ellipse(19.5 + bal * 0.3, 5.4, 0.95, 1.9, 0, 0, TAU); c.fill();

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
    for (let i = 0; i < ANGS_FOGUEIRA.length; i++) {
        c.save();
        c.rotate(ANGS_FOGUEIRA[i]);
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
        for (let l = -1; l <= 1; l += 2) {
            c.fillStyle = "#d2a679"; c.strokeStyle = "#8a6240"; c.lineWidth = 0.9;
            c.beginPath(); c.ellipse(l * 21.2, 0, 2.2, 3.8, 0, 0, TAU); c.fill(); c.stroke();
            c.beginPath(); c.ellipse(l * 21.2, 0, 1, 1.9, 0, 0, TAU); c.stroke();
        }
        c.restore();
    }

    if (comPedras) {
        // pedaços de carvão em brasa no miolo
        for (let k = 0; k < CARVOES_FOGUEIRA.length; k++) {
            const cx = CARVOES_FOGUEIRA[k][0], cy = CARVOES_FOGUEIRA[k][1];
            c.fillStyle = k % 2 ? "#1f2428" : "#2b3036";
            c.strokeStyle = "#ff6d00"; c.lineWidth = 0.9;
            c.beginPath(); c.ellipse(cx, cy, 4.2, 3.1, k, 0, TAU); c.fill(); c.stroke();
        }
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

const _cercaSprites = [null, null, null];
const CERCA_ESC = 2;

function _pintarCercaCorpo(c, dano = 0) {
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";

    // monte de terra
    c.fillStyle = "rgba(60,40,25,0.35)";
    c.beginPath(); c.ellipse(0, 10, 25, 4.6, 0, 0, TAU); c.fill();

    // tufos de grama e pedrinhas na base
    c.strokeStyle = "#4f9a3c"; c.lineWidth = 1.5;
    for (let i = 0; i < GRAMA_CERCA.length; i++) {
        const gx = GRAMA_CERCA[i][0], gy = GRAMA_CERCA[i][1];
        c.beginPath();
        c.moveTo(gx - 2.4, gy); c.lineTo(gx - 3.4, gy - 5);
        c.moveTo(gx, gy); c.lineTo(gx + 0.4, gy - 6.4);
        c.moveTo(gx + 2.4, gy); c.lineTo(gx + 3.6, gy - 4.6);
        c.stroke();
    }
    c.fillStyle = "#9aa3a6"; c.strokeStyle = "#4a5356"; c.lineWidth = 1;
    c.beginPath(); c.ellipse(-3.5, 11, 3, 1.8, 0, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(14, 11.5, 2.2, 1.4, 0, 0, TAU); c.fill(); c.stroke();

    // estacas afiadas (bordas em ±19 para encostar e fechar cantos de 90°)
    for (let i = 0, posX = -19; i < 3; i++, posX += 19) {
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
    }

    // travessas (47px de largura para sobrepor sem fresta entre cercas encaixadas)
    for (let k = 0, posY = -6; k < 2; k++, posY += 10) {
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
        for (let px = -19; px <= 19; px += 19) {
            c.fillStyle = "#cfd8dc"; c.strokeStyle = "#455a64"; c.lineWidth = 0.8;
            c.beginPath(); c.arc(px, posY, 1.7, 0, TAU); c.fill(); c.stroke();
            c.fillStyle = "rgba(255,255,255,0.8)";
            c.beginPath(); c.arc(px - 0.5, posY - 0.5, 0.5, 0, TAU); c.fill();
        }
    }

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

// Cerca de estacas: x -22..22, y -28..10. Cache offscreen por nivel de dano (0, 1, 2)
export function desenharCercaCorpo(c, dano = 0) {
    const tier = dano > 0.65 ? 2 : (dano > 0.3 ? 1 : 0);
    let cv = _cercaSprites[tier];
    if (!cv) {
        cv = document.createElement("canvas");
        cv.width = 56 * CERCA_ESC;
        cv.height = 48 * CERCA_ESC;
        const g = cv.getContext("2d");
        g.scale(CERCA_ESC, CERCA_ESC);
        g.translate(28, 31);
        _pintarCercaCorpo(g, tier === 2 ? 0.8 : (tier === 1 ? 0.45 : 0));
        _cercaSprites[tier] = cv;
    }
    c.drawImage(cv, -28, -31, 56, 48);
}

// Portão: postes em x ±20, folha com dobradiça em x=-16
export function desenharPortaoCorpo(c, aberto = false) {
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";

    // postes com capitel
    for (let px = -24; px <= 16; px += 40) {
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
    }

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
    for (let hx = 2; hx <= 12; hx += 10) { c.beginPath(); c.roundRect(hx - 1, -5, 7, 10, 1.4); c.fill(); c.stroke(); }
    c.fillStyle = "#cfd8dc";
    for (let hx = 2.5; hx <= 12.5; hx += 10) { c.beginPath(); c.arc(hx + 2, 0, 1, 0, TAU); c.fill(); }
    // argola da maçaneta
    c.fillStyle = "#f1c40f"; c.strokeStyle = "#7d6608"; c.lineWidth = 1;
    c.beginPath(); c.arc(26, 0, 2.7, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "#7d6608";
    c.beginPath(); c.arc(26, 0, 1, 0, TAU); c.fill();
    c.restore();
    c.restore();
}
