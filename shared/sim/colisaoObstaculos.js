// 🧱 COLISÃO E DESVIO DE OBSTÁCULOS (compartilhado por zumbis, onças, lobos e tocas)
import { gridNearby } from "../grid.js";

export const ESTRUTURAS_PASSAVEIS = new Set(["base_marker", "cabin", "bed", "loot_bag", "gravestone", "dropped_item"]);

// Empurra a entidade para fora de um circulo. Retorna o angulo do empurrao, ou null se nao encostou.
export function empurrarDeCirculo(ent, cx, cy, minD) {
    const dx = ent.x - cx, dy = ent.y - cy;
    if (Math.abs(dx) >= minD || Math.abs(dy) >= minD) return null;
    const d = Math.hypot(dx, dy);
    if (d >= minD || d === 0) return null;
    const ang = Math.atan2(dy, dx);
    ent.x += Math.cos(ang) * (minD - d);
    ent.y += Math.sin(ang) * (minD - d);
    return ang;
}

export function empurrarDeEstruturas(ent, raio, estruturas, tiposBloqueio) {
    let angCol = null;
    for (let i = 0; i < estruturas.length; i++) {
        const s = estruturas[i];
        if (!tiposBloqueio.has(s.type)) continue;
        const ang = empurrarDeCirculo(ent, s.x, s.y, raio + (s.r || 24));
        if (ang !== null) angCol = ang;
    }
    return angCol;
}

export function girarPara(ent, alvo, taxa, dt) {
    let d = alvo - ent.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    ent.angle += d * Math.min(1, taxa * dt);
}

const _desvioRes = { rumo: 0, desviou: false, bateuEstrutura: false };
const _meioObsBuf = [];

// Desvio tangencial: se houver um círculo no caminho até o alvo, devolve o ângulo que passa rente a ele.
// ent.ladoDesvio/ladoTimer "seguram" o lado escolhido para o zumbi não ficar tremendo entre esquerda e direita.
// ATENÇÃO: retorna objeto reutilizado; leia os campos imediatamente sem guardar referência.
export function rumoComDesvio(ent, ang, distAlvo, obsGrid, destroyed, estruturas, dt) {
    const alcance = ent.r + 70;
    if (ent.ladoTimer > 0) ent.ladoTimer -= dt;

    const angCos = Math.cos(ang), angSin = Math.sin(ang);
    const alvoX = ent.x + angCos * distAlvo, alvoY = ent.y + angSin * distAlvo;
    const meio = gridNearby(obsGrid, ent.x + angCos * alcance * 0.6, ent.y + angSin * alcance * 0.6, _meioObsBuf);

    let rumo = ang;
    let bateuEstrutura = false, desviou = false;
    // Até 3 passadas: depois de contornar um tronco, confere se o novo rumo não aponta para outro
    for (let passo = 0; passo < 3; passo++) {
        const c = Math.cos(rumo), s = Math.sin(rumo);
        let melhor = false, melhorD = Infinity, melhorD2 = Infinity, melhorMin = 0, melhorDx = 0, melhorDy = 0, melhorEhEst = false;

        for (let i = 0; i < meio.length; i++) {
            const o = meio[i];
            if (o._moved || destroyed[o.mapIdx]) continue;
            const oy = o.type === "palm" ? o.y + 10 : o.y;
            const dx = o.x - ent.x, dy = oy - ent.y;
            const minD = ent.r + o.r + 4;
            const frente = dx * c + dy * s;
            if (frente <= 0 || frente > distAlvo) continue;
            if (Math.abs(-dx * s + dy * c) >= minD) continue;
            const maxD = minD + alcance;
            const d2 = dx * dx + dy * dy;
            if (d2 > maxD * maxD || d2 >= melhorD2) continue;
            const ax = alvoX - o.x, ay = alvoY - oy, rAlvo = o.r + 4;
            if (ax * ax + ay * ay < rAlvo * rAlvo) continue;
            melhor = true; melhorD2 = d2; melhorD = Math.sqrt(d2); melhorMin = minD; melhorDx = dx; melhorDy = dy; melhorEhEst = false;
        }
        if (estruturas) {
            for (let i = 0; i < estruturas.length; i++) {
                const st = estruturas[i];
                const sr = st.r || 24;
                const dx = st.x - ent.x, dy = st.y - ent.y;
                const minD = ent.r + sr + 4;
                const frente = dx * c + dy * s;
                if (frente <= 0 || frente > distAlvo) continue;
                if (Math.abs(-dx * s + dy * c) >= minD) continue;
                const maxD = minD + alcance;
                const d2 = dx * dx + dy * dy;
                if (d2 > maxD * maxD || d2 >= melhorD2) continue;
                const ax = alvoX - st.x, ay = alvoY - st.y, rAlvo = sr + 4;
                if (ax * ax + ay * ay < rAlvo * rAlvo) continue;
                melhor = true; melhorD2 = d2; melhorD = Math.sqrt(d2); melhorMin = minD; melhorDx = dx; melhorDy = dy; melhorEhEst = true;
            }
        }
        if (!melhor) break;

        desviou = true;
        if (melhorEhEst) bateuEstrutura = true;
        if (!(ent.ladoTimer > 0)) {
            const lateral = -melhorDx * angSin + melhorDy * angCos;
            ent.ladoDesvio = lateral > 0 ? -1 : 1;
        }
        ent.ladoTimer = 40;
        const base = Math.atan2(melhorDy, melhorDx);
        const abertura = melhorD <= melhorMin ? Math.PI * 0.55 : Math.asin(melhorMin / melhorD) + 0.08;
        rumo = base + ent.ladoDesvio * abertura;
    }
    _desvioRes.rumo = rumo;
    _desvioRes.desviou = desviou;
    _desvioRes.bateuEstrutura = bateuEstrutura;
    return _desvioRes;
}
