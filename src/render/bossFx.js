// 🎨 CLIENTE — avisos visuais dos chefes. Não depende de nada do jogo.
// Uso:  onBossEvent(nomeDoEvento, dados)   quando chegar um evento da simulação
//       drawBossFx(ctx)                    a cada frame, JÁ com a câmera aplicada (coordenadas do mundo),
//                                          depois do chão e antes das entidades
const efeitos = [];

export function limparBossFx() {
    efeitos.length = 0;
}

export function onBossEvent(ev, d, agora = performance.now()) {
    if (ev === "boss-telegraph") efeitos.push({ ...d, tipo: "aviso", ini: agora, fim: agora + d.ms });
    else if (ev === "boss-impact") efeitos.push({ ...d, tipo: "impacto", ini: agora, fim: agora + 450 });
    else if (ev === "boss-fire") efeitos.push({ ...d, tipo: "fogo", ini: agora, fim: agora + d.ms });
    else if (ev === "boss-phase") efeitos.push({ x: d.x, y: d.y, r: d.r || 140, dust: d.dust || (d.anel ? "fire" : null), kind: d.anel ? "anel" : "phase", tipo: "impacto", ini: agora, fim: agora + 700 });
    else if (ev === "leader-order") efeitos.push({ x: d.x, y: d.y, r: 90, tipo: "ordem", ini: agora, fim: agora + 500 });
}

function circulo(ctx, x, y, r, preencher, contorno) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (preencher) { ctx.fillStyle = preencher; ctx.fill(); }
    if (contorno) { ctx.strokeStyle = contorno; ctx.lineWidth = 3; ctx.stroke(); }
}

export function drawBossFx(ctx, agora = performance.now()) {
    for (let i = efeitos.length - 1; i >= 0; i--) {
        const e = efeitos[i];
        if (agora >= e.fim) { efeitos.splice(i, 1); continue; }
        const k = (agora - e.ini) / (e.fim - e.ini); // 0 → 1
        ctx.save();
        if (e.tipo === "aviso") {
            if (e.kind === "charge") {
                ctx.translate(e.x, e.y);
                ctx.rotate(e.angle);
                ctx.fillStyle = "rgba(255,110,0,0.18)";
                ctx.fillRect(0, -e.width / 2, e.length, e.width);
                ctx.fillStyle = "rgba(255,60,0,0.40)";
                ctx.fillRect(0, -e.width / 2, e.length * k, e.width);
            } else if (e.kind === "meteor" && Array.isArray(e.pontos)) {
                for (let pi = 0; pi < e.pontos.length; pi++) {
                    const pt = e.pontos[pi];
                    circulo(ctx, pt.x, pt.y, e.r, "rgba(255,95,0,0.14)", "rgba(255,110,0,0.9)");
                    circulo(ctx, pt.x, pt.y, e.r * k, "rgba(255,80,0,0.28)");
                    const mx = pt.x + (1 - k) * 60;
                    const my = pt.y - (1 - k) * 260;
                    circulo(ctx, mx, my, 16 + k * 6, "#ff6d00", "#ffd54f");
                }
            } else if (e.kind === "eco") {
                const rMin = e.rMin || 0;
                const rAtual = rMin + (e.r - rMin) * k;
                ctx.strokeStyle = "rgba(210,20,30,0.45)";
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(e.x, e.y, rMin, 0, Math.PI * 2); ctx.stroke();
                ctx.strokeStyle = "rgba(220,20,30,0.9)";
                ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.stroke();
                ctx.strokeStyle = "rgba(255,60,60,0.42)";
                ctx.lineWidth = Math.max(6, (e.r - rMin) * 0.25);
                ctx.beginPath(); ctx.arc(e.x, e.y, rAtual, 0, Math.PI * 2); ctx.stroke();
            } else {
                const alvoX = e.kind === "throw" ? e.tx : e.x;
                const alvoY = e.kind === "throw" ? e.ty : e.y;
                const ehNova = e.kind === "nova";
                circulo(
                    ctx, alvoX, alvoY, e.r,
                    ehNova ? "rgba(255,120,0,0.14)" : "rgba(200,0,20,0.14)",
                    ehNova ? "rgba(255,120,0,0.9)" : "rgba(200,0,20,0.9)"
                );
                circulo(ctx, alvoX, alvoY, e.r * k, ehNova ? "rgba(255,120,0,0.28)" : "rgba(200,0,20,0.28)");
                if (e.kind === "throw") {
                    const altura = Math.sin(Math.PI * k) * (e.menor ? 180 : 220);
                    const px = e.x + (e.tx - e.x) * k, py = e.y + (e.ty - e.y) * k - altura;
                    circulo(ctx, px, py, e.menor ? 16 : 24, "#6b6560", "#33302c");
                }
            }
        } else if (e.tipo === "impacto") {
            ctx.globalAlpha = 1 - k;
            if (e.kind === "anel" || e.kind === "eco") {
                ctx.strokeStyle = e.kind === "anel" ? "#ff9100" : "#ff5252";
                ctx.lineWidth = 3 + 8 * (1 - k);
                ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (0.45 + 0.55 * k), 0, Math.PI * 2); ctx.stroke();
            } else {
                const corBorda = (e.kind === "meteor" || e.kind === "nova") ? "#ffcc80" : "#fff1c1";
                const corMeio = (e.kind === "meteor" || e.kind === "nova") ? "rgba(255,120,30,0.30)" : "rgba(255,200,120,0.25)";
                circulo(ctx, e.x, e.y, e.r * (0.6 + 0.4 * k), corMeio, corBorda);
            }
            if (e.dust) {
                ctx.fillStyle = e.dust === "fire" ? "rgba(255, 110, 20, 0.45)" : "rgba(183, 28, 28, 0.45)";
                const dBase = e.r * (0.45 + 0.65 * k);
                const rPoeira = Math.max(6, e.r * 0.14 * (1 - k * 0.5));
                ctx.beginPath();
                for (let di = 0; di < 8; di++) {
                    const ang = di * (Math.PI / 4) + 0.2;
                    const px = e.x + Math.cos(ang) * dBase;
                    const py = e.y + Math.sin(ang) * dBase;
                    ctx.moveTo(px + rPoeira, py);
                    ctx.arc(px, py, rPoeira, 0, Math.PI * 2);
                }
                ctx.fill();
            }
        } else if (e.tipo === "fogo") {
            const pulsa = 1 + Math.sin(agora / 80 + e.x) * 0.1;
            ctx.globalAlpha = Math.min(1, (1 - k) * 3);
            circulo(ctx, e.x, e.y, e.r * pulsa, "rgba(255,90,0,0.45)");
            circulo(ctx, e.x, e.y, e.r * 0.5 * pulsa, "rgba(255,210,60,0.65)");
        } else {
            ctx.globalAlpha = 1 - k;
            circulo(ctx, e.x, e.y, e.r * k, null, "#ffe066");
        }
        ctx.restore();
    }
}
