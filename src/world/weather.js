import { DAY_DURATION, NIGHT_DURATION } from '../core/constants.js';
import { SNOW_BIOME_Y } from '../../shared/constants.js';
import { tocarSomTrovao } from '../audio/sounds.js';
import { SpatialGrid } from './spatialGrid.js';
import { isInColdBiome, isInRiver } from './map.js';
import { isLowPerf, isMobile } from '../core/state.js';
import { t } from '../lang/i18n.js';

// Guarda o estado de todo o clima do jogo
export const weatherState = {
    current: "clear", // "clear", "cloudy", "rain", "storm"
    timer: 120 + Math.random() * 60,
    cloudCoverage: 0,
    lightningFlash: 0,
    nextLightningTimer: 0,
    rainSplashes: [],
    activeLightnings: [],
    rainTextTimer: 0,
    isRaining: false,
    fireZones: [],
    mistClouds: []
};
const _snowFlakes = [];
const _arvoresRaio = [];
const _rainDrops = Array.from({ length: 120 }, () => ({
    rx: Math.random(),
    ry: Math.random(),
    spd: 11 + Math.random() * 6,
    sz: Math.random()
}));
for (let i = 0; i < 40; i++) {
    weatherState.rainSplashes.push({ x: 0, y: 0, r: 1.5, alpha: 0, active: false });
}

const mistSprite = document.createElement("canvas");
mistSprite.width = 256;
mistSprite.height = 256;
{
    const mg = mistSprite.getContext("2d");
    const grad = mg.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(220, 225, 230, 1)");
    grad.addColorStop(1, "rgba(220, 225, 230, 0)");
    mg.fillStyle = grad;
    mg.fillRect(0, 0, 256, 256);
}

const fireZoneSprite = document.createElement("canvas");
fireZoneSprite.width = 128;
fireZoneSprite.height = 128;
{
    const fg = fireZoneSprite.getContext("2d");
    const grad = fg.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(255, 235, 59, 0.85)");
    grad.addColorStop(0.5, "rgba(255, 87, 34, 0.55)");
    grad.addColorStop(1, "rgba(255, 87, 34, 0)");
    fg.fillStyle = grad;
    fg.fillRect(0, 0, 128, 128);
}

