// 🧱 GRADE ESPACIAL SIMPLES (células de 250px) usada pelo servidor para obstáculos
const CELULA = 250;
const GRID_OFFSET = 1048576;
const GRID_STRIDE = 2097152;

function gridKey(cx, cy) {
    return (cx + GRID_OFFSET) * GRID_STRIDE + (cy + GRID_OFFSET);
}

export function gridInsert(grid, obj) {
    const key = gridKey(Math.floor(obj.x / CELULA), Math.floor(obj.y / CELULA));
    let lista = grid.get(key);
    if (!lista) { lista = []; grid.set(key, lista); }
    lista.push(obj);
}

export function gridRemove(grid, obj) {
    const key = gridKey(Math.floor(obj.x / CELULA), Math.floor(obj.y / CELULA));
    const lista = grid.get(key);
    if (!lista) return;
    const idx = lista.indexOf(obj);
    if (idx !== -1) {
        lista[idx] = lista[lista.length - 1];
        lista.pop();
        if (lista.length === 0) grid.delete(key);
    }
}

export function gridNearby(grid, x, y, out = null) {
    const res = out || [];
    if (out) res.length = 0;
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
