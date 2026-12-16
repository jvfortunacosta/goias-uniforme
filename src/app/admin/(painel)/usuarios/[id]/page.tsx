import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { UsuarioAdminForm } from "@/components/UsuarioAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function EditarUsuarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirPagina("usuarios");
  const { id } = await params;
  const usuario = await prisma.adminUser.findUnique({ where: { id } });

  if (!usuario) notFound();

  return (
    <div>
      <CabecalhoPagina titulo="Editar usuário" voltar={{ href: "/admin/usuarios", rotulo: "Usuários" }} />
      <UsuarioAdminForm
        usuarioInicial={{
          id: usuario.id,
          email: usuario.email,
          nome: usuario.nome,
          isMaster: usuario.isMaster,
          permissoes: usuario.permissoes,
        }}
      />
    </div>
  );
}