// Inicializa as nuvens de névoa
for (let i = 0; i < 10; i++) {
    weatherState.mistClouds.push({
        x: Math.random() * 1280,
        y: Math.random() * 720,
        r: 200 + Math.random() * 200,
        vx: -0.2 - Math.random() * 0.4,
        vy: (Math.random() - 0.5) * 0.1,
        alpha: 0.05 + Math.random() * 0.08
    });
}
export function criarZonaFogoRaio(x, y) {
    if (isInRiver(x, y)) return;
    weatherState.fireZones.push({
        x, y,
        r: 44,
        life: 240, // 4 segundos (240 frames)
        maxLife: 240,
        hitCooldown: 0
    });
}
// 1. ATUALIZAÇÃO LÓGICA DO CLIMA
export function updateWeather(dt, passouUmSegundo, dayCount, player, hintSystem, isGameStarted, createParticles, addScreenShake, isMultiplayer = false) {
    if (!isGameStarted) return;

    if (!player.dead && !isMultiplayer && passouUmSegundo) {
        weatherState.timer--;

        if (weatherState.timer <= 0) {
            if (weatherState.current === "clear") {
                weatherState.current = Math.random() < 0.45 ? "cloudy" : "clear";
                weatherState.timer = 90 + Math.random() * 90;
            } else if (weatherState.current === "cloudy") {
                if (dayCount === 1) {
                    weatherState.current = Math.random() < 0.5 ? "clear" : "cloudy";
                } else {
                    let r = Math.random();
                    if (r < 0.35) weatherState.current = "clear";
                    else if (r < 0.75) weatherState.current = "rain";
                    else weatherState.current = "storm";
                }
                weatherState.timer = 80 + Math.random() * 80;
            } else if (weatherState.current === "rain") {
                let r = Math.random();
                if (r < 0.35) weatherState.current = "storm";
                else weatherState.current = "cloudy";
                weatherState.timer = 70 + Math.random() * 70;
            } else if (weatherState.current === "storm") {
                weatherState.current = "rain";
                weatherState.timer = 60 + Math.random() * 60;
            }

            if (weatherState.current === "cloudy") hintSystem.show(t("ui.alerts.weatherCloudy"), "tip");
            else if (weatherState.current === "rain") hintSystem.show(t("ui.alerts.weatherRain"), "tip");
            else if (weatherState.current === "storm") {
                hintSystem.show(t("ui.alerts.weatherStorm"), "alert");
                weatherState.rainTextTimer = 240;
            }
        }
    }

    weatherState.isRaining = (weatherState.current === "rain" || weatherState.current === "storm");

    let targetCoverage = 0.0;
    if (weatherState.current === "cloudy") targetCoverage = 0.55;
    else if (weatherState.current === "rain") targetCoverage = 0.82;
    else if (weatherState.current === "storm") targetCoverage = 1.0;
    weatherState.cloudCoverage += (targetCoverage - weatherState.cloudCoverage) * 0.015 * dt;

    // LÓGICA DE RAIOS REAIS DURANTE A TEMPESTADE
    if (!player.dead && !isMultiplayer && weatherState.current === "storm") {
        weatherState.nextLightningTimer -= 1 * dt;
        if (weatherState.nextLightningTimer <= 0) {
            weatherState.lightningFlash = 1.0;
            addScreenShake(16); // Balança a tela
            tocarSomTrovao();

            weatherState.nextLightningTimer = 300 + Math.random() * 420;

            let raioX, raioY;
            if (Math.random() < 0.04) {
                raioX = player.x + (Math.random() - 0.5) * 60;
                raioY = player.y + (Math.random() - 0.5) * 60;
            } else {
                const perto = SpatialGrid.getNearby(player.x, player.y);
                _arvoresRaio.length = 0;
                for (let i = 0; i < perto.length; i++) {
                    const r = perto[i];
                    if (r.alive && (r.type === "tree" || r.type === "palm")) _arvoresRaio.push(r);
                }
                if (_arvoresRaio.length > 0 && Math.random() < 0.50) {
                    const arvoreAlvo = _arvoresRaio[Math.floor(Math.random() * _arvoresRaio.length)];
                    raioX = arvoreAlvo.x;
                    raioY = arvoreAlvo.y;

                    arvoreAlvo.hp -= 70;
                    createParticles(raioX, raioY, "#ff5722", 12, 1.6);
                    if (arvoreAlvo.hp <= 0) {
                        arvoreAlvo.alive = false;
                        arvoreAlvo.respawnTimer = 0;
                        createParticles(raioX, raioY, "#5d4037", 14, 1.4);
                    }
                } else {
                    raioX = player.x + (Math.random() - 0.5) * 900;
                    raioY = player.y + (Math.random() - 0.5) * 700;
                }
            }

            let segmentos = [];
            let currX = raioX + (Math.random() - 0.5) * 180;
            let currY = raioY - 800;
            const passos = 12;
            for (let s = 0; s < passos; s++) {
                let nextX = (s === passos - 1) ? raioX : (currX + (raioX - currX) * 0.35 + (Math.random() - 0.5) * 45);
                let nextY = currY + 800 / passos;
                segmentos.push({ x1: currX, y1: currY, x2: nextX, y2: nextY });
                currX = nextX;
                currY = nextY;
            }

            weatherState.activeLightnings.push({ x: raioX, y: raioY, segmentos: segmentos, life: 9 });
            criarZonaFogoRaio(raioX, raioY);
            createParticles(raioX, raioY, "#ffffff", 16, 2.2);
            createParticles(raioX, raioY, "#ff9800", 12, 1.8);
            createParticles(raioX, raioY, "#00e5ff", 8, 1.5);

            const rdx = player.x - raioX, rdy = player.y - raioY;
            const rLim = player.r + 32;
            if (rdx * rdx + rdy * rdy < rLim * rLim) {
                player.hp -= 20;
                player.burnTimer = 180;
                addScreenShake(24);
                createParticles(player.x, player.y, "#ff5722", 15, 1.5);
                hintSystem.show(t("ui.alerts.lightningHit"), "alert");
                player.lastDamageCause = "⚡ " + t("death.lightning");
            }
        }
    }

    for (let i = weatherState.activeLightnings.length - 1; i >= 0; i--) {
        weatherState.activeLightnings[i].life -= 1 * dt;
        if (weatherState.activeLightnings[i].life <= 0) weatherState.activeLightnings.splice(i, 1);
    }

    const playerNaAguaFz = (!player.dead && weatherState.fireZones.length > 0) ? isInRiver(player.x, player.y) : true;
    for (let i = weatherState.fireZones.length - 1; i >= 0; i--) {
        const fz = weatherState.fireZones[i];
        if (fz.hitCooldown > 0) fz.hitCooldown -= 1 * dt;
        fz.life -= (weatherState.isRaining ? 1.5 : 1.0) * dt;

        if (Math.random() < (weatherState.isRaining ? 0.35 : 0.25)) {
            createParticles(
                fz.x + (Math.random() - 0.5) * fz.r,
                fz.y + (Math.random() - 0.5) * fz.r,
                weatherState.isRaining && Math.random() < 0.45 ? "#e0e0e0" : "#ff5722",
                1, 0.5
            );
        }

        if (!playerNaAguaFz) {
            const fdx = player.x - fz.x, fdy = player.y - fz.y;
            const fLim = fz.r + player.r;
            if (Math.abs(fdx) < fLim && Math.abs(fdy) < fLim && fdx * fdx + fdy * fdy < fLim * fLim) {
                player.burnTimer = Math.max(player.burnTimer, 150);
                if (fz.hitCooldown <= 0) {
                    player.hp -= 12;
                    fz.hitCooldown = 45;
                    hintSystem.show(t("ui.alerts.lightningFireHit"), "alert");
                    player.lastDamageCause = "🔥 " + t("death.fire");
                }
            }
        }

        if (fz.life <= 0) weatherState.fireZones.splice(i, 1);
    }
    if (weatherState.lightningFlash > 0) {
        weatherState.lightningFlash -= 0.045 * dt;
        if (weatherState.lightningFlash < 0) weatherState.lightningFlash = 0;
    }

    for (let i = 0; i < weatherState.rainSplashes.length; i++) {
        const sp = weatherState.rainSplashes[i];
        if (!sp.active) continue;
        sp.r += 0.25 * dt;
        sp.alpha -= 0.045 * dt;
        if (sp.alpha <= 0) sp.active = false;
    }

    if (weatherState.isRaining && weatherState.rainTextTimer > 0) {
        weatherState.rainTextTimer -= 1 * dt;
    }
}

