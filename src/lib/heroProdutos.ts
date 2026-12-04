// Slides do hero de produtos da home (HeroProdutos) e camisas da arara da
// loja (AraraProdutos). As duas vitrines usam esta mesma lista.
//
// Para trocar um produto, uma cor ou a palavra gigante, edite esta lista.
// - imagem: arquivo em /public/hero (PNG ou WebP com fundo transparente).
// - fundo: cor sólida do hero nesse slide. Regra: camisa verde em fundo
//   escuro e camisa branca em fundo verde, para sempre ter contraste.
// - produto: slides com o mesmo valor são cores do mesmo produto e aparecem
//   juntos nas bolinhas de cor.
// - produtoId: id do produto no banco. A arara da loja pega nome e preço dele
//   e esconde a camisa se o produto estiver inativo.
// - corProduto: nome exato da cor cadastrada no admin (ex.: "Branco"). O
//   link do slide abre a página do produto com essa cor marcada, e a página
//   do produto usa a imagem do slide quando essa cor é escolhida.

export type SlideHero = {
  id: string;
  produto: string;
  produtoId: number;
  cor: { nome: string; amostra: string };
  imagem: string;
  alt: string;
  fundo: string;
  palavra: string;
  titulo: string;
  texto: string;
  corProduto: string;
};

/** Página do produto com a cor do slide já marcada. */
export const hrefSlide = (s: SlideHero) =>
  `/produtos/${s.produtoId}?cor=${encodeURIComponent(s.corProduto)}`;

const VERDE_ESCURO = "#0B1A12";
const VERDE_GOIAS = "#00703C";

export const SLIDES_HERO: SlideHero[] = [
  {
    id: "jersey-verde",
    produto: "jersey-torcedor",
    produtoId: 1,
    cor: { nome: "Verde", amostra: "#0E5A2C" },
    imagem: "/hero/jersey-verde.webp",
    alt: "Jersey Torcedor Goiás F.A. verde, número 00",
    fundo: VERDE_ESCURO,
    palavra: "HOME",
    titulo: "Jersey Torcedor",
    texto: "A camisa de torcedor do Goiás F.A. no verde de casa. Personalize com nome e número.",
    corProduto: "Verde",
  },
  {
    id: "jersey-branca",
    produto: "jersey-torcedor",
    produtoId: 1,
    cor: { nome: "Branca", amostra: "#FFFFFF" },
    imagem: "/hero/jersey-branca.webp",
    alt: "Jersey Torcedor Goiás F.A. branca, número 00",
    fundo: VERDE_GOIAS,
    palavra: "AWAY",
    titulo: "Jersey Torcedor",
    texto: "A versão branca, de visitante, com o mesmo corte e personalização de nome e número.",
    corProduto: "Branco",
  },
  {
    id: "regata-verde",
    produto: "regata-flag",
    produtoId: 2,
    cor: { nome: "Verde", amostra: "#0E5A2C" },
    imagem: "/hero/regata-verde.webp",
    alt: "Regata Flag Football Goiás E.C. verde, número 9",
    fundo: VERDE_ESCURO,
    palavra: "FLAG",
    titulo: "Regata Flag Football",
    texto: "A regata oficial do Flag Football, em tecido respirável, no verde do Goiás.",
    corProduto: "Verde",
  },
  {
    id: "regata-branca",
    produto: "regata-flag",
    produtoId: 2,
    cor: { nome: "Branca", amostra: "#FFFFFF" },
    imagem: "/hero/regata-branca.webp",
    alt: "Regata Flag Football Goiás E.C. branca, número 6",
    fundo: VERDE_GOIAS,
    palavra: "VERDE",
    titulo: "Regata Flag Football",
    texto: "A regata do Flag na versão branca. Personalize com nome e número.",
    corProduto: "Branca",
  },
];
