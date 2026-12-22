import type { DesenhoVideo } from "@/lib/videotecaSchema";

/** Traços por cima do quadro. Pontos de 0 a 1, então serve em qualquer tamanho. */
export function DesenhoSobreVideo({ desenho, proporcao }: { desenho: DesenhoVideo; proporcao: number }) {
  const L = 1000 * proporcao;
  const A = 1000;
  return (
    <svg viewBox={`0 0 ${L} ${A}`} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
      {desenho.map((t, i) => {
        const p = t.pontos.map(([x, y]) => [x * L, y * A]);
        const fim = p[p.length - 1];
        // A direção sai de um ponto um pouco antes: o último trecho é curto demais.
        const antes = [...p].reverse().find((q) => Math.hypot(q[0] - fim[0], q[1] - fim[1]) > 25) ?? p[0];
        const angulo = Math.atan2(fim[1] - antes[1], fim[0] - antes[0]);
        const asa = (d: number) => `${fim[0] - 45 * Math.cos(angulo + d)},${fim[1] - 45 * Math.sin(angulo + d)}`;
        const linha = p.map((q) => q.join(",")).join(" ");
        const seta = `${asa(0.5)} ${fim.join(",")} ${asa(-0.5)}`;
        return (
          <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Contorno escuro, pra aparecer sobre grama clara e uniforme branco. */}
            {[
              { cor: "rgba(0,0,0,.55)", grossura: 15 },
              { cor: t.cor, grossura: 9 },
            ].map((c) => (
              <g key={c.cor} stroke={c.cor} strokeWidth={c.grossura}>
                <polyline points={linha} />
                {t.seta && <polyline points={seta} />}
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
