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
    else if (ev === "boss-phase") efeitos.push({ x: d.x, y: d.y, r: 140, tipo: "impacto", ini: agora, fim: agora + 700 });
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
                ctx.fillRect(0, -e.width / 2, e.length * k, e.width); // enche até o disparo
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
                    const altura = Math.sin(Math.PI * k) * 220;
                    const px = e.x + (e.tx - e.x) * k, py = e.y + (e.ty - e.y) * k - altura;
                    circulo(ctx, px, py, 24, "#6b6560", "#33302c");
                }
            }
        } else if (e.tipo === "impacto") {
            ctx.globalAlpha = 1 - k;
            circulo(ctx, e.x, e.y, e.r * (0.6 + 0.4 * k), "rgba(255,200,120,0.25)", "#fff1c1");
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
