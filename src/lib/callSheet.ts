// Call sheet: a folha que o treinador leva para a lateral. Os blocos são livres
// (tipo de jogada, situação, o que ele quiser) e a mesma jogada pode entrar em
// vários. Aqui só tem conta, sem tela, como em playbookFolhas.

import { z } from "zod";
import {
  encurtarTexto,
  quebrarTexto,
  recorteDaJogada,
  reforcoDaJogada,
  tamanhoDaFolha,
  type Elemento,
  type Folha,
  type JogadaDaFolha,
  type Medir,
} from "@/lib/playbookFolhas";

export const FORMATOS = [
  { valor: "hibrido", label: "Texto e desenho" },
  { valor: "texto", label: "Só texto" },
  { valor: "desenho", label: "Só desenho" },
] as const;

export const CORES_BLOCO = [
  { cor: "#e0a100", nome: "Amarelo" },
  { cor: "#14201a", nome: "Preto" },
  { cor: "#d92d20", nome: "Vermelho" },
  { cor: "#7e22ce", nome: "Roxo" },
  { cor: "#1d4ed8", nome: "Azul" },
  { cor: "#15803d", nome: "Verde" },
  { cor: "#ea580c", nome: "Laranja" },
  { cor: "#64748b", nome: "Cinza" },
] as const;

export const LIMITES_CALL_SHEET = { nome: 80, bloco: 40, blocos: 20, jogadas: 100 } as const;

export const opcoesCallSheetSchema = z.object({
  formato: z.enum(["hibrido", "texto", "desenho"]),
  papel: z.enum(["a4", "a3"]),
  orientacao: z.enum(["retrato", "paisagem"]),
  /** Quantas folhas usar: uma, frente e verso, ou quantas precisar. */
  folhas: z.enum(["1", "2", "auto"]),
  numerar: z.boolean(),
});
export type OpcoesCallSheet = z.infer<typeof opcoesCallSheetSchema>;

