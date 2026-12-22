// 🎨 Gera public/favicon-32.png, public/icon-192.png, public/icon-512.png e public/og-image.png
// Estilo Mope.io: SOMENTE o Player do Zumi.io bem grande e nítido!
import fs from "fs";
import path from "path";
import zlib from "zlib";

// Escolha o fundo dos ícones: "transparente" | "branco" | "jogo"
const MODO_FUNDO = "transparente";

const publicDir = path.resolve(process.cwd(), "public");
fs.mkdirSync(publicDir, { recursive: true });

// ── Codificador PNG puro ────────────────────────────────────────────────────
const CRC_TAB = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TAB[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TAB[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const tb = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0);
  return Buffer.concat([len, tb, data, crc]);
}
function salvarPNG(filePath, w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const r = y * (w * 4 + 1);
    raw[r] = 0;
    rgba.copy(raw, r + 1, y * w * 4, (y + 1) * w * 4);
  }
  const png = Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
  console.log("✅ Gerado:", path.relative(process.cwd(), filePath));
}

// ── Primitivas RGBA (suporte correto a fundo transparente) ──────────────────
function blend(buf, w, h, x, y, r, g, b, a = 255) {
  if (x < 0 || x >= w || y < 0 || y >= h || a <= 0) return;
  const i = (y * w + x) * 4;
  const sa = a / 255;
  const da = buf[i + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  buf[i]     = Math.round((r * sa + buf[i] * da * (1 - sa)) / outA);
  buf[i + 1] = Math.round((g * sa + buf[i + 1] * da * (1 - sa)) / outA);
  buf[i + 2] = Math.round((b * sa + buf[i + 2] * da * (1 - sa)) / outA);
  buf[i + 3] = Math.round(outA * 255);
}
function circulo(buf, w, h, cx, cy, rad, r, g, b, a = 255) {
  const x0 = Math.floor(cx - rad - 1), x1 = Math.ceil(cx + rad + 1);
  const y0 = Math.floor(cy - rad - 1), y1 = Math.ceil(cy + rad + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= rad + 0.7) {
        const aa = d <= rad - 0.5 ? a : Math.round(a * Math.max(0, Math.min(1, rad + 0.7 - d)));
        blend(buf, w, h, x, y, r, g, b, aa);
      }
    }
  }
}
function anel(buf, w, h, cx, cy, rad, esp, r, g, b, a = 255) {
  const rOut = rad + esp * 0.5, rIn = Math.max(0, rad - esp * 0.5);
  const x0 = Math.floor(cx - rOut - 1), x1 = Math.ceil(cx + rOut + 1);
  const y0 = Math.floor(cy - rOut - 1), y1 = Math.ceil(cy + rOut + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d >= rIn - 0.6 && d <= rOut + 0.6) {
        const aa = Math.min(1, d - (rIn - 0.6), (rOut + 0.6) - d);
        blend(buf, w, h, x, y, r, g, b, Math.round(a * Math.max(0, aa)));
      }
    }
  }
}
function glow(buf, w, h, cx, cy, rad, r, g, b, maxAlpha) {
  const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(w - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(h - 1, Math.ceil(cy + rad));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy) / rad;
      if (d < 1) {
        const f = (1 - d) * (1 - d);
        blend(buf, w, h, x, y, r, g, b, Math.round(maxAlpha * f));
      }
    }
  }
}

function pintarFundoIcone(buf, w, h) {
  if (MODO_FUNDO === "transparente") return;
  if (MODO_FUNDO === "branco") {
    for (let i = 0; i < buf.length; i += 4) {
      buf[i] = 255; buf[i + 1] = 255; buf[i + 2] = 255; buf[i + 3] = 255;
    }
    return;
  }
  // fundo "jogo" (grama)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x / w - 0.5, y / h - 0.5);
      const luz = Math.max(0, 1 - d * 0.85);
      blend(buf, w, h, x, y, Math.round(36 + luz * 22), Math.round(104 + luz * 44), Math.round(48 + luz * 18), 255);
    }
  }
}

