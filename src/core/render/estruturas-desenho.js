// 🎨 Desenhos detalhados: baú, cabana, cama e portão (origem = centro da estrutura no mundo)
// Todas recebem o contexto como 1º argumento, então servem também para prévia de construção.

const ESC = 2; // supersampling dos desenhos cacheados
const cache = new Map();

// Desenha a parte estática uma única vez e depois só copia a imagem
function camada(chave, x, y, w, h, pintar) {
  let cv = cache.get(chave);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = w * ESC; cv.height = h * ESC;
    const g = cv.getContext('2d');
    g.scale(ESC, ESC);
    g.translate(-x, -y);
    pintar(g);
    cache.set(chave, cv);
  }
  return { cv, x, y, w, h };
}
const colar = (g, c) => g.drawImage(c.cv, c.x, c.y, c.w, c.h);

function caixa(g, x, y, w, h, r, cor, borda, lw = 2) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  g.fillStyle = cor; g.fill();
  if (borda) { g.strokeStyle = borda; g.lineWidth = lw; g.stroke(); }
}
function poligono(g, pts, cor, borda, lw = 2) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (cor) { g.fillStyle = cor; g.fill(); }
  if (borda) { g.strokeStyle = borda; g.lineWidth = lw; g.lineJoin = "round"; g.stroke(); }
}
function linha(g, x1, y1, x2, y2, cor, lw) {
  g.strokeStyle = cor; g.lineWidth = lw;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
function prego(g, x, y, r = 1.4) {
  g.fillStyle = "#2b2b2e";
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,0.45)";
  g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2); g.fill();
}

const BAU_FERRO_X = [-15, 11];
const PORTAO_LADOS = [-1, 1];
const PORTAO_YS = [-9, 5];
const PORTAO_MOUROES_X = [-32, 26];
const PORTAO_DOBRADICAS_Y = [-7, 7];
let _bauBrilhoGrad = null;
let _cabanaLuzGrad = null;

