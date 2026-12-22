// 🎨 Desenho dos zumbis (todos os tipos e mutações)
import { ajustarCor, corParaRGB, seedEstavel, criarCanvas, rndSeed, desenharPoligono, desenharBarraVida } from './utils.js';
import { ctx, isLowPerf, state } from '../state.js';
import { desenharSombraSuave, desenharGotaChama, warmGlowCanvas, emberSprite } from './sprites.js';

// Contexto de desenho ativo. Aponta para o ctx principal nas funções de entrada
// e é trocado temporariamente pelo canvas do sprite ao pré-renderizar zumbis (LOD).
let C = null;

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
// Corpos pré-renderizados (um por fase), criados sob demanda na primeira vez que o chefe aparece.
// Tudo escala com z.r; frente = +x.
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

const _corposFogo = [null, null, null];
const _corposSangue = [null, null, null];
const corpoFogo = (fase) => _corposFogo[fase - 1] || (_corposFogo[fase - 1] = criarCorpoFogo(fase));
const corpoSangue = (fase) => _corposSangue[fase - 1] || (_corposSangue[fase - 1] = criarCorpoSangue(fase));

const faseChefe = (z) => Math.min(3, Math.max(1, Math.round(z.fase || 1)));

// 0 → 1 desde que o golpe atual começou (o objeto z só informa QUAL golpe)
function progressoCast(z, now, dur = 600) {
  const cast = z.cast || null;
  if (z._castVis !== cast) { z._castVis = cast; z._castIni = now; }
  return cast ? Math.min(1, (now - z._castIni) / dur) : 0;
}

// Espinho/chifre curvo: base em (x,y), apontando para `ang`
function espinho(x, y, ang, comp, larg, cor, borda, curva = 0) {
  C.save();
  C.translate(x, y);
  C.rotate(ang);
  C.fillStyle = cor;
  C.strokeStyle = borda;
  C.lineWidth = 2;
  C.beginPath();
  C.moveTo(0, -larg);
  C.quadraticCurveTo(comp * 0.6, -larg * 0.7 + curva * 0.4, comp, curva);
  C.quadraticCurveTo(comp * 0.5, larg * 0.5 + curva * 0.2, 0, larg);
  C.closePath();
  C.fill();
  C.stroke();
  C.restore();
}

function punho(x, y, r, cor, borda, junta, lado) {
  C.fillStyle = cor;
  C.strokeStyle = borda;
  C.lineWidth = 3;
  C.beginPath(); C.arc(x, y, r, 0, Math.PI * 2); C.fill(); C.stroke();
  C.fillStyle = junta;
  for (let k = -1; k <= 1; k++) {
    C.beginPath();
    C.arc(x + r * 0.58, y + k * r * 0.45 + lado * r * 0.05, r * 0.19, 0, Math.PI * 2);
    C.fill();
  }
}

function olhosChefe(z, R, cor, halo) {
  C.fillStyle = halo;
  C.beginPath();
  C.arc(R * 0.62, -R * 0.23, R * 0.17, 0, Math.PI * 2);
  C.arc(R * 0.62, R * 0.23, R * 0.17, 0, Math.PI * 2);
  C.fill();
  C.fillStyle = z.isMad ? "#00ff66" : cor;
  for (let lado = -1; lado <= 1; lado += 2) {
    C.beginPath();
    C.ellipse(R * 0.62, lado * R * 0.23, R * 0.11, R * 0.065, lado * -0.45, 0, Math.PI * 2);
    C.fill();
  }
}

