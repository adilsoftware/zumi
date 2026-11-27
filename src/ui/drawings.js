// 🎨 DESENHOS VISUAIS ESTÁTICOS (Construções e Itens)

export function desenharMarcadorBase(c, cor) {
    const cc = cor || "#bdc3c7";
    c.save();
    c.fillStyle = "#5d4037";
    c.beginPath(); c.ellipse(0, 12, 14, 6, 0, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 0.5;
    c.strokeStyle = cc; c.lineWidth = 2;
    c.beginPath(); c.arc(0, 10, 19, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = "#8d6e63";
    c.fillRect(-2, -26, 4, 38);
    c.fillStyle = cc;
    c.beginPath(); c.moveTo(2, -26); c.lineTo(27, -18); c.lineTo(2, -10); c.closePath(); c.fill();
    c.strokeStyle = "rgba(0,0,0,0.45)"; c.lineWidth = 1.5; c.stroke();
    c.restore();
}

export function desenharCabana(c) {
    const w = 58, h = 46, base = h * 0.6;
    c.save();
    c.fillStyle = "#8d6e63";
    c.beginPath(); c.moveTo(0, -h); c.lineTo(-w, base); c.lineTo(0, base); c.closePath(); c.fill();
    c.fillStyle = "#a1887f";
    c.beginPath(); c.moveTo(0, -h); c.lineTo(w, base); c.lineTo(0, base); c.closePath(); c.fill();
    c.fillStyle = "#3e2723";
    c.beginPath(); c.moveTo(0, -h * 0.35); c.lineTo(-16, base); c.lineTo(16, base); c.closePath(); c.fill();
    c.strokeStyle = "#4e342e"; c.lineWidth = 3; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-w, base); c.lineTo(0, -h); c.lineTo(w, base); c.closePath(); c.stroke();
    c.strokeStyle = "rgba(62,39,35,0.55)"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -h); c.lineTo(-30, base); c.moveTo(0, -h); c.lineTo(30, base); c.stroke();
    c.fillStyle = "#5d4037"; c.fillRect(-1, -h - 14, 2, 14);
    c.fillStyle = "#e74c3c";
    c.beginPath(); c.moveTo(1, -h - 14); c.lineTo(15, -h - 9); c.lineTo(1, -h - 4); c.closePath(); c.fill();
    c.restore();
}

export function desenharCama(c) {
    c.save();
    c.fillStyle = "#6d4c41"; c.fillRect(-18, -28, 36, 56);
    c.strokeStyle = "#3e2723"; c.lineWidth = 2; c.strokeRect(-18, -28, 36, 56);
    c.fillStyle = "#ecf0f1"; c.fillRect(-14, -24, 28, 48);
    c.fillStyle = "#ffffff"; c.fillRect(-11, -22, 22, 11);
    c.strokeStyle = "#bdc3c7"; c.lineWidth = 1; c.strokeRect(-11, -22, 22, 11);
    c.fillStyle = "#c0392b"; c.fillRect(-14, -6, 28, 30);
    c.fillStyle = "#e74c3c"; c.fillRect(-14, -6, 28, 6);
    c.strokeStyle = "#7b241c"; c.lineWidth = 1.5; c.strokeRect(-14, -6, 28, 30);
    c.restore();
}

