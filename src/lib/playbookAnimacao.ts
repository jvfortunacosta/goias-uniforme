import { aoLadoDoJogador, bolaParada, caminhosDaBola, type Desenho, type Ponto, type TipoTraco, type Traco } from "./playbook";
import { comprimento, distancia } from "./playbookGeometria";

// Animação da jogada: cada jogador percorre os traços que saem dele. O motion
// acontece antes do snap; depois do snap todos andam ao mesmo tempo, na
// mesma velocidade. A bola segue os caminhos dela na ordem: o primeiro sai no
// snap, e cada passe é lançado para chegar quando o recebedor passa pelo
// ponto. Sem React, para dar para testar.

/** Jardas por segundo na velocidade normal. */
export const VELOCIDADE = 6;
/** O motion é um trote: mais devagar que a jogada. */
const FATOR_MOTION = 0.6;
const PAUSA_INICIAL = 0.4;
const PAUSA_SNAP = 0.5;
const PAUSA_FINAL = 0.8;
/**
 * Jardas por segundo da bola no ar. De verdade ela é bem mais rápida que os
 * jogadores, mas no desenho fica difícil de acompanhar: a comissão pediu a
 * bola num ritmo parecido com o dos recebedores.
 */
export const VELOCIDADE_BOLA = 8;
/** Até onde o passe acelera para chegar junto com o recebedor. */
export const VELOCIDADE_BOLA_MAXIMA = 12;
/** Tempo mínimo com a bola na mão antes do passe seguinte. */
const NA_MAO = 0.25;
/** Distância em que quem está parado alcança a bola. */
const ALCANCE = 2;
/** Até essa distância do fim do passe, a rota de um jogador faz dele o recebedor. */
const ALCANCE_DO_PASSE = 6;
/** A bola na mão fica ao lado do jogador, sem cobrir a letra. */
const NA_MAO_DESLOCAMENTO: Ponto = [0.75, 0.45];

/** Um traço dentro do caminho do jogador: até que distância vai, a espera antes dele e o ritmo. */
export type Passo = { ate: number; espera: number; ritmo: number };

export type Percurso = {
  jogadorId: string;
  antes: Ponto[];
  depois: Ponto[];
  passosAntes: Passo[];
  passosDepois: Passo[];
};

export type Voo = {
  pontos: Ponto[];
  inicio: number;
  fim: number;
  /** Onde a bola está quando sai e quando chega: o caminho é ajustado entre os dois. */
  saida: Ponto;
  chegada: Ponto;
  /** Quem fica com a bola quando ela chega. */
  recebedor: string | null;
};

export type Roteiro = {
  percursos: Percurso[];
  /** Quando começa o motion, o snap e a jogada, e quando tudo acaba (segundos). */
  inicioMotion: number;
  /** Quando o último motion termina. Daí até o snap é a cadência. */
  fimMotion: number;
  snap: number;
  inicioJogada: number;
  fimJogada: number;
  total: number;
  voos: Voo[];
};

export type Fase = "antes" | "motion" | "cadencia" | "snap" | "jogada" | "fim";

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
const PRIORIDADE: Record<TipoTraco, number> = { motion: 0, rota: 1, bloqueio: 2, zona: 3, opcao: 4, bola: 5 };
const PERTO = 0.6;

function juntar(destino: Ponto[], pontos: Ponto[]) {
  for (const p of pontos) {
    const ultimo = destino[destino.length - 1];
    if (!ultimo || distancia(ultimo, p) > 0.01) destino.push(p);
  }
}

const ritmoDe = (t: Traco) => t.ritmo ?? 1;

/** Quanto tempo o caminho leva, com as esperas e o ritmo de cada traço. */
function duracaoDosPassos(passos: Passo[], velocidade: number): number {
  let total = 0;
  let de = 0;
  for (const p of passos) {
    total += p.espera + (p.ate - de) / (velocidade * p.ritmo);
    de = p.ate;
  }
  return total;
}

