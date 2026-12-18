// 🎨 Capivara e jacaré (só paths e cores fixas: nenhum gradiente, array ou objeto por frame)
import { ajustarCor, desenharBarraVida, desenharCoracao, rndSeed, seedEstavel } from './utils.js';
import { ctx } from '../state.js';
import { desenharSombraSuave } from './sprites.js';

const TAU = Math.PI * 2;
const GEN_CAP_PADRAO = { b: "#8b5e3c", s: "#4e3020", pt: 0, f1: 0, f2: 0, ey: "#0e0906", sz: 1 };
const GEN_JAC_PADRAO = { b: "#4c6b31", s: "#2c4019", pt: 0, f1: 0, f2: 0, ey: "#e7c531", sz: 1 };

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

function ondas(t, raio) {
  ctx.strokeStyle = "rgba(220, 242, 255, 0.5)";
  ctx.lineWidth = 1.8;
  const p = (t * 0.6) % 1;
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * (1 - p);
  ctx.beginPath();
  ctx.ellipse(0, 0, raio * (1 + p * 0.7), raio * (0.65 + p * 0.55), 0, 0, TAU);
  ctx.stroke();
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
  ctx.fillStyle = cc.claro;
  oval(-7, -3, 17, 9, 0);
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
  ctx.fillStyle = g.s;
  oval(34, 0, 7, 8.5, 0);
  ctx.fillStyle = "#1c100a";
  ctx.beginPath();
  addOval(38, -3.5, 1.7, 1.3, 0);
  addOval(38, 3.5, 1.7, 1.3, 0);
  ctx.fill();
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
    ctx.globalAlpha = a0 * (corre ? 0.55 : 0.2);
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
    // listras transversais na cauda em 1 único fill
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

  // Escamas / osteodermos dorsais + manchas genéticas em 1 único fill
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
  if (sub) ctx.globalAlpha = a0 * (corre ? 0.75 : 0.35);

  // mandíbulas (f1 === 1: focinho mais afilado; f2 === 1: lista escura)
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

  // olhos: sempre visíveis, é a pista pro jogador quando ele está submerso
  ctx.globalAlpha = a0;
  ctx.fillStyle = cc.cauda;
  ctx.beginPath();
  addOval(40, -13, 8, 6.5, 0);
  addOval(40, 13, 8, 6.5, 0);
  ctx.fill();
  ctx.fillStyle = corre ? "#ff5722" : (g.ey || "#e7c531");
  ctx.beginPath();
  addOval(42, -13, 4.5, 3.8, 0);
  addOval(42, 13, 4.5, 3.8, 0);
  ctx.fill();
  ctx.fillStyle = "#050505";
  ctx.beginPath();
  addOval(43, -13, 1.2, 3.4, 0);
  addOval(43, 13, 1.2, 3.4, 0);
  ctx.fill();
  if (a._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.40)";
    oval(6, 0, 44, 20, 0);
  }
  ctx.restore();
}

// Retorna true se o id é de uma espécie nova (e já desenhou)
export function desenharFaunaNova(rx, ry, a, now) {
  const id = a.id;
  if (typeof id !== "string") return false;
  if (id.startsWith("cap_")) { desenharCapivara(rx, ry, a, now); return true; }
  if (id.startsWith("jac_")) { desenharJacare(rx, ry, a, now); return true; }
  return false;
}
