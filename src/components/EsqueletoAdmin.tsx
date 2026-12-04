// Esqueleto de carregamento das telas do admin. Ocupa o mesmo espaço que o
// conteúdo real (sem salto quando a página chega) e avisa o leitor de tela.
const bloco = "rounded bg-slate-200 motion-safe:animate-pulse";

export function EsqueletoAdmin({
  acao = false,
  controle = false,
  indicadores = 0,
  chips = 0,
  busca = false,
  linhas = 6,
  alturaLinha = "h-16",
}: {
  acao?: boolean;
  controle?: boolean;
  indicadores?: number;
  chips?: number;
  busca?: boolean;
  linhas?: number;
  alturaLinha?: string;
}) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando...</span>
      <div aria-hidden="true">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className={`h-8 w-56 ${bloco}`} />
          {acao && <div className={`h-11 w-32 ${bloco}`} />}
        </div>
        {controle && <div className={`mb-6 h-48 rounded-xl ${bloco}`} />}
        {indicadores > 0 && (
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: indicadores }).map((_, i) => (
              <div key={i} className={`h-[6.5rem] rounded-lg ${bloco}`} />
            ))}
          </div>
        )}
        {chips > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {Array.from({ length: chips }).map((_, i) => (
              <div key={i} className={`h-11 w-28 rounded-full ${bloco}`} />
            ))}
          </div>
        )}
        {busca && (
          <div className="mb-4">
            <div className={`mb-1 h-4 w-28 ${bloco}`} />
            <div className={`h-11 w-full rounded-lg ${bloco}`} />
          </div>
        )}
        {linhas > 0 && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
            {Array.from({ length: linhas }).map((_, i) => (
              <div key={i} className={`${alturaLinha} rounded-md bg-slate-100 motion-safe:animate-pulse`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
