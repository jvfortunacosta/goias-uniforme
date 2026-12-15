import { NoticiaAdminForm } from "@/components/NoticiaAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";

export default function NovaNoticiaPage() {
  return (
    <div>
      <CabecalhoPagina titulo="Nova notícia" voltar={{ href: "/admin/noticias", rotulo: "Notícias" }} />
      <NoticiaAdminForm />
    </div>
  );
}