// ── Somente o Player ocupando quase 100% do ícone ───────────────────────────
function desenharSomentePlayer(buf, w, h, px, py, r, ang) {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const rot = (lx, ly) => [px + lx * cos - ly * sin, py + lx * sin + ly * cos];

  // Sombra sutil embaixo
  circulo(buf, w, h, px + r * 0.08, py + r * 0.10, r * 1.04, 0, 0, 0, 55);

  // Corpo oficial do player (#e8d0aa -> #c9a878, contorno #3a3a3a)
  circulo(buf, w, h, px, py, r, 201, 168, 120, 255);
  glow(buf, w, h, px - r * 0.28, py - r * 0.28, r * 0.98, 232, 208, 170, 240);
  circulo(buf, w, h, px - r * 0.28, py - r * 0.30, r * 0.38, 255, 255, 255, 48);
  anel(buf, w, h, px, py, r, Math.max(2.2, r * 0.14), 50, 50, 50, 255);

  // Duas mãos (#d9bd94 com contorno #3a3a3a)
  const [m1x, m1y] = rot(r * 0.92, -r * 0.68);
  const [m2x, m2y] = rot(r * 0.92,  r * 0.68);
  for (const [mx, my] of [[m1x, m1y], [m2x, m2y]]) {
    circulo(buf, w, h, mx, my, r * 0.35, 217, 189, 148, 255);
    circulo(buf, w, h, mx - r * 0.08, my - r * 0.08, r * 0.13, 255, 255, 255, 55);
    anel(buf, w, h, mx, my, r * 0.35, Math.max(1.8, r * 0.12), 50, 50, 50, 255);
  }
}

function gerarIcone(size) {
  const buf = Buffer.alloc(size * size * 4);
  pintarFundoIcone(buf, size, size);
  // Preenche ~91% do espaço do ícone!
  desenharSomentePlayer(buf, size, size, size * 0.42, size * 0.56, size * 0.35, -0.55);
  return buf;
}

const GLYPHS = {
  Z: ["11111", "00010", "00100", "01000", "11111"],
  U: ["10001", "10001", "10001", "10001", "01110"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  I: ["111", "010", "010", "010", "111"],
  ".": ["0", "0", "0", "0", "1"],
  O: ["01110", "10001", "10001", "10001", "01110"]
};
function desenharTextoLogo(buf, w, h, texto, startX, startY, pxSize) {
  let cx = startX;
  for (const ch of texto) {
    const g = GLYPHS[ch];
    if (!g) { cx += pxSize * 2; continue; }
    for (let row = 0; row < g.length; row++) {
      for (let col = 0; col < g[row].length; col++) {
        if (g[row][col] !== "1") continue;
        const bx = cx + col * pxSize, by = startY + row * pxSize;
        for (let yy = 0; yy < pxSize - 1; yy++) {
          for (let xx = 0; xx < pxSize - 1; xx++) {
            blend(buf, w, h, bx + xx + 4, by + yy + 5, 0, 0, 0, 160);
            blend(buf, w, h, bx + xx, by + yy, 240, 255, 245, 255);
          }
        }
      }
    }
    cx += (g[0].length + 1) * pxSize;
  }
}

function retanguloRotacionado(buf, w, h, cx, cy, comp, larg, ang, r, g, b, a = 255) {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const meiaC = comp * 0.5, meiaL = larg * 0.5;
  const bound = Math.ceil(Math.hypot(meiaC, meiaL)) + 2;
  const x0 = Math.max(0, Math.floor(cx - bound)), x1 = Math.min(w - 1, Math.ceil(cx + bound));
  const y0 = Math.max(0, Math.floor(cy - bound)), y1 = Math.min(h - 1, Math.ceil(cy + bound));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx, dy = y - cy;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      if (Math.abs(lx) <= meiaC && Math.abs(ly) <= meiaL) {
        blend(buf, w, h, x, y, r, g, b, a);
      }
    }
  }
}

