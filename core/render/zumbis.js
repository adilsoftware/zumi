// 🎨 Desenho dos zumbis (todos os tipos e mutações)
import { ajustarCor, corParaRGB, seedEstavel, criarCanvas, rndSeed, desenharPoligono, desenharBarraVida } from './utils.js';
import { ctx, isLowPerf, state } from '../state.js';
import { desenharSombraSuave, desenharGotaChama, warmGlowCanvas, emberSprite } from './sprites.js';

const CORES_ROUPAS_ZUMBI = [
  null,
  "#4b3b8c", // jaqueta roxa
  "#962d2d", // camisa vermelha
  "#2d2d2d", // casaco escuro
  "#e67e22", // colete laranja
  "#d35400", // jaqueta ferrugem
  "#1abc9c", // camisa turquesa
  "#eceff1"  // jaleco branco
];
const CORES_BONE_ZUMBI = ["#2c3e50", "#c0392b", "#2980b9", "#27ae60"];
const PUPILAS_ZUMBI = ["#ff0000", "#e65100", "#d50000", "#ff8f00", "#b71c1c"];
const _tingirCache = new Map();

function tingirSangue(hex, f) {
  const key = `${hex}|${f}`;
  const cached = _tingirCache.get(key);
  if (cached !== undefined) return cached;
  const rgb = corParaRGB(hex);
  if (!rgb) return hex;
  const res = `rgb(${Math.round(rgb[0] + (190 - rgb[0]) * f)},${Math.round(rgb[1] * (1 - f * 0.55))},${Math.round(rgb[2] * (1 - f * 0.55))})`;
  if (_tingirCache.size >= 100) _tingirCache.delete(_tingirCache.keys().next().value);
  _tingirCache.set(key, res);
  return res;
}

// ==================== 👑 CHEFES ====================
// Corpos pré-renderizados (um por fase). Tudo escala com z.r; frente = +x.
const TAM_CHEFE = 256;

function criarCorpoFogo(fase) {
  const c = criarCanvas(TAM_CHEFE, TAM_CHEFE);
  const g = c.getContext('2d');
  const m = TAM_CHEFE / 2, r = m - 6;
  g.beginPath();
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * 2 / 18) * i;
    const rr = r * (0.91 + rndSeed(i + 3) * 0.09);
    g.lineTo(m + Math.cos(a) * rr, m + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = ["#3b1a12", "#421308", "#4d0d04"][fase - 1];
  g.fill();
  g.save();
  g.clip();
  // placas de basalto
  for (let i = 0; i < 26; i++) {
    const a = rndSeed(i * 5 + 1) * Math.PI * 2, d = Math.sqrt(rndSeed(i * 5 + 2)) * r;
    g.fillStyle = i % 2 ? "rgba(15,6,4,0.45)" : "rgba(130,70,50,0.22)";
    desenharPoligono(g, m + Math.cos(a) * d, m + Math.sin(a) * d, 12 + rndSeed(i * 5 + 3) * 18, 5 + (i % 2), i);
    g.fill();
  }
  // rachaduras de lava: mais largas e claras a cada fase
  g.lineCap = "round";
  g.lineJoin = "round";
  const caminhos = [];
  for (let i = 0; i < 5 + fase * 2; i++) {
    let a = (Math.PI * 2 / (5 + fase * 2)) * i + rndSeed(i + 40) * 0.5;
    let x = m + Math.cos(a) * 20, y = m + Math.sin(a) * 20;
    const p = [[x, y]];
    for (let k = 0; k < 4; k++) {
      a += (rndSeed(i * 9 + k) - 0.5) * 1.3;
      x += Math.cos(a) * 25; y += Math.sin(a) * 25;
      p.push([x, y]);
    }
    caminhos.push(p);
  }
  const traco = (cor, w) => {
    g.strokeStyle = cor; g.lineWidth = w;
    for (const p of caminhos) {
      g.beginPath();
      p.forEach(([x, y]) => g.lineTo(x, y));
      g.stroke();
    }
  };
  traco("rgba(255,80,0,0.35)", 10 + fase * 4);
  traco(fase === 3 ? "#ffab40" : "#ff6d00", 3 + fase * 1.5);
  traco(fase === 3 ? "#fffde7" : "#ffd54f", fase);
  g.restore();
  g.strokeStyle = "#170703";
  g.lineWidth = 8;
  g.stroke();
  return c;
}

