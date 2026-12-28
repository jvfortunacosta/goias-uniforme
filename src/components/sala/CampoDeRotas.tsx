"use client";

import { useEffect, useRef, useState } from "react";
import type { Modalidade, Ponto } from "@/lib/playbook";
import { caminhoReto, direcaoFinal, pontaDeSeta } from "@/lib/playbookGeometria";
import { ARVORES, duracaoDaRota, rotaNoTempo, type RotaDaArvore } from "@/lib/rotas";

// Campo da Sala de aula, em jardas, com o recebedor no zero. É mais fundo que o
// da prancheta para caberem as rotas longas da árvore.
const LADO = 14.5;
const TOPO: Record<Modalidade, number> = { fullpad: 26.5, flag: 19.6 };
const PE = 6.2;
const FONTE = "var(--font-inter), Arial, sans-serif";
const [FUNDO, LINHA, PAPEL, SUAVE, ROTA] = ["#001f0b", "#24503a", "#f7f8f6", "#a9bcb3", "#00e68a"];

/** Repete a corrida enquanto está na tela. Quem pediu menos movimento vê a rota pronta. */
function useCorrida(rota: RotaDaArvore | null) {
  const caixa = useRef<SVGSVGElement>(null);
  const [t, setT] = useState(0);
  useEffect(() => {
    const el = caixa.current;
    if (!rota || !el) return;
    const total = duracaoDaRota(rota);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setT(total);
    setT(0);
    let quadro = 0;
    let tempo = -0.5;
    let ultimo = 0;
    const passo = (agora: number) => {
      tempo += Math.min((agora - ultimo) / 1000, 0.1);
      ultimo = agora;
      if (tempo > total + 1.6) tempo = -0.5;
      setT(Math.min(Math.max(tempo, 0), total));
      quadro = requestAnimationFrame(passo);
    };
    const olho = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(quadro);
      if (!e.isIntersecting) return;
      ultimo = performance.now();
      quadro = requestAnimationFrame(passo);
    }, { threshold: 0.2 });
    olho.observe(el);
    return () => { olho.disconnect(); cancelAnimationFrame(quadro); };
  }, [rota]);
  return { caixa, t };
}