// ==========================================
// 2. DESENHO DA CHUVA E DOS RAIOS
// ==========================================
export function drawWeather(ctx, canvas, camX, camY) {
    if (weatherState.cloudCoverage > 0.05) {
        ctx.save();
        ctx.globalAlpha = weatherState.cloudCoverage * 0.42;
        ctx.fillStyle = "#191e28";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
    }

    if (weatherState.isRaining) {
        ctx.save();
        const isStorm = (weatherState.current === "storm");
        const naNeveCentro = isInColdBiome(camX + canvas.width * 0.5, camY + canvas.height * 0.5);
        const numDrops = (isMobile || isLowPerf) ? (isStorm ? 48 : 26) : (isStorm ? 120 : 65);
        const windTilt = isStorm ? 9 : 4;
        const dropLen = isStorm ? 24 : 16;

        ctx.strokeStyle = isStorm ? "rgba(220, 235, 255, 0.45)" : "rgba(200, 220, 240, 0.28)";
        ctx.lineWidth = isStorm ? 2.0 : 1.4;
        ctx.fillStyle = "rgba(240, 250, 255, 0.80)";

        // Lote único de chuva + lote único de flocos de neve com gotas contínuas (zero GC)
        const cw = canvas.width || 1280;
        const ch = canvas.height || 720;
        const dtClima = Math.min(2.5, Math.max(0.25, (weatherState._lastDrawT ? (performance.now() - weatherState._lastDrawT) / 16.67 : 1)));
        weatherState._lastDrawT = performance.now();

        const pertoDaNeve = camY < SNOW_BIOME_Y + 1200;
        _snowFlakes.length = 0;
        ctx.beginPath();
        for (let i = 0; i < numDrops; i++) {
            const d = _rainDrops[i];
            const naNeveGota = pertoDaNeve ? isInColdBiome(d.rx * cw + camX, d.ry * ch + camY) : false;
            const velQueda = naNeveGota ? (isStorm ? 4.2 : 2.2) : d.spd;
            const velVento = naNeveGota ? (isStorm ? 2.4 : 0.7) : windTilt * 0.55;
            d.rx = (d.rx + (velVento * dtClima) / cw) % 1;
            if (d.rx < 0) d.rx += 1;
            d.ry = d.ry + (velQueda * dtClima) / ch;
            if (d.ry >= 1) {
                d.ry -= 1;
                if (!naNeveGota && !isLowPerf && !isMobile && Math.random() < 0.35) {
                    for (let si = 0; si < weatherState.rainSplashes.length; si++) {
                        const sp = weatherState.rainSplashes[si];
                        if (!sp.active) {
                            sp.active = true;
                            sp.x = d.rx * cw + camX;
                            sp.y = (0.15 + Math.random() * 0.8) * ch + camY;
                            sp.r = 1.5;
                            sp.alpha = 0.45;
                            break;
                        }
                    }
                }
            }
            const gx = d.rx * cw;
            const gy = d.ry * ch;
            if (naNeveGota) {
                const tam = isStorm ? (1.8 + d.sz * 2.2) : (1.2 + d.sz * 1.6);
                _snowFlakes.push(gx, gy, tam);
                continue;
            }
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx + windTilt, gy + dropLen);
        }
        ctx.stroke();

        if (_snowFlakes.length > 0) {
            ctx.beginPath();
            for (let i = 0; i < _snowFlakes.length; i += 3) {
                const gx = _snowFlakes[i], gy = _snowFlakes[i + 1], tam = _snowFlakes[i + 2];
                ctx.moveTo(gx + tam, gy);
                ctx.arc(gx, gy, tam, 0, Math.PI * 2);
            }
            ctx.fill();
        }

        ctx.strokeStyle = "rgba(255, 255, 255, 0.30)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i < weatherState.rainSplashes.length; i++) {
            const sp = weatherState.rainSplashes[i];
            if (!sp.active) continue;
            const sx = sp.x - camX, sy = sp.y - camY;
            if (sx < -30 || sx > cw + 30 || sy < -30 || sy > ch + 30) continue;
            ctx.moveTo(sx + sp.r * 1.8, sy);
            ctx.ellipse(sx, sy, sp.r * 1.8, sp.r * 0.7, 0, 0, Math.PI * 2);
        }
        ctx.stroke();

        if (weatherState.rainTextTimer > 0 && isStorm) {
            if (Math.floor(Date.now() / 350) % 2 === 0) {
                ctx.fillStyle = "#ecf0f1";
                ctx.strokeStyle = "rgba(30, 80, 140, 0.85)";
                ctx.lineWidth = 4;
                ctx.font = "bold 52px Arial Black";
                ctx.textAlign = "center";
                const txtStorm = t(naNeveCentro ? "ui.weather.blizzard" : "ui.weather.lightningStorm");
                ctx.strokeText(txtStorm, cw / 2, ch / 2);
                ctx.fillText(txtStorm, cw / 2, ch / 2);
            }
        }
        ctx.restore();
    }
    if (weatherState.fireZones.length > 0) {
        ctx.save();
        const agoraFz = Date.now();
        for (let i = 0; i < weatherState.fireZones.length; i++) {
            const fz = weatherState.fireZones[i];
            const sx = fz.x - camX, sy = fz.y - camY;
            if (sx < -80 || sx > canvas.width + 80 || sy < -80 || sy > canvas.height + 80) continue;
            const alpha = Math.max(0.2, Math.min(1, fz.life / 40));
            const rad = fz.r + Math.sin(agoraFz * 0.02 + fz.x) * 4;
            ctx.globalAlpha = alpha * 0.85;
            ctx.drawImage(fireZoneSprite, sx - rad, sy - rad, rad * 2, rad * 2);
        }
        ctx.restore();
    }
    if (weatherState.activeLightnings.length > 0) {
        ctx.save();
        for (let i = 0; i < weatherState.activeLightnings.length; i++) {
            const segs = weatherState.activeLightnings[i].segmentos;
            ctx.strokeStyle = "rgba(150, 225, 255, 0.65)";
            ctx.lineWidth = 6;
            ctx.beginPath();
            for (let j = 0; j < segs.length; j++) {
                const seg = segs[j];
                ctx.moveTo(seg.x1 - camX, seg.y1 - camY);
                ctx.lineTo(seg.x2 - camX, seg.y2 - camY);
            }
            ctx.stroke();

            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2.2;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            for (let j = 0; j < segs.length; j++) {
                const seg = segs[j];
                ctx.moveTo(seg.x1 - camX, seg.y1 - camY);
                ctx.lineTo(seg.x2 - camX, seg.y2 - camY);
            }
            ctx.stroke();
        }
        ctx.restore();
    }

    if (weatherState.lightningFlash > 0) {
        ctx.save();
        ctx.globalAlpha = weatherState.lightningFlash * 0.85;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
    }
}

