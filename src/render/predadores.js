// 🎨 Onças e lobos
import { ctx, state } from '../state.js';
import { desenharCoracao } from './utils.js';
import { desenharSombraSuave } from './sprites.js';

// 🐆 Sprite do corpo da onça (pré-renderizado)
const jaguarBodyCanvas = document.createElement('canvas');
jaguarBodyCanvas.width = 128;
jaguarBodyCanvas.height = 128;
{
  const jCtx = jaguarBodyCanvas.getContext('2d');
  const r = 64;
  const grad = jCtx.createRadialGradient(64 - r * 0.2, 64 - r * 0.2, r * 0.1, 64, 64, r);
  grad.addColorStop(0, "#f1c40f");
  grad.addColorStop(1, "#d3a625");
  jCtx.fillStyle = grad;
  jCtx.beginPath();
  jCtx.arc(64, 64, r, 0, Math.PI * 2);
  jCtx.fill();

  // Tudo abaixo fica recortado no círculo do corpo
  jCtx.save();
  jCtx.beginPath();
  jCtx.arc(64, 64, r - 1, 0, Math.PI * 2);
  jCtx.clip();

  // Barriga/flancos mais claros nas laterais (vista de cima)
  const gLado = jCtx.createLinearGradient(0, 0, 0, 128);
  gLado.addColorStop(0, "rgba(255, 236, 170, 0.34)");
  gLado.addColorStop(0.28, "rgba(255, 236, 170, 0)");
  gLado.addColorStop(0.72, "rgba(255, 236, 170, 0)");
  gLado.addColorStop(1, "rgba(255, 236, 170, 0.34)");
  jCtx.fillStyle = gLado;
  jCtx.fillRect(0, 0, 128, 128);

  // Faixa dorsal escura sutil (espinha)
  const gDorso = jCtx.createLinearGradient(0, 44, 0, 84);
  gDorso.addColorStop(0, "rgba(120, 78, 10, 0)");
  gDorso.addColorStop(0.5, "rgba(120, 78, 10, 0.24)");
  gDorso.addColorStop(1, "rgba(120, 78, 10, 0)");
  jCtx.fillStyle = gDorso;
  jCtx.fillRect(10, 44, 108, 40);

  // Rosetas características da onça (anel irregular escuro + pinta central)
  const rnd = (s) => { const v = Math.sin(s * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const rosetas = [];
  for (let i = 0; i < 24; i++) {
    const ang = rnd(i * 3 + 1) * Math.PI * 2;
    const dist = Math.sqrt(rnd(i * 3 + 2)) * (r - 10);
    const x = 64 + Math.cos(ang) * dist;
    const y = 64 + Math.sin(ang) * dist;
    if (Math.hypot(x - 64, y - 64) > r - 6) continue;
    // Evita sobreposição forte entre rosetas
    if (rosetas.some(o => Math.hypot(o.x - x, o.y - y) < 20)) continue;
    rosetas.push({ x, y, s: 5.2 + rnd(i * 3 + 3) * 4.6, a: rnd(i * 7) * Math.PI * 2 });
  }
  rosetas.forEach((o, i) => {
    // Anel de 5 pontos irregulares com miolo mais claro
    jCtx.fillStyle = "rgba(58, 36, 8, 0.82)";
    jCtx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = o.a + (Math.PI * 2 / 7) * k;
      const rr = o.s * (0.86 + rnd(i * 11 + k) * 0.34);
      const px = o.x + Math.cos(a) * rr;
      const py = o.y + Math.sin(a) * rr * 0.86;
      if (k === 0) jCtx.moveTo(px, py); else jCtx.lineTo(px, py);
    }
    jCtx.closePath();
    jCtx.fill();
    jCtx.fillStyle = "#e0b32c";
    jCtx.beginPath();
    jCtx.ellipse(o.x, o.y, o.s * 0.52, o.s * 0.42, o.a, 0, Math.PI * 2);
    jCtx.fill();
    if (i % 2 === 0) {
      jCtx.fillStyle = "rgba(58, 36, 8, 0.85)";
      jCtx.beginPath(); jCtx.arc(o.x, o.y, o.s * 0.2, 0, Math.PI * 2); jCtx.fill();
    }
  });
  // Pintinhas soltas entre as rosetas
  for (let i = 0; i < 8; i++) {
    const ang = rnd(i * 5 + 90) * Math.PI * 2;
    const dist = Math.sqrt(rnd(i * 5 + 91)) * (r - 6);
    const x = 64 + Math.cos(ang) * dist, y = 64 + Math.sin(ang) * dist;
    jCtx.fillStyle = "rgba(58, 36, 8, 0.6)";
    jCtx.beginPath(); jCtx.arc(x, y, 1.6 + rnd(i + 200) * 2.2, 0, Math.PI * 2); jCtx.fill();
  }

  // Brilho de luz no topo e sombreamento embaixo para volume
  const gVol = jCtx.createRadialGradient(64 - 20, 64 - 24, 4, 64, 64, r);
  gVol.addColorStop(0, "rgba(255,255,255,0.20)");
  gVol.addColorStop(0.55, "rgba(255,255,255,0)");
  gVol.addColorStop(1, "rgba(60,36,0,0.26)");
  jCtx.fillStyle = gVol;
  jCtx.fillRect(0, 0, 128, 128);
  jCtx.restore();
}

export function desenharOnca(rx, ry, j, now) {
  ctx.save();
  ctx.translate(rx, ry);
  if (j.inBush) ctx.globalAlpha *= 0.45;

  if (j.hp < j.maxHp) {
    const larguraBarra = 50;
    const alturaBarra = 7;
    const yBarra = -j.r - 20;

    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(-larguraBarra / 2, yBarra, larguraBarra, alturaBarra);

    const preenchimento = (j.hp / j.maxHp) * larguraBarra;
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-larguraBarra / 2, yBarra, preenchimento, alturaBarra);
  }
  const emNamoroJ = Boolean(j.love) || (j.loveUntil > now);
  if (emNamoroJ) desenharCoracao(ctx, 0, -j.r - 18, now);
  if (j.isBaby) ctx.scale(0.64, 0.64);

  const breath = Math.sin(now * 0.004) * 1.0;
  const currentR = (j.isBaby ? 25 : j.r) + breath;

  if (j._prevX === undefined) { j._prevX = j.x; j._prevY = j.y; j._walkDist = 0; j._crouchPull = 0; }
  const moved = Math.hypot(j.x - j._prevX, j.y - j._prevY);
  j._prevX = j.x;
  j._prevY = j.y;
  if (moved > 0.25 && j.mode !== "crouch" && j.mode !== "pounce") {
    j._walkDist += Math.min(moved, 12) * 0.11;
  }

  const modo = j.mode || "wander";
  const agachada = modo === "crouch" || modo === "alert" || modo === "pin" || modo === "finish" || modo === "feed";
  const pulando = modo === "pounce";
  const seria = modo === "serious";
  const manca = Boolean(j.fleeing) || (j.hp < j.maxHp * 0.3);

  const targetPull = (modo === "crouch") ? 1 : 0;
  j._crouchPull += (targetPull - j._crouchPull) * Math.min(1, 0.16 * state.dt);

  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, currentR * 0.2, currentR * 1.25, currentR * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pulando) {
    const alt = Math.sin(Math.min(1, j.lp || 0) * Math.PI) * 11;
    ctx.translate(0, -alt * 0.55);
  }
  ctx.rotate(j.angle);

  if (manca && moved > 0.2) {
    ctx.rotate(Math.sin(j._walkDist * 1.2) * 0.04);
  }

  // Rabo
  ctx.save();
  ctx.translate(-currentR * 0.9, 0);
  const tailSwing = Math.sin(now * (agachada ? 0.008 : seria ? 0.006 : 0.003)) * (agachada ? 0.22 : 0.14);
  ctx.rotate(Math.PI / 2 + tailSwing + 0.15);
  ctx.strokeStyle = "#91711a";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(currentR * 0.6, currentR * 0.9, 0, currentR * 1.7);
  ctx.stroke();
  ctx.strokeStyle = "#d3a625";
  ctx.lineWidth = 4;
  ctx.stroke();
  // Anéis escuros ao longo do rabo + ponta escura
  ctx.strokeStyle = "rgba(58, 36, 8, 0.85)";
  ctx.lineWidth = 4;
  ctx.lineCap = "butt";
  for (let k = 1; k <= 4; k++) {
    const t = k * 0.2 + 0.04;
    const qx = 2 * (1 - t) * t * (currentR * 0.6) ;
    const qy = 2 * (1 - t) * t * (currentR * 0.9) + t * t * (currentR * 1.7);
    ctx.beginPath();
    ctx.moveTo(qx - 3, qy - 0.6);
    ctx.lineTo(qx + 3, qy + 0.6);
    ctx.stroke();
  }
  ctx.fillStyle = "#3a2408";
  ctx.beginPath(); ctx.arc(0, currentR * 1.7, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = "round";
  ctx.restore();

  // Orelhas
  [1, -1].forEach(side => {
    ctx.save();
    ctx.scale(1, side);
    const py = currentR * 0.95;
    const px = currentR * 0.35;
    ctx.translate(-px, py);
    ctx.rotate(seria || pulando ? -1.05 : agachada ? -0.9 : -0.5);

    ctx.fillStyle = "#d3a625";
    ctx.strokeStyle = "#91711a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.lineTo(0, -16);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#e8a9a0";
    ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(0, -9); ctx.lineTo(5, 4); ctx.fill();
    ctx.fillStyle = "#5d4037";
    ctx.beginPath(); ctx.moveTo(-3.2, 4); ctx.lineTo(0, -4); ctx.lineTo(3.2, 4); ctx.fill();
    // pintinhas na orelha
    ctx.fillStyle = "rgba(58, 36, 8, 0.8)";
    ctx.beginPath(); ctx.arc(-3, 1, 1.3, 0, Math.PI * 2); ctx.arc(3, 1, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  // Patas
  const drawMaoAtaque = (side) => {
    let ext = Math.sin(j._walkDist + (side > 0 ? 0 : Math.PI)) * (moved > 0.2 ? 4.2 : 0);
    ext -= j._crouchPull * 8.5;
    if (pulando) ext += Math.sin(Math.min(1, j.lp || 0) * Math.PI) * 11;
    if (j.atk > 0 && side === (j.paw || 1)) ext += j.atk * 14;
    if (modo === "pin") ext += 5;
    if (manca && side > 0) ext -= 4;

    const px = currentR * 0.82 + ext;
    const py = side * (currentR * 0.62);

    ctx.fillStyle = "#111";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 8, py + (i * 4));
      ctx.lineTo(px + 23, py + (i * 2.5));
      ctx.lineTo(px + 8, py + (i * 4) + 1);
      ctx.fill();
    }
    ctx.fillStyle = "#d3a625";
    ctx.strokeStyle = "#91711a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // pelo claro no peito da pata + mini rosetas + almofadinhas
    ctx.fillStyle = "rgba(255, 236, 170, 0.38)";
    ctx.beginPath(); ctx.ellipse(px - 2, py - side * 2.5, 6.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(58, 36, 8, 0.75)";
    ctx.beginPath(); ctx.arc(px - 4, py + side * 3, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6d4a1c";
    ctx.beginPath(); ctx.ellipse(px + 6, py, 3.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = -1; i <= 1; i += 2) {
      ctx.beginPath(); ctx.arc(px + 9, py + i * 3.2, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  };
  drawMaoAtaque(1);
  drawMaoAtaque(-1);

  // Corpo principal (gradiente pré-renderizado + contorno vetorial nítido)
  ctx.drawImage(jaguarBodyCanvas, -currentR, -currentR, currentR * 2, currentR * 2);
  ctx.strokeStyle = "#91711a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, currentR, 0, Math.PI * 2);
  ctx.stroke();

  // Coelho na boca quando está levando alimento para a família
  if (j.carryingRabbit) {
    ctx.save();
    ctx.translate(currentR + 4, 0);
    ctx.rotate(Math.PI / 2 + Math.sin(now * 0.012) * 0.08);
    ctx.fillStyle = "#9c7a65";
    ctx.strokeStyle = "#5d4037";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(7, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fafafa";
    ctx.beginPath(); ctx.arc(-9.5, 0, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d9b8a6";
    ctx.beginPath(); ctx.ellipse(5, -5.5, 4.5, 1.8, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(5, 5.5, 4.5, 1.8, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Focinho claro com nariz rosado, boca e bigodes
  ctx.fillStyle = "#f3dd9a";
  ctx.strokeStyle = "#91711a";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(currentR - 4, 0, 9.5, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(58, 36, 8, 0.7)";
  [-1, 1].forEach(s2 => {
    ctx.beginPath(); ctx.arc(currentR - 6, s2 * 4, 0.9, 0, Math.PI * 2); ctx.arc(currentR - 2, s2 * 4.6, 0.9, 0, Math.PI * 2); ctx.fill();
  });
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  [-1, 1].forEach(s2 => {
    ctx.moveTo(currentR + 1, s2 * 3); ctx.lineTo(currentR + 7, s2 * 5.5);
    ctx.moveTo(currentR + 1, s2 * 1.8); ctx.lineTo(currentR + 8, s2 * 2.6);
  });
  ctx.stroke();
  ctx.strokeStyle = "#3a2408";
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(currentR + 1, 0); ctx.lineTo(currentR - 1.5, 0); ctx.stroke();
  ctx.fillStyle = "#c97f86";
  ctx.beginPath();
  ctx.moveTo(currentR + 3.6, 0); ctx.lineTo(currentR + 1, -2.2); ctx.lineTo(currentR + 1, 2.2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5d2d33"; ctx.lineWidth = 1; ctx.stroke();

  const drawFuryEye = (ey) => {
    ctx.save();
    ctx.translate(currentR * 0.4, ey);
    ctx.rotate(ey > 0 ? -0.5 : 0.5);

    ctx.fillStyle = seria ? "#ffe0b2" : (emNamoroJ ? "#ffd6e7" : "#fff");
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, agachada ? 4.2 : 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = seria ? "#d50000" : (emNamoroJ ? "#ff4081" : "#000");
    ctx.beginPath();
    ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(5, -1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawFuryEye(-12);
  drawFuryEye(12);

  ctx.restore();
}

export function desenharLobo(rx, ry, w, now) {
  const alpha = Boolean(w.isAlpha || w.al);
  const corPelo = alpha ? "#607d8b" : "#90a4ae";
  const corClara = alpha ? "#cfd8dc" : "#eceff1";
  const corBorda = "#263238";
  const atacando = w.mode === "chase";

  ctx.save();
  ctx.translate(rx, ry);
  desenharSombraSuave(2, 5, w.r * 2.4, w.r * 1.4, 0.72);

  if (w.hp < w.maxHp) {
    const bw = 38, bh = 5;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-bw / 2, -w.r - 16, bw, bh);
    ctx.fillStyle = atacando ? "#ff5252" : "#2ecc71";
    ctx.fillRect(-bw / 2, -w.r - 16, Math.max(0, (w.hp / w.maxHp) * bw), bh);
  }

  ctx.rotate(w.angle || 0);
  const r = w.r || 19;

  // Cauda felpuda balançando
  const tail = Math.sin(now * (atacando ? 0.015 : 0.006)) * 0.25;
  ctx.save();
  ctx.translate(-r * 0.9, 0);
  ctx.rotate(tail);
  ctx.fillStyle = corPelo;
  ctx.strokeStyle = corBorda;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-9, 0, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = corClara;
  ctx.beginPath(); ctx.ellipse(-15, 0, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Patas dianteiras
  [-1, 1].forEach(side => {
    const ext = (w.atk > 0 && side === (w.paw || 1)) ? w.atk * 10 : 0;
    ctx.fillStyle = corClara; ctx.strokeStyle = corBorda; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(r * 0.72 + ext, side * r * 0.56, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  // Corpo alongado e peludo
  ctx.fillStyle = corPelo; ctx.strokeStyle = corBorda; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(-1, 0, r * 1.12, r * 0.88, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Faixa dorsal do Alfa
  ctx.fillStyle = alpha ? "#455a64" : corClara;
  ctx.beginPath(); ctx.ellipse(-3, 0, r * 0.72, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();

  // Orelhas pontudas
  [-1, 1].forEach(side => {
    ctx.fillStyle = corPelo; ctx.strokeStyle = corBorda; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, side * (r * 0.55));
    ctx.lineTo(-4, side * (r * 1.08));
    ctx.lineTo(8, side * (r * 0.72));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  // Focinho pontudo
  ctx.fillStyle = corClara; ctx.strokeStyle = corBorda; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(r * 0.55, -6.5);
  ctx.lineTo(r + 8, -2.5);
  ctx.lineTo(r + 8, 2.5);
  ctx.lineTo(r * 0.55, 6.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(r + 7, 0, 2.4, 0, Math.PI * 2); ctx.fill();

  // Olhos (amarelos calmos, vermelhos em ataque conjunto)
  ctx.fillStyle = atacando ? "#ff3d00" : "#ffd54f";
  ctx.beginPath();
  ctx.arc(r * 0.48, -5.5, 2.6, 0, Math.PI * 2);
  ctx.arc(r * 0.48, 5.5, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
