import { prisma } from "@/lib/prisma";
import { formatCents } from "@/lib/format";
import { JanelaAberturaControle } from "@/components/JanelaAberturaControle";
import { SeletivaAdminLista } from "@/components/SeletivaAdminLista";
import { getConfiguracaoLoja } from "@/lib/loja";
import { agruparPorAtleta, contarPorStatus } from "@/lib/seletivaAtletas";
import { EDICAO_ATUAL, EDICOES_SELETIVA, edicaoPorId, filtroDaEdicao } from "@/lib/seletivaEvento";

export const dynamic = "force-dynamic";

export default async function AdminSeletivaPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; ordem?: string; edicao?: string }>;
}) {
  const { status, q, ordem, edicao: edicaoParam } = await searchParams;
  // Cada seletiva tem a sua lista; as anteriores continuam consultáveis.
  const edicao = edicaoPorId(edicaoParam);

  const [todasInscricoes, config] = await Promise.all([
    prisma.inscricaoSeletiva.findMany({ where: filtroDaEdicao(edicao), orderBy: { criadoEm: "desc" } }),
    getConfiguracaoLoja(),
  ]);

  const ativas = todasInscricoes.filter((i) => !i.excluidoEm);
  const atletas = agruparPorAtleta(ativas);
  const excluidos = agruparPorAtleta(todasInscricoes.filter((i) => i.excluidoEm));
  const contagem = contarPorStatus(atletas);
  const menores = atletas.filter((a) => a.idade < 18);
  const pagamentos = ativas.filter((i) => i.statusPagamento === "pago");
  const indicadores = [
    { rotulo: "Atletas confirmados", valor: String(contagem.pago), detalhe: "pagamento aprovado" },
    { rotulo: "Pendentes reais", valor: String(contagem.pendente), detalhe: "sem nenhum pagamento" },
    {
      rotulo: "Menores de idade",
      valor: String(menores.length),
      detalhe: `${menores.filter((a) => a.idade < 16).length} com menos de 16 anos`,
    },
    {
      rotulo: "Total arrecadado",
      valor: formatCents(pagamentos.reduce((total, i) => total + i.valorCents, 0)),
      detalhe: `${pagamentos.length} pagamentos`,
    },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
            Inscrições - Seletiva
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {edicao.data} · {edicao.local}
          </p>
        </div>
        <a
          href={`/api/admin/seletiva/export?edicao=${edicao.id}`}
          className="inline-flex min-h-11 items-center rounded-md border border-slate-300 px-4 text-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          Exportar CSV
        </a>
      </div>

      {EDICOES_SELETIVA.length > 1 && (
        <nav aria-label="Edição da seletiva" className="mb-6 flex flex-wrap gap-2">
          {[...EDICOES_SELETIVA].reverse().map((e) => {
            const atual = e.id === edicao.id;
            return (
              <a
                key={e.id}
                href={e.id === EDICAO_ATUAL.id ? "/admin/seletiva" : `/admin/seletiva?edicao=${e.id}`}
                aria-current={atual ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
                  atual
                    ? "border-forest-700 bg-forest-700 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {e.rotulo}
                {e.id === EDICAO_ATUAL.id ? " (atual)" : ""}
              </a>
            );
          })}
        </nav>
      )}

      <JanelaAberturaControle
        tipo="seletiva"
        aberta={config.seletivaAberta}
        dataLimite={config.seletivaDataLimite?.toISOString() ?? null}
        mensagem={config.seletivaMensagemEncerramento}
      />

      <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {indicadores.map((ind) => (
          <div key={ind.rotulo} className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-medium text-slate-500">{ind.rotulo}</dt>
            <dd className="mt-1 font-display text-2xl tabular-nums text-forest-700 sm:text-3xl">
              {ind.valor}
            </dd>
            <dd className="mt-0.5 text-xs text-slate-500">{ind.detalhe}</dd>
          </div>
        ))}
      </dl>

      <SeletivaAdminLista
        atletas={atletas}
        excluidos={excluidos}
        statusInicial={status ?? "todos"}
        buscaInicial={q ?? ""}
        ordemInicial={ordem ?? "recentes"}
      />
    </div>
  );
}
