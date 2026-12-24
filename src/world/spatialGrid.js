// SISTEMA DE OTIMIZACAO: SPATIAL HASH GRID (ZERO ALLOCATION)
export const SpatialGrid = {
    cellSize: 250,
    staticCells: new Map(),
    dynamicCells: new Map(),
    _activeDynCells: [],
    nearbyBuffer: [],

    _cellKey(x, y) {
        const cx = Math.floor(x / this.cellSize);
        const cy = Math.floor(y / this.cellSize);
        return (cx + 2048) * 4096 + (cy + 2048);
    },

    clearStatic() {
        this.staticCells.clear();
    },

    insertStatic(obj) {
        if (!obj || !Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return;
        const key = this._cellKey(obj.x, obj.y);
        let cell = this.staticCells.get(key);
        if (!cell) { cell = []; this.staticCells.set(key, cell); }
        cell.push(obj);
        obj._sgKey = key;
    },

    removeStatic(obj) {
        if (!obj) return;
        let foundKey = obj._sgKey;
        let lista = foundKey !== undefined ? this.staticCells.get(foundKey) : null;
        let idx = lista ? lista.indexOf(obj) : -1;

        if (idx === -1 && Number.isFinite(obj.x) && Number.isFinite(obj.y)) {
            const cx = Math.floor(obj.x / this.cellSize);
            const cy = Math.floor(obj.y / this.cellSize);
            for (let i = -1; i <= 1 && idx === -1; i++) {
                const base = (cx + i + 2048) * 4096 + 2048;
                for (let j = -1; j <= 1 && idx === -1; j++) {
                    const k = base + cy + j;
                    const l2 = this.staticCells.get(k);
                    if (l2) {
                        const k2 = l2.indexOf(obj);
                        if (k2 !== -1) { lista = l2; idx = k2; foundKey = k; }
                    }
                }
            }
        }
        if (lista && idx !== -1) {
            lista[idx] = lista[lista.length - 1];
            lista.pop();
            if (lista.length === 0) this.staticCells.delete(foundKey);
        }
        obj._sgKey = undefined;
    },

    clearDynamic() {
        for (let i = 0; i < this._activeDynCells.length; i++) {
            this._activeDynCells[i].length = 0;
        }
        this._activeDynCells.length = 0;
        if (this.dynamicCells.size > 4096) this.dynamicCells.clear();
    },

    insertDynamic(obj) {
        if (!obj || !Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return;
        const key = this._cellKey(obj.x, obj.y);
        let cell = this.dynamicCells.get(key);
        if (!cell) { cell = []; this.dynamicCells.set(key, cell); }
        if (cell.length === 0) this._activeDynCells.push(cell);
        cell.push(obj);
    },

    getNearby(x, y, out = this.nearbyBuffer) {
        out.length = 0;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return out;
        const cx = Math.floor(x / this.cellSize);
        const cy = Math.floor(y / this.cellSize);

        for (let i = -1; i <= 1; i++) {
            const base = (cx + i + 2048) * 4096 + 2048;
            for (let j = -1; j <= 1; j++) {
                const key = base + cy + j;
                const statics = this.staticCells.get(key);
                if (statics) {
                    for (let k = 0; k < statics.length; k++) out.push(statics[k]);
                }
                const dynamics = this.dynamicCells.get(key);
                if (dynamics && dynamics.length > 0) {
                    for (let k = 0; k < dynamics.length; k++) out.push(dynamics[k]);
                }
            }
        }
        return out;
    }
};