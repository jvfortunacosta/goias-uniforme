import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/components/AdminUi";
import { AtletaAdminForm } from "@/components/AtletaAdminForm";
import { AtletaSituacao } from "@/components/AtletaSituacao";
import { ehIdDeTeste } from "@/lib/asaas";
import { opcoesDoFormulario } from "@/lib/atletaForm";
import { formatarCpf, formatarTelefone } from "@/lib/contato";
import { textoDeCentavos } from "@/lib/format";
import { hojeEmBrasilia, paraDia } from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function EditarAtletaPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirPagina("atletas");
  const { id } = await params;
  const a = await prisma.atleta.findUnique({
    where: { id },
    include: { mensalidades: { where: { status: "paga" }, select: { asaasCobrancaId: true } } },
  });
  if (!a) notFound();
  const hoje = hojeEmBrasilia();
  const cpf = (v: string | null) => (v ? formatarCpf(v) : "");
  const telefone = (v: string | null) => (v ? formatarTelefone(v) : "");

  return (
    <div>
      <CabecalhoPagina titulo="Editar cadastro" voltar={{ href: `/admin/atletas/${id}`, rotulo: a.nome }} />
      <AtletaAdminForm
        id={id}
        inicial={{
          nome: a.nome,
          cpf: cpf(a.cpf),
          email: a.email ?? "",
          telefone: telefone(a.telefone),
          dataNascimento: a.dataNascimento ? paraDia(a.dataNascimento) : "",
          responsavelNome: a.responsavelNome ?? "",
          responsavelCpf: cpf(a.responsavelCpf),
          responsavelEmail: a.responsavelEmail ?? "",
          responsavelTelefone: telefone(a.responsavelTelefone),
          planoId: a.planoId,
          valorEspecial: a.valorEspecialCents === null ? "" : textoDeCentavos(a.valorEspecialCents),
          cobrarDesde: a.cobrarDesde,
          observacoes: a.observacoes ?? "",
          posicao: a.posicao,
        }}
        marcacoes={{ modalidades: a.modalidades, unidades: a.unidades, aceitaWhatsapp: a.aceitaWhatsapp }}
        {...await opcoesDoFormulario(hoje, a.cobrarDesde)}
        hoje={hoje}
      />
      <AtletaSituacao
        id={id}
        nome={a.nome}
        ativo={a.ativo}
        temPagamento={a.mensalidades.some((m) => !ehIdDeTeste(m.asaasCobrancaId))}
      />
    </div>
  );
}
