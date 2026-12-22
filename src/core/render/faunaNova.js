// Capivara, jacare e sapo (so paths e cores fixas: nenhum gradiente, array ou objeto por frame)
import { ajustarCor, desenharBarraVida, desenharCoracao, rndSeed, seedEstavel } from './utils.js';
import { ctx, isLowPerf } from '../state.js';
import { desenharSombraSuave } from './sprites.js';

const TAU = Math.PI * 2;
const GEN_CAP_PADRAO = { b: "#8b5e3c", s: "#4e3020", pt: 0, f1: 0, f2: 0, ey: "#0e0906", sz: 1 };
const GEN_JAC_PADRAO = { b: "#4c6b31", s: "#2c4019", pt: 0, f1: 0, f2: 0, ey: "#e7c531", sz: 1 };

// Brilhos de olho criados uma unica vez (offscreen) e reutilizados
let _olhoAmarelo = null;
let _olhoVermelho = null;
function criarBrilho(r, g, b) {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const k = c.getContext("2d");
  const gr = k.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(" + r + "," + g + "," + b + ",0.95)");
  gr.addColorStop(0.35, "rgba(" + r + "," + g + "," + b + ",0.4)");
  gr.addColorStop(1, "rgba(" + r + "," + g + "," + b + ",0)");
  k.fillStyle = gr;
  k.fillRect(0, 0, 32, 32);
  return c;
}
function brilhoOlho(vermelho) {
  if (vermelho) return _olhoVermelho || (_olhoVermelho = criarBrilho(255, 60, 30));
  return _olhoAmarelo || (_olhoAmarelo = criarBrilho(255, 225, 80));
}

function oval(x, y, rx, ry, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fill();
}

function addOval(x, y, rx, ry, rot) {
  if (rot) ctx.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  else ctx.moveTo(x + rx, y);
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}

