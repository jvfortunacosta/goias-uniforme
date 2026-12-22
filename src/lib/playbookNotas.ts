import type { Nota, Ponto } from "@/lib/playbook";

/**
 * Tamanho do balão de anotação, em jardas. O SVG não quebra linha sozinho,
 * então a quebra e a largura saem daqui, com uma estimativa da largura das
 * letras em Arial. Serve para desenhar e para saber onde o dedo tocou.
 */
export const NOTA_FONTE = 0.8;
export const NOTA_ALTURA_LINHA = 1.02;
const FOLGA_X = 0.5;
const FOLGA_Y = 0.38;
const LARGURA_MAXIMA = 9.5;
const LINHAS_MAXIMAS = 7;
export const NOTA_VAZIA = "Escreva a nota";

function larguraDaLetra(c: string): number {
  if (c === " ") return 0.28;
  if ("iljtfrI.,;:'!|()".includes(c)) return 0.32;
  if ("mwMW".includes(c)) return 0.84;
  if (/[A-ZÀ-Ý0-9]/.test(c)) return 0.67;
  return 0.54;
}

export const larguraDoTexto = (s: string) => [...s].reduce((t, c) => t + larguraDaLetra(c), 0) * NOTA_FONTE;

/** Linhas do balão: respeita as quebras escritas e quebra as linhas compridas. */
export function linhasDaNota(texto: string): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split("\n")) {
    let atual = "";
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      let resto = palavra;
      // Palavra maior que a linha inteira: corta no meio.
      while (larguraDoTexto(resto) > LARGURA_MAXIMA) {
        let k = resto.length - 1;
        while (k > 1 && larguraDoTexto(resto.slice(0, k)) > LARGURA_MAXIMA) k--;
        if (atual) linhas.push(atual);
        linhas.push(resto.slice(0, k));
        atual = "";
        resto = resto.slice(k);
      }
      const junto = atual ? `${atual} ${resto}` : resto;
      if (larguraDoTexto(junto) <= LARGURA_MAXIMA) atual = junto;
      else {
        linhas.push(atual);
        atual = resto;
      }
    }
    linhas.push(atual);
  }
  while (linhas.length > 1 && linhas[0] === "") linhas.shift();
  while (linhas.length > 1 && linhas[linhas.length - 1] === "") linhas.pop();
  if (linhas.length > LINHAS_MAXIMAS) {
    linhas.length = LINHAS_MAXIMAS;
    linhas[LINHAS_MAXIMAS - 1] += "…";
  }
  return linhas;
}

export type CaixaDaNota = {
  linhas: string[];
  largura: number;
  altura: number;
  esquerda: number;
  direita: number;
  baixo: number;
  cima: number;
};

export function caixaDaNota(n: Pick<Nota, "texto" | "x" | "y">): CaixaDaNota {
  const vazia = n.texto.trim() === "";
  const linhas = vazia ? [NOTA_VAZIA] : linhasDaNota(n.texto);
  const largura = Math.max(2.4, ...linhas.map(larguraDoTexto)) + 2 * FOLGA_X;
  const altura = linhas.length * NOTA_ALTURA_LINHA + 2 * FOLGA_Y;
  return {
    linhas,
    largura,
    altura,
    esquerda: n.x - largura / 2,
    direita: n.x + largura / 2,
    baixo: n.y - altura / 2,
    cima: n.y + altura / 2,
  };
}

/** Centro da primeira linha de texto, e as seguintes descem uma linha cada. */
export const centroDaLinha = (c: CaixaDaNota, i: number) => c.cima - FOLGA_Y - NOTA_ALTURA_LINHA * (i + 0.5);

export type PontaDaNota = { base: [Ponto, Ponto]; dentro: [Ponto, Ponto]; ponta: Ponto };

/**
 * Ponta do balão: um triângulo com a base na borda da caixa, do lado de onde
 * fica o alvo. `dentro` são os pontos da base um pouco para dentro da caixa,
 * para o preenchimento cobrir a borda nesse trecho. Sem ponta, ou com ela
 * dentro da caixa, não tem triângulo.
 */
export function pontaDaNota(n: Nota, c: CaixaDaNota = caixaDaNota(n)): PontaDaNota | null {
  if (!n.ponta) return null;
  const [px, py] = n.ponta;
  const margem = 0.3;
  if (px > c.esquerda - margem && px < c.direita + margem && py > c.baixo - margem && py < c.cima + margem) return null;
  const dx = px - n.x;
  const dy = py - n.y;
  const meiaL = c.largura / 2;
  const meiaA = c.altura / 2;
  const t = Math.min(dx === 0 ? Infinity : meiaL / Math.abs(dx), dy === 0 ? Infinity : meiaA / Math.abs(dy));
  const sx = n.x + dx * t;
  const sy = n.y + dy * t;
  const meiaBase = 0.45;
  const recuo = 0.15;
  const limitar = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
  // Saiu pela lateral: a base fica em pé, na borda da esquerda ou da direita.
  if (meiaL / Math.abs(dx || 1e-9) <= meiaA / Math.abs(dy || 1e-9)) {
    const borda = dx > 0 ? c.direita : c.esquerda;
    const y1 = limitar(sy - meiaBase, c.baixo + 0.2, c.cima - 0.2 - 2 * meiaBase);
    const y2 = y1 + 2 * meiaBase;
    const dentroX = borda - Math.sign(dx) * recuo;
    return { base: [[borda, y1], [borda, y2]], dentro: [[dentroX, y1], [dentroX, y2]], ponta: n.ponta };
  }
  const borda = dy > 0 ? c.cima : c.baixo;
  const x1 = limitar(sx - meiaBase, c.esquerda + 0.2, c.direita - 0.2 - 2 * meiaBase);
  const x2 = x1 + 2 * meiaBase;
  const dentroY = borda - Math.sign(dy) * recuo;
  return { base: [[x1, borda], [x2, borda]], dentro: [[x1, dentroY], [x2, dentroY]], ponta: n.ponta };
}
