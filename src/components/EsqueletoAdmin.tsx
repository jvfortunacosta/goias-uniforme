// Esqueleto de carregamento das telas do admin. Ocupa o mesmo espaço que o
// conteúdo real (sem salto quando a página chega) e avisa o leitor de tela.
const bloco = "rounded-lg bg-[#e3e9e4] motion-safe:animate-pulse";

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
  /** Quantidade de abas no topo da lista. */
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
          <div className={`h-9 w-56 ${bloco}`} />
          {acao && <div className={`h-11 w-32 ${bloco}`} />}
        </div>
        {controle && <div className={`h-96 rounded-2xl ${bloco}`} />}
        {indicadores > 0 && <div className={`mb-6 h-[5.5rem] rounded-2xl ${bloco}`} />}
        {linhas > 0 && (
          <div className="overflow-hidden rounded-2xl border border-painel-linha bg-white">
            {chips > 0 && (
              <div className="flex h-12 items-center gap-6 border-b border-painel-linha px-5">
                {Array.from({ length: chips }).map((_, i) => (
                  <div key={i} className={`h-4 w-20 ${bloco}`} />
                ))}
              </div>
            )}
            {busca && (
              <div className="border-b border-painel-linha px-5 py-3.5">
                <div className={`h-11 w-full ${bloco}`} />
              </div>
            )}
            <div className="divide-y divide-painel-linha">
              {Array.from({ length: linhas }).map((_, i) => (
                <div key={i} className={`flex items-center px-5 ${alturaLinha}`}>
                  <div className={`h-4 w-1/2 ${bloco}`} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
