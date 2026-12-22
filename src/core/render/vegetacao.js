// 🎨 Árvores, palmeiras, arbustos, gravetos e plantações
import { ajustarCor, clamp01, criarCanvas, desenharBarraVida, rndSeed } from './utils.js';
import { ctx, isLowPerf, state } from '../state.js';
import { player } from '../../entities/player.js';
import { otherPlayers } from '../../net/multiplayer.js';
import { desenharGotaChama, desenharSombraSuave, warmGlowCanvas } from './sprites.js';
import { drawItemPreview } from '../../ui/drawings.js';
import { mapLayout } from '../../world/map.js';
import { subBiomaNoPonto } from '../../../shared/world.js';

// Sub-bioma de uma planta, calculado uma vez e guardado no próprio objeto
function subBiomaDe(obj) {
  if (obj._sub === undefined) obj._sub = obj.subBioma || subBiomaNoPonto(mapLayout, obj.x, obj.y);
  return obj._sub;
}

// --- COPAS DAS ÁRVORES (silhueta orgânica / pinheiro), cacheadas por cor+tamanho+variante ---
const fruitIconCache = new Map();
function desenharFrutaCacheada(cx, cy, fruitKey, esc = 0.56) {
  let porEsc = fruitIconCache.get(esc);
  if (!porEsc) { porEsc = new Map(); fruitIconCache.set(esc, porEsc); }
  let cv = porEsc.get(fruitKey);
  if (!cv) {
    const sz = 44;
    cv = criarCanvas(sz, sz);
    const g = cv.getContext('2d');
    drawItemPreview(g, sz / 2, sz / 2, fruitKey, esc);
    porEsc.set(fruitKey, cv);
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

function tracarEstrelaPinheiro(g, cx, cy, r, pontas, rot, sd) {
  g.beginPath();
  for (let i = 0; i < pontas; i++) {
    const a0 = rot + (Math.PI * 2 / pontas) * i;
    const aMid = a0 + Math.PI / pontas;
    const a1 = rot + (Math.PI * 2 / pontas) * (i + 1);
    const rPonta = r * (1.02 + (rndSeed(sd + i * 7) - 0.5) * 0.16);
    const rVale = r * (0.62 + (rndSeed(sd + i * 11 + 3) - 0.5) * 0.10);
    const x0 = cx + Math.cos(a0) * rVale;
    const y0 = cy + Math.sin(a0) * rVale * 0.94;
    const xP = cx + Math.cos(aMid) * rPonta;
    const yP = cy + Math.sin(aMid) * rPonta * 0.94;
    const x1 = cx + Math.cos(a1) * rVale;
    const y1 = cy + Math.sin(a1) * rVale * 0.94;
    if (i === 0) g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + xP) * 0.5, (y0 + yP) * 0.5, xP, yP);
    g.quadraticCurveTo((xP + x1) * 0.5, (yP + y1) * 0.5, x1, y1);
  }
  g.closePath();
}

