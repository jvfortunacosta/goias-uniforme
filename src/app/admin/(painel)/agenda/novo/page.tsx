import { JogoAdminForm } from "@/components/JogoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { hojeEmBrasilia } from "@/lib/mensalidades";
import { exigirPagina } from "@/lib/sessao";
import { temporadasDaAgenda } from "@/lib/temporadas";

export default async function NovoJogoPage() {
  await exigirPagina("agenda");
  const hoje = hojeEmBrasilia();
  return (
    <div>
      <CabecalhoPagina titulo="Novo jogo" voltar={{ href: "/admin/agenda", rotulo: "Agenda" }} />
      <JogoAdminForm temporadas={temporadasDaAgenda(hoje)} temporadaAtual={hoje.slice(0, 4)} />
    </div>
  );
}
