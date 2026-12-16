import { ProdutoAdminForm } from "@/components/ProdutoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export default async function NovoProdutoPage() {
  await exigirPagina("produtos");
  return (
    <div>
      <CabecalhoPagina titulo="Novo produto" voltar={{ href: "/admin/produtos", rotulo: "Produtos" }} />
      <ProdutoAdminForm />
    </div>
  );
}
