// 💥 Colisão em grupo (Sweep-and-Prune) — extraído de worldSim.js
const _sapBuf = [];
const _cmpX = (a, b) => a.x - b.x;

function ordenarPorX(buf, n) {
    if (n <= 1) return;
    if (n === 2) {
        if (buf[0].x > buf[1].x) {
            const t = buf[0]; buf[0] = buf[1]; buf[1] = t;
        }
        return;
    }
    if (n <= 20) {
        for (let i = 1; i < n; i++) {
            const cur = buf[i];
            const cx = cur.x;
            let j = i - 1;
            while (j >= 0 && buf[j].x > cx) {
                buf[j + 1] = buf[j];
                j--;
            }
            buf[j + 1] = cur;
        }
        return;
    }
    buf.sort(_cmpX);
}

export function resolverColisoesGrupo(lista, ativoFn, raioFn, empuxo = 0.5, filtroFn = null, aoColidir = null) {
    _sapBuf.length = 0;
    let maxR = 0;
    for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        if (!ativoFn(e)) continue;
        const r = raioFn(e);
        if (r > maxR) maxR = r;
        _sapBuf.push(e);
    }
    const n = _sapBuf.length;
    if (n < 2) {
        _sapBuf.length = 0;
        return;
    }
    ordenarPorX(_sapBuf, n);
    const limX = maxR * 2 + 4;

    for (let i = 0; i < n; i++) {
        const e1 = _sapBuf[i];
        const r1 = raioFn(e1);
        for (let k = i + 1; k < n; k++) {
            const e2 = _sapBuf[k];
            const dx = e2.x - e1.x;
            if (dx > limX) break;
            if (filtroFn && !filtroFn(e1, e2)) continue;
            const r2 = raioFn(e2);
            const minD = r1 + r2;
            if (dx >= minD) continue;
            const dy = e2.y - e1.y;
            if (dy >= minD || dy <= -minD) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 < minD * minD) {
                let cx, cy;
                if (d2 > 0) {
                    const d = Math.sqrt(d2);
                    const inv = ((minD - d) * empuxo) / d;
                    cx = dx * inv;
                    cy = dy * inv;
                } else {
                    const ang = Math.random() * Math.PI * 2;
                    const ov = minD * empuxo;
                    cx = Math.cos(ang) * ov;
                    cy = Math.sin(ang) * ov;
                }
                e1.x -= cx; e1.y -= cy;
                e2.x += cx; e2.y += cy;
                if (aoColidir) aoColidir(e1, e2);
            }
        }
    }
    _sapBuf.length = 0;
}

const _sapBufA = [];
const _sapBufB = [];

// Colisão Sweep-and-Prune entre dois grupos distintos (ordena por X para evitar O(N*M) na Raspberry Pi 3)
export function resolverColisoesEntre(listaA, ativoA, raioA, listaB, ativoB, raioB, empuxo = 0.5, aoColidir = null) {
    _sapBufA.length = 0;
    _sapBufB.length = 0;
    let maxRA = 0, maxRB = 0;
    let minXA = Infinity, maxXA = -Infinity, minYA = Infinity, maxYA = -Infinity;
    for (let i = 0; i < listaA.length; i++) {
        const e = listaA[i];
        if (!ativoA(e)) continue;
        const r = raioA(e);
        if (r > maxRA) maxRA = r;
        if (e.x < minXA) minXA = e.x;
        if (e.x > maxXA) maxXA = e.x;
        if (e.y < minYA) minYA = e.y;
        if (e.y > maxYA) maxYA = e.y;
        _sapBufA.push(e);
    }
    const nA = _sapBufA.length;
    if (nA === 0) return;
    let minXB = Infinity, maxXB = -Infinity, minYB = Infinity, maxYB = -Infinity;
    for (let i = 0; i < listaB.length; i++) {
        const e = listaB[i];
        if (!ativoB(e)) continue;
        const r = raioB(e);
        if (r > maxRB) maxRB = r;
        if (e.x < minXB) minXB = e.x;
        if (e.x > maxXB) maxXB = e.x;
        if (e.y < minYB) minYB = e.y;
        if (e.y > maxYB) maxYB = e.y;
        _sapBufB.push(e);
    }
    const nB = _sapBufB.length;
    if (nB === 0) { _sapBufA.length = 0; return; }

    const limX = maxRA + maxRB + 4;
    if (maxXA + limX < minXB || maxXB + limX < minXA || maxYA + limX < minYB || maxYB + limX < minYA) {
        _sapBufA.length = 0;
        _sapBufB.length = 0;
        return;
    }

    ordenarPorX(_sapBufA, nA);
    ordenarPorX(_sapBufB, nB);
    let kStart = 0;

    for (let i = 0; i < nA; i++) {
        const e1 = _sapBufA[i];
        const r1 = raioA(e1);
        while (kStart < nB && _sapBufB[kStart].x < e1.x - limX) kStart++;
        for (let k = kStart; k < nB; k++) {
            const e2 = _sapBufB[k];
            const dx = e2.x - e1.x;
            if (dx > limX) break;
            const minD = r1 + raioB(e2);
            if (dx >= minD || dx <= -minD) continue;
            const dy = e2.y - e1.y;
            if (dy >= minD || dy <= -minD) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 >= minD * minD) continue;
            let cx, cy;
            if (d2 > 0) {
                const d = Math.sqrt(d2);
                const inv = ((minD - d) * empuxo) / d;
                cx = dx * inv; cy = dy * inv;
            } else {
                const ang = Math.random() * Math.PI * 2;
                cx = Math.cos(ang) * minD * empuxo;
                cy = Math.sin(ang) * minD * empuxo;
            }
            e1.x -= cx; e1.y -= cy;
            e2.x += cx; e2.y += cy;
            if (aoColidir) aoColidir(e1, e2, d2);
        }
    }
    _sapBufA.length = 0;
    _sapBufB.length = 0;
}
