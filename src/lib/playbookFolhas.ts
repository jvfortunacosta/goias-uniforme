// Monta as folhas do playbook para imprimir ou mandar em PDF. Aqui só tem
// conta, sem tela: a prévia e o arquivo usam a mesma lista de elementos, por
// isso o que aparece na tela é o que sai no papel. Medidas em pontos (1/72 pol).

import {
  alturaDoCampo,
  CAMPOS,
  RAIO_JOGADOR,
  rotuloUnidade,
  type Desenho,
  type Modalidade,
  type Unidade,
} from "@/lib/playbook";
import { caixaDaNota } from "@/lib/playbookNotas";

export type JogadaDaFolha = {
  id: string;
  nome: string;
  modalidade: Modalidade;
  unidade: Unidade;
  formacao: string;
  situacoes: string[];
  descricao: string;
  desenho: Desenho;
};

export type Orientacao = "retrato" | "paisagem";

export const POR_FOLHA = [1, 2, 4, 6, 8, 9, 12, 15, 20] as const;

export type OpcoesFolha = {
  titulo: string;
  porFolha: number;
  orientacao: Orientacao;
  numerar: boolean;
  mostrarFormacao: boolean;
  mostrarSituacoes: boolean;
  /** Explicação e função de cada posição. Só cabe com 1 ou 2 por folha. */
  mostrarDetalhes: boolean;
  /** Aproxima o desenho da área usada, para tudo ficar maior. */
  aproximar: boolean;
  /** Linha miúda no pé de cada folha, como o nome de quem gerou. */
  rodape?: string;
};

export type Recorte = { x: number; y: number; largura: number; altura: number };

export type Elemento =
  | { tipo: "texto"; x: number; y: number; tamanho: number; negrito: boolean; cor: string; texto: string }
  | { tipo: "caixa"; x: number; y: number; largura: number; altura: number; borda?: string; fundo?: string }
  | {
      tipo: "campo";
      x: number;
      y: number;
      largura: number;
      altura: number;
      jogada: JogadaDaFolha;
      recorte: Recorte;
      reforco: number;
    };

export type Folha = Elemento[];

/** Largura do texto em pontos. No navegador vem do canvas. */
export type Medir = (texto: string, tamanho: number, negrito: boolean) => number;

const A4 = { menor: 595.28, maior: 841.89 };
const MARGEM = 28;
const TOPO = 24;
const VAO = 10;
const TINTA = "#14201a";
const SUAVE = "#4b5750";
const LINHA = "#c3ccc5";

export function tamanhoDaFolha(o: Orientacao, papel: "a4" | "a3" = "a4") {
  // A folha A3 são duas A4 lado a lado.
  const [menor, maior] = papel === "a4" ? [A4.menor, A4.maior] : [A4.maior, A4.menor * 2];
  return o === "retrato" ? { largura: menor, altura: maior } : { largura: maior, altura: menor };
}

export function encurtarTexto(texto: string, largura: number, tamanho: number, negrito: boolean, medir: Medir): string {
  if (medir(texto, tamanho, negrito) <= largura) return texto;
  let t = texto;
  while (t.length > 1 && medir(`${t}...`, tamanho, negrito) > largura) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

export function quebrarTexto(texto: string, largura: number, tamanho: number, negrito: boolean, medir: Medir): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split(/\r?\n/)) {
    let atual = "";
    for (let palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const junto = atual ? `${atual} ${palavra}` : palavra;
      if (medir(junto, tamanho, negrito) <= largura) {
        atual = junto;
        continue;
      }
      if (atual) linhas.push(atual);
      // Palavra maior que a linha inteira: corta no meio.
      while (medir(palavra, tamanho, negrito) > largura && palavra.length > 1) {
        let n = palavra.length - 1;
        while (n > 1 && medir(palavra.slice(0, n), tamanho, negrito) > largura) n--;
        linhas.push(palavra.slice(0, n));
        palavra = palavra.slice(n);
      }
      atual = palavra;
    }
    if (atual) linhas.push(atual);
  }
  return linhas;
}

