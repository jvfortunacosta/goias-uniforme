import { ProdutoAdminForm } from "@/components/ProdutoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";

export default function NovoProdutoPage() {
  return (
    <div>
      <CabecalhoPagina titulo="Novo produto" voltar={{ href: "/admin/produtos", rotulo: "Produtos" }} />
      <ProdutoAdminForm />
    </div>
  );
}
