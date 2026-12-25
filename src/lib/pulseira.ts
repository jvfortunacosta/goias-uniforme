// Wristcoach, a pulseira de jogadas. Na tela o nome é sempre "Wristcoach". Usa os blocos e os números da call sheet:
// o treinador chama "12" e o atleta acha a 12 no braço. Só conta, sem tela.
//
// A pulseira mais comum tem três telas: a de fora, o verso dela quando a aba
// abre para cima, e a de baixo. As duas primeiras saem numa tira só, que dobra
// no meio. Com a tela 2 em cima e a 1 embaixo na tira, dobrando para trás as
// duas ficam em pé na hora de ler.

import { montarCartoes, type BlocoResolvido, type OpcoesCallSheet } from "@/lib/callSheet";
import { tamanhoDaFolha, type Elemento, type Folha, type Medir, type Orientacao } from "@/lib/playbookFolhas";

export const LIMITES_PULSEIRA = { largura: [5, 20], altura: [3, 13], copias: [1, 60] } as const;

export type OpcoesPulseira = {
  /** Medida do papel que entra na pulseira, em centímetros. */
  largura: number;
  altura: number;
  telas: 1 | 3;
  formato: OpcoesCallSheet["formato"];
  copias: number;
};
export const PULSEIRA_PADRAO: OpcoesPulseira = { largura: 10, altura: 7.5, telas: 3, formato: "texto", copias: 1 };

const prender = (v: unknown, [min, max]: readonly [number, number], padrao: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao);

/** Lê o que ficou guardado no aparelho sem confiar no formato. */
export function lerPulseira(bruto: unknown): OpcoesPulseira {
  const o = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  return {
    largura: prender(o.largura, LIMITES_PULSEIRA.largura, PULSEIRA_PADRAO.largura),
    altura: prender(o.altura, LIMITES_PULSEIRA.altura, PULSEIRA_PADRAO.altura),
    telas: o.telas === 1 ? 1 : 3,
    formato: o.formato === "desenho" || o.formato === "hibrido" ? o.formato : "texto",
    copias: Math.round(prender(o.copias, LIMITES_PULSEIRA.copias, PULSEIRA_PADRAO.copias)),
  };
}

export const CM = 72 / 2.54;
const MARGEM = 20;
const VAO = 10;
const AVISO = 11;
const REGUA = 22;
const SUAVE = "#4b5750";
const CORTE = "#7b867f";
/** Menor que isso não dá para ler correndo. */
const LETRA_MINIMA = 6.5;

const mover = (folha: Folha, dx: number, dy: number): Elemento[] => folha.map((e) => ({ ...e, x: e.x + dx, y: e.y + dy }));

type Peca = { largura: number; altura: number; aviso: string; telas: Folha[]; dobra: boolean };

/** Empilha as peças em colunas. Devolve onde cada uma ficou. */
function encaixar(pecas: Peca[], papel: { largura: number; altura: number }): { pagina: number; x: number; y: number }[] | null {
  const util = { largura: papel.largura - MARGEM * 2, altura: papel.altura - MARGEM * 2 - REGUA };
  const largura = Math.max(...pecas.map((p) => p.largura));
  if (largura > util.largura || pecas.some((p) => p.altura + AVISO > util.altura)) return null;
  const porPagina = Math.floor((util.largura + VAO) / (largura + VAO));
  const colunas: number[] = [];
  return pecas.map((p) => {
    const precisa = p.altura + AVISO;
    let c = colunas.findIndex((usado) => usado + precisa <= util.altura + 0.01);
    if (c < 0) c = colunas.push(0) - 1;
    const y = colunas[c];
    colunas[c] += precisa + VAO;
    return { pagina: Math.floor(c / porPagina), x: MARGEM + (c % porPagina) * (largura + VAO), y: MARGEM + y };
  });
}

export function montarPulseira(blocos: BlocoResolvido[], o: OpcoesPulseira, medir: Medir): { folhas: Folha[]; orientacao: Orientacao; coube: boolean; apertada: boolean } {
  const cartao = { largura: o.largura * CM, altura: o.altura * CM };
  const vazio = { folhas: [], orientacao: "retrato" as const, apertada: false };
  const feito = montarCartoes(blocos, cartao, o.telas, o.formato, medir);
  if (!feito) return { ...vazio, coube: false };
  if (feito.telas.length === 0) return { ...vazio, coube: true };
  const [t1, t2, t3] = feito.telas;

  const tira: Peca = t2
    ? { ...cartao, altura: cartao.altura * 2, aviso: "Telas 1 e 2: dobre no meio, com as jogadas para fora", telas: [t2, t1], dobra: true }
    : { ...cartao, aviso: "Tela 1", telas: [t1], dobra: false };
  const solta: Peca[] = t3 ? [{ ...cartao, aviso: "Tela 3", telas: [t3], dobra: false }] : [];
  // As altas primeiro: as pequenas completam o que sobrou das colunas.
  const pecas = [...Array.from({ length: o.copias }, () => tira), ...Array.from({ length: o.copias }, () => solta).flat()];

  const opcoes = (["retrato", "paisagem"] as const).flatMap((orientacao) => {
    const lugares = encaixar(pecas, tamanhoDaFolha(orientacao));
    return lugares ? [{ orientacao, lugares, paginas: Math.max(...lugares.map((l) => l.pagina)) + 1 }] : [];
  });
  if (opcoes.length === 0) return { ...vazio, coube: false };
  const melhor = opcoes.reduce((a, b) => (b.paginas < a.paginas ? b : a));

  const papel = tamanhoDaFolha(melhor.orientacao);
  const folhas: Folha[] = Array.from({ length: melhor.paginas }, () => [
    { tipo: "caixa", x: MARGEM, y: papel.altura - MARGEM - 5, largura: 5 * CM, altura: 5, fundo: SUAVE },
    { tipo: "texto", x: MARGEM + 5 * CM + 8, y: papel.altura - MARGEM, tamanho: 8, negrito: false, cor: SUAVE, texto: "Imprima em 100%. Esta barra deve medir 5 cm." },
  ]);
  melhor.lugares.forEach(({ pagina, x, y }, i) => {
    const p = pecas[i];
    const topo = y + AVISO;
    folhas[pagina].push({ tipo: "texto", x, y: topo - 3, tamanho: 7, negrito: false, cor: SUAVE, texto: p.aviso });
    p.telas.forEach((tela, k) => folhas[pagina].push(...mover(tela, x, topo + k * cartao.altura)));
    folhas[pagina].push({ tipo: "caixa", x, y: topo, largura: p.largura, altura: p.altura, borda: CORTE });
    // Dobra tracejada, para não confundir com o corte.
    if (p.dobra) for (let d = 0; d < p.largura; d += 8) folhas[pagina].push({ tipo: "caixa", x: x + d, y: topo + cartao.altura - 0.3, largura: Math.min(4, p.largura - d), altura: 0.6, fundo: CORTE });
  });
  return { folhas, orientacao: melhor.orientacao, coube: true, apertada: feito.tamanhoDaLetra < LETRA_MINIMA };
}