export function desenharBau(c) {
    c.save();
    c.translate(0, 2);
    c.lineJoin = "round";
    c.fillStyle = "#8d5a2b";
    c.fillRect(-22, -2, 44, 22);
    c.fillStyle = "#a8703a";
    c.beginPath();
    c.moveTo(-22, -2); c.lineTo(-22, -10);
    c.quadraticCurveTo(0, -26, 22, -10);
    c.lineTo(22, -2); c.closePath(); c.fill();
    c.strokeStyle = "rgba(60,35,15,0.55)"; c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-8, -2); c.lineTo(-8, 20);
    c.moveTo(8, -2); c.lineTo(8, 20);
    c.stroke();
    c.fillStyle = "#78909c";
    c.fillRect(-18, -14, 5, 34);
    c.fillRect(13, -14, 5, 34);
    c.strokeStyle = "#4e2c10"; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-22, 20); c.lineTo(-22, -10);
    c.quadraticCurveTo(0, -26, 22, -10);
    c.lineTo(22, 20); c.closePath(); c.stroke();
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(-22, -2); c.lineTo(22, -2); c.stroke();
    c.fillStyle = "#cfd8dc";
    c.fillRect(-5, -7, 10, 12);
    c.strokeStyle = "#455a64"; c.lineWidth = 1.5; c.strokeRect(-5, -7, 10, 12);
    c.fillStyle = "#37474f";
    c.beginPath(); c.arc(0, -1, 2, 0, Math.PI * 2); c.fill();
    c.restore();
}

export function desenharSacola(c) {
    c.save();
    c.lineJoin = "round";
    c.fillStyle = "#a1887f";
    c.beginPath(); c.ellipse(0, 4, 17, 15, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#5d4037"; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = "#8d6e63";
    c.beginPath(); c.moveTo(-7, -8); c.lineTo(7, -8); c.lineTo(5, -14); c.lineTo(-5, -14); c.closePath(); c.fill();
    c.stroke();
    c.strokeStyle = "#f1c40f"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-7, -9); c.lineTo(7, -9); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.18)";
    c.fillRect(-6, 2, 12, 8);
    c.restore();
}

