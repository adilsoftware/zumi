// 💥 Colisão em grupo (Sweep-and-Prune) — extraído de worldSim.js
const _sapBuf = [];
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
    _sapBuf.sort((a, b) => a.x - b.x);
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
