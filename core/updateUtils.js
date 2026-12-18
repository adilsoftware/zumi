// 🧰 FUNÇÕES AUXILIARES (distâncias, colisão, busca de arbustos)

import { circularRiver, mapLayout, rivers } from '../world/map.js';
import { bushes, state } from './state.js';

export function aguaMaisPerto(px, py) {
    let dist = Infinity, dx = 0;
    const aguas = mapLayout.aguas;
    if (aguas && aguas.length > 0) {
        for (let i = 0; i < aguas.length; i++) {
            const a = aguas[i];
            if (a.kind === "circle") {
                const dc = Math.hypot(px - a.x, py - a.y);
                const d = Math.max(0, dc - a.r);
                if (d < dist) { dist = d; dx = dc > 0 ? (a.x - px) * (d / dc) : 0; }
            } else {
                const vx = a.x2 - a.x1, vy = a.y2 - a.y1, len2 = vx * vx + vy * vy;
                let t = len2 > 0 ? ((px - a.x1) * vx + (py - a.y1) * vy) / len2 : 0;
                if (t < 0) t = 0; else if (t > 1) t = 1;
                const sx = a.x1 + t * vx, sy = a.y1 + t * vy;
                const dc = Math.hypot(px - sx, py - sy);
                const d = Math.max(0, dc - a.r);
                if (d < dist) { dist = d; dx = dc > 0 ? (sx - px) * (d / dc) : 0; }
            }
        }
        return { dist, dx };
    }
    const r0 = rivers[0];
    if (r0) {
        const nx = Math.max(r0.x, Math.min(px, r0.x + r0.w));
        const ny = Math.max(r0.y, Math.min(py, r0.y + r0.h));
        dist = Math.hypot(px - nx, py - ny);
        dx = nx - px;
    }
    if (circularRiver && Number.isFinite(circularRiver.x)) {
        const dc = Math.hypot(px - circularRiver.x, py - circularRiver.y);
        const d = Math.max(0, dc - circularRiver.r);
        if (d < dist) { dist = d; dx = dc > 0 ? (circularRiver.x - px) * (d / dc) : 0; }
    }
    return { dist, dx };
}

export function distPontoSegmento(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay;
    const len2 = vx * vx + vy * vy;
    if (len2 === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * vx + (py - ay) * vy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

export function acharArbustoPerto(x, y, margem, pred) {
    if (state.bushGrid && state.bushGrid.size > 0) {
        const cx0 = Math.floor((x - margem) / 500), cx1 = Math.floor((x + margem) / 500);
        const cy0 = Math.floor((y - margem) / 500), cy1 = Math.floor((y + margem) / 500);
        for (let cx = cx0; cx <= cx1; cx++) {
            for (let cy = cy0; cy <= cy1; cy++) {
                const cell = state.bushGrid.get(`${cx},${cy}`);
                if (!cell) continue;
                for (let k = 0; k < cell.length; k++) {
                    if (pred(cell[k])) return cell[k];
                }
            }
        }
        return null;
    }
    for (let i = 0; i < bushes.length; i++) {
        if (pred(bushes[i])) return bushes[i];
    }
    return null;
}

export function empurrarDeCirculo(entidade, tx, ty, minDist) {
    const dx = entidade.x - tx;
    const dy = entidade.y - ty;
    if (Math.abs(dx) >= minDist || Math.abs(dy) >= minDist) return;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist || distSq === 0) return;
    const dist = Math.sqrt(distSq);
    const fator = (minDist - dist) / dist;
    entidade.x += dx * fator;
    entidade.y += dy * fator;
}

const _cTransform = { left: 0, top: 0, sx: 1, sy: 1 };
let _cTransformAt = -9999, _cTransformW = 0, _cTransformH = 0;

export function getCanvasTransform(canvasEl, agora = performance.now()) {
    if (agora - _cTransformAt > 250 || _cTransformW !== canvasEl.width || _cTransformH !== canvasEl.height) {
        const r = canvasEl.getBoundingClientRect();
        _cTransform.left = r.left;
        _cTransform.top = r.top;
        _cTransform.sx = r.width > 0 ? canvasEl.width / r.width : 1;
        _cTransform.sy = r.height > 0 ? canvasEl.height / r.height : 1;
        _cTransformAt = agora;
        _cTransformW = canvasEl.width;
        _cTransformH = canvasEl.height;
    }
    return _cTransform;
}
