import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDataHora } from "@/lib/format";
import { SECOES_ADMIN } from "@/lib/constants";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { exigirPagina } from "@/lib/sessao";
import { botaoPrimario, CabecalhoPagina, Selo, tituloSecao } from "@/components/AdminUi";

export const dynamic = "force-dynamic";

export default async function AdminUsuariosPage() {
  const session = await exigirPagina("usuarios");
  const [usuarios, acoes] = await Promise.all([
    prisma.adminUser.findMany({ orderBy: { criadoEm: "asc" } }),
    prisma.adminLog.findMany({ orderBy: { criadoEm: "desc" }, take: 50 }),
  ]);

  const labelsPorChave = Object.fromEntries(SECOES_ADMIN.map((s) => [s.chave, s.label]));

  return (
    <div>
      <CabecalhoPagina
        titulo="Usuários do painel"
        acoes={
          <Link
            href="/admin/usuarios/novo"
            className={botaoPrimario}
          >
            Novo usuário
          </Link>
        }
      />

      <ul className="divide-y divide-painel-linha overflow-hidden rounded-2xl border border-painel-linha bg-white">
        {usuarios.map((usuario) => (
          <li key={usuario.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:flex-nowrap">
            <div className="min-w-0 flex-1 basis-full sm:basis-0">
              <p className="font-medium text-painel-tinta">
                {usuario.nome}
                {session.sub === usuario.id && <span className="ml-2 text-xs font-normal text-painel-suave">(você)</span>}
              </p>
              <p className="truncate text-sm text-painel-suave">{usuario.email}</p>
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
                <dt className="inline text-painel-suave">Último acesso: </dt>
                <dd className="inline text-painel-tinta">
                  {usuario.ultimoAcessoEm ? formatDataHora(usuario.ultimoAcessoEm) : "ainda não registrado"}
                </dd>
              </div>
              <div>
                <dt className="inline text-painel-suave">Criado em: </dt>
                <dd className="inline text-painel-tinta">{formatDataHora(usuario.criadoEm)}</dd>
              </div>
            </dl>
            <div className="-ml-2 flex w-full shrink-0 items-center gap-1 sm:ml-0 sm:w-auto">
              <Link
                href={`/admin/usuarios/${usuario.id}`}
                className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-forest-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
              >
                Editar <span className="sr-only">{usuario.nome}</span>
              </Link>
              {session.sub !== usuario.id && (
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
        <h2 id="registro-acoes" className={`mb-1 ${tituloSecao}`}>
          Registro de ações
        </h2>
        <p className="mb-3 text-sm text-painel-suave">
          Quem excluiu, restaurou, abriu ou encerrou alguma coisa. Mostra as últimas 50 ações.
        </p>
        {acoes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-painel-controle bg-white p-6 text-center text-painel-suave">
            Nenhuma ação registrada ainda. O registro começa a partir desta versão do painel.
          </p>
        ) : (
          <ol className="divide-y divide-painel-linha rounded-2xl border border-painel-linha bg-white">
            {acoes.map((acao) => (
              <li key={acao.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-3 text-sm">
                <time dateTime={acao.criadoEm.toISOString()} className="w-36 shrink-0 tabular-nums text-painel-suave">
                  {formatDataHora(acao.criadoEm)}
                </time>
                <span className="font-medium text-painel-tinta">{acao.usuarioNome}</span>
                <span className="min-w-0 flex-1 text-slate-700">{acao.descricao}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