/** Parte do campo que a jogada usa, com folga e na proporção pedida. */
export function recorteDaJogada(modalidade: Modalidade, desenho: Desenho, proporcao: number, aproximar: boolean): Recorte {
  const campo = CAMPOS[modalidade];
  const altura = alturaDoCampo(campo);
  const inteiro = { x: 0, y: 0, largura: campo.largura, altura };
  if (!aproximar) return inteiro;
  const xs: number[] = [];
  const ys: number[] = [];
  const incluir = (x: number, y: number, folga: number) => {
    xs.push(x - folga, x + folga);
    ys.push(campo.frente - y - folga, campo.frente - y + folga);
  };
  for (const j of desenho.jogadores) incluir(j.x, j.y, RAIO_JOGADOR + 0.6);
  for (const t of desenho.tracos) {
    t.pontos.forEach(([x, y]) => incluir(x, y, t.curva ? 1.6 : 1));
    // A área da zona passa bastante do fim do traço.
    if (t.tipo === "zona") incluir(t.pontos[t.pontos.length - 1][0], t.pontos[t.pontos.length - 1][1], 2.9);
  }
  for (const n of desenho.notas ?? []) {
    if (!n.texto.trim()) continue;
    const c = caixaDaNota(n);
    incluir(c.esquerda, c.cima, 0.3);
    incluir(c.esquerda + c.largura, c.baixo, 0.3);
    if (n.ponta) incluir(n.ponta[0], n.ponta[1], 0.3);
  }
  if (xs.length === 0) return inteiro;
  const prender = (n: number, max: number) => Math.min(max, Math.max(0, n));
  let x0 = prender(Math.min(...xs), campo.largura);
  let x1 = prender(Math.max(...xs), campo.largura);
  let y0 = prender(Math.min(...ys), altura);
  let y1 = prender(Math.max(...ys), altura);
  // Não aproxima demais uma jogada pequena: perderia a noção do campo.
  const crescer = (a: number, b: number, alvo: number, max: number): [number, number] => {
    const falta = Math.max(0, Math.min(alvo, max) - (b - a));
    let de = a - falta / 2;
    let ate = b + falta / 2;
    if (de < 0) [de, ate] = [0, ate - de];
    if (ate > max) [de, ate] = [de - (ate - max), max];
    return [Math.max(0, de), ate];
  };
  [x0, x1] = crescer(x0, x1, campo.largura * 0.5, campo.largura);
  [y0, y1] = crescer(y0, y1, altura * 0.4, altura);
  // Completa a proporção do espaço, até onde o campo deixa.
  if ((x1 - x0) / (y1 - y0) < proporcao) [x0, x1] = crescer(x0, x1, (y1 - y0) * proporcao, campo.largura);
  else [y0, y1] = crescer(y0, y1, (x1 - x0) / proporcao, altura);
  return { x: x0, y: y0, largura: x1 - x0, altura: y1 - y0 };
}

/** Quanto engrossar peças e traços num desenho pequeno, sem encostar um jogador no outro. */
export function reforcoDaJogada(desenho: Desenho, pontosPorJarda: number): number {
  const desejado = Math.min(1.7, Math.max(1, 6 / pontosPorJarda));
  let menor = Infinity;
  desenho.jogadores.forEach((a, i) =>
    desenho.jogadores.slice(i + 1).forEach((b) => (menor = Math.min(menor, Math.hypot(a.x - b.x, a.y - b.y))))
  );
  const cabe = menor / (RAIO_JOGADOR * 2 + 0.12);
  return Math.max(1, Math.min(desejado, cabe));
}

