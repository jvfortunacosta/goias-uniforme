import type { Ponto } from "./playbook";

// Contas do desenho da prancheta. Tudo aqui trabalha em coordenadas de tela
// (jardas, com y crescendo para baixo), sem React, para dar para testar.

export const distancia = (a: Ponto, b: Ponto) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function comprimento(pontos: Ponto[]): number {
  let total = 0;
  for (let i = 1; i < pontos.length; i++) total += distancia(pontos[i - 1], pontos[i]);
  return total;
}

/** Distância de um ponto até o segmento a-b. */
export function distanciaAoSegmento(p: Ponto, a: Ponto, b: Ponto): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const quadrado = dx * dx + dy * dy;
  if (quadrado === 0) return distancia(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / quadrado));
  return distancia(p, [a[0] + t * dx, a[1] + t * dy]);
}

export function distanciaALinha(p: Ponto, pontos: Ponto[]): number {
  let menor = Infinity;
  for (let i = 1; i < pontos.length; i++) menor = Math.min(menor, distanciaAoSegmento(p, pontos[i - 1], pontos[i]));
  return menor;
}

/**
 * Ramer-Douglas-Peucker: tira os pontos que quase não mudam o traço. O dedo
 * treme, então um traço à mão vira poucas linhas retas e limpas.
 */
export function simplificar(pontos: Ponto[], tolerancia: number): Ponto[] {
  if (pontos.length <= 2) return pontos.slice();
  const manter = new Array<boolean>(pontos.length).fill(false);
  manter[0] = manter[pontos.length - 1] = true;
  const pilha: [number, number][] = [[0, pontos.length - 1]];
  while (pilha.length) {
    const [ini, fim] = pilha.pop()!;
    let maior = 0;
    let indice = -1;
    for (let i = ini + 1; i < fim; i++) {
      const d = distanciaAoSegmento(pontos[i], pontos[ini], pontos[fim]);
      if (d > maior) {
        maior = d;
        indice = i;
      }
    }
    if (indice !== -1 && maior > tolerancia) {
      manter[indice] = true;
      pilha.push([ini, indice], [indice, fim]);
    }
  }
  return pontos.filter((_, i) => manter[i]);
}

/** Simplifica até caber no limite de pontos, apertando a tolerância aos poucos. */
export function simplificarAte(pontos: Ponto[], tolerancia: number, maximo: number): Ponto[] {
  let atual = simplificar(pontos, tolerancia);
  let t = tolerancia;
  while (atual.length > maximo) {
    t *= 1.5;
    atual = simplificar(pontos, t);
  }
  return atual;
}

/**
 * Grade da prancheta: leva o ponto para a jarda cheia mais perto. A coluna é
 * contada a partir do começo do traço, para a rota sair reta do jogador, e a
 * altura segue as jardas do campo. Na altura do começo, trava nela.
 */
export function prenderNaGrade(
  [x, y]: Ponto,
  inicio: Ponto,
  campo: { largura: number; atras: number; frente: number }
): Ponto {
  let colunas = Math.round(x - inicio[0]);
  if (inicio[0] + colunas > campo.largura) colunas--;
  if (inicio[0] + colunas < 0) colunas++;
  const naAlturaDoInicio = Math.abs(y - inicio[1]) < 0.5;
  const altura = naAlturaDoInicio ? inicio[1] : Math.min(Math.max(Math.round(y), -campo.atras), campo.frente);
  const casa = (n: number) => Math.round(n * 10) / 10 || 0;
  return [casa(inicio[0] + colunas), casa(altura)];
}

const fmt = (n: number) => Number(n.toFixed(2));

export function caminhoReto(pontos: Ponto[]): string {
  return pontos.map(([x, y], i) => `${i === 0 ? "M" : "L"}${fmt(x)} ${fmt(y)}`).join(" ");
}

/** Curva suave que passa por todos os pontos (Catmull-Rom em Bézier). */
export function caminhoCurvo(pontos: Ponto[]): string {
  if (pontos.length < 3) return caminhoReto(pontos);
  let d = `M${fmt(pontos[0][0])} ${fmt(pontos[0][1])}`;
  for (let i = 0; i < pontos.length - 1; i++) {
    const p0 = pontos[Math.max(0, i - 1)];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[Math.min(pontos.length - 1, i + 2)];
    const c1: Ponto = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Ponto = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }
  return d;
}