/** Quantas jardas o jogador já andou, `t` segundos depois de poder sair. */
function distanciaNoTempo(passos: Passo[], velocidade: number, t: number): number {
  let resto = Math.max(0, t);
  let de = 0;
  for (const p of passos) {
    if (resto <= p.espera) return de;
    resto -= p.espera;
    const v = velocidade * p.ritmo;
    const dura = (p.ate - de) / v;
    if (resto <= dura) return de + resto * v;
    resto -= dura;
    de = p.ate;
  }
  return de;
}

/** O contrário: em quantos segundos ele passa pela jarda `d` do caminho. */
function tempoNaDistancia(passos: Passo[], velocidade: number, d: number): number {
  let total = 0;
  let de = 0;
  for (const p of passos) {
    total += p.espera;
    const v = velocidade * p.ritmo;
    if (d <= p.ate) return total + Math.max(0, d - de) / v;
    total += (p.ate - de) / v;
    de = p.ate;
  }
  return total;
}

/** Caminho de cada jogador: o motion (antes do snap) e o resto (depois). */
export function montarPercursos(desenho: Desenho): Percurso[] {
  const percursos: Percurso[] = [];
  for (const j of desenho.jogadores) {
    // O caminho da bola sai do jogador, mas quem anda é a bola. A opção é a
    // alternativa para quando a jogada muda: fica no desenho, e no Play o
    // jogador faz só a jogada padrão e para no fim da rota.
    const restantes = desenho.tracos.filter((t) => t.jogadorId === j.id && t.tipo !== "bola" && t.tipo !== "opcao");
    if (restantes.length === 0) continue;
    const antes: Ponto[] = [[j.x, j.y]];
    const depois: Ponto[] = [];
    const passosAntes: Passo[] = [];
    const passosDepois: Passo[] = [];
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
        passosAntes.push({ ate: comprimento(antes), espera: proximo.atraso ?? 0, ritmo: ritmoDe(proximo) });
      } else {
        if (aindaAntesDoSnap) {
          aindaAntesDoSnap = false;
          depois.push(antes[antes.length - 1]);
        }
        juntar(depois, pontos);
        passosDepois.push({ ate: comprimento(depois), espera: proximo.atraso ?? 0, ritmo: ritmoDe(proximo) });
      }
      atual = pontos[pontos.length - 1];
    }
    if (antes.length < 2 && depois.length < 2) continue;
    percursos.push({
      jogadorId: j.id,
      antes: antes.length >= 2 ? antes : [],
      depois: depois.length >= 2 ? depois : [],
      passosAntes,
      passosDepois,
    });
  }
  return percursos;
}

export function montarRoteiro(desenho: Desenho): Roteiro {
  const percursos = montarPercursos(desenho);
  const maiorMotion = Math.max(0, ...percursos.map((p) => duracaoDosPassos(p.passosAntes, VELOCIDADE * FATOR_MOTION)));
  const maiorJogada = Math.max(0, ...percursos.map((p) => duracaoDosPassos(p.passosDepois, VELOCIDADE)));
  const inicioMotion = PAUSA_INICIAL;
  const fimMotion = inicioMotion + maiorMotion;
  // A cadência vale mesmo com a bola parada: é ela que segura todo mundo.
  const snap = fimMotion + (caminhosDaBola(desenho)[0]?.atraso ?? 0);
  const inicioJogada = snap + (maiorMotion > 0 ? PAUSA_SNAP : 0);
  const fimDosJogadores = inicioJogada + maiorJogada;
  const r: Roteiro = {
    percursos,
    inicioMotion,
    fimMotion,
    snap,
    inicioJogada,
    fimJogada: fimDosJogadores,
    total: fimDosJogadores + PAUSA_FINAL,
    voos: [],
  };
  r.voos = bolaParada(desenho) ? [] : montarVoos(desenho, r);
  const fimDaBola = Math.max(0, ...r.voos.map((v) => v.fim));
  r.fimJogada = Math.max(fimDosJogadores, fimDaBola);
  r.total = r.fimJogada + PAUSA_FINAL;
  return r;
}

