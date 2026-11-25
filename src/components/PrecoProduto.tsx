import { formatCents } from "@/lib/format";
import type { Promocao } from "@/lib/promocao";

export function SeloPromocao({
  promocao,
  className = "",
}: {
  promocao: Promocao;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md bg-ink px-2.5 py-1 font-heading text-xs font-bold uppercase tracking-widest text-white shadow-sm ${className}`}
    >
      {promocao.selo && <span>{promocao.selo}</span>}
      <span className="text-pitch">-{promocao.percentual}%</span>
    </span>
  );
}

// Preço de venda, com o preço original riscado em cima quando há promoção.
export function PrecoProduto({
  precoCents,
  promocao,
  grande = false,
}: {
  precoCents: number;
  promocao: Promocao | null;
  grande?: boolean;
}) {
  return (
    <div className={grande ? "" : "shrink-0 text-right"}>
      {promocao && (
        <p className={`text-slate-500 ${grande ? "text-base" : "text-sm"}`}>
          De <s>{formatCents(promocao.originalCents)}</s>
          <span className="sr-only"> por</span>
        </p>
      )}
      <p className={`font-display text-forest-700 ${grande ? "text-4xl" : "text-2xl"}`}>
        {formatCents(precoCents)}
      </p>
    </div>
  );
}