/** Colunas e linhas que deixam o desenho maior, para tantas jogadas por folha. */
export function melhorGrade(porFolha: number, largura: number, altura: number, proporcao: number, faixaTexto: (l: number) => number) {
  let melhor = { colunas: 1, linhas: porFolha, area: -1 };
  for (let colunas = 1; colunas <= porFolha; colunas++) {
    const linhas = Math.ceil(porFolha / colunas);
    const l = (largura - VAO * (colunas - 1)) / colunas;
    const a = (altura - VAO * (linhas - 1)) / linhas - faixaTexto(l);
    if (l <= 0 || a <= 0) continue;
    const w = Math.min(l, a * proporcao);
    // Empate: prefere a grade que não deixa espaço vazio.
    const area = (w * w) / proporcao - (colunas * linhas - porFolha) * 0.01;
    if (area > melhor.area) melhor = { colunas, linhas, area };
  }
  return melhor;
}

const letraDoNome = (l: number) => Math.max(6.5, Math.min(15, l / 19));
const letraDeApoio = (l: number) => Math.max(5.5, Math.min(10.5, l / 27));

export function montarFolhas(jogadas: JogadaDaFolha[], o: OpcoesFolha, medir: Medir): Folha[] {
  const { largura, altura } = tamanhoDaFolha(o.orientacao);
  const util = { x: MARGEM, y: MARGEM + TOPO, largura: largura - MARGEM * 2, altura: altura - MARGEM * 2 - TOPO };
  const total = Math.ceil(jogadas.length / o.porFolha);
  const temApoio = o.mostrarFormacao || o.mostrarSituacoes;
  const detalhes = o.mostrarDetalhes && o.porFolha <= 2;
  const faixa = (l: number) => letraDoNome(l) * 1.35 + (temApoio ? letraDeApoio(l) * 1.4 : 0) + 3;
  const campoBase = CAMPOS[jogadas[0]?.modalidade ?? "fullpad"];
  const proporcao = campoBase.largura / alturaDoCampo(campoBase);
  const grade = melhorGrade(o.porFolha, util.largura, util.altura, proporcao, faixa);
  const celula = {
    largura: (util.largura - VAO * (grade.colunas - 1)) / grade.colunas,
    altura: (util.altura - VAO * (grade.linhas - 1)) / grade.linhas,
  };

  const folhas: Folha[] = [];
  for (let f = 0; f < total; f++) {
    const folha: Folha = [];
    const pagina = `${f + 1} de ${total}`;
    const larguraPagina = medir(pagina, 9, false);
    folha.push({
      tipo: "texto",
      x: MARGEM,
      y: MARGEM + 10,
      tamanho: 13,
      negrito: true,
      cor: TINTA,
      texto: encurtarTexto(o.titulo.trim() || "Playbook", util.largura - larguraPagina - 20, 13, true, medir),
    });
    folha.push({ tipo: "texto", x: largura - MARGEM - larguraPagina, y: MARGEM + 10, tamanho: 9, negrito: false, cor: SUAVE, texto: pagina });

    if (o.rodape)
      folha.push({ tipo: "texto", x: MARGEM, y: altura - MARGEM + 11, tamanho: 8, negrito: false, cor: SUAVE, texto: encurtarTexto(o.rodape, util.largura, 8, false, medir) });

    jogadas.slice(f * o.porFolha, (f + 1) * o.porFolha).forEach((j, i) => {
      const x = util.x + (i % grade.colunas) * (celula.largura + VAO);
      const y = util.y + Math.floor(i / grade.colunas) * (celula.altura + VAO);
      const tn = letraDoNome(celula.largura);
      const ta = letraDeApoio(celula.largura);
      const nome = `${o.numerar ? `${f * o.porFolha + i + 1}. ` : ""}${j.nome}`;
      folha.push({
        tipo: "texto",
        x,
        y: y + tn,
        tamanho: tn,
        negrito: true,
        cor: TINTA,
        texto: encurtarTexto(nome, celula.largura, tn, true, medir),
      });
      if (temApoio) {
        const apoio = [
          o.mostrarFormacao ? j.formacao || rotuloUnidade(j.unidade) : "",
          o.mostrarSituacoes ? j.situacoes.join(", ") : "",
        ]
          .filter(Boolean)
          .join(" · ");
        if (apoio)
          folha.push({
            tipo: "texto",
            x,
            y: y + tn * 1.35 + ta,
            tamanho: ta,
            negrito: false,
            cor: SUAVE,
            texto: encurtarTexto(apoio, celula.largura, ta, false, medir),
          });
      }

      const topo = y + faixa(celula.largura);
      const espaco = celula.altura - faixa(celula.largura);
      const temTexto = detalhes && (j.descricao.trim() !== "" || j.desenho.jogadores.some((p) => p.funcao.trim()));
      const alturaMaxima = temTexto ? espaco * 0.6 : espaco;
      const recorte = recorteDaJogada(j.modalidade, j.desenho, celula.largura / alturaMaxima, o.aproximar);
      const escala = Math.min(celula.largura / recorte.largura, alturaMaxima / recorte.altura);
      const w = recorte.largura * escala;
      const h = recorte.altura * escala;
      const cx = x + (celula.largura - w) / 2;
      folha.push({ tipo: "campo", x: cx, y: topo, largura: w, altura: h, jogada: j, recorte, reforco: reforcoDaJogada(j.desenho, escala) });
      folha.push({ tipo: "caixa", x: cx, y: topo, largura: w, altura: h, borda: LINHA });
      if (temTexto) folha.push(...textoDaJogada(j, x, topo + h + 10, celula.largura, espaco - h - 10, medir));
    });
    folhas.push(folha);
  }
  return folhas;
}

