"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { extrairYoutubeId, miniaturaYoutube } from "@/lib/format";

export type VideoFormData = {
  id?: string;
  titulo: string;
  youtubeUrl: string;
  ordem: number;
  ativo: boolean;
};

const VAZIO: VideoFormData = { titulo: "", youtubeUrl: "", ordem: 0, ativo: true };

export function VideoAdminForm({
  videoInicial,
  ordemInicial = 0,
}: {
  videoInicial?: VideoFormData;
  ordemInicial?: number;
}) {
  const router = useRouter();
  const editando = Boolean(videoInicial?.id);

  const [form, setForm] = useState<VideoFormData>(videoInicial ?? { ...VAZIO, ordem: ordemInicial });
  const youtubeId = form.youtubeUrl.trim() ? extrairYoutubeId(form.youtubeUrl) : null;
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!form.titulo.trim() || !form.youtubeUrl.trim()) {
      setErro("Preencha o título e o link do vídeo.");
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch(
        editando ? `/api/admin/videos/${videoInicial!.id}` : "/api/admin/videos",
        {
          method: editando ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível salvar o vídeo.");
        setEnviando(false);
        return;
      }
      router.push("/admin/videos");
      router.refresh();
    } catch {
      setErro("Falha de conexão. Tente novamente.");
      setEnviando(false);
    }
  }

  const campo =
    "min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20";

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
      <div>
        <label htmlFor="video-titulo" className="mb-1 block text-sm font-medium">Título</label>
        <input
          id="video-titulo"
          className={campo}
          value={form.titulo}
          onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
        />
      </div>

      <div>
        <label htmlFor="video-link" className="mb-1 block text-sm font-medium">Link do YouTube</label>
        <input
          id="video-link"
          type="url"
          inputMode="url"
          className={campo}
          placeholder="https://www.youtube.com/watch?v=..."
          value={form.youtubeUrl}
          onChange={(e) => setForm((f) => ({ ...f, youtubeUrl: e.target.value }))}
          aria-describedby="video-link-status"
          aria-invalid={form.youtubeUrl.trim() && !youtubeId ? true : undefined}
        />
        <div id="video-link-status" role="status" aria-live="polite" className="mt-2">
          {youtubeId ? (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={miniaturaYoutube(youtubeId)} alt="" width={160} height={90} className="h-[5.625rem] w-40 rounded-md bg-slate-200 object-cover" />
              <p className="text-sm text-forest-700">Vídeo encontrado. Confira se a miniatura é a certa.</p>
            </div>
          ) : form.youtubeUrl.trim() ? (
            <p className="text-sm text-red-700">Não reconheci esse link. Cole o endereço do vídeo no YouTube.</p>
          ) : (
            <p className="text-xs text-slate-600">Cole o link do vídeo; a prévia aparece aqui.</p>
          )}
        </div>
      </div>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-forest-700"
          checked={form.ativo}
          onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
        />
        Mostrar no site
      </label>

      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={enviando}
          aria-busy={enviando}
          className="min-h-11 rounded-md bg-forest-700 px-5 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Adicionar vídeo"}
        </button>
        <Link
          href="/admin/videos"
          className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-5 text-sm font-medium text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
