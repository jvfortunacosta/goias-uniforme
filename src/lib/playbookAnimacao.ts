import type { Desenho, Ponto, TipoTraco, Traco } from "./playbook";
import { comprimento, distancia } from "./playbookGeometria";

// Animação da jogada: cada jogador percorre os traços que saem dele. O motion
// acontece antes do snap; depois do snap todos andam ao mesmo tempo, na
// mesma velocidade. Sem React, para dar para testar.

/** Jardas por segundo na velocidade normal. */
export const VELOCIDADE = 6;
/** O motion é um trote: mais devagar que a jogada. */
const FATOR_MOTION = 0.6;
const PAUSA_INICIAL = 0.4;
const PAUSA_SNAP = 0.5;
const PAUSA_FINAL = 0.8;

export type Percurso = { jogadorId: string; antes: Ponto[]; depois: Ponto[] };

export type Roteiro = {
  percursos: Percurso[];
  /** Quando começa o motion, o snap e a jogada, e quando tudo acaba (segundos). */
  inicioMotion: number;
  snap: number;
  inicioJogada: number;
  fimJogada: number;
  total: number;
};

export type Fase = "antes" | "motion" | "snap" | "jogada" | "fim";

/** Pontos por onde o jogador passa: a curva vira vários pontos próximos. */
export function pontosDoTraco(t: Traco): Ponto[] {
  const p = t.pontos;
  if (!t.curva || p.length < 3) return p.slice();
  const saida: Ponto[] = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    const c1: Ponto = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Ponto = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let k = 1; k <= 10; k++) {
      const s = k / 10;
      const a = (1 - s) ** 3;
      const b = 3 * (1 - s) ** 2 * s;
      const c = 3 * (1 - s) * s ** 2;
      const d = s ** 3;
      saida.push([a * p1[0] + b * c1[0] + c * c2[0] + d * p2[0], a * p1[1] + b * c1[1] + c * c2[1] + d * p2[1]]);
    }
  }
  return saida;
}

/** Ponto a `d` jardas do começo do caminho (para no fim). */
export function pontoNaDistancia(pontos: Ponto[], d: number): Ponto {
  if (pontos.length === 0) return [0, 0];
  let resto = Math.max(0, d);
  for (let i = 1; i < pontos.length; i++) {
    const trecho = distancia(pontos[i - 1], pontos[i]);
    if (resto <= trecho) {
      const t = trecho === 0 ? 0 : resto / trecho;
      return [pontos[i - 1][0] + (pontos[i][0] - pontos[i - 1][0]) * t, pontos[i - 1][1] + (pontos[i][1] - pontos[i - 1][1]) * t];
    }
    resto -= trecho;
  }
  return pontos[pontos.length - 1];
}

// Se dois traços saem do mesmo ponto, o jogador segue o principal: a opção é
// a alternativa, então fica por último.
const PRIORIDADE: Record<TipoTraco, number> = { motion: 0, rota: 1, bloqueio: 2, zona: 3, opcao: 4 };
const PERTO = 0.6;

function juntar(destino: Ponto[], pontos: Ponto[]) {
  for (const p of pontos) {
    const ultimo = destino[destino.length - 1];
    if (!ultimo || distancia(ultimo, p) > 0.01) destino.push(p);
  }
}

/** Caminho de cada jogador: o motion (antes do snap) e o resto (depois). */
export function montarPercursos(desenho: Desenho): Percurso[] {
  const percursos: Percurso[] = [];
  for (const j of desenho.jogadores) {
    const restantes = desenho.tracos.filter((t) => t.jogadorId === j.id);
    if (restantes.length === 0) continue;
    const antes: Ponto[] = [[j.x, j.y]];
    const depois: Ponto[] = [];
    let atual: Ponto = [j.x, j.y];
    let aindaAntesDoSnap = true;
    for (;;) {
      const candidatos = restantes
        .filter((t) => distancia(t.pontos[0], atual) <= PERTO)
        .filter((t) => aindaAntesDoSnap || t.tipo !== "motion")
        .sort((a, b) => PRIORIDADE[a.tipo] - PRIORIDADE[b.tipo]);
      const proximo = candidatos[0];
      if (!proximo) break;
      restantes.splice(restantes.indexOf(proximo), 1);
      const pontos = pontosDoTraco(proximo);
      if (proximo.tipo === "motion" && aindaAntesDoSnap) {
        juntar(antes, pontos);
      } else {
        if (aindaAntesDoSnap) {
          aindaAntesDoSnap = false;
          depois.push(antes[antes.length - 1]);
        }
        juntar(depois, pontos);
      }
      atual = pontos[pontos.length - 1];
    }
    if (antes.length < 2 && depois.length < 2) continue;
    percursos.push({ jogadorId: j.id, antes: antes.length >= 2 ? antes : [], depois: depois.length >= 2 ? depois : [] });
  }
  return percursos;
}

export function montarRoteiro(desenho: Desenho): Roteiro {
  const percursos = montarPercursos(desenho);
  const maiorMotion = Math.max(0, ...percursos.map((p) => comprimento(p.antes)));
  const maiorJogada = Math.max(0, ...percursos.map((p) => comprimento(p.depois)));
  const inicioMotion = PAUSA_INICIAL;
  const snap = inicioMotion + maiorMotion / (VELOCIDADE * FATOR_MOTION);
  const inicioJogada = snap + (maiorMotion > 0 ? PAUSA_SNAP : 0);
  const fimJogada = inicioJogada + maiorJogada / VELOCIDADE;
  return { percursos, inicioMotion, snap, inicioJogada, fimJogada, total: fimJogada + PAUSA_FINAL };
}

/** Onde o jogador está no segundo `t` da animação. */
export function posicaoEm(p: Percurso, r: Roteiro, t: number): Ponto {
  if (t >= r.inicioJogada && p.depois.length >= 2) {
    return pontoNaDistancia(p.depois, (t - r.inicioJogada) * VELOCIDADE);
  }
  if (p.antes.length >= 2) {
    return pontoNaDistancia(p.antes, Math.max(0, t - r.inicioMotion) * VELOCIDADE * FATOR_MOTION);
  }
  return p.depois[0] ?? [0, 0];
}

/** Desenho com os jogadores no lugar em que estão no segundo `t`. */
export function desenhoNoTempo(desenho: Desenho, r: Roteiro, t: number): Desenho {
  const porJogador = new Map(r.percursos.map((p) => [p.jogadorId, p]));
  return {
    ...desenho,
    jogadores: desenho.jogadores.map((j) => {
      const p = porJogador.get(j.id);
      if (!p) return j;
      const [x, y] = posicaoEm(p, r, t);
      return { ...j, x, y };
    }),
  };
}

export function faseEm(r: Roteiro, t: number): Fase {
  if (t >= r.fimJogada) return "fim";
  if (t >= r.inicioJogada) return "jogada";
  if (r.inicioJogada > r.snap && t >= r.snap) return "snap";
  if (t >= r.inicioMotion && r.snap > r.inicioMotion) return "motion";
  return "antes";
}
