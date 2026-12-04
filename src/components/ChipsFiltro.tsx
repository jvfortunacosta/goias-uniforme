"use client";

// Chips de filtro com contagem, usados nas listas do admin.
export function ChipsFiltro<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: { valor: T; label: string; total: number }[];
  valor: T;
  aoMudar: (valor: T) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={rotulo}>
      {opcoes.map((o) => {
        const ativo = valor === o.valor;
        return (
          <button
            key={o.valor}
            type="button"
            onClick={() => aoMudar(o.valor)}
            aria-pressed={ativo}
            className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${
              ativo
                ? "border-forest-700 bg-forest-700 text-white"
                : "border-slate-300 text-slate-600 hover:border-forest-400"
            }`}
          >
            {o.label}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                ativo ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {o.total}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Selo({
  tom,
  children,
}: {
  tom: "sucesso" | "alerta" | "erro" | "neutro" | "info";
  children: React.ReactNode;
}) {
  const cores = {
    sucesso: "bg-pitch-50 text-forest-700",
    alerta: "bg-amber-50 text-amber-800",
    erro: "bg-red-50 text-red-700",
    neutro: "bg-slate-100 text-slate-700",
    info: "bg-sky-50 text-sky-800",
  }[tom];
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${cores}`}>
      {children}
    </span>
  );
}
