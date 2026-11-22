// 🌿 FAUNA E FLORA: recursos, coelhos, peixes, pássaros, onças, vaga-lumes, flores e algas

import { MAP } from '../core/constants.js';
import { algae, findSafeSpawn, isInRiver, isInSand, mountains, rivers } from '../world/map.js';
import { birds, canvas, ctx, fireflies, fishes, flowers, isLowPerf, jaguars, state } from '../core/state.js';
import { player } from './player.js';

// 🔧 MODELO PADRÃO DE RECURSO (UNIFICAÇÃO BASE)
function createResource(type, x, y, r){
  return {
    type,      // "tree", "stone", "gold", "stick"
    x, y,
    r,         // raio da hitbox
    hp: 1,
    alive: true
  };
}
export function spawnFishes(amount) {
    if (!rivers || rivers.length === 0) return; 

    const coresVibrantes = ["#FF8C00", "#FFD700", "#00FF00"]; // Laranja, Ouro, Verde
    const coresCamufladas = ["#3b78b5", "#2c5d8f", "#4a6b5d"]; // Tons de azul e lodo

    for (let i = 0; i < amount; i++) {
        const r = rivers[0];
        let corSorteada = Math.random() > 0.3 ? 
            coresCamufladas[Math.floor(Math.random() * coresCamufladas.length)] : 
            coresVibrantes[Math.floor(Math.random() * coresVibrantes.length)];

        // Sorteia variante de pele: 0 (liso padrão), 1 (Nemo/Palhaço), 2 (Tigre Listrado)
        let pele = Math.floor(Math.random() * 3);

        fishes.push({
            x: r.x + Math.random() * r.w,
            y: r.y + Math.random() * r.h,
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
export function verificarPanicoOnca(j) {
    if (j.panicChecked || !j.alive || j.hp <= 0) return;
    if (j.hp < j.maxHp * 0.10) {
        j.panicChecked = true;
        j.fleeing = Math.random() < 0.55;
    }
}
export function drawRock(rock, offsetX=0, offsetY=0, scale=1){
  if(!rock.active) return;
  ctx.save();
  if(rock.type === "gold" && !isLowPerf) {
    let glow = Math.sin(Date.now()/300) * 5;
    ctx.shadowBlur = 10 + glow;
    ctx.shadowColor = "#FFD700";
  }
  ctx.fillStyle = rock.type === "iron" ? "#78909c" : rock.color;
  ctx.beginPath();
  rock.points.forEach((p,i)=>{
    const px = (rock.x + p.x) * scale - offsetX;
    const py = (rock.y + p.y) * scale - offsetY;
    if(i===0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();

  if (rock.type === "iron") {
    ctx.strokeStyle = "#cfd8dc";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (rock.type === "gold" && isLowPerf) {
    ctx.strokeStyle = "#fff59d";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}
export function handleFishRespawn() {
    const agora = Date.now();
    if (fishes.length < 25) {
        let tempoNecessario = 60000 + Math.random() * 120000;

        if (agora - state.lastFishRespawn > tempoNecessario) {
            let quantidade = Math.floor(Math.random() * 3) + 1;
            spawnFishes(quantidade); 
            state.lastFishRespawn = agora;
            console.log(quantidade + " novos peixes nasceram no rio.");
        }
    }
}
export function cleanDeadFishes() {
    for (let i = fishes.length - 1; i >= 0; i--) {
        if (!fishes[i].alive) {
            fishes.splice(i, 1);
        }
    }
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

    for (let i = fireflies.length - 1; i >= 0; i--) {
        let f = fireflies[i];
        f.x += f.vx * state.dt;
        f.y += f.vy * state.dt;

        f.x += Math.sin(Date.now() * 0.002 + f.pulse) * 0.12;
        f.y += Math.cos(Date.now() * 0.001 + f.pulse) * 0.12;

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
// 🌿 ALGAS AQUÁTICAS LIMPAS E PLANAS (.IO STYLE)
export function drawAlgae(offsetX, offsetY) {
    algae.forEach(group => {
        if (group.x < offsetX - 100 || group.x > offsetX + canvas.width + 100 ||
            group.y < offsetY - 100 || group.y > offsetY + canvas.height + 100) return;
        group.stalks.forEach(s => {
            ctx.save();
            const time = Date.now() * group.speed + s.phase;
            const swayX = Math.sin(time) * 12;

            const baseX = group.x + s.offX - offsetX;
            const baseY = group.y - offsetY;
            const tipX = baseX + swayX;
            const tipY = baseY - s.size;

            ctx.lineCap = "round";

            ctx.strokeStyle = s.color;
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = s.width;
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.quadraticCurveTo(baseX + swayX * 0.3, baseY - s.size * 0.5, tipX, tipY);
            ctx.stroke();

            ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
            ctx.lineWidth = s.width * 0.3;
            ctx.stroke();

            ctx.restore();
        });
    });
}
