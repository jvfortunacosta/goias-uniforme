"use client";

import { useEffect, useRef } from "react";

// Painel de detalhe que abre pela direita, com <dialog> nativo: foco preso
// dentro, Esc ou clique fora fecham, e o foco volta pra quem abriu.
export function PainelLateral({
  aberto,
  titulo,
  cabecalho,
  aoFechar,
  children,
}: {
  aberto: boolean;
  titulo: React.ReactNode;
  /** Conteúdo extra abaixo do título (selos, valores). */
  cabecalho?: React.ReactNode;
  aoFechar: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const focoAnterior = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (aberto && !dialog.open) {
      focoAnterior.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!aberto && dialog.open) {
      dialog.close();
    }
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      onClose={() => {
        aoFechar();
        focoAnterior.current?.focus();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      aria-labelledby="painel-lateral-titulo"
      className="m-0 ml-auto h-full max-h-full w-full max-w-md bg-white p-0 shadow-xl backdrop:bg-ink/40"
    >
      {aberto && (
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
            <div className="min-w-0">
              <h2 id="painel-lateral-titulo" className="font-heading text-lg font-bold text-forest-800">
                {titulo}
              </h2>
              {cabecalho && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  {cabecalho}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Fechar detalhes"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto p-5 text-sm">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function SecaoPainel({
  titulo,
  children,
  lista = false,
}: {
  titulo: string;
  children: React.ReactNode;
  /** true quando o conteúdo não é uma lista de rótulo/valor (dl). */
  lista?: boolean;
}) {
  return (
    <section>
      <h3 className="mb-2 font-heading text-xs font-bold uppercase tracking-wide text-forest-700">
        {titulo}
      </h3>
      {lista ? children : <dl className="space-y-1.5">{children}</dl>}
    </section>
  );
}

export function ItemPainel({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
      <dt className="text-slate-500">{rotulo}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}
