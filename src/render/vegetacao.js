// 🎨 Árvores, palmeiras, arbustos, gravetos e plantações
import { ajustarCor, clamp01, criarCanvas, rndSeed } from './utils.js';
import { ctx } from '../state.js';
import { desenharGotaChama, desenharSombraSuave, warmGlowCanvas } from './sprites.js';
import { drawItemPreview } from '../../ui/drawings.js';

// --- COPAS DAS ÁRVORES (silhueta orgânica / pinheiro), cacheadas por cor+tamanho+variante ---
const fruitIconCache = new Map();
function desenharFrutaCacheada(cx, cy, fruitKey, esc = 0.56) {
  const k = `${fruitKey}|${esc}`;
  let cv = fruitIconCache.get(k);
  if (!cv) {
    const sz = 44;
    cv = criarCanvas(sz, sz);
    const g = cv.getContext('2d');
    drawItemPreview(g, sz / 2, sz / 2, fruitKey, esc);
    fruitIconCache.set(k, cv);
  }
  ctx.drawImage(cv, cx - 22, cy - 22);
}

const copaCache = new Map();
const COPA_ESC = 1.5; // supersampling para a copa balançando não serrilhar

function tracarSilhuetaArbusto(g, cx, cy, r, lobos, rot, jagAmp, sd) {
  g.beginPath();
  for (let l = 0; l < lobos; l++) {
    const a0 = rot + (Math.PI * 2 / lobos) * l;
    const aMid = a0 + Math.PI / lobos;
    const a1 = rot + (Math.PI * 2 / lobos) * (l + 1);
    const j0 = 0.90 + rndSeed(sd + l * 5) * 0.12;
    const j1 = 0.90 + rndSeed(sd + ((l + 1) % lobos) * 5) * 0.12;
    const jM = 1.0 + jagAmp * (0.85 + rndSeed(sd + l * 11 + 3) * 0.3);
    const x0 = cx + Math.cos(a0) * r * j0;
    const y0 = cy + Math.sin(a0) * r * j0 * 0.94;
    const xC = cx + Math.cos(aMid) * r * jM;
    const yC = cy + Math.sin(aMid) * r * jM * 0.94;
    const x1 = cx + Math.cos(a1) * r * j1;
    const y1 = cy + Math.sin(a1) * r * j1 * 0.94;
    if (l === 0) g.moveTo(x0, y0);
    g.quadraticCurveTo(xC, yC, x1, y1);
  }
  g.closePath();
}

function desenharFolhinhas(g, cx, cy, r, qtd, cor, sd) {
  g.fillStyle = cor;
  for (let f = 0; f < qtd; f++) {
    const fa = rndSeed(sd + f * 17 + 1) * Math.PI * 2;
    const fd = r * (0.22 + rndSeed(sd + f * 17 + 2) * 0.56);
    const fx = cx + Math.cos(fa) * fd;
    const fy = cy + Math.sin(fa) * fd * 0.92;
    const tam = r * (0.11 + rndSeed(sd + f * 17 + 3) * 0.06);
    g.save();
    g.translate(fx, fy);
    g.rotate(fa + rndSeed(sd + f * 7) * 0.8);
    g.beginPath();
    g.moveTo(tam, 0);
    g.lineTo(0, -tam * 0.48);
    g.lineTo(-tam * 0.85, 0);
    g.lineTo(0, tam * 0.48);
    g.closePath();
    g.fill();
    g.restore();
  }
}

