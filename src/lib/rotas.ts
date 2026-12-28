// Sala de aula: a árvore de rotas (route tree) do fullpad e do flag, e as regras
// do quiz "Que rota é essa?". Só conta, sem tela. As medidas vêm das duas árvores
// de rotas de 28/12/2026. O mesmo arquivo existe no Hutplay: mudou um, mude o outro.

import { z } from "zod";
import type { Modalidade, Ponto } from "@/lib/playbook";
import { pontoNaDistancia } from "@/lib/playbookAnimacao";
import { comprimento, distancia } from "@/lib/playbookGeometria";

export type RotaDaArvore = {
  numero: number;
  nome: string;
  /** Em jardas, a partir do recebedor. x negativo vai para a lateral, positivo para o meio do campo. */
  pontos: Ponto[];
  /** O caminho em palavras, sem dizer o nome: no quiz, é o que o leitor de tela lê. */
  caminho: string;
  dica: string;
  /** A rota que mais confunde com esta. Sempre aparece entre as opções do quiz. */
  parecida: number;
  /** Ponto em que o recebedor freia antes de seguir. */
  freia?: number;
};

export const ARVORES: Record<Modalidade, RotaDaArvore[]> = {
  fullpad: [
    { numero: 0, nome: "Hitch", pontos: [[0, 0], [0, 6], [1.6, 3.8]], caminho: "Sobe 6 jardas, freia e volta para o lado do meio do campo.", dica: "Freie rápido e já vire com as mãos prontas.", parecida: 4 },
    { numero: 1, nome: "Flat", pontos: [[0, 0], [0, 1.2], [-8.9, 2.8]], caminho: "Sai quase na linha e abre rápido para a lateral.", dica: "Ganhe largura logo e olhe cedo para o QB.", parecida: 5 },
    { numero: 2, nome: "Slant", pontos: [[0, 0], [0, 3], [7.2, 8.3]], caminho: "Sobe 3 jardas e corta na diagonal para o meio do campo.", dica: "Corte firme por dentro do marcador. A bola sai rápido.", parecida: 8 },
    { numero: 3, nome: "Comeback", pontos: [[0, 0], [0, 14], [-2.8, 13.2]], caminho: "Sobe 14 jardas, freia e volta para o lado da lateral.", dica: "Faça o marcador acreditar na rota funda antes de voltar.", parecida: 4 },
    { numero: 4, nome: "Curl", pontos: [[0, 0], [0, 14], [2.8, 13.2]], caminho: "Sobe 14 jardas, freia e volta para o lado do meio do campo.", dica: "Volte na direção da bola, não espere parado.", parecida: 3 },
    { numero: 5, nome: "Out", pontos: [[0, 0], [0, 11], [-9.5, 11]], caminho: "Sobe 11 jardas e corta reto para a lateral.", dica: "Corte reto, sem arredondar, e cuide da linha lateral.", parecida: 6 },
    { numero: 6, nome: "Dig (in)", pontos: [[0, 0], [0, 12], [9.5, 12]], caminho: "Sobe 12 jardas e corta reto para o meio do campo.", dica: "Corte reto e siga correndo pelo meio.", parecida: 5 },
    { numero: 7, nome: "Corner", pontos: [[0, 0], [0, 15.3], [-6.7, 21.7]], caminho: "Sobe 15 jardas e corta na diagonal para o fundo, do lado da lateral.", dica: "Mire o canto da end zone.", parecida: 8 },
    { numero: 8, nome: "Post", pontos: [[0, 0], [0, 15.3], [6.7, 21.7]], caminho: "Sobe 15 jardas e corta na diagonal para o fundo, do lado do meio do campo.", dica: "Mire as traves do gol, os goal posts.", parecida: 7 },
    { numero: 9, nome: "Go (fade)", pontos: [[0, 0], [0, 24.7]], caminho: "Corre reto para o fundo, sem cortar.", dica: "Velocidade máxima. Procure a bola por cima do ombro.", parecida: 8 },
  ],
  flag: [
    { numero: 0, nome: "Hitch", pontos: [[0, 0], [0, 7], [1.6, 5.7]], caminho: "Sobe 7 jardas, freia e volta para o lado do meio do campo.", dica: "Freie rápido e já vire com as mãos prontas.", parecida: 7 },
    { numero: 1, nome: "Slant", pontos: [[0, 0], [0, 2], [7.9, 7.8]], caminho: "Sobe 2 jardas e corta na diagonal para o meio do campo.", dica: "Corte firme por dentro do marcador. A bola sai rápido.", parecida: 3 },
    { numero: 2, nome: "Out", pontos: [[0, 0], [0, 5], [-7.5, 5]], caminho: "Sobe 5 jardas e corta reto para a lateral.", dica: "Corte reto, sem arredondar, e cuide da linha lateral.", parecida: 6 },
    { numero: 3, nome: "Post", pontos: [[0, 0], [0, 7], [5.8, 12.8]], caminho: "Sobe 7 jardas e corta na diagonal para o fundo, do lado do meio do campo.", dica: "Corte para o fundo do meio do campo.", parecida: 4 },
    { numero: 4, nome: "Corner", pontos: [[0, 0], [0, 7], [-5.8, 12.8]], caminho: "Sobe 7 jardas e corta na diagonal para o fundo, do lado da lateral.", dica: "Mire o canto da end zone.", parecida: 8 },
    { numero: 5, nome: "Fly (go)", pontos: [[0, 0], [0, 17.9]], caminho: "Corre reto para o fundo, sem cortar.", dica: "Velocidade máxima. Procure a bola por cima do ombro.", parecida: 7 },
    { numero: 6, nome: "Whip", pontos: [[0, 0], [0, 1], [1.7, 2.5], [-5.8, 2.5]], caminho: "Sobe 1 jarda, entra na diagonal para o meio e volta reto para a lateral.", dica: "Faça o marcador acreditar que você vai para dentro.", parecida: 2 },
    { numero: 7, nome: "Stop and go", pontos: [[0, 0], [0, 6.75], [0.7, 6.75], [0.7, 16]], caminho: "Sobe quase 7 jardas, freia e dispara de novo para o fundo.", dica: "A freada precisa parecer de verdade para o marcador parar junto.", parecida: 5, freia: 2 },
    { numero: 8, nome: "Post corner", pontos: [[0, 0], [0, 7], [2.1, 9.1], [-2.9, 16.5]], caminho: "Sobe 7 jardas, corta para o meio e depois muda para o fundo, do lado da lateral.", dica: "Dê dois ou três passos para dentro antes de mudar para o canto.", parecida: 4 },
    { numero: 9, nome: "Chair", pontos: [[0, 0], [0, 4], [-3.75, 4], [-3.75, 9]], caminho: "Sobe 4 jardas, corta para a lateral e sobe de novo.", dica: "Mostre a rota curta para fora e suba quando o marcador morder.", parecida: 2 },
  ],
};