type LinhaTexto = { texto: string; negrito: boolean; rotulo?: string };

/** Explicação e funções em duas colunas, com a maior letra que couber. */
function textoDaJogada(j: JogadaDaFolha, x: number, y: number, largura: number, altura: number, medir: Medir): Elemento[] {
  const colunas = largura > 400 ? 2 : 1;
  const vao = 18;
  const l = (largura - vao * (colunas - 1)) / colunas;
  const montar = (t: number): LinhaTexto[] => {
    const linhas: LinhaTexto[] = quebrarTexto(j.descricao, l, t, false, medir).map((texto) => ({ texto, negrito: false }));
    const recuo = t * 2.6;
    for (const p of j.desenho.jogadores.filter((q) => q.funcao.trim())) {
      quebrarTexto(p.funcao, l - recuo, t, false, medir).forEach((texto, i) =>
        linhas.push({ texto, negrito: false, rotulo: i === 0 ? p.rotulo || "?" : "" })
      );
    }
    return linhas;
  };
  let t = 10.5;
  let linhas = montar(t);
  while (t > 7 && linhas.length > Math.floor(altura / (t * 1.3)) * colunas) {
    t -= 0.5;
    linhas = montar(t);
  }
  const cabem = Math.max(1, Math.floor(altura / (t * 1.3)));
  if (linhas.length > cabem * colunas) {
    linhas = linhas.slice(0, cabem * colunas);
    linhas[linhas.length - 1] = { ...linhas[linhas.length - 1], texto: "(continua no aplicativo)" };
  }
  const porColuna = colunas === 1 ? cabem : Math.min(cabem, Math.max(6, Math.ceil(linhas.length / colunas)));
  const saida: Elemento[] = [];
  linhas.forEach((linha, i) => {
    const cx = x + Math.floor(i / porColuna) * (l + vao);
    const cy = y + (i % porColuna) * t * 1.3 + t;
    if (linha.rotulo) saida.push({ tipo: "texto", x: cx, y: cy, tamanho: t, negrito: true, cor: TINTA, texto: linha.rotulo });
    saida.push({ tipo: "texto", x: linha.rotulo === undefined ? cx : cx + t * 2.6, y: cy, tamanho: t, negrito: linha.negrito, cor: TINTA, texto: linha.texto });
  });
  return saida;
}