export const blocoSchema = z.object({
  id: z.string().min(1).max(40),
  nome: z.string().trim().max(LIMITES_CALL_SHEET.bloco),
  cor: z.string().regex(/^#[0-9a-f]{6}$/i),
  jogadas: z.array(z.string().min(1).max(40)).max(LIMITES_CALL_SHEET.jogadas),
});
export type Bloco = z.infer<typeof blocoSchema>;

const nome = z.string().trim().min(1, "Dê um nome para a call sheet.").max(LIMITES_CALL_SHEET.nome, "Nome longo demais.");
export const callSheetSchema = z.object({
  nome,
  blocos: z.array(blocoSchema).max(LIMITES_CALL_SHEET.blocos, `São no máximo ${LIMITES_CALL_SHEET.blocos} blocos.`),
  opcoes: opcoesCallSheetSchema,
});
/** Nova do zero, ou cópia de uma que já existe. */
export const novaCallSheetSchema = z.union([
  z.object({ copiarDe: z.string().min(1).max(40) }),
  z.object({ nome, modalidade: z.enum(["fullpad", "flag"]) }),
]);

export const OPCOES_PADRAO: OpcoesCallSheet = { formato: "hibrido", papel: "a4", orientacao: "paisagem", folhas: "2", numerar: true };

export const lerBlocos = (bruto: unknown): Bloco[] => z.array(blocoSchema).safeParse(bruto).data ?? [];
export const lerOpcoes = (bruto: unknown): OpcoesCallSheet => opcoesCallSheetSchema.safeParse(bruto).data ?? OPCOES_PADRAO;

/** Cada jogada tem um número só, mesmo repetida: o atleta acha sempre o mesmo. */
export function numerarJogadas(blocos: Pick<Bloco, "jogadas">[]): Map<string, number> {
  const numeros = new Map<string, number>();
  for (const b of blocos) for (const id of b.jogadas) if (!numeros.has(id)) numeros.set(id, numeros.size + 1);
  return numeros;
}

/** Unidades que têm jogada pronta com situação. Ataque e defesa não dividem folha. */
export const unidadesComSituacao = (jogadas: { unidade: string; pronta: boolean; situacoes: string[] }[]): string[] =>
  ["ataque", "defesa", "especiais"].filter((u) => jogadas.some((j) => j.unidade === u && j.pronta && j.situacoes.length > 0));

/** Um bloco para cada situação já marcada nas jogadas. */
export function blocosPorSituacao(jogadas: Pick<JogadaDaFolha, "id" | "situacoes">[], novoId: () => string): Bloco[] {
  const grupos = new Map<string, string[]>();
  for (const j of jogadas) for (const s of new Set(j.situacoes)) grupos.set(s, [...(grupos.get(s) ?? []), j.id]);
  return [...grupos]
    .sort((a, b) => a[0].localeCompare(b[0], "pt-BR", { numeric: true }))
    .slice(0, LIMITES_CALL_SHEET.blocos)
    .map(([s, ids], i) => ({ id: novoId(), nome: s, cor: CORES_BLOCO[i % CORES_BLOCO.length].cor, jogadas: ids.slice(0, LIMITES_CALL_SHEET.jogadas) }));
}

export function corDoTextoSobre(fundo: string): string {
  const n = parseInt(fundo.slice(1), 16);
  const luz = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => v / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * luz[0] + 0.7152 * luz[1] + 0.0722 * luz[2] > 0.3 ? "#14201a" : "#ffffff";
}

const MARGEM = 20;
const MARGEM_CARTAO = 5;
const TOPO = 20;
const VAO = 7;
const ENTRE_BLOCOS = 5;
const BARRA = 3;
const TINTA = "#14201a";
const SUAVE = "#4b5750";
const LINHA = "#c3ccc5";
const ZEBRA = "#edf0ed";

export type BlocoResolvido = { nome: string; cor: string; jogadas: JogadaDaFolha[] };
type Lugar = { coluna: number; y: number; bloco: number; linha: number | null; continua: boolean };

/** Distribui títulos e jogadas pelas colunas. Título nunca fica sozinho no pé. */
function distribuir(contagens: number[], titulo: number, linha: number, altura: number): { lugares: Lugar[]; colunas: number } {
  const lugares: Lugar[] = [];
  let coluna = 0;
  let y = 0;
  contagens.forEach((n, bloco) => {
    if (y > 0 && y + titulo + (n > 0 ? linha : 0) > altura + 0.01) [coluna, y] = [coluna + 1, 0];
    lugares.push({ coluna, y, bloco, linha: null, continua: false });
    y += titulo;
    for (let i = 0; i < n; i++) {
      if (y + linha > altura + 0.01) {
        coluna++;
        lugares.push({ coluna, y: 0, bloco, linha: null, continua: true });
        y = titulo;
      }
      lugares.push({ coluna, y, bloco, linha: i, continua: false });
      y += linha;
    }
    y += ENTRE_BLOCOS;
  });
  return { lugares, colunas: coluna + 1 };
}

type Plano = { colunas: number; largura: number; linha: number; titulo: number; letra: number; nota: number };

/** Para esta quantidade de folhas, a divisão que deixa tudo maior. */
function melhorPlano(contagens: number[], formato: OpcoesCallSheet["formato"], folhas: number, util: { largura: number; altura: number }, nomeMaisLargo: number, numerar: boolean): Plano | null {
  let melhor: Plano | null = null;
  for (let colunas = 1; colunas <= 14; colunas++) {
    const largura = (util.largura - VAO * (colunas - 1)) / colunas;
    if (largura < 55) break;
    const caber = (linha: number, titulo: number) => titulo + linha <= util.altura && distribuir(contagens, titulo, linha, util.altura).colunas <= colunas * folhas;
    const testar = (de: number, ate: number, plano: (linha: number) => Omit<Plano, "colunas" | "largura" | "linha">) => {
      for (let i = 0; i <= 50; i++) {
        const linha = ate * (de / ate) ** (i / 50);
        const p = plano(linha);
        if (!caber(linha, p.titulo)) continue;
        if (!melhor || p.nota > melhor.nota + 0.01) melhor = { colunas, largura, linha, ...p };
        return;
      }
    };
    if (formato === "texto") {
      // O nome mais comprido manda na letra, até certo ponto: o resto encurta.
      const pelaLargura = (largura - BARRA - 10) / (nomeMaisLargo + (numerar ? 1.9 : 0));
      testar(7.5, 25, (linha) => {
        const letra = Math.min(linha * 0.62, Math.max(pelaLargura, 5));
        return { titulo: Math.max(11, linha), letra, nota: letra };
      });
    } else {
      const desenho = formato === "hibrido" ? (largura - BARRA) * 0.6 : largura - BARRA - 3;
      const letra = Math.max(5.5, Math.min(12, largura / (formato === "hibrido" ? 13.5 : 14)));
      const faixa = formato === "hibrido" ? 0 : letra * 1.4;
      testar(desenho / 2.5 + faixa + 3, desenho / 1.35 + faixa + 3, (linha) => ({
        titulo: Math.max(11, Math.min(18, letra * 1.6)),
        letra,
        nota: Math.min(desenho, (linha - faixa - 3) * 1.7),
      }));
    }
  }
  return melhor;
}

/** A partir daqui dá para ler na lateral do campo sem forçar a vista. */
const CONFORTAVEL = { texto: 10, desenho: 120, hibrido: 95 } as const;

export function montarCallSheet(titulo: string, blocos: BlocoResolvido[], o: OpcoesCallSheet, medir: Medir): { folhas: Folha[]; coube: boolean; apertada: boolean } {
  const cheios = blocos.filter((b) => b.jogadas.length > 0);
  if (cheios.length === 0) return { folhas: [], coube: true, apertada: false };
  const papel = tamanhoDaFolha(o.orientacao, o.papel);
  const util = { largura: papel.largura - MARGEM * 2, altura: papel.altura - MARGEM * 2 - TOPO };
  const contagens = cheios.map((b) => b.jogadas.length);
  const nomeMaisLargo = Math.max(...cheios.flatMap((b) => b.jogadas.map((j) => medir(j.nome, 1, true))), 1);
  const planejar = (n: number) => melhorPlano(contagens, o.formato, n, util, nomeMaisLargo, o.numerar);

  let plano = o.folhas === "auto" ? null : planejar(Number(o.folhas));
  const coube = o.folhas === "auto" || plano !== null;
  for (let n = 1; n <= 60 && (!plano || (!coube || o.folhas === "auto") && plano.nota < CONFORTAVEL[o.formato]); n++) plano = planejar(n) ?? plano;
  if (!plano) return { folhas: [], coube: false, apertada: true };
  // Se cabe em uma página com o mesmo tamanho, ou com letra confortável no texto, não espalha à toa.
  if (o.folhas === "2" && coube) {
    const emUma = planejar(1);
    if (emUma && (emUma.nota >= plano.nota * 0.97 || (o.formato === "texto" && emUma.nota >= CONFORTAVEL.texto))) plano = emUma;
  }
  const p: Plano = plano;

  const corpo = preencher(cheios, p, util.altura, { x: MARGEM, y: MARGEM + TOPO }, o.formato, o.numerar, medir);
  const paginas = corpo.length;
  const folhas: Folha[] = corpo.map((jogadas, i) => {
    const pagina = paginas > 1 ? `${i + 1} de ${paginas}` : "";
    const w = medir(pagina, 8, false);
    const cabeca: Folha = [
      { tipo: "texto", x: MARGEM, y: MARGEM + 10, tamanho: 13, negrito: true, cor: TINTA, texto: encurtarTexto(titulo.trim() || "Call sheet", util.largura - w - 16, 13, true, medir) },
    ];
    if (pagina) cabeca.push({ tipo: "texto", x: papel.largura - MARGEM - w, y: MARGEM + 10, tamanho: 8, negrito: false, cor: SUAVE, texto: pagina });
    return [...cabeca, ...jogadas];
  });
  return { folhas, coube, apertada: p.nota < CONFORTAVEL[o.formato] * 0.75 };
}

/** Desenha os blocos já no plano escolhido, uma lista de elementos por página. */
function preencher(cheios: BlocoResolvido[], p: Plano, altura: number, canto: { x: number; y: number }, formato: OpcoesCallSheet["formato"], numerar: boolean, medir: Medir): Folha[] {
  const contagens = cheios.map((b) => b.jogadas.length);
  // Encurta as colunas enquanto couber, para nenhuma ficar quase vazia no fim.
  let arranjo = distribuir(contagens, p.titulo, p.linha, altura);
  const paginas = Math.ceil(arranjo.colunas / p.colunas);
  for (let h = altura; h > p.titulo + p.linha; h -= p.linha / 4) {
    const menor = distribuir(contagens, p.titulo, p.linha, h);
    if (menor.colunas > paginas * p.colunas) break;
    arranjo = menor;
  }
  const numeros = numerarJogadas(cheios.map((b) => ({ jogadas: b.jogadas.map((j) => j.id) })));
  const folhas: Folha[] = Array.from({ length: paginas }, () => []);
  for (const l of arranjo.lugares) {
    const folha = folhas[Math.floor(l.coluna / p.colunas)];
    const x = canto.x + (l.coluna % p.colunas) * (p.largura + VAO);
    const y = canto.y + l.y;
    const bloco = cheios[l.bloco];
    if (l.linha === null) {
      const t = Math.min(p.titulo * 0.62, 11.5);
      const texto = encurtarTexto((bloco.nome || "Sem nome").toLocaleUpperCase("pt-BR") + (l.continua ? " (cont.)" : ""), p.largura - 8, t, true, medir);
      folha.push({ tipo: "caixa", x, y, largura: p.largura, altura: p.titulo, fundo: bloco.cor });
      folha.push({ tipo: "texto", x: x + (p.largura - medir(texto, t, true)) / 2, y: y + p.titulo / 2 + t * 0.36, tamanho: t, negrito: true, cor: corDoTextoSobre(bloco.cor), texto });
      continue;
    }
    const jogada = bloco.jogadas[l.linha];
    folha.push(...linhaDaJogada(jogada, numerar ? String(numeros.get(jogada.id)) : "", { x, y, cor: bloco.cor, zebra: l.linha % 2 === 1 }, p, formato, medir));
  }
  return folhas;
}

/** As mesmas jogadas em cartões pequenos. Devolve null se não couber em tantas telas. */
export function montarCartoes(blocos: BlocoResolvido[], cartao: { largura: number; altura: number }, telas: number, formato: OpcoesCallSheet["formato"], medir: Medir): { telas: Folha[]; tamanhoDaLetra: number } | null {
  const cheios = blocos.filter((b) => b.jogadas.length > 0);
  if (cheios.length === 0) return { telas: [], tamanhoDaLetra: 0 };
  const util = { largura: cartao.largura - MARGEM_CARTAO * 2, altura: cartao.altura - MARGEM_CARTAO * 2 };
  // Um nome comprido não pode encolher a letra de todos: ele encurta, e o número já diz qual é.
  const larguras = cheios.flatMap((b) => b.jogadas.map((j) => medir(j.nome, 1, true))).sort((a, b) => a - b);
  const nomeMaisLargo = Math.max(1, larguras[Math.floor((larguras.length - 1) * 0.8)]);
  const plano = melhorPlano(cheios.map((b) => b.jogadas.length), formato, telas, util, nomeMaisLargo, true);
  if (!plano) return null;
  return { telas: preencher(cheios, plano, util.altura, { x: MARGEM_CARTAO, y: MARGEM_CARTAO }, formato, true, medir), tamanhoDaLetra: plano.letra };
}

function campo(j: JogadaDaFolha, x: number, y: number, largura: number, altura: number): Elemento {
  const recorte = recorteDaJogada(j.modalidade, j.desenho, largura / altura, true);
  const escala = Math.min(largura / recorte.largura, altura / recorte.altura);
  const [w, h] = [recorte.largura * escala, recorte.altura * escala];
  return { tipo: "campo", x: x + (largura - w) / 2, y: y + (altura - h) / 2, largura: w, altura: h, jogada: j, recorte, reforco: reforcoDaJogada(j.desenho, escala) };
}

function linhaDaJogada(j: JogadaDaFolha, numero: string, em: { x: number; y: number; cor: string; zebra: boolean }, p: Plano, formato: OpcoesCallSheet["formato"], medir: Medir): Elemento[] {
  const { x, y } = em;
  const t = p.letra;
  const saida: Elemento[] = [];
  if (formato === "texto") {
    if (em.zebra) saida.push({ tipo: "caixa", x, y, largura: p.largura, altura: p.linha, fundo: ZEBRA });
    const base = y + p.linha / 2 + t * 0.36;
    const recuo = x + BARRA + 4 + (numero ? t * 1.9 : 0);
    if (numero) saida.push({ tipo: "texto", x: x + BARRA + 4, y: base, tamanho: t, negrito: true, cor: TINTA, texto: numero });
    saida.push({ tipo: "texto", x: recuo, y: base, tamanho: t, negrito: false, cor: TINTA, texto: encurtarTexto(j.nome, x + p.largura - recuo - 3, t, false, medir) });
  } else if (formato === "desenho") {
    const nome = numero ? `${numero}. ${j.nome}` : j.nome;
    saida.push({ tipo: "texto", x: x + BARRA + 3, y: y + t * 1.1, tamanho: t, negrito: true, cor: TINTA, texto: encurtarTexto(nome, p.largura - BARRA - 6, t, true, medir) });
    saida.push(campo(j, x + BARRA + 1.5, y + t * 1.4 + 1, p.largura - BARRA - 3, p.linha - t * 1.4 - 3));
  } else {
    const w = (p.largura - BARRA) * 0.6;
    const espaco = p.largura - BARRA - w - 7;
    const maior = numero ? Math.min(t * 1.5, p.linha * 0.34) : 0;
    if (numero) saida.push({ tipo: "texto", x: x + BARRA + 4, y: y + 2 + maior, tamanho: maior, negrito: true, cor: TINTA, texto: numero });
    const cabem = Math.max(1, Math.floor((p.linha - 4 - maior * 1.15) / (t * 1.15)));
    const linhas = quebrarTexto(j.nome, espaco, t, true, medir);
    const visiveis = linhas.slice(0, cabem);
    if (linhas.length > cabem) visiveis[cabem - 1] = encurtarTexto(`${visiveis[cabem - 1]} ${linhas[cabem]}`, espaco, t, true, medir);
    visiveis.forEach((texto, i) => saida.push({ tipo: "texto", x: x + BARRA + 4, y: y + 1 + maior * 1.15 + t * (1 + i * 1.15), tamanho: t, negrito: true, cor: TINTA, texto }));
    saida.push(campo(j, x + p.largura - w - 1, y + 1.5, w, p.linha - 3));
  }
  saida.push({ tipo: "caixa", x, y, largura: p.largura, altura: p.linha, borda: LINHA });
  saida.push({ tipo: "caixa", x, y, largura: BARRA, altura: p.linha, fundo: em.cor });
  return saida;
}
