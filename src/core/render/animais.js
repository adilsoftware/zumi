// 🎨 Coelhos, pássaros, peixes e abelhas
import { ajustarCor, criarCanvas, desenharBarraVida, desenharCoracao, rndSeed, seedEstavel } from './utils.js';
import { bees, birds, ctx, fishes, isLowPerf } from '../state.js';
import { desenharSombraSuave } from './sprites.js';
import { desenharFaunaNova } from './faunaNova.js';

const GENES_COELHO_PADRAO = { b: "#9c7a65", s: "#dfc8b4", pt: 0, f1: 0, f2: 0, ey: "#1c1c1c", sz: 1 };
const GENES_PASSARO_PADRAO = { b: "#ffd54f", s: "#f5a623", pt: 0, f1: 0, f2: 0, ey: "#111111", sz: 1 };

const _rabbitBodyCache = new Map();
function obterCorpoCoelho(pelo, peloSec, peloClaro, contorno, pt, sd) {
  const varSd = (pt === 2 || pt === 4 || pt > 6) ? (sd % 17) : 0;
  const key = `${pelo}|${peloSec}|${contorno}|${pt}|${varSd}`;
  const salvo = _rabbitBodyCache.get(key);
  if (salvo) return salvo;

  const cv = criarCanvas(80, 72); // 40x36 em 2x
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(22, 18);

  g.save();
  g.beginPath();
  g.ellipse(-2, 0, 14.8, 12.8, 0, 0, Math.PI * 2);
  g.fillStyle = pelo;
  g.fill();
  g.clip();

  g.fillStyle = "rgba(0,0,0,0.12)";
  g.beginPath(); g.ellipse(-2, 4, 15, 11, 0, 0, Math.PI * 2); g.fill();

  if (pt === 0) {
    g.fillStyle = peloClaro;
    g.beginPath(); g.ellipse(-3, -1, 9.2, 7.6, 0, 0, Math.PI * 2); g.fill();
  } else if (pt === 1) {
    g.fillStyle = peloClaro;
    g.beginPath(); g.ellipse(-2.5, 0, 9.5, 8, 0, 0, Math.PI * 2); g.fill();
  } else if (pt === 2) {
    g.fillStyle = peloSec;
    for (let m = 0; m < 3; m++) {
      const mx = -9 + rndSeed(sd + m * 5 + 1) * 14;
      const my = -8 + rndSeed(sd + m * 5 + 2) * 16;
      const mr = 4.2 + rndSeed(sd + m * 5 + 3) * 4.2;
      g.beginPath(); g.ellipse(mx, my, mr, mr * 0.78, rndSeed(sd + m) * 3, 0, Math.PI * 2); g.fill();
    }
  } else if (pt === 3) {
    g.fillStyle = peloSec;
    g.fillRect(3, -13, 7, 26);
    g.beginPath(); g.ellipse(-4, 0, 12, 3.6, 0, 0, Math.PI * 2); g.fill();
  } else if (pt === 5) {
    g.fillStyle = peloSec;
    g.beginPath(); g.ellipse(-5, 0, 10, 6.2, 0, 0, Math.PI * 2); g.fill();
  } else if (pt === 6) {
    g.fillStyle = peloSec;
    for (let m = -2; m <= 2; m++) {
      g.beginPath(); g.ellipse(m * 4.5 - 2, (m % 2) * 2.5, 2.2, 9.5, 0.35, 0, Math.PI * 2); g.fill();
    }
  } else {
    g.fillStyle = peloSec;
    for (let m = 0; m < 7; m++) {
      const mx = -12 + rndSeed(sd + m * 3 + 1) * 18;
      const my = -9 + rndSeed(sd + m * 3 + 2) * 18;
      g.beginPath(); g.arc(mx, my, 1.8 + rndSeed(sd + m) * 1.4, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();

  g.strokeStyle = contorno;
  g.lineWidth = 2.2;
  g.beginPath(); g.ellipse(-2, 0, 14.8, 12.8, 0, 0, Math.PI * 2); g.stroke();

  if (_rabbitBodyCache.size >= 48) _rabbitBodyCache.delete(_rabbitBodyCache.keys().next().value);
  _rabbitBodyCache.set(key, cv);
  return cv;
}

const _birdBodyCache = new Map();
function obterCorpoPassaro(r, corB, corS, contorno, pt) {
  const rr = Math.round(r);
  const key = `${rr}|${corB}|${corS}|${contorno}|${pt}`;
  const salvo = _birdBodyCache.get(key);
  if (salvo) return salvo;

  const S = Math.ceil(rr * 2.6 + 6);
  const half = S * 0.5;
  const cv = criarCanvas(S * 2, S * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(half, half);

  g.beginPath();
  g.ellipse(0, 0, rr * 1.08, rr * 0.92, 0, 0, Math.PI * 2);
  g.fillStyle = corB;
  g.fill();
  if (pt >= 1 && pt <= 6) {
    g.save();
    g.clip();
    if (pt === 1) {
      g.fillStyle = corS;
      g.beginPath(); g.ellipse(rr * 0.45, 0, rr * 0.65, rr * 0.75, 0, 0, Math.PI * 2); g.fill();
    } else if (pt === 2) {
      g.fillStyle = "#1a1a1a";
      g.beginPath(); g.ellipse(rr * 0.65, 0, rr * 0.45, rr * 0.78, 0, 0, Math.PI * 2); g.fill();
    } else if (pt === 4) {
      g.fillStyle = corS;
      g.beginPath(); g.ellipse(-rr * 0.15, 0, rr * 0.85, rr * 0.45, 0, 0, Math.PI * 2); g.fill();
    } else if (pt === 5) {
      g.fillStyle = corS;
      g.beginPath(); g.ellipse(rr * 0.2, 0, rr * 0.55, rr * 0.9, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = corS;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.arc(-rr * 0.35 + (k % 2) * 4, (k < 2 ? -3 : 3), 2.1, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = "rgba(255,255,255,0.16)";
    g.beginPath(); g.ellipse(-rr * 0.1, -rr * 0.2, rr * 0.6, rr * 0.42, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  } else {
    g.fillStyle = "rgba(255,255,255,0.16)";
    g.beginPath(); g.ellipse(-rr * 0.1, -rr * 0.2, rr * 0.6, rr * 0.42, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = contorno;
  g.lineWidth = 1.6;
  g.beginPath(); g.ellipse(0, 0, rr * 1.08, rr * 0.92, 0, 0, Math.PI * 2); g.stroke();

  const res = { cv, S, half };
  if (_birdBodyCache.size >= 48) _birdBodyCache.delete(_birdBodyCache.keys().next().value);
  _birdBodyCache.set(key, res);
  return res;
}

const _fishBodyCache = new Map();
function tracarCorpoPeixeCtx(g, forma, lenX, lenY) {
  g.beginPath();
  if (forma === 1) {
    g.moveTo(lenX, 0);
    g.quadraticCurveTo(6, -lenY, -lenX + 1, -2.4);
    g.lineTo(-lenX + 1, 2.4);
    g.quadraticCurveTo(6, lenY, lenX, 0);
    g.closePath();
  } else if (forma === 3) {
    g.moveTo(lenX, 0);
    g.lineTo(lenX - 5, -lenY * 0.52);
    g.quadraticCurveTo(0, -lenY, -lenX + 2, -4.5);
    g.lineTo(-lenX + 2, 4.5);
    g.quadraticCurveTo(0, lenY, lenX - 5, lenY * 0.52);
    g.closePath();
  } else {
    g.ellipse(0, 0, lenX, lenY, 0, 0, Math.PI * 2);
  }
}

function obterCorpoPeixe(forma, lenX, lenY, corB, corS, pt, sd) {
  const varSd = pt === 2 ? (sd % 13) : 0;
  const key = `${forma}|${corB}|${corS}|${pt}|${varSd}`;
  const salvo = _fishBodyCache.get(key);
  if (salvo) return salvo;

  const cv = criarCanvas(108, 72); // 54x36 em 2x
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.translate(27, 18);

  tracarCorpoPeixeCtx(g, forma, lenX, lenY);
  g.fillStyle = corB;
  g.fill();
  if (pt >= 1 && pt <= 7) {
    g.save();
    g.clip();
    if (pt === 1) {
      g.fillStyle = corS;
      g.fillRect(-lenX * 0.42, -lenY, 3.2, lenY * 2);
      g.fillRect(lenX * 0.08, -lenY, 3.4, lenY * 2);
      if (forma === 3) g.fillRect(-lenX * 0.18, -lenY, 2.5, lenY * 2);
    } else if (pt === 2) {
      g.fillStyle = corS;
      for (let m = 0; m < 3; m++) {
        const mx = -lenX * 0.5 + rndSeed(sd + m * 7) * lenX;
        const my = (rndSeed(sd + m * 7 + 1) - 0.5) * lenY * 1.1;
        const mr = 3.5 + rndSeed(sd + m * 7 + 2) * 3.5;
        g.beginPath(); g.ellipse(mx, my, mr * 1.2, mr * 0.85, rndSeed(sd + m) * 2, 0, Math.PI * 2); g.fill();
      }
    } else if (pt === 3) {
      g.fillStyle = corS;
      g.fillRect(-lenX, -2.1, lenX * 1.8, 4.2);
    } else if (pt === 5) {
      g.fillStyle = corS;
      g.beginPath(); g.ellipse(-1, -lenY * 0.45, lenX * 0.72, lenY * 0.45, 0, 0, Math.PI * 2); g.fill();
    } else if (pt === 6) {
      g.fillStyle = corS;
      g.fillRect(lenX * 0.25, -lenY, 3.4, lenY * 2);
      g.beginPath(); g.arc(-lenX * 0.45, 0, lenY * 0.38, 0, Math.PI * 2); g.fill();
    } else if (pt === 7) {
      g.fillStyle = corS;
      g.beginPath(); g.ellipse(-lenX * 0.25, 0, lenX * 0.48, lenY * 0.65, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = corS;
      for (let m = 0; m < 6; m++) {
        const mx = -lenX * 0.55 + (m % 3) * (lenX * 0.35);
        const my = (m < 3 ? -1 : 1) * (lenY * 0.35);
        g.beginPath(); g.arc(mx, my, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.beginPath(); g.ellipse(1, -lenY * 0.28, lenX * 0.65, lenY * 0.35, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  } else {
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.beginPath(); g.ellipse(1, -lenY * 0.28, lenX * 0.65, lenY * 0.35, 0, 0, Math.PI * 2); g.fill();
  }

  tracarCorpoPeixeCtx(g, forma, lenX, lenY);
  g.strokeStyle = "#102027";
  g.lineWidth = 2.0;
  g.lineJoin = "round";
  g.stroke();

  if (_fishBodyCache.size >= 64) _fishBodyCache.delete(_fishBodyCache.keys().next().value);
  _fishBodyCache.set(key, cv);
  return cv;
}

// Corpo estático da abelha pré-renderizado em 2x (evita ctx.clip() por abelha a cada frame)
const beeBodyCanvas = criarCanvas(48, 48);
{
  const g = beeBodyCanvas.getContext('2d');
  g.translate(24, 24);
  g.scale(2, 2);
  // Ferrão
  g.fillStyle = "#111";
  g.beginPath(); g.moveTo(-6.5, 0); g.lineTo(-10, -1.2); g.lineTo(-10, 1.2); g.closePath(); g.fill();
  // Abdômen listrado com brilho
  g.fillStyle = "#ffca28"; g.strokeStyle = "#212121"; g.lineWidth = 1.3;
  g.beginPath(); g.ellipse(-1.6, 0, 4.9, 3.7, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.save();
  g.beginPath(); g.ellipse(-1.6, 0, 4.9, 3.7, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#212121";
  g.fillRect(-5, -4, 1.7, 8); g.fillRect(-2.3, -4, 1.7, 8);
  g.fillStyle = "rgba(255,255,255,0.28)";
  g.beginPath(); g.ellipse(-2, -1.6, 3.8, 1.1, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  // Tórax e cabeça
  g.fillStyle = "#8d6e3c";
  g.beginPath(); g.arc(2.9, 0, 3, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = "#1a1a1a";
  g.beginPath(); g.arc(5.6, 0, 2.2, 0, Math.PI * 2); g.fill();
  // Antenas
  g.strokeStyle = "#212121"; g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(6.6, -0.8); g.quadraticCurveTo(9, -2.6, 10, -3.6);
  g.moveTo(6.6, 0.8); g.quadraticCurveTo(9, 2.6, 10, 3.6);
  g.stroke();
}

// Sprite proprio da Vespa — anatomia esbelta, cintura marcada, listras diagonais e ferrão afiado
const waspBodyCanvas = criarCanvas(56, 56);
{
  const g = waspBodyCanvas.getContext('2d');
  g.translate(28, 28);
  g.scale(2, 2);

  // Ferrão longo e afiado
  g.fillStyle = "#0a0a0a";
  g.beginPath();
  g.moveTo(-7.5, -0.7);
  g.lineTo(-13.5, 0);
  g.lineTo(-7.5, 0.7);
  g.closePath();
  g.fill();

  // Abdômen alongado e afilado (formato de gota)
  g.save();
  g.beginPath();
  g.moveTo(0.5, 0);
  g.quadraticCurveTo(-2, -3.8, -8, -1.8);
  g.lineTo(-9, 0);
  g.lineTo(-8, 1.8);
  g.quadraticCurveTo(-2, 3.8, 0.5, 0);
  g.closePath();
  g.fillStyle = "#ff9100";
  g.fill();
  g.clip();

  // Listras pretas diagonais agressivas de vespa
  g.fillStyle = "#121212";
  g.beginPath();
  g.moveTo(-2, -5); g.lineTo(-4, -5); g.lineTo(-5.5, 5); g.lineTo(-3.5, 5); g.closePath();
  g.moveTo(-5.5, -5); g.lineTo(-7.5, -5); g.lineTo(-8.5, 5); g.lineTo(-6.5, 5); g.closePath();
  g.fill();
  g.restore();

  // Contorno do abdômen
  g.strokeStyle = "#1a0f00";
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(0.5, 0);
  g.quadraticCurveTo(-2, -3.8, -8, -1.8);
  g.lineTo(-9, 0);
  g.lineTo(-8, 1.8);
  g.quadraticCurveTo(-2, 3.8, 0.5, 0);
  g.closePath();
  g.stroke();

  // Cintura muito fina (pecíolo)
  g.fillStyle = "#121212";
  g.fillRect(0.2, -0.8, 1.6, 1.6);

  // Tórax angular escuro
  g.fillStyle = "#2c1c0c";
  g.strokeStyle = "#121212";
  g.lineWidth = 1.1;
  g.beginPath();
  g.ellipse(3.2, 0, 2.6, 2.2, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Cabeça triangular preta com olhos compostos amendoados
  g.fillStyle = "#0a0a0a";
  g.beginPath();
  g.moveTo(5.0, -2.6);
  g.lineTo(8.2, 0);
  g.lineTo(5.0, 2.6);
  g.closePath();
  g.fill();

  // Olhos amendoados escuros com brilho avermelhado sutil
  g.fillStyle = "#8a1c00";
  g.beginPath();
  g.ellipse(6.2, -1.5, 1.3, 0.8, -0.4, 0, Math.PI * 2);
  g.ellipse(6.2, 1.5, 1.3, 0.8, 0.4, 0, Math.PI * 2);
  g.fill();

  // Antenas longas e dobradas em "L"
  g.strokeStyle = "#0a0a0a";
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(7.2, -0.8);
  g.lineTo(9.5, -2.4);
  g.lineTo(12.2, -2.0);
  g.moveTo(7.2, 0.8);
  g.lineTo(9.5, 2.4);
  g.lineTo(12.2, 2.0);
  g.stroke();
}

function desenharPataCoelho(x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.15, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function tracarCorpoPeixe(forma, lenX, lenY) {
  ctx.beginPath();
  if (forma === 1) {
    ctx.moveTo(lenX, 0);
    ctx.quadraticCurveTo(6, -lenY, -lenX + 1, -2.4);
    ctx.lineTo(-lenX + 1, 2.4);
    ctx.quadraticCurveTo(6, lenY, lenX, 0);
    ctx.closePath();
  } else if (forma === 3) {
    ctx.moveTo(lenX, 0);
    ctx.lineTo(lenX - 5, -lenY * 0.52);
    ctx.quadraticCurveTo(0, -lenY, -lenX + 2, -4.5);
    ctx.lineTo(-lenX + 2, 4.5);
    ctx.quadraticCurveTo(0, lenY, lenX - 5, lenY * 0.52);
    ctx.closePath();
  } else {
    ctx.ellipse(0, 0, lenX, lenY, 0, 0, Math.PI * 2);
  }
}

export function desenharCoelho(rx, ry, a, now) {
  if (desenharFaunaNova(rx, ry, a, now)) return;
  const g = a.genes || GENES_COELHO_PADRAO;
  const sd = seedEstavel(a);
  ctx.save();
  ctx.translate(rx, ry);

  desenharBarraVida(ctx, -a.r - 17, 30, 5, a.hp, a.maxHp, "#90ee90");
  const emNamoro = Boolean(a.love) || (a.loveUntil > now);
  if (emNamoro) desenharCoracao(ctx, 0, -24, now);

  const esc = (a.isBaby ? 0.62 : 1) * (g.sz || 1);
  if (esc !== 1) ctx.scale(esc, esc);

  const t = now * 0.001 + (sd % 13);
  const aleijado = Boolean(a.crippled);
  const cavando = Boolean(a.digging);

  // Sombra suave no chão
  desenharSombraSuave(-1, 3.5, 34, 24, 0.72);

  ctx.rotate(a.angle);

  const salto = aleijado ? Math.sin(t * 5) * 0.5 : (a.run ? Math.abs(Math.sin(t * 13)) * 2.5 : 0);
  ctx.translate(salto * 0.35, 0);

  let ac = a._corCache;
  if (!ac || ac.b !== g.b || ac.s !== g.s || ac.al !== aleijado || ac.pt !== g.pt) {
    const p = aleijado ? ajustarCor(g.b, -0.18) : g.b;
    const ps = aleijado ? ajustarCor(g.s, -0.15) : g.s;
    const pc = ajustarCor(p, 0.18);
    const ct = ajustarCor(p, -0.52);
    ac = a._corCache = {
      b: g.b,
      s: g.s,
      al: aleijado,
      pt: g.pt,
      pelo: p,
      peloSec: ps,
      peloClaro: pc,
      contorno: ct,
      narizEscuro: ajustarCor(ps, -0.25),
      corpo: obterCorpoCoelho(p, ps, pc, ct, g.pt, sd)
    };
  }
  const { pelo, peloSec, peloClaro, contorno, narizEscuro, corpo } = ac;

  // Patinhas dianteiras e traseiras
  const digL = cavando ? Math.sin(t * 22) * 3.8 : 0;
  const digR = cavando ? -Math.sin(t * 22) * 3.8 : 0;
  const step = a.run && !aleijado ? Math.sin(t * 13) * 2.1 : 0;
  ctx.fillStyle = g.pt === 1 ? peloSec : peloClaro;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.6;
  desenharPataCoelho(11.5 + step + digL, -6.8, 3.3);
  desenharPataCoelho(11.5 - step + digR, 6.8, 3.3);
  desenharPataCoelho(-8.5 - step * 0.7, -11.5, 2.9);
  desenharPataCoelho(-8.5 + step * 0.7, 11.5, 2.9);

  // Rabo (3 estilos genéticos: 0 pompom clássico, 1 pompom fofo grande, 2 bicolor)
  if (g.f2 === 1) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-15.5, 0, 5.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = peloSec;
    ctx.beginPath(); ctx.arc(-14.5, -2.2, 2.6, 0, Math.PI * 2); ctx.arc(-14.5, 2.2, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (g.f2 === 2) {
    ctx.fillStyle = peloSec;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-15.5, 0, 5.2, 3.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fafafa";
    ctx.beginPath(); ctx.arc(-18.2, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = "#fafafa";
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-15, 0, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Corpo pré-renderizado pela genética (zero ctx.clip() por frame)
  ctx.drawImage(corpo, -22, -18, 40, 36);

  // Cabeça arredondada com bochechas fofas
  ctx.fillStyle = pelo;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 2.1;
  ctx.beginPath(); ctx.arc(8.5, 0, 8.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Bochechas fofas / focinho claro
  ctx.fillStyle = g.pt === 1 ? peloSec : peloClaro;
  ctx.beginPath(); ctx.ellipse(12.2, 0, 4.4, 5.8, 0, 0, Math.PI * 2); ctx.fill();
  if (g.pt === 2 || g.pt === 3) {
    ctx.fillStyle = peloSec;
    ctx.beginPath(); ctx.arc(7.5, -5.2, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  // Olhos expressivos (herda cor do olho ou fica rosado no namoro)
  ctx.fillStyle = emNamoro ? "#ff66a3" : (g.ey || "#1c1c1c");
  ctx.beginPath(); ctx.arc(11.6, -4.3, 2.1, 0, Math.PI * 2); ctx.arc(11.6, 4.3, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(12.3, -4.8, 0.8, 0, Math.PI * 2); ctx.arc(12.3, 3.8, 0.8, 0, Math.PI * 2); ctx.fill();

  // Narizinho + bigodinhos discretos
  ctx.fillStyle = g.pt === 1 ? narizEscuro : "#f48fb1";
  ctx.beginPath(); ctx.ellipse(16.7, 0, 2.0, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(15.2, -2.5); ctx.lineTo(17.8, -6.2);
  ctx.moveTo(15.2, 2.5); ctx.lineTo(17.8, 6.2);
  ctx.stroke();

  // 4 estilos genéticos de orelha (f1: 0 média, 1 longa, 2 caída Lop, 3 curtinha)
  const earTilt = (a.run || aleijado) ? 0.16 : 0.40;
  const earLen = g.f1 === 1 ? 10.2 : g.f1 === 3 ? 6.0 : 8.2;
  const earW = g.f1 === 3 ? 3.8 : 3.2;
  for (let lado = -1; lado <= 1; lado += 2) {
    ctx.save();
    if (g.f1 === 2) {
      // Orelha caída (Lop) pendente para os lados
      ctx.translate(6.2, lado * 6.5);
      ctx.rotate(lado * (1.28 + Math.sin(t * 4) * 0.05));
      ctx.fillStyle = g.pt === 3 ? peloSec : pelo;
      ctx.strokeStyle = contorno;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(3.5, 0, 6.5, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f4b6c2";
      ctx.beginPath(); ctx.ellipse(3.2, 0, 4.0, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.translate(5.5, lado * 3.8);
      ctx.rotate(-lado * earTilt);
      ctx.fillStyle = pelo;
      ctx.strokeStyle = contorno;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(-earLen * 0.78, 0, earLen, earW, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (g.pt === 1 || g.pt === 3) {
        ctx.fillStyle = peloSec;
        ctx.beginPath(); ctx.ellipse(-earLen * 1.32, 0, earLen * 0.42, earW * 0.78, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#f4b6c2";
      ctx.beginPath(); ctx.ellipse(-earLen * 0.75, 0, earLen * 0.62, earW * 0.48, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  if (aleijado) {
    ctx.fillStyle = "#b71c1c";
    ctx.beginPath(); ctx.ellipse(-4, 6.5, 3.8, 2.4, 0.35, 0, Math.PI * 2); ctx.fill();
  }

  if (a._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.44)";
    ctx.beginPath(); ctx.ellipse(-2, 0, 16, 13, 0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
export function desenharPassaro(rx, ry, b, now) {
  const g = b.genes || ((b.color || b.wingColor) ? (b._gDef || (b._gDef = { b: b.color || "#ffd54f", s: b.wingColor || "#f5a623", pt: 0, f1: 0, f2: 0, ey: "#111111", sz: 1 })) : GENES_PASSARO_PADRAO);
  const sd = seedEstavel(b);
  const velAsa = g.f1 === 3 ? 0.16 : (b.speed > b.maxSpeed * 1.5 ? 0.042 : 0.022);
  const flap = b.resting ? 0.55 : Math.sin(now * velAsa + (sd % 7));
  const shadowDist = b.resting ? 2.5 : 7;

  ctx.save();
  ctx.translate(rx, ry);

  desenharBarraVida(ctx, -b.r - 15, 24, 4, b.hp, b.maxHp, "#2ecc71");
  const emNamoroB = Boolean(b.love) || (b.loveUntil > now);
  if (emNamoroB) desenharCoracao(ctx, 0, -18, now);

  ctx.rotate(b.angle);
  const esc = (b.isBaby ? 0.68 : 1) * (g.sz || 1);
  if (esc !== 1) ctx.scale(esc, esc);

  const r = b.r;
  const baby = Boolean(b.isBaby);
  let bc = b._corCache;
  if (!bc || bc.b !== g.b || bc.s !== g.s || bc.bb !== baby || bc.r !== r || bc.pt !== g.pt) {
    const cb = baby ? ajustarCor(g.b, 0.25) : g.b;
    const cs = baby ? ajustarCor(g.s, 0.2) : g.s;
    const ct = ajustarCor(cb, -0.55);
    bc = b._corCache = {
      b: g.b,
      s: g.s,
      bb: baby,
      r,
      pt: g.pt,
      corB: cb,
      corS: cs,
      corSEscura: ajustarCor(cs, -0.2),
      contorno: ct,
      corpo: obterCorpoPassaro(r, cb, cs, ct, g.pt)
    };
  }
  const { corB, corS, corSEscura, contorno, corpo } = bc;

  // Sombra suave abaixo do pássaro
  desenharSombraSuave(0, shadowDist, r * 2.7, r * 2.0, b.resting ? 0.55 : 0.35);

  // Cauda (f2: 0 curta, 1 leque, 2 longa bifurcada)
  ctx.fillStyle = corS;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.4;
  if (g.f2 === 2) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 0);
    ctx.lineTo(-r * 2.3, -6);
    ctx.lineTo(-r * 1.5, 0);
    ctx.lineTo(-r * 2.3, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (g.f2 === 1) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, 0);
    ctx.lineTo(-r * 1.75, -6.5);
    ctx.quadraticCurveTo(-r * 1.9, 0, -r * 1.75, 6.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -2.5);
    ctx.lineTo(-r * 1.45, -3.8);
    ctx.lineTo(-r * 1.2, 0);
    ctx.lineTo(-r * 1.45, 3.8);
    ctx.lineTo(-r * 0.7, 2.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Asas articuladas com penas sobrepostas
  for (let lado = -1; lado <= 1; lado += 2) {
    ctx.save();
    ctx.translate(-1, (r - 2) * lado);
    ctx.rotate((Math.PI / 6) * lado + flap * 0.52 * lado);
    ctx.fillStyle = corS;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, lado * 1.5, r * (b.isBaby ? 0.85 : 1.32), r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = corSEscura;
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, lado * 2, r * 0.72, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Corpo pré-renderizado pela genética (zero ctx.clip() por frame)
  ctx.drawImage(corpo.cv, -corpo.half, -corpo.half, corpo.S, corpo.S);

  // Topete (f1 === 1)
  if (g.f1 === 1) {
    ctx.fillStyle = corB;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(r * 0.35, 0);
    ctx.lineTo(-r * 0.45, -3.5);
    ctx.lineTo(-r * 0.15, 0);
    ctx.lineTo(-r * 0.45, 3.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Bico (f1: 0/1 curto, 2 tucano grande colorido, 3 beija-flor fino longo, 4 bico de rapina)
  ctx.strokeStyle = "#3e2723";
  ctx.lineWidth = 1.2;
  if (g.f1 === 2) {
    ctx.fillStyle = "#ffb300";
    ctx.beginPath();
    ctx.moveTo(r * 0.85, -3.4);
    ctx.quadraticCurveTo(r + 10, -2.5, r + 10.5, 0);
    ctx.quadraticCurveTo(r + 10, 2.5, r * 0.85, 3.4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e65100";
    ctx.beginPath(); ctx.arc(r + 8.5, 0, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (g.f1 === 3) {
    ctx.strokeStyle = "#263238";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r * 0.9, 0); ctx.lineTo(r + 10, 0); ctx.stroke();
  } else if (g.f1 === 4) {
    ctx.fillStyle = "#cfd8dc";
    ctx.beginPath();
    ctx.moveTo(r * 0.85, -3.2);
    ctx.quadraticCurveTo(r + 8, -2, r + 7.5, 1.2);
    ctx.lineTo(r * 0.85, 2.8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = "#e67e22";
    ctx.beginPath();
    ctx.moveTo(r * 0.9, -2.6);
    ctx.lineTo(r + 5.8, 0);
    ctx.lineTo(r * 0.9, 2.6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Olhos com brilho
  ctx.fillStyle = emNamoroB ? "#ff4d94" : (g.ey || "#111111");
  ctx.beginPath(); ctx.arc(r * 0.58, -3.2, 2.1, 0, Math.PI * 2); ctx.arc(r * 0.58, 3.2, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(r * 0.64, -3.7, 0.75, 0, Math.PI * 2); ctx.arc(r * 0.64, 2.7, 0.75, 0, Math.PI * 2); ctx.fill();

  if (b._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.48)";
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.95, 0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function fallbackGenesPeixe(f) {
  let c = f.color || "#3b78b5";
  if (f.pele === 1) c = "#FF8C00";
  if (f.pele === 2) c = "#f1c40f";
  return { b: c, s: f.pele === 2 ? "#263238" : "#ffffff", pt: f.pele ? 1 : 0, f1: f.forma || 0, f2: 0, ey: "#000000", sz: 1 };
}

export function desenharPeixe(rx, ry, f, now) {
  const g = f.genes || fallbackGenesPeixe(f);
  const sd = seedEstavel(f);
  ctx.save();
  ctx.translate(rx, ry);

  if (f.hp !== undefined && f.maxHp) {
    desenharBarraVida(ctx, -(f.r || 13) - 14, 28, 4, f.hp, f.maxHp, f.aggro ? "#e74c3c" : "#2ecc71");
  }
  const emNamoroF = Boolean(f.love) || (f.loveUntil > now);
  if (emNamoroF) desenharCoracao(ctx, 0, -20, now);
  ctx.rotate(f.angle);

  const esc = (f.isBaby ? 0.58 : 1) * (g.sz || 1);
  if (esc !== 1) ctx.scale(esc, esc);

  const forma = g.f1 ?? (f.forma || 0); // 0 normal, 1 enguia, 2 carpa, 3 grande, 4 alevino
  const cauda = g.f2 ?? 0;               // 0 clássica, 1 bifurcada, 2 véu, 3 leque
  const swim = Math.sin(now * (f.isBoosting ? 0.022 : 0.011) + (sd % 10)) * (f.isBoosting ? 4.2 : 2.3);

  if (f.isBoosting) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(-f.r - 6, -3, 3, 0, Math.PI * 2);
    ctx.arc(-f.r - 10, 2, 2.5, 0, Math.PI * 2);
    ctx.arc(-f.r - 15, -1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const corB = g.b || "#3b78b5";
  const corS = g.s || "#ffffff";
  const lenX = forma === 1 ? 20 : forma === 3 ? 22 : forma === 4 ? 10 : forma === 5 ? 19 : forma === 6 ? 12 : forma === 2 ? 15.5 : 14;
  const lenY = forma === 1 ? 6.2 : forma === 3 ? 13.5 : forma === 4 ? 5.8 : forma === 5 ? 10.5 : forma === 6 ? 10.2 : forma === 2 ? 13.8 : 10;
  if (!f._corCache || f._corCache.key !== corB || f._corCache.s !== corS || f._corCache.fm !== forma || f._corCache.pt !== g.pt) {
    f._corCache = {
      key: corB,
      s: corS,
      fm: forma,
      pt: g.pt,
      corClara: ajustarCor(corB, 0.15),
      corDorsal: ajustarCor(corB, -0.14),
      corpo: obterCorpoPeixe(forma, lenX, lenY, corB, corS, g.pt, sd)
    };
  }
  const corEscura = "#102027";
  ctx.strokeStyle = corEscura;
  ctx.lineWidth = 2.0;
  ctx.lineJoin = "round";

  // Nadadeiras peitorais em 1 único path
  ctx.fillStyle = cauda === 2 ? corS : f._corCache.corClara;
  ctx.beginPath();
  if (cauda === 2) {
    for (let lado = -1; lado <= 1; lado += 2) {
      ctx.moveTo(2, lado * (lenY * 0.72));
      ctx.quadraticCurveTo(-8, lado * (lenY + 9), -13, lado * (lenY * 0.65));
      ctx.closePath();
    }
  } else {
    const px = -lenX * 0.12, rxP = lenX * 0.36;
    const cP = Math.cos(0.42) * rxP, sP = Math.sin(0.42) * rxP;
    ctx.moveTo(px + cP, -(lenY + 1.2) - sP);
    ctx.ellipse(px, -(lenY + 1.2), rxP, 3.2, -0.42, 0, Math.PI * 2);
    ctx.moveTo(px + cP, (lenY + 1.2) + sP);
    ctx.ellipse(px, (lenY + 1.2), rxP, 3.2, 0.42, 0, Math.PI * 2);
  }
  ctx.fill(); ctx.stroke();

  // Cauda (com 4 estilos combináveis com qualquer corpo)
  ctx.fillStyle = (cauda === 2 || g.pt === 3) ? corS : corB;
  ctx.beginPath();
  if (cauda === 2) {
    ctx.moveTo(-lenX + 2, 0);
    ctx.quadraticCurveTo(-lenX - 10, -14 + swim, -lenX - 20, -9 + swim);
    ctx.quadraticCurveTo(-lenX - 12, swim * 0.4, -lenX - 20, 9 + swim);
    ctx.quadraticCurveTo(-lenX - 10, 14 + swim, -lenX + 2, 0);
  } else if (cauda === 3) {
    ctx.moveTo(-lenX + 2, 0);
    ctx.quadraticCurveTo(-lenX - 12, -10 + swim * 0.7, -lenX - 13, swim * 0.5);
    ctx.quadraticCurveTo(-lenX - 12, 10 + swim * 0.7, -lenX + 2, 0);
  } else if (cauda === 4) {
    ctx.moveTo(-lenX + 2, 0);
    ctx.lineTo(-lenX - 13, -6 + swim);
    ctx.lineTo(-lenX - 16, swim * 0.5);
    ctx.lineTo(-lenX - 13, 6 + swim);
    ctx.closePath();
  } else if (cauda === 1 || forma === 4) {
    ctx.moveTo(-lenX + 2, 0);
    ctx.lineTo(-lenX - 11, -8 + swim);
    ctx.lineTo(-lenX - 5, swim * 0.4);
    ctx.lineTo(-lenX - 11, 8 + swim);
    ctx.closePath();
  } else {
    ctx.moveTo(-lenX + 2, 0);
    ctx.lineTo(-lenX - 10, -7.5 + swim);
    ctx.quadraticCurveTo(-lenX - 6, swim * 0.5, -lenX - 10, 7.5 + swim);
    ctx.closePath();
  }
  ctx.fill(); ctx.stroke();

  // Corpo pré-renderizado pela genética (zero ctx.clip() por frame)
  ctx.drawImage(f._corCache.corpo, -27, -18, 54, 36);

  // Peixe-Espinho do Pântano (forma 6): espinhos ao redor do corpo + partículas venenosas
  if (forma === 6) {
    const inchado = Boolean(f.spiked || f.isBoosting);
    const compEsp = inchado ? 6.5 : 3.2;
    ctx.fillStyle = "#e6ee9c";
    ctx.strokeStyle = "#33691e";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (Math.PI * 2 / 10) * k;
      const ca = Math.cos(a), sa = Math.sin(a);
      const bx = ca * lenX * 0.92, by = sa * lenY * 0.92;
      ctx.moveTo(bx - sa * 1.8, by + ca * 1.8);
      ctx.lineTo(bx + ca * compEsp, by + sa * compEsp);
      ctx.lineTo(bx + sa * 1.8, by - ca * 1.8);
      ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
    if (inchado) {
      ctx.fillStyle = "rgba(174, 255, 45, 0.72)";
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const t = (now * 0.002 + k * 0.33 + (sd % 7) * 0.1) % 1;
        const a = k * 2.1 + sd;
        const d = lenX + 4 + t * 10;
        const px = Math.cos(a) * d, py = Math.sin(a) * d;
        const rBolha = (1 - t) * 2.4;
        ctx.moveTo(px + rBolha, py);
        ctx.arc(px, py, rBolha, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  // Peixe Gigante Passivo em descarga elétrica (f.isBoosting / f.shocking)
  if ((g.sz >= 1.25 || f.isGiantPeaceful) && (f.shocking || f.isBoosting)) {
    ctx.strokeStyle = Math.floor(now / 60) % 2 ? "#00e5ff" : "#e0f7fa";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (Math.PI * 2 / 5) * k + Math.floor(now / 70) * 0.8;
      ctx.moveTo(Math.cos(a) * lenX * 0.9, Math.sin(a) * lenY * 0.9);
      ctx.lineTo(Math.cos(a + 0.25) * (lenX + 10), Math.sin(a + 0.25) * (lenY + 10));
      ctx.lineTo(Math.cos(a - 0.12) * (lenX + 16), Math.sin(a - 0.12) * (lenY + 16));
    }
    ctx.stroke();
  }

  // Barbatana dorsal de cima
  ctx.fillStyle = f._corCache.corDorsal;
  ctx.beginPath();
  ctx.ellipse(-lenX * 0.15, 0, lenX * 0.42, lenY * 0.25, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Bigodinhos se for Carpa (forma 2 + padrão Koi 2) ou Bagre (forma 5)
  if ((forma === 2 && g.pt === 2) || forma === 5) {
    ctx.strokeStyle = corS;
    ctx.lineWidth = forma === 5 ? 1.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(lenX - 1, -2); ctx.quadraticCurveTo(lenX + 5, -6, lenX + 7, -7);
    ctx.moveTo(lenX - 1, 2); ctx.quadraticCurveTo(lenX + 5, 6, lenX + 7, 7);
    ctx.stroke();
  }
  // Dentinhos afiados em 1 único path se for peixe predador (Piranha / Traíra)
  if (f.aggro || g.ag) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#102027";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let t = -1; t <= 1; t += 2) {
      ctx.moveTo(lenX - 3, t * 2.5);
      ctx.lineTo(lenX + 3.2, t * 1.4);
      ctx.lineTo(lenX - 1.5, t * 0.4);
      ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
  }
  // Olhos
  const ex = lenX * 0.56;
  const ey = Math.max(2.4, lenY * 0.42);
  const er = forma === 1 ? 2.4 : forma === 4 ? 2.5 : 3.5;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(ex, -ey, er, 0, Math.PI * 2); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = emNamoroF ? "#ff4d94" : (g.ey || "#000000");
  ctx.beginPath(); ctx.arc(ex + 1, -ey, er * 0.52, 0, Math.PI * 2); ctx.arc(ex + 1, ey, er * 0.52, 0, Math.PI * 2); ctx.fill();

  if (f._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.48)";
    tracarCorpoPeixe(forma, lenX, lenY);
    ctx.fill();
  }

  ctx.restore();
}

export function desenharPeixes(now, cLeft, cTop, cWidth, cHeight) {
  for (let i = 0; i < fishes.length; i++) {
  const f = fishes[i];
  if (!f.alive) continue;
  if (f.x > cLeft - 50 && f.x < cLeft + cWidth + 50 &&
      f.y > cTop - 50 && f.y < cTop + cHeight + 50) {
    desenharPeixe(f.x - cLeft, f.y - cTop, f, now);
  }
}
}

export function desenharPassaros(now, cLeft, cTop, cWidth, cHeight) {
 for (let i = 0; i < birds.length; i++) {
  const b = birds[i];
  if (!b.active) continue;
  if (b.x > cLeft - 60 && b.x < cLeft + cWidth + 60 &&
      b.y > cTop - 60 && b.y < cTop + cHeight + 60) {
    desenharPassaro(b.x - cLeft, b.y - cTop, b, now);
  }
}
}

export function desenharAbelhas(now, cLeft, cTop, cWidth, cHeight) {
  // 🐝 DESENHO DAS ABELHAS
  for (let i = 0; i < bees.length; i++) {
    const bee = bees[i];
    if (bee.x < cLeft - 40 || bee.x > cLeft + cWidth + 40 ||
        bee.y < cTop - 40 || bee.y > cTop + cHeight + 40) continue;
    const bx = bee.x - cLeft, by = bee.y - cTop;
    const flap = Math.sin(now * 0.18 + i) * 0.35;
    if (!isLowPerf) desenharSombraSuave(bx + 2, by + 11, 14, 6, 0.5);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(bee.angle || 0);
    const ehVespa = Boolean(bee.wasp || bee.wp);
    // Asas translúcidas: abelhas têm asas arredondadas azuladas; vespas têm asas estreitas/esfumadas
    ctx.fillStyle = ehVespa ? "rgba(180, 190, 205, 0.52)" : "rgba(225, 245, 255, 0.62)";
    ctx.strokeStyle = ehVespa ? "rgba(70, 75, 85, 0.65)" : "rgba(120, 170, 200, 0.55)";
    ctx.lineWidth = 0.7;
    const c5 = 0.87758256, s5 = 0.47942554;
    const c3 = 0.95533649, s3 = 0.29552021;
    const yA = flap * 2.4, yB = flap * 1.6;
    ctx.beginPath();
    const asaLen = ehVespa ? 6.5 : 5.4;
    const asaWid = ehVespa ? 2.1 : 2.7;
    ctx.moveTo(-1 + asaLen * c5, -5 + yA - asaLen * s5);
    ctx.ellipse(-1, -5 + yA, asaLen, asaWid, -0.5, 0, Math.PI * 2);
    ctx.moveTo(-1 + asaLen * c5, 5 - yA + asaLen * s5);
    ctx.ellipse(-1, 5 - yA, asaLen, asaWid, 0.5, 0, Math.PI * 2);
    ctx.moveTo(-2.6 + 3.4 * c3, -3.8 + yB - 3.4 * s3);
    ctx.ellipse(-2.6, -3.8 + yB, 3.4, 1.5, -0.3, 0, Math.PI * 2);
    ctx.moveTo(-2.6 + 3.4 * c3, 3.8 - yB + 3.4 * s3);
    ctx.ellipse(-2.6, 3.8 - yB, 3.4, 1.5, 0.3, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    const brava = Boolean(bee.defending || bee.state === "defend");
    if (brava) {
      ctx.strokeStyle = ehVespa ? "rgba(255, 100, 0, 0.75)" : "rgba(255, 45, 45, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, ehVespa ? 12 : 10.5, 0, Math.PI * 2); ctx.stroke();
    }
    if (ehVespa) {
      ctx.drawImage(waspBodyCanvas, -14, -14, 28, 28);
    } else {
      ctx.drawImage(beeBodyCanvas, -12, -12, 24, 24);
    }
    ctx.fillStyle = brava ? "#ff1744" : "#fff";
    ctx.beginPath();
    ctx.arc(6.2, -1.1, brava ? 0.95 : 0.6, 0, Math.PI * 2);
    ctx.arc(6.2, 1.1, brava ? 0.95 : 0.6, 0, Math.PI * 2);
    ctx.fill();
    if (bee.pollen) {
      ctx.fillStyle = "#ffeb3b";
      ctx.beginPath(); ctx.arc(0.5, -3.8, 1.9, 0, Math.PI * 2); ctx.arc(0.5, 3.8, 1.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