/** Onde cada jogador está no segundo `t`, inclusive quem não anda. */
function posicaoDoJogador(desenho: Desenho, r: Roteiro, id: string, t: number): Ponto | null {
  const p = r.percursos.find((x) => x.jogadorId === id);
  if (p) return posicaoEm(p, r, t);
  const j = desenho.jogadores.find((x) => x.id === id);
  return j ? [j.x, j.y] : null;
}

const somar = (a: Ponto, b: Ponto): Ponto => [a[0] + b[0], a[1] + b[1]];

/**
 * Quando o jogador, já correndo, passa mais perto do ponto. Assim o passe
 * desenhado um pouco ao lado da rota (ou no fim de uma opção, que não anda no
 * Play) ainda vai para ele, em vez de cair no chão.
 */
function quandoPassaPor(p: Percurso, r: Roteiro, alvo: Ponto): { t: number; dist: number } | null {
  if (p.depois.length < 2) return null;
  const total = comprimento(p.depois);
  let melhor: { t: number; dist: number } | null = null;
  const passos = Math.ceil(total / 0.25);
  for (let k = 0; k <= passos; k++) {
    const d = Math.min(k * 0.25, total);
    const dist = distancia(pontoNaDistancia(p.depois, d), alvo);
    if (!melhor || dist < melhor.dist - 1e-9) melhor = { t: r.inicioJogada + tempoNaDistancia(p.passosDepois, VELOCIDADE, d), dist };
  }
  return melhor && melhor.dist <= ALCANCE_DO_PASSE ? melhor : null;
}

/** Jogador a até ALCANCE jardas do ponto no segundo `t`, o mais perto deles. */
function maisPerto(desenho: Desenho, r: Roteiro, ponto: Ponto, t: number, exceto: string | null): string | null {
  let menor = ALCANCE;
  let id: string | null = null;
  for (const j of desenho.jogadores) {
    if (j.id === exceto) continue;
    const onde = posicaoDoJogador(desenho, r, j.id, t);
    const dist = onde ? distancia(onde, ponto) : Infinity;
    if (dist <= menor) {
      menor = dist;
      id = j.id;
    }
  }
  return id;
}

