// 🎨 Coelhos, pássaros, peixes e abelhas
import { ajustarCor, desenharCoracao, rndSeed, seedEstavel } from './utils.js';
import { bees, birds, ctx, fishes } from '../state.js';
import { desenharSombraSuave } from './sprites.js';

export function desenharCoelho(rx, ry, a, now) {
  const g = a.genes || { b: "#9c7a65", s: "#dfc8b4", pt: 0, f1: 0, f2: 0, ey: "#1c1c1c", sz: 1 };
  const sd = seedEstavel(a);
  ctx.save();
  ctx.translate(rx, ry);

  if (a.hp < a.maxHp) {
    const barW = 30, barH = 5;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-barW / 2, -a.r - 17, barW, barH);
    ctx.fillStyle = "#90ee90";
    ctx.fillRect(-barW / 2, -a.r - 17, (a.hp / a.maxHp) * barW, barH);
  }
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

  const pelo = aleijado ? ajustarCor(g.b, -0.18) : g.b;
  const peloSec = aleijado ? ajustarCor(g.s, -0.15) : g.s;
  const peloClaro = ajustarCor(pelo, 0.18);
  const contorno = ajustarCor(pelo, -0.52);

  // Patinhas dianteiras e traseiras
  const digL = cavando ? Math.sin(t * 22) * 3.8 : 0;
  const digR = cavando ? -Math.sin(t * 22) * 3.8 : 0;
  const step = a.run && !aleijado ? Math.sin(t * 13) * 2.1 : 0;
  ctx.fillStyle = g.pt === 1 ? peloSec : peloClaro;
  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.6;
  [
    { x: 11.5 + step + digL, y: -6.8, r: 3.3 },
    { x: 11.5 - step + digR, y: 6.8, r: 3.3 },
    { x: -8.5 - step * 0.7, y: -11.5, r: 2.9 },
    { x: -8.5 + step * 0.7, y: 11.5, r: 2.9 }
  ].forEach(pt => {
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, pt.r * 1.15, pt.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  });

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

  // Corpo gordinho com recorte para padrões híbridos
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-2, 0, 14.8, 12.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = pelo;
  ctx.fill();
  ctx.clip();

  // Sombra suave inferior e brilho de dorso
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.beginPath(); ctx.ellipse(-2, 4, 15, 11, 0, 0, Math.PI * 2); ctx.fill();

  if (g.pt === 0) {
    ctx.fillStyle = peloClaro;
    ctx.beginPath(); ctx.ellipse(-3, -1, 9.2, 7.6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 1) {
    // Himalaia / Siamês: sela suave e pontas contrastantes
    ctx.fillStyle = peloClaro;
    ctx.beginPath(); ctx.ellipse(-2.5, 0, 9.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 2) {
    // Malhado: manchas orgânicas usando seedEstavel
    ctx.fillStyle = peloSec;
    for (let m = 0; m < 3; m++) {
      const mx = -9 + rndSeed(sd + m * 5 + 1) * 14;
      const my = -8 + rndSeed(sd + m * 5 + 2) * 16;
      const mr = 4.2 + rndSeed(sd + m * 5 + 3) * 4.2;
      ctx.beginPath(); ctx.ellipse(mx, my, mr, mr * 0.78, rndSeed(sd + m) * 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (g.pt === 3) {
    // Faixa dorsal + colarinho estilo Holandês
    ctx.fillStyle = peloSec;
    ctx.fillRect(3, -13, 7, 26);
    ctx.beginPath(); ctx.ellipse(-4, 0, 12, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Salpicado / pintadinho
    ctx.fillStyle = peloSec;
    for (let m = 0; m < 7; m++) {
      const mx = -12 + rndSeed(sd + m * 3 + 1) * 18;
      const my = -9 + rndSeed(sd + m * 3 + 2) * 18;
      ctx.beginPath(); ctx.arc(mx, my, 1.8 + rndSeed(sd + m) * 1.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  ctx.strokeStyle = contorno;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(-2, 0, 14.8, 12.8, 0, 0, Math.PI * 2); ctx.stroke();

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
  ctx.fillStyle = g.pt === 1 ? ajustarCor(peloSec, -0.25) : "#f48fb1";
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
  [-1, 1].forEach(lado => {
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
  });

  if (aleijado) {
    ctx.fillStyle = "#b71c1c";
    ctx.beginPath(); ctx.ellipse(-4, 6.5, 3.8, 2.4, 0.35, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
export function desenharPassaro(rx, ry, b, now) {
  const g = b.genes || { b: b.color || "#ffd54f", s: b.wingColor || "#f5a623", pt: 0, f1: 0, f2: 0, ey: "#111111", sz: 1 };
  const sd = seedEstavel(b);
  const velAsa = g.f1 === 3 ? 0.16 : (b.speed > b.maxSpeed * 1.5 ? 0.042 : 0.022);
  const flap = b.resting ? 0.55 : Math.sin(now * velAsa + (sd % 7));
  const shadowDist = b.resting ? 2.5 : 7;

  ctx.save();
  ctx.translate(rx, ry);

  if (b.hp < b.maxHp) {
    const bw = 24, bh = 4;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(-bw / 2, -b.r - 15, bw, bh);
    ctx.fillStyle = "#2ecc71"; ctx.fillRect(-bw / 2, -b.r - 15, (b.hp / b.maxHp) * bw, bh);
  }
  const emNamoroB = Boolean(b.love) || (b.loveUntil > now);
  if (emNamoroB) desenharCoracao(ctx, 0, -18, now);

  ctx.rotate(b.angle);
  const esc = (b.isBaby ? 0.68 : 1) * (g.sz || 1);
  if (esc !== 1) ctx.scale(esc, esc);

  const r = b.r;
  const corB = b.isBaby ? ajustarCor(g.b, 0.25) : g.b;
  const corS = b.isBaby ? ajustarCor(g.s, 0.2) : g.s;
  const contorno = ajustarCor(corB, -0.55);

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
  [1, -1].forEach(lado => {
    ctx.save();
    ctx.translate(-1, (r - 2) * lado);
    ctx.rotate((Math.PI / 6) * lado + flap * 0.52 * lado);
    ctx.fillStyle = corS;
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, lado * 1.5, r * (b.isBaby ? 0.85 : 1.32), r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = ajustarCor(corS, -0.2);
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, lado * 2, r * 0.72, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Corpo com recorte para padrão de plumagem
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.08, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = corB;
  ctx.fill();
  ctx.clip();

  if (g.pt === 1) {
    ctx.fillStyle = corS;
    ctx.beginPath(); ctx.ellipse(r * 0.45, 0, r * 0.65, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 2) {
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath(); ctx.ellipse(r * 0.65, 0, r * 0.45, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
  } else if (g.pt === 3) {
    ctx.fillStyle = corS;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(-r * 0.35 + (k % 2) * 4, (k < 2 ? -3 : 3), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.2, r * 0.6, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.strokeStyle = contorno;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.08, r * 0.92, 0, 0, Math.PI * 2); ctx.stroke();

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

  // Bico (f1: 0/1 curto, 2 tucano grande colorido, 3 beija-flor fino longo)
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

  if (f.hp !== undefined && f.maxHp && f.hp < f.maxHp) {
    const bw = 28, bh = 4;
    const yb = -(f.r || 13) - 14;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-bw / 2, yb, bw, bh);
    ctx.fillStyle = f.aggro ? "#e74c3c" : "#2ecc71";
    ctx.fillRect(-bw / 2, yb, Math.max(0, (f.hp / f.maxHp) * bw), bh);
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
  const corEscura = "#102027";
  ctx.strokeStyle = corEscura;
  ctx.lineWidth = 2.0;
  ctx.lineJoin = "round";

  const lenX = forma === 1 ? 20 : forma === 3 ? 22 : forma === 4 ? 10 : forma === 2 ? 15.5 : 14;
  const lenY = forma === 1 ? 6.2 : forma === 3 ? 13.5 : forma === 4 ? 5.8 : forma === 2 ? 13.8 : 10;

  // Nadadeiras peitorais
  ctx.fillStyle = cauda === 2 ? corS : ajustarCor(corB, 0.15);
  [1, -1].forEach(lado => {
    ctx.beginPath();
    if (cauda === 2) {
      ctx.moveTo(2, lado * (lenY * 0.72));
      ctx.quadraticCurveTo(-8, lado * (lenY + 9), -13, lado * (lenY * 0.65));
      ctx.closePath();
    } else {
      ctx.ellipse(-lenX * 0.12, lado * (lenY + 1.2), lenX * 0.36, 3.2, lado * 0.42, 0, Math.PI * 2);
    }
    ctx.fill(); ctx.stroke();
  });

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

  // Corpo recortado para os padrões híbridos
  const tracarCorpo = () => {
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
  };

  ctx.save();
  tracarCorpo();
  ctx.fillStyle = corB;
  ctx.fill();
  ctx.clip();

  // Padrões de escama (pt 0..4)
  if (g.pt === 1) {
    // Listras verticais (Palhaço / Tucunaré / Peixe-Anjo)
    ctx.fillStyle = corS;
    ctx.fillRect(-lenX * 0.42, -lenY, 3.2, lenY * 2);
    ctx.fillRect(lenX * 0.08, -lenY, 3.4, lenY * 2);
    if (forma === 3) ctx.fillRect(-lenX * 0.18, -lenY, 2.5, lenY * 2);
  } else if (g.pt === 2) {
    // Manchas assimétricas estilo Carpa Koi
    ctx.fillStyle = corS;
    for (let m = 0; m < 3; m++) {
      const mx = -lenX * 0.5 + rndSeed(sd + m * 7) * lenX;
      const my = (rndSeed(sd + m * 7 + 1) - 0.5) * lenY * 1.1;
      const mr = 3.5 + rndSeed(sd + m * 7 + 2) * 3.5;
      ctx.beginPath(); ctx.ellipse(mx, my, mr * 1.2, mr * 0.85, rndSeed(sd + m) * 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (g.pt === 3) {
    // Faixa neon lateral brilhante
    ctx.fillStyle = corS;
    ctx.fillRect(-lenX, -2.1, lenX * 1.8, 4.2);
  } else if (g.pt === 4) {
    // Pintas/escamas brilhantes
    ctx.fillStyle = corS;
    for (let m = 0; m < 6; m++) {
      const mx = -lenX * 0.55 + (m % 3) * (lenX * 0.35);
      const my = (m < 3 ? -1 : 1) * (lenY * 0.35);
      ctx.beginPath(); ctx.arc(mx, my, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Brilho suave de água no dorso
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath(); ctx.ellipse(1, -lenY * 0.28, lenX * 0.65, lenY * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  tracarCorpo();
  ctx.stroke();

  // Barbatana dorsal de cima
  ctx.fillStyle = ajustarCor(corB, -0.14);
  ctx.beginPath();
  ctx.ellipse(-lenX * 0.15, 0, lenX * 0.42, lenY * 0.25, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Bigodinhos se for Carpa (forma 2 + padrão Koi 2)
  if (forma === 2 && g.pt === 2) {
    ctx.strokeStyle = corS;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(lenX - 1, -2); ctx.quadraticCurveTo(lenX + 4, -5, lenX + 5, -6);
    ctx.moveTo(lenX - 1, 2); ctx.quadraticCurveTo(lenX + 4, 5, lenX + 5, 6);
    ctx.stroke();
  }
  // Dentinhos afiados se for peixe predador (Piranha / Traíra)
  if (f.aggro || g.ag) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#102027";
    ctx.lineWidth = 0.8;
    for (let t = -1; t <= 1; t += 2) {
      ctx.beginPath();
      ctx.moveTo(lenX - 3, t * 2.5);
      ctx.lineTo(lenX + 3.2, t * 1.4);
      ctx.lineTo(lenX - 1.5, t * 0.4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }
  // Olhos
  const ex = lenX * 0.56;
  const ey = Math.max(2.4, lenY * 0.42);
  const er = forma === 1 ? 2.4 : forma === 4 ? 2.5 : 3.5;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(ex, -ey, er, 0, Math.PI * 2); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = emNamoroF ? "#ff4d94" : (g.ey || "#000000");
  ctx.beginPath(); ctx.arc(ex + 1, -ey, er * 0.52, 0, Math.PI * 2); ctx.arc(ex + 1, ey, er * 0.52, 0, Math.PI * 2); ctx.fill();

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
    // sombrinha no chão (a abelha "flutua" acima dele)
    desenharSombraSuave(bx + 2, by + 11, 14, 6, 0.5);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(bee.angle || 0);
    // Asas translúcidas com nervura e brilho azulado (batem rápido)
    ctx.fillStyle = "rgba(225, 245, 255, 0.62)";
    ctx.strokeStyle = "rgba(120, 170, 200, 0.55)";
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(-1, -5 + flap * 2.4, 5.4, 2.7, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-1, 5 - flap * 2.4, 5.4, 2.7, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-2.6, -3.8 + flap * 1.6, 3.4, 1.6, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2.6, 3.8 - flap * 1.6, 3.4, 1.6, 0.3, 0, Math.PI * 2); ctx.fill();
    // Ferrão
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.moveTo(-6.5, 0); ctx.lineTo(-10, -1.2); ctx.lineTo(-10, 1.2); ctx.closePath(); ctx.fill();
    // Abdômen (listrado) + tórax peludo + cabeça
    ctx.fillStyle = "#ffca28"; ctx.strokeStyle = "#212121"; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(-1.6, 0, 4.9, 3.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(-1.6, 0, 4.9, 3.7, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = "#212121";
    ctx.fillRect(-5, -4, 1.7, 8); ctx.fillRect(-2.3, -4, 1.7, 8);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath(); ctx.ellipse(-2, -1.6, 3.8, 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#8d6e3c";
    ctx.beginPath(); ctx.arc(2.9, 0, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath(); ctx.arc(5.6, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(6.2, -1.1, 0.6, 0, Math.PI * 2); ctx.arc(6.2, 1.1, 0.6, 0, Math.PI * 2); ctx.fill();
    // Antenas
    ctx.strokeStyle = "#212121"; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(6.6, -0.8); ctx.quadraticCurveTo(9, -2.6, 10, -3.6);
    ctx.moveTo(6.6, 0.8); ctx.quadraticCurveTo(9, 2.6, 10, 3.6);
    ctx.stroke();
    if (bee.pollen) {
      ctx.fillStyle = "#ffeb3b";
      ctx.beginPath(); ctx.arc(0.5, -3.8, 1.9, 0, Math.PI * 2); ctx.arc(0.5, 3.8, 1.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