function desenharArvoreFloresta(buf, w, h, tx, ty, r, comMacas = false) {
  circulo(buf, w, h, tx + r * 0.14, ty + r * 0.16, r * 1.05, 0, 0, 0, 62);
  circulo(buf, w, h, tx, ty, r * 0.28, 101, 67, 33, 255);
  anel(buf, w, h, tx, ty, r * 0.28, 3, 62, 39, 35, 255);

  const lobos = 7;
  for (let i = 0; i < lobos; i++) {
    const a = (Math.PI * 2 / lobos) * i + 0.3;
    circulo(buf, w, h, tx + Math.cos(a) * r * 0.44, ty + Math.sin(a) * r * 0.44, r * 0.56, 29, 108, 47, 255);
  }
  circulo(buf, w, h, tx, ty, r * 0.72, 39, 142, 62, 255);
  circulo(buf, w, h, tx - r * 0.16, ty - r * 0.16, r * 0.46, 56, 174, 79, 255);
  circulo(buf, w, h, tx - r * 0.22, ty - r * 0.22, r * 0.22, 92, 204, 108, 110);
  anel(buf, w, h, tx, ty, r * 0.88, 2.5, 20, 74, 32, 160);

  if (comMacas) {
    const macas = [[-0.32, -0.18], [0.28, -0.26], [0.16, 0.30], [-0.18, 0.28]];
    for (let i = 0; i < macas.length; i++) {
      const ax = tx + macas[i][0] * r, ay = ty + macas[i][1] * r;
      circulo(buf, w, h, ax, ay, Math.max(5, r * 0.10), 229, 57, 53, 255);
      circulo(buf, w, h, ax - r * 0.03, ay - r * 0.03, Math.max(2, r * 0.035), 255, 180, 180, 170);
    }
  }
}

function desenharArbustoFloresta(buf, w, h, bx, by, r, corFruta) {
  circulo(buf, w, h, bx + 4, by + 5, r * 0.98, 0, 0, 0, 50);
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 / 6) * i + 0.2;
    circulo(buf, w, h, bx + Math.cos(a) * r * 0.40, by + Math.sin(a) * r * 0.40, r * 0.48, 34, 122, 54, 255);
  }
  circulo(buf, w, h, bx, by, r * 0.62, 46, 152, 68, 255);
  if (corFruta) {
    const pontos = [[-0.32, -0.14], [0.24, -0.26], [0.30, 0.18], [-0.12, 0.30], [0.02, -0.05]];
    for (let i = 0; i < pontos.length; i++) {
      circulo(buf, w, h, bx + pontos[i][0] * r, by + pontos[i][1] * r, Math.max(4, r * 0.14), corFruta[0], corFruta[1], corFruta[2], 255);
    }
  }
}

function desenharPedraFloresta(buf, w, h, rx, ry, r) {
  circulo(buf, w, h, rx + 5, ry + 6, r * 0.98, 0, 0, 0, 52);
  circulo(buf, w, h, rx, ry, r, 118, 126, 134, 255);
  circulo(buf, w, h, rx - r * 0.18, ry - r * 0.18, r * 0.62, 154, 162, 170, 255);
  anel(buf, w, h, rx, ry, r, 3, 62, 68, 74, 255);
}

function desenharFogueiraFloresta(buf, w, h, fx, fy, r) {
  glow(buf, w, h, fx, fy, r * 3.8, 255, 138, 35, 115);
  circulo(buf, w, h, fx, fy, r * 0.95, 55, 42, 32, 220);
  retanguloRotacionado(buf, w, h, fx, fy, r * 1.9, r * 0.34, 0.55, 121, 85, 72, 255);
  retanguloRotacionado(buf, w, h, fx, fy, r * 1.9, r * 0.34, -0.55, 109, 76, 65, 255);
  retanguloRotacionado(buf, w, h, fx, fy, r * 1.8, r * 0.30, 1.57, 93, 64, 55, 255);
  circulo(buf, w, h, fx, fy, r * 0.62, 255, 109, 0, 245);
  circulo(buf, w, h, fx - r * 0.08, fy - r * 0.08, r * 0.42, 255, 196, 0, 245);
  circulo(buf, w, h, fx, fy - r * 0.06, r * 0.22, 255, 245, 157, 255);
}