// ───────────────────────── BAÚ ─────────────────────────
export function desenharBau(g, abertura = 0) {
  const a = Math.max(0, Math.min(1, Number(abertura)));

  // interior (só aparece com a tampa levantada; parte estática cacheada)
  if (a > 0.02) {
    colar(g, camada("bau-interior", -22, -16, 44, 17, (c) => {
      caixa(c, -19, -13, 38, 11, 2, "#2a170b", "#3e2723");
      c.fillStyle = "#f1c40f"; c.strokeStyle = "#a9740a"; c.lineWidth = 0.8;
      for (const [mx, my] of [[-10, -4], [-5, -5], [0, -3.5], [6, -5], [11, -4]]) {
        c.beginPath(); c.ellipse(mx, my, 3.4, 2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      }
    }));
    if (!_bauBrilhoGrad) {
      _bauBrilhoGrad = g.createRadialGradient(0, -5, 1, 0, -5, 20);
      _bauBrilhoGrad.addColorStop(0, "rgba(255,214,90,0.75)");
      _bauBrilhoGrad.addColorStop(1, "rgba(255,214,90,0)");
    }
    const a0 = g.globalAlpha;
    g.globalAlpha = a0 * a;
    g.fillStyle = _bauBrilhoGrad;
    g.fillRect(-18, -12, 36, 10);
    g.globalAlpha = a0;
  }

  // corpo
  colar(g, camada("bau-corpo", -24, -8, 48, 26, (c) => {
    caixa(c, -20, -3, 40, 17, 3, "#8b5a2b", "#3e2723");
    linha(c, -19, 3, 19, 3, "#6d4320", 1.2);
    linha(c, -19, 9, 19, 9, "#6d4320", 1.2);
    linha(c, -12, 6, -5, 6, "rgba(255,220,170,0.25)", 1);
    linha(c, 4, 11.5, 13, 11.5, "rgba(255,220,170,0.25)", 1);
    for (let i = 0; i < 2; i++) {
      const x = BAU_FERRO_X[i];
      caixa(c, x, -3, 4, 17, 1, "#5f6468", "#2b2b2e", 1);
      prego(c, x + 2, 1); prego(c, x + 2, 10);
    }
  }));

  // tampa: gira em torno da dobradiça de trás
  const yDobra = -12;
  const yFrente = -1 + (-31 + 1) * a;
  const porDentro = yFrente < yDobra;
  if (!porDentro) {
    const topo = Math.min(yDobra - 6, yFrente - 8);
    g.beginPath();
    g.moveTo(-21, yFrente);
    g.lineTo(-20, yDobra);
    g.quadraticCurveTo(0, topo - 4, 20, yDobra);
    g.lineTo(21, yFrente);
    g.closePath();
    g.fillStyle = "#a06a34"; g.fill();
    g.strokeStyle = "#3e2723"; g.lineWidth = 2; g.stroke();
    linha(g, -19, (yDobra + yFrente) / 2, 19, (yDobra + yFrente) / 2, "#6d4320", 1.2);
    for (let i = 0; i < 2; i++) {
      caixa(g, BAU_FERRO_X[i], yDobra - 3, 4, Math.max(2, yFrente - yDobra + 3), 1, "#6f757a", "#2b2b2e", 1);
    }
  } else {
    g.beginPath();
    g.moveTo(-20, yDobra);
    g.lineTo(-21, yFrente + 3);
    g.lineTo(-17, yFrente);
    g.lineTo(17, yFrente);
    g.lineTo(21, yFrente + 3);
    g.lineTo(20, yDobra);
    g.closePath();
    g.fillStyle = "#6d4320"; g.fill();
    g.strokeStyle = "#3e2723"; g.lineWidth = 2; g.lineJoin = "round"; g.stroke();
    if (yDobra - yFrente > 7) caixa(g, -16, yFrente + 3, 32, yDobra - yFrente - 5, 2, "#8e2f28", "#4a1612", 1);
  }

  // fecho: a lingueta sobe junto com a tampa
  if (a < 0.5) {
    caixa(g, -4, yFrente - 2, 8, 9, 2, "#f1c40f", "#8a6508", 1.2);
    g.fillStyle = "#3e2723";
    g.beginPath(); g.arc(0, yFrente + 2, 1.4, 0, Math.PI * 2); g.fill();
    g.fillRect(-0.6, yFrente + 2, 1.2, 3);
  } else {
    caixa(g, -3.5, -3, 7, 6, 1, "#c99a0e", "#8a6508", 1);
  }
}

// ───────────────────────── CABANA ─────────────────────────
function pintarCabana(g) {
  // parede frontal de tábuas
  caixa(g, -48, -14, 96, 50, 3, "#8b5a2b", "#3e2723", 2.4);
  for (let i = 0; i < 8; i++) {
    const x = -48 + i * 12;
    g.fillStyle = ["#8b5a2b", "#96632f", "#805126", "#8f5d2c"][i % 4];
    g.fillRect(x + 1, -13, 11, 48);
    linha(g, x + 12, -13, x + 12, 35, "#4e2f14", 1.4);
    linha(g, x + 4, -6 + (i % 3) * 7, x + 4, 10 + (i % 3) * 7, "rgba(62,39,35,0.45)", 0.8);
    linha(g, x + 8, 12 - (i % 2) * 8, x + 8, 28 - (i % 2) * 8, "rgba(255,220,170,0.18)", 0.8);
    g.fillStyle = "rgba(62,39,35,0.75)";
    g.beginPath(); g.ellipse(x + 6, 3 + ((i * 17) % 26), 1.4, 2.2, 0, 0, Math.PI * 2); g.fill();
    prego(g, x + 6, -9, 1.1); prego(g, x + 6, 31, 1.1);
  }
  // sombra do beiral
  const gr = g.createLinearGradient(0, -14, 0, 4);
  gr.addColorStop(0, "rgba(0,0,0,0.5)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(-47, -13, 94, 18);

  // vão da porta com sombra interna
  g.beginPath(); g.roundRect(-16, -3, 32, 39, [14, 14, 0, 0]);
  g.fillStyle = "#1d120a"; g.fill();
  g.save(); g.clip();
  for (let y = 27; y < 36; y += 4) linha(g, -16, y, 16, y, "rgba(150,100,55,0.35)", 1);
  const s = g.createRadialGradient(0, 26, 3, 0, 14, 30);
  s.addColorStop(0, "rgba(0,0,0,0)"); s.addColorStop(1, "rgba(0,0,0,0.85)");
  g.fillStyle = s; g.fillRect(-16, -3, 32, 39);
  g.restore();
  g.beginPath(); g.roundRect(-16, -3, 32, 39, [14, 14, 0, 0]);
  g.strokeStyle = "#4e2f14"; g.lineWidth = 3.5; g.stroke();

  // janelas
  for (const x of [-40, 24]) {
    caixa(g, x, 3, 16, 15, 2, "#24170d", "#4e2f14", 2.6);
    linha(g, x + 8, 3, x + 8, 18, "#6d4320", 1.6);
    linha(g, x, 10.5, x + 16, 10.5, "#6d4320", 1.6);
    caixa(g, x - 2, 18, 20, 4, 1, "#a9743a", "#4e2f14", 1.2);
  }
  // degrau
  caixa(g, -20, 34, 40, 7, 2, "#a9743a", "#3e2723", 1.8);

  // telhado de lona
  const roof = () => {
    g.beginPath();
    g.moveTo(-62, -6);
    g.quadraticCurveTo(-30, -36, 0, -68);
    g.quadraticCurveTo(30, -36, 62, -6);
    for (let i = 0; i < 6; i++) { // barra com caimento entre as amarrações
      const x = 62 - (i + 1) * (124 / 6);
      g.quadraticCurveTo(x + 124 / 12, -14 + 11, x, -6);
    }
    g.closePath();
  };
  roof(); g.fillStyle = "#b9a071"; g.fill();
  g.save(); g.clip();
  g.fillStyle = "rgba(60,40,15,0.22)"; g.fillRect(0, -70, 64, 72); // lado na sombra
  for (let y = -66; y < 4; y += 3) linha(g, -62, y, 62, y, "rgba(90,70,35,0.16)", 0.7); // trama
  for (let x = -60; x < 62; x += 3) linha(g, x, -68, x, 2, "rgba(255,245,215,0.10)", 0.7);
  for (const x of [-44, -22, 22, 44]) { // dobras
    linha(g, 0, -68, x, 0, "rgba(70,48,20,0.30)", 3);
    linha(g, 0, -68, x + 3, 0, "rgba(255,240,200,0.22)", 1.4);
  }
  // remendos costurados
  g.setLineDash([2.5, 2]);
  poligono(g, [[-34, -22], [-20, -25], [-18, -12], [-32, -10]], "#8f7a55", "#4e3b1f", 1.1);
  poligono(g, [[18, -34], [28, -31], [25, -22], [15, -25]], "#a8895a", "#4e3b1f", 1.1);
  g.setLineDash([]);
  g.restore();
  roof(); g.strokeStyle = "#5a4322"; g.lineWidth = 2.4; g.lineJoin = "round"; g.stroke();
  // vigas cruzadas e cordas
  linha(g, -5, -62, 7, -76, "#5d3d1c", 4.5);
  linha(g, 5, -62, -7, -76, "#6d4825", 4.5);
  linha(g, -5, -65, 5, -65, "#d9c28c", 2.4);
  for (const s of [-1, 1]) {
    linha(g, 61 * s, -6, 68 * s, 24, "#d9c28c", 1.3);
    linha(g, 68 * s, 20, 68 * s, 29, "#5d3d1c", 3.5);
  }
}

export function desenharCabana(g, now = 0, noite = false) {
  colar(g, camada("cabana", -72, -80, 144, 124, pintarCabana));

  const vento = Math.sin(now * 0.002) * 2.2 + Math.sin(now * 0.0047) * 0.8;
  if (noite) { // luz quente vazando pela porta e janelas (gradiente cacheado, zero alocação/frame)
    const tremor = 0.85 + Math.sin(now * 0.011) * 0.08 + Math.sin(now * 0.027) * 0.05;
    if (!_cabanaLuzGrad) {
      _cabanaLuzGrad = g.createRadialGradient(0, 24, 2, 0, 24, 24);
      _cabanaLuzGrad.addColorStop(0, "rgba(255,170,60,0.6)");
      _cabanaLuzGrad.addColorStop(1, "rgba(255,170,60,0)");
    }
    const a0 = g.globalAlpha;
    g.globalAlpha = a0 * tremor;
    g.fillStyle = "rgba(255,170,60,0.45)";
    g.fillRect(-39, 4, 14, 13); g.fillRect(25, 4, 14, 13);
    g.fillStyle = _cabanaLuzGrad; g.fillRect(-15, -1, 30, 37);
    g.globalAlpha = a0;
  }
  // cortina de lona presa de um lado, balançando
  g.beginPath();
  g.moveTo(-15, 2);
  g.quadraticCurveTo(-7, -4, 1, -2);
  g.quadraticCurveTo(-4 + vento, 16, -10 + vento * 1.3, 33);
  g.lineTo(-15, 33);
  g.closePath();
  g.fillStyle = "#a08760"; g.fill();
  g.strokeStyle = "#5a4322"; g.lineWidth = 1.4; g.stroke();
  linha(g, -10, 2, -13 + vento * 0.5, 30, "rgba(70,48,20,0.45)", 1.2);
  linha(g, -15, 17, -8 + vento * 0.6, 17, "#d9c28c", 2);
}

// ───────────────────────── CAMA ─────────────────────────
function pintarCama(g) {
  // cabeceira, pés e estrado
  caixa(g, -36, -28, 11, 46, 3, "#6d4320", "#3e2723");
  caixa(g, 27, -12, 9, 30, 3, "#6d4320", "#3e2723");
  for (const [x, y] of [[-30.5, -29], [31.5, -13]]) {
    g.fillStyle = "#8b5a2b"; g.strokeStyle = "#3e2723"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  caixa(g, -27, 3, 56, 12, 2, "#8b5a2b", "#3e2723");
  linha(g, -24, 9, 26, 9, "#6d4320", 1.2);
  // colchão
  caixa(g, -26, -13, 54, 18, 5, "#e9e2d0", "#8d8268", 1.6);
  // lençol com dobras, caindo pela lateral
  const lencol = () => {
    g.beginPath();
    g.moveTo(-8, -15);
    g.quadraticCurveTo(10, -17, 29, -13);
    g.lineTo(30, 8);
    g.quadraticCurveTo(24, 13, 18, 8);
    g.quadraticCurveTo(11, 4, 5, 9);
    g.quadraticCurveTo(-1, 13, -9, 7);
    g.quadraticCurveTo(-5, -4, -8, -15);
    g.closePath();
  };
  lencol(); g.fillStyle = "#b03a3a"; g.fill();
  g.save(); g.clip();
  const gr = g.createLinearGradient(0, -17, 0, 13);
  gr.addColorStop(0, "rgba(255,255,255,0.22)"); gr.addColorStop(0.45, "rgba(255,255,255,0)");
  gr.addColorStop(1, "rgba(0,0,0,0.35)");
  g.fillStyle = gr; g.fillRect(-12, -18, 46, 34);
  g.lineCap = "round";
  for (const [x1, y1, cx, cy, x2, y2] of [[0, -9, 6, -1, 2, 9], [13, -13, 9, -3, 17, 6], [24, -9, 20, -1, 25, 8], [-2, 0, 8, -5, 19, -3]]) {
    g.strokeStyle = "rgba(80,10,10,0.45)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
    g.strokeStyle = "rgba(255,190,180,0.40)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x1 + 2, y1); g.quadraticCurveTo(cx + 2, cy, x2 + 2, y2); g.stroke();
  }
  g.restore();
  lencol(); g.strokeStyle = "#6e1f1f"; g.lineWidth = 1.6; g.stroke();
  // virada branca do lençol
  poligono(g, [[-9, -15], [-1, -16], [2, 8], [-8, 7], [-6, -3]], "#f7f3e8", "#a59a80", 1.2);
  linha(g, -4, -12, -2, 5, "rgba(140,125,95,0.45)", 1);
}

function pintarTravesseiro(g) {
  g.beginPath();
  g.moveTo(-25, -17);
  g.quadraticCurveTo(-17, -15, -10, -18);
  g.quadraticCurveTo(-7, -9, -10, 0);
  g.quadraticCurveTo(-17, -3, -25, 0);
  g.quadraticCurveTo(-29, -9, -25, -17);
  g.closePath();
  const gr = g.createRadialGradient(-20, -12, 1, -17, -8, 14);
  gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#cfd8e3");
  g.fillStyle = gr; g.fill();
  g.strokeStyle = "#8795a8"; g.lineWidth = 1.4; g.stroke();
  linha(g, -22, -12, -19, -9, "rgba(110,125,150,0.5)", 1);
  linha(g, -13, -5, -16, -7, "rgba(110,125,150,0.5)", 1);
  // peninhas escapando
  g.strokeStyle = "#ffffff"; g.lineWidth = 0.9;
  for (const [x, y, ang] of [[-24, -19, -0.7], [-10, 2, 0.5]]) {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.beginPath(); g.ellipse(0, 0, 3.6, 1.3, 0, 0, Math.PI * 2); g.fill();
    linha(g, -4.5, 0, 3, 0, "#aab4c2", 0.6);
    g.restore();
  }
}

export function desenharCama(g, now = 0) {
  colar(g, camada("cama", -40, -36, 80, 56, pintarCama));
  const respiro = Math.sin(now * 0.0016) * 0.018; // travesseiro fofo "respirando"
  g.save();
  g.translate(-17, -1);
  g.scale(1 - respiro * 0.5, 1 + respiro);
  g.translate(17, 1);
  colar(g, camada("travesseiro", -32, -24, 28, 30, pintarTravesseiro));
  g.restore();
}

// ───────────────────────── PORTÃO ─────────────────────────
// abertura 0..1: primeiro a tranca de ferro desliza, depois as folhas giram
export function desenharPortaoCorpo(g, abertura = 0) {
  const a = Math.max(0, Math.min(1, Number(abertura)));
  const suave = (t) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
  const trava = suave(a / 0.4);
  const giro = suave((a - 0.3) / 0.7);

  for (let li = 0; li < 2; li++) {
    const lado = PORTAO_LADOS[li];
    g.save();
    g.translate(27 * lado, 0);
    g.scale(-lado, 1); // x cresce do mourão para o meio
    const larg = 26.5 * (1 - giro * 0.78);
    const sobe = -giro * 11; // a ponta livre recua

    for (let i = 0; i < 4; i++) {
      const u0 = i / 4, u1 = (i + 1) / 4, um = (u0 + u1) / 2;
      g.beginPath();
      g.moveTo(u0 * larg, -13 + u0 * sobe);
      g.lineTo(um * larg, -18 + um * sobe);
      g.lineTo(u1 * larg, -13 + u1 * sobe);
      g.lineTo(u1 * larg, 11 + u1 * sobe);
      g.lineTo(u0 * larg, 11 + u0 * sobe);
      g.closePath();
      g.fillStyle = (i % 2 ? "#96632f" : "#8b5a2b");
      g.fill();
      g.strokeStyle = "#3e2723";
      g.lineWidth = 1.3;
      g.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const y = PORTAO_YS[k];
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(larg, y + sobe);
      g.lineTo(larg, y + 4 + sobe);
      g.lineTo(0, y + 4);
      g.closePath();
      g.fillStyle = "#5f6468";
      g.fill();
      g.strokeStyle = "#2b2b2e";
      g.lineWidth = 1;
      g.stroke();
      prego(g, 0.18 * larg, (y + 2) + 0.18 * sobe, 1.2);
      prego(g, 0.82 * larg, (y + 2) + 0.82 * sobe, 1.2);
    }
    // suporte da tranca
    if (lado === -1 || giro < 0.99) {
      const sx = 0.8 * larg, sy = -2 + 0.8 * sobe;
      caixa(g, sx - 2, sy - 3.5, 4, 7, 1, "#44484c", "#1f2022", 1);
    }
    g.restore();
  }

  // tranca: desliza para a folha esquerda e acompanha o giro dela
  const escala = 1 - giro * 0.78;
  g.save();
  g.translate(-27, -0.5);
  g.rotate(Math.atan2(-giro * 11, 26.5 * escala));
  const x0 = (16 - trava * 12) * escala;
  const comp = 22 * Math.max(0.35, escala);
  caixa(g, x0, -2, comp, 4, 2, "#8a9096", "#26282a", 1.2);
  linha(g, x0 + 2, -0.8, x0 + comp - 2, -0.8, "rgba(255,255,255,0.45)", 0.8);
  g.strokeStyle = "#26282a"; g.lineWidth = 2.2; // puxador
  g.beginPath(); g.moveTo(x0 + comp * 0.45, 0); g.lineTo(x0 + comp * 0.45, 5 - trava * 10); g.stroke();
  g.restore();

  // mourões
  for (let mi = 0; mi < 2; mi++) {
    const x = PORTAO_MOUROES_X[mi];
    caixa(g, x, -20, 6, 33, 2, "#6d4320", "#3e2723");
    g.beginPath();
    g.moveTo(x - 1, -19); g.lineTo(x + 3, -25); g.lineTo(x + 7, -19);
    g.closePath();
    g.fillStyle = "#8b5a2b"; g.fill();
    g.strokeStyle = "#3e2723"; g.lineWidth = 1.4; g.lineJoin = "round"; g.stroke();
    for (let di = 0; di < 2; di++) {
      caixa(g, x - 0.5, PORTAO_DOBRADICAS_Y[di] - 1.5, 7, 3, 1, "#44484c", null);
    }
  }
}
