import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCents, formatDataHora } from "@/lib/format";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { SeletivaAbertaToggle } from "@/components/SeletivaAbertaToggle";
import { seletivaEstaAberta } from "@/lib/loja";
import { agruparPorAtleta, contarPorStatus } from "@/lib/seletivaAtletas";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = {
  pendente: "Aguardando pagamento",
  pago: "Pago",
  recusado: "Recusado",
};

export default async function AdminSeletivaPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const filtroStatus = status && status !== "todos" ? status : undefined;

  const [todasInscricoes, aberta] = await Promise.all([
    prisma.inscricaoSeletiva.findMany({ orderBy: { criadoEm: "desc" } }),
    seletivaEstaAberta(),
  ]);

  const todosAtletas = agruparPorAtleta(todasInscricoes);
  const contagem = contarPorStatus(todosAtletas);
  const menores = todosAtletas.filter((a) => a.idade < 18);
  const arrecadadoCents = todasInscricoes
    .filter((i) => i.statusPagamento === "pago")
    .reduce((total, i) => total + i.valorCents, 0);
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
      valor: formatCents(arrecadadoCents),
      detalhe: `${todasInscricoes.filter((i) => i.statusPagamento === "pago").length} pagamentos`,
    },
  ];

  const atletas = (
    filtroStatus ? todosAtletas.filter((a) => a.status === filtroStatus) : todosAtletas
  ).sort((a, b) => b.tentativas[0].criadoEm.localeCompare(a.tentativas[0].criadoEm));

  const filtros = [
    { valor: "todos", label: "Todos", total: contagem.todos },
    { valor: "pago", label: "Pagos", total: contagem.pago },
    { valor: "pendente", label: "Aguardando", total: contagem.pendente },
    { valor: "recusado", label: "Recusados", total: contagem.recusado },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Inscrições - Seletiva
        </h1>
        <a
          href={`/api/admin/seletiva/export${filtroStatus ? `?status=${filtroStatus}` : ""}`}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
        >
          Exportar CSV
        </a>
      </div>

      <SeletivaAbertaToggle aberta={aberta} />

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

      <div className="mb-4 flex flex-wrap gap-2">
        {filtros.map((f) => (
          <Link
            key={f.valor}
            href={`/admin/seletiva?status=${f.valor}`}
            aria-current={(status ?? "todos") === f.valor ? "page" : undefined}
            className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${
              (status ?? "todos") === f.valor
                ? "border-forest-700 bg-forest-700 text-white"
                : "border-slate-300 text-slate-600 hover:border-forest-400"
            }`}
          >
            {f.label}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                (status ?? "todos") === f.valor
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {f.total}
            </span>
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="p-3">Nome</th>
              <th className="p-3">Contato</th>
              <th className="p-3">Nascimento</th>
              <th className="p-3">Altura/Peso</th>
              <th className="p-3">Cidade</th>
              <th className="p-3">Já conhece?</th>
              <th className="p-3">Pratica esporte</th>
              <th className="p-3">Indicação</th>
              <th className="p-3">Inscrito em</th>
              <th className="p-3">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {atletas.map(({ principal: i, tentativas, status: statusAtleta }) => (
              <tr key={i.id} className="border-b border-slate-100 align-top">
                <td className="p-3 font-medium">
                  {i.nomeCompleto}
                  {tentativas.length > 1 && (
                    <details className="mt-1 font-normal">
                      <summary className="cursor-pointer text-xs text-forest-700">
                        +{tentativas.length - 1}{" "}
                        {tentativas.length === 2 ? "tentativa" : "tentativas"}
                      </summary>
                      <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
                        {tentativas
                          .filter((t) => t.id !== i.id)
                          .map((t) => (
                            <li key={t.id}>
                              {formatDataHora(new Date(t.criadoEm))} ·{" "}
                              {STATUS_LABELS[t.statusPagamento] ?? t.statusPagamento}
                            </li>
                          ))}
                      </ul>
                    </details>
                  )}
                </td>
                <td className="p-3 text-slate-500">
                  {i.email}
                  <br />
                  {i.telefone}
                </td>
                <td className="p-3 text-slate-500">
                  {new Date(i.dataNascimento).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                </td>
                <td className="p-3 text-slate-500">
                  {i.alturaCm}cm / {i.pesoKg}kg
                </td>
                <td className="p-3 text-slate-500">{i.cidade}</td>
                <td className="p-3 text-slate-500">
                  {i.conheceFutebolAmericano ? "Sim" : "Não"}
                </td>
                <td className="p-3 text-slate-500">
                  {i.praticaEsporte ? (
                    <>
                      {i.qualEsporte || "Sim"}
                      {i.tempoPratica ? ` · ${i.tempoPratica}` : ""}
                    </>
                  ) : (
                    "Não"
                  )}
                </td>
                <td className="p-3 text-slate-500">
                  {i.indicadoPorAtleta ? i.nomeIndicacao || "Sim" : "Não"}
                </td>
                <td className="p-3 text-slate-500">{formatDataHora(new Date(i.criadoEm))}</td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2 py-1 text-xs ${
                      statusAtleta === "pago"
                        ? "bg-pitch-50 text-forest-700"
                        : statusAtleta === "recusado"
                          ? "bg-red-50 text-red-600"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {STATUS_LABELS[statusAtleta] ?? statusAtleta}
                  </span>
                  <p className="mt-1 text-xs text-slate-400">{formatCents(i.valorCents)}</p>
                </td>
                <td className="p-3 text-right">
                  {statusAtleta !== "pago" && (
                    <AdminDeleteButton
                      url={`/api/admin/seletiva/${i.id}`}
                      confirmMessage={`Excluir a inscrição de "${i.nomeCompleto}"? Essa inscrição ainda não está paga.`}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {atletas.length === 0 && (
          <p className="p-6 text-center text-slate-500">Nenhuma inscrição encontrada.</p>
        )}
      </div>
    </div>
  );
}
