// GRADE ESPACIAL SIMPLES (celulas de 250px) usada pelo servidor e simulacao compartilhada
const CELULA = 250;
const GRID_OFFSET = 1048576;
const GRID_STRIDE = 2097152;
const _defaultOut = [];

function gridKey(cx, cy) {
    return (cx + GRID_OFFSET) * GRID_STRIDE + (cy + GRID_OFFSET);
}

export function gridInsert(grid, obj) {
    if (!grid || !obj || !Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return;
    const key = gridKey(Math.floor(obj.x / CELULA), Math.floor(obj.y / CELULA));
    let lista = grid.get(key);
    if (!lista) { lista = []; grid.set(key, lista); }
    lista.push(obj);
    obj._gKey = key;
}

export function gridRemove(grid, obj) {
    if (!grid || !obj) return;
    let key = obj._gKey;
    let lista = key !== undefined ? grid.get(key) : null;
    let idx = lista ? lista.indexOf(obj) : -1;

    if (idx === -1 && Number.isFinite(obj.x) && Number.isFinite(obj.y)) {
        const base = gridKey(Math.floor(obj.x / CELULA), Math.floor(obj.y / CELULA));
        for (let i = -1; i <= 1 && idx === -1; i++) {
            const rk = base + i * GRID_STRIDE;
            for (let j = -1; j <= 1 && idx === -1; j++) {
                const k = rk + j;
                const l2 = grid.get(k);
                if (l2) {
                    const k2 = l2.indexOf(obj);
                    if (k2 !== -1) { lista = l2; idx = k2; key = k; }
                }
            }
        }
    }
    if (lista && idx !== -1) {
        lista[idx] = lista[lista.length - 1];
        lista.pop();
        if (lista.length === 0) grid.delete(key);
    }
    obj._gKey = undefined;
}

export function gridNearby(grid, x, y, out = null) {
    const res = out || _defaultOut;
    res.length = 0;
    if (!grid || !Number.isFinite(x) || !Number.isFinite(y)) return res;
    const base = gridKey(Math.floor(x / CELULA), Math.floor(y / CELULA));
    for (let i = -1; i <= 1; i++) {
        const rk = base + i * GRID_STRIDE;
        for (let j = -1; j <= 1; j++) {
            const lista = grid.get(rk + j);
            if (lista) {
                for (let k = 0; k < lista.length; k++) res.push(lista[k]);
            }
        }
    }
    return res;
}