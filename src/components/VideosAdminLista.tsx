"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";
import { Selo } from "@/components/ChipsFiltro";
import { miniaturaYoutube } from "@/lib/format";

type VideoItem = { id: string; titulo: string; youtubeId: string; ativo: boolean };

const botaoMover =
  "inline-flex h-11 w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:opacity-30";

// Ordem por arrastar e soltar, com botões de subir/descer como alternativa
// de teclado e toque. A ordem nova é salva sozinha.
export function VideosAdminLista({ videos }: { videos: VideoItem[] }) {
  const [lista, setLista] = useState(videos);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");
  const ultimaSalva = useRef(videos);

  useEffect(() => {
    setLista(videos);
    ultimaSalva.current = videos;
  }, [videos]);

  async function salvar(nova: VideoItem[], mensagem: string) {
    setLista(nova);
    setAviso("Salvando ordem...");
    try {
      const res = await fetch("/api/admin/videos/ordem", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: nova.map((v) => v.id) }),
      });
      if (!res.ok) throw new Error();
      ultimaSalva.current = nova;
      setAviso(`${mensagem} Ordem salva.`);
    } catch {
      setLista(ultimaSalva.current);
      setAviso("Não foi possível salvar a ordem. Tente de novo.");
    }
  }

  function mover(de: number, para: number) {
    if (para < 0 || para >= lista.length || de === para) return;
    const nova = [...lista];
    const [item] = nova.splice(de, 1);
    nova.splice(para, 0, item);
    salvar(nova, `"${item.titulo}" agora está na posição ${para + 1} de ${nova.length}.`);
  }

  if (lista.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="font-medium text-ink">Nenhum vídeo cadastrado.</p>
        <Link
          href="/admin/videos/novo"
          className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-forest-700 hover:underline"
        >
          Adicionar o primeiro vídeo
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p id="videos-instrucao" className="mb-3 text-sm text-slate-600">
        Arraste pela alça ou use as setas pra mudar a ordem em que os vídeos aparecem no site.
      </p>
      <ol aria-describedby="videos-instrucao" className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {lista.map((video, i) => (
          <li
            key={video.id}
            draggable
            onDragStart={(e) => {
              setArrastando(i);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (alvo !== i) setAlvo(i);
            }}
            onDragLeave={() => setAlvo((a) => (a === i ? null : a))}
            onDrop={(e) => {
              e.preventDefault();
              if (arrastando !== null) mover(arrastando, i);
              setArrastando(null);
              setAlvo(null);
            }}
            onDragEnd={() => {
              setArrastando(null);
              setAlvo(null);
            }}
            className={`flex flex-wrap items-center gap-3 p-3 transition-colors sm:flex-nowrap ${
              arrastando === i ? "opacity-50" : ""
            } ${alvo === i && arrastando !== i ? "bg-forest-50 ring-2 ring-inset ring-forest-500" : ""}`}
          >
            <span
              aria-hidden="true"
              title="Arraste pra reordenar"
              className="flex h-11 w-6 shrink-0 cursor-grab items-center justify-center text-slate-500 active:cursor-grabbing"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                {[6, 12, 18].map((y) => (
                  <g key={y}>
                    <circle cx="9" cy={y} r="1.6" />
                    <circle cx="15" cy={y} r="1.6" />
                  </g>
                ))}
              </svg>
            </span>
            <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-slate-600">{i + 1}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={miniaturaYoutube(video.youtubeId)}
              alt=""
              width={128}
              height={72}
              loading="lazy"
              draggable={false}
              className="h-[4.5rem] w-32 shrink-0 rounded-md bg-slate-100 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">{video.titulo}</p>
              <div className="mt-1">
                <Selo tom={video.ativo ? "sucesso" : "neutro"}>{video.ativo ? "No site" : "Oculto"}</Selo>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button type="button" onClick={() => mover(i, i - 1)} disabled={i === 0} aria-label={`Subir "${video.titulo}"`} className={botaoMover}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m18 15-6-6-6 6" />
                </svg>
              </button>
              <button type="button" onClick={() => mover(i, i + 1)} disabled={i === lista.length - 1} aria-label={`Descer "${video.titulo}"`} className={botaoMover}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <Link
                href={`/admin/videos/${video.id}`}
                className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-forest-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
              >
                Editar <span className="sr-only">{video.titulo}</span>
              </Link>
              <AdminDeleteButton url={`/api/admin/videos/${video.id}`} confirmMessage={`Excluir o vídeo "${video.titulo}"?`} />
            </div>
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-forest-700">
        {aviso}
      </p>
    </div>
  );
}