function desenharChefeFogo(z, now) {
  const R = z.r || 30, fase = faseChefe(z), cast = z.cast || null;
  const p = progressoCast(z, now);
  const atk = z.attackProgress || 0;
  const pulso = 0.5 + 0.5 * Math.sin(now * (0.003 + fase * 0.002));

  const a0 = C.globalAlpha;
  C.globalCompositeOperation = "lighter";
  C.globalAlpha = a0 * (0.45 + fase * 0.12 + pulso * 0.1);
  const g = R * (3.8 + fase * 0.4 + (cast === "nova" ? p * 1.2 : 0));
  C.drawImage(warmGlowCanvas, -g / 2, -g / 2, g, g);
  C.globalAlpha = a0;
  C.globalCompositeOperation = "source-over";

  // Labaredas nas costas (na investida viram um rastro longo)
  const nChamas = 3 + fase * 2;
  C.save();
  C.rotate(-Math.PI / 2); // "para cima" da chama = para trás do chefe
  for (let i = 0; i < nChamas; i++) {
    const t = i / (nChamas - 1) - 0.5;
    const h = R * (0.95 + fase * 0.18 + (cast === "charge" ? p * 1.3 : 0))
      * (1 - Math.abs(t) * 0.6) * (1 + Math.sin(now * 0.013 + i * 2.1) * 0.16);
    const x = t * R * 1.5, bal = Math.sin(now * 0.008 + i * 1.7) * R * 0.18;
    desenharGotaChama(x, -R * 0.45, R * 0.3, h, bal, fase === 3 ? "#ff3d00" : "#e65100");
    desenharGotaChama(x, -R * 0.45, R * 0.19, h * 0.72, bal * 0.7, "#ff9100");
    desenharGotaChama(x, -R * 0.45, R * 0.09, h * 0.45, bal * 0.5, fase === 3 ? "#fffde7" : "#ffd54f");
  }
  C.restore();

  // Punhos de magma
  for (let lado = -1; lado <= 1; lado += 2) {
    let x = R * 0.68 + atk * R * 0.5, y = lado * R * 0.92;
    if (cast === "charge") { x -= p * R * 0.75; y *= 1 + p * 0.08; }
    if (cast === "nova") { x -= p * R * 0.6; y *= 1 + p * 0.35; }
    punho(x, y, R * 0.38, "#3a1a12", "#170703", pulso > 0.5 ? "#ffd54f" : "#ff6d00", lado);
  }

  C.save();
  if (cast === "charge") C.scale(1 + p * 0.14, 1 - p * 0.1);
  if (cast === "nova") { const s = 1 + Math.sin(now * 0.04) * 0.04 * p; C.scale(s, s); }
  C.drawImage(corpoFogo(fase), -R * 1.05, -R * 1.05, R * 2.1, R * 2.1);

  // Ombreiras de rocha
  for (let lado = -1; lado <= 1; lado += 2) {
    C.fillStyle = "#24100b"; C.strokeStyle = "#ff6d00"; C.lineWidth = 2;
    desenharPoligono(C, -R * 0.08, lado * R * 0.82, R * 0.36, 6, lado * 0.4);
    C.fill(); C.stroke();
  }

  // Núcleo incandescente
  const nucleo = R * (0.14 + fase * 0.04 + pulso * 0.04 + (cast === "nova" ? p * 0.22 : 0));
  const tn = nucleo * 6;
  C.drawImage(emberSprite, -R * 0.1 - tn / 2, -tn / 2, tn, tn);
  C.fillStyle = fase === 3 || cast === "nova" ? "#fffde7" : "#ffd54f";
  desenharPoligono(C, -R * 0.1, 0, nucleo, 6, now * 0.001);
  C.fill();

  // Chifres: crescem com a fase
  for (let lado = -1; lado <= 1; lado += 2) {
    espinho(R * 0.45, lado * R * 0.55, lado * 0.45, R * (0.5 + fase * 0.16), R * 0.17,
      "#1c100c", fase === 3 ? "#ffab40" : "#6d4c41", -lado * R * 0.28);
  }
  olhosChefe(z, R, "#fff59d", "rgba(255,140,0,0.45)");

  // Bocarra em brasa
  C.strokeStyle = cast ? "#fffde7" : "#ff9100";
  C.lineWidth = Math.max(2, R * (cast ? 0.12 : 0.07));
  C.lineJoin = "miter";
  C.beginPath();
  for (let k = -3; k <= 3; k++) C.lineTo(R * (0.83 + (k % 2 ? 0.07 : 0)), k * R * 0.065);
  C.stroke();
  C.restore();

  // Brasas em órbita
  const nBrasas = fase * 4;
  for (let i = 0; i < nBrasas; i++) {
    const a = now * 0.0015 * (i % 2 ? 1 : -1.4) + (Math.PI * 2 / nBrasas) * i;
    let d = R * (1.35 + 0.18 * Math.sin(now * 0.004 + i));
    if (cast === "nova") d = R * (2.3 - 1.4 * ((now * 0.0022 + i * 0.13) % 1)); // sugadas para o centro
    const s = R * (cast === "nova" ? 0.5 : 0.34);
    C.drawImage(emberSprite, Math.cos(a) * d - s / 2, Math.sin(a) * d - s / 2, s, s);
  }

  // Seta da investida
  if (cast === "charge") {
    C.strokeStyle = "#ffd54f"; C.lineWidth = R * 0.11; C.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      C.globalAlpha = a0 * p * (0.35 + 0.65 * (Math.floor(now / 90) % 3 === k ? 1 : 0.25));
      const x = R * (1.45 + k * 0.35);
      C.beginPath(); C.moveTo(x, -R * 0.35); C.lineTo(x + R * 0.25, 0); C.lineTo(x, R * 0.35); C.stroke();
    }
    C.globalAlpha = a0;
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
    C.strokeStyle = "#4a060a"; C.lineWidth = rm * 1.1; C.lineCap = "round";
    C.beginPath(); C.moveTo(0, lado * R * 0.6); C.quadraticCurveTo(x * 0.3, y * 1.15, x, y); C.stroke();
    punho(x, y, rm * s, "#8e1a1a", "#290003", "#e8dcc0", lado);
    if (cast === "throw" && grande) {
      const rc = R * (0.15 + p * 0.33);
      C.fillStyle = "#4a0005"; C.strokeStyle = "#ff5252"; C.lineWidth = 2.5;
      desenharPoligono(C, x, y, rc, 9, now * 0.006);
      C.fill(); C.stroke();
      C.fillStyle = "rgba(255,120,120,0.7)";
      C.beginPath(); C.arc(x - rc * 0.3, y - rc * 0.3, rc * 0.22, 0, Math.PI * 2); C.fill();
    }
  }

  C.save();
  const escala = 1 + batida * 0.025 + (cast === "stomp" ? p * 0.15 : 0);
  C.scale(escala, escala);

  // Espinhos de osso nas costas: mais e maiores a cada fase
  const n = 3 + fase * 2;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1) - 0.5) * 2.6;
    espinho(Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85, a,
      R * (0.3 + fase * 0.13) * (i % 2 ? 0.75 : 1), R * 0.14, "#e8dcc0", "#5d3a2a");
  }
  C.drawImage(corpoSangue(fase), -R * 1.05, -R * 1.05, R * 2.1, R * 2.1);

  // Coração exposto
  const rc = R * (0.24 + batida * 0.08);
  C.fillStyle = `rgba(255,40,40,${0.18 + fase * 0.07 + batida * 0.2})`;
  C.beginPath(); C.arc(-R * 0.18, 0, rc * 1.9, 0, Math.PI * 2); C.fill();
  C.fillStyle = fase === 3 ? "#ff5252" : "#d50000";
  C.strokeStyle = "#290003"; C.lineWidth = 3;
  C.beginPath(); C.ellipse(-R * 0.18, 0, rc, rc * 0.85, 0, 0, Math.PI * 2); C.fill(); C.stroke();
  // costelas prendendo o coração
  C.strokeStyle = "#e8dcc0"; C.lineWidth = R * 0.075; C.lineCap = "round";
  for (let lado = -1; lado <= 1; lado += 2) {
    for (let k = -1; k <= 1; k++) {
      C.beginPath();
      C.moveTo(-R * 0.18 + k * R * 0.24, lado * R * 0.5);
      C.quadraticCurveTo(-R * 0.18 + k * R * 0.3, lado * R * 0.3, -R * 0.18 + k * R * 0.17, lado * R * 0.14);
      C.stroke();
    }
  }

  // Cabeça afundada, presas e olhos
  C.fillStyle = "#8e1a1a"; C.strokeStyle = "#290003"; C.lineWidth = 3.5;
  C.beginPath(); C.ellipse(R * 0.58, 0, R * 0.4, R * 0.46, 0, 0, Math.PI * 2); C.fill(); C.stroke();
  const boca = cast ? 0.2 : 0.11;
  C.fillStyle = "#1a0002";
  C.beginPath(); C.ellipse(R * 0.85, 0, R * boca, R * 0.24, 0, 0, Math.PI * 2); C.fill();
  for (let lado = -1; lado <= 1; lado += 2) {
    espinho(R * 0.76, lado * R * 0.26, -lado * 0.1, R * 0.38, R * 0.08, "#f5ecd7", "#5d3a2a", -lado * R * 0.14);
  }
  olhosChefe(z, R, "#ffca28", "rgba(255,200,0,0.30)");
  C.restore();

  // Poeira/sangue subindo enquanto prepara o pisão
  if (cast === "stomp") {
    C.fillStyle = "#b71c1c";
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 / 10) * i, t = (now * 0.0025 + i * 0.37) % 1;
      const d = R * (1.25 + t * 0.6);
      C.beginPath(); C.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.11 * (1 - t) * p, 0, Math.PI * 2); C.fill();
    }
  }
}

