"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GRUPOS_SECOES_ADMIN, SECOES_ADMIN } from "@/lib/constants";
import { gerarSenhaAleatoria, MENSAGEM_SENHA_CURTA, SENHA_MINIMA } from "@/lib/senha";

export type UsuarioFormData = {
  id?: string;
  email: string;
  nome: string;
  isMaster: boolean;
  permissoes: string[];
};

const VAZIO: UsuarioFormData = { email: "", nome: "", isMaster: false, permissoes: [] };

export function UsuarioAdminForm({ usuarioInicial }: { usuarioInicial?: UsuarioFormData }) {
  const router = useRouter();
  const editando = Boolean(usuarioInicial?.id);

  const [form, setForm] = useState<UsuarioFormData>(usuarioInicial ?? VAZIO);
  const [senha, setSenha] = useState("");
  const [senhaGerada, setSenhaGerada] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function togglePermissao(chave: string) {
    setForm((f) => ({
      ...f,
      permissoes: f.permissoes.includes(chave)
        ? f.permissoes.filter((p) => p !== chave)
        : [...f.permissoes, chave],
    }));
  }

  function gerarSenha() {
    const gerada = gerarSenhaAleatoria();
    setSenha(gerada);
    setSenhaGerada(gerada);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!form.email.trim() || !form.nome.trim()) {
      setErro("Preencha e-mail e nome.");
      return;
    }
    if ((!editando || senha) && senha.length < SENHA_MINIMA) {
      setErro(MENSAGEM_SENHA_CURTA);
      return;
    }
    if (!form.isMaster && form.permissoes.length === 0) {
      setErro("Selecione pelo menos uma seção, ou marque como master.");
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch(
        editando ? `/api/admin/usuarios/${usuarioInicial!.id}` : "/api/admin/usuarios",
        {
          method: editando ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, senha: senha || undefined }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível salvar o usuário.");
        setEnviando(false);
        return;
      }
      router.push("/admin/usuarios");
      router.refresh();
    } catch {
      setErro("Falha de conexão. Tente novamente.");
      setEnviando(false);
    }
  }

  const campo =
    "min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20";
  const rotulo = Object.fromEntries(SECOES_ADMIN.map((s) => [s.chave, s.label]));

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
      <div>
        <label htmlFor="usuario-nome" className="mb-1 block text-sm font-medium">Nome</label>
        <input
          id="usuario-nome"
          autoComplete="off"
          className={campo}
          value={form.nome}
          onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
        />
      </div>

      <div>
        <label htmlFor="usuario-email" className="mb-1 block text-sm font-medium">E-mail</label>
        <input
          id="usuario-email"
          type="email"
          autoComplete="off"
          className={campo}
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
        />
      </div>

      <div>
        <label htmlFor="usuario-senha" className="mb-1 block text-sm font-medium">
          {editando ? "Nova senha (opcional)" : "Senha"}
        </label>
        <div className="flex gap-2">
          <input
            id="usuario-senha"
            type="text"
            autoComplete="new-password"
            className={campo}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder={editando ? "Deixe em branco pra manter a atual" : ""}
            aria-describedby={senhaGerada ? "usuario-senha-aviso" : undefined}
          />
          <button
            type="button"
            onClick={gerarSenha}
            className="min-h-11 shrink-0 rounded-md border border-slate-300 bg-white px-3 text-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
          >
            Gerar
          </button>
        </div>
        {senhaGerada && (
          <p id="usuario-senha-aviso" role="status" className="mt-1 text-xs text-forest-700">
            Anote essa senha agora, ela não aparece de novo depois de salvar.
          </p>
        )}
      </div>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-forest-700"
          checked={form.isMaster}
          onChange={(e) => setForm((f) => ({ ...f, isMaster: e.target.checked }))}
        />
        Usuário master (acessa e gerencia tudo, inclusive outros usuários)
      </label>

      {!form.isMaster && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Seções que esse usuário pode ver</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {GRUPOS_SECOES_ADMIN.map((grupo) => (
              <fieldset key={grupo.titulo} className="rounded-lg border border-slate-200 bg-white p-3">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-forest-700">
                  {grupo.titulo}
                </legend>
                {grupo.chaves.map((chave) => (
                  <label key={chave} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0 accent-forest-700"
                      checked={form.permissoes.includes(chave)}
                      onChange={() => togglePermissao(chave)}
                    />
                    {rotulo[chave]}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </fieldset>
      )}

      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={enviando}
          aria-busy={enviando}
          className="min-h-11 rounded-md bg-forest-700 px-5 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Criar usuário"}
        </button>
        <Link
          href="/admin/usuarios"
          className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-5 text-sm font-medium text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
