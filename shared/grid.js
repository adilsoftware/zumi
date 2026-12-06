// 🧱 GRADE ESPACIAL SIMPLES (células de 250px) usada pelo servidor para obstáculos
const CELULA = 250;

export function gridInsert(grid, obj) {
    const key = `${Math.floor(obj.x / CELULA)},${Math.floor(obj.y / CELULA)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(obj);
}

export function gridRemove(grid, obj) {
    const key = `${Math.floor(obj.x / CELULA)},${Math.floor(obj.y / CELULA)}`;
    const lista = grid.get(key);
    if (!lista) return;
    const idx = lista.indexOf(obj);
    if (idx !== -1) {
        lista[idx] = lista[lista.length - 1];
        lista.pop();
        if (lista.length === 0) grid.delete(key);
    }
}

export function gridNearby(grid, x, y) {
    const res = [];
    const cx = Math.floor(x / CELULA);
    const cy = Math.floor(y / CELULA);
    for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
            const lista = grid.get(`${cx + i},${cy + j}`);
            if (lista) for (let k = 0; k < lista.length; k++) res.push(lista[k]);
        }
    }
    return res;
}
