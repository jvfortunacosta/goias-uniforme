"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CampoJogada } from "@/components/playbook/CampoJogada";
import type { Desenho, Modalidade } from "@/lib/playbook";
import { bolaNoTempo, desenhoNoTempo, montarRoteiro } from "@/lib/playbookAnimacao";

/**
 * A jogada em movimento fora do editor. Na miniatura, toca com o mouse em cima
 * do cartão (`data-jogada`) ou no botão. Com `laco`, repete enquanto aparece.
 */
export function JogadaViva({ nome, modalidade, desenho, laco = false, className }: { nome: string; modalidade: Modalidade; desenho: Desenho; laco?: boolean; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [tocando, setTocando] = useState(false);
  const [t, setT] = useState(0);
  const pausado = useRef(false);
  const roteiro = useMemo(() => (tocando || t > 0 ? montarRoteiro(desenho) : null), [desenho, tocando, t > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const mexe = useMemo(() => desenho.tracos.length > 0, [desenho]);

  useEffect(() => {
    const el = caixa.current;
    if (!el || !mexe || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (laco) {
      const olho = new IntersectionObserver(([e]) => setTocando(e.isIntersecting && !pausado.current), { threshold: 0.4 });
      olho.observe(el);
      return () => olho.disconnect();
    }
    const cartao = el.closest("[data-jogada]");
    if (!cartao) return;
    const entra = (e: Event) => (e as PointerEvent).pointerType === "mouse" && setTocando(true);
    const sai = (e: Event) => { if ((e as PointerEvent).pointerType === "mouse") { setTocando(false); setT(0); } };
    cartao.addEventListener("pointerenter", entra);
    cartao.addEventListener("pointerleave", sai);
    return () => { cartao.removeEventListener("pointerenter", entra); cartao.removeEventListener("pointerleave", sai); };
  }, [laco, mexe]);

  const tempo = useRef(0);
  useEffect(() => {
    if (!tocando || !roteiro) return;
    let quadro = 0;
    let ultimo = performance.now();
    if (!laco) tempo.current = 0;
    const passo = (agora: number) => {
      tempo.current += Math.min((agora - ultimo) / 1000, 0.1);
      ultimo = agora;
      if (tempo.current > roteiro.total + 0.8) {
        tempo.current = 0;
        if (!laco) { setTocando(false); setT(0); return; }
      }
      setT(Math.min(tempo.current, roteiro.total));
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando, laco, roteiro]);

  const andando = roteiro !== null && t > 0;
  return (
    <div ref={caixa} className="relative">
      <CampoJogada
        modalidade={modalidade}
        desenho={andando ? desenhoNoTempo(desenho, roteiro, t) : desenho}
        bola={andando ? bolaNoTempo(desenho, roteiro, t) : null}
        atenuarTracos={andando}
        titulo={laco ? `Jogada ${nome}` : ""}
        aria-hidden={laco ? undefined : "true"}
        className={className}
      />
      {mexe && (
        <button
          type="button"
          aria-label={`${tocando ? "Parar" : "Ver"} a jogada ${nome}`}
          onClick={() => { pausado.current = tocando; if (tocando && !laco) setT(0); setTocando(!tocando); }}
          className="absolute bottom-1 right-1 z-10 flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest-500 text-white shadow">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">{tocando ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5v14l11-7z" />}</svg>
          </span>
        </button>
      )}
    </div>
  );
}