// Ondulacao na agua: dois aneis defasados (um so em isLowPerf)
function ondas(t, raio) {
  ctx.strokeStyle = "rgba(220, 242, 255, 0.5)";
  const a0 = ctx.globalAlpha;
  const aneis = isLowPerf ? 1 : 2;
  for (let k = 0; k < aneis; k++) {
    const p = (t * 0.6 + k * 0.5) % 1;
    ctx.globalAlpha = a0 * (1 - p) * (k ? 0.7 : 1);
    ctx.lineWidth = 1.8 - k * 0.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, raio * (1 + p * 0.7), raio * (0.65 + p * 0.55), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = a0;
}

function desenharCapivara(rx, ry, a, now) {
  const g = a.genes || GEN_CAP_PADRAO;
  const sd = seedEstavel(a);
  const t = now * 0.001 + (sd % 11);
  const agua = Boolean(a.crippled), corre = Boolean(a.run), come = Boolean(a.digging);
  const r = a.r || 22, e = r / 22;
  if (!a._corCache || a._corCache.b !== g.b || a._corCache.s !== g.s) {
    a._corCache = {
      b: g.b, s: g.s,
      claro: ajustarCor(g.b, 0.20),
      escuro: ajustarCor(g.b, -0.22),
      cabeca: ajustarCor(g.b, -0.07),
      borda: ajustarCor(g.b, -0.56)
    };
  }
  const cc = a._corCache;

  ctx.save();
  ctx.translate(rx, ry);
  desenharBarraVida(ctx, -r - 17, 34, 5, a.hp, a.maxHp, "#90ee90");
  if (!agua) desenharSombraSuave(0, 5, r * 3, r * 2, 0.65);
  ctx.rotate(a.angle || 0);
  ctx.scale(e, e);
  if (agua) ondas(t, 30);

  const passo = corre ? Math.sin(t * 14) * 4 : Math.sin(t * 3) * 0.8;
  ctx.strokeStyle = cc.borda;
  ctx.lineWidth = 1.8;
  if (!agua) {
    ctx.fillStyle = g.pt === 2 ? g.s : cc.escuro;
    ctx.beginPath();
    addOval(13 + passo, -15, 6, 4, 0);
    addOval(13 - passo, 15, 6, 4, 0);
    addOval(-15 - passo, -16, 6.5, 4.2, 0);
    addOval(-15 + passo, 16, 6.5, 4.2, 0);
    ctx.fill();
  }
  const a0Cap = ctx.globalAlpha;
  if (agua) ctx.globalAlpha = a0Cap * 0.55;
  ctx.fillStyle = g.b;
  oval(-4, 0, 25, 17, 0);
  ctx.stroke();
  // Sombra de volume na lateral do corpo
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  oval(-4, 7, 22, 8, 0);
  ctx.fillStyle = cc.claro;
  oval(-7, -3, 17, 9, 0);
  // Brilho suave no dorso
  ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
  oval(-9, -5, 12, 4, 0);
  if (g.pt === 1 || g.pt === 3) {
    ctx.fillStyle = g.s;
    oval(-5, 0, 18, 4.2, 0); // faixa dorsal
  } else if (g.pt === 4 || g.pt === 5 || g.pt === 6) {
    ctx.fillStyle = g.s;
    for (let m = 0; m < 3; m++) {
      const mx = -14 + rndSeed(sd + m * 5) * 20;
      const my = (rndSeed(sd + m * 5 + 1) - 0.5) * 18;
      oval(mx, my, 5.5, 4.2, rndSeed(sd + m) * 2);
    }
  }
  // Tracos de pelagem (em um unico stroke)
  if (!isLowPerf && !agua) {
    ctx.strokeStyle = cc.escuro;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const fx = -20 + k * 5;
      const fy = (rndSeed(sd + k * 3) - 0.5) * 14;
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + 3, fy + ((k & 1) ? 1.5 : -1.5));
    }
    ctx.stroke();
    ctx.strokeStyle = cc.borda;
    ctx.lineWidth = 1.8;
  }
  ctx.fillStyle = cc.escuro;
  oval(-23, 0, 6, 9, 0);
  if (agua) ctx.globalAlpha = a0Cap;

  ctx.translate(come ? 2 + Math.sin(t * 9) * 1.6 : 0, 0);
  ctx.fillStyle = cc.cabeca;
  oval(23, 0, 15, 11.5, 0);
  ctx.stroke();
  if (g.f1 === 1) {
    // Topete arrepiado
    ctx.fillStyle = cc.claro;
    oval(18, 0, 6, 4.5, 0);
  }
  if (g.ld) {
    // Crina/topete espesso da capivara lider
    ctx.fillStyle = g.s;
    oval(14, 0, 8.5, 5.2, 0);
    oval(19, 0, 5.2, 3.6, 0);
  }
  ctx.fillStyle = g.s;
  oval(34, 0, 7, 8.5, 0);
  ctx.fillStyle = "#1c100a";
  ctx.beginPath();
  addOval(38, -3.5, 1.7, 1.3, 0);
  addOval(38, 3.5, 1.7, 1.3, 0);
  ctx.fill();
  // Brilho umido no focinho
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.beginPath();
  addOval(37.4, -4, 0.7, 0.5, 0);
  addOval(37.4, 3, 0.7, 0.5, 0);
  ctx.fill();
  // Bigodes
  if (!isLowPerf) {
    ctx.strokeStyle = "rgba(30, 16, 10, 0.7)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(37, -5); ctx.lineTo(44, -9);
    ctx.moveTo(37, -3); ctx.lineTo(45, -5);
    ctx.moveTo(37, 5); ctx.lineTo(44, 9);
    ctx.moveTo(37, 3); ctx.lineTo(45, 5);
    ctx.stroke();
  }
  const orelha = Math.sin(t * 2.3) > 0.93 ? 0.5 : 0;
  ctx.fillStyle = g.f2 === 1 ? g.s : cc.escuro;
  ctx.beginPath();
  addOval(15, -10.5, 4.2, 3, -0.5 - orelha);
  addOval(15, 10.5, 4.2, 3, 0.5 + orelha);
  ctx.fill();
  ctx.fillStyle = g.ey || "#0e0906";
  ctx.beginPath();
  addOval(25, -7, 2.2, 2, 0);
  addOval(25, 7, 2.2, 2, 0);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  addOval(25.8, -7.6, 0.75, 0.75, 0);
  addOval(25.8, 6.4, 0.75, 0.75, 0);
  ctx.fill();
  if (come && !agua) {
    ctx.strokeStyle = "#4f9d3a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(39, -2); ctx.lineTo(48, -7);
    ctx.moveTo(39, 0); ctx.lineTo(50, 1);
    ctx.moveTo(39, 2); ctx.lineTo(47, 8);
    ctx.stroke();
    // Pedacinhos de capim caindo enquanto mastiga
    if (!isLowPerf) {
      ctx.fillStyle = "#6fbf4a";
      const aG = ctx.globalAlpha;
      for (let k = 0; k < 2; k++) {
        const ph = (t * 3 + k * 0.5) % 1;
        ctx.globalAlpha = aG * (1 - ph);
        ctx.fillRect(44 + k * 3, 4 + ph * 9, 1.6, 1.6);
      }
      ctx.globalAlpha = aG;
    }
  }
  if (agua) {
    // Anel de marola em volta da cabeca e gotas escorrendo do focinho
    const pul = Math.sin(t * 4) * 1.2;
    ctx.strokeStyle = "rgba(220, 242, 255, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(24, 0, 19 + pul, 14 + pul * 0.7, 0, 0, TAU);
    ctx.stroke();
    if (!isLowPerf) {
      ctx.fillStyle = "#dff4ff";
      const aW = ctx.globalAlpha;
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.9 + k * 0.33) % 1;
        ctx.globalAlpha = aW * (1 - ph) * 0.85;
        ctx.beginPath();
        ctx.arc(41 + ph * 6, (k - 1) * 4 + ph * (k - 1) * 3, 1.1 + (1 - ph) * 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = aW;
    }
  }
  if (a._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.42)";
    oval(-1, 0, 29, 18, 0);
  }
  ctx.restore();
}

