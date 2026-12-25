/** Anel de progresso. O número também vai escrito, a cor nunca fala sozinha. */
export function Anel({ feito, total, tamanho = 112, claro = false }: { feito: number; total: number; tamanho?: number; claro?: boolean }) {
  const parte = total ? feito / total : 0;
  const volta = 2 * Math.PI * 42;
  return (
    <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }}>
      <svg aria-hidden="true" viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className={claro ? "stroke-white/20" : "stroke-painel-linha"} />
        {parte > 0 && (
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            className={`anel ${claro ? "stroke-pitch" : "stroke-forest-500"}`}
            strokeDasharray={volta}
            strokeDashoffset={volta * (1 - parte)}
            style={{ "--volta": volta } as React.CSSProperties}
          />
        )}
      </svg>
      <strong className="absolute inset-0 flex items-center justify-center text-2xl font-bold tabular-nums">{Math.floor(parte * 100)}%</strong>
    </div>
  );
}

export function Barra({ feito, total, claro = false }: { feito: number; total: number; claro?: boolean }) {
  return (
    <span aria-hidden="true" className={`block h-2 overflow-hidden rounded-full ${claro ? "bg-white/20" : "bg-[#e3e9e4]"}`}>
      <span className={`barra block h-full rounded-full ${claro ? "bg-pitch" : "bg-forest-500"}`} style={{ width: `${total ? (100 * feito) / total : 0}%` }} />
    </span>
  );
}

/** Iniciais do atleta. É enfeite: o nome sempre vem escrito ao lado. */
export function Iniciais({ nome }: { nome: string }) {
  const p = nome.trim().split(/\s+/);
  return (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest-500 text-sm font-bold text-white">
      {`${p[0]?.[0] ?? ""}${p.length > 1 ? p[p.length - 1][0] : ""}`.toUpperCase()}
    </span>
  );
}
