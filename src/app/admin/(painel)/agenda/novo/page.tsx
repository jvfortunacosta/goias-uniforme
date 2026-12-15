import { JogoAdminForm } from "@/components/JogoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";

export default function NovoJogoPage() {
  return (
    <div>
      <CabecalhoPagina titulo="Novo jogo" voltar={{ href: "/admin/agenda", rotulo: "Agenda" }} />
      <JogoAdminForm />
    </div>
  );
}
