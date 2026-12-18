// Tema de esperança e perseguição da onça

// 🌿 TEMA RARO DE ESPERANÇA — "Clareira": Ré maior, 76 bpm, 16 compassos (~50 s).
// Estrofe (8 compassos): violão em dedilhado + melodia de flauta de pã dobrada por ocarina.
// Refrão (8 compassos): entram harpa, harmônica de vidro e pulso de madeira; fecha em Ré longo com um sino.
// Cada compasso: raiz (MIDI grave), T = terça (4 maior / 3 menor) e a melodia [passo 0-15, nota MIDI, duração em passos].
export const ESP_BPM = 76;
export const ESP_COMPASSOS = [
    { raiz: 50, T: 4, mel: [[0, 66, 4], [4, 69, 4], [8, 74, 6], [14, 73, 2]] },                   // D
    { raiz: 45, T: 4, mel: [[0, 71, 4], [4, 69, 4], [8, 73, 8]] },                                // A
    { raiz: 47, T: 3, mel: [[0, 71, 4], [4, 74, 4], [8, 73, 4], [12, 71, 4]] },                   // Bm
    { raiz: 43, T: 4, mel: [[0, 67, 6], [6, 71, 2], [8, 74, 8]] },                                // G
    { raiz: 50, T: 4, mel: [[0, 78, 4], [4, 76, 4], [8, 74, 4], [12, 73, 2], [14, 71, 2]] },      // D
    { raiz: 45, T: 4, mel: [[0, 69, 8], [8, 73, 4], [12, 76, 4]] },                               // A
    { raiz: 43, T: 4, mel: [[0, 74, 6], [6, 71, 2], [8, 67, 4], [12, 71, 4]] },                   // G
    { raiz: 45, T: 4, mel: [[0, 73, 8], [8, 69, 8]] },                                            // A
    { raiz: 47, T: 3, mel: [[0, 74, 4], [4, 78, 4], [8, 76, 6], [14, 74, 2]] },                   // Bm  (refrão)
    { raiz: 43, T: 4, mel: [[0, 79, 4], [4, 76, 4], [8, 74, 8]] },                                // G
    { raiz: 50, T: 4, mel: [[0, 78, 6], [6, 74, 2], [8, 81, 8]] },                                // D
    { raiz: 45, T: 4, mel: [[0, 76, 4], [4, 73, 4], [8, 69, 8]] },                                // A
    { raiz: 47, T: 3, mel: [[0, 74, 6], [6, 71, 2], [8, 74, 4], [12, 78, 4]] },                   // Bm
    { raiz: 43, T: 4, mel: [[0, 79, 6], [6, 78, 2], [8, 76, 4], [12, 74, 4]] },                   // G
    { raiz: 45, T: 4, mel: [[0, 73, 4], [4, 76, 4], [8, 73, 4], [12, 71, 2], [14, 69, 2]] },      // A
    { raiz: 50, T: 4, mel: [[0, 74, 16]], final: true }                                           // D (resolução)
];
// 🐆 RITMO DE PERSEGUIÇÃO DA ONÇA (notas MIDI por passo de 1/16)
export const CHASE_BPM = 150;
export const CHASE_BAIXO = { 0: 45, 2: 45, 4: 45, 6: 50, 7: 50, 8: 52, 9: 50, 10: 48, 12: 43, 14: 43 };
// variação B (sorteada a cada perseguição): mais sincopada, com toms
export const CHASE_BAIXO_B = { 0: 45, 3: 45, 6: 48, 8: 50, 10: 52, 11: 50, 12: 47, 14: 43 };
