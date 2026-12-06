// 🌿 FAUNA E FLORA: recursos, coelhos, peixes, pássaros, onças, vaga-lumes, flores e algas

import { MAP } from '../core/constants.js';
import { algae, waterDecor, findSafeSpawn, isInRiver, isInSand, mapLayout, mountains, rivers } from '../world/map.js';
import { pontoAleatorioNaAgua } from '../../shared/world.js';
import { birds, canvas, ctx, fireflies, fishes, flowers, jaguars, state } from '../core/state.js';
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

  if (rock.type === "gold") {
    const pulso = 0.18 + 0.12 * Math.sin(Date.now() / 300);
    tracar();
    ctx.strokeStyle = `rgba(255, 215, 0, ${pulso})`;
    ctx.lineWidth = 8;
    ctx.stroke();
  }

  tracar();
  if (rock.type === "iron") {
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
  ctx.strokeStyle = rock.type === "iron" ? "#546e7a" : (rock.type === "gold" ? "#7a5300" : "#3a4244");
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
export function drawWaterDecor(offsetX, offsetY) {
    const now = Date.now();
    for (let i = 0; i < waterDecor.length; i++) {
        const w = waterDecor[i];
        if (w.x < offsetX - 60 || w.x > offsetX + canvas.width + 60 ||
            w.y < offsetY - 60 || w.y > offsetY + canvas.height + 60) continue;
        const wx = w.x - offsetX, wy = w.y - offsetY;

        if (w.type === "sub_rock") {
            ctx.save();
            ctx.translate(wx, wy);
            ctx.rotate(w.angle);
            ctx.globalAlpha = 0.48;
            ctx.fillStyle = "#1c4b6e";
            ctx.beginPath(); ctx.ellipse(2, 3, w.r * 1.1, w.r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#487c9e";
            ctx.beginPath(); ctx.ellipse(0, 0, w.r, w.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(180,230,255,0.22)";
            ctx.beginPath(); ctx.ellipse(-w.r * 0.25, -w.r * 0.2, w.r * 0.45, w.r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        } else {
            const bob = Math.sin(now * 0.002 + w.x * 0.01) * 0.08;
            ctx.save();
            ctx.translate(wx, wy);
            ctx.rotate(w.angle + bob);
            ctx.fillStyle = "rgba(0, 35, 60, 0.25)";
            ctx.beginPath(); ctx.arc(2, 3, w.r, 0.22, Math.PI * 2 - 0.22); ctx.lineTo(2, 3); ctx.closePath(); ctx.fill();

            ctx.fillStyle = "#2ecc71";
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
        }
    }
}

// 🌿 ALGAS AQUÁTICAS RENOVADAS (folhas orgânicas ondulantes e brotos)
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
            ctx.restore();
        });
    });
}
