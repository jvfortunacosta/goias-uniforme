"use client";

import { useState } from "react";
import { YoutubeEmbed } from "./YoutubeEmbed";

type Video = { id: string; youtubeId: string; titulo: string };

/** Um vídeo grande com o título ao lado; os outros ficam numa lista que troca o vídeo. */
export function VideosDestaque({ videos }: { videos: Video[] }) {
  const [atual, setAtual] = useState(0);
  const video = videos[atual] ?? videos[0];
  if (!video) return null;
  const outros = videos.filter((v) => v.id !== video.id);

  return (
    <div className="mt-4 grid grid-cols-1 items-center gap-5 lg:grid-cols-3 lg:gap-8">
      <div className="lg:col-span-2">
        <YoutubeEmbed key={video.youtubeId} youtubeId={video.youtubeId} titulo={video.titulo} />
      </div>
      <div>
        <p className="hidden font-heading text-xs font-bold uppercase tracking-[0.2em] text-pitch-700 lg:block">
          Assista
        </p>
        <h3 className="font-display text-2xl uppercase leading-tight text-forest-800 lg:mt-2 lg:text-3xl">
          {video.titulo}
        </h3>
        {outros.length > 0 && (
          <div className="mt-5">
            <p className="font-heading text-xs font-bold uppercase tracking-widest text-slate-600">
              Mais vídeos
            </p>
            <ul className="mt-2 divide-y divide-slate-200 border-y border-slate-200">
              {outros.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => setAtual(videos.indexOf(v))}
                    className="flex min-h-[44px] w-full items-center gap-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7 flex-none text-forest-700">
                      <circle cx="12" cy="12" r="11" fill="currentColor" />
                      <path d="M10 8.5v7l6-3.5z" fill="#f7f8f6" />
                    </svg>
                    <span>{v.titulo}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
