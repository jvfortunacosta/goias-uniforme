import { UsuarioAdminForm } from "@/components/UsuarioAdminForm";

export default function NovoUsuarioPage() {
  return (
    <div>
      <h1 className="mb-6 font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
        Novo usuário
      </h1>
      <UsuarioAdminForm />
    </div>
  );
}
