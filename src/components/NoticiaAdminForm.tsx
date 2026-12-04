"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageUploadField } from "@/components/ImageUploadField";
import { TextoFormatado } from "@/components/TextoFormatado";

export type NoticiaFormData = {
  id?: string;
  titulo: string;
  resumo: string;
  conteudo: string;
  imagemUrl: string | null;
  ativo: boolean;
  publicadoEm: string;
};

// Data de hoje no horário de Brasília (toISOString daria o dia seguinte à noite).
function hojeISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

const VAZIO: NoticiaFormData = {
  titulo: "",
  resumo: "",
  conteudo: "",
  imagemUrl: "",
  ativo: false,
  publicadoEm: hojeISO(),
};

export function NoticiaAdminForm({ noticiaInicial }: { noticiaInicial?: NoticiaFormData }) {
  const router = useRouter();
  const editando = Boolean(noticiaInicial?.id);

  const [form, setForm] = useState<NoticiaFormData>(
    noticiaInicial
      ? { ...noticiaInicial, publicadoEm: noticiaInicial.publicadoEm.slice(0, 10) }
      : VAZIO
  );
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [visualizar, setVisualizar] = useState(false);
  const conteudoRef = useRef<HTMLTextAreaElement>(null);

  // Envolve o trecho selecionado com a marcação e devolve o foco pro texto.
  function formatar(tipo: "negrito" | "link") {
    const el = conteudoRef.current;
    if (!el) return;
    const { selectionStart: ini, selectionEnd: fim, value } = el;
    const selecionado = value.slice(ini, fim);
    let novo: string;
    let selecao: [number, number];
    if (tipo === "negrito") {
      const texto = selecionado || "texto em negrito";
      novo = `${value.slice(0, ini)}**${texto}**${value.slice(fim)}`;
      selecao = [ini + 2, ini + 2 + texto.length];
    } else {
      const texto = selecionado || "texto do link";
      novo = `${value.slice(0, ini)}[${texto}](https://)${value.slice(fim)}`;
      const inicioUrl = ini + texto.length + 3;
      selecao = [inicioUrl, inicioUrl + "https://".length];
    }
    setForm((f) => ({ ...f, conteudo: novo }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(...selecao);
    });
  }

  const publicadaNoSite = editando && noticiaInicial!.ativo && noticiaInicial!.publicadoEm.slice(0, 10) <= hojeISO();
  const agendada = form.ativo && form.publicadoEm > hojeISO();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!form.titulo.trim() || !form.resumo.trim() || !form.conteudo.trim()) {
      setErro("Preencha título, resumo e conteúdo.");
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch(
        editando ? `/api/admin/noticias/${noticiaInicial!.id}` : "/api/admin/noticias",
        {
          method: editando ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível salvar a notícia.");
        setEnviando(false);
        return;
      }
      router.push("/admin/noticias");
      router.refresh();
    } catch {
      setErro("Falha de conexão. Tente novamente.");
      setEnviando(false);
    }
  }

  const campo =
    "min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20";
  const botaoFerramenta =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm text-ink hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:opacity-40";

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
      {publicadaNoSite && (
        <a
          href={`/noticias/${noticiaInicial!.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          Ver no site <span aria-hidden="true">↗</span>
        </a>
      )}

      <div>
        <label htmlFor="noticia-titulo" className="mb-1 block text-sm font-medium">Título</label>
        <input
          id="noticia-titulo"
          className={campo}
          value={form.titulo}
          onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
        />
      </div>

      <div>
        <label htmlFor="noticia-resumo" className="mb-1 block text-sm font-medium">Resumo</label>
        <textarea
          id="noticia-resumo"
          className={campo}
          rows={2}
          value={form.resumo}
          onChange={(e) => setForm((f) => ({ ...f, resumo: e.target.value }))}
          aria-describedby="noticia-resumo-ajuda"
        />
        <p id="noticia-resumo-ajuda" className="mt-1 text-xs text-slate-600">Aparece no card da home.</p>
      </div>

      <div>
        <label htmlFor="noticia-conteudo" className="mb-1 block text-sm font-medium">Conteúdo</label>
        <div className="overflow-hidden rounded-md border border-slate-400 bg-white focus-within:border-forest-500 focus-within:ring-2 focus-within:ring-forest-500/20">
          <div role="toolbar" aria-label="Formatação do conteúdo" aria-controls="noticia-conteudo" className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-1">
            <button type="button" onClick={() => formatar("negrito")} disabled={visualizar} aria-label="Negrito" title="Negrito (Ctrl/Cmd + B)" className={`${botaoFerramenta} font-bold`}>
              B
            </button>
            <button type="button" onClick={() => formatar("link")} disabled={visualizar} aria-label="Inserir link" title="Inserir link" className={botaoFerramenta}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
                <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setVisualizar((v) => !v)}
              aria-pressed={visualizar}
              className={`${botaoFerramenta} ml-auto ${visualizar ? "bg-forest-50 font-medium text-forest-800" : ""}`}
            >
              {visualizar ? "Voltar a editar" : "Visualizar"}
            </button>
          </div>
          {visualizar ? (
            <div className="min-h-[12rem] px-3 py-2 text-sm leading-relaxed text-slate-800" aria-live="polite">
              {form.conteudo.trim() ? <TextoFormatado texto={form.conteudo} /> : <p className="text-slate-600">Nada escrito ainda.</p>}
            </div>
          ) : (
            <textarea
              id="noticia-conteudo"
              ref={conteudoRef}
              className="block min-h-[12rem] w-full resize-y px-3 py-2 text-sm focus:outline-none"
              rows={10}
              value={form.conteudo}
              onChange={(e) => setForm((f) => ({ ...f, conteudo: e.target.value }))}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
                  e.preventDefault();
                  formatar("negrito");
                }
              }}
              aria-describedby="noticia-conteudo-ajuda"
            />
          )}
        </div>
        <p id="noticia-conteudo-ajuda" className="mt-1 text-xs text-slate-600">
          Linha em branco separa parágrafos. Selecione um trecho e use os botões pra negrito ou link.
        </p>
      </div>

      <div>
        <label htmlFor="noticia-data" className="mb-1 block text-sm font-medium">Data de publicação</label>
        <input
          id="noticia-data"
          type="date"
          className={campo}
          value={form.publicadoEm}
          onChange={(e) => setForm((f) => ({ ...f, publicadoEm: e.target.value }))}
          aria-describedby="noticia-data-ajuda"
        />
        <p id="noticia-data-ajuda" className={`mt-1 text-xs ${agendada ? "font-medium text-sky-800" : "text-slate-600"}`}>
          {agendada
            ? "Data futura: a notícia fica agendada e aparece no site nesse dia."
            : "Com uma data futura, a notícia fica agendada."}
        </p>
      </div>

      <ImageUploadField
        label="Imagem (opcional)"
        value={form.imagemUrl}
        onChange={(url) => setForm((f) => ({ ...f, imagemUrl: url }))}
      />

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-forest-700"
          checked={form.ativo}
          onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
        />
        Publicada (visível no site)
      </label>

      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={enviando}
          aria-busy={enviando}
          className="min-h-11 rounded-md bg-forest-700 px-5 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Criar notícia"}
        </button>
        <Link
          href="/admin/noticias"
          className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-5 text-sm font-medium text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
