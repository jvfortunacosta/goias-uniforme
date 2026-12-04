import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { Selo } from "@/components/ChipsFiltro";

export const dynamic = "force-dynamic";

const dataCurta = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

function situacao(n: { ativo: boolean; publicadoEm: Date }, agora: Date) {
  if (!n.ativo) return { selo: "Rascunho", tom: "neutro" as const, data: "-" };
  if (n.publicadoEm > agora) {
    return { selo: "Agendada", tom: "info" as const, data: `Agendada para ${dataCurta.format(n.publicadoEm)}` };
  }
  return { selo: "Publicada", tom: "sucesso" as const, data: dataCurta.format(n.publicadoEm) };
}

const linkAcao =
  "inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-forest-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";

export default async function AdminNoticiasPage() {
  const noticias = await prisma.noticia.findMany({ orderBy: { publicadoEm: "desc" } });
  const agora = new Date();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Notícias
        </h1>
        <Link
          href="/admin/noticias/nova"
          className="inline-flex min-h-11 items-center rounded-md bg-forest-700 px-4 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2"
        >
          Nova notícia
        </Link>
      </div>

      {noticias.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-ink">Nenhuma notícia cadastrada.</p>
          <Link href="/admin/noticias/nova" className={`${linkAcao} mt-2`}>
            Escrever a primeira notícia
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {noticias.map((noticia) => {
            const s = situacao(noticia, agora);
            return (
              <li key={noticia.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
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
                    className="flex h-16 w-24 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500"
                  >
                    Sem capa
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{noticia.titulo}</span>
                    <Selo tom={s.tom}>{s.selo}</Selo>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    <span className="sr-only">Publicação: </span>
                    {s.data}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1">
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
