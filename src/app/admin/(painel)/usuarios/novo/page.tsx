import { UsuarioAdminForm } from "@/components/UsuarioAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";

export default function NovoUsuarioPage() {
  return (
    <div>
      <CabecalhoPagina titulo="Novo usuário" voltar={{ href: "/admin/usuarios", rotulo: "Usuários" }} />
      <UsuarioAdminForm />
    </div>
  );
}