function gerarCopaOrganica(cor, r, v) {
  const S = Math.ceil(r * 2.8);
  const cv = criarCanvas(S * COPA_ESC, S * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  g.translate(S / 2, S / 2);

  const sd = v * 97 + 19;
  const rot = rndSeed(sd) * Math.PI * 2;

  // Copa única bem recortada no estilo do arbusto (sem cópias internas!)
  tracarSilhuetaArbusto(g, 0, 0, r * 0.96, 11, rot, 0.24, sd);
  g.fillStyle = cor;
  g.fill();

  g.save();
  tracarSilhuetaArbusto(g, 0, 0, r * 0.96, 11, rot, 0.24, sd);
  g.clip();
  const gr = g.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.12, 0, 0, r * 1.12);
  gr.addColorStop(0, "rgba(255,255,255,0.22)");
  gr.addColorStop(0.55, "rgba(255,255,255,0)");
  gr.addColorStop(1, "rgba(0,0,0,0.30)");
  g.fillStyle = gr;
  g.fillRect(-S / 2, -S / 2, S, S);
  g.restore();

  tracarSilhuetaArbusto(g, 0, 0, r * 0.96, 11, rot, 0.24, sd);
  g.strokeStyle = ajustarCor(cor, -0.58);
  g.lineWidth = 2.6;
  g.stroke();

  // Apenas folhinhas em losango dando textura limpa
  desenharFolhinhas(g, 0, 0, r * 0.78, 6, ajustarCor(cor, 0.24), sd + 120);
  desenharFolhinhas(g, r * 0.08, r * 0.10, r * 0.72, 4, ajustarCor(cor, -0.28), sd + 210);
  return { canvas: cv, S };
}