// ==========================================
// 3. EFEITOS DE ATMOSFERA E TRANSIÇÃO (DIA/NOITE/NÉVOA)
// ==========================================
export function drawAtmosphereEffects(ctx, canvas, dt, isGameStarted, player, isBloodMoon, isDay, worldTime, dayCount, currentMoon) {
    if (!isGameStarted || player.dead) return;

    if (weatherState.isRaining) {
        ctx.save();
        const maxMist = (isMobile || isLowPerf) ? 3 : weatherState.mistClouds.length;
        for (let i = 0; i < maxMist; i++) {
            const c = weatherState.mistClouds[i];
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            if (c.x < -c.r) c.x = canvas.width + c.r;
            if (c.x > canvas.width + c.r) c.x = -c.r;
            if (c.y < -c.r) c.y = canvas.height + c.r;
            if (c.y > canvas.height + c.r) c.y = -c.r;

            ctx.globalAlpha = c.alpha;
            ctx.drawImage(mistSprite, c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
        }
        ctx.restore();
    }

    if (!isDay && (isBloodMoon || (currentMoon && currentMoon.tint))) {
        let factorNoite = 1.0;
        if (worldTime <= 20) factorNoite = worldTime / 20;
        else if (worldTime >= NIGHT_DURATION - 20) factorNoite = (NIGHT_DURATION - worldTime) / 20;
        factorNoite = Math.max(0, Math.min(1, factorNoite));

        ctx.save();
        if (isBloodMoon) {
            ctx.globalAlpha = factorNoite * 0.18;
            ctx.fillStyle = "#8b0000";
        } else {
            ctx.globalAlpha = factorNoite;
            ctx.fillStyle = currentMoon.tint;
        }
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
    }

    if (isDay) {
        ctx.save();
        const limitDusk = DAY_DURATION - 20;
        if (worldTime >= limitDusk) {
            const factor = (worldTime - limitDusk) / 20;
            ctx.globalAlpha = factor * 0.56;
            ctx.fillStyle = "#482a1e";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (worldTime <= 20) {
            if (dayCount > 1) {
                const factor = 1 - (worldTime / 20);
                ctx.globalAlpha = factor * 0.45;
                ctx.fillStyle = "#000000";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
        }
        ctx.restore();
    }
}
// Adicione no final de src/world/weather.js:
export function resetWeather() {
    weatherState.current = "clear";
    weatherState.timer = 120 + Math.random() * 60;
    weatherState.cloudCoverage = 0;
    weatherState.lightningFlash = 0;
    weatherState.nextLightningTimer = 0;
    weatherState.activeLightnings.length = 0;
    for (let i = 0; i < weatherState.rainSplashes.length; i++) weatherState.rainSplashes[i].active = false;
    weatherState.isRaining = false;
    weatherState.rainTextTimer = 0;
    weatherState.fireZones.length = 0;
}