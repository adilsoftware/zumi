// 🌿 FAUNA E FLORA: recursos, coelhos, peixes, pássaros, onças, vaga-lumes, flores e algas

import { MAP } from '../core/constants.js';
import { algae, waterDecor, findSafeSpawn, isInRiver, isInSand, mapLayout, mountains, rivers } from '../world/map.js';
import { pontoAleatorioNaAgua } from '../../shared/world.js';
import { birds, canvas, ctx, fireflies, fishes, flowers, isLowPerf, jaguars, state } from '../core/state.js';
import { player } from './player.js';

export function spawnFishes(amount) {
    if ((!mapLayout.aguas || mapLayout.aguas.length === 0) && (!rivers || rivers.length === 0)) return;

    const coresVibrantes = ["#FF8C00", "#FFD700", "#00FF00"];
    const coresCamufladas = ["#3b78b5", "#2c5d8f", "#4a6b5d"];

    for (let i = 0; i < amount; i++) {
        const pos = (mapLayout.aguas && mapLayout.aguas.length > 0)
            ? pontoAleatorioNaAgua(Math.random, mapLayout, Math.random() < 0.82)
            : { x: rivers[0].x + Math.random() * rivers[0].w, y: rivers[0].y + Math.random() * rivers[0].h };
        let corSorteada = Math.random() > 0.3 ?
            coresCamufladas[Math.floor(Math.random() * coresCamufladas.length)] :
            coresVibrantes[Math.floor(Math.random() * coresVibrantes.length)];
        let pele = Math.floor(Math.random() * 3);

        fishes.push({
            x: pos.x,
            y: pos.y,
            r: 13,
            angle: Math.random() * Math.PI * 2,
            speed: 0.8 + Math.random() * 0.5,
            color: corSorteada,
            alive: true,
            lastBoost: 0,
            isBoosting: false,
            pele: pele // NOVO
        });
    }
}
export function spawnBird() {
    let x, y, dist;
    let achouLugar = false;

    for (let tentativas = 0; tentativas < 30; tentativas++) {
        x = Math.random() * MAP;
        y = Math.random() * MAP;
        dist = Math.hypot(x - player.x, y - player.y);
        
        let dentroDeObjeto = mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r + 10);
        
        if (!dentroDeObjeto && dist > 500) {
            achouLugar = true;
            break;
        }
    }

    birds.push({
        x: x, 
        y: y,
        r: 10,
        hp: 15,          // Vida definida
        maxHp: 15,
        foodValue: 30,   // Valor da carne
        maxSpeed: 1.5 + Math.random(),
        speed: 1.5,
        color: "#ffcc00",
        wingColor: "#e6b800",
        angle: Math.random() * Math.PI * 2,
        timer: Math.random() * 10,
        stamina: 8 + Math.random() * 4,
        resting: false,
        restTimer: 0,
        active: true
    });
}
export function spawnJaguar() {
    let x, y, dist;
    let minDist = 9000; // Começa com uma distância razoável
    let tentativas = 0;
    let achouLugar = false;

    // Tentamos no máximo 50 vezes para garantir que o jogo NÃO trave
    for (tentativas = 0; tentativas < 50; tentativas++) {
        x = Math.random() * MAP;
        y = Math.random() * MAP;
        dist = Math.hypot(x - player.x, y - player.y);
        
        // Verifica se a posição sorteada está dentro de alguma montanha
        let dentroDeMontanha = mountains.some(m => Math.hypot(x - m.x, y - m.y) < m.r);
        
        // Se estiver longe o suficiente e fora de montanhas, aceitamos
        if (dist >= minDist && !dentroDeMontanha) {
            achouLugar = true;
            break;
        }
        
        // Se estiver difícil achar, diminuímos a exigência de distância a cada tentativa
        minDist -= 100;
    }

    jaguars.push({
        x: x, y: y,
        r: 25, 
        hp: 750,      // Aumentado de 420 para 750 (Quase o dobro)
        maxHp: 750, 
        angle: Math.random() * Math.PI * 2,
        speed: 4.05,   // Velocidade base maior que a do player (4.0)
        alive: true,
        estado: "vadiando",
        timer: 3 + Math.random() * 5,
        lastDash: Date.now(),
        isDashing: false,
        fleeing: false,
        panicChecked: false,
        zBiteCooldown: 0
    });
}
export function drawRock(rock, offsetX=0, offsetY=0, scale=1){
  if(!rock.active) return;
  if (scale === 1) {
    const pad = (rock.r || 35) + 25;
    if (rock.x < offsetX - pad || rock.x > offsetX + canvas.width + pad ||
        rock.y < offsetY - pad || rock.y > offsetY + canvas.height + pad) return;
  }

  const escFase = rock.stage === 0 ? 0.58 : (rock.stage === 1 ? 0.80 : 1);
  const sc = scale * escFase;
  const sx = rock.x * scale - offsetX;
  const sy = rock.y * scale - offsetY;
  const rr = (rock.r || 22) * sc;
  const pts = rock.points;

  const tracar = () => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = sx + pts[i].x * sc;
      const py = sy + pts[i].y * sc;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.lineJoin = "round";

  if (rock.type === "gold" || rock.type === "diamond") {
    const pulso = 0.20 + 0.14 * Math.sin(Date.now() / 280);
    tracar();
    ctx.strokeStyle = rock.type === "diamond" ? `rgba(0, 229, 255, ${pulso})` : `rgba(255, 215, 0, ${pulso})`;
    ctx.lineWidth = 8;
    ctx.stroke();
  }

  tracar();
  if (rock.type === "diamond") {
    const g = ctx.createLinearGradient(sx - rr, sy - rr, sx + rr, sy + rr);
    g.addColorStop(0, "#d4fcff");
    g.addColorStop(0.45, "#00e5ff");
    g.addColorStop(1, "#007c9e");
    ctx.fillStyle = g;
  } else if (rock.type === "coal") {
    const g = ctx.createLinearGradient(sx - rr, sy - rr, sx + rr, sy + rr);
    g.addColorStop(0, "#4c535c");
    g.addColorStop(0.5, "#262a30");
    g.addColorStop(1, "#101216");
    ctx.fillStyle = g;
  } else if (rock.type === "iron") {
    const g = ctx.createLinearGradient(sx - rr, sy - rr, sx + rr, sy + rr);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, "#dce5e9");
    g.addColorStop(1, "#9aaab3");
    ctx.fillStyle = g;
  } else if (rock.type === "gold") {
    const g = ctx.createLinearGradient(sx - rr, sy - rr, sx + rr, sy + rr);
    g.addColorStop(0, "#fff2a6");
    g.addColorStop(0.5, "#f1c40f");
    g.addColorStop(1, "#a67500");
    ctx.fillStyle = g;
  } else {
    const g = ctx.createLinearGradient(sx - rr, sy - rr, sx + rr, sy + rr);
    g.addColorStop(0, "#9aa5a8");
    g.addColorStop(0.55, "#7b8688");
    g.addColorStop(1, "#535d5f");
    ctx.fillStyle = g;
  }
  ctx.fill();

  // Facetas angulares internas e brilho de volume (sem círculo!)
  ctx.save();
  tracar();
  ctx.clip();

  // Sombra na metade inferior-direita
  ctx.fillStyle = rock.type === "gold" ? "rgba(100, 55, 0, 0.28)" : "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.moveTo(sx - rr * 1.2, sy + rr * 0.9);
  ctx.lineTo(sx + rr * 0.2, sy - rr * 0.1);
  ctx.lineTo(sx + rr * 1.2, sy - rr * 0.9);
  ctx.lineTo(sx + rr * 1.3, sy + rr * 1.3);
  ctx.closePath();
  ctx.fill();

  // Faceta iluminada no topo-esquerda
  ctx.fillStyle = rock.type === "iron" ? "rgba(255, 255, 255, 0.55)" : (rock.type === "gold" ? "rgba(255, 252, 215, 0.45)" : "rgba(255, 255, 255, 0.20)");
  ctx.beginPath();
  ctx.moveTo(sx - rr * 0.85, sy - rr * 0.2);
  ctx.lineTo(sx - rr * 0.2, sy - rr * 0.85);
  ctx.lineTo(sx + rr * 0.35, sy - rr * 0.35);
  ctx.lineTo(sx - rr * 0.15, sy + rr * 0.1);
  ctx.closePath();
  ctx.fill();

  if (rock.type === "stone") {
    // Rachadura discreta na pedra comum
    ctx.strokeStyle = "rgba(30, 36, 38, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx - rr * 0.25, sy - rr * 0.35);
    ctx.lineTo(sx + rr * 0.05, sy + rr * 0.05);
    ctx.lineTo(sx - rr * 0.1, sy + rr * 0.42);
    ctx.stroke();
  } else if (rock.type === "iron") {
    // Veios e lascas metálicas prateadas
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#78909c";
    ctx.lineWidth = 1;
    [[-0.28, 0.22, 0.24], [0.26, -0.18, 0.20]].forEach(([ox, oy, sz]) => {
      ctx.beginPath();
      ctx.moveTo(sx + ox * rr - rr * sz, sy + oy * rr);
      ctx.lineTo(sx + ox * rr, sy + oy * rr - rr * sz * 0.8);
      ctx.lineTo(sx + ox * rr + rr * sz, sy + oy * rr + rr * sz * 0.2);
      ctx.lineTo(sx + ox * rr - rr * sz * 0.2, sy + oy * rr + rr * sz * 0.7);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  } else if (rock.type === "coal") {
    // Lascas escuras e brilho mineral discreto do carvão
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx - rr * 0.35, sy - rr * 0.2);
    ctx.lineTo(sx + rr * 0.15, sy - rr * 0.38);
    ctx.moveTo(sx - rr * 0.1, sy + rr * 0.25);
    ctx.lineTo(sx + rr * 0.32, sy + rr * 0.05);
    ctx.stroke();
  } else if (rock.type === "diamond") {
    // Cristais lapidados brilhantes do diamante
    ctx.fillStyle = "#e0fcff";
    ctx.strokeStyle = "#006064";
    ctx.lineWidth = 1.1;
    [[-0.24, 0.18, 0.26], [0.25, -0.14, 0.24], [0.04, 0.30, 0.20]].forEach(([ox, oy, sz]) => {
      ctx.beginPath();
      ctx.moveTo(sx + ox * rr, sy + oy * rr - rr * sz);
      ctx.lineTo(sx + ox * rr + rr * sz * 0.85, sy + oy * rr);
      ctx.lineTo(sx + ox * rr, sy + oy * rr + rr * sz);
      ctx.lineTo(sx + ox * rr - rr * sz * 0.85, sy + oy * rr);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  } else if (rock.type === "gold") {
    // Pepitas brilhantes e cristais no ouro
    ctx.fillStyle = "#fff9c4";
    ctx.strokeStyle = "#8a6000";
    ctx.lineWidth = 1;
    [[-0.22, 0.22, 0.22], [0.24, -0.15, 0.20], [0.08, 0.32, 0.16]].forEach(([ox, oy, sz]) => {
      ctx.beginPath();
      ctx.moveTo(sx + ox * rr, sy + oy * rr - rr * sz);
      ctx.lineTo(sx + ox * rr + rr * sz, sy + oy * rr);
      ctx.lineTo(sx + ox * rr, sy + oy * rr + rr * sz * 0.8);
      ctx.lineTo(sx + ox * rr - rr * sz, sy + oy * rr);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  }
  ctx.restore();

  tracar();
  ctx.strokeStyle = rock.type === "diamond" ? "#00465e" : (rock.type === "coal" ? "#090b0d" : (rock.type === "iron" ? "#546e7a" : (rock.type === "gold" ? "#7a5300" : "#3a4244")));
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}
export function spawnAnimal() {
  let pos = findSafeSpawn();

  if(!pos || pos.x === undefined) {
      pos = { x: Math.random() * MAP, y: Math.random() * MAP };
  }

  state.animals.push({
    x: pos.x,
    y: pos.y,
    r: 15, 
    hp: 160,       // Aumentado de 80 para 160
    maxHp: 160,    
    alive: true,  
    stamina: 100,
    isExhausted: false,
    color: "#8d6e63",
    angle: Math.random() * Math.PI * 2,
    timer: 0
  });
}
// --- FÍSICA DOS VAGA-LUMES ---
export function atualizarVagalumes() {
    if (!state.isGameStarted || player.dead) return;

    if (!state.isDay) {
        if (fireflies.length < 20) {
            let centroX = player.x + (Math.random() - 0.5) * 1100;
            let centroY = player.y + (Math.random() - 0.5) * 600;
            let numNoBando = 3 + Math.floor(Math.random() * 3);
            
            for (let i = 0; i < numNoBando; i++) {
                if (fireflies.length < 20) {
                    fireflies.push({
                        x: centroX + (Math.random() - 0.5) * 120, 
                        y: centroY + (Math.random() - 0.5) * 120,
                        vx: (Math.random() - 0.5) * 0.8, 
                        vy: (Math.random() - 0.5) * 0.8,
                        r: 1.2 + Math.random() * 1.5,
                        pulse: Math.random() * Math.PI,
                        alpha: 0
                    });
                }
            }
        }
    }

    const now = Date.now();
    for (let i = fireflies.length - 1; i >= 0; i--) {
        let f = fireflies[i];
        f.x += f.vx * state.dt;
        f.y += f.vy * state.dt;

        f.x += Math.sin(now * 0.002 + f.pulse) * 0.12 * state.dt;
        f.y += Math.cos(now * 0.001 + f.pulse) * 0.12 * state.dt;

        f.pulse += 0.025 * state.dt;
        let targetAlpha = (Math.sin(f.pulse) + 1) / 2;

        if (state.isDay) {
            f.alpha -= 0.01 * state.dt;
            if (f.alpha <= 0) {
                fireflies.splice(i, 1);
                continue;
            }
        } else {
            f.alpha = targetAlpha * 0.70;
        }

        if (Math.hypot(player.x - f.x, player.y - f.y) > 1300) {
            fireflies.splice(i, 1);
        }
    }
}
const flowerColors = ["#ff4d4d", "#a29bfe", "#fdcb6e", "#e84393"];
export function semearFlores(rng = Math.random){
    for(let i = 0; i < 1000; i++){
        let x = rng() * MAP;
        let y = rng() * MAP;

        let inMountain = mountains.some(m => Math.hypot(x-m.x, y-m.y) < m.r);
        let inWater = isInRiver(x,y) || isInSand(x,y);
        let inTree = state.resources.some(r => r.type === "tree" && Math.hypot(x - r.x, y - r.y) < 80);

        if(!inWater && !inMountain && !inTree){
            flowers.push({
                x: x, y: y,
                color: flowerColors[Math.floor(rng() * flowerColors.length)],
                size: 3 + rng() * 3
            });
        }
    }
}
const rndW = (s) => {
    const v = Math.sin(s * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
};

// 🐸 Sapinho descansando numa vitória-régia (centro em 0,0; já na transformação de tela)
function desenharSapo(c, now, sd, escala) {
    const t = now * 0.001 + sd;
    const piscando = ((now + sd * 913) % 3400) < 140;
    const infla = 0.5 + 0.5 * Math.sin(t * 3.2);
    c.save();
    c.scale(escala, escala);
    c.rotate((sd % 6) * 1.047);
    c.lineJoin = "round"; c.lineCap = "round";

    // sombrinha na folha
    c.fillStyle = "rgba(0, 40, 20, 0.24)";
    c.beginPath(); c.ellipse(1, 2.4, 7.4, 5.6, 0, 0, Math.PI * 2); c.fill();

    // patas traseiras dobradas + pés
    c.fillStyle = "#3f9a4a"; c.strokeStyle = "#1d5a2a"; c.lineWidth = 1;
    [-1, 1].forEach(l => {
        c.beginPath(); c.ellipse(-3.6, l * 5, 3.8, 2.3, l * 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(-6.6, l * 6.8, 2.3, 1.2, l * 0.2, 0, Math.PI * 2); c.fill(); c.stroke();
    });
    // patas dianteiras
    [-1, 1].forEach(l => {
        c.beginPath(); c.ellipse(3.6, l * 3.9, 2.5, 1.3, l * -0.3, 0, Math.PI * 2); c.fill(); c.stroke();
    });

    // corpo respirando
    const g = c.createRadialGradient(-1.5, -1.5, 1, 0, 0, 8);
    g.addColorStop(0, "#8fe07a"); g.addColorStop(1, "#2f8a3d");
    c.fillStyle = g;
    c.beginPath(); c.ellipse(0, 0, 7.2 + infla * 0.4, 5.2 + infla * 0.3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "rgba(24, 90, 38, 0.5)";
    c.beginPath(); c.arc(-2, -1.6, 1.3, 0, Math.PI * 2); c.arc(0.5, 1.9, 1.1, 0, Math.PI * 2); c.arc(-3.6, 1.2, 0.9, 0, Math.PI * 2); c.fill();

    // cabeça
    c.fillStyle = "#6fd05f";
    c.beginPath(); c.ellipse(5.2, 0, 4.2, 3.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    // papo inflando
    c.fillStyle = "rgba(240, 255, 200, 0.55)";
    c.beginPath(); c.ellipse(7.6, 0, 1.3 + infla * 1.1, 1.0 + infla * 0.9, 0, 0, Math.PI * 2); c.fill();
    // olhos saltados com piscada
    [-1, 1].forEach(l => {
        c.fillStyle = "#8ed879"; c.strokeStyle = "#1d5a2a"; c.lineWidth = 0.9;
        c.beginPath(); c.arc(5.2, l * 2.7, 1.9, 0, Math.PI * 2); c.fill(); c.stroke();
        if (piscando) {
            c.strokeStyle = "#1d5a2a"; c.lineWidth = 0.9;
            c.beginPath(); c.moveTo(4.2, l * 2.7); c.lineTo(6.2, l * 2.7); c.stroke();
        } else {
            c.fillStyle = "#f6e27a";
            c.beginPath(); c.arc(5.4, l * 2.7, 1.25, 0, Math.PI * 2); c.fill();
            c.fillStyle = "#111";
            c.beginPath(); c.ellipse(5.6, l * 2.7, 0.5, 0.95, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = "rgba(255,255,255,0.85)";
            c.beginPath(); c.arc(5, l * 2.2, 0.38, 0, Math.PI * 2); c.fill();
        }
    });
    // boquinha
    c.strokeStyle = "rgba(20, 70, 30, 0.75)"; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(8.3, -1.7); c.quadraticCurveTo(9.2, 0, 8.3, 1.7); c.stroke();
    c.restore();
}

// 🪰 Libélula voando em oito sobre a vitória-régia florida (coordenadas de tela, centro em 0,0)
function desenharLibelula(c, now, sd, raio) {
    const t = now * 0.0011 + sd;
    const px = Math.cos(t) * raio * 1.6;
    const py = Math.sin(t * 2) * raio * 0.9 - raio * 0.5;
    const vx = -Math.sin(t) * 1.6;
    const vy = Math.cos(t * 2) * 1.8;
    const ang = Math.atan2(vy, vx);
    const bat = Math.sin(now * 0.09 + sd);
    const cor = (sd % 2 === 0) ? "#e53935" : "#1e9bd7";

    // sombra deslizando na água
    c.fillStyle = "rgba(0, 35, 60, 0.16)";
    c.beginPath(); c.ellipse(px + 3, py + 11, 6, 2, ang, 0, Math.PI * 2); c.fill();

    c.save();
    c.translate(px, py);
    c.rotate(ang);
    c.lineCap = "round";
    // 4 asas translúcidas
    c.fillStyle = "rgba(220, 245, 255, 0.55)";
    c.strokeStyle = "rgba(110, 160, 190, 0.6)";
    c.lineWidth = 0.6;
    [-1, 1].forEach(l => {
        c.beginPath(); c.ellipse(1.5, l * (4.2 + bat * 1.2), 4.6, 1.5, l * 0.25, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(-1.8, l * (4.2 - bat * 1.2), 4.2, 1.4, l * -0.2, 0, Math.PI * 2); c.fill(); c.stroke();
    });
    // abdômen fino segmentado
    c.strokeStyle = cor; c.lineWidth = 1.9;
    c.beginPath(); c.moveTo(-9.5, 0); c.lineTo(1, 0); c.stroke();
    c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 0.8;
    for (let k = -8; k <= -1; k += 2.2) { c.beginPath(); c.moveTo(k, -1.1); c.lineTo(k, 1.1); c.stroke(); }
    // tórax, cabeça e olhos compostos
    c.fillStyle = cor;
    c.beginPath(); c.arc(2, 0, 1.9, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#263238";
    c.beginPath(); c.arc(4.4, 0, 1.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#7cf29a";
    c.beginPath(); c.arc(4.9, -1.1, 0.9, 0, Math.PI * 2); c.arc(4.9, 1.1, 0.9, 0, Math.PI * 2); c.fill();
    c.restore();
}

export function drawWaterDecor(offsetX, offsetY) {
    const now = Date.now();
    for (let i = 0; i < waterDecor.length; i++) {
        const w = waterDecor[i];
        if (w.x < offsetX - 60 || w.x > offsetX + canvas.width + 60 ||
            w.y < offsetY - 60 || w.y > offsetY + canvas.height + 60) continue;
        const wx = w.x - offsetX, wy = w.y - offsetY;
        const sdW = Math.abs(Math.floor(w.x * 3 + w.y * 7));

        if (w.type === "sub_rock") {
            // Pedra submersa facetada, com luz de água dançando por cima
            const r = w.r;
            const fase = sdW * 0.37;
            const lados = 8;
            const pts = [];
            for (let k = 0; k < lados; k++) {
                const a = (Math.PI * 2 / lados) * k + rndW(sdW + k) * 0.3;
                const rr = r * (0.84 + rndW(sdW + k * 5) * 0.26);
                pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.74]);
            }
            const tracar = () => {
                ctx.beginPath();
                for (let k = 0; k < pts.length; k++) {
                    if (k === 0) ctx.moveTo(pts[k][0], pts[k][1]);
                    else ctx.lineTo(pts[k][0], pts[k][1]);
                }
                ctx.closePath();
            };
            ctx.save();
            ctx.translate(wx, wy);
            ctx.rotate(w.angle);
            ctx.lineJoin = "round";

            // sombra no leito
            ctx.globalAlpha = 0.38;
            ctx.fillStyle = "#0f3550";
            ctx.beginPath(); ctx.ellipse(3, 4.5, r * 1.14, r * 0.84, 0, 0, Math.PI * 2); ctx.fill();

            // corpo (visto através da água, por isso translúcido)
            ctx.globalAlpha = 0.6;
            const g = ctx.createLinearGradient(-r, -r * 0.7, r, r * 0.7);
            g.addColorStop(0, "#8fc0d8"); g.addColorStop(0.55, "#4d86a8"); g.addColorStop(1, "#2a5f80");
            tracar();
            ctx.fillStyle = g;
            ctx.fill();

            ctx.save();
            tracar();
            ctx.clip();
            // facetas: iluminada e sombreada
            ctx.fillStyle = "rgba(215, 244, 255, 0.30)";
            ctx.beginPath();
            ctx.moveTo(-r * 0.9, -r * 0.1); ctx.lineTo(-r * 0.1, -r * 0.7); ctx.lineTo(r * 0.35, -r * 0.2); ctx.lineTo(-r * 0.2, r * 0.05);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(8, 40, 66, 0.30)";
            ctx.beginPath();
            ctx.moveTo(r * 0.1, r * 0.1); ctx.lineTo(r * 1.1, -r * 0.1); ctx.lineTo(r, r * 0.8); ctx.lineTo(-r * 0.4, r * 0.8);
            ctx.closePath(); ctx.fill();
            // cáusticas: filetes de luz ondulando (pula no modo leve de celular/TV)
            if (!isLowPerf) {
                ctx.strokeStyle = "rgba(235, 255, 255, 0.28)";
                ctx.lineWidth = 1.1;
                for (let k = 0; k < 3; k++) {
                    const y0 = (-0.4 + k * 0.4) * r * 0.7;
                    ctx.beginPath();
                    for (let x = -r; x <= r + 0.1; x += r / 4) {
                        const yy = y0 + Math.sin(now * 0.002 + x * 0.08 + fase + k) * 2.2;
                        if (x === -r) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
                    }
                    ctx.stroke();
                }
            }
            ctx.restore();

            // contorno
            ctx.strokeStyle = "rgba(12, 52, 80, 0.55)";
            ctx.lineWidth = 1.4;
            tracar();
            ctx.stroke();

            // marolinha na borda, como se a água batesse na pedra
            const marola = 0.5 + 0.5 * Math.sin(now * 0.002 + fase);
            ctx.globalAlpha = 0.14 + 0.14 * marola;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.ellipse(0, 0, r * (1.12 + marola * 0.1), r * (0.84 + marola * 0.08), 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        } else {
            const bob = Math.sin(now * 0.002 + w.x * 0.01) * 0.08;

            // ondulações expandindo ao redor da folha
            ctx.save();
            ctx.translate(wx, wy);
            ctx.strokeStyle = "#ffffff";
            for (let k = 0; k < 2; k++) {
                const t = (now * 0.00035 + sdW * 0.13 + k * 0.5) % 1;
                ctx.globalAlpha = (1 - t) * 0.32;
                ctx.lineWidth = 0.5 + 1.2 * (1 - t);
                ctx.beginPath();
                ctx.ellipse(0, 0, w.r * (1.05 + t * 0.6), w.r * (0.9 + t * 0.5), 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();

            ctx.save();
            ctx.translate(wx, wy);
            ctx.rotate(w.angle + bob);
            ctx.fillStyle = "rgba(0, 35, 60, 0.25)";
            ctx.beginPath(); ctx.arc(2, 3, w.r, 0.22, Math.PI * 2 - 0.22); ctx.lineTo(2, 3); ctx.closePath(); ctx.fill();

            const gp = ctx.createRadialGradient(-w.r * 0.3, -w.r * 0.3, 1, 0, 0, w.r);
            gp.addColorStop(0, "#5fe592"); gp.addColorStop(0.6, "#2ecc71"); gp.addColorStop(1, "#1f9d55");
            ctx.fillStyle = gp;
            ctx.strokeStyle = "#145a32";
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(0, 0, w.r, 0.22, Math.PI * 2 - 0.22); ctx.lineTo(0, 0); ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.strokeStyle = "rgba(20,90,50,0.35)";
            ctx.lineWidth = 1.1;
            for (let v = 1; v <= 4; v++) {
                const va = v * (Math.PI * 2 / 5);
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(va) * (w.r * 0.78), Math.sin(va) * (w.r * 0.78)); ctx.stroke();
            }
            // borda interna clara e reflexo do céu
            ctx.strokeStyle = "rgba(190, 255, 210, 0.25)";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(0, 0, w.r * 0.86, 0.4, Math.PI * 2 - 0.4); ctx.stroke();
            ctx.fillStyle = "rgba(255, 255, 255, 0.20)";
            ctx.beginPath(); ctx.ellipse(-w.r * 0.32, -w.r * 0.3, w.r * 0.28, w.r * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();

            // gotas de orvalho
            for (let k = 0; k < 3; k++) {
                const a = 0.5 + rndW(sdW + k * 3) * (Math.PI * 2 - 1);
                const d = w.r * (0.3 + rndW(sdW + k * 3 + 1) * 0.4);
                const gx = Math.cos(a) * d, gy = Math.sin(a) * d;
                ctx.fillStyle = "rgba(210, 245, 255, 0.75)";
                ctx.strokeStyle = "rgba(40, 110, 140, 0.5)";
                ctx.lineWidth = 0.6;
                ctx.beginPath(); ctx.arc(gx, gy, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = "#ffffff";
                ctx.beginPath(); ctx.arc(gx - 0.4, gy - 0.5, 0.45, 0, Math.PI * 2); ctx.fill();
            }

            if (w.hasFlower) {
                ctx.fillStyle = w.flowerColor;
                for (let p = 0; p < 6; p++) {
                    const pa = (Math.PI / 3) * p;
                    ctx.beginPath(); ctx.ellipse(Math.cos(pa) * 3.5, Math.sin(pa) * 3.5, 3.2, 1.8, pa, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = "#f1c40f";
                ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();

            // Enfeites vivos: sapinho nas folhas sem flor, libélula sobre as floridas
            if (!w.hasFlower && sdW % 5 === 0) {
                ctx.save();
                ctx.translate(wx, wy);
                desenharSapo(ctx, now, sdW, Math.max(0.7, Math.min(1.2, w.r / 20)));
                ctx.restore();
            } else if (w.hasFlower && sdW % 3 === 0) {
                ctx.save();
                ctx.translate(wx, wy);
                desenharLibelula(ctx, now, sdW, w.r);
                ctx.restore();
            }
        }
    }
}

// 🌿 ALGAS AQUÁTICAS RENOVADAS (folhas orgânicas ondulantes, folhinhas laterais e bolhinhas subindo)
export function drawAlgae(offsetX, offsetY) {
    const now = Date.now();
    algae.forEach(group => {
        if (group.x < offsetX - 100 || group.x > offsetX + canvas.width + 100 ||
            group.y < offsetY - 100 || group.y > offsetY + canvas.height + 100) return;
        group.stalks.forEach(s => {
            ctx.save();
            const time = now * group.speed + s.phase;
            const swayX = Math.sin(time) * 11;
            const baseX = group.x + s.offX - offsetX;
            const baseY = group.y - offsetY;
            const tipX = baseX + swayX;
            const tipY = baseY - s.size;
            const midX = baseX + swayX * 0.45;
            const midY = baseY - s.size * 0.5;
            const hw = s.width * 0.58;

            ctx.globalAlpha = 0.62;
            ctx.fillStyle = s.color;
            ctx.strokeStyle = "rgba(10, 45, 25, 0.55)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(baseX - hw * 0.5, baseY);
            ctx.quadraticCurveTo(midX - hw * 1.2, midY, tipX, tipY);
            ctx.quadraticCurveTo(midX + hw * 1.2, midY, baseX + hw * 0.5, baseY);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Nervura central suave
            ctx.strokeStyle = "rgba(200, 255, 220, 0.28)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.quadraticCurveTo(midX, midY, tipX, tipY + 3);
            ctx.stroke();

            // Folhinhas laterais brotando da haste (balançam com defasagem)
            const nFolhas = s.size > 26 ? 2 : 1;
            for (let f = 0; f < nFolhas; f++) {
                const t = 0.34 + f * 0.28;
                const u = 1 - t;
                const px = u * u * baseX + 2 * u * t * midX + t * t * tipX;
                const py = u * u * baseY + 2 * u * t * midY + t * t * tipY;
                const lado = ((f + Math.floor(s.phase * 10)) % 2 === 0) ? 1 : -1;
                const len = s.size * 0.36;
                const bal = Math.sin(time * 1.3 + f) * 3;
                const ex = px + lado * len + bal;
                const ey = py - len * 0.55;
                ctx.fillStyle = s.color;
                ctx.strokeStyle = "rgba(10, 45, 25, 0.45)";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.quadraticCurveTo(px + lado * len * 0.35, py - len * 0.7 - 2, ex, ey);
                ctx.quadraticCurveTo(px + lado * len * 0.7, py - len * 0.1, px, py + 1.5);
                ctx.closePath();
                ctx.fill(); ctx.stroke();
            }
            ctx.restore();
        });

        // Bolhinhas subindo do tufo (somem perto da superfície)
        if (!isLowPerf) {
            ctx.save();
            for (let k = 0; k < 3; k++) {
                const t = (now * 0.00022 + k / 3 + group.x * 0.0013) % 1;
                const bx = group.x - offsetX + Math.sin(t * 9 + k * 2 + group.x) * 5;
                const by = group.y - offsetY - 8 - t * 70;
                const rr = 1.3 + (k % 2) * 0.8 + t * 0.9;
                ctx.globalAlpha = Math.min(1, t * 6) * (1 - t) * 0.7;
                ctx.fillStyle = "rgba(190, 230, 245, 0.18)";
                ctx.strokeStyle = "rgba(235, 252, 255, 0.85)";
                ctx.lineWidth = 0.9;
                ctx.beginPath(); ctx.arc(bx, by, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = "#ffffff";
                ctx.beginPath(); ctx.arc(bx - rr * 0.35, by - rr * 0.35, rr * 0.28, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }
    });
}
