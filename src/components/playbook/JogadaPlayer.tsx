"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { botaoPrimario, botaoSecundario } from "@/components/AdminUi";
import { CampoJogada } from "@/components/playbook/CampoJogada";
import type { Desenho, Modalidade } from "@/lib/playbook";
import { bolaNoTempo, desenhoNoTempo, montarRoteiro } from "@/lib/playbookAnimacao";

/** A jogada para assistir, sem edição. */
export function JogadaPlayer({
  nome,
  modalidade,
  desenho,
  destaque = null,
}: {
  nome: string;
  modalidade: Modalidade;
  desenho: Desenho;
  /** Jogador circulado: a posição de quem está vendo. */
  destaque?: string | null;
}) {
  const roteiro = useMemo(() => montarRoteiro(desenho), [desenho]);
  const [t, setT] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [lento, setLento] = useState(false);
  const tempo = useRef(0);

  useEffect(() => {
    if (!tocando) return;
    let quadro = 0;
    let ultimo = performance.now();
    const passo = (agora: number) => {
      tempo.current = Math.min(tempo.current + ((agora - ultimo) / 1000) * (lento ? 0.5 : 1), roteiro.total);
      ultimo = agora;
      setT(tempo.current);
      if (tempo.current < roteiro.total) quadro = requestAnimationFrame(passo);
      else setTocando(false);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando, lento, roteiro]);

  function alternar() {
    if (!tocando && tempo.current >= roteiro.total) tempo.current = 0;
    setTocando(!tocando);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-painel-linha bg-white">
      <CampoJogada
        modalidade={modalidade}
        desenho={t > 0 ? desenhoNoTempo(desenho, roteiro, t) : desenho}
        bola={t > 0 ? bolaNoTempo(desenho, roteiro, t) : null}
        selecao={destaque && t === 0 ? { tipo: "jogador", id: destaque } : null}
        atenuarTracos={t > 0}
        titulo={`Desenho da jogada ${nome}`}
        className="block w-full"
      />
      {(roteiro.percursos.length > 0 || roteiro.voos.length > 0) && (
        <div className="flex flex-wrap gap-2.5 border-t border-painel-linha p-3">
          <button type="button" onClick={alternar} className={botaoPrimario}>
            {tocando ? "Pausar" : t > 0 && t < roteiro.total ? "Continuar" : "Ver a jogada"}
          </button>
          <button type="button" aria-pressed={lento} onClick={() => setLento(!lento)} className={`${botaoSecundario} ${lento ? "!border-forest-500 !bg-painel-realce" : ""}`}>
            Câmera lenta
          </button>
        </div>
      )}
    </div>
  );
}
