// 🎨 Desenho dos zumbis (todos os tipos e mutações)
import { ajustarCor, corParaRGB, seedEstavel } from './utils.js';
import { ctx, state } from '../state.js';
import { desenharSombraSuave, warmGlowCanvas } from './sprites.js';

export function desenharZumbi(rx, ry, z, now) {
  ctx.save();
  ctx.translate(rx, ry);
  desenharSombraSuave(z.r * 0.18, z.r * 0.55, z.r * 2.5, z.r * 1.15, 0.85);

  if (z.hp < (z.maxHp || 150)) {
    const maxHpVal = z.maxHp || 150;
    const barW = z.r * 1.8;
    const barH = 5;
    const yBarra = -z.r - 12;

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-barW / 2, yBarra, barW, barH);

    const preenchimento = (z.hp / maxHpVal) * barW;
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-barW / 2, yBarra, preenchimento, barH);
  }

  ctx.rotate(z.angle || 0);
  
  if (z.type === "fire_boss" || z.mutation === "fire") {
    const aOld = ctx.globalAlpha;
    ctx.globalAlpha = aOld * (z.type === "fire_boss" ? 0.65 : 0.42);
    const szB = z.r * (z.type === "fire_boss" ? 4.4 : 3.2);
    ctx.drawImage(warmGlowCanvas, -szB / 2, -szB / 2, szB, szB);
    ctx.globalAlpha = aOld;
  }
  let bodyColor, armColor, handColor, eyeColor;
  if (z.type === "blood") {
    bodyColor = "#800000";
    armColor = "#a12222";
    handColor = "#5c1010";
    eyeColor = "#f1c40f";
  } else {
    bodyColor = state.isBloodMoon ? "#27ae60" : "#218c4d";
    armColor = "#2ecc71";
    handColor = "#1e824c";
    eyeColor = "#ffffff";
  }

  if (z.type === "bomber") {
    bodyColor = "#c0661a"; armColor = "#e67e22"; handColor = "#8a3b0b"; eyeColor = "#ffeb3b";
    if (z.fuse !== undefined && z.fuse >= 0 && Math.floor(now / 90) % 2 === 0) {
      bodyColor = "#ffffff"; armColor = "#ffe0b2";
    }
  } else if (z.type === "brute") {
    bodyColor = "#3f5b4a"; armColor = "#5f7f6b"; handColor = "#2b3f33"; eyeColor = "#ff5252";
  } else if (z.type === "runner") {
    bodyColor = "#8bab3a"; armColor = "#b5d44a"; handColor = "#6b8a24"; eyeColor = "#ffffff";
  }

  if (z.type === "runner" && z.mutation === "blue_dash") {
    bodyColor = "#3d85a8"; armColor = "#5ca8c9"; handColor = "#265c78"; eyeColor = "#e0f7fa";
  }
  if (z.type === "normal" && z.mutation === "radioactive") {
    bodyColor = "#388e3c"; armColor = "#76ff03"; handColor = "#2e7d32"; eyeColor = "#ccff90";
  }
  if (z.mutation === "fire") {
    bodyColor = "#e65100"; armColor = "#ff9100"; handColor = "#bf360c"; eyeColor = "#fff176";
  }
  if (z.type === "fire_boss") {
    bodyColor = "#4a1206"; armColor = "#ff6d00"; handColor = "#bf360c"; eyeColor = "#fff59d";
  }
  if (z.type === "brute" && z.mutation === "purple_titan") {
    bodyColor = "#6a1b9a"; armColor = "#8e24aa"; handColor = "#4a148c"; eyeColor = "#ea80fc";
  }
  if (z.bloodTint && z.type !== "blood") {
    const tingir = (hex, f) => {
      const rgb = corParaRGB(hex);
      if (!rgb) return hex;
      return `rgb(${Math.round(rgb[0] + (190 - rgb[0]) * f)},${Math.round(rgb[1] * (1 - f * 0.55))},${Math.round(rgb[2] * (1 - f * 0.55))})`;
    };
    bodyColor = tingir(bodyColor, 0.45);
    armColor = tingir(armColor, 0.40);
    handColor = tingir(handColor, 0.45);
    if (!z.mutation) eyeColor = "#ff5252";
  }
  if (z.isLeader) {
    eyeColor = "#ff1744";
  }
  if (z.isMad) {
    eyeColor = "#00ff66";
  }

  const sd = seedEstavel(z);
  if (!z.mutation && (z.type === "normal" || z.type === "runner")) {
    const tomVerde = ((sd % 5) - 2) * 0.045; // leve variação natural de verde (-9%..+9%)
    if (tomVerde !== 0) bodyColor = ajustarCor(bodyColor, tomVerde);
  }
  let clothesColor = null;
  if (z.clothesVariant > 0) {
    const coresRoupas = [
      null,
      "#4b3b8c", // jaqueta roxa
      "#962d2d", // camisa vermelha
      "#2d2d2d", // casaco escuro
      "#e67e22", // colete laranja
      "#d35400", // jaqueta ferrugem
      "#1abc9c", // camisa turquesa
      "#eceff1"  // jaleco branco
    ];
    clothesColor = coresRoupas[z.clothesVariant];
  }

  const semAcessorios = !clothesColor; // 50% dos zumbis vêm limpos, sem roupa nem acessório
  const temMochila = !semAcessorios && (sd % 5 === 0) && z.type !== "bomber" && z.type !== "brute";
  const chapVariant = semAcessorios ? -1 : (sd % 10);


  // Mochila nas costas (desenhada atrás do corpo)
  if (temMochila) {
    const corMochila = (sd % 2 === 0) ? "#5d4037" : "#455a64";
    ctx.fillStyle = corMochila;
    ctx.strokeStyle = "#212121";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-z.r - 5, -10, 10, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ajustarCor(corMochila, 0.18);
    ctx.fillRect(-z.r - 4, -7, 4, 14);
  }

  const swing = (z.attackProgress || 0) * 14;

  // Mãos gigantes + manga da roupa quando estiver vestido
  [1, -1].forEach(lado => {
    ctx.save();
    ctx.translate(z.r - 5 + swing, 13 * lado);
    if (clothesColor) {
      ctx.fillStyle = ajustarCor(clothesColor, -0.15);
      ctx.beginPath();
      ctx.arc(-4, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = armColor;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = handColor;
    ctx.beginPath();
    ctx.arc(3, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Corpo central
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = "#144d24";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, z.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (z.type === "spitter" || (z.type === "normal" && z.mutation === "radioactive")) {
    ctx.fillStyle = z.mutation === "radioactive" ? "rgba(118, 255, 3, 0.72)" : "rgba(46, 204, 113, 0.4)";
    ctx.beginPath();
    ctx.arc(0, 0, z.r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mutação radioativa bem visível atrás do corpo (principalmente no Cuspidor com dardo)
  if (z.mutation === "radioactive") {
    const aOld = ctx.globalAlpha;
    ctx.globalAlpha = aOld * (0.28 + 0.14 * Math.sin(now * 0.008 + sd));
    ctx.fillStyle = "#76ff03";
    ctx.beginPath(); ctx.arc(0, 0, z.r * (z.hasDart ? 1.55 : 1.35), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = aOld;
  }

  if (clothesColor) {
    ctx.fillStyle = clothesColor;
    ctx.beginPath();
    ctx.arc(-z.r * 0.28, 0, z.r * 0.85, -Math.PI * 0.52, Math.PI * 0.52, true);
    ctx.fill();
  }

  if (z.type === "bomber") {
    ctx.save();
    if (z.mutation === "toxic") {
      [-1, 1].forEach(lado => {
        ctx.fillStyle = "#388e3c";
        ctx.fillRect(-7, lado * 9 - 5, 14, 10);
        ctx.fillStyle = "#76ff03";
        ctx.fillRect(-4, lado * 9 - 2, 8, 4);
      });
    } else {
      [-1, 0, 1].forEach(i => {
        ctx.fillStyle = "#c0392b";
        ctx.fillRect(-6, i * 9 - 4, 12, 8);
        ctx.fillStyle = "#f1c40f";
        ctx.fillRect(-6, i * 9 - 1, 12, 2);
      });
    }
    ctx.restore();
    ctx.strokeStyle = "#8d6e63";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-z.r * 0.2, 0); ctx.lineTo(-z.r * 0.2, -z.r - 6); ctx.stroke();
    ctx.fillStyle = (Math.floor(now / 100) % 2 === 0)
      ? (z.mutation === "toxic" ? "#76ff03" : "#ffeb3b")
      : "#ff5722";
    ctx.beginPath(); ctx.arc(-z.r * 0.2, -z.r - 7, 3 + (z.fuse >= 0 ? 2 : 0), 0, Math.PI * 2); ctx.fill();
  } else if (z.type === "brute") {
    const isTitan = z.mutation === "purple_titan";
    [1, -1].forEach(lado => {
      ctx.fillStyle = isTitan ? "#4a148c" : "#78909c";
      ctx.beginPath(); ctx.arc(2, lado * z.r * 0.85, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isTitan ? "#ce93d8" : "#cfd8dc";
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(2 + k * 6, lado * (z.r * 0.85 + 8));
        ctx.lineTo(2 + k * 6 - 3, lado * (z.r * 0.85 + 2));
        ctx.lineTo(2 + k * 6 + 3, lado * (z.r * 0.85 + 2));
        ctx.fill();
      }
    });
    ctx.strokeStyle = isTitan ? "#ba68c8" : "#90a4ae";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, z.r * 0.6, -1.0, 1.0); ctx.stroke();
  } else if (z.type === "runner") {
    if (z.mutation === "blue_dash" && z.dashState === "charging") {
      ctx.strokeStyle = "rgba(0, 229, 255, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, z.r + 5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = (z.mutation === "blue_dash")
      ? (z.dashState === "dashing" ? "rgba(0, 229, 255, 0.85)" : "rgba(100, 210, 255, 0.5)")
      : "rgba(220,255,120,0.45)";
    ctx.lineWidth = (z.mutation === "blue_dash" && z.dashState === "dashing") ? 3.5 : 2;
    [-8, 0, 8].forEach(oy => {
      ctx.beginPath(); ctx.moveTo(-z.r - 4, oy); ctx.lineTo(-z.r - 16, oy); ctx.stroke();
    });
  }

  // Marcas e arranhões sutis únicos de cada zumbi
  const tipoMarca = sd % 4;
  ctx.strokeStyle = "rgba(10, 30, 15, 0.38)";
  ctx.lineCap = "round";
  if (tipoMarca === 0) {
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-z.r * 0.35, -z.r * 0.3); ctx.lineTo(-z.r * 0.08, -z.r * 0.5); ctx.stroke();
  } else if (tipoMarca === 1) {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-z.r * 0.42, 2); ctx.lineTo(-z.r * 0.12, 6);
    ctx.moveTo(-z.r * 0.45, -2); ctx.lineTo(-z.r * 0.15, 2);
    ctx.stroke();
  } else if (tipoMarca === 2) {
    ctx.fillStyle = "rgba(15, 45, 22, 0.25)";
    ctx.beginPath(); ctx.arc(-z.r * 0.25, z.r * 0.22, 4.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-z.r * 0.32, -5); ctx.lineTo(-z.r * 0.12, 1);
    ctx.moveTo(-z.r * 0.12, -5); ctx.lineTo(-z.r * 0.32, 1);
    ctx.stroke();
  }

  if (z.isLeader) {
    ctx.fillStyle = "#f1c40f";
    ctx.strokeStyle = "#7f0000";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -9); ctx.lineTo(-10, -5); ctx.lineTo(-4, 0); ctx.lineTo(-10, 5); ctx.lineTo(-4, 9);
    ctx.lineTo(3, 6); ctx.lineTo(3, -6); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Acessórios na nuca/topo (desenhados ANTES dos olhos para nunca tampá-los!)
  if (!z.isLeader && z.type !== "bomber" && z.type !== "fire_boss") {
    if (chapVariant === 0) {
      // Capacete de obra amarelo recuado
      ctx.fillStyle = "#f1c40f"; ctx.strokeStyle = "#9a7d0a"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(-5, 0, z.r * 0.55, z.r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(-8, -2.5, 8, 5);
    } else if (chapVariant === 1) {
      // Boné (aba curta atrás dos olhos)
      const corBone = ["#2c3e50", "#c0392b", "#2980b9", "#27ae60"][sd % 4];
      ctx.fillStyle = corBone; ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-6, 0, z.r * 0.50, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (chapVariant === 2) {
      // Bandana atrás
      const corBand = (sd % 2 === 0) ? "#e74c3c" : "#2c3e50";
      ctx.fillStyle = corBand; ctx.strokeStyle = "#111"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(-2, 0, z.r * 0.78, Math.PI * 0.65, Math.PI * 1.35); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-z.r * 0.85, -2); ctx.lineTo(-z.r - 7, -6); ctx.lineTo(-z.r - 4, 0); ctx.lineTo(-z.r - 7, 6); ctx.lineTo(-z.r * 0.85, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (chapVariant === 3) {
      // Gorro
      const corGorro = (sd % 2 === 0) ? "#8e44ad" : "#16a085";
      ctx.fillStyle = corGorro; ctx.strokeStyle = "#1b1b1b"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-6, 0, z.r * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ajustarCor(corGorro, 0.35);
      ctx.beginPath(); ctx.arc(-z.r * 0.72, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  // Rosto e pupilas (SEMPRE visíveis por cima de tudo, com variação sutil nos olhos)
  const eyeR = z.isLeader ? 3.6 : (2.7 + (sd % 3) * 0.25);
  const eyeBg = (!z.mutation && !z.isLeader && !z.isMad && z.type === "normal" && sd % 7 === 0) ? "#e8f5e9" : eyeColor;
  const pupilaNatural = ["#ff0000", "#e65100", "#d50000", "#ff8f00", "#b71c1c"][sd % 5];
  if (z.mutation === "purple_titan" || z.isMad || z.mutation === "radioactive") {
    ctx.fillStyle = z.mutation === "purple_titan" ? "rgba(234, 128, 252, 0.36)" : "rgba(118, 255, 3, 0.36)";
    ctx.beginPath();
    ctx.arc(z.r * 0.4, -6, eyeR * 2.1, 0, Math.PI * 2);
    ctx.arc(z.r * 0.4, 6, eyeR * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = eyeBg;
  ctx.beginPath();
  ctx.arc(z.r * 0.4, -6, eyeR, 0, Math.PI * 2);
  ctx.arc(z.r * 0.4, 6, eyeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = z.isMad ? "#006622" : (z.isLeader ? "#3d0000" : pupilaNatural);
  ctx.beginPath();
  ctx.arc(z.r * 0.4 + 1, -6, 1.2, 0, Math.PI * 2);
  ctx.arc(z.r * 0.4 + 1, 6, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Zarabatana só nos Cuspidores que atiram dardo (com brilho bem forte se for mutante!)
  if (z.type === "spitter" && z.hasDart) {
    ctx.fillStyle = z.mutation === "radioactive" ? "#2e5c1b" : "#4e342e";
    ctx.strokeStyle = z.mutation === "radioactive" ? "#76ff03" : "#1b120e";
    ctx.lineWidth = z.mutation === "radioactive" ? 1.8 : 1.4;
    ctx.beginPath();
    ctx.roundRect(z.r * 0.55, -2.5, 16, 5, 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = z.mutation === "radioactive" ? "#ccff90" : "#2ecc71";
    ctx.beginPath();
    ctx.arc(z.r * 0.55 + 15.5, 0, z.mutation === "radioactive" ? 3.1 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (z.type === "fire_boss") {
    for (let k = 0; k < 5; k++) {
      const ang = (Math.PI * 2 / 5) * k + now * 0.004;
      const fx = Math.cos(ang) * (z.r * 0.65);
      const fy = Math.sin(ang) * (z.r * 0.65);
      ctx.fillStyle = k % 2 === 0 ? "#ff6d00" : "#ffd54f";
      ctx.beginPath(); ctx.arc(fx, fy, 6.5 + Math.sin(now * 0.02 + k) * 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();
}
