// As 6 composições completas
import { obra } from './obrasBase.js';

// ───── 1. O PRIMEIRO AMANHECER (dia) — flauta sobre violão, cresce até a orquestra ─────
const A1 = 'F#5:6 E5:2 D5:4 A4:4 | C#5:6 D5:2 E5:8 | D5:6 C#5:2 B4:4 F#4:4 | G4:4 B4:4 D5:8 | F#5:6 G5:2 A5:4 F#5:4 | E5:6 F#5:2 E5:4 C#5:4 | D5:4 B4:4 G4:4 B4:4 | A4:8 C#5:4 E5:4';
const B1 = 'D5:4 G5:4 B5:6 A5:2 | A5:6 F#5:2 D5:8 | G5:4 F#5:4 E5:4 D5:4 | C#5:8 A4:4 C#5:4 | D5:4 G5:4 B5:4 D6:4 | C#6:6 B5:2 A5:8 | B5:4 A5:4 G5:4 E5:4 | E5:8 C#5:8';
export const OBRA_AMANHECER = obra('o-primeiro-amanhecer', 84, 16, [
    { acordes: 'D Dmaj7 Gmaj7 Asus4', desenho: 'harpejo', acomp: 'violao', pad: 'pad', din: [0.6, 0.85], brilho: 'sinoVidro' },
    { acordes: 'D A/C# Bm G D A G A', mel: A1, lead: 'flautaPan', desenho: 'dedilhado', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.82, 0.95] },
    { acordes: 'D A/C# Bm G D A G A', mel: A1, lead: 'flauta', dobra: ['ocarina', 0, 0.3], voz2: 'violoncelo', contra: 'A3:16 | A3:8 C#4:8 | D4:16 | D4:8 B3:8 | A3:16 | C#4:16 | B3:8 D4:8 | C#4:16', desenho: 'dedilhado', acomp: 'violao', baixo: 'andante', bat: 'leve', pad: 'pad', din: [0.9, 1.05], virada: 'madeira' },
    { acordes: 'G D/F# Em A G D/F# Em A', mel: B1, lead: 'violoncelo', corte: 1700, voz2: 'celesta', voz2Vol: 0.04, contra: 'r:8 D6:4 B5:4 | r:8 A5:4 F#5:4 | r:8 B5:4 G5:4 | r:8 E5:4 A5:4 | r:8 D6:4 B5:4 | r:8 A5:4 D6:4 | r:8 G5:4 B5:4 | r:8 A5:4 C#6:4', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', bat: 'media', pad: 'pad', din: [0.85, 1.05], virada: 'tom', brilho: 'sino' },
    { acordes: 'D A/C# Bm G D A G A', mel: A1, lead: 'metais', leadVol: 0.085, corte: 2000, dobra: ['flauta', 12, 0.9], voz2: 'violoncelo', voz2Vol: 0.09, contra: 'D4:8 F#4:8 | E4:8 A4:8 | F#4:8 D4:8 | G4:8 B4:8 | A4:8 F#4:8 | E4:8 C#4:8 | D4:8 G4:8 | E4:8 A4:8', desenho: 'marcha', acomp: 'pizzicato', baixo: 'caminha', bat: 'cheia', pad: 'coro', padVol: 0.02, din: [1.0, 1.1], virada: 'tom', brilho: 'sino' },
    { acordes: 'G A D D', mel: 'B4:4 D5:4 G5:8 | A5:8 E5:4 C#5:4 | D5:16 | D5:16', lead: 'flautaPan', desenho: 'calmo', acomp: 'harpa', baixo: 'longo', pad: 'pad', din: [0.85, 0.55] }
]);
// ───── 2. VALSA DO LAGO SERENO (dia) ─────
const A2 = 'A4:4 C5:4 F5:4 | E5:8 C5:4 | D5:4 F5:4 A5:4 | G5:8 E5:4 | F5:4 D5:4 Bb4:4 | C5:8 A4:4 | Bb4:4 D5:4 G5:4 | E5:8 G5:4';
const B2 = 'A5:6 G5:2 F5:4 | F5:6 E5:2 D5:4 | D5:4 F5:4 Bb5:4 | A5:8 F5:4 | G5:6 F5:2 E5:4 | F5:4 A5:4 D6:4 | C6:4 Bb5:4 G5:4 | E5:12';
export const OBRA_VALSA = obra('valsa-do-lago-sereno', 104, 12, [
    { acordes: 'F Fmaj7 Bbadd9 C7', desenho: 'valsaFluida', acomp: 'harpa', din: [0.65, 0.85], brilho: 'sinoVidro' },
    { acordes: 'F C/E Dm C Bb F/A Gm C7', mel: A2, lead: 'celesta', desenho: 'valsa', acomp: 'violao', acompVol: 0.045, baixo: 'valsa', pad: 'pad', din: [0.8, 0.95] },
    { acordes: 'F C/E Dm C Bb F/A Gm C7', mel: A2, lead: 'flauta', voz2: 'violoncelo', contra: 'C4:12 | C4:8 E4:4 | F4:12 | E4:12 | D4:12 | C4:8 F4:4 | D4:12 | E4:8 Bb3:4', desenho: 'valsa', acomp: 'pizzicato', baixo: 'valsa', bat: 'valsaLeve', pad: 'pad', din: [0.9, 1.05] },
    { acordes: 'Dm Bbmaj7 Bb F/A C Dm Gm7 C7', mel: B2, lead: 'violoncelo', corte: 1600, voz2: 'celesta', voz2Vol: 0.035, contra: 'r:4 D6:4 A5:4 | r:4 A5:4 F5:4 | r:4 F5:4 D6:4 | r:4 C6:4 A5:4 | r:4 E5:4 C6:4 | r:4 A5:4 F5:4 | r:4 D6:4 F5:4 | r:4 G5:4 Bb5:4', desenho: 'valsaFluida', acomp: 'harpa', baixo: 'valsa', pad: 'pad', din: [0.85, 1.05], virada: 'madeira' },
    { acordes: 'F C/E Dm C Bb F/A Gm C7', mel: A2, lead: 'flauta', leadVol: 0.15, dobra: ['sinoVidro', 12, 0.3], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'F4:8 A4:4 | G4:12 | A4:8 F4:4 | G4:8 C4:4 | F4:12 | A4:8 F4:4 | G4:8 Bb4:4 | G4:8 E4:4', desenho: 'valsa', acomp: 'violao', baixo: 'valsa', bat: 'valsaCheia', pad: 'coro', padVol: 0.018, din: [1.0, 1.1], brilho: 'sino' },
    { acordes: 'Bb C7 F F', mel: 'D5:4 F5:4 D5:4 | E5:8 G5:4 | F5:12 | F5:12', lead: 'celesta', desenho: 'valsaFluida', acomp: 'harpa', baixo: 'valsa', pad: 'pad', din: [0.85, 0.55] }
]);
// ───── 3. CAMINHOS DA SERRA (dia, aventura) ─────
const A3 = 'D5:3 D5:1 G5:4 F#5:2 E5:2 D5:4 | E5:6 C5:2 G4:8 | B4:3 C5:1 D5:4 G5:4 B5:4 | A5:8 F#5:4 D5:4 | E5:3 F#5:1 G5:4 B5:4 G5:4 | E5:6 G5:2 C6:8 | B5:4 A5:4 G5:4 D5:4 | F#5:8 A5:8';
const B3 = 'B5:8 G5:4 E5:4 | F#5:6 D5:2 B4:8 | C5:4 E5:4 G5:4 C6:4 | B5:8 D5:8 | E5:4 G5:4 B5:8 | D6:6 B5:2 F#5:8 | E6:4 D6:4 C6:4 G5:4 | A5:8 F#5:4 A5:4';
export const OBRA_SERRA = obra('caminhos-da-serra', 108, 16, [
    { acordes: 'G G C D', desenho: 'marcha', acomp: 'pizzicato', baixo: 'andante', bat: 'leve', din: [0.65, 0.95], virada: 'tom' },
    { acordes: 'G C G D Em C G D', mel: A3, lead: 'ocarina', desenho: 'dedilhado', acomp: 'violao', baixo: 'andante', bat: 'media', pad: 'pad', din: [0.9, 1.0], virada: 'madeira' },
    { acordes: 'G C G D Em C G D', mel: A3, lead: 'flauta', dobra: ['marimba', 0, 0.45], voz2: 'violoncelo', contra: 'B3:8 D4:8 | C4:8 E4:8 | D4:16 | D4:8 A3:8 | G3:8 B3:8 | C4:16 | D4:8 B3:8 | A3:8 D4:8', desenho: 'marcha', acomp: 'pizzicato', baixo: 'caminha', bat: 'cheia', pad: 'pad', din: [0.95, 1.05], virada: 'tom' },
    { acordes: 'Em Bm C G Em Bm C D', mel: B3, lead: 'violoncelo', corte: 1800, voz2: 'flautaPan', voz2Vol: 0.05, contra: 'r:8 B5:8 | r:8 F#5:8 | r:8 E5:8 | r:8 G5:8 | r:8 E5:8 | r:8 B5:8 | r:8 G5:8 | r:8 D5:8', desenho: 'harpejo', acomp: 'harpa', baixo: 'longo', bat: 'leve', pad: 'coro', padVol: 0.02, din: [0.75, 1.05], virada: 'tom', brilho: 'sinoVidro' },
    { acordes: 'G C G D Em C G D', mel: A3, lead: 'metais', leadVol: 0.09, dobra: ['flauta', 12, 0.85], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'G4:8 B4:8 | G4:8 C5:8 | B4:8 G4:8 | A4:8 F#4:8 | G4:8 E4:8 | E4:8 G4:8 | D4:8 G4:8 | F#4:8 A4:8', desenho: 'marcha', acomp: 'pluck', acompVol: 0.045, baixo: 'caminha', bat: 'cheia', pad: 'pad', din: [1.02, 1.12], virada: 'tom', brilho: 'sino' },
    { acordes: 'C D G G', mel: 'E5:4 G5:4 C6:8 | A5:8 F#5:8 | G5:16 | G5:16', lead: 'ocarina', desenho: 'harpejo', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.95, 0.65] }
]);
// ───── 4. CANÇÃO DA FOGUEIRA (noite) — íntima: violão, violoncelo e flauta ─────
const A4 = 'E5:6 D5:2 C5:4 A4:4 | B4:6 C5:2 B4:4 G4:4 | A4:6 B4:2 C5:4 F5:4 | E5:12 r:4 | D5:6 E5:2 F5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | B4:4 C5:4 D5:4 B4:4 | G#4:8 B4:8';
const B4 = 'G5:8 E5:4 C5:4 | D5:6 E5:2 G5:8 | A5:8 F5:4 C5:4 | E5:6 G5:2 C6:8 | A5:6 G5:2 F5:4 D5:4 | G5:6 E5:2 B4:8 | C5:4 D5:4 F5:4 A5:4 | G#5:8 E5:8';
export const OBRA_FOGUEIRA = obra('cancao-da-fogueira', 70, 16, [
    { acordes: 'Am Am Fmaj7 E', desenho: 'dedilhado', acomp: 'violao', din: [0.65, 0.85] },
    { acordes: 'Am G F C/E Dm Am E E7', mel: A4, lead: 'violoncelo', leadVol: 0.17, corte: 1500, desenho: 'dedilhado', acomp: 'violao', din: [0.82, 0.95] },
    { acordes: 'Am G F C/E Dm Am E E7', mel: A4, lead: 'flautaPan', voz2: 'violoncelo', voz2Vol: 0.085, contra: 'C4:16 | B3:16 | A3:8 C4:8 | C4:8 G3:8 | F3:8 A3:8 | E3:8 C4:8 | B3:16 | B3:8 D4:8', desenho: 'dedilhado', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.9, 1.0] },
    { acordes: 'C G/B F C Dm Em F E', mel: B4, lead: 'flauta', dobra: ['ocarina', -12, 0.4], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'E4:8 G4:8 | D4:16 | C4:8 F4:8 | E4:16 | F4:8 D4:8 | B3:8 E4:8 | A3:8 C4:8 | B3:8 G#3:8', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', bat: 'leve', pad: 'pad', padVol: 0.032, din: [0.95, 1.1], brilho: 'sinoVidro' },
    { acordes: 'Am G F C/E Dm Am E Am', mel: 'E5:6 D5:2 C5:4 A4:4 | B4:6 C5:2 B4:4 G4:4 | A4:6 B4:2 C5:4 F5:4 | E5:12 r:4 | D5:6 E5:2 F5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | B4:8 G#4:8 | A4:16', lead: 'violoncelo', corte: 1400, voz2: 'celesta', voz2Vol: 0.028, contra: 'r:8 A5:8 | r:8 D5:8 | r:8 A5:8 | r:12 G5:4 | r:8 A5:8 | r:8 E5:8 | r:8 B5:8 | E5:16', desenho: 'calmo', acomp: 'violao', baixo: 'longo', pad: 'pad', din: [0.88, 0.55] }
]);
// ───── 5. SOB O CÉU DE INVERNO (frio e noite) ─────
const A5 = 'B4:8 E5:4 G5:4 | G5:6 F#5:2 E5:8 | D5:8 G5:4 B5:4 | A5:12 F#5:4 | G5:8 E5:4 B4:4 | C5:6 E5:2 G5:8 | F#5:8 E5:4 C5:4 | D#5:8 F#5:8';
export const OBRA_INVERNO = obra('sob-o-ceu-de-inverno', 64, 16, [
    { acordes: 'Emadd9 Cmaj7 Emadd9 Cmaj7', desenho: 'calmo', acomp: 'cristal', acompVol: 0.035, pad: 'padGelo', din: [0.6, 0.85], brilho: 'sinoGelo' },
    { acordes: 'Em Cmaj7 G D Em C Am B7', mel: A5, lead: 'celesta', leadVol: 0.12, desenho: 'calmo', acomp: 'harpa', baixo: 'longo', pad: 'padGelo', din: [0.8, 0.95] },
    { acordes: 'Em Cmaj7 G D Em C Am B7', mel: A5, lead: 'violoncelo', corte: 1500, voz2: 'celesta', voz2Vol: 0.035, contra: 'r:8 G5:4 B5:4 | r:8 B5:4 G5:4 | r:8 D6:4 B5:4 | r:8 D6:4 A5:4 | r:8 B5:4 E6:4 | r:8 E6:4 C6:4 | r:8 C6:4 A5:4 | r:8 B5:4 F#5:4', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', pad: 'pad', din: [0.92, 1.05] },
    { acordes: 'C D Bm Em C D B7 B7', mel: 'E5:4 G5:4 C6:8 | D6:6 C6:2 A5:8 | B5:6 A5:2 F#5:4 D5:4 | G5:12 B5:4 | C6:4 B5:4 G5:4 E5:4 | F#5:4 A5:4 D6:8 | D#6:12 B5:4 | B5:16', lead: 'flauta', dobra: ['sinoGelo', 12, 0.1], voz2: 'violoncelo', voz2Vol: 0.09, contra: 'G3:8 C4:8 | A3:8 D4:8 | D4:16 | B3:8 E4:8 | E4:16 | D4:8 F#4:8 | D#4:16 | F#4:8 A3:8', desenho: 'harpejo', acomp: 'harpa', baixo: 'andante', bat: 'leve', pad: 'coro', padVol: 0.025, din: [0.98, 1.12], virada: 'sininhos', brilho: 'sinoGelo' },
    { acordes: 'Em Cmaj7 Am B7 Em Em', mel: 'B4:8 E5:4 G5:4 | G5:6 F#5:2 E5:8 | C5:8 E5:8 | D#5:8 F#5:8 | E5:16 | E5:16', lead: 'celesta', leadVol: 0.12, desenho: 'calmo', acomp: 'cristal', acompVol: 0.032, baixo: 'longo', pad: 'padGelo', din: [0.85, 0.5] }
]);
// ───── 6. A ÚLTIMA MURALHA (Lua de Sangue) ─────
const A6 = 'D5:6 E5:2 F5:4 A5:4 | Bb5:8 A5:4 F5:4 | G5:6 A5:2 Bb5:4 D6:4 | C#6:8 A5:8 | D6:6 C6:2 A5:4 F5:4 | F5:4 G5:4 Bb5:8 | G5:4 F5:4 E5:4 D5:4 | C#5:8 E5:8';
const B6 = 'F5:8 A5:8 | G5:8 E5:4 C5:4 | D5:6 F5:2 A5:8 | Bb5:8 D6:8 | C6:8 A5:4 F5:4 | E5:6 G5:2 C6:8 | D6:4 Bb5:4 G5:4 D5:4 | E5:8 C#6:8';
export const OBRA_MURALHA = obra('a-ultima-muralha', 100, 16, [
    { acordes: 'Dm Dm Bb A', desenho: 'ostinato', acomp: 'violoncelo', acompVol: 0.05, bat: 'pulsar', din: [0.6, 1.0], virada: 'taiko' },
    { acordes: 'Dm Bb Gm A Dm Bb Gm A', mel: A6, lead: 'violoncelo', leadVol: 0.18, corte: 1800, desenho: 'ostinato', acomp: 'pizzicato', baixo: 'andante', bat: 'pulsar', pad: 'pad', din: [0.85, 1.0], virada: 'tom' },
    { acordes: 'Dm Bb Gm A Dm Bb Gm A', mel: A6, lead: 'metais', leadVol: 0.09, voz2: 'violoncelo', voz2Vol: 0.085, contra: 'A3:8 D4:8 | D4:8 F4:8 | D4:16 | E4:8 C#4:8 | F4:8 A4:8 | D4:16 | Bb3:8 D4:8 | A3:8 C#4:8', desenho: 'ostinato', acomp: 'pizzicato', baixo: 'pulso', baixoVol: 0.11, bat: 'guerra', pad: 'pad', din: [0.9, 1.0], virada: 'taiko' },
    { acordes: 'F C Dm Bb F C Gm A', mel: B6, lead: 'flauta', dobra: ['coro', -12, 0.45], voz2: 'violoncelo', voz2Vol: 0.085, contra: 'C4:8 F4:8 | E4:16 | F4:8 D4:8 | F4:16 | A4:8 C4:8 | G4:8 E4:8 | D4:16 | C#4:16', desenho: 'harpejo', acomp: 'harpa', baixo: 'longo', pad: 'coro', padVol: 0.025, din: [0.65, 1.05], virada: 'taiko', brilho: 'sino' },
    { acordes: 'Dm Bb Gm A Dm Bb Gm A', mel: A6, lead: 'metais', leadVol: 0.095, dobra: ['coro', 0, 0.6], voz2: 'violoncelo', voz2Vol: 0.09, contra: 'F4:4 A4:4 D4:8 | D4:4 F4:4 Bb4:8 | G4:4 Bb4:4 D4:8 | E4:4 A4:4 C#4:8 | A4:4 F4:4 D4:8 | Bb4:4 F4:4 D4:8 | D4:4 G4:4 Bb4:8 | A4:8 C#5:8', desenho: 'ostinato', acomp: 'pluck', acompVol: 0.04, baixo: 'pulso', baixoVol: 0.11, bat: 'guerra', pad: 'pad', din: [1.0, 1.1], virada: 'taiko', brilho: 'sinoGrave' },
    { acordes: 'Bb A Dm Dm', mel: 'D6:8 Bb5:8 | C#6:8 E5:8 | D5:16 | D5:16', lead: 'violoncelo', corte: 1600, desenho: 'calmo', acomp: 'harpa', baixo: 'longo', bat: 'pulsar', pad: 'coro', din: [0.95, 0.6] }
]);
OBRA_MURALHA.sangue = true;
