import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { UsuarioAdminForm } from "@/components/UsuarioAdminForm";

export const dynamic = "force-dynamic";

export default async function EditarUsuarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const usuario = await prisma.adminUser.findUnique({ where: { id } });

  if (!usuario) notFound();

  return (
    <div>
      <h1 className="mb-6 font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
        Editar usuário
      </h1>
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