// ==================== 🧟 ZUMBIS COMUNS ====================
const TAU = Math.PI * 2;
const _corpoCache = new Map();

// Acima desse número de zumbis na tela, os detalhes miúdos desligam sozinhos (FPS em horda)
// e os zumbis "comuns" passam a ser desenhados como UM sprite pré-renderizado (LOD).
const COROA_LIDER_PTS = [[-2,-12],[-15,-7],[-6,-2],[-17,0],[-6,2],[-15,7],[-2,12],[5,8],[5,-8]];
const _dashLider = [12, 9];
const _dashBrute = [6, 3];
const _dashVazio = [];
let _quadro = -1, _contagem = 0, _detalhado = true;
let _congelado = false; // true só ao pré-renderizar sprites: olhos abertos, sem animação dependente do tempo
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

  C.lineCap = "round";
  C.beginPath(); C.moveTo(sx, sy); C.quadraticCurveTo(cx, cy, hx, hy);
  C.strokeStyle = "#0d3318"; C.lineWidth = 10.5 * k; C.stroke();
  C.strokeStyle = cc.armColor; C.lineWidth = 7.5 * k; C.stroke();
  if (cc.sleeveColor) {
    C.beginPath(); C.moveTo(sx, sy); C.quadraticCurveTo((sx + cx) / 2, (sy + cy) / 2, (sx + 2 * cx + hx) / 4, (sy + 2 * cy + hy) / 4);
    C.strokeStyle = cc.sleeveColor; C.lineWidth = 10 * k; C.stroke();
  }

  // dedos com garras, que se abrem no ataque
  const dir = Math.atan2(hy - cy, hx - cx) * 0.55;
  const abre = 0.48 + atk * 0.28 + Math.sin(now * 0.005 + sd + lado) * 0.08;
  if (_detalhado) {
    for (let parte = 0; parte < 2; parte++) {
      const de = parte ? 11 * k : 0, ate = (parte ? 15.5 : 11) * k;
      C.beginPath();
      for (let d = -1; d <= 1; d++) {
        const ux = Math.cos(dir + d * abre), uy = Math.sin(dir + d * abre);
        C.moveTo(hx + ux * de, hy + uy * de); C.lineTo(hx + ux * ate, hy + uy * ate);
      }
      C.strokeStyle = parte ? "#e4dcae" : cc.handColor; C.lineWidth = (parte ? 2 : 4) * k; C.stroke();
    }
  }
  C.fillStyle = cc.handColor; C.strokeStyle = "#0d3318"; C.lineWidth = 1.8;
  C.beginPath(); C.arc(hx, hy, 6.5 * k, 0, TAU); C.fill(); C.stroke();
}

