import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getConfiguracaoLoja, vendasEstaoAbertas } from "@/lib/loja";
import { promocaoDoProduto } from "@/lib/promocao";
import { SLIDES_HERO } from "@/lib/heroProdutos";
import { ProdutoVitrine } from "@/components/ProdutoVitrine";
import type { VariantePalco } from "@/components/PalcoProduto";
import { PrecoProduto, SeloPromocao } from "@/components/PrecoProduto";

export const dynamic = "force-dynamic";

export default async function ProdutoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cor?: string | string[] }>;
}) {
  const { id } = await params;
  // ?cor=Verde (vindo do hero da home ou da arara da loja) já deixa a cor marcada.
  const { cor } = await searchParams;
  const produtoId = Number(id);
  if (!Number.isInteger(produtoId)) notFound();

  const [produto, config] = await Promise.all([
    prisma.produto.findUnique({ where: { id: produtoId } }),
    getConfiguracaoLoja(),
  ]);

  if (!produto || !produto.ativo) notFound();

  const aberto = vendasEstaoAbertas(config);
  const promocao = promocaoDoProduto(produto);

  // Camisas do palco: as cores deste produto que têm foto em heroProdutos.ts
  // e que continuam cadastradas no admin.
  const variantes: VariantePalco[] = SLIDES_HERO.filter(
    (s) =>
      s.produtoId === produto.id &&
      produto.cores.some((c) => c.toLowerCase() === s.corProduto.toLowerCase()),
  ).map((s) => ({
    id: s.id,
    cor: s.corProduto,
    nomeCor: s.cor.nome,
    amostra: s.cor.amostra,
    imagem: s.imagem,
    alt: s.alt,
    fundo: s.fundo,
    palavra: s.palavra,
  }));

  return (
    <ProdutoVitrine
      produto={produto}
      variantes={variantes}
      corInicial={typeof cor === "string" ? cor : undefined}
      aviso={
        aberto ? undefined : (
          <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
            {config.mensagemEncerramento}
          </div>
        )
      }
    >
      <nav aria-label="Caminho" className="font-heading text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        <Link href="/loja" className="transition-colors hover:text-forest-700">
          Loja
        </Link>
        <span aria-hidden="true" className="mx-2">
          /
        </span>
        <span className="text-slate-700">{produto.nome}</span>
      </nav>
      <h1 className="mt-3 font-display text-5xl uppercase leading-[0.9] text-ink sm:text-6xl">{produto.nome}</h1>
      {promocao && (
        <div className="mt-4">
          <SeloPromocao promocao={promocao} />
        </div>
      )}
      <PrecoProduto precoCents={produto.precoCents} promocao={promocao} grande className="mt-3" />
      <p className="mt-5 leading-relaxed text-slate-600">{produto.descricao}</p>
      <p className="mt-2 text-sm text-slate-500">Frete por conta do comprador.</p>
    </ProdutoVitrine>
  );
}
