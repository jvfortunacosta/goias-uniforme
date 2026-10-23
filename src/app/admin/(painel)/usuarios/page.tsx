import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDataHora } from "@/lib/format";
import { SECOES_ADMIN } from "@/lib/constants";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminUsuariosPage() {
  const [usuarios, session] = await Promise.all([
    prisma.adminUser.findMany({ orderBy: { criadoEm: "asc" } }),
    getAdminSession(),
  ]);

  const labelsPorChave = Object.fromEntries(SECOES_ADMIN.map((s) => [s.chave, s.label]));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Usuários do admin
        </h1>
        <Link
          href="/admin/usuarios/novo"
          className="rounded-md bg-forest-700 px-4 py-2 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800"
        >
          Novo usuário
        </Link>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="p-3">Nome</th>
              <th className="p-3">E-mail</th>
              <th className="p-3">Acesso</th>
              <th className="p-3">Criado em</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((usuario) => (
              <tr key={usuario.id} className="border-b border-slate-100">
                <td className="p-3 font-medium">{usuario.nome}</td>
                <td className="p-3 text-slate-500">{usuario.email}</td>
                <td className="p-3">
                  {usuario.isMaster ? (
                    <span className="rounded-full bg-pitch-50 px-2 py-1 text-xs text-forest-700">
                      Master (tudo)
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {usuario.permissoes.map((p) => (
                        <span
                          key={p}
                          className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600"
                        >
                          {labelsPorChave[p] ?? p}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="p-3 text-slate-500">{formatDataHora(usuario.criadoEm)}</td>
                <td className="p-3 text-right">
                  <div className="flex justify-end gap-4">
                    <Link
                      href={`/admin/usuarios/${usuario.id}`}
                      className="text-sm font-medium text-forest-700 hover:underline"
                    >
                      Editar
                    </Link>
                    {session?.sub !== usuario.id && (
                      <AdminDeleteButton
                        url={`/api/admin/usuarios/${usuario.id}`}
                        confirmMessage={`Excluir o usuário "${usuario.nome}"?`}
                      />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
