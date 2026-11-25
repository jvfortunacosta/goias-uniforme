type ProdutoComPreco = {
  precoCents: number;
  precoOriginalCents: number | null;
  seloPromocao?: string | null;
};

export type Promocao = {
  originalCents: number;
  percentual: number;
  selo: string | null;
};

// O valor cobrado é sempre precoCents. O preço original só serve pra exibir
// "de/por" e o % de desconto, e só conta quando é maior que o de venda.
export function promocaoDoProduto(produto: ProdutoComPreco): Promocao | null {
  const original = produto.precoOriginalCents;
  if (!original || original <= produto.precoCents) return null;
  return {
    originalCents: original,
    // Arredonda pra baixo, em inteiros, pra nunca anunciar desconto maior que o real.
    percentual: Math.floor(((original - produto.precoCents) * 100) / original),
    selo: produto.seloPromocao?.trim() || null,
  };
}