function desenharJacare(rx, ry, a, now) {
  const g = a.genes || GEN_JAC_PADRAO;
  const sd = seedEstavel(a);
  const t = now * 0.001 + (sd % 11);
  const sub = Boolean(a.crippled), corre = Boolean(a.run), aberta = Boolean(a.digging);
  const r = a.r || 30, e = r / 30;
  if (!a._corCache || a._corCache.b !== g.b || a._corCache.s !== g.s) {
    a._corCache = {
      b: g.b, s: g.s,
      cauda: ajustarCor(g.b, -0.10),
      patas: ajustarCor(g.b, -0.22),
      focinho: ajustarCor(g.b, 0.08),
      borda: ajustarCor(g.b, -0.58)
    };
  }
  const cc = a._corCache;

  ctx.save();
  ctx.translate(rx, ry);
  if (!sub || corre || (a.maxHp && a.hp < a.maxHp)) desenharBarraVida(ctx, -r - 22, 54, 6, a.hp, a.maxHp, "#e74c3c");
  if (a.love || a.loveUntil > now) desenharCoracao(ctx, 0, -r - 26, now);
  if (!sub) desenharSombraSuave(0, 6, r * 4.6, r * 2.1, 0.65);
  ctx.rotate(a.angle || 0);
  ctx.scale(e, e);
  const a0 = ctx.globalAlpha;

  if (sub) {
    ondas(t * (corre ? 2.2 : 0.6), 58);
    if (corre && !isLowPerf) {
      // Esteira em V atras do bote debaixo d'agua
      const w = 26 + Math.sin(t * 6) * 3;
      ctx.globalAlpha = a0 * 0.7;
      ctx.strokeStyle = "rgba(220, 242, 255, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(46, -14); ctx.lineTo(8, -w - 8);
      ctx.moveTo(46, 14); ctx.lineTo(8, w + 8);
      ctx.stroke();
    }
    ctx.globalAlpha = a0 * (corre ? 0.55 : 0.2);
  } else if (corre && !isLowPerf) {
    // Linhas de velocidade atras do corpo durante o bote
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const sv = Math.sin(t * 20) * 4;
    ctx.moveTo(-32, -18); ctx.lineTo(-58 + sv, -18);
    ctx.moveTo(-36, 0); ctx.lineTo(-68 - sv, 0);
    ctx.moveTo(-32, 18); ctx.lineTo(-58 + sv, 18);
    ctx.stroke();
  }
  const vel = corre ? 11 : (sub ? 3 : 1.5);
  const s1 = Math.sin(t * vel) * 4, s2 = Math.sin(t * vel - 1.1) * 9, s3 = Math.sin(t * vel - 2.2) * 15;

  // cauda em curva
  ctx.fillStyle = cc.cauda;
  ctx.strokeStyle = cc.borda;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-28, -15);
  ctx.bezierCurveTo(-55, -12 + s1, -78, -7 + s2, -112, s3);
  ctx.bezierCurveTo(-78, 7 + s2, -55, 12 + s1, -28, 15);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  if (g.pt === 2 || g.pt === 4 || g.pt === 6) {
    // listras transversais na cauda em 1 unico fill
    ctx.fillStyle = g.s;
    ctx.beginPath();
    addOval(-48, s1 * 0.6, 4.5, 9, 0);
    addOval(-68, s2 * 0.7, 4, 6.2, 0);
    addOval(-88, s3 * 0.65, 3.5, 3.6, 0);
    ctx.fill();
  }

  if (!sub) {
    const p = Math.sin(t * vel) * (corre ? 7 : 2);
    ctx.fillStyle = cc.patas;
    ctx.beginPath();
    addOval(19 + p, -25, 12, 6, -0.55);
    addOval(19 - p, 25, 12, 6, 0.55);
    addOval(-21 - p, -27, 13, 6.5, -0.75);
    addOval(-21 + p, 27, 13, 6.5, 0.75);
    ctx.fill();
  }
  ctx.fillStyle = g.b;
  oval(0, 0, 41, 20, 0);
  ctx.stroke();

  // Escamas / osteodermos dorsais + manchas geneticas em 1 unico fill
  ctx.fillStyle = g.s;
  const scuteSz = g.f1 === 2 ? 1.35 : 1.0;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = 27 - i * 11;
    addOval(x, -7, 3.6 * scuteSz, 2.6 * scuteSz, 0);
    addOval(x, 7, 3.6 * scuteSz, 2.6 * scuteSz, 0);
    addOval(x + 4, 0, 3 * scuteSz, 2.2 * scuteSz, 0);
  }
  if (g.pt === 1 || g.pt === 3 || g.pt === 5) {
    for (let i = -2; i <= 2; i++) {
      addOval(i * 11, -13, 3.2, 2.2, 0);
      addOval(i * 11, 13, 3.2, 2.2, 0);
    }
  }
  ctx.fill();
  // Brilho umido no dorso
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  oval(4, -8, 30, 5, 0);
  if (sub) ctx.globalAlpha = a0 * (corre ? 0.75 : 0.35);

  // mandibulas (f1 === 1: focinho mais afilado; f2 === 1: lista escura)
  const ab = aberta ? 0.30 : 0;
  const larFoc = g.f1 === 1 ? 12 : 15;
  if (aberta) {
    ctx.fillStyle = "#8e2f3a";
    ctx.beginPath();
    ctx.moveTo(42, 0); ctx.lineTo(92, -30); ctx.lineTo(92, 30);
    ctx.closePath(); ctx.fill();
  }
  for (let lado = -1; lado <= 1; lado += 2) {
    ctx.save();
    ctx.translate(38, 0);
    ctx.rotate(lado * ab);
    ctx.fillStyle = cc.focinho;
    ctx.beginPath();
    ctx.moveTo(0, lado * larFoc);
    ctx.quadraticCurveTo(32, lado * (larFoc - 3), 57, lado * (larFoc - 7));
    ctx.quadraticCurveTo(64, lado * 4, 60, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (aberta) {
      ctx.fillStyle = "#f7f2df";
      ctx.beginPath();
      for (let d = 12; d < 56; d += 10) {
        ctx.moveTo(d, 0); ctx.lineTo(d + 3.5, -lado * 6); ctx.lineTo(d + 7, 0);
      }
      ctx.fill();
    }
    ctx.fillStyle = g.s;
    oval(54, lado * 4.5, 2, 1.5, 0);
    ctx.restore();
  }

  // olhos: sempre visiveis, e a pista pro jogador quando ele esta submerso
  ctx.globalAlpha = a0;
  ctx.fillStyle = cc.cauda;
  ctx.beginPath();
  addOval(40, -13, 8, 6.5, 0);
  addOval(40, 13, 8, 6.5, 0);
  ctx.fill();
  const ehAlbinoGigante = Boolean(g.sz >= 1.35 && g.ey === "#ff1744");
  if (ehAlbinoGigante && !sub) {
    ctx.fillStyle = "#e6d28a";
    ctx.beginPath();
    addOval(12, 0, 3.8, 2.8, 0);
    addOval(-4, 0, 3.8, 2.8, 0);
    addOval(-20, 0, 3.5, 2.6, 0);
    ctx.fill();
  }
  // Halo de brilho nos olhos (mais forte no bote e submerso, vermelho no albino)
  const pulsoOlho = 0.8 + 0.2 * Math.sin(t * 3.1);
  ctx.globalAlpha = a0 * (corre ? 0.75 : (sub ? 0.55 : 0.28)) * pulsoOlho;
  const halo = brilhoOlho(corre || ehAlbinoGigante);
  ctx.drawImage(halo, 33, -22, 18, 18);
  ctx.drawImage(halo, 33, 4, 18, 18);
  ctx.globalAlpha = a0;
  ctx.fillStyle = corre ? "#ff5722" : (g.ey || "#e7c531");
  ctx.beginPath();
  addOval(42, -13, ehAlbinoGigante ? 5.2 : 4.5, ehAlbinoGigante ? 4.2 : 3.8, 0);
  addOval(42, 13, ehAlbinoGigante ? 5.2 : 4.5, ehAlbinoGigante ? 4.2 : 3.8, 0);
  ctx.fill();
  ctx.fillStyle = "#050505";
  ctx.beginPath();
  addOval(43, -13, 1.2, 3.4, 0);
  addOval(43, 13, 1.2, 3.4, 0);
  ctx.fill();
  // Reflexo especular nos olhos
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  addOval(41.2, -14.3, 0.9, 0.9, 0);
  addOval(41.2, 11.7, 0.9, 0.9, 0);
  ctx.fill();
  // Bolhas subindo do focinho quando submerso
  if (sub && !isLowPerf) {
    ctx.strokeStyle = "rgba(220, 242, 255, 0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < 2; k++) {
      const ph = (t * 0.9 + k * 0.5) % 1;
      const bx = 94 + ph * 8;
      const by = (k ? 4 : -4) + Math.sin(ph * 6 + k) * 3;
      const br = 0.8 + ph * 1.8;
      ctx.moveTo(bx + br, by);
      ctx.arc(bx, by, br, 0, TAU);
    }
    ctx.globalAlpha = a0 * 0.8;
    ctx.stroke();
    ctx.globalAlpha = a0;
  }
  if (a._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.40)";
    oval(6, 0, 44, 20, 0);
  }
  ctx.restore();
}