// ❄️ Árvore boreal exclusiva do bioma de neve (formato estrelado em 3 camadas com neve nos galhos)
function gerarPinheiroNevado(cor, r, v) {
  const S = Math.ceil(r * 3.0);
  const cv = criarCanvas(S * COPA_ESC, S * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  g.translate(S / 2, S / 2);

  const sd = v * 157 + 53;
  const rot = rndSeed(sd) * Math.PI * 2;
  const corBoreal = ajustarCor(cor, -0.06);
  const camadas = [
    { esc: 1.02, ox: 0,         oy: r * 0.04,  pontas: 8, rotOff: 0,    tom: -0.22 },
    { esc: 0.74, ox: -r * 0.03, oy: -r * 0.05, pontas: 7, rotOff: 0.38, tom: -0.02 },
    { esc: 0.48, ox: -r * 0.05, oy: -r * 0.12, pontas: 6, rotOff: 0.74, tom: 0.14 }
  ];

  for (let idx = 0; idx < camadas.length; idx++) {
    const cam = camadas[idx];
    const rr = r * cam.esc;
    if (idx > 0) {
      tracarEstrelaPinheiro(g, cam.ox + 3, cam.oy + 5, rr, cam.pontas, rot + cam.rotOff, sd + idx * 41);
      g.fillStyle = "rgba(10, 28, 38, 0.25)";
      g.fill();
    }
    tracarEstrelaPinheiro(g, cam.ox, cam.oy, rr, cam.pontas, rot + cam.rotOff, sd + idx * 41);
    g.fillStyle = ajustarCor(corBoreal, cam.tom);
    g.fill();

    // Neve acumulada nas pontas superiores dos galhos dessa camada
    g.save();
    tracarEstrelaPinheiro(g, cam.ox, cam.oy, rr, cam.pontas, rot + cam.rotOff, sd + idx * 41);
    g.clip();
    g.fillStyle = "rgba(232, 246, 255, 0.90)";
    for (let p = 0; p < cam.pontas; p++) {
      const aMid = rot + cam.rotOff + (Math.PI * 2 / cam.pontas) * p + Math.PI / cam.pontas;
      if (Math.sin(aMid) > 0.35 && idx === 0) continue; // mais neve nos galhos superiores e topo
      const sx = cam.ox + Math.cos(aMid) * rr * 0.78;
      const sy = cam.oy + Math.sin(aMid) * rr * 0.74;
      g.beginPath();
      g.ellipse(sx, sy - rr * 0.04, rr * 0.26, rr * 0.16, aMid, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    tracarEstrelaPinheiro(g, cam.ox, cam.oy, rr, cam.pontas, rot + cam.rotOff, sd + idx * 41);
    g.strokeStyle = "#12322d";
    g.lineWidth = 2.2 - idx * 0.25;
    g.lineJoin = "round";
    g.stroke();
  }

  // Topo nevado central
  g.fillStyle = "rgba(244, 250, 255, 0.95)";
  g.beginPath();
  g.ellipse(-r * 0.06, -r * 0.13, r * 0.20, r * 0.14, -0.2, 0, Math.PI * 2);
  g.fill();
  return { canvas: cv, S };
}

function gerarCopaPantano(cor, r, v) {
  const S = Math.ceil(r * 3.0);
  const cv = criarCanvas(S * COPA_ESC, S * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  g.translate(S / 2, S / 2);

  const sd = v * 173 + 41;
  const rot = rndSeed(sd) * Math.PI * 2;
  // Galhos retorcidos escuros saindo do centro para os tufos da copa do pântano
  g.strokeStyle = "#3e2f1c";
  g.lineWidth = 4.2;
  g.lineCap = "round";
  const tufos = (v % 2 === 0) ? 3 : 4;
  for (let i = 0; i < tufos; i++) {
    const a = rot + (Math.PI * 2 / tufos) * i + (rndSeed(sd + i) - 0.5) * 0.4;
    const dist = r * (0.34 + rndSeed(sd + i * 7) * 0.16);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * dist, Math.sin(a) * dist); g.stroke();
  }
  for (let i = 0; i < tufos; i++) {
    const a = rot + (Math.PI * 2 / tufos) * i + (rndSeed(sd + i) - 0.5) * 0.4;
    const dist = r * (0.34 + rndSeed(sd + i * 7) * 0.16);
    const tx = Math.cos(a) * dist, ty = Math.sin(a) * dist;
    const rt = r * (0.52 + rndSeed(sd + i * 11) * 0.14);
    tracarSilhuetaArbusto(g, tx, ty, rt, 9, a, 0.25, sd + i * 29);
    g.fillStyle = ajustarCor(cor, i === 0 ? 0.08 : -0.10);
    g.fill();
    g.strokeStyle = ajustarCor(cor, -0.55);
    g.lineWidth = 2.2;
    g.stroke();
  }
  desenharFolhinhas(g, 0, 0, r * 0.78, 7, ajustarCor(cor, 0.22), sd + 210);
  return { canvas: cv, S };
}

function obterCopa(cor, r, variante, grande, snowy = false, swamp = false) {
  const chave = `${cor}|${Math.round(r)}|${variante}|${grande ? 1 : 0}|${snowy ? 1 : 0}|${swamp ? 1 : 0}`;
  let c = copaCache.get(chave);
  if (!c) {
    c = swamp ? gerarCopaPantano(cor, r, variante)
      : (snowy ? gerarPinheiroNevado(cor, r, variante)
      : (grande ? gerarPinheiro(cor, r, variante) : gerarCopaOrganica(cor, r, variante)));
    copaCache.set(chave, c);
  }
  return c;
}

const COCOS_POS = [[-5.5, -1], [4.5, -3], [0, 5], [6, 3.5], [-3, 4.5]];
const CORES_FLORES_ARVORE = ["#ff7eb6", "#ffd54f", "#ffffff", "#ff5252"];
const CORES_FLORES_ARBUSTO = ["#ff7eb6", "#ffd54f", "#ffffff", "#a29bfe", "#ff5252"];

// Sprites das folhas de palmeira (6 variantes exatas: escura 0/1 x tamanho 0/1/2)
const PALM_FROND_W = 96;
const PALM_FROND_H = 76;
const PALM_OX = 16;
const PALM_OY = 36;
const palmFrondCache = new Array(6);

function obterFolhaPalmeira(escura, compIdx) {
  const idx = (escura ? 0 : 3) + compIdx;
  if (palmFrondCache[idx]) return palmFrondCache[idx];
  const cv = criarCanvas(PALM_FROND_W * COPA_ESC, PALM_FROND_H * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  g.translate(PALM_OX, PALM_OY);

  const comp = 52 + compIdx * 4;
  const caida = escura ? 19 : 14;

  // nervura principal arqueada
  g.strokeStyle = escura ? "#0d3d12" : "#1b5e20";
  g.lineWidth = 3.2;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(comp * 0.5, -9, comp, caida);
  g.stroke();

  // folíolos pinados seguindo a curva (mesmo traçado e espessura original)
  for (let j = 7; j < comp - 2; j += 3.6) {
    const t = j / comp;
    const bx = 2 * (1 - t) * t * (comp * 0.5) + t * t * comp;
    const by = 2 * (1 - t) * t * (-9) + t * t * caida;
    const leaf = (4 + Math.sin(t * Math.PI) * 11.5) * (1 - t * 0.2);
    const droop = 3 + t * 6;
    g.strokeStyle = escura ? (j % 2 === 0 ? "#1c7a36" : "#176a2e") : ((j | 0) % 2 === 0 ? "#2ecc71" : "#27ae60");
    g.lineWidth = 2.2 - t * 0.8;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx - 1.5, by - leaf * 0.6, bx - 3.2 - t * 3, by - leaf + droop);
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx - 1.5, by + leaf * 0.6, bx - 3.2 - t * 3, by + leaf + droop * 0.4);
    g.stroke();
  }
  palmFrondCache[idx] = cv;
  return cv;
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

  // 2. Copa de folhas pinadas detalhadas (sprites cacheados + balanço ao vivo)
  const numFronds = 8;
  // desenha primeiro as folhas "de trás" (índices ímpares, mais escuras) e depois as da frente
  for (let passo = 0; passo < 2; passo++) {
    const escura = passo === 0;
    for (let i = passo; i < numFronds; i += 2) {
      const sprite = obterFolhaPalmeira(escura, i % 3);
      const swayTip = Math.sin(now / 900 + i * 1.7) * 0.028;
      const angle = (Math.PI * 2 / numFronds) * i + Math.sin(now / 600 + i) * 0.07 + 0.2 + swayTip;
      ctx.save();
      ctx.translate(topX, topTrunkY);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -PALM_OX, -PALM_OY, PALM_FROND_W, PALM_FROND_H);
      ctx.restore();
    }
  }

  // 3. Cacho de cocos no miolo central (só aparece depois de crescer)
  if (fase >= 1) {
    ctx.strokeStyle = "#3e2723";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < COCOS_POS.length; i++) {
      const cx = COCOS_POS[i][0], cy = COCOS_POS[i][1];
      ctx.fillStyle = "#795548";
      ctx.beginPath();
      ctx.arc(topX + cx, topTrunkY + cy, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#bfa087";
      ctx.beginPath();
      ctx.arc(topX + cx - 1.2, topTrunkY + cy - 1.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // 3 "olhinhos" do coco
      ctx.fillStyle = "rgba(40, 24, 10, 0.7)";
      ctx.beginPath();
      ctx.arc(topX + cx - 1, topTrunkY + cy + 0.4, 0.55, 0, Math.PI * 2);
      ctx.arc(topX + cx + 1, topTrunkY + cy + 0.4, 0.55, 0, Math.PI * 2);
      ctx.arc(topX + cx, topTrunkY + cy + 1.7, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (esc !== 1) ctx.restore();

  desenharBarraVida(ctx, ry - 80 * esc, 35, 5, res.hp, res.maxHp, "#6d4c41", rx);
}

export function desenharArvore(rx, ry, obj, now = Date.now()) {
  const grande = Boolean(obj.grande || obj.color === "#1b5e20");
  const sub = subBiomaDe(obj);
  const ehPantano = sub === "swamp";
  const ehBetula = sub === "betulas" && !grande;
  const ehPinheiro = !ehPantano && !ehBetula && Boolean(grande || obj.snowy); // no frio são pinheiros, menos as bétulas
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

  const ehNeve = Boolean(obj.snowy);
  const copaNevada = ehNeve && !ehBetula;
  if (ehNeve) {
    ctx.fillStyle = "rgba(232, 246, 255, 0.85)";
    ctx.beginPath();
    ctx.ellipse(rx, ry + 39, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tronco com contorno e textura de casca
  ctx.fillStyle = ehBetula ? "#ece9df" : (ehPantano ? "#5b4a2e" : (ehNeve ? "#5d4037" : "#8b5a2b"));
  ctx.strokeStyle = ehBetula ? "#57534a" : (ehPantano || ehNeve ? "#3e2723" : "#5d4037");
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ehPantano) {
    // tronco alargado na base, com raízes saindo da lama
    ctx.moveTo(rx - 8, ry + 10);
    ctx.lineTo(rx + 8, ry + 10);
    ctx.quadraticCurveTo(rx + 9, ry + 30, rx + 27, ry + 43);
    ctx.lineTo(rx + 8, ry + 38);
    ctx.lineTo(rx, ry + 46);
    ctx.lineTo(rx - 8, ry + 38);
    ctx.lineTo(rx - 27, ry + 43);
    ctx.quadraticCurveTo(rx - 9, ry + 30, rx - 8, ry + 10);
    ctx.closePath();
  } else {
    ctx.roundRect(rx - 8, ry + 10, 16, 30, 4);
  }
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = ehBetula ? "#2f2c27" : (ehNeve ? "#4e342e" : "#6d4c41");
  ctx.lineWidth = ehBetula ? 2.4 : 1.5;
  ctx.beginPath();
  if (ehBetula) {
    ctx.moveTo(rx - 7, ry + 17); ctx.lineTo(rx, ry + 18);
    ctx.moveTo(rx + 1, ry + 25); ctx.lineTo(rx + 7, ry + 24);
    ctx.moveTo(rx - 7, ry + 33); ctx.lineTo(rx - 1, ry + 32);
  } else {
    ctx.moveTo(rx - 2, ry + 16);
    ctx.lineTo(rx - 2, ry + 36);
    ctx.moveTo(rx + 3, ry + 20);
    ctx.lineTo(rx + 3, ry + 34);
  }
  ctx.stroke();

  // Copa: cipreste do pântano, pinheiro boreal estrelado (neve), pinheiro (grande) ou copa orgânica
  if (!obj._copa || obj._copaCor !== obj.color || obj._copaR !== obj.r || obj._copaPin !== ehPinheiro || obj._copaSnow !== copaNevada || obj._copaSwamp !== ehPantano) {
    obj._copa = obterCopa(obj.color, obj.r, seed % 4, ehPinheiro, copaNevada, ehPantano);
    obj._copaCor = obj.color;
    obj._copaR = obj.r;
    obj._copaPin = ehPinheiro;
    obj._copaSnow = copaNevada;
    obj._copaSwamp = ehPantano;
  }
  const copa = obj._copa;
  const piv = obj.r * 0.9;
  const balanco = (Math.sin(now * 0.0014 + obj.x * 0.013) * 0.022 + Math.sin(now * 0.0037 + obj.y * 0.01) * 0.010) * (ehPinheiro ? 0.6 : 1);
  ctx.save();
  ctx.translate(rx, ry + piv);
  ctx.rotate(balanco);
  ctx.drawImage(copa.canvas, -copa.S / 2, -copa.S / 2 - piv, copa.S, copa.S);
  if (ehPantano) {
    // barba-de-velho pendurada na copa, balançando
    ctx.strokeStyle = "rgba(168, 184, 140, 0.88)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let m = 0; m < 7; m++) {
      const a = 0.25 + m * 0.44;
      const mx = Math.cos(a) * obj.r * 0.82, my = Math.sin(a) * obj.r * 0.70 - piv;
      const comp = obj.r * (0.38 + rndSeed(seed + m * 5) * 0.42);
      const oscila = Math.sin(now * 0.0017 + obj.x + m) * 5;
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(mx + oscila * 0.4, my + comp * 0.55, mx + oscila, my + comp);
    }
    ctx.stroke();
  }
  if (obj.hasFlowers) {
    for (let f = 0; f < 7; f++) {
      const a = rndSeed(seed + f * 9) * Math.PI * 2;
      const d = obj.r * (0.25 + rndSeed(seed + f * 13) * 0.55);
      const fx = Math.cos(a) * d, fy = Math.sin(a) * d * 0.9 - piv;
      ctx.fillStyle = CORES_FLORES_ARVORE[(seed + f) % CORES_FLORES_ARVORE.length];
      ctx.beginPath(); ctx.arc(fx, fy, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#f1c40f";
    ctx.beginPath();
    for (let f = 0; f < 7; f++) {
      const a = rndSeed(seed + f * 9) * Math.PI * 2;
      const d = obj.r * (0.25 + rndSeed(seed + f * 13) * 0.55);
      const fx = Math.cos(a) * d, fy = Math.sin(a) * d * 0.9 - piv;
      ctx.moveTo(fx + 1.6, fy);
      ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  if (obj.hasApples && obj.alive && fase >= 1) {
    const qtdM = fase >= 2 ? 4 : 2;
    for (let f = 0; f < qtdM; f++) {
      const a = rndSeed(seed + f * 13 + 7) * Math.PI * 2;
      const d = obj.r * (0.28 + rndSeed(seed + f * 17 + 3) * 0.44);
      desenharFrutaCacheada(Math.cos(a) * d, Math.sin(a) * d * 0.88 - piv, "apple", 0.50);
    }
  }
  if (obj.hasHive) {
    const hStage = obj.hiveStage ?? 2;
    const hEsc = hStage === 0 ? 0.54 : (hStage === 1 ? 0.78 : 1.0);
    const ehVespa = Boolean(obj.hiveWasp);
    const hx = obj.r * 0.48, hy = obj.r * 0.18 - piv;
    ctx.save();
    ctx.translate(hx, hy);
    if (hEsc !== 1.0) {
      ctx.translate(0, -10 * (1 - hEsc));
      ctx.scale(hEsc, hEsc);
    }
    ctx.fillStyle = "#5d4037";
    ctx.fillRect(-1.5, -14, 3, 7);

    ctx.fillStyle = ehVespa ? "#8d7b68" : "#f39c12";
    ctx.strokeStyle = ehVespa ? "#4a3e31" : "#8e5100";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ehVespa) {
      ctx.ellipse(0, 0, 9.2, 12.8, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(0, 0, 10, 12.5, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = ehVespa ? "#5c4e3e" : "#b9770e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (hStage >= 1) {
      ctx.moveTo(-8, -4); ctx.lineTo(8, -4);
    }
    ctx.moveTo(-9, 1); ctx.lineTo(9, 1);
    if (hStage >= 2) {
      ctx.moveTo(-7, 6); ctx.lineTo(7, 6);
    }
    ctx.stroke();

    ctx.fillStyle = ehVespa ? "#261c14" : "#3e2723";
    ctx.beginPath();
    ctx.arc(0, hStage === 0 ? 3 : (ehVespa ? 6.5 : 4), hStage === 0 ? 2.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();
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

  desenharBarraVida(ctx, ry - obj.r * esc - 14, 34, 5, obj.hp, obj.maxHp, obj.color, rx);
}

// ---- Vento, sacudida e folhas caindo ----
function estadoArbusto(obj, now) {
  if (!obj._anim) {
    obj._anim = { t: now, px: player.x, py: player.y, forca: 0, proxima: 0, folhas: [] };
  }
  return obj._anim;
}

function soltarFolha(e, obj, now) {
  if (e.folhas.length >= (isLowPerf ? 5 : 14)) return;
  const a = Math.random() * Math.PI * 2;
  const d = obj.r * (0.75 + Math.random() * 0.4);
  e.folhas.push({
    x: obj.x + Math.cos(a) * d, y: obj.y + Math.sin(a) * d * 0.7 - 6,
    vx: Math.cos(a) * (14 + Math.random() * 22), vy: -18 - Math.random() * 26,
    rot: Math.random() * 6, giro: (Math.random() - 0.5) * 8,
    nasc: now, vida: 800 + Math.random() * 500,
    cor: obj.variant === "snow" ? "#e8f6ff" : (Math.random() < 0.5 ? "#2d994c" : "#57c46f")
  });
}

// Sacode o arbusto manualmente (ex.: outro jogador ou animal passando, golpe, colheita)
export function agitarArbusto(obj, now = Date.now()) {
  const e = estadoArbusto(obj, now);
  e.forca = 1;
  for (let i = 0; i < 4; i++) soltarFolha(e, obj, now);
}

function atualizarArbusto(obj, now) {
  const e = estadoArbusto(obj, now);
  const bruto = now - e.t;
  const dt = Math.min(64, Math.max(0, bruto));
  const oldPx = e.px, oldPy = e.py;
  e.t = now; e.px = player.x; e.py = player.y;
  e.forca *= Math.exp(-dt / 260);
  // bruto > 250ms = arbusto voltando para a tela: ignora o deslocamento acumulado
  const rLim = obj.r + 12;
  const dx = player.x - obj.x, dy = player.y - obj.y;
  let mexeu = bruto < 250 && Math.abs(dx) < rLim && Math.abs(dy) < rLim &&
      (dx * dx + dy * dy < rLim * rLim) &&
      Math.hypot(player.x - oldPx, player.y - oldPy) > 0.3;

  if (!mexeu) {
    for (const id in otherPlayers) {
      const op = otherPlayers[id];
      if (!op || op.dead || !op.isMoving) continue;
      const odx = op.x - obj.x, ody = op.y - obj.y;
      if (Math.abs(odx) < rLim && Math.abs(ody) < rLim && odx * odx + ody * ody < rLim * rLim) {
        mexeu = true;
        break;
      }
    }
  }

  if (mexeu) {
    e.forca = 1;
    if (now >= e.proxima) {
      soltarFolha(e, obj, now);
      e.proxima = now + (isLowPerf ? 220 : 90);
    }
  }
  return e;
}

function desenharFolhasCaindo(e, now, cLeft, cTop) {
  if (!e.folhas.length) return;
  const aOld = ctx.globalAlpha;
  for (let i = e.folhas.length - 1; i >= 0; i--) {
    const f = e.folhas[i];
    const t = (now - f.nasc) / f.vida;
    if (t >= 1) { e.folhas.splice(i, 1); continue; }
    const s = (now - f.nasc) / 1000;
    ctx.save();
    ctx.translate(
      f.x - cLeft + f.vx * s * (1 - t * 0.4) + Math.sin(s * 9 + f.rot) * 4,
      f.y - cTop + f.vy * s + 55 * s * s
    );
    ctx.rotate(f.rot + f.giro * s);
    ctx.globalAlpha = aOld * Math.min(1, (1 - t) * 2.5);
    ctx.fillStyle = f.cor;
    ctx.beginPath();
    ctx.moveTo(5.5, 0); ctx.quadraticCurveTo(0, -3.6, -5.5, 0); ctx.quadraticCurveTo(0, 3.6, 5.5, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = aOld;
}

const bushBodyCache = new Map();
const MAX_BUSH_CACHE = 128;

function obterSpriteArbusto(obj, r, rot, subArb, rotIdx) {
  const key = `${Math.round(r)}|${subArb}|${obj.variant || "none"}|${rotIdx}`;
  let entry = bushBodyCache.get(key);
  if (entry) return entry;
  const padTop = subArb === "swamp" ? Math.ceil(r * 1.85) : Math.ceil(r * 1.35);
  const pad = Math.ceil(r * 1.35);
  const W = pad * 2;
  const H = padTop + pad;
  const cv = criarCanvas(W * COPA_ESC, H * COPA_ESC);
  const g = cv.getContext('2d');
  g.scale(COPA_ESC, COPA_ESC);
  const bx = pad, by = padTop;

  if (subArb === "swamp") {
    g.strokeStyle = "#6f7d2b"; g.lineWidth = 2.6; g.lineCap = "round";
    g.beginPath();
    for (let k = -2; k <= 2; k++) {
      g.moveTo(bx + k * r * 0.3, by);
      g.lineTo(bx + k * r * 0.45, by - r * (1.55 - Math.abs(k) * 0.16));
    }
    g.stroke();
    g.fillStyle = "#6b3f1d";
    g.beginPath();
    for (let k = -2; k <= 2; k++) {
      const tx = bx + k * r * 0.45, ty = by - r * (1.55 - Math.abs(k) * 0.16);
      g.moveTo(tx + 5, ty);
      g.ellipse(tx, ty, 5, 14, k * 0.1, 0, Math.PI * 2);
    }
    g.fill();
  }

  const ehNeveArb = obj.variant === "snow";
  const lobes = 10;
  g.fillStyle = subArb === "swamp" ? "#4c5f1f" : (subArb === "tundra" ? "#8a7a3d" : (subArb === "gelo" ? "#5f97a6" : (ehNeveArb ? "#2a6e61" : "#1f7a3a")));
  g.strokeStyle = subArb === "swamp" ? "#2b370e" : (subArb === "tundra" ? "#4f4418" : (subArb === "gelo" ? "#2f5f6d" : (ehNeveArb ? "#19453d" : "#134d24")));
  g.lineWidth = 2.5;
  g.beginPath();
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
    if (l === 0) g.moveTo(x0, y0);
    g.quadraticCurveTo(xCtrl, yCtrl, x1, y1);
  }
  g.closePath();
  g.fill();
  g.stroke();

  if (obj.variant === "flowered") {
    const baseCor = Math.abs(Math.floor(obj.x));
    for (let k = 0; k < 7; k++) {
      const fa = rot + k * 0.9;
      const fd = r * (0.28 + (k % 3) * 0.2);
      const fx = bx + Math.cos(fa) * fd, fy = by + Math.sin(fa) * fd;
      g.fillStyle = CORES_FLORES_ARBUSTO[(baseCor + k) % CORES_FLORES_ARBUSTO.length];
      g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 1;
      g.beginPath(); g.arc(fx, fy, 4.8, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.fillStyle = "#f1c40f";
    g.beginPath();
    for (let k = 0; k < 7; k++) {
      const fa = rot + k * 0.9;
      const fd = r * (0.28 + (k % 3) * 0.2);
      const fx = bx + Math.cos(fa) * fd, fy = by + Math.sin(fa) * fd;
      g.moveTo(fx + 1.8, fy);
      g.arc(fx, fy, 1.8, 0, Math.PI * 2);
    }
    g.fill();
  } else if (obj.variant === "mossy") {
    g.fillStyle = "#33a354";
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const fa = rot + k * 1.57;
      const mx = bx + Math.cos(fa) * (r * 0.38), my = by + Math.sin(fa) * (r * 0.38);
      g.moveTo(mx + Math.cos(fa) * 7, my + Math.sin(fa) * 7);
      g.ellipse(mx, my, 7, 4.5, fa, 0, Math.PI * 2);
    }
    g.fill();
  } else if (ehNeveArb) {
    g.fillStyle = "rgba(236, 247, 255, 0.90)";
    g.beginPath();
    g.ellipse(bx - r * 0.14, by - r * 0.24, r * 0.56, r * 0.32, -0.2, 0, Math.PI * 2);
    g.moveTo(bx + r * 0.28 + r * 0.32, by - r * 0.06);
    g.ellipse(bx + r * 0.28, by - r * 0.06, r * 0.32, r * 0.20, 0.35, 0, Math.PI * 2);
    g.fill();
  } else if (obj.variant === "leafy") {
    g.fillStyle = "#145a32";
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const fa = rot + k * 1.25;
      g.moveTo(bx + Math.cos(fa) * (r * 0.65), by + Math.sin(fa) * (r * 0.65));
      g.lineTo(bx + Math.cos(fa + 0.3) * (r * 0.25), by + Math.sin(fa + 0.3) * (r * 0.25));
      g.lineTo(bx + Math.cos(fa - 0.3) * (r * 0.25), by + Math.sin(fa - 0.3) * (r * 0.25));
      g.closePath();
    }
    g.fill();
  }

  entry = { canvas: cv, W, H, cx: bx, cy: by, r, sub: subArb, variant: obj.variant };
  if (bushBodyCache.size >= MAX_BUSH_CACHE) {
    bushBodyCache.delete(bushBodyCache.keys().next().value);
  }
  bushBodyCache.set(key, entry);
  return entry;
}

export function desenharArbusto(obj, now, cLeft, cTop) {
      const bx = obj.x - cLeft;
      const by = obj.y - cTop;
      const rotIdx = Math.abs(Math.floor(obj.x * 13 + obj.y * 7)) & 7;
      const rot = rotIdx * (Math.PI / 4);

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

      const subArb = subBiomaDe(obj);

      // Sombra suave no chão
      ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
      ctx.beginPath();
      ctx.ellipse(bx, by + r * 0.25, r * 1.06, r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();

      // Vento + sacudida: a base fica presa no chão e o topo inclina
      const est = atualizarArbusto(obj, now);
      const vento = Math.sin(now * 0.002 + obj.x) * 0.045 + Math.sin(now * 0.0047 + obj.y) * 0.018;
      const tremor = Math.sin(now * 0.045) * 0.13 * est.forca;
      const baseY = by + r * 0.8;
      ctx.save();
      ctx.translate(bx, baseY);
      ctx.transform(1, 0, -(vento + tremor), 1 + Math.sin(now * 0.003 + obj.x) * 0.012, 0, 0);
      ctx.translate(-bx, -baseY);

      if (!obj.burning) {
        const spB = obterSpriteArbusto(obj, r, rot, subArb, rotIdx);
        ctx.drawImage(spB.canvas, bx - spB.cx, by - spB.cy, spB.W, spB.H);
      } else {
        // Silhueta dinâmica secando e escurecendo conforme queima
        const lobes = 10;
        ctx.fillStyle = burnProg < 0.35 ? "#5a7a2b" : (burnProg < 0.7 ? "#7a5c28" : "#4a3322");
        ctx.strokeStyle = "#2d1d12";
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
          for (let k = 0; k < 7; k++) {
            const fa = rot + k * 0.9;
            const fd = r * (0.28 + (k % 3) * 0.2);
            const fx = bx + Math.cos(fa) * fd, fy = by + Math.sin(fa) * fd;
            ctx.fillStyle = CORES_FLORES_ARBUSTO[(Math.abs(Math.floor(obj.x)) + k) % CORES_FLORES_ARBUSTO.length];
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
      }
      // Folhinhas em losango/V em 1 único fill (sem save/restore por folha)
      ctx.fillStyle = "#2d994c";
      ctx.beginPath();
      for (let f = 0; f < 3; f++) {
        const fa = rot + f * 2.1 + 0.4;
        const fx = bx + Math.cos(fa) * (r * 0.42);
        const fy = by + Math.sin(fa) * (r * 0.42);
        const ang = fa + Math.sin(now * 0.004 + f * 2 + obj.x) * 0.22;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        ctx.moveTo(fx + 6 * ca, fy + 6 * sa);
        ctx.lineTo(fx + 3 * sa, fy - 3 * ca);
        ctx.lineTo(fx - 5 * ca, fy - 5 * sa);
        ctx.lineTo(fx - 3 * sa, fy + 3 * ca);
        ctx.closePath();
      }
      ctx.fill();

      if (obj.hasFruit) {
        const fruitKey = obj.variant === "grape" ? "grape" : (obj.variant === "pepper" ? "pepper" : "blueberry");
        for (let k = 0; k < 3; k++) {
          const fx = bx + Math.cos(k * 2.1 + rot) * 18;
          const fy = by + Math.sin(k * 2.1 + rot) * 18;
          const pend = Math.sin(now * 0.003 + obj.x + k * 1.9) * (1.3 + est.forca * 3);
          desenharFrutaCacheada(fx + pend, fy, fruitKey, 0.58);
        }
      }
      ctx.restore();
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
      desenharFolhasCaindo(est, now, cLeft, cTop);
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

// ---- Plantações: cenoura, pimenta e uva com crescimento animado ----
const _plantas = new Map();
const faixa = (p, a, b) => clamp01((p - a) / (b - a));

function folha(x, y, ang, comp, larg, cor, borda) {
  if (comp <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(comp * 0.5, -larg, comp, 0);
  ctx.quadraticCurveTo(comp * 0.5, larg, 0, 0);
  ctx.fillStyle = cor; ctx.fill();
  ctx.strokeStyle = borda; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

const POS_CENOURAS = [[-9, 0.85], [1, 1], [10, 0.8]];
const POS_PIMENTAS = [[-10, 0.45], [9, 0.55], [1, 0.3]];
const POS_UVAS_FOLHAS = [[-13, 3.5], [-6, -2.2], [6, -0.9], [13, -0.1]];
const CACHO_UVAS = [[-4, 3], [0, 2.5], [4, 3], [-2, 6.5], [2, 6.5], [0, 10]];
const BRILHO_PLANTA_X = [-17, 16, 4];
const BRILHO_PLANTA_Y = [-8, -14, -27];

function plantaCenoura(p, v, cores) {
  // raiz alaranjada saindo da terra
  const raiz = faixa(p, 0.5, 1);
  if (raiz > 0) {
    ctx.fillStyle = "#e67e22"; ctx.strokeStyle = "#a04d0c"; ctx.lineWidth = 1.2;
    for (let c = 0; c < POS_CENOURAS.length; c++) {
      const x = POS_CENOURAS[c][0], t = POS_CENOURAS[c][1];
      const w = 4.6 * raiz * t;
      ctx.beginPath(); ctx.ellipse(x, 5, w, w * 0.95, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(x, 5 + w * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // ramas plumosas
  for (let c = 0; c < POS_CENOURAS.length; c++) {
    const x = POS_CENOURAS[c][0], t = POS_CENOURAS[c][1];
    for (let i = -1; i <= 1; i++) {
      const comp = (7 + p * 17) * t * (i ? 0.85 : 1);
      const ang = -Math.PI / 2 + i * 0.5 + v * (1 + i * 0.2) + x * 0.012;
      const tx = x + Math.cos(ang) * comp, ty = 3 - raiz * 2 + Math.sin(ang) * comp;
      ctx.strokeStyle = cores.haste; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, 3 - raiz * 2); ctx.lineTo(tx, ty); ctx.stroke();
      for (let j = 0.45; j <= 1; j += 0.27) {
        const fx = x + (tx - x) * j, fy = 3 - raiz * 2 + (ty - 3 + raiz * 2) * j;
        folha(fx, fy, ang - 0.8, comp * 0.32, 2.6, cores.folha, cores.borda);
        folha(fx, fy, ang + 0.8, comp * 0.32, 2.6, cores.folha, cores.borda);
      }
    }
  }
}

function plantaPimenta(p, v, cores, now) {
  const alt = 6 + p * 20;
  const topoX = Math.sin(v) * alt;
  ctx.strokeStyle = cores.haste; ctx.lineWidth = 1.5 + p * 1.5;
  ctx.beginPath(); ctx.moveTo(0, 5); ctx.quadraticCurveTo(0, 5 - alt * 0.5, topoX, 5 - alt); ctx.stroke();
  const n = 2 + Math.floor(faixa(p, 0.1, 0.65) * 7);
  for (let i = 0; i < n; i++) {
    const h = 0.3 + (i / 9) * 0.7;
    const lado = i % 2 ? 1 : -1;
    folha(topoX * h, 5 - alt * h, (lado > 0 ? -0.25 : Math.PI + 0.25) + v * 1.6 * lado, 6 + p * 9, 5.5, cores.folha, cores.borda);
  }
  folha(topoX, 5 - alt, -Math.PI / 2 + v * 2, 5 + p * 7, 4.5, cores.folha, cores.borda);
  const fr = faixa(p, 0.62, 1);
  if (fr <= 0) return;
  for (let i = 0; i < POS_PIMENTAS.length; i++) {
    const x = POS_PIMENTAS[i][0], h = POS_PIMENTAS[i][1];
    ctx.save();
    ctx.translate(x + topoX * h, 5 - alt * h);
    ctx.rotate(Math.sin(now * 0.003 + i * 2) * 0.16);
    ctx.scale(fr, fr);
    ctx.fillStyle = fr < 0.85 ? "#7cb342" : "#e53935";
    ctx.strokeStyle = fr < 0.85 ? "#33691e" : "#8e1b17"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-3, 0);
    ctx.quadraticCurveTo(-4.5, 8, 2.5, 13); ctx.quadraticCurveTo(3.5, 6, 3, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2e7d32"; ctx.fillRect(-3, -2.2, 6, 3);
    ctx.restore();
  }
}

function plantaUva(p, v, cores, now) {
  // estaca de madeira com travessa: a videira sobe e os cachos pendem
  ctx.strokeStyle = "#8b5a2b"; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(0, -25); ctx.moveTo(-15, -19); ctx.lineTo(15, -19); ctx.stroke();
  const sobe = faixa(p, 0, 0.45), abre = faixa(p, 0.35, 0.7);
  ctx.strokeStyle = cores.haste; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-3, 5);
  ctx.bezierCurveTo(8, 5 - 8 * sobe, -8, 5 - 17 * sobe, 1, 5 - 26 * sobe);
  if (abre > 0) {
    ctx.moveTo(-15 * abre, -20); ctx.quadraticCurveTo(0, -27, 15 * abre, -20);
  }
  ctx.stroke();
  folha(1, -2, -0.4 + v * 2, 5 + sobe * 6, 6, cores.folha, cores.borda);
  folha(-1, -10 * sobe, Math.PI + 0.4 + v * 2, 4 + sobe * 7, 6, cores.folha, cores.borda);
  if (abre > 0) {
    for (let i = 0; i < POS_UVAS_FOLHAS.length; i++) {
      const x = POS_UVAS_FOLHAS[i][0], ang = POS_UVAS_FOLHAS[i][1];
      folha(x * abre, -21, ang + v * 2.5, 11 * abre, 7, cores.folha, cores.borda);
    }
  }
  const fr = faixa(p, 0.62, 1);
  if (fr <= 0) return;
  const ladosUva = [-10, 10];
  for (let i = 0; i < ladosUva.length; i++) {
    const x = ladosUva[i];
    ctx.save();
    ctx.translate(x, -18);
    ctx.rotate(Math.sin(now * 0.0025 + i * 2.4) * 0.14 + v);
    ctx.scale(fr, fr);
    ctx.fillStyle = fr < 0.85 ? "#9ccc65" : "#8e44ad";
    ctx.strokeStyle = fr < 0.85 ? "#33691e" : "#4a1f60"; ctx.lineWidth = 1;
    for (let k = 0; k < CACHO_UVAS.length; k++) {
      ctx.beginPath(); ctx.arc(CACHO_UVAS[k][0], CACHO_UVAS[k][1], 2.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}

function plantaMacieira(p, v, cores, ready) {
  const h = 10 + p * 22;
  const gx = Math.sin(v) * (4 + p * 6);
  ctx.strokeStyle = "#5d4037";
  ctx.lineWidth = 3 + p * 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.quadraticCurveTo(gx * 0.4, 6 - h * 0.5, gx, 6 - h);
  ctx.stroke();

  const rc = 7 + p * 14;
  ctx.fillStyle = cores.folha;
  ctx.strokeStyle = cores.borda;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(gx, 4 - h, rc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (p > 0.5) {
    ctx.fillStyle = "#57c46f";
    ctx.beginPath();
    ctx.arc(gx - rc * 0.28, 2 - h, rc * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  if (ready || p > 0.78) {
    desenharFrutaCacheada(gx + rc * 0.32, 5 - h, "apple", 0.52);
  }
}

function plantaGenerica(p, v, cores) {
  const r = 7 + p * 11;
  for (let i = 0; i < 9; i++) {
    const ang = -Math.PI + (i / 8) * Math.PI + v * 1.5;
    folha(0, 4, ang, r * (i % 2 ? 1 : 1.25), r * 0.42, cores.folha, cores.borda);
  }
}

export function preAquecerVegetacao(px, py) {
  const cx0 = Math.floor((px - 900) / 500), cx1 = Math.floor((px + 900) / 500);
  const cy0 = Math.floor((py - 900) / 500), cy1 = Math.floor((py + 900) / 500);
  let temPalmeira = false;
  if (state.mapResGrid) {
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const cell = state.mapResGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) {
          const obj = cell[k];
          if (!obj || !obj.alive) continue;
          if (obj.type === "tree") {
            const grande = Boolean(obj.grande || obj.color === "#1b5e20");
            const sub = subBiomaDe(obj);
            const ehPantano = sub === "swamp";
            const ehBetula = sub === "betulas" && !grande;
            const ehPinheiro = !ehPantano && !ehBetula && Boolean(grande || obj.snowy);
            const copaNevada = Boolean(obj.snowy) && !ehBetula;
            const seed = Math.abs(Math.floor(obj.x * 3 + obj.y * 7));
            obterCopa(obj.color, obj.r, seed % 4, ehPinheiro, copaNevada, ehPantano);
          } else if (obj.type === "palm" && !temPalmeira) {
            temPalmeira = true;
            for (let ci = 0; ci < 3; ci++) {
              obterFolhaPalmeira(true, ci);
              obterFolhaPalmeira(false, ci);
            }
          }
        }
      }
    }
  }
  if (state.bushGrid) {
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const cell = state.bushGrid.get(cx + "," + cy);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k++) {
          const b = cell[k];
          if (!b || b.dead) continue;
          const rotIdx = Math.abs(Math.floor(b.x * 13 + b.y * 7)) & 7;
          obterSpriteArbusto(b, b.r, rotIdx * (Math.PI / 4), subBiomaDe(b), rotIdx);
        }
      }
    }
  }
}

export function desenharPlantacao(res, now, cLeft, cTop) {
  const rx = res.x - cLeft;
  const ry = res.y - cTop;
  const alvo = res.ready ? 1 : Math.min(1, (res.growTimer || 0) / (res.growTime || 55));
  const burnP = res.burning ? clamp01((now - (res.burnStart || now)) / (res.burnDuration || 10000)) : 0;

  // suaviza o crescimento (o timer anda aos saltos) e dá um "pulinho" ao mudar de fase
  const fase = res.ready ? 3 : (alvo < 0.18 ? 0 : (alvo < 0.62 ? 1 : 2));
  if (!res._animPlanta) {
    res._animPlanta = { p: alvo, t: now, fase, pulo: -1e9 };
  }
  const e = res._animPlanta;
  const dt = Math.min(64, Math.max(0, now - e.t));
  e.t = now;
  e.p = alvo < e.p ? alvo : e.p + (alvo - e.p) * (1 - Math.exp(-dt / 350));
  if (fase > e.fase) e.pulo = now;
  e.fase = fase;
  const tp = clamp01((now - e.pulo) / 600);
  const mola = Math.sin(tp * Math.PI * 3) * (1 - tp) * 0.22;

  ctx.save();
  ctx.translate(rx, ry);

  // canteiro de terra revirada
  ctx.fillStyle = res.fertile ? "#3e2723" : "#5d4037";
  ctx.strokeStyle = res.fertile ? "#26a69a" : "#3e2723";
  ctx.lineWidth = res.fertile ? 1.6 : 1.2;
  ctx.beginPath(); ctx.ellipse(0, 5, 22, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-16, 3); ctx.quadraticCurveTo(0, 7, 16, 3);
  ctx.moveTo(-13, 9); ctx.quadraticCurveTo(0, 13, 13, 9); ctx.stroke();

  const vento = Math.sin(now * 0.002 + res.x) * 0.07 + Math.sin(now * 0.0047 + res.y) * 0.025;
  const cores = res.burning
    ? (burnP < 0.5
      ? { folha: "#8a6a2c", borda: "#4a3515", haste: "#6d5322" }
      : { folha: "#4a3322", borda: "#2d1d12", haste: "#3a281a" })
    : { folha: "#2faa55", borda: "#155c2b", haste: "#3f7d2c" };
  if (res._plantaTipo === undefined) {
    const id = String(res.fruitId || "");
    res._plantaTipo = /carrot|cenoura/i.test(id) ? 1 : (/pepper|pimenta/i.test(id) ? 2 : (/grape|uva/i.test(id) ? 3 : (/apple|maca/i.test(id) ? 4 : 0)));
  }
  const p = e.p;

  ctx.save();
  ctx.translate(0, 5);
  ctx.scale((1 - mola * 0.6) * (1 - burnP * 0.3), (1 + mola) * (1 - burnP * 0.3));
  ctx.translate(0, -5);
  ctx.lineCap = "round";
  if (p < 0.18) { // broto: duas folhinhas saindo da semente
    const s = 0.25 + faixa(p, 0, 0.18) * 0.75;
    ctx.fillStyle = "#d7b98a";
    ctx.beginPath(); ctx.ellipse(0, 5, 3.5, 2.3, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cores.haste; ctx.lineWidth = 2;
    const tx = vento * 14, ty = 5 - 10 * s;
    ctx.beginPath(); ctx.moveTo(0, 5); ctx.quadraticCurveTo(0, 0, tx, ty); ctx.stroke();
    folha(tx, ty, -0.5 + vento, 9 * s, 5 * s, cores.folha, cores.borda);
    folha(tx, ty, Math.PI + 0.5 + vento, 9 * s, 5 * s, cores.folha, cores.borda);
  } else if (res._plantaTipo === 1) plantaCenoura(p, vento, cores);
  else if (res._plantaTipo === 2) plantaPimenta(p, vento, cores, now);
  else if (res._plantaTipo === 3) plantaUva(p, vento, cores, now);
  else if (res._plantaTipo === 4) plantaMacieira(p, vento, cores, res.ready);
  else {
    plantaGenerica(p, vento, cores);
    if (res.ready) desenharFrutaCacheada(Math.sin(vento * 4) * 2, -3, res.fruitId || "blueberry", 0.58);
  }
  ctx.restore();

  if (res.burning) {
    const fogoF = Math.max(0.1, 1 - burnP);
    const balP = Math.sin(now * 0.008 + res.x) * 3 * fogoF;
    desenharGotaChama(0, 4, 11 * fogoF, 26 * fogoF, balP, "#e65100");
    desenharGotaChama(0, 4, 6 * fogoF, 16 * fogoF, balP * 0.6, "#ff9800");
  } else if (res.ready) { // brilhos avisando que dá para colher
    ctx.fillStyle = "#fff6b0";
    for (let i = 0; i < 3; i++) {
      const t = (now * 0.0007 + i / 3 + res.x * 0.01) % 1;
      const s = Math.sin(t * Math.PI) * 3.6;
      const x = BRILHO_PLANTA_X[i], y = BRILHO_PLANTA_Y[i] - t * 5;
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
      ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-14, 18, 28, 4);
    ctx.fillStyle = res.fertile ? "#4dd0e1" : "#8bc34a";
    ctx.fillRect(-14, 18, 28 * p, 4);
  }
  ctx.restore();
}
