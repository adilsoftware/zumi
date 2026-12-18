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

function gerarOgCapa(w = 1200, h = 630) {
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x / w - 0.5, y / h - 0.5);
      const luz = Math.max(0, 1 - d * 0.85);
      blend(buf, w, h, x, y, Math.round(36 + luz * 22), Math.round(104 + luz * 44), Math.round(48 + luz * 18), 255);
    }
  }
  desenharSomentePlayer(buf, w, h, 560, 405, 138, -0.55);
  desenharTextoLogo(buf, w, h, "ZUMI.IO", 315, 65, 16);
  return buf;
}

salvarPNG(path.join(publicDir, "favicon-32.png"), 32, 32, gerarIcone(32));
salvarPNG(path.join(publicDir, "icon-192.png"), 192, 192, gerarIcone(192));
salvarPNG(path.join(publicDir, "icon-512.png"), 512, 512, gerarIcone(512));
salvarPNG(path.join(publicDir, "og-image.png"), 1200, 630, gerarOgCapa(1200, 630));