import { UsuarioAdminForm } from "@/components/UsuarioAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export default async function NovoUsuarioPage() {
  await exigirPagina("usuarios");
  return (
    <div>
      <CabecalhoPagina titulo="Novo usuário" voltar={{ href: "/admin/usuarios", rotulo: "Usuários" }} />
      <UsuarioAdminForm />
    </div>
  );
}