function gerarOgCapa(w = 1200, h = 630) {
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x / w - 0.5, y / h - 0.55);
      const luz = Math.max(0, 1 - d * 0.90);
      blend(buf, w, h, x, y, Math.round(32 + luz * 26), Math.round(98 + luz * 46), Math.round(44 + luz * 20), 255);
    }
  }

  // Manchas suaves de grama e detalhes no chao da floresta
  let s = 1337;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 42; i++) {
    circulo(buf, w, h, rnd() * w, rnd() * h, 18 + rnd() * 34, 42, 128, 56, 36);
  }
  for (let i = 0; i < 95; i++) {
    const gx = rnd() * w, gy = rnd() * h;
    retanguloRotacionado(buf, w, h, gx, gy, 10 + rnd() * 8, 2.5, (rnd() - 0.5) * 1.4, 34, 105, 44, 145);
  }

  // Gravetos e pedras espalhados pela clareira
  retanguloRotacionado(buf, w, h, 360, 485, 34, 6, 0.42, 125, 86, 54, 255);
  retanguloRotacionado(buf, w, h, 695, 535, 30, 5.5, -0.35, 118, 80, 48, 255);
  desenharPedraFloresta(buf, w, h, 285, 410, 32);
  desenharPedraFloresta(buf, w, h, 935, 325, 36);

  // Arbustos com frutas da floresta
  desenharArbustoFloresta(buf, w, h, 225, 535, 44, [79, 110, 247]);
  desenharArbustoFloresta(buf, w, h, 985, 515, 46, [108, 92, 231]);
  desenharArbustoFloresta(buf, w, h, 835, 225, 38, [255, 65, 54]);

  // Fogueira proxima ao jogador na clareira
  desenharFogueiraFloresta(buf, w, h, 775, 435, 34);

  // Arvores em volta formando a clareira da floresta
  desenharArvoreFloresta(buf, w, h, 95, 125, 108, true);
  desenharArvoreFloresta(buf, w, h, 1095, 130, 112, false);
  desenharArvoreFloresta(buf, w, h, 75, 360, 96, false);
  desenharArvoreFloresta(buf, w, h, 1125, 390, 98, true);
  desenharArvoreFloresta(buf, w, h, 145, 595, 92, false);
  desenharArvoreFloresta(buf, w, h, 1065, 595, 94, false);
  desenharArvoreFloresta(buf, w, h, 265, 210, 74, true);
  desenharArvoreFloresta(buf, w, h, 955, 185, 76, false);

  // Jogador no centro da clareira da floresta
  desenharSomentePlayer(buf, w, h, 535, 415, 118, -0.35);

  // Faixa superior sutil e logo ZUMI.IO legivel
  for (let y = 0; y < 185; y++) {
    const a = Math.round(110 * (1 - y / 185));
    for (let x = 0; x < w; x++) blend(buf, w, h, x, y, 8, 16, 26, a);
  }
  desenharTextoLogo(buf, w, h, "ZUMI.IO", 315, 58, 16);
  return buf;
}

salvarPNG(path.join(publicDir, "favicon-32.png"), 32, 32, gerarIcone(32));
salvarPNG(path.join(publicDir, "icon-192.png"), 192, 192, gerarIcone(192));
salvarPNG(path.join(publicDir, "icon-512.png"), 512, 512, gerarIcone(512));
salvarPNG(path.join(publicDir, "og-image.png"), 1200, 630, gerarOgCapa(1200, 630));