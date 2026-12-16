import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDataHora } from "@/lib/format";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { botaoPrimario, CabecalhoPagina, Selo } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function AdminAgendaPage() {
  await exigirPagina("agenda");
  const jogos = await prisma.jogo.findMany({ orderBy: { dataHora: "desc" } });
  const agora = new Date();

  return (
    <div>
      <CabecalhoPagina
        titulo="Agenda"
        acoes={
          jogos.length > 0 && (
            <Link href="/admin/agenda/novo" className={botaoPrimario}>
              Novo jogo
            </Link>
          )
        }
      />

      {jogos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-painel-controle bg-white p-10 text-center">
          <p className="font-semibold">Nenhum jogo na agenda</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-painel-suave">
            Os jogos cadastrados aparecem na página Agenda do site e no próximo jogo da home.
          </p>
          <Link href="/admin/agenda/novo" className={`${botaoPrimario} mt-5`}>
            Cadastrar o primeiro jogo
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-painel-linha overflow-hidden rounded-2xl border border-painel-linha bg-white">
          {jogos.map((jogo) => {
            const temPlacar = jogo.golsPro !== null && jogo.golsContra !== null;
            const passou = jogo.dataHora < agora;
            return (
              <li key={jogo.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-painel-tinta">
                      Goiás F.A. {jogo.mandante ? "x" : "@"} {jogo.adversario}
                    </span>
                    {temPlacar && (
                      <span className="rounded-md bg-forest-800 px-2 py-0.5 text-sm font-bold tabular-nums text-chalk">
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
                  <p className="mt-0.5 text-sm text-painel-suave">
                    {formatDataHora(jogo.dataHora)} · {jogo.local} · Temporada {jogo.temporada}
                  </p>
                </div>
                <div className="-ml-2 flex w-full shrink-0 items-center gap-1 sm:ml-0 sm:w-auto">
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