const CORES_SAPO_CORPO = ["#558b2f", "#689f38", "#7c8b2c"];
const CORES_SAPO_ESCURO = ["#33691e", "#3e5c1e", "#4a5216"];
const CORES_SAPO_MANCHA = ["#9ccc65", "#aed581", "#c5e1a5"];
const CORES_SAPO_BORDA = ["#1b3a0d", "#20330e", "#262b0b"];

function desenharSapo(rx, ry, a, now) {
  const sd = seedEstavel(a);
  const varCor = sd % 3;
  const sub = Boolean(a.dig);
  const corre = Boolean(a.run);
  const t = now * 0.001 + (sd % 13);

  // Detecta salto suavemente sem alocar memoria
  if (a._lx === undefined) { a._lx = a.x; a._ly = a.y; a._hopVis = 0; a._hopAnt = 0; }
  const moveu = Math.abs(a.x - a._lx) + Math.abs(a.y - a._ly);
  a._lx = a.x;
  a._ly = a.y;
  if (!sub && (moveu > 0.12 || corre)) {
    a._hopVis = Math.min(1, a._hopVis + 0.28);
  } else {
    a._hopVis = Math.max(0, a._hopVis - 0.16);
  }
  const hop = a._hopVis;
  // Pouso: dispara quando o salto comeca a descer depois de estar no auge
  if (a._hopAnt > 0.85 && hop < a._hopAnt && !sub) a._pousoT = now;
  a._hopAnt = hop;
  const elevY = sub ? 0 : hop * 5.5;
  const escGordo = (a.gd || a.gordo) ? 1.15 : 1;
  const escSalto = (sub ? 1 : 1 + hop * 0.22) * escGordo;

  ctx.save();
  ctx.translate(rx, ry);

  if (a.maxHp && a.hp < a.maxHp) {
    desenharBarraVida(ctx, -18, 22, 4, a.hp, a.maxHp, "#90ee90");
  }

  // Lingua esticada para comer inseto (curva ondulada com ponta pegajosa)
  const temLingua = Boolean(a.tg || a.tongueT > 0);
  if (temLingua && !sub) {
    const ltx = (a.tx ?? a.tongueX) - a.x;
    const lty = (a.ty ?? a.tongueY) - a.y;
    const comp = Math.hypot(ltx, lty) || 1;
    const onda = Math.sin(now * 0.04) * Math.min(4, comp * 0.08);
    const px = -lty / comp, py = ltx / comp;
    ctx.strokeStyle = "#f48fb1";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -elevY);
    ctx.quadraticCurveTo(ltx * 0.5 + px * onda, lty * 0.5 + py * onda - elevY * 0.5, ltx, lty);
    ctx.stroke();
    ctx.strokeStyle = "#f8bbd0";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = "#ec407a";
    ctx.beginPath();
    ctx.arc(ltx, lty, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(ltx - 0.8, lty - 0.9, 0.9, 0, TAU);
    ctx.fill();
  }

  if (!sub) {
    desenharSombraSuave(0, 3, 20 * (1 - hop * 0.22), 14 * (1 - hop * 0.22), 0.55 - hop * 0.22);
    // Anel de poeira no pouso
    if (a._pousoT && now - a._pousoT < 320) {
      const pp = (now - a._pousoT) / 320;
      const aBase = ctx.globalAlpha;
      ctx.globalAlpha = aBase * (1 - pp) * 0.6;
      ctx.strokeStyle = "#b9a27a";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 3, 6 + pp * 12, 3 + pp * 6, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = aBase;
    }
  }

  ctx.translate(0, -elevY);
  ctx.rotate(a.angle || 0);
  // Estica no sentido do salto e achata um pouco na altura
  const sx = escSalto * (1 + hop * 0.10);
  const sy = escSalto * (1 - hop * 0.12);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);

  const a0 = ctx.globalAlpha;
  if (sub) {
    ondas(t * 1.4, 15);
    ctx.globalAlpha = a0 * 0.26;
  }

  const gnS = a.genes;
  const ehVenenoso = Boolean(gnS && gnS.ps);
  const corB = ehVenenoso ? gnS.b : CORES_SAPO_CORPO[varCor];
  const corE = ehVenenoso ? gnS.s : CORES_SAPO_ESCURO[varCor];
  const corM = ehVenenoso ? gnS.s : CORES_SAPO_MANCHA[varCor];
  const corO = ehVenenoso ? "#111111" : CORES_SAPO_BORDA[varCor];
  const estica = hop * 4.5;

  ctx.strokeStyle = corO;
  ctx.lineWidth = 1.5;

  // Patas traseiras dobradas ou esticadas no salto
  ctx.fillStyle = corE;
  ctx.beginPath();
  addOval(-5 - estica, -6.5 - hop * 1.2, 4.4 + hop * 2.0, 2.5, -0.55 + hop * 0.25);
  addOval(-5 - estica, 6.5 + hop * 1.2, 4.4 + hop * 2.0, 2.5, 0.55 - hop * 0.25);
  // Patas dianteiras
  addOval(4.5 + hop * 1.5, -6.0, 2.8, 1.9, 0.45);
  addOval(4.5 + hop * 1.5, 6.0, 2.8, 1.9, -0.45);
  ctx.fill();
  ctx.stroke();

  // Corpo principal arredondado
  ctx.fillStyle = corB;
  oval(0, 0, 8.2, 6.8, 0);
  ctx.stroke();

  // Manchas dorsais
  ctx.fillStyle = corM;
  ctx.beginPath();
  addOval(-1.5, -2.5, 2.1, 1.4, 0.2);
  addOval(-2.0, 2.4, 2.0, 1.3, -0.2);
  addOval(-4.2, 0, 1.7, 1.5, 0);
  ctx.fill();

  // Brilho umido da pele
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  oval(1.5, -2.2, 3.4, 1.5, -0.2);

  // Pintas de aviso pulsando nos sapos venenosos
  if (ehVenenoso && !sub) {
    const aV = ctx.globalAlpha;
    ctx.globalAlpha = aV * (0.65 + 0.35 * Math.sin(t * 5));
    ctx.fillStyle = gnS.ey || "#ff1744";
    ctx.beginPath();
    addOval(-1.0, -2.0, 0.8, 0.8, 0);
    addOval(-1.6, 2.2, 0.8, 0.8, 0);
    addOval(-4.0, 0, 0.7, 0.7, 0);
    ctx.fill();
    ctx.globalAlpha = aV;
  }

  // Saco vocal pulsante quando em repouso
  if (!sub && hop < 0.15) {
    const pulsoPapo = Math.max(0, Math.sin(t * 2.6));
    if (pulsoPapo > 0.55) {
      const inch = pulsoPapo - 0.55;
      ctx.fillStyle = corM;
      oval(7.6, 0, 2.4 + inch * 8.0, 3.4 + inch * 3.0, 0);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      oval(7.2 + inch * 2, -1.0, 1.2 + inch * 2.0, 0.8 + inch, 0);
      // Ondas de som saindo do papo
      if (pulsoPapo > 0.8 && !isLowPerf) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(10, 0, 5 + (pulsoPapo - 0.8) * 20, -0.7, 0.7);
        ctx.stroke();
        ctx.strokeStyle = corO;
      }
    }
  }

  // Olhos saltados dourados
  ctx.globalAlpha = sub ? a0 * 0.68 : a0;
  ctx.fillStyle = corE;
  ctx.beginPath();
  addOval(4.6, -3.9, 2.6, 2.4, 0);
  addOval(4.6, 3.9, 2.6, 2.4, 0);
  ctx.fill();
  ctx.fillStyle = ehVenenoso ? (gnS.ey || "#ff1744") : "#fdd835";
  ctx.beginPath();
  addOval(5.1, -3.9, 1.7, 1.6, 0);
  addOval(5.1, 3.9, 1.7, 1.6, 0);
  ctx.fill();
  ctx.fillStyle = "#111111";
  ctx.beginPath();
  addOval(5.5, -3.9, 1.0, 0.55, 0);
  addOval(5.5, 3.9, 1.0, 0.55, 0);
  ctx.fill();
  // Piscada ocasional ou reflexo no olho
  if (Math.sin(t * 1.3) > 0.97) {
    ctx.fillStyle = corB;
    ctx.beginPath();
    addOval(4.9, -3.9, 2.4, 2.2, 0);
    addOval(4.9, 3.9, 2.4, 2.2, 0);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    addOval(5.7, -4.4, 0.45, 0.45, 0);
    addOval(5.7, 3.4, 0.45, 0.45, 0);
    ctx.fill();
  }

  if ((a.av || a.aviso) && !sub) {
    ctx.strokeStyle = (Math.floor(now / 140) & 1) ? "#ffea00" : "#ff1744";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, TAU);
    ctx.stroke();
  }

  if (a._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.45)";
    oval(0, 0, 8.5, 7.0, 0);
  }
  ctx.restore();

}

// Retorna true se o id e de uma especie nova (e ja desenhou)
export function desenharFaunaNova(rx, ry, a, now) {
  const id = a.id;
  if (typeof id !== "string") return false;
  if (id.startsWith("cap_")) { desenharCapivara(rx, ry, a, now); return true; }
  if (id.startsWith("jac_")) { desenharJacare(rx, ry, a, now); return true; }
  if (id.startsWith("sap_")) { desenharSapo(rx, ry, a, now); return true; }
  return false;
}