function montarVoos(desenho: Desenho, r: Roteiro): Voo[] {
  const voos: Voo[] = [];
  for (const [i, traco] of caminhosDaBola(desenho).entries()) {
    const pontos = pontosDoTraco(traco);
    const fimDoCaminho = pontos[pontos.length - 1];
    const tempoCalmo = comprimento(pontos) / (VELOCIDADE_BOLA * ritmoDe(traco));
    const tempoRapido = Math.min(tempoCalmo, comprimento(pontos) / VELOCIDADE_BOLA_MAXIMA);
    const anterior = voos[i - 1];

    // O primeiro caminho é o snap. Os outros são passes: saem depois que a
    // bola chegou e, se alguém corre até o fim do caminho, chegam junto com
    // ele. Se no ritmo calmo não dá tempo, o passe acelera até o limite; se
    // nem assim, chega um pouco depois e pega o recebedor mais à frente.
    let inicio = r.snap;
    let tempoNoAr = tempoCalmo;
    // O snap é de quem está no fim do caminho na hora do snap: o QB pode
    // começar a recuar logo, e a bola vai atrás dele.
    let alvo: string | null = anterior ? null : maisPerto(desenho, r, fimDoCaminho, r.snap, null);
    if (anterior) {
      // Com o tempo escolhido na prancheta, o passe sai exatamente nessa hora.
      const escolhido = traco.atraso;
      inicio = anterior.fim + (escolhido ?? NA_MAO);
      const encontros = r.percursos
        .filter((p) => p.jogadorId !== anterior.recebedor)
        .map((p) => ({ id: p.jogadorId, passa: quandoPassaPor(p, r, fimDoCaminho) }))
        .filter((x): x is { id: string; passa: { t: number; dist: number } } => x.passa !== null)
        .sort((a, b) => a.passa.dist - b.passa.dist);
      if (encontros[0]) {
        const chegaEm = encontros[0].passa.t;
        alvo = encontros[0].id;
        if (escolhido === undefined) {
          inicio = Math.max(inicio, chegaEm - tempoCalmo);
          tempoNoAr = Math.max(tempoRapido, Math.min(tempoCalmo, chegaEm - inicio));
        }
      }
    }
    const fim = inicio + tempoNoAr;

    // Quem pega: o alvo, ou quem estiver mais perto quando a bola chega.
    const recebedor = alvo ?? maisPerto(desenho, r, fimDoCaminho, fim, anterior?.recebedor ?? null);
    const naMaoDe = (id: string | null, t: number) => {
      const onde = id ? posicaoDoJogador(desenho, r, id, t) : null;
      return onde ? somar(onde, NA_MAO_DESLOCAMENTO) : null;
    };
    const saida = anterior
      ? (naMaoDe(anterior.recebedor, inicio) ?? anterior.chegada)
      : aoLadoDoJogador(pontos[0], desenho.jogadores);
    const chegada = naMaoDe(recebedor, fim) ?? fimDoCaminho;
    voos.push({ pontos, inicio, fim, saida, chegada, recebedor });
  }
  return voos;
}

/** Onde a bola está no segundo `t`, ou null se a jogada não tem bola. */
export function bolaNoTempo(desenho: Desenho, r: Roteiro, t: number): Ponto | null {
  if (r.voos.length === 0) return null;
  const naMao = (v: Voo, quando: number): Ponto => {
    const onde = v.recebedor ? posicaoDoJogador(desenho, r, v.recebedor, quando) : null;
    return onde ? somar(onde, NA_MAO_DESLOCAMENTO) : v.chegada;
  };
  for (const [i, v] of r.voos.entries()) {
    if (t < v.inicio) return i === 0 ? v.saida : naMao(r.voos[i - 1], t);
    if (t <= v.fim) {
      const total = comprimento(v.pontos);
      const s = v.fim > v.inicio ? Math.min((t - v.inicio) / (v.fim - v.inicio), 1) : 1;
      const p = pontoNaDistancia(v.pontos, s * total);
      const p0 = v.pontos[0];
      const pn = v.pontos[v.pontos.length - 1];
      // O desenho é a referência; a bola sai da mão de quem lança e chega na de quem pega.
      return [
        p[0] + (v.saida[0] - p0[0]) * (1 - s) + (v.chegada[0] - pn[0]) * s,
        p[1] + (v.saida[1] - p0[1]) * (1 - s) + (v.chegada[1] - pn[1]) * s,
      ];
    }
  }
  return naMao(r.voos[r.voos.length - 1], t);
}

/** Onde o jogador está no segundo `t` da animação. */
export function posicaoEm(p: Percurso, r: Roteiro, t: number): Ponto {
  if (t >= r.inicioJogada && p.depois.length >= 2) {
    return pontoNaDistancia(p.depois, distanciaNoTempo(p.passosDepois, VELOCIDADE, t - r.inicioJogada));
  }
  if (p.antes.length >= 2) {
    return pontoNaDistancia(p.antes, distanciaNoTempo(p.passosAntes, VELOCIDADE * FATOR_MOTION, t - r.inicioMotion));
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
  if (t >= r.fimMotion && r.snap > r.fimMotion) return "cadencia";
  if (t >= r.inicioMotion && r.fimMotion > r.inicioMotion) return "motion";
  return "antes";
}
