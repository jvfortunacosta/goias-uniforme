import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDataHora } from "@/lib/format";
import { SECOES_ADMIN } from "@/lib/constants";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { Selo } from "@/components/ChipsFiltro";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminUsuariosPage() {
  const [usuarios, session, acoes] = await Promise.all([
    prisma.adminUser.findMany({ orderBy: { criadoEm: "asc" } }),
    getAdminSession(),
    prisma.adminLog.findMany({ orderBy: { criadoEm: "desc" }, take: 50 }),
  ]);

  const labelsPorChave = Object.fromEntries(SECOES_ADMIN.map((s) => [s.chave, s.label]));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Usuários do admin
        </h1>
        <Link
          href="/admin/usuarios/novo"
          className="inline-flex min-h-11 items-center rounded-md bg-forest-700 px-4 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2"
        >
          Novo usuário
        </Link>
      </div>

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {usuarios.map((usuario) => (
          <li key={usuario.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {usuario.nome}
                {session?.sub === usuario.id && <span className="ml-2 text-xs font-normal text-slate-600">(você)</span>}
              </p>
              <p className="truncate text-sm text-slate-600">{usuario.email}</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {usuario.isMaster ? (
                  <Selo tom="sucesso">Master (tudo)</Selo>
                ) : usuario.permissoes.length ? (
                  usuario.permissoes.map((p) => (
                    <Selo key={p} tom="neutro">
                      {labelsPorChave[p] ?? p}
                    </Selo>
                  ))
                ) : (
                  <Selo tom="alerta">Sem seções</Selo>
                )}
              </div>
            </div>
            <dl className="shrink-0 text-sm sm:text-right">
              <div>
                <dt className="inline text-slate-600">Último acesso: </dt>
                <dd className="inline text-ink">
                  {usuario.ultimoAcessoEm ? formatDataHora(usuario.ultimoAcessoEm) : "ainda não registrado"}
                </dd>
              </div>
              <div>
                <dt className="inline text-slate-600">Criado em: </dt>
                <dd className="inline text-ink">{formatDataHora(usuario.criadoEm)}</dd>
              </div>
            </dl>
            <div className="flex shrink-0 items-center gap-1">
              <Link
                href={`/admin/usuarios/${usuario.id}`}
                className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-forest-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
              >
                Editar <span className="sr-only">{usuario.nome}</span>
              </Link>
              {session?.sub !== usuario.id && (
                <AdminDeleteButton
                  url={`/api/admin/usuarios/${usuario.id}`}
                  confirmMessage={`Excluir o usuário "${usuario.nome}"?`}
                />
              )}
            </div>
          </li>
        ))}
      </ul>

      <section aria-labelledby="registro-acoes" className="mt-10">
        <h2 id="registro-acoes" className="mb-1 font-heading text-lg font-bold uppercase tracking-wide text-forest-700">
          Registro de ações
        </h2>
        <p className="mb-3 text-sm text-slate-600">
          Quem excluiu, restaurou, abriu ou encerrou alguma coisa. Mostra as últimas 50 ações.
        </p>
        {acoes.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">
            Nenhuma ação registrada ainda. O registro começa a partir desta versão do painel.
          </p>
        ) : (
          <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
            {acoes.map((acao) => (
              <li key={acao.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-3 text-sm">
                <time dateTime={acao.criadoEm.toISOString()} className="w-36 shrink-0 tabular-nums text-slate-600">
                  {formatDataHora(acao.criadoEm)}
                </time>
                <span className="font-medium text-ink">{acao.usuarioNome}</span>
                <span className="min-w-0 flex-1 text-slate-700">{acao.descricao}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