export function CampoDeRotas({ modalidade, rota, lado = 1, arvore = false, aoEscolher, titulo, className }: {
  modalidade: Modalidade;
  /** A rota que está correndo. */
  rota: RotaDaArvore | null;
  /** 1: lateral na esquerda. -1: lateral na direita. */
  lado?: 1 | -1;
  /** Mostra a árvore inteira atrás, com número e nome. */
  arvore?: boolean;
  aoEscolher?: (numero: number) => void;
  titulo: string;
  className?: string;
}) {
  const { caixa, t } = useCorrida(rota);
  const topo = TOPO[modalidade];
  const tela = ([x, y]: Ponto): Ponto => [x * lado, topo - y];
  const agora = rota && rotaNoTempo(rota, t);
  const rastro = agora?.rastro.map(tela) ?? [];
  // No fim, a seta aparece à frente do recebedor. Na árvore, quem marca o fim é o número.
  const [dx, dy] = direcaoFinal(rastro);
  const fimDoRastro = rastro[rastro.length - 1];
  const seta = !arvore && agora?.chegou ? pontaDeSeta([fimDoRastro[0] + dx * 2.2, fimDoRastro[1] + dy * 2.2], [dx, dy], 1.3) : null;
  const jardas = [5, 10, 15, 20, 25].filter((j) => j < topo - 0.5);
  const [cx, cy] = tela(agora?.recebedor ?? [0, 0]);
  const peca = (x: number, y: number, r: string) => {
    const [px, py] = tela([x, y]);
    return (
      <g>
        {r === "C" ? <rect x={px - 0.85} y={py - 0.85} width={1.7} height={1.7} rx={0.15} fill={FUNDO} stroke={PAPEL} strokeWidth={0.14} /> : <circle cx={px} cy={py} r={0.95} fill={FUNDO} stroke={PAPEL} strokeWidth={0.14} />}
        <text x={px} y={py} dy="0.35em" textAnchor="middle" fontSize={0.85} fontWeight={700} fill={PAPEL}>{r}</text>
      </g>
    );
  };
  return (
    <svg ref={caixa} viewBox={`${-LADO} 0 ${LADO * 2} ${topo + PE}`} role="img" aria-label={titulo} className={className} style={{ fontFamily: FONTE }}>
      <rect x={-LADO} y={0} width={LADO * 2} height={topo + PE} fill={FUNDO} />
      {jardas.map((j) => (
        <g key={j}>
          <line x1={-LADO} x2={LADO} y1={topo - j} y2={topo - j} stroke={LINHA} strokeWidth={0.08} />
          <text x={-LADO + 0.4} y={topo - j + 1.05} fontSize={0.95} fill={SUAVE}>{j} jd</text>
        </g>
      ))}
      <line x1={-LADO} x2={LADO} y1={topo} y2={topo} stroke={PAPEL} strokeWidth={0.16} />
      {/* A linha é a de scrimmage: o center e o QB mostram de que lado fica o meio. */}
      {peca(11, -1.1, "C")}
      {peca(11, -4.1, "QB")}
      <g fontSize={1.05} fill={SUAVE} fontWeight={600}>
        {lado === 1 ? <text x={-LADO + 0.5} y={topo + PE - 0.7}>← Lateral</text> : <text x={LADO - 0.5} y={topo + PE - 0.7} textAnchor="end">Lateral →</text>}
        <text x={0} y={topo + PE - 0.7} textAnchor="middle">{lado === 1 ? "Meio do campo →" : "← Meio do campo"}</text>
      </g>
      {arvore && ARVORES[modalidade].map((r) => <path key={r.numero} d={caminhoReto(r.pontos.map(tela))} fill="none" stroke="#6f8a7f" strokeWidth={0.24} strokeLinejoin="round" />)}
      {rastro.length > 1 && <path d={caminhoReto(rastro)} fill="none" stroke={ROTA} strokeWidth={0.42} strokeLinecap="round" strokeLinejoin="round" />}
      {arvore && ARVORES[modalidade].map((r) => {
        const [x, y] = tela(r.pontos[r.pontos.length - 1]);
        const fim = r.pontos[r.pontos.length - 1][0];
        const ativa = r.numero === rota?.numero;
        const direita = fim * lado >= 0;
        return (
          // Os botões ao lado fazem o mesmo pelo teclado.
          <g key={r.numero} onClick={aoEscolher && (() => aoEscolher(r.numero))} className={aoEscolher ? "cursor-pointer" : undefined}>
            <circle cx={x} cy={y} r={1.7} fill="transparent" />
            <circle cx={x} cy={y} r={0.98} fill={ativa ? ROTA : FUNDO} stroke={ativa ? ROTA : SUAVE} strokeWidth={0.14} />
            <text x={x} y={y} dy="0.35em" textAnchor="middle" fontSize={1.1} fontWeight={700} fill={ativa ? FUNDO : PAPEL}>{r.numero}</text>
            <text x={direita ? x + 1.35 : x - 1.35} y={y} dy="0.35em" textAnchor={direita ? "start" : "end"} fontSize={1.05} fontWeight={ativa ? 700 : 500} fill={ativa ? ROTA : PAPEL} stroke={FUNDO} strokeWidth={0.35} paintOrder="stroke">{r.nome}</text>
          </g>
        );
      })}
      {seta && <polygon points={seta.map((p) => p.join(",")).join(" ")} fill={ROTA} />}
      {rota && !(arvore && agora?.chegou) && <circle cx={cx} cy={cy} r={0.95} fill={ROTA} stroke={PAPEL} strokeWidth={0.16} />}
    </svg>
  );
}