function gerarPinheiro(cor, r, v) {
  const S = Math.ceil(r * 2.9);
  const cv = criarCanvas(S * COPA_ESC, S * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  g.translate(S / 2, S / 2);

  const sd = v * 131 + 37;
  const rot = rndSeed(sd) * Math.PI * 2;
  const camadas = [
    { esc: 1.00, ox: 0,         oy: r * 0.03,  lobos: 12, jag: 0.18, tom: -0.18 },
    { esc: 0.74, ox: -r * 0.03, oy: -r * 0.05, lobos: 10, jag: 0.19, tom: 0.02 },
    { esc: 0.48, ox: -r * 0.05, oy: -r * 0.11, lobos: 8,  jag: 0.20, tom: 0.18 }
  ];

  camadas.forEach((cam, idx) => {
    const rr = r * cam.esc;
    if (idx > 0) {
      tracarSilhuetaArbusto(g, cam.ox + 3, cam.oy + 5, rr, cam.lobos, rot + idx * 0.42, cam.jag, sd + idx * 31);
      g.fillStyle = "rgba(0,0,0,0.22)";
      g.fill();
    }
    tracarSilhuetaArbusto(g, cam.ox, cam.oy, rr, cam.lobos, rot + idx * 0.42, cam.jag, sd + idx * 31);
    g.fillStyle = ajustarCor(cor, cam.tom);
    g.fill();
    g.strokeStyle = ajustarCor(cor, -0.58);
    g.lineWidth = 2.3 - idx * 0.25;
    g.lineJoin = "round";
    g.stroke();
  });

  desenharFolhinhas(g, -r * 0.04, -r * 0.09, r * 0.74, 8, ajustarCor(cor, 0.28), sd + 300);
  return { canvas: cv, S };
}

function obterCopa(cor, r, variante, grande) {
  const chave = `${cor}|${Math.round(r)}|${variante}|${grande ? 1 : 0}`;
  let c = copaCache.get(chave);
  if (!c) {
    c = grande ? gerarPinheiro(cor, r, variante) : gerarCopaOrganica(cor, r, variante);
    copaCache.set(chave, c);
  }
  return c;
}

export function desenharPalmeira(rx, ry, res, now) {
  const fase = res.stage ?? 2;
  const esc = fase === 0 ? 0.56 : (fase === 1 ? 0.78 : 1);
  if (esc !== 1) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(esc, esc);
    ctx.translate(-rx, -ry);
  }
  const baseTrunkX = rx;
  const baseTrunkY = ry + 35;
  const topTrunkX = rx;
  const topTrunkY = ry - 15;

  // 0. Sombra suave da palmeira (copa projetada + base do tronco)
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  ctx.beginPath();
  ctx.ellipse(baseTrunkX + 14, baseTrunkY + 6, 28, 12, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(baseTrunkX + 2, baseTrunkY + 2, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  
  // 1. Tronco com textura de gomos/anéis de coqueiro
  ctx.fillStyle = "#5d4037";
  ctx.beginPath();
  ctx.ellipse(baseTrunkX, baseTrunkY, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tronco levemente curvo, mais grosso na base, com sombreado lateral e anéis em arco
  const leanT = Math.sin(now / 1400 + res.x * 0.01) * 1.2; // balanço do topo
  const curva = 5 + (Math.abs(Math.floor(res.x)) % 3) * 1.5;
  const topX = topTrunkX + leanT;
  ctx.fillStyle = "#795548";
  ctx.strokeStyle = "#3e2723";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(topX - 5.5, topTrunkY);
  ctx.quadraticCurveTo(baseTrunkX + curva - 7, (topTrunkY + baseTrunkY) / 2, baseTrunkX - 9, baseTrunkY);
  ctx.lineTo(baseTrunkX + 9, baseTrunkY);
  ctx.quadraticCurveTo(baseTrunkX + curva + 7, (topTrunkY + baseTrunkY) / 2, topX + 5.5, topTrunkY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(62, 39, 35, 0.8)";
  ctx.lineWidth = 1.7;
  for (let g = 1; g <= 7; g++) {
    const t = g / 8;
    const gy = topTrunkY + (baseTrunkY - topTrunkY) * t;
    const cx = topX + (baseTrunkX - topX) * t + Math.sin(t * Math.PI) * curva;
    const gw = 5.4 + t * 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - gw, gy);
    ctx.quadraticCurveTo(cx, gy + 2.6, cx + gw, gy);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255, 224, 178, 0.16)";
  ctx.beginPath();
  ctx.moveTo(topX - 2, topTrunkY + 2);
  ctx.quadraticCurveTo(baseTrunkX + curva - 5, (topTrunkY + baseTrunkY) / 2, baseTrunkX - 5, baseTrunkY - 3);
  ctx.lineTo(baseTrunkX - 2, baseTrunkY - 3);
  ctx.quadraticCurveTo(baseTrunkX + curva - 3, (topTrunkY + baseTrunkY) / 2, topX + 1, topTrunkY + 2);
  ctx.closePath();
  ctx.fill();
  // raízes aparentes na base
  ctx.fillStyle = "#5d4037";
  ctx.beginPath();
  ctx.ellipse(baseTrunkX - 10, baseTrunkY + 1, 5, 2.4, -0.3, 0, Math.PI * 2);
  ctx.ellipse(baseTrunkX + 10, baseTrunkY + 1, 5, 2.4, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // 2. Copa de folhas pinadas detalhadas
  const numFronds = 8;
  const frondaCor = (i, k) => ((i + k) % 2 === 0 ? "#2ecc71" : "#27ae60");
  // desenha primeiro as folhas "de trás" (índices ímpares, mais escuras) e depois as da frente
  for (let passo = 0; passo < 2; passo++) {
    for (let i = passo; i < numFronds; i += 2) {
      ctx.save();
      ctx.translate(topX, topTrunkY);
      const angle = (Math.PI * 2 / numFronds) * i + Math.sin(now / 600 + i) * 0.07 + 0.2;
      ctx.rotate(angle);
      const comp = 52 + (i % 3) * 4;
      const caida = 14 + (i % 2) * 5 + Math.sin(now / 900 + i * 1.7) * 1.8; // ponta arqueando para baixo
      const escura = passo === 0;

      // nervura principal arqueada
      ctx.strokeStyle = escura ? "#0d3d12" : "#1b5e20";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(comp * 0.5, -9, comp, caida);
      ctx.stroke();

      // folíolos pinados seguindo a curva (para os dois lados, diminuindo na ponta)
      for (let j = 7; j < comp - 2; j += 3.6) {
        const t = j / comp;
        const bx = 2 * (1 - t) * t * (comp * 0.5) + t * t * comp;
        const by = 2 * (1 - t) * t * (-9) + t * t * caida;
        const leaf = (4 + Math.sin(t * Math.PI) * 11.5) * (1 - t * 0.2);
        const droop = 3 + t * 6;
        ctx.strokeStyle = escura ? (j % 2 === 0 ? "#1c7a36" : "#176a2e") : frondaCor(i, j | 0);
        ctx.lineWidth = 2.2 - t * 0.8;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - 1.5, by - leaf * 0.6, bx - 3.2 - t * 3, by - leaf + droop);
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - 1.5, by + leaf * 0.6, bx - 3.2 - t * 3, by + leaf + droop * 0.4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 3. Cacho de cocos no miolo central (só aparece depois de crescer)
  if (fase >= 1) {
    const cocos = [{ x: -5.5, y: -1 }, { x: 4.5, y: -3 }, { x: 0, y: 5 }, { x: 6, y: 3.5 }, { x: -3, y: 4.5 }];
    ctx.strokeStyle = "#3e2723";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < cocos.length; i++) {
      const c = cocos[i];
      ctx.fillStyle = "#795548";
      ctx.beginPath();
      ctx.arc(topX + c.x, topTrunkY + c.y, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#bfa087";
      ctx.beginPath();
      ctx.arc(topX + c.x - 1.2, topTrunkY + c.y - 1.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // 3 "olhinhos" do coco
      ctx.fillStyle = "rgba(40, 24, 10, 0.7)";
      ctx.beginPath();
      ctx.arc(topX + c.x - 1, topTrunkY + c.y + 0.4, 0.55, 0, Math.PI * 2);
      ctx.arc(topX + c.x + 1, topTrunkY + c.y + 0.4, 0.55, 0, Math.PI * 2);
      ctx.arc(topX + c.x, topTrunkY + c.y + 1.7, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (esc !== 1) ctx.restore();

  // Barra de vida se sofrer dano
  const hpPct = res.hp / res.maxHp;
  if (hpPct < 1) {
    const barW = 35;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(rx - barW / 2, ry - 80 * esc, barW, 5);
    ctx.fillStyle = "#6d4c41";
    ctx.fillRect(rx - barW / 2, ry - 80 * esc, barW * hpPct, 5);
  }
}

export function desenharArvore(rx, ry, obj, now = Date.now()) {
  const grande = Boolean(obj.grande || obj.color === "#1b5e20");
  const ehPinheiro = Boolean(grande || obj.snowy); // árvores do bioma frio (grandes e pequenas) são pinheiros
  const seed = Math.abs(Math.floor(obj.x * 3 + obj.y * 7));
  const fase = obj.stage ?? 2;
  const esc = fase === 0 ? 0.56 : (fase === 1 ? 0.78 : 1);
  if (esc !== 1) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(esc, esc);
    ctx.translate(-rx, -ry);
  }

  // Sombra suave projetada (tronco + copa), levemente deslocada pelo sol
  desenharSombraSuave(rx + obj.r * 0.3, ry + 32, obj.r * 2.1, obj.r * 0.8, 0.95);

  // Tronco com contorno e textura de casca
  ctx.fillStyle = "#8b5a2b";
  ctx.strokeStyle = "#5d4037";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rx - 8, ry + 10, 16, 30, 4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#6d4c41";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rx - 2, ry + 16);
  ctx.lineTo(rx - 2, ry + 36);
  ctx.moveTo(rx + 3, ry + 20);
  ctx.lineTo(rx + 3, ry + 34);
  ctx.stroke();

  // Copa: pinheiros (grandes e pequenos no frio) ou copa orgânica balançando com o vento
  const copa = obterCopa(obj.color, obj.r, seed % 4, ehPinheiro);
  const piv = obj.r * 0.9;
  const balanco = (Math.sin(now * 0.0014 + obj.x * 0.013) * 0.022 + Math.sin(now * 0.0037 + obj.y * 0.01) * 0.010) * (ehPinheiro ? 0.6 : 1);
  ctx.save();
  ctx.translate(rx, ry + piv);
  ctx.rotate(balanco);
  ctx.drawImage(copa.canvas, -copa.S / 2, -copa.S / 2 - piv, copa.S, copa.S);
  if (obj.snowy) {
    ctx.fillStyle = "rgba(240, 249, 255, 0.90)";
    ctx.beginPath();
    ctx.ellipse(-obj.r * 0.06, -piv - obj.r * 0.14, obj.r * 0.38, obj.r * 0.25, -0.15, 0, Math.PI * 2);
    ctx.ellipse(obj.r * 0.32, -piv + obj.r * 0.12, obj.r * 0.26, obj.r * 0.16, 0.45, 0, Math.PI * 2);
    ctx.ellipse(-obj.r * 0.36, -piv + obj.r * 0.22, obj.r * 0.24, obj.r * 0.15, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  if (obj.hasFlowers) {
    const coresF = ["#ff7eb6", "#ffd54f", "#ffffff", "#ff5252"];
    for (let f = 0; f < 7; f++) {
      const a = rndSeed(seed + f * 9) * Math.PI * 2;
      const d = obj.r * (0.25 + rndSeed(seed + f * 13) * 0.55);
      const fx = Math.cos(a) * d, fy = Math.sin(a) * d * 0.9 - piv;
      ctx.fillStyle = coresF[(seed + f) % coresF.length];
      ctx.beginPath(); ctx.arc(fx, fy, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f1c40f";
      ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (obj.hasHive) {
    const hx = obj.r * 0.48, hy = obj.r * 0.18 - piv;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = "#5d4037"; ctx.fillRect(-1.5, -14, 3, 7);
    ctx.fillStyle = "#f39c12"; ctx.strokeStyle = "#8e5100"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 12.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#b9770e"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(8, -4); ctx.moveTo(-9, 1); ctx.lineTo(9, 1); ctx.moveTo(-7, 6); ctx.lineTo(7, 6); ctx.stroke();
    ctx.fillStyle = "#3e2723";
    ctx.beginPath(); ctx.arc(0, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  if (obj.burning && obj.alive && now - (obj.burnStart || now) >= (obj.burnDuration || 10000)) {
    obj.burning = false;
  }
  if (obj.burning && obj.alive) {
    const bp = clamp01((now - (obj.burnStart || now)) / (obj.burnDuration || 10000));
    const f = Math.max(0.15, 1 - bp * 0.7);
    const bal = Math.sin(now * 0.008 + obj.x) * 4 * f;
    const aOld = ctx.globalAlpha;
    ctx.globalAlpha = aOld * 0.5 * f;
    ctx.drawImage(warmGlowCanvas, rx - 75 * f, ry - 75 * f, 150 * f, 150 * f);
    ctx.globalAlpha = aOld;
    desenharGotaChama(rx - 14 * f, ry + 12, 13 * f, 36 * f, bal, "#e65100");
    desenharGotaChama(rx + 14 * f, ry + 8, 12 * f, 32 * f, -bal, "#e65100");
    desenharGotaChama(rx, ry + 10, 16 * f, 44 * f, bal * 0.8, "#ff9800");
    desenharGotaChama(rx, ry + 10, 8 * f, 26 * f, bal * 0.5, "#ffe082");
  }
  if (esc !== 1) ctx.restore();

  // ❤️ VIDA DA ÁRVORE
  if (obj.hp < obj.maxHp) {
    const hpPct = obj.hp / obj.maxHp;
    const barW = 34;
    const barH = 5;
    const bx = rx - barW / 2;
    const by = ry - obj.r * esc - 14;

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(bx, by, barW, barH);

    ctx.fillStyle = obj.color;
    ctx.fillRect(bx, by, barW * hpPct, barH);
  }
}

export function desenharArbusto(obj, now, cLeft, cTop) {
      const bx = obj.x - cLeft;
      const by = obj.y - cTop;
      const rot = ((obj.x * 0.13 + obj.y * 0.07) % (Math.PI * 2));

      // Arbusto já morto pelo fogo: restinho seco e cinzas no chão
      if (obj.dead) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = "rgba(28, 22, 18, 0.45)";
        ctx.beginPath(); ctx.ellipse(0, 4, obj.r * 0.65, obj.r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#3e2723"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-10, 4); ctx.lineTo(8, -6);
        ctx.moveTo(9, 5); ctx.lineTo(-6, -7);
        ctx.stroke();
        ctx.restore();
        return;
      }

      const burnProg = obj.burning ? clamp01((now - (obj.burnStart || now)) / (obj.burnDuration || 14000)) : 0;
      const r = obj.r * (obj.burning ? (1 - burnProg * 0.30) : 1);

      // Sombra suave no chão
      ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
      ctx.beginPath();
      ctx.ellipse(bx, by + r * 0.25, r * 1.06, r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();

      // Silhueta única com borda folhuda (vai secando e escurecendo conforme queima)
      const ehNeveArb = obj.variant === "snow";
      const lobes = 10;
      ctx.fillStyle = obj.burning
        ? (burnProg < 0.35 ? "#5a7a2b" : (burnProg < 0.7 ? "#7a5c28" : "#4a3322"))
        : (ehNeveArb ? "#2a6e61" : "#1f7a3a");
      ctx.strokeStyle = obj.burning ? "#2d1d12" : (ehNeveArb ? "#19453d" : "#134d24");
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let l = 0; l < lobes; l++) {
        const a0 = rot + (Math.PI * 2 / lobes) * l;
        const aMid = a0 + (Math.PI / lobes);
        const a1 = rot + (Math.PI * 2 / lobes) * (l + 1);
        const x0 = bx + Math.cos(a0) * (r * 0.92);
        const y0 = by + Math.sin(a0) * (r * 0.92);
        const xCtrl = bx + Math.cos(aMid) * (r * 1.14);
        const yCtrl = by + Math.sin(aMid) * (r * 1.14);
        const x1 = bx + Math.cos(a1) * (r * 0.92);
        const y1 = by + Math.sin(a1) * (r * 0.92);
        if (l === 0) ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(xCtrl, yCtrl, x1, y1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      
      if (obj.variant === "flowered") {
        const coresAF = ["#ff7eb6", "#ffd54f", "#ffffff", "#a29bfe", "#ff5252"];
        for (let k = 0; k < 7; k++) {
          const fa = rot + k * 0.9;
          const fd = r * (0.28 + (k % 3) * 0.2);
          const fx = bx + Math.cos(fa) * fd, fy = by + Math.sin(fa) * fd;
          ctx.fillStyle = coresAF[(Math.abs(Math.floor(obj.x)) + k) % coresAF.length];
          ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(fx, fy, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#f1c40f";
          ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      } else if (obj.variant === "mossy") {
        ctx.fillStyle = "#33a354";
        for (let k = 0; k < 4; k++) {
          const fa = rot + k * 1.57;
          ctx.beginPath(); ctx.ellipse(bx + Math.cos(fa) * (r * 0.38), by + Math.sin(fa) * (r * 0.38), 7, 4.5, fa, 0, Math.PI * 2); ctx.fill();
        }
      } else if (ehNeveArb && !obj.burning) {
        ctx.fillStyle = "rgba(236, 247, 255, 0.90)";
        ctx.beginPath();
        ctx.ellipse(bx - r * 0.14, by - r * 0.24, r * 0.56, r * 0.32, -0.2, 0, Math.PI * 2);
        ctx.ellipse(bx + r * 0.28, by - r * 0.06, r * 0.32, r * 0.20, 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (obj.variant === "leafy") {
        ctx.fillStyle = "#145a32";
        for (let k = 0; k < 5; k++) {
          const fa = rot + k * 1.25;
          ctx.beginPath();
          ctx.moveTo(bx + Math.cos(fa) * (r * 0.65), by + Math.sin(fa) * (r * 0.65));
          ctx.lineTo(bx + Math.cos(fa + 0.3) * (r * 0.25), by + Math.sin(fa + 0.3) * (r * 0.25));
          ctx.lineTo(bx + Math.cos(fa - 0.3) * (r * 0.25), by + Math.sin(fa - 0.3) * (r * 0.25));
          ctx.closePath(); ctx.fill();
        }
      }
      // Folhinhas em losango/V para dar textura sem usar círculos
      ctx.fillStyle = "#2d994c";
      for (let f = 0; f < 3; f++) {
        const fa = rot + f * 2.1 + 0.4;
        const fx = bx + Math.cos(fa) * (r * 0.42);
        const fy = by + Math.sin(fa) * (r * 0.42);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(fa);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(0, -3);
        ctx.lineTo(-5, 0);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (obj.hasFruit) {
        const fruitKey = obj.variant === "grape" ? "grape" : (obj.variant === "pepper" ? "pepper" : "apple");
        for (let k = 0; k < 3; k++) {
          const fx = bx + Math.cos(k * 2.1 + rot) * 18;
          const fy = by + Math.sin(k * 2.1 + rot) * 18;
          desenharFrutaCacheada(fx, fy, fruitKey, 0.58);
        }
      }
    if (obj.burning) {
        const fogoForca = Math.max(0.05, 1 - burnProg);
        const bal = Math.sin(now * 0.008 + obj.x) * 3 * fogoForca;
        const pulo = (2.5 + Math.sin(now * 0.022 + obj.y) * 1.8) * fogoForca;
        const aOld = ctx.globalAlpha;
        ctx.globalAlpha = aOld * 0.55 * fogoForca;
        const szGlow = 120 * fogoForca;
        ctx.drawImage(warmGlowCanvas, bx - szGlow / 2, by - szGlow / 2, szGlow, szGlow);
        ctx.globalAlpha = aOld;

        desenharGotaChama(bx - 10 * fogoForca, by + 4, 11 * fogoForca, (26 + pulo) * fogoForca, bal, "#e65100");
        desenharGotaChama(bx + 10 * fogoForca, by + 2, 10 * fogoForca, (24 + pulo) * fogoForca, -bal, "#e65100");
        desenharGotaChama(bx, by + 6, 14 * fogoForca, (34 + pulo * 1.3) * fogoForca, bal * 0.8, "#ff9800");
        desenharGotaChama(bx, by + 6, 7 * fogoForca, (20 + pulo) * fogoForca, bal * 0.5, "#ffe082");
      }
}

export function desenharGraveto(res, cLeft, cTop) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      // Graveto com casca, nós, galhinhos, ponta quebrada e sombra (rotação estável por posição)
      const sdG = Math.abs(Math.floor(res.x * 7 + res.y * 13));
      ctx.save();
      ctx.translate(rx, ry);
      desenharSombraSuave(2, 4, 40, 12, 0.6);
      ctx.rotate(((sdG % 100) / 100 - 0.5) * 1.1);
      ctx.lineCap = "round";
      // galhinhos laterais
      ctx.strokeStyle = "#5d3d1c";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-3, -1); ctx.lineTo(-7, -8);
      ctx.moveTo(5, 1); ctx.lineTo(9, 7.5);
      ctx.stroke();
      // corpo do galho (contorno + casca + faixa clara de luz)
      ctx.strokeStyle = "#3e2a14";
      ctx.lineWidth = 7.2;
      ctx.beginPath(); ctx.moveTo(-12, 0.6); ctx.quadraticCurveTo(0, -1.6, 12, 0.4); ctx.stroke();
      ctx.strokeStyle = "#8b5a2b";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-12, 0.6); ctx.quadraticCurveTo(0, -1.6, 12, 0.4); ctx.stroke();
      ctx.strokeStyle = "rgba(214, 170, 110, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-10, -1); ctx.quadraticCurveTo(0, -3.2, 10, -1.4); ctx.stroke();
      // rugas da casca e nós
      ctx.strokeStyle = "rgba(40, 24, 10, 0.55)";
      ctx.lineWidth = 1;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.moveTo(k * 4.2, -1.6); ctx.lineTo(k * 4.2 + 1.2, 2.6); ctx.stroke();
      }
      ctx.fillStyle = "#4e2f14";
      ctx.beginPath(); ctx.arc(-3, -0.8, 1.5, 0, Math.PI * 2); ctx.arc(5, 0.6, 1.3, 0, Math.PI * 2); ctx.fill();
      // ponta cortada (anel de madeira clara)
      ctx.fillStyle = "#e0b987";
      ctx.beginPath(); ctx.ellipse(12, 0.4, 1.7, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#a9743a"; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.restore();
}

export function desenharPlantacao(res, now, cLeft, cTop) {
      const rx = res.x - cLeft;
      const ry = res.y - cTop;
      const progresso = res.ready ? 1 : Math.min(1, (res.growTimer || 0) / (res.growTime || 55));
      const burnP = res.burning ? clamp01((now - (res.burnStart || now)) / (res.burnDuration || 10000)) : 0;
      const rArb = (12 + progresso * 14) * (res.burning ? (1 - burnP * 0.3) : 1);
      ctx.save();
      ctx.translate(rx, ry);

      ctx.fillStyle = res.fertile ? "#3e2723" : "#5d4037";
      ctx.strokeStyle = res.fertile ? "#26a69a" : "#3e2723";
      ctx.lineWidth = res.fertile ? 1.6 : 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 5, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = res.burning ? (burnP < 0.5 ? "#7a5c28" : "#4a3322") : "#218c44";
      ctx.strokeStyle = res.burning ? "#2d1d12" : "#134d24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let l = 0; l < 8; l++) {
        const a0 = (Math.PI * 2 / 8) * l;
        const aMid = a0 + Math.PI / 8;
        const a1 = (Math.PI * 2 / 8) * (l + 1);
        const x0 = Math.cos(a0) * rArb * 0.9;
        const y0 = Math.sin(a0) * rArb * 0.85;
        const xc = Math.cos(aMid) * rArb * 1.16;
        const yc = Math.sin(aMid) * rArb * 1.1;
        const x1 = Math.cos(a1) * rArb * 0.9;
        const y1 = Math.sin(a1) * rArb * 0.85;
        if (l === 0) ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(xc, yc, x1, y1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (res.burning) {
        const fogoF = Math.max(0.1, 1 - burnP);
        const balP = Math.sin(now * 0.008 + res.x) * 3 * fogoF;
        desenharGotaChama(0, 4, 11 * fogoF, 26 * fogoF, balP, "#e65100");
        desenharGotaChama(0, 4, 6 * fogoF, 16 * fogoF, balP * 0.6, "#ff9800");
      } else if (res.ready) {
        desenharFrutaCacheada(0, -1, res.fruitId || "apple", 0.58);
      } else {
        const barW2 = 28, barH2 = 4;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(-barW2 / 2, 18, barW2, barH2);
        ctx.fillStyle = res.fertile ? "#4dd0e1" : "#8bc34a";
        ctx.fillRect(-barW2 / 2, 18, barW2 * progresso, barH2);
      }
      ctx.restore();
}
