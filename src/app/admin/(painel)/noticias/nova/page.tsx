import { NoticiaAdminForm } from "@/components/NoticiaAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export default async function NovaNoticiaPage() {
  await exigirPagina("noticias");
  return (
    <div>
      <CabecalhoPagina titulo="Nova notícia" voltar={{ href: "/admin/noticias", rotulo: "Notícias" }} />
      <NoticiaAdminForm />
    </div>
  );
}
