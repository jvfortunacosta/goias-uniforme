import { CabecalhoPagina } from "@/components/AdminUi";
import { AtletaAdminForm } from "@/components/AtletaAdminForm";
import { opcoesDoFormulario } from "@/lib/atletaForm";
import { ATLETA_VAZIO } from "@/lib/atletaFormCampos";
import { getConfiguracaoMensalidade } from "@/lib/cobranca";
import { competenciaDoDia, hojeEmBrasilia, somarMeses, vencimentoDa } from "@/lib/mensalidades";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function NovoAtletaPage() {
  await exigirPagina("atletas");
  const hoje = hojeEmBrasilia();
  const atual = competenciaDoDia(hoje);
  const { diaVencimento } = await getConfiguracaoMensalidade();
  // Quem entra depois do vencimento começa no mês seguinte, pra não nascer devendo.
  const cobrarDesde = hoje > vencimentoDa(atual, diaVencimento) ? somarMeses(atual, 1) : atual;
  return (
    <div>
      <CabecalhoPagina titulo="Cadastrar atleta" voltar={{ href: "/admin/atletas", rotulo: "Atletas" }}>
        Só nome e categoria são obrigatórios agora.
      </CabecalhoPagina>
      <AtletaAdminForm
        inicial={{ ...ATLETA_VAZIO, cobrarDesde }}
        {...await opcoesDoFormulario(hoje)}
        hoje={hoje}
      />
    </div>
  );
}
