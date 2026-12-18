// 🎵 Geração de melodia e harmonia
import { S } from './estado.js';

// ✨ TRILHAS NOVAS: com melodia composta (tema), em vez de sorteada
// cada compasso do tema: [passo 0-15, semitons acima da raiz + 1 oitava, duração em passos]
export function melodiaEscrita(cfg) {
    const r = {};
    for (const [p, n, len] of cfg.tema[S.barra % cfg.tema.length]) r[p] = { m: cfg.raiz + 12 + n, len };
    return r;
}
function perto(arr, ref) {
    if (!arr || !arr.length) return ref;
    let melhor = arr[0];
    let menorDist = Math.abs(melhor - ref);
    for (let i = 1; i < arr.length; i++) {
        const dist = Math.abs(arr[i] - ref);
        if (dist < menorDist) {
            menorDist = dist;
            melhor = arr[i];
        }
    }
    return melhor;
}

// desenho do motivo em graus da escala: quase sempre grau conjunto, no máximo um salto, sempre voltando ao centro
function criarMotivo(cfg) {
    const ritmo = cfg.ritmos[(Math.random() * cfg.ritmos.length) | 0];
    const contorno = [0];
    let grau = 0, saltou = false;
    let direcao = Math.random() < 0.65 ? 1 : -1;
    for (let k = 1; k < ritmo.length; k++) {
        if (k === Math.ceil(ritmo.length / 2) || Math.abs(grau) >= 3) direcao = grau > 0 ? -1 : 1;
        let delta = direcao;
        if (!saltou && Math.random() < 0.2) { delta = direcao * 2; saltou = true; }
        else if (Math.random() < 0.12) delta = 0;
        grau += delta;
        contorno.push(grau);
    }
    return { nome: cfg.nome, ritmo, contorno, ativo: true };
}
// Compassos pares fazem a PERGUNTA (terminam em suspenso); ímpares dão a RESPOSTA (repousam na fundamental)
export function gerarMelodia(cfg, ac) {
    const pergunta = S.barra % 2 === 0;
    if (!S.motivo || S.motivo.nome !== cfg.nome) {
        S.motivo = criarMotivo(cfg);
        S.motivo.ativo = Math.random() <= cfg.probMel;
    } else if (pergunta) {
        S.motivo.ativo = Math.random() <= cfg.probMel; // a frase inteira toca ou descansa
    }
    if (!S.motivo.ativo) return {};

    const lo = cfg.raiz + 12, hi = cfg.raiz + 31;
    const notas = [];
    for (let o = 0; o < 2; o++) {
        for (const d of cfg.escala) {
            const m = cfg.raiz + 12 + o * 12 + d;
            if (m >= lo && m <= hi) notas.push(m);
        }
    }
    notas.sort((a, b) => a - b);
    const pcDe = m => (m - cfg.raiz + 120) % 12;
    const pcs = ac.q.map(x => (ac.r + x + 120) % 12);
    const tonsAcorde = notas.filter(m => pcs.includes(pcDe(m)));
    if (!tonsAcorde.length) return {};

    const base = notas.indexOf(perto(tonsAcorde, cfg.raiz + 19));
    const pcFund = (ac.r + 120) % 12;
    const fundamentais = tonsAcorde.filter(m => pcDe(m) === pcFund);
    const suspensas = tonsAcorde.filter(m => pcDe(m) !== pcFund);

    const resultado = {};
    const total = S.motivo.ritmo.length;
    let atual = notas[base];
    S.motivo.ritmo.forEach(([step, len], k) => {
        const idx = Math.max(0, Math.min(notas.length - 1, base + S.motivo.contorno[k]));
        let m = notas[idx];
        let dur = len;
        if (k === total - 1) {
            const alvos = pergunta ? suspensas : fundamentais;
            m = perto(alvos.length ? alvos : tonsAcorde, atual);
            if (!pergunta) dur = Math.max(len, 16 - step); // a resposta respira
        } else if (step % 8 === 0) {
            m = perto(tonsAcorde, m); // tempo forte apoiado no acorde
        } else if (!pergunta && k === total - 2) {
            // nota de passagem: prepara a chegada na fundamental por grau conjunto
            const alvo = perto(fundamentais.length ? fundamentais : tonsAcorde, atual);
            const i = notas.indexOf(alvo);
            m = notas[i + 1 < notas.length ? i + 1 : i - 1] ?? alvo;
        }
        atual = m;
        resultado[step] = { m, len: dur };
    });
    S.ultimoM = atual;
    return resultado;
}
// segunda voz: nota da própria escala a uma terça/quarta/quinta acima da melodia
export function harmonizar(cfg, nota) {
    for (const d of [4, 3, 5, 7]) {
        const pc = (((nota + d - cfg.raiz) % 12) + 12) % 12;
        if (cfg.escala.includes(pc)) return nota + d;
    }
    return null;
}
// 🥁 dinâmica natural: tempo 1 mais forte, tempo 3 em seguida, contratempos mais leves, com micro-variação
export function acento(i) {
    const base = i === 0 ? 1.12 : i === 8 ? 1.05 : i % 4 === 0 ? 0.98 : i % 2 === 0 ? 0.9 : 0.8;
    return base * (0.95 + Math.random() * 0.1);
}
// leve imprecisão de quem toca (±5 ms); nunca antes do beat que está sendo agendado
export const humano = t => Math.max(S.tProx, t + (Math.random() - 0.5) * 0.01);
// timbres que ficam estridentes no registro agudo
export const AGUDOS = ['cristal', 'sinoVidro', 'sinoGelo', 'celesta', 'sino'];
