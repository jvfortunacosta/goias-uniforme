"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SECOES_ADMIN } from "@/lib/constants";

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
    const gerada = Math.random().toString(36).slice(-10) + Math.ceil(Math.random() * 9);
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
    if (!editando && senha.length < 6) {
      setErro("A senha precisa ter pelo menos 6 caracteres.");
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

  return (
    <form onSubmit={handleSubmit} className="max-w-lg space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium">Nome</label>
        <input
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-forest-500 focus:outline-none"
          value={form.nome}
          onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">E-mail</label>
        <input
          type="email"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-forest-500 focus:outline-none"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">
          {editando ? "Nova senha (opcional)" : "Senha"}
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-forest-500 focus:outline-none"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder={editando ? "Deixe em branco pra manter a atual" : ""}
          />
          <button
            type="button"
            onClick={gerarSenha}
            className="shrink-0 rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
          >
            Gerar
          </button>
        </div>
        {senhaGerada && (
          <p className="mt-1 text-xs text-forest-700">
            Anote essa senha agora, ela não aparece de novo depois de salvar.
          </p>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.isMaster}
          onChange={(e) => setForm((f) => ({ ...f, isMaster: e.target.checked }))}
        />
        Usuário master (acessa e gerencia tudo, inclusive outros usuários)
      </label>

      {!form.isMaster && (
        <div>
          <label className="mb-1 block text-sm font-medium">Seções que esse usuário pode ver</label>
          <div className="flex flex-wrap gap-2">
            {SECOES_ADMIN.map((s) => (
              <button
                type="button"
                key={s.chave}
                onClick={() => togglePermissao(s.chave)}
                className={`rounded-md border px-3 py-1.5 text-sm ${
                  form.permissoes.includes(s.chave)
                    ? "border-forest-700 bg-forest-700 text-white"
                    : "border-slate-300 hover:border-forest-400"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {erro && <p className="text-sm text-red-600">{erro}</p>}

      <button
        type="submit"
        disabled={enviando}
        className="rounded-md bg-forest-700 px-5 py-2.5 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 disabled:opacity-50"
      >
        {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Criar usuário"}
      </button>
    </form>
  );
}