export function drawItemPreview(ctx, x, y, key, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const woodColor = "#5d4037";
    const stoneColor = "#7f8c8d";
    const goldColor = "#f1c40f";
    const headColor = key.includes("gold") ? goldColor : (key.includes("iron") ? "#cfd8dc" : (key.includes("stone") ? stoneColor : "#a1887f"));
    if (key.includes("pickaxe")) {
        ctx.save();
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = woodColor;
        ctx.fillRect(-2.5, -14, 5, 28);
        ctx.fillStyle = headColor;
        ctx.beginPath();
        ctx.moveTo(-18, -6);
        ctx.quadraticCurveTo(0, -22, 18, -6); 
        ctx.quadraticCurveTo(0, -15, -18, -6); 
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    else if (key.includes("axe")) {
        ctx.save();
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = woodColor;
        ctx.fillRect(-3, -16, 6, 32);
        ctx.fillStyle = headColor;
        ctx.beginPath();
        ctx.moveTo(0, -18); ctx.lineTo(16, -22); ctx.lineTo(16, -6); ctx.lineTo(0, -10);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
    }
    else if (key === "hoe_wood") {
        ctx.save();
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = woodColor; ctx.fillRect(-2.5, -16, 5, 32);
        ctx.fillStyle = headColor; ctx.fillRect(-13, -20, 24, 7);
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.lineWidth = 1.2; ctx.strokeRect(-13, -20, 24, 7);
        ctx.restore();
    }
    else if (key.includes("spear")) {
        ctx.fillStyle = woodColor; ctx.fillRect(-25, -2, 45, 4);
        ctx.fillStyle = headColor; ctx.beginPath();
        ctx.moveTo(20, -8); ctx.lineTo(38, 0); ctx.lineTo(20, 8); ctx.fill();
    }
    else if (key === "torch") {
        ctx.fillStyle = woodColor; ctx.fillRect(-12, -3, 22, 6);
        const flicker = Math.sin(Date.now() * 0.02) * 2;
        ctx.fillStyle = "#ff7043"; ctx.beginPath(); ctx.arc(10, 0, 10 + flicker, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff176"; ctx.beginPath(); ctx.arc(10, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    else if (key === "arrow") {
        ctx.rotate(-Math.PI / 4);
        ctx.strokeStyle = woodColor; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke();
        ctx.fillStyle = "#90a4ae"; 
        ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(10, -6); ctx.lineTo(10, 6); ctx.fill();
        ctx.fillStyle = "#eceff1"; ctx.fillRect(-18, -4, 6, 8);
    }
    else if (key === "fishing_rod") {
        ctx.fillStyle = "#8b4513"; ctx.fillRect(-20, -2, 40, 4);
        ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.beginPath();
        ctx.moveTo(20, 0); ctx.lineTo(25, 15); ctx.stroke();
    }
    else if (key === "campfire") {
        ctx.fillStyle = woodColor;
        for(let i=0; i<4; i++) { ctx.save(); ctx.rotate(i*45*Math.PI/180); ctx.fillRect(-15,-3,30,6); ctx.restore(); }
        ctx.fillStyle = "#e67e22"; ctx.beginPath(); ctx.arc(0, -5, 10, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#f1c40f"; ctx.beginPath(); ctx.arc(0, -5, 5, 0, Math.PI*2); ctx.fill();
    }
    else if (key === "wall_wood") {
        ctx.fillStyle = "#5d4037"; ctx.fillRect(-14, -14, 7, 28); ctx.fillRect(7, -14, 7, 28);
        ctx.fillStyle = "#8d6e63"; ctx.fillRect(-18, -8, 36, 6); ctx.fillRect(-18, 2, 36, 6);
        ctx.strokeStyle = "#3e2723"; ctx.lineWidth = 1.2;
        ctx.strokeRect(-18, -8, 36, 6); ctx.strokeRect(-18, 2, 36, 6);
    }
    else if (key === "gate_wood") {
        ctx.fillStyle = "#5d4037"; ctx.fillRect(-18, -14, 7, 28); ctx.fillRect(11, -14, 7, 28);
        ctx.fillStyle = "#a1887f"; ctx.fillRect(-11, -10, 22, 20);
        ctx.strokeStyle = "#3e2723"; ctx.lineWidth = 1.5; ctx.strokeRect(-11, -10, 22, 20);
        ctx.fillStyle = "#f1c40f"; ctx.beginPath(); ctx.arc(6, 0, 2.5, 0, Math.PI * 2); ctx.fill();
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
        ctx.strokeStyle = "#8b4513"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 15, -Math.PI/2, Math.PI/2); ctx.stroke();
        ctx.strokeStyle = "#eee"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 15); ctx.stroke();
    }
    else if (key === "knife_gold") {
        ctx.fillStyle = woodColor; ctx.fillRect(-10, -1.5, 10, 3);
        ctx.fillStyle = goldColor; ctx.beginPath();
        ctx.moveTo(0, -2); ctx.lineTo(15, -2); ctx.quadraticCurveTo(20, 0, 15, 2); ctx.lineTo(0, 2); ctx.fill();
    }
    else if (key === "wood_convert") {
        ctx.fillStyle = "#8d6e63"; ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(-10, -10, 20, 20);
    }
    else if (key === "apple") {
        ctx.fillStyle = "#ff4d4d"; ctx.beginPath(); ctx.arc(0, 2, 12, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#2ecc71"; ctx.fillRect(-2, -14, 4, 8);
    }
     else if (key === "grape") {
        ctx.save();
        ctx.fillStyle = "#4a2e18"; ctx.fillRect(-1.5, -14, 3, 6);
        const uvas = [
            { x: -5, y: -6, r: 4.5 }, { x: 0, y: -7, r: 4.5 }, { x: 5, y: -6, r: 4.5 },
            { x: -3, y: -1, r: 4.5 }, { x: 3, y: -1, r: 4.5 }, { x: 0, y: 5, r: 4 }
        ];
        ctx.fillStyle = "#512e5f";
        uvas.forEach(u => { ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, Math.PI*2); ctx.fill(); });
        ctx.fillStyle = "#7d3c98";
        uvas.forEach(u => { ctx.beginPath(); ctx.arc(u.x, u.y, u.r - 1.2, 0, Math.PI*2); ctx.fill(); });
        ctx.restore();
    }
    else if (key === "pepper") {
        ctx.fillStyle = "#ff0000"; ctx.beginPath();
        ctx.moveTo(-5, -10); ctx.quadraticCurveTo(10, -10, 5, 15); ctx.quadraticCurveTo(-10, -10, -5, -10); ctx.fill();
        ctx.fillStyle = "#1b5e20"; ctx.fillRect(-2, -12, 4, 5);
    }
    else if (key === "meat") {
        ctx.fillStyle = "#c0392b"; 
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, Math.PI / 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ecf0f1"; 
        ctx.beginPath(); ctx.arc(-10, -6, 3.5, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(-13, -3, 3.5, 0, Math.PI*2); ctx.fill();
    }
    else if (key === "small_meat") {
        ctx.fillStyle = "#e57373";
        ctx.beginPath(); ctx.ellipse(0, 0, 10, 6.5, Math.PI / 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#b71c1c"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#ecf0f1";
        ctx.beginPath(); ctx.arc(-7, -4, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-9.5, -2, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    else if (key === "fish") {
        ctx.fillStyle = "#3498db";
        ctx.beginPath(); ctx.ellipse(0, 0, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2980b9"; 
        ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-18, -6); ctx.lineTo(-18, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(7, -2, 2.5, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(8, -2, 1, 0, Math.PI*2); ctx.fill();
    }
    else if (key === "coconut") {
        ctx.fillStyle = "#6d4c41"; 
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f5f5f5"; 
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#3e2723"; 
        ctx.beginPath(); ctx.arc(-3, -2, 1.5, 0, Math.PI * 2); ctx.arc(2, -3, 1.5, 0, Math.PI * 2); ctx.arc(0, 3, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    else if (key === "wood") {
        ctx.fillStyle = "#8d6e63"; 
        ctx.fillRect(-12, -12, 24, 24); 
        ctx.strokeStyle = "#5d4037"; ctx.lineWidth = 2; ctx.strokeRect(-12, -12, 24, 24);
    }
    else if (key === "stone") {
        ctx.fillStyle = "#757575"; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI*2); ctx.fill();
    }
    else if (key === "iron") {
        ctx.fillStyle = "#b0bec5";
        ctx.strokeStyle = "#546e7a";
        ctx.lineWidth = 2;
        ctx.fillRect(-13, -8, 26, 16);
        ctx.strokeRect(-13, -8, 26, 16);
        ctx.fillStyle = "#eceff1";
        ctx.fillRect(-9, -4, 14, 4);
    }
    else if (key === "gold") {
        ctx.fillStyle = "#f1c40f"; ctx.rotate(Math.PI/4); ctx.fillRect(-10, -10, 20, 20);
    }
    else if (key === "sticks") {
        ctx.fillStyle = "#8b5a2b";
        ctx.fillRect(-12, -3, 24, 6);
        ctx.strokeStyle = "#5d4037";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-12, -3, 24, 6);
    }
    else if (key === "feather") {
        ctx.fillStyle = "#eceff1"; ctx.beginPath(); ctx.ellipse(0, 0, 5, 15, 0.2, 0, Math.PI*2); ctx.fill();
    }

    ctx.restore();
}

export function desenharIconeRecurso(ctx, x, y, id) {
    ctx.save();
    ctx.translate(x, y);
    const cores = { wood: "#8d6e63", stone: "#757575", gold: "#f1c40f", sticks: "#d2b48c", arrow: "#90a4ae" };
    ctx.fillStyle = cores[id];
    
    if(id === "wood") ctx.fillRect(-15, -15, 30, 30);
    if(id === "stone") { ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI*2); ctx.fill(); }
    if(id === "gold") { 
        ctx.shadowBlur = 10; ctx.shadowColor = "gold";
        ctx.rotate(Math.PI/4); ctx.fillRect(-12, -12, 24, 24); 
    }
    if(id === "sticks") { ctx.rotate(-Math.PI/4); ctx.fillRect(-3, -15, 6, 30); }
    
    ctx.restore();
}