function criarCorpoSangue(fase) {
  const c = criarCanvas(TAM_CHEFE, TAM_CHEFE);
  const g = c.getContext('2d');
  const m = TAM_CHEFE / 2, r = m - 6;
  g.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (Math.PI * 2 / 24) * i;
    const rr = r * (i % 2 ? 0.99 : 0.93);
    g.lineTo(m + Math.cos(a) * rr, m + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = ["#7b1113", "#730a10", "#64040c"][fase - 1];
  g.fill();
  g.save();
  g.clip();
  // músculos expostos
  for (let i = 0; i < 18; i++) {
    const a = rndSeed(i * 7 + 2) * Math.PI * 2, d = Math.sqrt(rndSeed(i * 7 + 3)) * r * 0.85;
    g.fillStyle = i % 3 ? "rgba(190,45,45,0.38)" : "rgba(40,0,5,0.40)";
    g.beginPath();
    g.ellipse(m + Math.cos(a) * d, m + Math.sin(a) * d, 26, 12, a + 1.2, 0, Math.PI * 2);
    g.fill();
  }
  // veias ramificadas
  g.lineCap = "round";
  g.strokeStyle = fase === 3 ? "#ff5252" : "#2e0004";
  for (let i = 0; i < 6 + fase * 2; i++) {
    const a = (Math.PI * 2 / (6 + fase * 2)) * i + rndSeed(i + 70) * 0.6;
    const mx = m + Math.cos(a + 0.35) * r * 0.5, my = m + Math.sin(a + 0.35) * r * 0.5;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(m, m);
    g.quadraticCurveTo(mx, my, m + Math.cos(a) * r, m + Math.sin(a) * r);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(mx, my);
    g.lineTo(mx + Math.cos(a - 0.6) * 30, my + Math.sin(a - 0.6) * 30);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "#290003";
  g.lineWidth = 8;
  g.stroke();
  return c;
}

const CORPOS_FOGO = [1, 2, 3].map(criarCorpoFogo);
const CORPOS_SANGUE = [1, 2, 3].map(criarCorpoSangue);

const faseChefe = (z) => Math.min(3, Math.max(1, Math.round(z.fase || 1)));

// 0 → 1 desde que o golpe atual começou (o objeto z só informa QUAL golpe)
function progressoCast(z, now, dur = 600) {
  const cast = z.cast || null;
  if (z._castVis !== cast) { z._castVis = cast; z._castIni = now; }
  return cast ? Math.min(1, (now - z._castIni) / dur) : 0;
}

// Espinho/chifre curvo: base em (x,y), apontando para `ang`
function espinho(x, y, ang, comp, larg, cor, borda, curva = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = cor;
  ctx.strokeStyle = borda;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -larg);
  ctx.quadraticCurveTo(comp * 0.6, -larg * 0.7 + curva * 0.4, comp, curva);
  ctx.quadraticCurveTo(comp * 0.5, larg * 0.5 + curva * 0.2, 0, larg);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function punho(x, y, r, cor, borda, junta, lado) {
  ctx.fillStyle = cor;
  ctx.strokeStyle = borda;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = junta;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.arc(x + r * 0.58, y + k * r * 0.45 + lado * r * 0.05, r * 0.19, 0, Math.PI * 2);
    ctx.fill();
  }
}

function olhosChefe(z, R, cor, halo) {
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(R * 0.62, -R * 0.23, R * 0.17, 0, Math.PI * 2);
  ctx.arc(R * 0.62, R * 0.23, R * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = z.isMad ? "#00ff66" : cor;
  for (let lado = -1; lado <= 1; lado += 2) {
    ctx.beginPath();
    ctx.ellipse(R * 0.62, lado * R * 0.23, R * 0.11, R * 0.065, lado * -0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharChefeFogo(z, now) {
  const R = z.r || 30, fase = faseChefe(z), cast = z.cast || null;
  const p = progressoCast(z, now);
  const atk = z.attackProgress || 0;
  const pulso = 0.5 + 0.5 * Math.sin(now * (0.003 + fase * 0.002));

  const a0 = ctx.globalAlpha;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = a0 * (0.45 + fase * 0.12 + pulso * 0.1);
  const g = R * (3.8 + fase * 0.4 + (cast === "nova" ? p * 1.2 : 0));
  ctx.drawImage(warmGlowCanvas, -g / 2, -g / 2, g, g);
  ctx.globalAlpha = a0;
  ctx.globalCompositeOperation = "source-over";

  // Labaredas nas costas (na investida viram um rastro longo)
  const nChamas = 3 + fase * 2;
  ctx.save();
  ctx.rotate(-Math.PI / 2); // "para cima" da chama = para trás do chefe
  for (let i = 0; i < nChamas; i++) {
    const t = i / (nChamas - 1) - 0.5;
    const h = R * (0.95 + fase * 0.18 + (cast === "charge" ? p * 1.3 : 0))
      * (1 - Math.abs(t) * 0.6) * (1 + Math.sin(now * 0.013 + i * 2.1) * 0.16);
    const x = t * R * 1.5, bal = Math.sin(now * 0.008 + i * 1.7) * R * 0.18;
    desenharGotaChama(x, -R * 0.45, R * 0.3, h, bal, fase === 3 ? "#ff3d00" : "#e65100");
    desenharGotaChama(x, -R * 0.45, R * 0.19, h * 0.72, bal * 0.7, "#ff9100");
    desenharGotaChama(x, -R * 0.45, R * 0.09, h * 0.45, bal * 0.5, fase === 3 ? "#fffde7" : "#ffd54f");
  }
  ctx.restore();

  // Punhos de magma
  for (let lado = -1; lado <= 1; lado += 2) {
    let x = R * 0.68 + atk * R * 0.5, y = lado * R * 0.92;
    if (cast === "charge") { x -= p * R * 0.75; y *= 1 + p * 0.08; }
    if (cast === "nova") { x -= p * R * 0.6; y *= 1 + p * 0.35; }
    punho(x, y, R * 0.38, "#3a1a12", "#170703", pulso > 0.5 ? "#ffd54f" : "#ff6d00", lado);
  }

  ctx.save();
  if (cast === "charge") ctx.scale(1 + p * 0.14, 1 - p * 0.1);
  if (cast === "nova") { const s = 1 + Math.sin(now * 0.04) * 0.04 * p; ctx.scale(s, s); }
  ctx.drawImage(CORPOS_FOGO[fase - 1], -R * 1.05, -R * 1.05, R * 2.1, R * 2.1);

  // Ombreiras de rocha
  for (let lado = -1; lado <= 1; lado += 2) {
    ctx.fillStyle = "#24100b"; ctx.strokeStyle = "#ff6d00"; ctx.lineWidth = 2;
    desenharPoligono(ctx, -R * 0.08, lado * R * 0.82, R * 0.36, 6, lado * 0.4);
    ctx.fill(); ctx.stroke();
  }

  // Núcleo incandescente
  const nucleo = R * (0.14 + fase * 0.04 + pulso * 0.04 + (cast === "nova" ? p * 0.22 : 0));
  const tn = nucleo * 6;
  ctx.drawImage(emberSprite, -R * 0.1 - tn / 2, -tn / 2, tn, tn);
  ctx.fillStyle = fase === 3 || cast === "nova" ? "#fffde7" : "#ffd54f";
  desenharPoligono(ctx, -R * 0.1, 0, nucleo, 6, now * 0.001);
  ctx.fill();

  // Chifres: crescem com a fase
  for (let lado = -1; lado <= 1; lado += 2) {
    espinho(R * 0.45, lado * R * 0.55, lado * 0.45, R * (0.5 + fase * 0.16), R * 0.17,
      "#1c100c", fase === 3 ? "#ffab40" : "#6d4c41", -lado * R * 0.28);
  }
  olhosChefe(z, R, "#fff59d", "rgba(255,140,0,0.45)");

  // Bocarra em brasa
  ctx.strokeStyle = cast ? "#fffde7" : "#ff9100";
  ctx.lineWidth = Math.max(2, R * (cast ? 0.12 : 0.07));
  ctx.lineJoin = "miter";
  ctx.beginPath();
  for (let k = -3; k <= 3; k++) ctx.lineTo(R * (0.83 + (k % 2 ? 0.07 : 0)), k * R * 0.065);
  ctx.stroke();
  ctx.restore();

  // Brasas em órbita
  const nBrasas = fase * 4;
  for (let i = 0; i < nBrasas; i++) {
    const a = now * 0.0015 * (i % 2 ? 1 : -1.4) + (Math.PI * 2 / nBrasas) * i;
    let d = R * (1.35 + 0.18 * Math.sin(now * 0.004 + i));
    if (cast === "nova") d = R * (2.3 - 1.4 * ((now * 0.0022 + i * 0.13) % 1)); // sugadas para o centro
    const s = R * (cast === "nova" ? 0.5 : 0.34);
    ctx.drawImage(emberSprite, Math.cos(a) * d - s / 2, Math.sin(a) * d - s / 2, s, s);
  }

  // Seta da investida
  if (cast === "charge") {
    ctx.strokeStyle = "#ffd54f"; ctx.lineWidth = R * 0.11; ctx.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = a0 * p * (0.35 + 0.65 * (Math.floor(now / 90) % 3 === k ? 1 : 0.25));
      const x = R * (1.45 + k * 0.35);
      ctx.beginPath(); ctx.moveTo(x, -R * 0.35); ctx.lineTo(x + R * 0.25, 0); ctx.lineTo(x, R * 0.35); ctx.stroke();
    }
    ctx.globalAlpha = a0;
  }
}

function desenharGiganteSangue(z, now) {
  const R = z.r || 95, fase = faseChefe(z), cast = z.cast || null;
  const p = progressoCast(z, now);
  const atk = z.attackProgress || 0;
  const bpm = now * (0.004 + fase * 0.0015);
  const batida = Math.pow(Math.max(0, Math.sin(bpm)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(bpm - 0.9)), 6);

  // Braços: o direito é maior (é o que arremessa)
  for (let lado = -1; lado <= 1; lado += 2) {
    const grande = lado === 1;
    const rm = R * (grande ? 0.46 : 0.36);
    let x = R * 0.7 + atk * R * 0.5, y = lado * R * 0.95, s = 1;
    if (cast === "stomp") { x = R * (0.7 - p * 0.45); y = lado * R * (0.95 + p * 0.4); s = 1 + p * 0.35; }
    if (cast === "throw" && grande) { x = R * (0.7 - p * 1.5); y = R * (0.95 + p * 0.3); }
    ctx.strokeStyle = "#4a060a"; ctx.lineWidth = rm * 1.1; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, lado * R * 0.6); ctx.quadraticCurveTo(x * 0.3, y * 1.15, x, y); ctx.stroke();
    punho(x, y, rm * s, "#8e1a1a", "#290003", "#e8dcc0", lado);
    if (cast === "throw" && grande) {
      const rc = R * (0.15 + p * 0.33);
      ctx.fillStyle = "#4a0005"; ctx.strokeStyle = "#ff5252"; ctx.lineWidth = 2.5;
      desenharPoligono(ctx, x, y, rc, 9, now * 0.006);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,120,120,0.7)";
      ctx.beginPath(); ctx.arc(x - rc * 0.3, y - rc * 0.3, rc * 0.22, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.save();
  const escala = 1 + batida * 0.025 + (cast === "stomp" ? p * 0.15 : 0);
  ctx.scale(escala, escala);

  // Espinhos de osso nas costas: mais e maiores a cada fase
  const n = 3 + fase * 2;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1) - 0.5) * 2.6;
    espinho(Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85, a,
      R * (0.3 + fase * 0.13) * (i % 2 ? 0.75 : 1), R * 0.14, "#e8dcc0", "#5d3a2a");
  }
  ctx.drawImage(CORPOS_SANGUE[fase - 1], -R * 1.05, -R * 1.05, R * 2.1, R * 2.1);

  // Coração exposto
  const rc = R * (0.24 + batida * 0.08);
  ctx.fillStyle = `rgba(255,40,40,${0.18 + fase * 0.07 + batida * 0.2})`;
  ctx.beginPath(); ctx.arc(-R * 0.18, 0, rc * 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = fase === 3 ? "#ff5252" : "#d50000";
  ctx.strokeStyle = "#290003"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(-R * 0.18, 0, rc, rc * 0.85, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // costelas prendendo o coração
  ctx.strokeStyle = "#e8dcc0"; ctx.lineWidth = R * 0.075; ctx.lineCap = "round";
  for (let lado = -1; lado <= 1; lado += 2) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(-R * 0.18 + k * R * 0.24, lado * R * 0.5);
      ctx.quadraticCurveTo(-R * 0.18 + k * R * 0.3, lado * R * 0.3, -R * 0.18 + k * R * 0.17, lado * R * 0.14);
      ctx.stroke();
    }
  }

  // Cabeça afundada, presas e olhos
  ctx.fillStyle = "#8e1a1a"; ctx.strokeStyle = "#290003"; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(R * 0.58, 0, R * 0.4, R * 0.46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const boca = cast ? 0.2 : 0.11;
  ctx.fillStyle = "#1a0002";
  ctx.beginPath(); ctx.ellipse(R * 0.85, 0, R * boca, R * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  for (let lado = -1; lado <= 1; lado += 2) {
    espinho(R * 0.76, lado * R * 0.26, -lado * 0.1, R * 0.38, R * 0.08, "#f5ecd7", "#5d3a2a", -lado * R * 0.14);
  }
  olhosChefe(z, R, "#ffca28", "rgba(255,200,0,0.30)");
  ctx.restore();

  // Poeira/sangue subindo enquanto prepara o pisão
  if (cast === "stomp") {
    ctx.fillStyle = "#b71c1c";
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 / 10) * i, t = (now * 0.0025 + i * 0.37) % 1;
      const d = R * (1.25 + t * 0.6);
      ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.11 * (1 - t) * p, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ==================== 🧟 ZUMBIS COMUNS ====================
const TAU = Math.PI * 2;
const _corpoCache = new Map();

// Acima desse número de zumbis na tela, os detalhes miúdos desligam sozinhos (FPS em horda).
const COROA_LIDER_PTS = [[-2,-12],[-15,-7],[-6,-2],[-17,0],[-6,2],[-15,7],[-2,12],[5,8],[5,-8]];
const _dashLider = [12, 9];
const _dashBrute = [6, 3];
const _dashVazio = [];
let _quadro = -1, _contagem = 0, _detalhado = true;
function contarZumbi(now) {
  if (now !== _quadro) {
    const limite = isLowPerf ? 14 : 35;
    _detalhado = _contagem <= limite;
    _quadro = now;
    _contagem = 0;
  }
  _contagem++;
}

// Corpo com volume, carne podre, feridas e roupa rasgada: desenhado 1x e reaproveitado.
function corpoZumbi(r, cor, roupa, variante) {
  const R = Math.round(r);
  const esc = isLowPerf ? 1 : 2;
  const key = `${R}|${esc}|${cor}|${roupa}|${variante}`;
  const salvo = _corpoCache.get(key);
  if (salvo) return salvo;

  const meio = R + 4;
  const c = criarCanvas(meio * 2 * esc, meio * 2 * esc);
  const g = c.getContext('2d');
  g.scale(esc, esc);
  g.translate(meio, meio);
  const rnd = (n) => rndSeed(variante * 31 + n);
  const contorno = () => {
    g.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = TAU / 28 * i;
      const rr = R * (0.97 + 0.035 * Math.sin(a * 3 + variante) + 0.02 * Math.sin(a * 7 + variante * 2));
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
  };

  contorno();
  g.fillStyle = cor; g.fill();
  g.save(); g.clip();

  // manchas de decomposição
  for (let i = 0; i < 9; i++) {
    const a = rnd(i * 3) * TAU, d = Math.sqrt(rnd(i * 3 + 1)) * R;
    g.fillStyle = i % 3 ? "rgba(5,25,10,0.20)" : "rgba(210,230,130,0.16)";
    g.beginPath();
    g.ellipse(Math.cos(a) * d, Math.sin(a) * d, R * (0.12 + rnd(i * 3 + 2) * 0.22), R * 0.12, a, 0, TAU);
    g.fill();
  }
  // veias
  g.strokeStyle = "rgba(45,10,55,0.32)"; g.lineWidth = Math.max(0.8, R * 0.04); g.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const a = rnd(50 + i) * TAU, x = Math.cos(a) * R, y = Math.sin(a) * R;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x * 0.6 - y * 0.3, y * 0.6 + x * 0.3, x * 0.3, y * 0.3);
    g.moveTo(x * 0.65 - y * 0.12, y * 0.65 + x * 0.12);
    g.lineTo(x * 0.5 + y * 0.2, y * 0.5 - x * 0.2);
    g.stroke();
  }

  if (roupa) {
    g.beginPath();
    g.moveTo(-R * 1.2, -R * 1.2);
    g.lineTo(R * 0.02, -R * 1.2);
    for (let i = 0; i <= 10; i++) { // barra rasgada
      const y = -R + i * R * 0.2;
      g.lineTo(R * ((i % 2 ? -0.18 : 0.08) - rnd(70 + i) * 0.14), y);
    }
    g.lineTo(R * 0.02, R * 1.2);
    g.lineTo(-R * 1.2, R * 1.2);
    g.closePath();
    g.fillStyle = roupa; g.fill();
    g.strokeStyle = "rgba(0,0,0,0.4)"; g.lineWidth = 1.2; g.lineJoin = "round"; g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.22)"; g.lineWidth = R * 0.07;
    for (let k = -1; k <= 1; k++) { // dobras
      g.beginPath(); g.moveTo(-R * 0.9, k * R * 0.5);
      g.quadraticCurveTo(-R * 0.55, k * R * 0.6 + R * 0.1, -R * 0.2, k * R * 0.38); g.stroke();
    }
    g.fillStyle = "rgba(125,0,0,0.6)";
    g.beginPath(); g.ellipse(-R * 0.5, (rnd(90) - 0.5) * R, R * 0.25, R * 0.15, rnd(91) * 3, 0, TAU); g.fill();
  }

  // ferida: aberta, com osso ou costurada
  const fx = -R * (0.2 + rnd(100) * 0.3), fy = (rnd(101) > 0.5 ? 1 : -1) * R * 0.48;
  g.save(); g.translate(fx, fy); g.rotate((rnd(102) - 0.5) * 1.6);
  if (variante % 3 === 2) {
    g.strokeStyle = "#3a0707"; g.lineWidth = R * 0.07;
    g.beginPath(); g.moveTo(-R * 0.32, 0); g.lineTo(R * 0.32, 0); g.stroke();
    g.strokeStyle = "#111"; g.lineWidth = R * 0.045;
    for (let k = -2; k <= 2; k++) {
      g.beginPath(); g.moveTo(k * R * 0.13 - R * 0.03, -R * 0.11); g.lineTo(k * R * 0.13 + R * 0.03, R * 0.11); g.stroke();
    }
  } else {
    g.fillStyle = "#4d0606";
    g.beginPath(); g.ellipse(0, 0, R * 0.34, R * 0.2, 0, 0, TAU); g.fill();
    g.fillStyle = "#a81c1c";
    g.beginPath(); g.ellipse(0, 0, R * 0.25, R * 0.13, 0, 0, TAU); g.fill();
    if (variante % 3 === 1) {
      g.strokeStyle = "#efe6cf"; g.lineWidth = R * 0.065;
      for (let k = -1; k <= 1; k++) {
        g.beginPath(); g.moveTo(k * R * 0.14, -R * 0.11); g.quadraticCurveTo(k * R * 0.14 + R * 0.07, 0, k * R * 0.14, R * 0.11); g.stroke();
      }
    }
  }
  g.restore();

  // volume: luz no centro, sombra nas bordas
  const sombra = g.createRadialGradient(R * 0.15, -R * 0.2, R * 0.1, 0, 0, R);
  sombra.addColorStop(0, "rgba(255,255,220,0.20)");
  sombra.addColorStop(0.55, "rgba(0,0,0,0)");
  sombra.addColorStop(1, "rgba(0,0,0,0.48)");
  g.fillStyle = sombra; g.fillRect(-R - 4, -R - 4, R * 2 + 8, R * 2 + 8);
  g.restore();

  contorno();
  g.strokeStyle = "#0d3318"; g.lineWidth = 3; g.stroke();

  const sprite = { c, meio };
  if (_corpoCache.size >= 400) _corpoCache.delete(_corpoCache.keys().next().value);
  _corpoCache.set(key, sprite);
  return sprite;
}

// Estado da animação: o passo avança conforme o zumbi realmente se desloca.
function animZumbi(z, rx, ry, now, sd) {
  const x = z.x ?? rx, y = z.y ?? ry;
  let an = z._an;
  if (!an) an = z._an = { x, y, t: now, passo: (sd % 628) / 100, mov: 0 };
  const dt = now - an.t;
  if (dt > 0) {
    const d = Math.hypot(x - an.x, y - an.y);
    if (dt < 250 && d < 120) {
      an.passo += d * 0.11;
      const alvo = Math.min(1, d / dt * 14);
      an.mov += (alvo - an.mov) * (1 - Math.exp(-dt / 120));
    } else an.mov = 0;
    an.x = x; an.y = y; an.t = now;
  }
  return an;
}

function bracoZumbi(R, lado, an, atk, now, sd, cc, grosso) {
  const k = R / 20 * grosso;
  const bote = atk * (lado === (sd % 2 ? 1 : -1) ? 18 : 10);
  const balanco = Math.sin(an.passo + (lado > 0 ? Math.PI : 0)) * 5 * an.mov;
  const tremor = Math.sin(now * 0.0035 + sd + lado * 2) * 1.6;
  const sx = R * 0.1, sy = lado * R * 0.78;
  const hx = R + (balanco + tremor + bote) * R / 20;
  const hy = lado * R * (0.66 - atk * 0.22);
  const cx = R * 0.62, cy = lado * R * (1.13 - atk * 0.2);

  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cx, cy, hx, hy);
  ctx.strokeStyle = "#0d3318"; ctx.lineWidth = 10.5 * k; ctx.stroke();
  ctx.strokeStyle = cc.armColor; ctx.lineWidth = 7.5 * k; ctx.stroke();
  if (cc.sleeveColor) {
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + cx) / 2, (sy + cy) / 2, (sx + 2 * cx + hx) / 4, (sy + 2 * cy + hy) / 4);
    ctx.strokeStyle = cc.sleeveColor; ctx.lineWidth = 10 * k; ctx.stroke();
  }

  // dedos com garras, que se abrem no ataque
  const dir = Math.atan2(hy - cy, hx - cx) * 0.55;
  const abre = 0.48 + atk * 0.28 + Math.sin(now * 0.005 + sd + lado) * 0.08;
  if (_detalhado) {
    for (let parte = 0; parte < 2; parte++) {
      const de = parte ? 11 * k : 0, ate = (parte ? 15.5 : 11) * k;
      ctx.beginPath();
      for (let d = -1; d <= 1; d++) {
        const ux = Math.cos(dir + d * abre), uy = Math.sin(dir + d * abre);
        ctx.moveTo(hx + ux * de, hy + uy * de); ctx.lineTo(hx + ux * ate, hy + uy * ate);
      }
      ctx.strokeStyle = parte ? "#e4dcae" : cc.handColor; ctx.lineWidth = (parte ? 2 : 4) * k; ctx.stroke();
    }
  }
  ctx.fillStyle = cc.handColor; ctx.strokeStyle = "#0d3318"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(hx, hy, 6.5 * k, 0, TAU); ctx.fill(); ctx.stroke();
}