export const PERGUNTAS = 10;
export const OPCOES = 4;

/** Jardas por segundo na Sala de aula. */
const RITMO = 8;
const FREADA = 0.45;

const ateAFreada = (r: RotaDaArvore) => (r.freia ? comprimento(r.pontos.slice(0, r.freia + 1)) : null);
export const duracaoDaRota = (r: RotaDaArvore) => comprimento(r.pontos) / RITMO + (r.freia ? FREADA : 0);

/** Onde o recebedor está e o caminho que já correu, `t` segundos depois do snap. */
export function rotaNoTempo(r: RotaDaArvore, t: number): { recebedor: Ponto; rastro: Ponto[]; chegou: boolean } {
  const freada = ateAFreada(r);
  let andou = Math.max(0, t) * RITMO;
  if (freada !== null && andou > freada) andou = Math.max(freada, andou - FREADA * RITMO);
  const recebedor = pontoNaDistancia(r.pontos, andou);
  const rastro: Ponto[] = [r.pontos[0]];
  let passou = 0;
  for (let i = 1; i < r.pontos.length; i++) {
    passou += distancia(r.pontos[i - 1], r.pontos[i]);
    if (passou >= andou) break;
    rastro.push(r.pontos[i]);
  }
  return { recebedor, rastro: [...rastro, recebedor], chegou: t >= duracaoDaRota(r) };
}

export type Pergunta = { rota: number; opcoes: number[]; lado: 1 | -1 };

function embaralhar<T>(lista: readonly T[], sorte: () => number): T[] {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const k = Math.floor(sorte() * (i + 1));
    [l[i], l[k]] = [l[k], l[i]];
  }
  return l;
}

/** Uma rodada: cada rota da árvore uma vez, com quatro opções e o lado do campo sorteado. */
export function sortearQuiz(modalidade: Modalidade, sorte: () => number = Math.random): Pergunta[] {
  const arvore = ARVORES[modalidade];
  return embaralhar(arvore, sorte).map((r) => {
    const outras = embaralhar(arvore.filter((o) => o.numero !== r.numero && o.numero !== r.parecida), sorte).slice(0, OPCOES - 2);
    return { rota: r.numero, opcoes: embaralhar([r.numero, r.parecida, ...outras.map((o) => o.numero)], sorte), lado: sorte() < 0.5 ? 1 : -1 };
  });
}

const numeroDaRota = z.number().int().min(0).max(PERGUNTAS - 1);
export const quizSchema = z.object({
  modalidade: z.enum(["fullpad", "flag"]),
  respostas: z
    .array(z.object({ rota: numeroDaRota, resposta: numeroDaRota }))
    .length(PERGUNTAS, "Responda todas as perguntas.")
    .refine((l) => new Set(l.map((r) => r.rota)).size === PERGUNTAS, "Cada rota entra uma vez."),
});

/** O servidor corrige: do navegador vem só o que foi respondido. */
export function corrigir(respostas: { rota: number; resposta: number }[]): { acertos: number; erradas: number[] } {
  const erradas = respostas.filter((r) => r.rota !== r.resposta).map((r) => r.rota).sort((a, b) => a - b);
  return { acertos: respostas.length - erradas.length, erradas };
}

/** As rotas que mais gente errou na última rodada. */
export function maisErradas(resultados: { erradas: number[] }[]): { numero: number; pessoas: number }[] {
  const conta = new Map<number, number>();
  for (const r of resultados) for (const n of new Set(r.erradas)) conta.set(n, (conta.get(n) ?? 0) + 1);
  return [...conta].map(([numero, pessoas]) => ({ numero, pessoas })).sort((a, b) => b.pessoas - a.pessoas || a.numero - b.numero);
}

/** Abre na modalidade pedida ou, sem pedido, na que o atleta joga. */
export const modalidadeDaAula = (pedida: string | undefined, joga: string[] = []): Modalidade =>
  pedida === "flag" || pedida === "fullpad" ? pedida : joga.length === 1 && joga[0] === "flag" ? "flag" : "fullpad";
