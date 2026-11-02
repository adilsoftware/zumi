// 🗺️ SISTEMA DE OTIMIZAÇÃO: SPATIAL HASH GRID (ZERO ALLOCATION)
export const SpatialGrid = {
    cellSize: 250,
    staticCells: new Map(),
    dynamicCells: new Map(),
    nearbyBuffer: [], // Reutiliza sempre o mesmo array para evitar criar lixo de memória

    insertStatic(obj) {
        const cx = Math.floor(obj.x / this.cellSize);
        const cy = Math.floor(obj.y / this.cellSize);
        const key = `${cx},${cy}`;
        if (!this.staticCells.has(key)) this.staticCells.set(key, []);
        this.staticCells.get(key).push(obj);
    },

    // Remove um objeto estático da grade (ex.: cerca/fogueira destruída), evitando hitbox invisível
    removeStatic(obj) {
        const cx = Math.floor(obj.x / this.cellSize);
        const cy = Math.floor(obj.y / this.cellSize);
        const key = `${cx},${cy}`;
        let lista = this.staticCells.get(key);
        let idx = lista ? lista.indexOf(obj) : -1;
        if (idx === -1) {
            // Objeto pode ter sido empurrado de célula (fogueiras deslizam): procura nas células vizinhas
            for (let i = -1; i <= 1 && idx === -1; i++) {
                for (let j = -1; j <= 1 && idx === -1; j++) {
                    const l2 = this.staticCells.get(`${cx + i},${cy + j}`);
                    if (l2) {
                        const k2 = l2.indexOf(obj);
                        if (k2 !== -1) { lista = l2; idx = k2; }
                    }
                }
            }
        }
        if (lista && idx !== -1) {
            lista[idx] = lista[lista.length - 1]; // troca com o último e remove (O(1))
            lista.pop();
        }
    },

    clearDynamic() {
        this.dynamicCells.clear();
    },

    insertDynamic(obj) {
        const cx = Math.floor(obj.x / this.cellSize);
        const cy = Math.floor(obj.y / this.cellSize);
        const key = `${cx},${cy}`;
        if (!this.dynamicCells.has(key)) this.dynamicCells.set(key, []);
        this.dynamicCells.get(key).push(obj);
    },

    getNearby(x, y) {
        this.nearbyBuffer.length = 0; // Limpa o buffer sem desalocar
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