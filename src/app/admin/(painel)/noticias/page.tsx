import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { botaoPrimario, CabecalhoPagina, Selo } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const dataCurta = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

function situacao(n: { ativo: boolean; publicadoEm: Date }, agora: Date) {
  if (!n.ativo) return { selo: "Rascunho", tom: "neutro" as const, data: "Ainda não publicada" };
  if (n.publicadoEm > agora) {
    return { selo: "Agendada", tom: "info" as const, data: `Agendada para ${dataCurta.format(n.publicadoEm)}` };
  }
  return { selo: "Publicada", tom: "sucesso" as const, data: dataCurta.format(n.publicadoEm) };
}

const linkAcao =
  "inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-forest-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";

export default async function AdminNoticiasPage() {
  await exigirPagina("noticias");
  const noticias = await prisma.noticia.findMany({ orderBy: { publicadoEm: "desc" } });
  const agora = new Date();

  return (
    <div>
      <CabecalhoPagina
        titulo="Notícias"
        acoes={
          <Link
            href="/admin/noticias/nova"
            className={botaoPrimario}
          >
            Nova notícia
          </Link>
        }
      />

      {noticias.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-painel-controle bg-white p-8 text-center">
          <p className="font-medium text-painel-tinta">Nenhuma notícia cadastrada.</p>
          <Link href="/admin/noticias/nova" className={`${linkAcao} mt-2`}>
            Escrever a primeira notícia
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-painel-linha overflow-hidden rounded-2xl border border-painel-linha bg-white">
          {noticias.map((noticia) => {
            const s = situacao(noticia, agora);
            return (
              <li key={noticia.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 sm:flex-nowrap">
                {noticia.imagemUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={noticia.imagemUrl}
                    alt=""
                    width={96}
                    height={64}
                    loading="lazy"
                    className="h-16 w-24 shrink-0 rounded-md border border-slate-200 bg-slate-50 object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-16 w-24 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs text-painel-suave"
                  >
                    Sem capa
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-painel-tinta">{noticia.titulo}</span>
                    <Selo tom={s.tom}>{s.selo}</Selo>
                  </div>
                  <p className="mt-0.5 text-sm text-painel-suave">
                    <span className="sr-only">Publicação: </span>
                    {s.data}
                  </p>
                </div>
                <div className="-ml-2 flex w-full shrink-0 flex-wrap items-center gap-1 sm:ml-0 sm:w-auto">
                  {s.selo === "Publicada" && (
                    <a href={`/noticias/${noticia.id}`} target="_blank" rel="noopener noreferrer" className={linkAcao}>
                      Ver no site
                    </a>
                  )}
                  <Link href={`/admin/noticias/${noticia.id}`} className={linkAcao}>
                    Editar <span className="sr-only">{noticia.titulo}</span>
                  </Link>
                  <AdminDeleteButton
                    url={`/api/admin/noticias/${noticia.id}`}
                    confirmMessage={`Excluir a notícia "${noticia.titulo}"?`}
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
