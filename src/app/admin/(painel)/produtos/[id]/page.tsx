import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProdutoAdminForm } from "@/components/ProdutoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function EditarProdutoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirPagina("produtos");
  const { id } = await params;
  const produto = await prisma.produto.findUnique({ where: { id: Number(id) } });

  if (!produto) notFound();

  return (
    <div>
      <CabecalhoPagina titulo="Editar produto" voltar={{ href: "/admin/produtos", rotulo: "Produtos" }} />
      <ProdutoAdminForm produtoInicial={produto} />
    </div>
  );
}
