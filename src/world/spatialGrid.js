// 🗺️ SISTEMA DE OTIMIZAÇÃO: SPATIAL HASH GRID (ZERO ALLOCATION)
export const SpatialGrid = {
    cellSize: 250,
    staticCells: new Map(),
    dynamicCells: new Map(),
    nearbyBuffer: [],

    _cellKey(x, y) {
        return `${Math.floor(x / this.cellSize)},${Math.floor(y / this.cellSize)}`;
    },

    clearStatic() {
        this.staticCells.clear();
    },

    insertStatic(obj) {
        const key = this._cellKey(obj.x, obj.y);
        let cell = this.staticCells.get(key);
        if (!cell) { cell = []; this.staticCells.set(key, cell); }
        cell.push(obj);
    },

    removeStatic(obj) {
        const cx = Math.floor(obj.x / this.cellSize);
        const cy = Math.floor(obj.y / this.cellSize);
        let foundKey = `${cx},${cy}`;
        let lista = this.staticCells.get(foundKey);
        let idx = lista ? lista.indexOf(obj) : -1;
        if (idx === -1) {
            for (let i = -1; i <= 1 && idx === -1; i++) {
                for (let j = -1; j <= 1 && idx === -1; j++) {
                    if (i === 0 && j === 0) continue;
                    const k = `${cx + i},${cy + j}`;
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
    },

    clearDynamic() {
        this.dynamicCells.clear();
    },

    insertDynamic(obj) {
        const key = this._cellKey(obj.x, obj.y);
        let cell = this.dynamicCells.get(key);
        if (!cell) { cell = []; this.dynamicCells.set(key, cell); }
        cell.push(obj);
    },

    getNearby(x, y) {
        this.nearbyBuffer.length = 0;
        const cx = Math.floor(x / this.cellSize);
        const cy = Math.floor(y / this.cellSize);

        for (let i = -1; i <= 1; i++) {
            for (let j = -1; j <= 1; j++) {
                const key = `${cx + i},${cy + j}`;
                const statics = this.staticCells.get(key);
                if (statics) {
                    for (let k = 0; k < statics.length; k++) this.nearbyBuffer.push(statics[k]);
                }
                const dynamics = this.dynamicCells.get(key);
                if (dynamics) {
                    for (let k = 0; k < dynamics.length; k++) this.nearbyBuffer.push(dynamics[k]);
                }
            }
        }
        return this.nearbyBuffer;
    }
};