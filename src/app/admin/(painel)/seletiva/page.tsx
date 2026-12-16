import { prisma } from "@/lib/prisma";
import { formatCents } from "@/lib/format";
import { botaoSecundario, CabecalhoPagina, FaixaResumo, Selo } from "@/components/AdminUi";
import { BotaoConfigurar } from "@/components/BotaoConfigurar";
import { Icone } from "@/components/Icone";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import { SeletivaAdminLista } from "@/components/SeletivaAdminLista";
import { getConfiguracaoLoja, seletivaAbertaAgora } from "@/lib/loja";
import { agruparPorAtleta, contarPorStatus, SEM_PAGAMENTO_BRUTO } from "@/lib/seletivaAtletas";
import { EDICAO_ATUAL, EDICOES_SELETIVA, edicaoPorId, filtroDaEdicao } from "@/lib/seletivaEvento";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function AdminSeletivaPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; ordem?: string; edicao?: string }>;
}) {
  await exigirPagina("seletiva");
  const { status, q, ordem, edicao: edicaoParam } = await searchParams;
  // Cada seletiva tem a sua lista; as anteriores continuam consultáveis.
  const edicao = edicaoPorId(edicaoParam);
  const ehAtual = edicao.id === EDICAO_ATUAL.id;

  const [todasInscricoes, config] = await Promise.all([
    prisma.inscricaoSeletiva.findMany({
      where: filtroDaEdicao(edicao),
      orderBy: { criadoEm: "desc" },
      omit: SEM_PAGAMENTO_BRUTO,
    }),
    getConfiguracaoLoja(),
  ]);

  const ativas = todasInscricoes.filter((i) => !i.excluidoEm);
  const atletas = agruparPorAtleta(ativas);
  const excluidos = agruparPorAtleta(todasInscricoes.filter((i) => i.excluidoEm));
  const contagem = contarPorStatus(atletas);
  const menores = atletas.filter((a) => a.idade < 18);
  const pagamentos = ativas.filter((i) => i.statusPagamento === "pago");
  const aberta = ehAtual && seletivaAbertaAgora(config);

  return (
    <div>
      <CabecalhoPagina
        titulo={`Seletiva de ${edicao.rotulo.toLowerCase()}`}
        acoes={
          <>
            {EDICOES_SELETIVA.length > 1 && (
              <MenuSuspenso
                rotulo="Edição da seletiva"
                classeGatilho={botaoSecundario}
                abrirPara="direita-no-celular"
                itens={[...EDICOES_SELETIVA].reverse().map((e) => ({
                  rotulo: e.id === EDICAO_ATUAL.id ? `${e.rotulo} (atual)` : e.rotulo,
                  href: e.id === EDICAO_ATUAL.id ? "/admin/seletiva" : `/admin/seletiva?edicao=${e.id}`,
                  atual: e.id === edicao.id,
                }))}
              >
                Trocar edição
                <Icone nome="abaixo" className="h-[18px] w-[18px]" />
              </MenuSuspenso>
            )}
            <a href={`/api/admin/seletiva/export?edicao=${edicao.id}`} className={botaoSecundario}>
              Exportar
            </a>
            {ehAtual && (
              <BotaoConfigurar
                titulo="Configurar a seletiva"
                tipo="seletiva"
                aberta={config.seletivaAberta}
                dataLimite={config.seletivaDataLimite?.toISOString() ?? null}
                mensagem={config.seletivaMensagemEncerramento}
              />
            )}
          </>
        }
      >
        <Selo tom={aberta ? "sucesso" : "neutro"}>{aberta ? "Inscrições abertas" : "Inscrições encerradas"}</Selo>
        <span>
          {edicao.data}, {edicao.local}
        </span>
      </CabecalhoPagina>

      <FaixaResumo
        itens={[
          { rotulo: "Confirmados", valor: contagem.pago },
          { rotulo: "Aguardando pagamento", valor: contagem.pendente },
          {
            rotulo: "Menores de idade",
            valor: menores.length,
            detalhe: `${menores.filter((a) => a.idade < 16).length} com menos de 16`,
          },
          {
            rotulo: "Arrecadado",
            valor: formatCents(pagamentos.reduce((total, i) => total + i.valorCents, 0)),
          },
        ]}
      />

      <SeletivaAdminLista
        key={edicao.id}
        atletas={atletas}
        excluidos={excluidos}
        statusInicial={status ?? "todos"}
        buscaInicial={q ?? ""}
        ordemInicial={ordem ?? "recentes"}
      />
    </div>
  );
}