function pesZumbi(R, an) {
  C.fillStyle = "#1c241b"; C.strokeStyle = "#090d09"; C.lineWidth = 1.5;
  for (let lado = -1; lado <= 1; lado += 2) {
    const s = Math.sin(an.passo + (lado > 0 ? 0 : Math.PI)) * an.mov;
    C.beginPath();
    C.ellipse(s * R * 0.85, lado * R * 0.55, R * 0.42, R * 0.24, 0, 0, TAU);
    C.fill(); C.stroke();
  }
}

function rostoZumbi(z, R, now, sd, atk, eyeColor) {
  const lider = z.isLeader;
  const eyeR = (lider ? 3.6 : 2.7 + (sd % 3) * 0.25) * Math.max(0.85, R / 20);
  const ex = R * 0.4, ey = Math.max(5, R * 0.3);

  // boca: mastiga devagar e escancara no ataque
  const abre = R * (0.07 + atk * 0.17 + 0.025 * (1 + Math.sin(now * 0.004 + sd)));
  const mx = R * 0.77, mw = R * 0.33;
  C.fillStyle = "#210003"; C.strokeStyle = "#4f0b0b"; C.lineWidth = 1.4;
  C.beginPath(); C.ellipse(mx, 0, abre, mw, 0, 0, TAU); C.fill(); C.stroke();
  C.fillStyle = "#efe8c4";
  C.beginPath();
  if (_detalhado) for (let i = -2; i <= 2; i++) {
    if (i === sd % 5 - 2) continue; // dente faltando
    const y = i * mw * 0.36, x = mx + abre * Math.sqrt(1 - (y / mw) ** 2);
    C.moveTo(x, y - mw * 0.14); C.lineTo(x - Math.min(abre * 1.1, R * 0.13), y); C.lineTo(x, y + mw * 0.14);
  }
  C.fill();

  // baba (ou espuma, se estiver louco) escorrendo
  if (_detalhado && (z.isMad || sd % 3 === 0)) {
    const t = (now * 0.0007 + (sd % 10) / 10) % 1;
    C.fillStyle = z.isMad ? `rgba(240,255,240,${0.9 * (1 - t)})` : `rgba(150,15,15,${0.85 * (1 - t)})`;
    C.beginPath();
    C.arc(R * (0.93 + t * 0.55), mw * 0.45, R * 0.1 * (1 - t * 0.5), 0, TAU);
    C.fill();
  }

  // piscada ocasional (congelada = olhos sempre abertos no sprite pré-renderizado)
  const ciclo = (now + sd * 137) % (2600 + sd % 1700);
  const palpebra = (!_congelado && ciclo < 160) ? Math.max(0.12, Math.abs(ciclo / 80 - 1)) : 1;
  const forte = z.mutation || z.isMad || lider;
  for (let lado = -1; lado <= 1; lado += 2) {
    const y = lado * ey;
    const a0 = C.globalAlpha;
    if (_detalhado || forte) {
      C.fillStyle = "rgba(0,0,0,0.5)"; // órbita funda
      C.beginPath(); C.arc(ex, y, eyeR * 1.55, 0, TAU); C.fill();
      C.globalAlpha = a0 * ((forte ? 0.35 : 0.16) + 0.08 * Math.sin(now * 0.006 + sd));
      C.fillStyle = eyeColor;
      C.beginPath(); C.arc(ex, y, eyeR * 2.2, 0, TAU); C.fill();
      C.globalAlpha = a0;
    }
    C.fillStyle = eyeColor;
    C.beginPath(); C.ellipse(ex, y, eyeR * palpebra, eyeR, 0, 0, TAU); C.fill();
    if (palpebra > 0.5) {
      C.fillStyle = z.isMad ? "#006622" : (lider ? "#3d0000" : PUPILAS_ZUMBI[sd % 5]);
      C.beginPath();
      C.arc(ex + eyeR * 0.35, y + Math.sin(now * 0.0017 + sd) * eyeR * 0.3, eyeR * 0.48, 0, TAU);
      C.fill();
    }
  }
}

