// 🎨 Onças e lobos
import { ctx, state } from '../state.js';
import { ajustarCor, desenharBarraVida, desenharCoracao, rndSeed, seedEstavel } from './utils.js';
import { desenharSombraSuave } from './sprites.js';

// Cache LRU de corpos de onça pré-renderizados por genética (mantém 60 FPS na Raspberry Pi 3)
const _jaguarBodyCache = new Map();
function obterCorpoOnca(g) {
  const b = g?.b || "#d3a625";
  const s = g?.s || "#3a2408";
  const pt = g?.pt ?? 0;
  const key = `${b}|${s}|${pt}`;
  const cached = _jaguarBodyCache.get(key);
  if (cached) return cached;

  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const jCtx = cv.getContext('2d');
  const r = 64;
  const grad = jCtx.createRadialGradient(64 - r * 0.2, 64 - r * 0.2, r * 0.1, 64, 64, r);
  grad.addColorStop(0, ajustarCor(b, 0.16));
  grad.addColorStop(1, b);
  jCtx.fillStyle = grad;
  jCtx.beginPath(); jCtx.arc(64, 64, r, 0, Math.PI * 2); jCtx.fill();

  jCtx.save();
  jCtx.beginPath(); jCtx.arc(64, 64, r - 1, 0, Math.PI * 2); jCtx.clip();

  const gLado = jCtx.createLinearGradient(0, 0, 0, 128);
  const corFlanco = pt === 2 ? s : ajustarCor(b, 0.45);
  gLado.addColorStop(0, corFlanco);
  gLado.addColorStop(0.28, "rgba(255,255,255,0)");
  gLado.addColorStop(0.72, "rgba(255,255,255,0)");
  gLado.addColorStop(1, corFlanco);
  jCtx.globalAlpha = pt === 2 ? 0.45 : 0.28;
  jCtx.fillStyle = gLado;
  jCtx.fillRect(0, 0, 128, 128);
  jCtx.globalAlpha = 1;

  const gDorso = jCtx.createLinearGradient(0, 44, 0, 84);
  gDorso.addColorStop(0, "rgba(0,0,0,0)");
  gDorso.addColorStop(0.5, pt === 1 ? "rgba(0,0,0,0.42)" : "rgba(60,35,8,0.26)");
  gDorso.addColorStop(1, "rgba(0,0,0,0)");
  jCtx.fillStyle = gDorso;
  jCtx.fillRect(10, 44, 108, 40);

  if (pt !== 2) {
    // Rosetas (0, 3, 5) / Rosetas fantasmas melânicas (1) / Listras-rosetas (4, 6, 7)
    const rnd = (sd) => { const v = Math.sin(sd * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const rosetas = [];
    for (let i = 0; i < 24; i++) {
      const ang = rnd(i * 3 + 1 + pt * 13) * Math.PI * 2;
      const dist = Math.sqrt(rnd(i * 3 + 2 + pt * 13)) * (r - 10);
      const x = 64 + Math.cos(ang) * dist;
      const y = 64 + Math.sin(ang) * dist;
      if (Math.hypot(x - 64, y - 64) > r - 6) continue;
      if (rosetas.some(o => Math.hypot(o.x - x, o.y - y) < 20)) continue;
      rosetas.push({ x, y, s: 5.2 + rnd(i * 3 + 3) * 4.6, a: rnd(i * 7) * Math.PI * 2 });
    }
    const alfaRoseta = pt === 1 ? 0.45 : 0.85;
    rosetas.forEach((o, i) => {
      jCtx.globalAlpha = alfaRoseta;
      jCtx.fillStyle = s;
      jCtx.beginPath();
      if (pt === 4 || pt === 6) {
        jCtx.ellipse(o.x, o.y, o.s * 1.4, o.s * 0.55, 1.1, 0, Math.PI * 2);
      } else {
        for (let k = 0; k < 7; k++) {
          const a = o.a + (Math.PI * 2 / 7) * k;
          const rr = o.s * (0.86 + rnd(i * 11 + k) * 0.34);
          const px = o.x + Math.cos(a) * rr;
          const py = o.y + Math.sin(a) * rr * 0.86;
          if (k === 0) jCtx.moveTo(px, py); else jCtx.lineTo(px, py);
        }
        jCtx.closePath();
      }
      jCtx.fill();
      if (pt !== 4 && pt !== 6) {
        jCtx.globalAlpha = 1;
        jCtx.fillStyle = ajustarCor(b, 0.08);
        jCtx.beginPath();
        jCtx.ellipse(o.x, o.y, o.s * 0.50, o.s * 0.40, o.a, 0, Math.PI * 2);
        jCtx.fill();
        if (i % 2 === 0) {
          jCtx.globalAlpha = alfaRoseta;
          jCtx.fillStyle = s;
          jCtx.beginPath(); jCtx.arc(o.x, o.y, o.s * 0.2, 0, Math.PI * 2); jCtx.fill();
        }
      }
    });
    jCtx.globalAlpha = 1;
  }

  const gVol = jCtx.createRadialGradient(64 - 20, 64 - 24, 4, 64, 64, r);
  gVol.addColorStop(0, "rgba(255,255,255,0.20)");
  gVol.addColorStop(0.55, "rgba(255,255,255,0)");
  gVol.addColorStop(1, "rgba(0,0,0,0.28)");
  jCtx.fillStyle = gVol;
  jCtx.fillRect(0, 0, 128, 128);
  jCtx.restore();

  if (_jaguarBodyCache.size >= 48) _jaguarBodyCache.delete(_jaguarBodyCache.keys().next().value);
  _jaguarBodyCache.set(key, cv);
  return cv;
}

function desenharPataOnca(side, j, currentR, moved, pulando, manca, modo, corPelo = "#d3a625", corBorda = "#91711a") {
  let ext = Math.sin(j._walkDist + (side > 0 ? 0 : Math.PI)) * (moved > 0.2 ? 4.2 : 0);
  ext -= j._crouchPull * 8.5;
  if (pulando) ext += Math.sin(Math.min(1, j.lp || 0) * Math.PI) * 11;
  if (j.atk > 0 && side === (j.paw || 1)) ext += j.atk * 14;
  if (modo === "pin") ext += 5;
  if (manca && side > 0) ext -= 4;

  const px = currentR * 0.82 + ext;
  const py = side * (currentR * 0.62);
  const garrasLen = j.isSabertooth ? 30 : 23;

  ctx.fillStyle = j.isSabertooth ? "#e8e3d5" : "#111";
  ctx.beginPath();
  const garraW = j.isSabertooth ? 1.8 : 1;
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(px + 8, py + (i * 4));
    ctx.lineTo(px + garrasLen, py + (i * 2.7));
    ctx.lineTo(px + 8, py + (i * 4) + garraW);
    ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = corPelo;
  ctx.strokeStyle = corBorda;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 236, 170, 0.38)";
  ctx.beginPath(); ctx.ellipse(px - 2, py - side * 2.5, 6.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(58, 36, 8, 0.75)";
  ctx.beginPath(); ctx.arc(px - 4, py + side * 3, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6d4a1c";
  ctx.beginPath();
  ctx.ellipse(px + 6, py, 3.2, 3.6, 0, 0, Math.PI * 2);
  ctx.moveTo(px + 10.5, py - 3.2); ctx.arc(px + 9, py - 3.2, 1.5, 0, Math.PI * 2);
  ctx.moveTo(px + 10.5, py + 3.2); ctx.arc(px + 9, py + 3.2, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function desenharOlhoOnca(ey, currentR, seria, emNamoroJ, agachada, corOlho = "#000", saber = false, furiosa = false) {
  ctx.save();
  ctx.translate(currentR * 0.4, ey);
  ctx.rotate(ey > 0 ? (saber ? -0.78 : -0.5) : (saber ? 0.78 : 0.5));

  if (furiosa) {
    ctx.fillStyle = "rgba(255, 23, 68, 0.45)";
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = furiosa ? "#ff8a80" : (seria ? "#ffe0b2" : (emNamoroJ ? "#ffd6e7" : (saber ? "#fff3e0" : "#fff")));
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, (agachada || saber || furiosa) ? 4.2 : 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = (seria || saber || furiosa) ? "#ff1744" : (emNamoroJ ? "#ff4081" : corOlho);
  ctx.beginPath();
  if (saber) ctx.ellipse(4, 0, 3.2, 4.8, 0, 0, Math.PI * 2);
  else ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  if (saber) {
    // Sobrancelha franzida feroz
    ctx.strokeStyle = "#1c1008";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-7, ey > 0 ? -5.5 : 5.5);
    ctx.lineTo(8, ey > 0 ? -1.5 : 1.5);
    ctx.stroke();
  }

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(5, -1.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function desenharOnca(rx, ry, j, now) {
  const miniBoss = Boolean(j.isBlackMiniBoss || j.mb);
  const ultra = Boolean(j.ultraFurious || j.uf);
  const furiosa = ultra || Boolean(j.furious || j.fr);
  const g = j.genes;
  const corB = miniBoss ? "#1b1d24" : (g?.b || "#d3a625");
  const corS = miniBoss ? "#5e1922" : (g?.s || "#3a2408");
  const ptEf = miniBoss ? 1 : (g?.pt ?? 0);
  if (!j._corCache || j._corCache.b !== corB || j._corCache.s !== corS || j._corCache.pt !== ptEf) {
    const gEf = miniBoss ? { b: corB, s: corS, pt: 1 } : g;
    j._corCache = {
      b: corB, s: corS, pt: ptEf,
      borda: miniBoss ? "#090a0d" : ajustarCor(corB, -0.45),
      focinho: ptEf === 1 ? ajustarCor(corB, 0.14) : ajustarCor(corB, 0.48),
      corpo: obterCorpoOnca(gEf)
    };
  }
  const jc = j._corCache;

  ctx.save();
  ctx.translate(rx, ry);
  if (j.inBush) ctx.globalAlpha *= 0.45;

  desenharBarraVida(ctx, -j.r - 20, 50, 7, j.hp, j.maxHp, "#2ecc71");
  const emNamoroJ = Boolean(j.love) || (j.loveUntil > now);
  if (emNamoroJ) desenharCoracao(ctx, 0, -j.r - 18, now);
  if (j.isBaby) ctx.scale(0.64, 0.64);

  const breath = Math.sin(now * 0.004) * 1.0;
  const currentR = (j.isBaby ? 25 : j.r) + breath;

  if (j._prevX === undefined) { j._prevX = j.x; j._prevY = j.y; j._walkDist = 0; j._crouchPull = 0; }
  const mdx = j.x - j._prevX, mdy = j.y - j._prevY;
  const moved = (mdx || mdy) ? Math.hypot(mdx, mdy) : 0;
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

  if (miniBoss) {
    ctx.strokeStyle = "rgba(183, 28, 28, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, currentR + 7, 0, Math.PI * 2); ctx.stroke();
  }
  if (furiosa) {
    const velF = ultra ? 0.028 : 0.015;
    const aF = (ultra ? 0.45 : 0.28) + 0.22 * Math.sin(now * velF);
    ctx.strokeStyle = `rgba(255, 23, 68, ${aF.toFixed(2)})`;
    ctx.lineWidth = ultra ? 5 : 4;
    ctx.beginPath(); ctx.arc(0, 0, currentR + (ultra ? 12 : 10), 0, Math.PI * 2); ctx.stroke();
    if (ultra) {
      ctx.strokeStyle = `rgba(255, 145, 0, ${(aF * 0.75).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, currentR + 16, 0, Math.PI * 2); ctx.stroke();
    }
  }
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

  // Rabo (Dente-de-Sabre tem cauda curta e grossa típica de Smilodon)
  const compRabo = j.isSabertooth ? 0.92 : 1.7;
  ctx.save();
  ctx.translate(-currentR * 0.9, 0);
  const tailSwing = Math.sin(now * (agachada ? 0.008 : seria ? 0.006 : 0.003)) * (agachada ? 0.22 : 0.14);
  ctx.rotate(Math.PI / 2 + tailSwing + 0.15);
  ctx.strokeStyle = jc.borda;
  ctx.lineWidth = j.isSabertooth ? 7.5 : 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(currentR * 0.35, currentR * (compRabo * 0.55), 0, currentR * compRabo);
  ctx.stroke();
  ctx.strokeStyle = corB;
  ctx.lineWidth = j.isSabertooth ? 5.2 : 4;
  ctx.stroke();
  if (!j.isSabertooth && g?.pt !== 2) {
    ctx.strokeStyle = corS;
    ctx.lineWidth = 4;
    ctx.lineCap = "butt";
    for (let k = 1; k <= 4; k++) {
      const t = k * 0.2 + 0.04;
      const qx = 2 * (1 - t) * t * (currentR * 0.35);
      const qy = 2 * (1 - t) * t * (currentR * 0.55 * compRabo) + t * t * (currentR * compRabo);
      ctx.beginPath();
      ctx.moveTo(qx - 3, qy - 0.6);
      ctx.lineTo(qx + 3, qy + 0.6);
      ctx.stroke();
    }
  }
  ctx.fillStyle = corS;
  ctx.beginPath(); ctx.arc(0, currentR * compRabo, j.isSabertooth ? 4.2 : 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = "round";
  ctx.restore();

  // Orelhas
  for (let side = -1; side <= 1; side += 2) {
    ctx.save();
    ctx.scale(1, side);
    const py = currentR * 0.95;
    const px = currentR * 0.35;
    ctx.translate(-px, py);
    ctx.rotate(seria || pulando ? -1.05 : agachada ? -0.9 : -0.5);

    ctx.fillStyle = corB;
    ctx.strokeStyle = jc.borda;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.lineTo(0, g?.f1 === 1 ? -19 : -16);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#e8a9a0";
    ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(0, -9); ctx.lineTo(5, 4); ctx.fill();
    ctx.fillStyle = corS;
    ctx.beginPath(); ctx.moveTo(-3.2, 4); ctx.lineTo(0, -4); ctx.lineTo(3.2, 4); ctx.fill();
    ctx.restore();
  }

  // Patas
  desenharPataOnca(1, j, currentR, moved, pulando, manca, modo, corB, jc.borda);
  desenharPataOnca(-1, j, currentR, moved, pulando, manca, modo, corB, jc.borda);

  // Corpo principal (sprite pré-renderizado pela genética)
  ctx.drawImage(jc.corpo, -currentR, -currentR, currentR * 2, currentR * 2);
  ctx.strokeStyle = furiosa ? "#ff1744" : jc.borda;
  ctx.lineWidth = furiosa ? 3.4 : 3;
  ctx.beginPath();
  ctx.arc(0, 0, currentR, 0, Math.PI * 2);
  ctx.stroke();

  if (furiosa) {
    // Pelos dorsais eriçados na fúria (1 único fill)
    ctx.fillStyle = miniBoss ? "#880e4f" : "#3a1414";
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const x = currentR * (0.15 - k * 0.28);
      ctx.moveTo(x + 5, -currentR * 0.16);
      ctx.lineTo(x - 10, 0);
      ctx.lineTo(x + 5, currentR * 0.16);
      ctx.closePath();
    }
    ctx.fill();
  }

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
  ctx.fillStyle = jc.focinho;
  ctx.strokeStyle = jc.borda;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(currentR - 4, 0, 9.5, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(58, 36, 8, 0.7)";
  for (let s2 = -1; s2 <= 1; s2 += 2) {
    ctx.beginPath(); ctx.arc(currentR - 6, s2 * 4, 0.9, 0, Math.PI * 2); ctx.arc(currentR - 2, s2 * 4.6, 0.9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let s2 = -1; s2 <= 1; s2 += 2) {
    ctx.moveTo(currentR + 1, s2 * 3); ctx.lineTo(currentR + 7, s2 * 5.5);
    ctx.moveTo(currentR + 1, s2 * 1.8); ctx.lineTo(currentR + 8, s2 * 2.6);
  }
  ctx.stroke();
  ctx.strokeStyle = "#3a2408";
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(currentR + 1, 0); ctx.lineTo(currentR - 1.5, 0); ctx.stroke();
  ctx.fillStyle = "#c97f86";
  ctx.beginPath();
  ctx.moveTo(currentR + 3.6, 0); ctx.lineTo(currentR + 1, -2.2); ctx.lineTo(currentR + 1, 2.2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5d2d33"; ctx.lineWidth = 1; ctx.stroke();

  if (j.isSabertooth) {
    // Duas presas grandes e curvas de Dente-de-Sabre
    ctx.fillStyle = "#fff9e6";
    ctx.strokeStyle = "#5d4037";
    ctx.lineWidth = 1.4;
    for (let sdS = -1; sdS <= 1; sdS += 2) {
      ctx.beginPath();
      ctx.moveTo(currentR - 1, sdS * 5.2);
      ctx.quadraticCurveTo(currentR + 11, sdS * 7.8, currentR + 15, sdS * 3.2);
      ctx.quadraticCurveTo(currentR + 8, sdS * 3.6, currentR - 1, sdS * 2.2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }

  if (j.isSabertooth) {
    // Juba/ombros peludos no pescoço do Dente-de-Sabre
    ctx.fillStyle = ajustarCor(corB, -0.14);
    ctx.strokeStyle = jc.borda;
    ctx.lineWidth = 1.8;
    for (let sJ = -1; sJ <= 1; sJ += 2) {
      ctx.beginPath();
      ctx.ellipse(currentR * 0.16, sJ * currentR * 0.72, currentR * 0.42, currentR * 0.26, sJ * 0.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
  }

  desenharOlhoOnca(-12, currentR, seria, emNamoroJ, agachada, miniBoss ? "#ffb300" : (g?.ey || "#000"), Boolean(j.isSabertooth), furiosa);
  desenharOlhoOnca(12, currentR, seria, emNamoroJ, agachada, miniBoss ? "#ffb300" : (g?.ey || "#000"), Boolean(j.isSabertooth), furiosa);

  if (j._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.40)";
    ctx.beginPath(); ctx.arc(0, 0, currentR, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

export function desenharLobo(rx, ry, w, now) {
  const r = w.r || 19;
  const g = w.genes;
  const sd = seedEstavel(w);
  // o fallback pelo raio cobre o multiplayer enquanto isPup não vem no snapshot
  const filhote = Boolean(w.isPup) || r <= 12;
  const alpha = !filhote && Boolean(w.isAlpha || w.al);
  const baseB = g?.b || (alpha ? "#607d8b" : (filhote ? "#b0bec5" : "#90a4ae"));
  const baseS = g?.s || (alpha ? "#cfd8dc" : "#eceff1");
  if (!w._corCache || w._corCache.b !== baseB || w._corCache.s !== baseS || w._corCache.al !== alpha) {
    const pelo = alpha ? ajustarCor(baseB, -0.10) : (filhote ? ajustarCor(baseB, 0.16) : baseB);
    w._corCache = {
      b: baseB, s: baseS, al: alpha,
      corPelo: pelo,
      corClara: baseS,
      corEscura: ajustarCor(pelo, -0.26),
      corBorda: ajustarCor(pelo, -0.58)
    };
  }
  const { corPelo, corClara, corEscura, corBorda } = w._corCache;

  const fase = w.lungeFase || null; // "preparo" | "bote" | "recuo"
  const fugindo = w.mode === "flee";
  const medo = Boolean(w.medo);
  const atacando = Boolean(fase) || w.mode === "stalk_howl" || w.mode === "encircle" || w.mode === "lunge" || w.mode === "chase";

  // suaviza as poses (a IA liga e desliga esses valores de um frame para o outro)
  const k = Math.min(1, 0.2 * (state.dt || 1));
  w._agachar = (w._agachar || 0) + ((fase === "preparo" ? 1 : (w.crouch || 0)) - (w._agachar || 0)) * k;
  w._uivo = (w._uivo || 0) + ((w.howl || 0) - (w._uivo || 0)) * k;
  const ag = w._agachar, uivo = w._uivo;
  const bote = fase === "bote" ? 1 : 0;
  const orelhasBaixas = medo || fugindo || fase === "preparo" || bote;

  ctx.save();
  ctx.translate(rx, ry);
  desenharSombraSuave(2, 5, r * (2.4 + bote * 0.8), r * 1.4, 0.72);

  desenharBarraVida(ctx, -r - 16, filhote ? 24 : 38, 5, w.hp, w.maxHp, atacando ? "#ff5252" : "#2ecc71");
  if (w.love || w.loveUntil > now) desenharCoracao(ctx, 0, -r - 22, now);

  ctx.rotate(w.angle || 0);
  if (fase === "preparo") ctx.translate(Math.sin(now * 0.07) * 1.2, 0); // tremendo antes do salto

  // Aviso do bote: arco vermelho piscando, a janela para o jogador reagir
  if (fase === "preparo") {
    ctx.strokeStyle = Math.floor(now / 80) % 2 ? "#ff1744" : "#ffab91";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 0; i < 2; i++) {
      ctx.beginPath(); ctx.arc(0, 0, r + 15 + i * 9, -0.45 + i * 0.1, 0.45 - i * 0.1); ctx.stroke();
    }
  }
  // Rastro de velocidade no salto
  if (bote) {
    ctx.strokeStyle = "rgba(236, 239, 241, 0.7)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(-r * 1.6, i * r * 0.55); ctx.lineTo(-r * (2.7 - Math.abs(i) * 0.5), i * r * 0.55); ctx.stroke();
    }
  }

  // Cauda: abana na ronda, fica reta no ataque e encolhe na fuga
  const tail = Math.sin(now * (atacando ? 0.015 : (filhote ? 0.012 : 0.006))) * (ag > 0.5 || bote ? 0.08 : 0.25);
  const comp = fugindo || medo ? 0.55 : 1;
  ctx.save();
  ctx.translate(-r * (0.9 + bote * 0.25), 0);
  ctx.rotate(tail + (fugindo ? 0.5 : 0));
  ctx.scale(r / 19, r / 19);
  ctx.fillStyle = corPelo;
  ctx.strokeStyle = corBorda;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-9 * comp, 0, 11 * comp, medo ? 6.5 : 4.5, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = corClara;
  ctx.beginPath(); ctx.ellipse(-15 * comp, 0, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Patas (abrem ao agachar, esticam no salto) em 1 único path
  ctx.fillStyle = corClara; ctx.strokeStyle = corBorda; ctx.lineWidth = 1.6;
  const rPataF = r * 0.29, rPataT = r * 0.27;
  const xPataT = -r * (0.55 + bote * 0.55), yPataT = r * (0.72 + ag * 0.16);
  const xPataFBase = r * (0.72 + bote * 0.55), yPataF = r * (0.56 + ag * 0.22);
  ctx.beginPath();
  for (let side = -1; side <= 1; side += 2) {
    const xf = xPataFBase + ((w.atk > 0 && side === (w.paw || 1)) ? w.atk * 10 : 0);
    const yf = side * yPataF, yt = side * yPataT;
    ctx.moveTo(xf + rPataF, yf); ctx.arc(xf, yf, rPataF, 0, Math.PI * 2);
    ctx.moveTo(xPataT + rPataT, yt); ctx.arc(xPataT, yt, rPataT, 0, Math.PI * 2);
  }
  ctx.fill(); ctx.stroke();

  // Corpo alongado e peludo
  const sx = 1 + bote * 0.28 - ag * 0.04 - uivo * 0.08;
  const sy = 1 - bote * 0.2 + ag * 0.1;
  ctx.fillStyle = corPelo; ctx.strokeStyle = corBorda; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(-1, 0, r * 1.12 * sx, r * 0.88 * sy, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Gola peitoral discreta (da mais volume na silhueta sem custo extra)
  if (!filhote) {
    ctx.fillStyle = corClara;
    ctx.beginPath();
    ctx.ellipse(r * 0.42, 0, r * 0.40 * sx, r * 0.62 * sy, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faixa dorsal + manchas/padrão genético da pelagem
  ctx.fillStyle = (alpha || g?.pt === 2 || g?.pt === 3) ? corEscura : corClara;
  ctx.beginPath(); ctx.ellipse(-3, 0, r * 0.72 * sx, r * 0.42 * sy, 0, 0, Math.PI * 2); ctx.fill();
  if (g?.pt === 4 || g?.pt === 5 || g?.pt === 6) {
    ctx.fillStyle = corClara;
    for (let m = 0; m < 3; m++) {
      const mx = (-0.5 + rndSeed(sd + m * 5)) * r * 0.9;
      const my = (rndSeed(sd + m * 5 + 1) - 0.5) * r * 0.85;
      ctx.beginPath(); ctx.ellipse(mx, my, r * 0.24, r * 0.16, rndSeed(sd + m) * 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Juba do Alfa; todos arrepiam o dorso quando têm medo do fogo (1 único fill)
  if (alpha || medo) {
    ctx.fillStyle = medo ? corBorda : corEscura;
    const h = r * (medo ? 0.38 : 0.26);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const x = r * (0.3 - i * 0.28);
      ctx.moveTo(x + r * 0.12, -r * 0.13);
      ctx.lineTo(x - h, 0);
      ctx.lineTo(x + r * 0.12, r * 0.13);
      ctx.closePath();
    }
    ctx.fill();
  }

  // Cabeça (no uivo ela ergue: recua e o focinho aponta para o céu)
  const cab = filhote ? 1.18 : 1;
  ctx.save();
  ctx.translate(r * (bote * 0.3 + ag * 0.08 - uivo * 0.22 - (medo ? 0.15 : 0)), 0);
  ctx.scale(cab, cab);

  // Orelhas
  for (let side = -1; side <= 1; side += 2) {
    const px = orelhasBaixas ? -r * 0.55 : -4;
    const py = r * (orelhasBaixas ? 0.82 : 1.08);
    ctx.fillStyle = corPelo; ctx.strokeStyle = corBorda; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, side * r * 0.55);
    ctx.lineTo(px, side * py);
    ctx.lineTo(8, side * r * 0.72);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  ctx.fillStyle = corPelo; ctx.strokeStyle = corBorda; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(r * 0.48, 0, r * 0.52, r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Focinho (mandíbula aberta ao rosnar, saltar ou morder)
  const boca = bote || medo || fase === "preparo" || w.atk > 0.3;
  const ponta = r + (filhote ? 3 : 8) - uivo * r * 0.25;
  if (boca) {
    ctx.fillStyle = "#7f1d1d"; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.7, -r * 0.34); ctx.lineTo(ponta + 1, -r * 0.3);
    ctx.lineTo(ponta + 1, r * 0.3); ctx.lineTo(r * 0.7, r * 0.34);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let side = -1; side <= 1; side += 2) {
      ctx.moveTo(ponta - 5, side * r * 0.3); ctx.lineTo(ponta + 2, side * r * 0.24); ctx.lineTo(ponta - 1, side * r * 0.08);
      ctx.closePath();
    }
    ctx.fill();
  }
  const meia = boca ? 0.6 : 1;
  ctx.fillStyle = corClara; ctx.strokeStyle = corBorda; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(r * 0.55, -6.5 * r / 19);
  ctx.lineTo(ponta, -2.5 * meia);
  ctx.lineTo(ponta, 2.5 * meia);
  ctx.lineTo(r * 0.55, 6.5 * r / 19);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(ponta - 1, 0, filhote ? 1.8 : 2.4 + uivo, 0, Math.PI * 2); ctx.fill();

  // Língua de fora: recuando do bote (vulnerável) ou filhote brincando
  if (fase === "recuo" || (filhote && ag < 0.3)) {
    ctx.fillStyle = "#f06292";
    ctx.beginPath(); ctx.ellipse(ponta, r * 0.2 + Math.sin(now * 0.02), r * 0.17, r * 0.1, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  // Olhos (cor genética calmos, vermelhos em ataque, fechados no uivo)
  const ox = r * 0.55, oy = r * 0.29;
  if (uivo > 0.5) {
    ctx.strokeStyle = corBorda; ctx.lineWidth = 1.6; ctx.lineCap = "round";
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath(); ctx.moveTo(ox - 2.5, side * (oy + 1)); ctx.lineTo(ox + 2.5, side * (oy - 1)); ctx.stroke();
    }
  } else {
    ctx.fillStyle = atacando && !filhote ? "#ff3d00" : (g?.ey || "#ffd54f");
    ctx.beginPath();
    const re = filhote ? 2.1 : 2.6;
    ctx.moveTo(ox + re, -oy); ctx.arc(ox, -oy, re, 0, Math.PI * 2);
    ctx.moveTo(ox + re, oy); ctx.arc(ox, oy, re, 0, Math.PI * 2);
    ctx.fill();
  }

  const nivelCic = g?.sc || 0;
  const honrado = Boolean(g?.hn);
  if (honrado) {
    ctx.fillStyle = "#eceff1";
    ctx.beginPath();
    ctx.ellipse(r * 0.36, 0, r * 0.18, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cicatrizes do Alfa ou do Lobo Sobrevivente Solitario
  if (alpha || nivelCic >= 1) {
    ctx.strokeStyle = nivelCic >= 2 ? "#ef9a9a" : "#ffcdd2";
    ctx.lineWidth = nivelCic >= 2 ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.3, -r * 0.45); ctx.lineTo(r * 0.75, -r * 0.14);
    if (nivelCic >= 2) {
      ctx.moveTo(r * 0.44, -r * 0.48); ctx.lineTo(r * 0.68, -r * 0.06);
    }
    if (nivelCic >= 3) {
      ctx.moveTo(r * 0.35, r * 0.42); ctx.lineTo(r * 0.72, r * 0.16);
    }
    ctx.stroke();
  }
  ctx.restore();

  if (nivelCic >= 2) {
    // Cicatriz lateral no flanco do lobo sobrevivente
    ctx.strokeStyle = "#ef9a9a";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, r * 0.36);
    ctx.lineTo(-r * 0.05, r * 0.56);
    if (nivelCic >= 3) {
      ctx.moveTo(-r * 0.52, -r * 0.28);
      ctx.lineTo(-r * 0.12, -r * 0.48);
    }
    ctx.stroke();
  }

  // Ondas do uivo
  if (uivo > 0.15) {
    ctx.strokeStyle = "#e1f5fe";
    ctx.lineWidth = 2;
    const a0 = ctx.globalAlpha;
    for (let i = 0; i < 3; i++) {
      const t = (now * 0.0016 + i / 3) % 1;
      ctx.globalAlpha = a0 * (1 - t) * uivo;
      ctx.beginPath(); ctx.arc(r * 0.8, 0, r * (0.5 + t * 1.8), -0.8, 0.8); ctx.stroke();
    }
    ctx.globalAlpha = a0;
  }

  if (w._hitUntil > now) {
    ctx.fillStyle = "rgba(255, 65, 65, 0.42)";
    ctx.beginPath(); ctx.ellipse(-1, 0, r * 1.12 * sx, r * 0.88 * sy, 0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
