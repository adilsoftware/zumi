// 📡 REDE POR PROXIMIDADE (Area of Interest)
// Cada jogador recebe só os zumbis, lobos, onças, coelhos e poções da sua região.
// Jogadores na mesma célula compartilham o MESMO pacote: o socket.io serializa uma única vez.

export const CELULA_AOI = 600;       // tamanho da célula que agrupa jogadores
export const RAIO_ENTIDADES = 1600;  // alcance mínimo garantido em cada eixo (pássaros/peixes usam 1300)

const LISTAS = ["zombies", "wolves", "jaguars", "animals", "pocoes"];

// Agrupa os jogadores pela célula em que estão
export function agruparPorCelula(players, tamanho = CELULA_AOI) {
    const grupos = new Map();
    for (const pid in players) {
        const p = players[pid];
        const col = Math.floor(p.x / tamanho);
        const lin = Math.floor(p.y / tamanho);
        const chave = col * 100000 + lin;
        let g = grupos.get(chave);
        if (!g) {
            g = { cx: (col + 0.5) * tamanho, cy: (lin + 0.5) * tamanho, ids: [] };
            grupos.set(chave, g);
        }
        g.ids.push(pid);
    }
    return grupos.values();
}

// Recorta o snapshot completo em volta de (cx, cy).
// `folga` cobre a distância do jogador até o centro da célula.
// `sempreVisiveis` = Set de ids enviados a qualquer distância (chefes).
export function filtrarSnapshot(snap, cx, cy, sempreVisiveis = null, folga = CELULA_AOI / 2) {
    const alcance = RAIO_ENTIDADES + folga;
    const saida = {};
    for (let li = 0; li < LISTAS.length; li++) {
        const nome = LISTAS[li];
        const origem = snap[nome] || [];
        const destino = [];
        for (let i = 0; i < origem.length; i++) {
            const e = origem[i];
            if ((Math.abs(e.x - cx) <= alcance && Math.abs(e.y - cy) <= alcance) ||
                (sempreVisiveis !== null && sempreVisiveis.has(e.id))) {
                destino.push(e);
            }
        }
        saida[nome] = destino;
    }
    return saida;
}

const _chefesIds = new Set();

// Chefes continuam visíveis para a sala toda (minimapa, barra de vida etc.)
export function idsDeChefes(sim) {
    _chefesIds.clear();
    for (let i = 0; i < sim.zombies.length; i++) {
        const z = sim.zombies[i];
        if (z.active && (z.type === "blood" || z.type === "fire_boss")) _chefesIds.add(z.id);
    }
    return _chefesIds.size > 0 ? _chefesIds : null;
}

// Ids dos jogadores que estão perto de um ponto (para eventos locais)
export function idsPerto(players, x, y, raio = RAIO_ENTIDADES) {
    const ids = [];
    for (const pid in players) {
        const p = players[pid];
        if (Math.abs(p.x - x) <= raio && Math.abs(p.y - y) <= raio) ids.push(pid);
    }
    return ids;
}
