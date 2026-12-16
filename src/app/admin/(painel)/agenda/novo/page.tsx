import { JogoAdminForm } from "@/components/JogoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export default async function NovoJogoPage() {
  await exigirPagina("agenda");
  return (
    <div>
      <CabecalhoPagina titulo="Novo jogo" voltar={{ href: "/admin/agenda", rotulo: "Agenda" }} />
      <JogoAdminForm />
    </div>
  );
}
