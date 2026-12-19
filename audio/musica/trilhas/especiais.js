// Tema de esperanca e perfis de perseguicao (Onca, Pantera Negra, Dente-de-Sabre e Lobo/Matilha)

export const ESP_BPM = 76;
export const ESP_COMPASSOS = [
    { raiz: 50, T: 4, mel: [[0, 66, 4], [4, 69, 4], [8, 74, 6], [14, 73, 2]] },
    { raiz: 45, T: 4, mel: [[0, 71, 4], [4, 69, 4], [8, 73, 8]] },
    { raiz: 47, T: 3, mel: [[0, 71, 4], [4, 74, 4], [8, 73, 4], [12, 71, 4]] },
    { raiz: 43, T: 4, mel: [[0, 67, 6], [6, 71, 2], [8, 74, 8]] },
    { raiz: 50, T: 4, mel: [[0, 78, 4], [4, 76, 4], [8, 74, 4], [12, 73, 2], [14, 71, 2]] },
    { raiz: 45, T: 4, mel: [[0, 69, 8], [8, 73, 4], [12, 76, 4]] },
    { raiz: 43, T: 4, mel: [[0, 74, 6], [6, 71, 2], [8, 67, 4], [12, 71, 4]] },
    { raiz: 45, T: 4, mel: [[0, 73, 8], [8, 69, 8]] },
    { raiz: 47, T: 3, mel: [[0, 74, 4], [4, 78, 4], [8, 76, 6], [14, 74, 2]] },
    { raiz: 43, T: 4, mel: [[0, 79, 4], [4, 76, 4], [8, 74, 8]] },
    { raiz: 50, T: 4, mel: [[0, 78, 6], [6, 74, 2], [8, 81, 8]] },
    { raiz: 45, T: 4, mel: [[0, 76, 4], [4, 73, 4], [8, 69, 8]] },
    { raiz: 47, T: 3, mel: [[0, 74, 6], [6, 71, 2], [8, 74, 4], [12, 78, 4]] },
    { raiz: 43, T: 4, mel: [[0, 79, 6], [6, 78, 2], [8, 76, 4], [12, 74, 4]] },
    { raiz: 45, T: 4, mel: [[0, 73, 4], [4, 76, 4], [8, 73, 4], [12, 71, 2], [14, 69, 2]] },
    { raiz: 50, T: 4, mel: [[0, 74, 16]], final: true }
];

// Compatibilidade com referencias antigas
export const CHASE_BPM = 150;
export const CHASE_BAIXO = { 0: 45, 2: 45, 4: 45, 6: 50, 7: 50, 8: 52, 9: 50, 10: 48, 12: 43, 14: 43 };
export const CHASE_BAIXO_B = { 0: 45, 3: 45, 6: 48, 8: 50, 10: 52, 11: 50, 12: 47, 14: 43 };

// Perfis distintos de perseguicao (cada um alterna linhas de baixo, timbres e motivos melodicos)
export const CHASE_PERFIS = {
    onca: {
        bpm: 150,
        comp: 16,
        baixos: [
            { 0: 45, 2: 45, 4: 45, 6: 50, 7: 50, 8: 52, 9: 50, 10: 48, 12: 43, 14: 43 },
            { 0: 45, 3: 45, 6: 48, 8: 50, 10: 52, 11: 50, 12: 47, 14: 43 },
            { 0: 45, 2: 48, 4: 50, 6: 48, 8: 45, 10: 43, 12: 48, 14: 47 }
        ],
        baixoInst: 'sawtooth',
        kickInst: 'kick',
        kickPassos: [0, 4, 8, 10, 12],
        snarePassos: [4, 12],
        extraInst: 'conga',
        extraPassos: [3, 6, 11, 14],
        leadInst: 'pizzicato',
        leadNotas: [69, 72, 74, 72, 69, 67, 72, 71],
        stabNotas: [57, 56]
    },
    pantera: {
        // Mini-Boss noturno/letal: mais rapido, grave, sombrio e agressivo (escala locria/frigia)
        bpm: 160,
        comp: 16,
        baixos: [
            { 0: 38, 2: 38, 3: 39, 6: 38, 8: 44, 10: 39, 12: 38, 14: 37 },
            { 0: 38, 2: 45, 4: 39, 6: 38, 8: 41, 10: 44, 12: 39, 14: 38 },
            { 0: 38, 1: 38, 4: 39, 6: 44, 8: 38, 10: 41, 12: 44, 14: 39 }
        ],
        baixoInst: 'sawtooth',
        kickInst: 'taiko',
        kickPassos: [0, 2, 6, 8, 10, 14],
        snarePassos: [4, 12, 15],
        extraInst: 'tribal',
        extraPassos: [3, 7, 11, 13],
        leadInst: 'metais',
        leadNotas: [62, 63, 68, 63, 62, 65, 68, 61],
        stabNotas: [50, 51]
    },
    sabre: {
        // Dente-de-Sabre na neve: pesado, brutal e glacial
        bpm: 138,
        comp: 16,
        baixos: [
            { 0: 40, 3: 40, 6: 43, 8: 40, 11: 41, 14: 38 },
            { 0: 40, 2: 40, 4: 47, 6: 45, 8: 43, 10: 41, 12: 40, 14: 39 }
        ],
        baixoInst: 'baixo',
        kickInst: 'taiko',
        kickPassos: [0, 3, 8, 11],
        snarePassos: [4, 12],
        extraInst: 'bigorna',
        extraPassos: [4, 12],
        leadInst: 'violoncelo',
        leadNotas: [64, 67, 69, 65, 64, 62, 67, 63],
        stabNotas: [52, 58]
    },
    lobo: {
        // Matilha de lobos: compasso de galope 12/8 (12 passos), correria coordenada
        bpm: 144,
        comp: 12,
        baixos: [
            { 0: 43, 2: 43, 3: 46, 5: 43, 6: 50, 8: 46, 9: 48, 11: 45 },
            { 0: 43, 3: 46, 5: 48, 6: 50, 8: 48, 9: 46, 11: 43 },
            { 0: 43, 2: 50, 3: 48, 6: 46, 8: 45, 9: 43, 11: 41 }
        ],
        baixoInst: 'sawtooth',
        kickInst: 'kick',
        kickPassos: [0, 3, 6, 9],
        snarePassos: [3, 9],
        extraInst: 'tom',
        extraPassos: [2, 5, 8, 11],
        leadInst: 'violoncelo',
        leadNotas: [67, 70, 74, 72, 70, 67],
        stabNotas: [55, 56]
    }
};