function acessorioZumbi(R, chap, sd, now) {
  if (chap === 0) {
    C.fillStyle = "#f1c40f"; C.strokeStyle = "#7d6608"; C.lineWidth = 1.6;
    C.beginPath(); C.ellipse(-R * 0.25, 0, R * 0.55, R * 0.6, 0, 0, TAU); C.fill(); C.stroke();
    C.fillStyle = "rgba(255,255,255,0.45)"; C.fillRect(-R * 0.65, -R * 0.1, R * 0.8, R * 0.2);
    C.strokeStyle = "#3b3204"; C.lineWidth = 1.2;
    C.beginPath(); C.moveTo(-R * 0.5, -R * 0.5); C.lineTo(-R * 0.3, -R * 0.25); C.lineTo(-R * 0.42, -R * 0.12); C.stroke();
  } else if (chap === 1) {
    const cor = CORES_BONE_ZUMBI[sd % 4];
    C.fillStyle = ajustarCor(cor, -0.25); C.strokeStyle = "#111"; C.lineWidth = 1.5;
    C.beginPath(); C.ellipse(-R * 0.78, 0, R * 0.32, R * 0.4, 0, 0, TAU); C.fill(); C.stroke();
    C.fillStyle = cor;
    C.beginPath(); C.arc(-R * 0.3, 0, R * 0.5, 0, TAU); C.fill(); C.stroke();
    C.strokeStyle = "rgba(0,0,0,0.35)"; C.lineWidth = 1;
    C.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      C.moveTo(-R * 0.3 + Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5);
      C.lineTo(-R * 0.3 - Math.cos(a) * R * 0.5, -Math.sin(a) * R * 0.5);
    }
    C.stroke();
    C.fillStyle = "#ddd"; C.beginPath(); C.arc(-R * 0.3, 0, R * 0.09, 0, TAU); C.fill();
  } else if (chap === 2) {
    C.fillStyle = sd % 2 === 0 ? "#e74c3c" : "#2c3e50"; C.strokeStyle = "#111"; C.lineWidth = 1.4;
    C.beginPath(); C.arc(-R * 0.1, 0, R * 0.78, Math.PI * 0.65, Math.PI * 1.35); C.lineTo(-R * 0.2, 0); C.closePath(); C.fill(); C.stroke();
    const v = Math.sin(now * 0.006 + sd) * 3;
    C.beginPath(); C.moveTo(-R * 0.85, -2); C.lineTo(-R - 10, -7 + v); C.lineTo(-R - 5, v * 0.5); C.lineTo(-R - 10, 7 + v); C.lineTo(-R * 0.85, 2); C.closePath(); C.fill(); C.stroke();
  } else if (chap === 3) {
    const cor = sd % 2 === 0 ? "#8e44ad" : "#16a085";
    C.fillStyle = cor; C.strokeStyle = "#1b1b1b"; C.lineWidth = 1.5;
    C.beginPath(); C.arc(-R * 0.3, 0, R * 0.5, 0, TAU); C.fill(); C.stroke();
    C.strokeStyle = ajustarCor(cor, -0.3); C.lineWidth = 1.2;
    C.beginPath();
    for (let k = -2; k <= 2; k++) { const y = k * R * 0.17, w = Math.sqrt((R * 0.5) ** 2 - y * y); C.moveTo(-R * 0.3 - w, y); C.lineTo(-R * 0.3 + w, y); }
    C.stroke();
    C.fillStyle = ajustarCor(cor, 0.35);
    C.beginPath(); C.arc(-R * 0.85, 0, R * 0.2, 0, TAU); C.fill();
  } else {
    // sem chapéu: tufos de cabelo ralo
    C.strokeStyle = "rgba(20,20,12,0.75)"; C.lineWidth = 1.4; C.lineCap = "round";
    C.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (rndSeed(sd % 89 + i) - 0.5) * 2.5, d = R * (0.35 + rndSeed(sd % 83 + i) * 0.3);
      C.moveTo(Math.cos(a) * d, Math.sin(a) * d);
      C.quadraticCurveTo(Math.cos(a + 0.25) * (d + R * 0.25), Math.sin(a + 0.25) * (d + R * 0.25), Math.cos(a) * (d + R * 0.42), Math.sin(a) * (d + R * 0.42));
    }
    C.stroke();
  }
}

