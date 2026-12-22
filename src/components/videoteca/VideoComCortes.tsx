"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { botaoPrimario, botaoSecundario, cartao, linkAcao, tituloSecao } from "@/components/AdminUi";
import { DesenhoSobreVideo } from "@/components/videoteca/DesenhoSobreVideo";
import { relogio, type Corte } from "@/lib/videotecaSchema";

export type CorteNaTela = Corte & { jogada?: { nome: string; href: string } | null };

/** Vídeo com a lista de cortes. No instante marcado ele para e mostra o desenho. */
export function VideoComCortes({
  endereco,
  cortes,
  videoRef,
  sobre,
  acoesDoCorte,
  aoMedir,
}: {
  endereco: string;
  cortes: CorteNaTela[];
  /** Usados pelo editor da comissão. */
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  sobre?: React.ReactNode;
  acoesDoCorte?: (c: CorteNaTela) => React.ReactNode;
  aoMedir?: (proporcao: number) => void;
}) {
  const proprio = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? proprio;
  const [atual, setAtual] = useState<CorteNaTela | null>(null);
  const [mostrando, setMostrando] = useState(false);
  const [proporcao, setProporcao] = useState(16 / 9);
  const [falhou, setFalhou] = useState(false);
  const jaMostrou = useRef(false);

  // timeupdate vem poucas vezes por segundo: aqui olha a cada quadro da tela.
  useEffect(() => {
    if (!atual) return;
    let id = 0;
    const olhar = () => {
      const v = ref.current;
      if (v && !v.paused) {
        const ms = v.currentTime * 1000;
        if (atual.quadroMs !== null && !jaMostrou.current && ms >= atual.quadroMs) {
          jaMostrou.current = true;
          v.pause();
          v.currentTime = atual.quadroMs / 1000;
          setMostrando(true);
        } else if (ms >= atual.fimMs) {
          v.pause();
          setAtual(null);
        }
      }
      id = requestAnimationFrame(olhar);
    };
    id = requestAnimationFrame(olhar);
    return () => cancelAnimationFrame(id);
  }, [atual, ref]);

  function abrir(c: CorteNaTela) {
    const v = ref.current;
    if (!v) return;
    jaMostrou.current = false;
    setMostrando(false);
    setAtual(c);
    v.currentTime = c.inicioMs / 1000;
    v.play().catch(() => {});
    v.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-black" style={{ aspectRatio: proporcao }}>
        <video
          ref={ref}
          src={endereco}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          onPlay={() => setMostrando(false)}
          onError={() => setFalhou(true)}
          onLoadedMetadata={(e) => {
            const p = e.currentTarget.videoWidth / e.currentTarget.videoHeight || 16 / 9;
            setProporcao(p);
            aoMedir?.(p);
          }}
          className="absolute inset-0 h-full w-full"
        />
        {mostrando && atual && <DesenhoSobreVideo desenho={atual.desenho} proporcao={proporcao} />}
        {sobre}
      </div>
      {falhou && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          O vídeo não abriu. O endereço vence depois de algumas horas: atualize a página.
        </p>
      )}
      {mostrando && (
        <button type="button" onClick={() => ref.current?.play().catch(() => {})} className={`${botaoPrimario} mt-3 w-full sm:w-auto`}>
          Continuar o vídeo
        </button>
      )}
      {cortes.length > 0 && (
        <section aria-labelledby="cortes" className={`mt-5 ${cartao}`}>
          <h2 id="cortes" className={`px-5 pt-5 ${tituloSecao}`}>
            Cortes
          </h2>
          <ol className="mt-3 divide-y divide-painel-linha">
            {cortes.map((c) => (
              <li key={c.id} className={`px-5 py-4 last:rounded-b-2xl ${atual?.id === c.id ? "bg-painel-realce" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{c.titulo}</p>
                    <p className="text-sm tabular-nums text-painel-suave">
                      {relogio(c.inicioMs)} a {relogio(c.fimMs)}
                      {c.quadroMs !== null && ", com desenho"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => abrir(c)} className={botaoSecundario}>
                      Assistir<span className="sr-only"> {c.titulo}</span>
                    </button>
                    {acoesDoCorte?.(c)}
                  </div>
                </div>
                {c.comentario && <p className="mt-2 whitespace-pre-wrap break-words text-[15px]">{c.comentario}</p>}
                {c.jogada && (
                  <Link href={c.jogada.href} className={`${linkAcao} -ml-2`}>
                    Ver no playbook: {c.jogada.nome}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