/** Direção do fim do traço, olhando um trecho para trás para não tremer. */
export function direcaoFinal(pontos: Ponto[], trecho = 0.8): Ponto {
  const fim = pontos[pontos.length - 1];
  for (let i = pontos.length - 2; i >= 0; i--) {
    const d = distancia(pontos[i], fim);
    if (d >= trecho || i === 0) {
      if (d === 0) return [0, -1];
      return [(fim[0] - pontos[i][0]) / d, (fim[1] - pontos[i][1]) / d];
    }
  }
  return [0, -1];
}

/** Triângulo da ponta da seta, com a ponta exatamente no fim do traço. */
export function pontaDeSeta(fim: Ponto, direcao: Ponto, tamanho: number): Ponto[] {
  const [dx, dy] = direcao;
  const base: Ponto = [fim[0] - dx * tamanho, fim[1] - dy * tamanho];
  const meia = tamanho * 0.45;
  return [fim, [base[0] - dy * meia, base[1] + dx * meia], [base[0] + dy * meia, base[1] - dx * meia]];
}

/** Recua o último ponto, para a linha não aparecer por baixo da ponta da seta. */
export function recuarFim(pontos: Ponto[], recuo: number): Ponto[] {
  if (pontos.length < 2) return pontos;
  const fim = pontos[pontos.length - 1];
  const anterior = pontos[pontos.length - 2];
  const d = distancia(anterior, fim);
  if (d <= recuo) return pontos;
  const t = (d - recuo) / d;
  return [...pontos.slice(0, -1), [anterior[0] + (fim[0] - anterior[0]) * t, anterior[1] + (fim[1] - anterior[1]) * t]];
}

/** Barra do bloqueio: um T no fim do traço. */
export function barraDeBloqueio(fim: Ponto, direcao: Ponto, largura: number): [Ponto, Ponto] {
  const [dx, dy] = direcao;
  const m = largura / 2;
  return [
    [fim[0] - dy * m, fim[1] + dx * m],
    [fim[0] + dy * m, fim[1] - dx * m],
  ];
}

/** Zigue-zague do motion ao longo do traço, terminando reto para a seta. */
export function zigueZague(pontos: Ponto[], amplitude: number, passo: number, finalReto: number): Ponto[] {
  const total = comprimento(pontos);
  if (total <= finalReto + passo) return pontos.slice();
  const saida: Ponto[] = [pontos[0]];
  const ate = total - finalReto;
  let andado = passo / 2;
  let lado = 1;
  let seg = 1;
  let inicioSeg = 0;
  while (andado < ate) {
    while (seg < pontos.length - 1 && inicioSeg + distancia(pontos[seg - 1], pontos[seg]) < andado) {
      inicioSeg += distancia(pontos[seg - 1], pontos[seg]);
      seg++;
    }
    const a = pontos[seg - 1];
    const b = pontos[seg];
    const tamanho = distancia(a, b) || 1;
    const t = Math.min(1, (andado - inicioSeg) / tamanho);
    const dx = (b[0] - a[0]) / tamanho;
    const dy = (b[1] - a[1]) / tamanho;
    saida.push([a[0] + (b[0] - a[0]) * t - dy * amplitude * lado, a[1] + (b[1] - a[1]) * t + dx * amplitude * lado]);
    lado = -lado;
    andado += passo;
  }
  // Volta para a linha e segue reto até o fim.
  let resto = ate;
  for (let i = 1; i < pontos.length; i++) {
    const d = distancia(pontos[i - 1], pontos[i]);
    if (resto <= d) {
      const t = d === 0 ? 0 : resto / d;
      saida.push([pontos[i - 1][0] + (pontos[i][0] - pontos[i - 1][0]) * t, pontos[i - 1][1] + (pontos[i][1] - pontos[i - 1][1]) * t]);
      saida.push(...pontos.slice(i));
      return saida;
    }
    resto -= d;
  }
  return saida;
}