// ---- Corpo completo do zumbi comum (mochila, braços, corpo, extras de tipo, acessório, rosto) ----
// Chamado já dentro das transformações de ginga/bote. Usado tanto ao vivo quanto para pré-renderizar o sprite LOD.
function desenharCorpoZumbi(z, R, an, atk, now, sd, cc) {
  const a0 = C.globalAlpha;
  const bv = cc.bv;
  let eyeColor = cc.baseEyeColor;
  if (z.isLeader) eyeColor = "#ff1744";
  if (z.isMad) eyeColor = "#00ff66";

  const temMochila = cc.clothesColor && (sd % 5 === 0) && z.type !== "bomber" && z.type !== "brute";
  const chapVariant = cc.clothesColor ? (sd % 10) : -1;

  if (temMochila) {
    const cor = sd % 2 === 0 ? "#5d4037" : "#455a64";
    C.fillStyle = cor; C.strokeStyle = "#212121"; C.lineWidth = 2;
    C.beginPath(); C.roundRect(-R - 8, -R * 0.55, R * 0.65, R * 1.1, 4); C.fill(); C.stroke();
    C.fillStyle = ajustarCor(cor, 0.18);
    C.fillRect(-R - 6, -R * 0.35, R * 0.22, R * 0.7);
  }

  const grosso = z.type === "brute" ? 1.12 : (z.type === "runner" ? 0.85 : 1);
  for (let lado = -1; lado <= 1; lado += 2) bracoZumbi(R, lado, an, atk, now, sd, cc, grosso);

  // sprite do corpo guardado no próprio zumbi (evita montar a chave de string a cada quadro)
  let sp = z._corpoSp;
  if (!sp || z._corpoVer !== cc.ver || z._corpoR !== R) {
    sp = corpoZumbi(R, cc.bodyColor, cc.clothesColor, sd % 12);
    z._corpoSp = sp; z._corpoVer = cc.ver; z._corpoR = R;
  }
  C.drawImage(sp.c, -sp.meio, -sp.meio, sp.meio * 2, sp.meio * 2);

  if (bv === "mountain") {
    C.fillStyle = "#78909c"; C.strokeStyle = "#263238"; C.lineWidth = 1.6;
    desenharPoligono(C, -R * 0.1, -R * 0.72, R * 0.34, 5, 0.2); C.fill(); C.stroke();
    desenharPoligono(C, -R * 0.1, R * 0.72, R * 0.34, 5, -0.2); C.fill(); C.stroke();
  } else if (bv === "snow") {
    C.fillStyle = "rgba(224, 247, 250, 0.85)";
    C.beginPath();
    C.ellipse(-R * 0.15, -R * 0.65, R * 0.35, R * 0.22, -0.2, 0, TAU);
    C.moveTo(-R * 0.15 + R * 0.35, R * 0.65);
    C.ellipse(-R * 0.15, R * 0.65, R * 0.35, R * 0.22, 0.2, 0, TAU);
    C.fill();
  } else if (bv === "forest") {
    C.fillStyle = "#689f38";
    C.beginPath();
    C.arc(-R * 0.2, -R * 0.62, R * 0.22, 0, TAU);
    C.moveTo(-R * 0.2 + R * 0.22, R * 0.62);
    C.arc(-R * 0.2, R * 0.62, R * 0.22, 0, TAU);
    C.fill();
  } else if (bv === "desert") {
    C.strokeStyle = "#efe6d0"; C.lineWidth = 3.2;
    C.beginPath();
    C.moveTo(-R * 0.55, -R * 0.6); C.lineTo(R * 0.1, R * 0.72);
    C.moveTo(-R * 0.2, -R * 0.75); C.lineTo(R * 0.3, R * 0.5);
    C.stroke();
  } else if (bv === "water") {
    C.strokeStyle = "rgba(128, 222, 234, 0.55)"; C.lineWidth = 1.6;
    C.beginPath(); C.arc(0, 0, R * (1.2 + 0.15 * Math.sin(now * 0.006)), 0, TAU); C.stroke();
  }

  if (z.type === "spitter" || (z.type === "normal" && z.mutation === "radioactive")) {
    const rad = z.mutation === "radioactive";
    C.fillStyle = rad ? "rgba(118,255,3,0.5)" : "rgba(46,204,113,0.38)";
    C.beginPath(); C.arc(0, 0, R * (0.62 + Math.sin(now * 0.005 + sd) * 0.06), 0, TAU); C.fill();
    for (let i = 0; i < 5; i++) { // bolhas de ácido fervendo
      const t = (now * 0.0006 + i * 0.21) % 1, a = i * 2.4 + sd;
      C.globalAlpha = a0 * Math.sin(t * Math.PI);
      C.fillStyle = "#d4ff8a";
      C.beginPath(); C.arc(Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45, R * (0.06 + t * 0.13), 0, TAU); C.fill();
    }
    C.globalAlpha = a0;
  }

  if (z.type === "bomber") {
    if (z.mutation === "toxic") {
      for (let lado = -1; lado <= 1; lado += 2) {
        const y = lado * R * 0.45;
        C.fillStyle = "#388e3c"; C.strokeStyle = "#173d18"; C.lineWidth = 1.5;
        C.beginPath(); C.roundRect(-R * 0.55, y - R * 0.26, R * 0.75, R * 0.52, 4); C.fill(); C.stroke();
        C.fillStyle = "#76ff03";
        C.fillRect(-R * 0.45, y - R * 0.1, R * 0.55 * (0.75 + 0.25 * Math.sin(now * 0.006 + lado)), R * 0.2);
      }
    } else {
      for (let bi = -1; bi <= 1; bi++) {
        const y = bi * R * 0.45;
        C.fillStyle = "#c0392b"; C.strokeStyle = "#5e1610"; C.lineWidth = 1.3;
        C.beginPath(); C.roundRect(-R * 0.55, y - R * 0.19, R * 0.75, R * 0.38, 3); C.fill(); C.stroke();
        C.fillStyle = "rgba(255,255,255,0.25)"; C.fillRect(-R * 0.48, y - R * 0.13, R * 0.6, R * 0.09);
      }
    }
    C.fillStyle = "#222"; C.fillRect(-R * 0.25, -R * 0.75, R * 0.16, R * 1.5);
    const fx = -R * 0.2 + Math.sin(now * 0.006) * 3, fy = -R - 9;
    C.strokeStyle = "#8d6e63"; C.lineWidth = 2;
    C.beginPath(); C.moveTo(-R * 0.2, 0); C.quadraticCurveTo(-R * 0.7, -R * 0.65, fx, fy); C.stroke();
    const aceso = z.fuse >= 0;
    C.fillStyle = Math.floor(now / 100) % 2 === 0 ? (z.mutation === "toxic" ? "#76ff03" : "#ffeb3b") : "#ff5722";
    C.beginPath(); C.arc(fx, fy, 3 + (aceso ? 2 : 0), 0, TAU); C.fill();
    C.strokeStyle = C.fillStyle; C.lineWidth = 1.4;
    C.beginPath();
    for (let i = 0; i < (aceso ? 8 : 4); i++) { // faíscas
      const a = i * 2.4 + now * 0.01, t = (now * 0.003 + i * 0.29) % 1, d = 5 + t * (aceso ? 17 : 8);
      C.moveTo(fx + Math.cos(a) * d, fy + Math.sin(a) * d);
      C.lineTo(fx + Math.cos(a) * (d + 4), fy + Math.sin(a) * (d + 4));
    }
    C.stroke();
  } else if (z.type === "brute") {
    const titan = z.mutation === "purple_titan";
    for (let lado = -1; lado <= 1; lado += 2) {
      const y = lado * R * 0.82;
      for (let k = -1; k <= 1; k++) {
        espinho(k * R * 0.28, y + lado * R * 0.2, lado * Math.PI / 2 - lado * k * 0.45, R * 0.48, R * 0.11,
          titan ? "#e1bee7" : "#dfe6e9", titan ? "#38006b" : "#37474f");
      }
      C.fillStyle = titan ? "#4a148c" : "#78909c";
      C.strokeStyle = titan ? "#1f0040" : "#263238"; C.lineWidth = 2;
      desenharPoligono(C, 0, y, R * 0.42, 6, lado * 0.3); C.fill(); C.stroke();
      C.fillStyle = titan ? "#ce93d8" : "#cfd8dc";
      C.beginPath(); C.arc(0, y, R * 0.11, 0, TAU); C.fill();
    }
    C.strokeStyle = titan ? "#ba68c8" : "#90a4ae";
    C.lineWidth = R * 0.13; C.lineCap = "butt";
    _dashBrute[0] = R * 0.17; _dashBrute[1] = R * 0.07;
    C.setLineDash(_dashBrute);
    C.beginPath(); C.arc(0, 0, R * 0.6, Math.PI - 1.2, Math.PI + 1.2); C.stroke();
    C.setLineDash(_dashVazio);
    if (titan) {
      C.fillStyle = "#ea80fc";
      C.globalAlpha = a0 * (0.55 + 0.35 * Math.sin(now * 0.005 + sd));
      desenharPoligono(C, -R * 0.15, 0, R * 0.26, 6, now * 0.001); C.fill();
      C.globalAlpha = a0;
    }
  } else if (z.type === "runner" && z.mutation === "blue_dash") {
    const dash = z.dashState === "dashing";
    if (z.dashState === "charging" || dash) {
      C.strokeStyle = "rgba(0,229,255,0.9)"; C.lineWidth = 2;
      C.beginPath();
      for (let i = 0; i < 4; i++) { // raios elétricos
        const a = i * TAU / 4 + Math.floor(now / 80) * 0.9;
        C.moveTo(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7);
        C.lineTo(Math.cos(a + 0.28) * R * 1.08, Math.sin(a + 0.28) * R * 1.08);
        C.lineTo(Math.cos(a - 0.1) * R * 1.45, Math.sin(a - 0.1) * R * 1.45);
      }
      C.stroke();
    }
    if (z.dashState === "charging") {
      C.beginPath(); C.arc(0, 0, R + 5 + Math.sin(now * 0.02) * 2, 0, TAU); C.stroke();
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
    C.fillStyle = "rgba(255, 214, 0, 0.6)";
    C.beginPath();
    for (const m of z._healerSpots) {
      C.moveTo(m.x + m.r, m.y);
      C.arc(m.x, m.y, m.r, 0, TAU);
    }
    C.fill();
    C.fillStyle = "#6d4c41"; C.strokeStyle = "#3e2723"; C.lineWidth = 2;
    C.beginPath(); C.roundRect(-R - 4, -R * 0.75, R * 0.7, R * 1.5, 4); C.fill(); C.stroke();
    for (let i = -1; i <= 1; i++) desenharFrasco(-R * 0.72, i * R * 0.45 + 1 + Math.sin(an.passo + i) * an.mov, R * 0.2);
    desenharCruz(-R * 0.1, 0, R * 0.32 * (1 + Math.sin(now * 0.004) * 0.1), "#fff176");
  }

  if (z.isLeader) {
    C.fillStyle = "#f1c40f"; C.strokeStyle = "#7f0000"; C.lineWidth = 1.5;
    const k = R / 20;
    C.beginPath();
    for (let i = 0; i < COROA_LIDER_PTS.length; i++) {
      C.lineTo(COROA_LIDER_PTS[i][0] * k, COROA_LIDER_PTS[i][1] * k);
    }
    C.closePath(); C.fill(); C.stroke();
    C.fillStyle = "#ff1744";
    C.beginPath(); C.arc(0, 0, 2.8 * k, 0, TAU); C.fill();
  } else if ((_detalhado || chapVariant >= 0) && z.type !== "bomber" && z.type !== "healer" && z.type !== "brute" && z.mutation !== "fire") {
    acessorioZumbi(R, chapVariant, sd, now);
  }

  rostoZumbi(z, R, now, sd, atk, eyeColor);

  if (z.type === "spitter" && z.hasDart) {
    const rad = z.mutation === "radioactive";
    C.fillStyle = rad ? "#2e5c1b" : "#4e342e";
    C.strokeStyle = rad ? "#76ff03" : "#1b120e";
    C.lineWidth = rad ? 1.8 : 1.4;
    C.beginPath(); C.roundRect(R * 0.65, -2.8, 20, 5.6, 2); C.fill(); C.stroke();
    C.fillStyle = "rgba(255,255,255,0.25)";
    C.fillRect(R * 0.65 + 5, -2.8, 2, 5.6); C.fillRect(R * 0.65 + 12, -2.8, 2, 5.6);
    C.fillStyle = rad ? "#ccff90" : "#2ecc71";
    C.beginPath(); C.arc(R * 0.65 + 19.5, 0, (rad ? 3.1 : 2.3) * (1 + Math.sin(now * 0.007) * 0.2), 0, TAU); C.fill();
  }

  if (z.type === "healer" && z.cast === "potion") {
    desenharFrasco(R + 9, R * 0.66, 7 * (1 + Math.sin(now * 0.02) * 0.15));
  }
}

// ---- LOD: zumbi comum inteiro vira UM sprite (corpo+braços+rosto+acessórios), reaproveitado entre zumbis iguais ----
// Só vale para tipos sem efeitos animados por cima (sem mutação, líder, louco, bomba, curador).
const AN_PARADO = { x: 0, y: 0, t: 0, passo: 0, mov: 0 };
const _lodCache = new Map();

function lodElegivel(z) {
  if (z.mutation || z.isLeader || z.isMad) return false;
  const t = z.type;
  return t === "normal" || t === "runner" || t === "brute" || t === "spitter";
}

function obterSpriteLOD(z, Rr, cc, sd) {
  const esc = isLowPerf ? 1 : 1.5;
  const key = `${z.type}|${Rr}|${sd}|${cc.bodyColor}|${cc.armColor}|${cc.handColor}|${cc.clothesColor}|${cc.baseEyeColor}|${cc.bv}|${z.hasDart ? 1 : 0}|${esc}`;
  const salvo = _lodCache.get(key);
  if (salvo) return salvo;

  const meio = Math.ceil(Rr * 2.3 + 16);
  const lado = Math.ceil(meio * 2 * esc);
  const c = criarCanvas(lado, lado);
  const g = c.getContext('2d');
  g.scale(esc, esc);
  g.translate(meio, meio);

  const salvoC = C, salvoD = _detalhado, salvoF = _congelado;
  C = g; _detalhado = true; _congelado = true;
  try {
    pesZumbi(Rr, AN_PARADO);
    desenharCorpoZumbi(z, Rr, AN_PARADO, 0, 0, sd, cc);
  } finally {
    C = salvoC; _detalhado = salvoD; _congelado = salvoF;
  }

  const sprite = { c, meio };
  if (_lodCache.size >= 160) _lodCache.delete(_lodCache.keys().next().value);
  _lodCache.set(key, sprite);
  return sprite;
}

export function desenharZumbi(rx, ry, z, now) {
  C = ctx;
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
  const sdFull = seedEstavel(z);
  const sd = sdFull % 60; // 60 = mmc de 2,3,4,5,10,12: todas as variações por módulo seguem idênticas
  const an = animZumbi(z, rx, ry, now, sdFull);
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
    cc.ver = (cc.ver | 0) + 1; // invalida os sprites guardados no zumbi
  }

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

  const apanhou = z._hitUntil > now;

  // ---- LOD: horda grande → um único drawImage em vez de dezenas de paths ----
  if (!_detalhado && lodElegivel(z)) {
    const Rr = Math.max(1, Math.round(R));
    const dart = z.hasDart ? 1 : 0;
    let lod = z._lodSp;
    if (!lod || z._lodVer !== cc.ver || z._lodR !== R || z._lodDart !== dart) {
      lod = obterSpriteLOD(z, Rr, cc, sd);
      z._lodSp = lod; z._lodVer = cc.ver; z._lodR = R; z._lodDart = dart;
    }
    const k = R / Rr;
    ctx.save();
    const resp = Math.sin(now * 0.0028 + sd) * 0.025;
    ctx.translate(atk * R * 0.18, apanhou ? Math.sin(now * 0.09) * 2 : 0);
    ctx.rotate(Math.sin(an.passo) * 0.1 * an.mov);
    ctx.scale(1 + resp + atk * 0.08 - (apanhou ? 0.07 : 0), 1 - resp - atk * 0.05 + (apanhou ? 0.07 : 0));
    const lado = lod.meio * 2 * k;
    ctx.drawImage(lod.c, -lod.meio * k, -lod.meio * k, lado, lado);
    if (apanhou) {
      ctx.fillStyle = "rgba(255, 65, 65, 0.42)";
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = a0;
    ctx.restore();
    return;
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
  ctx.translate(atk * R * 0.18, apanhou ? Math.sin(now * 0.09) * 2 : 0);
  ctx.rotate(Math.sin(an.passo) * 0.1 * an.mov);
  ctx.scale(1 + resp + atk * 0.08 - (apanhou ? 0.07 : 0), 1 - resp - atk * 0.05 + (apanhou ? 0.07 : 0));

  desenharCorpoZumbi(z, R, an, atk, now, sd, cc);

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
  C.fillStyle = cor;
  C.fillRect(x - t, y - t / 3, t * 2, t * 2 / 3);
  C.fillRect(x - t / 3, y - t, t * 2 / 3, t * 2);
}

function desenharFrasco(x, y, s) {
  C.fillStyle = "#c6ff00";
  C.strokeStyle = "#33691e";
  C.lineWidth = 1.5;
  C.beginPath(); C.arc(x, y, s, 0, Math.PI * 2); C.fill(); C.stroke();
  C.fillStyle = "#8d6e63";
  C.fillRect(x - s * 0.35, y - s * 1.6, s * 0.7, s * 0.7);
  C.fillStyle = "rgba(255,255,255,0.7)";
  C.beginPath(); C.arc(x - s * 0.35, y - s * 0.3, s * 0.25, 0, Math.PI * 2); C.fill();
}

const CRUZ_POCAO_COS = Array.from({ length: 6 }, (_, i) => Math.cos((Math.PI * 2 / 6) * i + 0.4));
const CRUZ_POCAO_SIN = Array.from({ length: 6 }, (_, i) => Math.sin((Math.PI * 2 / 6) * i + 0.4));

export function desenharPocao(rx, ry, p, now) {
  C = ctx;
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