function pesZumbi(R, an) {
  ctx.fillStyle = "#1c241b"; ctx.strokeStyle = "#090d09"; ctx.lineWidth = 1.5;
  for (let lado = -1; lado <= 1; lado += 2) {
    const s = Math.sin(an.passo + (lado > 0 ? 0 : Math.PI)) * an.mov;
    ctx.beginPath();
    ctx.ellipse(s * R * 0.85, lado * R * 0.55, R * 0.42, R * 0.24, 0, 0, TAU);
    ctx.fill(); ctx.stroke();
  }
}

function rostoZumbi(z, R, now, sd, atk, eyeColor) {
  const lider = z.isLeader;
  const eyeR = (lider ? 3.6 : 2.7 + (sd % 3) * 0.25) * Math.max(0.85, R / 20);
  const ex = R * 0.4, ey = Math.max(5, R * 0.3);

  // boca: mastiga devagar e escancara no ataque
  const abre = R * (0.07 + atk * 0.17 + 0.025 * (1 + Math.sin(now * 0.004 + sd)));
  const mx = R * 0.77, mw = R * 0.33;
  ctx.fillStyle = "#210003"; ctx.strokeStyle = "#4f0b0b"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(mx, 0, abre, mw, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#efe8c4";
  ctx.beginPath();
  if (_detalhado) for (let i = -2; i <= 2; i++) {
    if (i === sd % 5 - 2) continue; // dente faltando
    const y = i * mw * 0.36, x = mx + abre * Math.sqrt(1 - (y / mw) ** 2);
    ctx.moveTo(x, y - mw * 0.14); ctx.lineTo(x - Math.min(abre * 1.1, R * 0.13), y); ctx.lineTo(x, y + mw * 0.14);
  }
  ctx.fill();

  // baba (ou espuma, se estiver louco) escorrendo
  if (_detalhado && (z.isMad || sd % 3 === 0)) {
    const t = (now * 0.0007 + (sd % 10) / 10) % 1;
    ctx.fillStyle = z.isMad ? `rgba(240,255,240,${0.9 * (1 - t)})` : `rgba(150,15,15,${0.85 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(R * (0.93 + t * 0.55), mw * 0.45, R * 0.1 * (1 - t * 0.5), 0, TAU);
    ctx.fill();
  }

  // piscada ocasional
  const ciclo = (now + sd * 137) % (2600 + sd % 1700);
  const palpebra = ciclo < 160 ? Math.max(0.12, Math.abs(ciclo / 80 - 1)) : 1;
  const forte = z.mutation || z.isMad || lider;
  for (let lado = -1; lado <= 1; lado += 2) {
    const y = lado * ey;
    const a0 = ctx.globalAlpha;
    if (_detalhado || forte) {
    ctx.fillStyle = "rgba(0,0,0,0.5)"; // órbita funda
    ctx.beginPath(); ctx.arc(ex, y, eyeR * 1.55, 0, TAU); ctx.fill();
    ctx.globalAlpha = a0 * ((forte ? 0.35 : 0.16) + 0.08 * Math.sin(now * 0.006 + sd));
    ctx.fillStyle = eyeColor;
    ctx.beginPath(); ctx.arc(ex, y, eyeR * 2.2, 0, TAU); ctx.fill();
    ctx.globalAlpha = a0;
    }
    ctx.fillStyle = eyeColor;
    ctx.beginPath(); ctx.ellipse(ex, y, eyeR * palpebra, eyeR, 0, 0, TAU); ctx.fill();
    if (palpebra > 0.5) {
      ctx.fillStyle = z.isMad ? "#006622" : (lider ? "#3d0000" : PUPILAS_ZUMBI[sd % 5]);
      ctx.beginPath();
      ctx.arc(ex + eyeR * 0.35, y + Math.sin(now * 0.0017 + sd) * eyeR * 0.3, eyeR * 0.48, 0, TAU);
      ctx.fill();
    }
  }
}

function acessorioZumbi(R, chap, sd, now) {
  if (chap === 0) {
    ctx.fillStyle = "#f1c40f"; ctx.strokeStyle = "#7d6608"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-R * 0.25, 0, R * 0.55, R * 0.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(-R * 0.65, -R * 0.1, R * 0.8, R * 0.2);
    ctx.strokeStyle = "#3b3204"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-R * 0.5, -R * 0.5); ctx.lineTo(-R * 0.3, -R * 0.25); ctx.lineTo(-R * 0.42, -R * 0.12); ctx.stroke();
  } else if (chap === 1) {
    const cor = CORES_BONE_ZUMBI[sd % 4];
    ctx.fillStyle = ajustarCor(cor, -0.25); ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(-R * 0.78, 0, R * 0.32, R * 0.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cor;
    ctx.beginPath(); ctx.arc(-R * 0.3, 0, R * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      ctx.moveTo(-R * 0.3 + Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5);
      ctx.lineTo(-R * 0.3 - Math.cos(a) * R * 0.5, -Math.sin(a) * R * 0.5);
    }
    ctx.stroke();
    ctx.fillStyle = "#ddd"; ctx.beginPath(); ctx.arc(-R * 0.3, 0, R * 0.09, 0, TAU); ctx.fill();
  } else if (chap === 2) {
    ctx.fillStyle = sd % 2 === 0 ? "#e74c3c" : "#2c3e50"; ctx.strokeStyle = "#111"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-R * 0.1, 0, R * 0.78, Math.PI * 0.65, Math.PI * 1.35); ctx.lineTo(-R * 0.2, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    const v = Math.sin(now * 0.006 + sd) * 3;
    ctx.beginPath(); ctx.moveTo(-R * 0.85, -2); ctx.lineTo(-R - 10, -7 + v); ctx.lineTo(-R - 5, v * 0.5); ctx.lineTo(-R - 10, 7 + v); ctx.lineTo(-R * 0.85, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (chap === 3) {
    const cor = sd % 2 === 0 ? "#8e44ad" : "#16a085";
    ctx.fillStyle = cor; ctx.strokeStyle = "#1b1b1b"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-R * 0.3, 0, R * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = ajustarCor(cor, -0.3); ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = -2; k <= 2; k++) { const y = k * R * 0.17, w = Math.sqrt((R * 0.5) ** 2 - y * y); ctx.moveTo(-R * 0.3 - w, y); ctx.lineTo(-R * 0.3 + w, y); }
    ctx.stroke();
    ctx.fillStyle = ajustarCor(cor, 0.35);
    ctx.beginPath(); ctx.arc(-R * 0.85, 0, R * 0.2, 0, TAU); ctx.fill();
  } else {
    // sem chapéu: tufos de cabelo ralo
    ctx.strokeStyle = "rgba(20,20,12,0.75)"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (rndSeed(sd % 89 + i) - 0.5) * 2.5, d = R * (0.35 + rndSeed(sd % 83 + i) * 0.3);
      ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      ctx.quadraticCurveTo(Math.cos(a + 0.25) * (d + R * 0.25), Math.sin(a + 0.25) * (d + R * 0.25), Math.cos(a) * (d + R * 0.42), Math.sin(a) * (d + R * 0.42));
    }
    ctx.stroke();
  }
}

export function desenharZumbi(rx, ry, z, now) {
  ctx.save();
  ctx.translate(rx, ry);

  const em = z.em || 0;
  if (em > 0 && em < 1) {
    // Animação emergindo da terra (buraco escuro + torrões + escala subindo)
    const R = z.r || 22;
    ctx.fillStyle = "#2b1d12";
    ctx.strokeStyle = "#4e342e";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 6, R * 1.25, R * 0.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#6d4c41";
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + (z.x % 3);
      const px = Math.cos(a) * R * (0.9 + em * 0.35), py = 6 + Math.sin(a) * R * 0.55;
      ctx.moveTo(px + 3.2, py); ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.translate(0, (1 - em) * 14);
    const escEm = 0.45 + 0.55 * em;
    ctx.scale(escEm, escEm);
    ctx.globalAlpha *= Math.min(1, 0.35 + em * 0.75);
  } else {
    desenharSombraSuave(z.r * 0.18, z.r * 0.55, z.r * 2.5, z.r * 1.15, 0.85);
  }

  const chefe = z.type === "fire_boss" || z.type === "blood";
  if (!chefe) desenharBarraVida(ctx, -z.r - 12, z.r * 1.8, 5, z.hp, z.maxHp || 150, "#2ecc71");

  ctx.rotate(z.angle || 0);

  if (chefe) {
    if (z.type === "fire_boss") desenharChefeFogo(z, now);
    else desenharGiganteSangue(z, now);
    if (z._hitUntil > now) {
      ctx.fillStyle = "rgba(255, 65, 65, 0.36)";
      ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.rotate(-(z.angle || 0));
    desenharBarraVida(ctx, -z.r * 1.7 - 8, z.r * 2.4, 8, z.hp, z.maxHp || 150, "#ff5252"); // por cima de chamas e espinhos
    ctx.restore();
    return;
  }

  contarZumbi(now);
  const R = z.r;
  const sd = seedEstavel(z);
  const an = animZumbi(z, rx, ry, now, sd);
  const atk = z.attackProgress || 0;
  const a0 = ctx.globalAlpha;

  const blink = z.type === "bomber" && z.fuse !== undefined && z.fuse >= 0 && (Math.floor(now / 90) % 2 === 0);
  const inBloodMoon = Boolean(state.isBloodMoon);
  const bloodTint = Boolean(z.bloodTint);
  const bv = z.bv || z.biomeVariant || null;
  let cc = z._colCache;
  if (!cc || cc.type !== z.type || cc.mut !== z.mutation || cc.bm !== inBloodMoon ||
      cc.bt !== bloodTint || cc.cv !== z.clothesVariant || cc.blink !== blink || cc.bv !== bv) {
    let bodyColor = inBloodMoon ? "#27ae60" : "#218c4d";
    let armColor = "#2ecc71";
    let handColor = "#1e824c";
    let eyeColor = "#ffffff";

    if (z.type === "healer") {
      bodyColor = "#7fa82e"; armColor = "#c0d43a"; handColor = "#5f7d1f"; eyeColor = "#fffde7";
    }
    if (z.type === "bomber") {
      bodyColor = "#c0661a"; armColor = "#e67e22"; handColor = "#8a3b0b"; eyeColor = "#ffeb3b";
      if (blink) { bodyColor = "#ffffff"; armColor = "#ffe0b2"; }
    } else if (z.type === "brute") {
      bodyColor = "#3f5b4a"; armColor = "#5f7f6b"; handColor = "#2b3f33"; eyeColor = "#ff5252";
    } else if (z.type === "runner") {
      bodyColor = "#8bab3a"; armColor = "#b5d44a"; handColor = "#6b8a24"; eyeColor = "#ffffff";
    }
    if (z.type === "runner" && z.mutation === "blue_dash") {
      bodyColor = "#3d85a8"; armColor = "#5ca8c9"; handColor = "#265c78"; eyeColor = "#e0f7fa";
    }
    if (z.type === "normal" && z.mutation === "radioactive") {
      bodyColor = "#388e3c"; armColor = "#76ff03"; handColor = "#2e7d32"; eyeColor = "#ccff90";
    }
    if (z.mutation === "fire") {
      bodyColor = "#e65100"; armColor = "#ff9100"; handColor = "#bf360c"; eyeColor = "#fff176";
    }
    if (z.type === "brute" && z.mutation === "purple_titan") {
      bodyColor = "#6a1b9a"; armColor = "#8e24aa"; handColor = "#4a148c"; eyeColor = "#ea80fc";
    }
    let clothesColor = z.clothesVariant > 0 && z.type !== "healer" ? CORES_ROUPAS_ZUMBI[z.clothesVariant] : null;
    if (bv === "water") {
      bodyColor = "#1f6f68"; armColor = "#2aa198"; handColor = "#144d48"; eyeColor = "#80deea";
      clothesColor = "#284b52";
    } else if (bv === "snow") {
      bodyColor = "#6c92ab"; armColor = "#9cc5de"; handColor = "#4b6b80"; eyeColor = "#e0f7fa";
      clothesColor = "#cfd8dc";
    } else if (bv === "mountain") {
      bodyColor = "#5e646b"; armColor = "#7f8791"; handColor = "#3d4247"; eyeColor = "#ffb300";
      clothesColor = "#455a64";
    } else if (bv === "desert") {
      bodyColor = "#b5965c"; armColor = "#d4b475"; handColor = "#7d6336"; eyeColor = "#ffe082";
      clothesColor = "#d7ccc8";
    } else if (bv === "forest") {
      bodyColor = "#2f5e2e"; armColor = "#4c8a47"; handColor = "#1d3d1c"; eyeColor = "#c6ff00";
      clothesColor = "#3e4f27";
    }
    if (bloodTint) {
      bodyColor = tingirSangue(bodyColor, 0.45);
      armColor = tingirSangue(armColor, 0.40);
      handColor = tingirSangue(handColor, 0.45);
      if (!z.mutation && !bv) eyeColor = "#ff5252";
    }
    if (!z.mutation && !bv && (z.type === "normal" || z.type === "runner")) {
      const tomVerde = ((sd % 5) - 2) * 0.045;
      if (tomVerde !== 0) bodyColor = ajustarCor(bodyColor, tomVerde);
    }
    const sleeveColor = clothesColor ? ajustarCor(clothesColor, -0.15) : null;

    if (!cc) cc = z._colCache = {};
    cc.type = z.type; cc.mut = z.mutation; cc.bm = inBloodMoon;
    cc.bt = bloodTint; cc.cv = z.clothesVariant; cc.blink = blink; cc.bv = bv;
    cc.bodyColor = bodyColor; cc.armColor = armColor; cc.handColor = handColor;
    cc.baseEyeColor = eyeColor; cc.clothesColor = clothesColor; cc.sleeveColor = sleeveColor;
  }
  let eyeColor = cc.baseEyeColor;
  if (z.isLeader) eyeColor = "#ff1744";
  if (z.isMad) eyeColor = "#00ff66";

  const temMochila = cc.clothesColor && (sd % 5 === 0) && z.type !== "bomber" && z.type !== "brute";
  const chapVariant = cc.clothesColor ? (sd % 10) : -1;

  // ---- efeitos por baixo do corpo ----
  if (z.mutation === "fire") {
    ctx.globalAlpha = a0 * (0.42 + 0.12 * Math.sin(now * 0.009 + sd));
    const s = R * 3.4;
    ctx.drawImage(warmGlowCanvas, -s / 2, -s / 2, s, s);
    ctx.globalAlpha = a0;
    ctx.save(); ctx.rotate(-Math.PI / 2);
    for (let i = -1; i <= 1; i++) {
      const h = R * (1.15 - Math.abs(i) * 0.3) * (1 + Math.sin(now * 0.013 + i * 2 + sd) * 0.18);
      const bal = Math.sin(now * 0.008 + i + sd) * R * 0.2;
      desenharGotaChama(i * R * 0.5, -R * 0.5, R * 0.32, h, bal, "#e65100");
      desenharGotaChama(i * R * 0.5, -R * 0.5, R * 0.18, h * 0.68, bal * 0.6, "#ffd54f");
    }
    ctx.restore();
  }
  if (z.mutation === "radioactive") {
    ctx.fillStyle = "#76ff03";
    ctx.globalAlpha = a0 * (0.26 + 0.14 * Math.sin(now * 0.008 + sd));
    ctx.beginPath(); ctx.arc(0, 0, R * (z.hasDart ? 1.55 : 1.35), 0, TAU); ctx.fill();
    for (let i = 0; i < 2; i++) { // ondas de radiação
      const t = (now * 0.0007 + i * 0.5) % 1;
      ctx.globalAlpha = a0 * (1 - t) * 0.6;
      ctx.strokeStyle = "#b2ff59"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, R * (1.2 + t * 0.9), 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = a0;
  }
  if (z.isLeader) {
    ctx.save(); ctx.rotate(now * 0.0012);
    ctx.strokeStyle = "rgba(255,23,68,0.6)"; ctx.lineWidth = 2.5;
    _dashLider[0] = R * 0.55; _dashLider[1] = R * 0.4;
    ctx.setLineDash(_dashLider);
    ctx.beginPath(); ctx.arc(0, 0, R * 1.55, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  if (_detalhado && z.type === "runner" && an.mov > 0.15) {
    const dash = z.dashState === "dashing";
    ctx.fillStyle = cc.bodyColor;
    for (let i = 3; i >= 1; i--) {
      ctx.globalAlpha = a0 * an.mov * (dash ? 0.3 : 0.17) * (1 - i / 4);
      ctx.beginPath(); ctx.arc(-i * R * (dash ? 0.75 : 0.45), 0, R * (1 - i * 0.1), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = a0;
  }

  // ---- corpo animado (ginga, respiração, bote e impacto) ----
  if (_detalhado) pesZumbi(R, an);
  ctx.save();
  const resp = Math.sin(now * 0.0028 + sd) * 0.025;
  const apanhou = z._hitUntil > now;
  ctx.translate(atk * R * 0.18, apanhou ? Math.sin(now * 0.09) * 2 : 0);
  ctx.rotate(Math.sin(an.passo) * 0.1 * an.mov);
  ctx.scale(1 + resp + atk * 0.08 - (apanhou ? 0.07 : 0), 1 - resp - atk * 0.05 + (apanhou ? 0.07 : 0));

  if (temMochila) {
    const cor = sd % 2 === 0 ? "#5d4037" : "#455a64";
    ctx.fillStyle = cor; ctx.strokeStyle = "#212121"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-R - 8, -R * 0.55, R * 0.65, R * 1.1, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ajustarCor(cor, 0.18);
    ctx.fillRect(-R - 6, -R * 0.35, R * 0.22, R * 0.7);
  }

  const grosso = z.type === "brute" ? 1.12 : (z.type === "runner" ? 0.85 : 1);
  for (let lado = -1; lado <= 1; lado += 2) bracoZumbi(R, lado, an, atk, now, sd, cc, grosso);

  const sp = corpoZumbi(R, cc.bodyColor, cc.clothesColor, sd % 12);
  ctx.drawImage(sp.c, -sp.meio, -sp.meio, sp.meio * 2, sp.meio * 2);

  if (bv === "mountain") {
    ctx.fillStyle = "#78909c"; ctx.strokeStyle = "#263238"; ctx.lineWidth = 1.6;
    desenharPoligono(ctx, -R * 0.1, -R * 0.72, R * 0.34, 5, 0.2); ctx.fill(); ctx.stroke();
    desenharPoligono(ctx, -R * 0.1, R * 0.72, R * 0.34, 5, -0.2); ctx.fill(); ctx.stroke();
  } else if (bv === "snow") {
    ctx.fillStyle = "rgba(224, 247, 250, 0.85)";
    ctx.beginPath();
    ctx.ellipse(-R * 0.15, -R * 0.65, R * 0.35, R * 0.22, -0.2, 0, TAU);
    ctx.moveTo(-R * 0.15 + R * 0.35, R * 0.65);
    ctx.ellipse(-R * 0.15, R * 0.65, R * 0.35, R * 0.22, 0.2, 0, TAU);
    ctx.fill();
  } else if (bv === "forest") {
    ctx.fillStyle = "#689f38";
    ctx.beginPath();
    ctx.arc(-R * 0.2, -R * 0.62, R * 0.22, 0, TAU);
    ctx.moveTo(-R * 0.2 + R * 0.22, R * 0.62);
    ctx.arc(-R * 0.2, R * 0.62, R * 0.22, 0, TAU);
    ctx.fill();
  } else if (bv === "desert") {
    ctx.strokeStyle = "#efe6d0"; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-R * 0.55, -R * 0.6); ctx.lineTo(R * 0.1, R * 0.72);
    ctx.moveTo(-R * 0.2, -R * 0.75); ctx.lineTo(R * 0.3, R * 0.5);
    ctx.stroke();
  } else if (bv === "water") {
    ctx.strokeStyle = "rgba(128, 222, 234, 0.55)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, R * (1.2 + 0.15 * Math.sin(now * 0.006)), 0, TAU); ctx.stroke();
  }

  if (z.type === "spitter" || (z.type === "normal" && z.mutation === "radioactive")) {
    const rad = z.mutation === "radioactive";
    ctx.fillStyle = rad ? "rgba(118,255,3,0.5)" : "rgba(46,204,113,0.38)";
    ctx.beginPath(); ctx.arc(0, 0, R * (0.62 + Math.sin(now * 0.005 + sd) * 0.06), 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) { // bolhas de ácido fervendo
      const t = (now * 0.0006 + i * 0.21) % 1, a = i * 2.4 + sd;
      ctx.globalAlpha = a0 * Math.sin(t * Math.PI);
      ctx.fillStyle = "#d4ff8a";
      ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45, R * (0.06 + t * 0.13), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = a0;
  }

  if (z.type === "bomber") {
    if (z.mutation === "toxic") {
      for (let lado = -1; lado <= 1; lado += 2) {
        const y = lado * R * 0.45;
        ctx.fillStyle = "#388e3c"; ctx.strokeStyle = "#173d18"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(-R * 0.55, y - R * 0.26, R * 0.75, R * 0.52, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#76ff03";
        ctx.fillRect(-R * 0.45, y - R * 0.1, R * 0.55 * (0.75 + 0.25 * Math.sin(now * 0.006 + lado)), R * 0.2);
      }
    } else {
      for (let bi = -1; bi <= 1; bi++) {
        const y = bi * R * 0.45;
        ctx.fillStyle = "#c0392b"; ctx.strokeStyle = "#5e1610"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.roundRect(-R * 0.55, y - R * 0.19, R * 0.75, R * 0.38, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(-R * 0.48, y - R * 0.13, R * 0.6, R * 0.09);
      }
    }
    ctx.fillStyle = "#222"; ctx.fillRect(-R * 0.25, -R * 0.75, R * 0.16, R * 1.5);
    const fx = -R * 0.2 + Math.sin(now * 0.006) * 3, fy = -R - 9;
    ctx.strokeStyle = "#8d6e63"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-R * 0.2, 0); ctx.quadraticCurveTo(-R * 0.7, -R * 0.65, fx, fy); ctx.stroke();
    const aceso = z.fuse >= 0;
    ctx.fillStyle = Math.floor(now / 100) % 2 === 0 ? (z.mutation === "toxic" ? "#76ff03" : "#ffeb3b") : "#ff5722";
    ctx.beginPath(); ctx.arc(fx, fy, 3 + (aceso ? 2 : 0), 0, TAU); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < (aceso ? 8 : 4); i++) { // faíscas
      const a = i * 2.4 + now * 0.01, t = (now * 0.003 + i * 0.29) % 1, d = 5 + t * (aceso ? 17 : 8);
      ctx.moveTo(fx + Math.cos(a) * d, fy + Math.sin(a) * d);
      ctx.lineTo(fx + Math.cos(a) * (d + 4), fy + Math.sin(a) * (d + 4));
    }
    ctx.stroke();
  } else if (z.type === "brute") {
    const titan = z.mutation === "purple_titan";
    for (let lado = -1; lado <= 1; lado += 2) {
      const y = lado * R * 0.82;
      for (let k = -1; k <= 1; k++) {
        espinho(k * R * 0.28, y + lado * R * 0.2, lado * Math.PI / 2 - lado * k * 0.45, R * 0.48, R * 0.11,
          titan ? "#e1bee7" : "#dfe6e9", titan ? "#38006b" : "#37474f");
      }
      ctx.fillStyle = titan ? "#4a148c" : "#78909c";
      ctx.strokeStyle = titan ? "#1f0040" : "#263238"; ctx.lineWidth = 2;
      desenharPoligono(ctx, 0, y, R * 0.42, 6, lado * 0.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = titan ? "#ce93d8" : "#cfd8dc";
      ctx.beginPath(); ctx.arc(0, y, R * 0.11, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = titan ? "#ba68c8" : "#90a4ae";
    ctx.lineWidth = R * 0.13; ctx.lineCap = "butt";
    _dashBrute[0] = R * 0.17; _dashBrute[1] = R * 0.07;
    ctx.setLineDash(_dashBrute);
    ctx.beginPath(); ctx.arc(0, 0, R * 0.6, Math.PI - 1.2, Math.PI + 1.2); ctx.stroke();
    ctx.setLineDash(_dashVazio);
    if (titan) {
      ctx.fillStyle = "#ea80fc";
      ctx.globalAlpha = a0 * (0.55 + 0.35 * Math.sin(now * 0.005 + sd));
      desenharPoligono(ctx, -R * 0.15, 0, R * 0.26, 6, now * 0.001); ctx.fill();
      ctx.globalAlpha = a0;
    }
  } else if (z.type === "runner" && z.mutation === "blue_dash") {
    const dash = z.dashState === "dashing";
    if (z.dashState === "charging" || dash) {
      ctx.strokeStyle = "rgba(0,229,255,0.9)"; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { // raios elétricos
        const a = i * TAU / 4 + Math.floor(now / 80) * 0.9;
        ctx.moveTo(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7);
        ctx.lineTo(Math.cos(a + 0.28) * R * 1.08, Math.sin(a + 0.28) * R * 1.08);
        ctx.lineTo(Math.cos(a - 0.1) * R * 1.45, Math.sin(a - 0.1) * R * 1.45);
      }
      ctx.stroke();
    }
    if (z.dashState === "charging") {
      ctx.beginPath(); ctx.arc(0, 0, R + 5 + Math.sin(now * 0.02) * 2, 0, TAU); ctx.stroke();
    }
  }

  if (z.type === "healer") {
    if (!z._healerSpots) {
      z._healerSpots = [];
      for (let i = 0; i < 5; i++) {
        const a = rndSeed(sd % 97 + i) * TAU;
        z._healerSpots.push({ x: Math.cos(a) * R * 0.6, y: Math.sin(a) * R * 0.6, r: R * (0.15 + (i % 3) * 0.05) });
      }
    }
    ctx.fillStyle = "rgba(255, 214, 0, 0.6)";
    ctx.beginPath();
    for (const m of z._healerSpots) {
      ctx.moveTo(m.x + m.r, m.y);
      ctx.arc(m.x, m.y, m.r, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = "#6d4c41"; ctx.strokeStyle = "#3e2723"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-R - 4, -R * 0.75, R * 0.7, R * 1.5, 4); ctx.fill(); ctx.stroke();
    for (let i = -1; i <= 1; i++) desenharFrasco(-R * 0.72, i * R * 0.45 + 1 + Math.sin(an.passo + i) * an.mov, R * 0.2);
    desenharCruz(-R * 0.1, 0, R * 0.32 * (1 + Math.sin(now * 0.004) * 0.1), "#fff176");
  }

  if (z.isLeader) {
    ctx.fillStyle = "#f1c40f"; ctx.strokeStyle = "#7f0000"; ctx.lineWidth = 1.5;
    const k = R / 20;
    ctx.beginPath();
    for (let i = 0; i < COROA_LIDER_PTS.length; i++) {
      ctx.lineTo(COROA_LIDER_PTS[i][0] * k, COROA_LIDER_PTS[i][1] * k);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff1744";
    ctx.beginPath(); ctx.arc(0, 0, 2.8 * k, 0, TAU); ctx.fill();
  } else if ((_detalhado || chapVariant >= 0) && z.type !== "bomber" && z.type !== "healer" && z.type !== "brute" && z.mutation !== "fire") {
    acessorioZumbi(R, chapVariant, sd, now);
  }

  rostoZumbi(z, R, now, sd, atk, eyeColor);

  if (z.type === "spitter" && z.hasDart) {
    const rad = z.mutation === "radioactive";
    ctx.fillStyle = rad ? "#2e5c1b" : "#4e342e";
    ctx.strokeStyle = rad ? "#76ff03" : "#1b120e";
    ctx.lineWidth = rad ? 1.8 : 1.4;
    ctx.beginPath(); ctx.roundRect(R * 0.65, -2.8, 20, 5.6, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(R * 0.65 + 5, -2.8, 2, 5.6); ctx.fillRect(R * 0.65 + 12, -2.8, 2, 5.6);
    ctx.fillStyle = rad ? "#ccff90" : "#2ecc71";
    ctx.beginPath(); ctx.arc(R * 0.65 + 19.5, 0, (rad ? 3.1 : 2.3) * (1 + Math.sin(now * 0.007) * 0.2), 0, TAU); ctx.fill();
  }

  if (z.type === "healer" && z.cast === "potion") {
    desenharFrasco(R + 9, R * 0.66, 7 * (1 + Math.sin(now * 0.02) * 0.15));
  }

  if (apanhou) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.42)";
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // ---- efeitos por cima ----
  if (z.type === "healer") {
    for (let i = 0; i < 3; i++) {
      const t = (now * 0.0005 + i / 3) % 1, a = i * 2.1 + sd;
      ctx.globalAlpha = a0 * Math.sin(t * Math.PI) * 0.9;
      desenharCruz(Math.cos(a) * R * (1.1 + t * 0.6), Math.sin(a) * R * (1.1 + t * 0.6), R * 0.16, "#f4ff81");
    }
  } else if (_detalhado && sd % 4 === 1 && !z.mutation) {
    // moscas rondando alguns zumbis
    for (let i = 0; i < 3; i++) {
      const a = now * (0.0028 + i * 0.0007) * (i % 2 ? -1 : 1) + i * 2.1;
      const d = R * (1.2 + 0.3 * Math.sin(now * 0.004 + i * 3));
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      ctx.fillStyle = "rgba(220,235,255,0.55)";
      const asa = 2.4 + Math.sin(now * 0.08 + i);
      ctx.beginPath(); ctx.ellipse(x, y - 2, 1.4, asa, 0, 0, TAU); ctx.ellipse(x, y + 2, 1.4, asa, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "#0b0b0b";
      ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = a0;
  ctx.restore();
}

// 🧪 Poção do curador (voando) e nuvem de cura (no chão)
function desenharCruz(x, y, t, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(x - t, y - t / 3, t * 2, t * 2 / 3);
  ctx.fillRect(x - t / 3, y - t, t * 2 / 3, t * 2);
}

function desenharFrasco(x, y, s) {
  ctx.fillStyle = "#c6ff00";
  ctx.strokeStyle = "#33691e";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#8d6e63";
  ctx.fillRect(x - s * 0.35, y - s * 1.6, s * 0.7, s * 0.7);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath(); ctx.arc(x - s * 0.35, y - s * 0.3, s * 0.25, 0, Math.PI * 2); ctx.fill();
}

const CRUZ_POCAO_COS = Array.from({ length: 6 }, (_, i) => Math.cos((Math.PI * 2 / 6) * i + 0.4));
const CRUZ_POCAO_SIN = Array.from({ length: 6 }, (_, i) => Math.sin((Math.PI * 2 / 6) * i + 0.4));

export function desenharPocao(rx, ry, p, now) {
  ctx.save();
  ctx.translate(rx, ry);
  if (p.fase === "voo") {
    desenharSombraSuave(0, 0, 18, 9, 0.7);
    ctx.translate(0, -(p.h || 0));
    ctx.rotate(now * 0.012);
    desenharFrasco(0, 0, 6);
  } else {
    const k = Math.min(1, p.k || 0);
    const raio = (p.r || 75) * Math.min(1, 0.35 + k * 2.5);
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * (1 - k) * 0.35;
    ctx.fillStyle = "#c6ff00";
    ctx.beginPath(); ctx.arc(0, 0, raio, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a0 * (1 - k);
    ctx.strokeStyle = "#eeff41";
    ctx.lineWidth = 3;
    ctx.stroke();
    const rCruz = raio * 0.6, dy = -k * 24;
    for (let i = 0; i < 6; i++) {
      desenharCruz(CRUZ_POCAO_COS[i] * rCruz, CRUZ_POCAO_SIN[i] * rCruz + dy, 6, "#f4ff81");
    }
    ctx.globalAlpha = a0;
  }
  ctx.restore();
}
