import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDataHora } from "@/lib/format";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { Selo } from "@/components/ChipsFiltro";

export const dynamic = "force-dynamic";

const botaoPrimario =
  "inline-flex min-h-11 items-center rounded-md bg-forest-700 px-4 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2";

export default async function AdminAgendaPage() {
  const jogos = await prisma.jogo.findMany({ orderBy: { dataHora: "desc" } });
  const agora = new Date();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Agenda
        </h1>
        {jogos.length > 0 && (
          <Link href="/admin/agenda/novo" className={botaoPrimario}>
            Novo jogo
          </Link>
        )}
      </div>

      {jogos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-heading text-lg font-bold text-forest-800">Nenhum jogo na agenda</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">
            Os jogos cadastrados aparecem na página Agenda do site e no próximo jogo da home.
          </p>
          <Link href="/admin/agenda/novo" className={`${botaoPrimario} mt-5`}>
            Cadastrar o primeiro jogo
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {jogos.map((jogo) => {
            const temPlacar = jogo.golsPro !== null && jogo.golsContra !== null;
            const passou = jogo.dataHora < agora;
            return (
              <li key={jogo.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">
                      Goiás F.A. {jogo.mandante ? "x" : "@"} {jogo.adversario}
                    </span>
                    {temPlacar && (
                      <span className="rounded-md bg-forest-800 px-2 py-0.5 font-display text-sm tabular-nums text-chalk">
                        {jogo.golsPro} - {jogo.golsContra}
                      </span>
                    )}
                    {!jogo.ativo ? (
                      <Selo tom="neutro">Oculto</Selo>
                    ) : passou ? (
                      <Selo tom="neutro">{temPlacar ? "Encerrado" : "Sem placar"}</Selo>
                    ) : (
                      <Selo tom="sucesso">Próximo</Selo>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {formatDataHora(jogo.dataHora)} · {jogo.local} · Temporada {jogo.temporada}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    href={`/admin/agenda/${jogo.id}`}
                    className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-forest-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                  >
                    Editar <span className="sr-only">jogo contra {jogo.adversario}</span>
                  </Link>
                  <AdminDeleteButton
                    url={`/api/admin/jogos/${jogo.id}`}
                    confirmMessage={`Excluir o jogo contra "${jogo.adversario}"?`}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
