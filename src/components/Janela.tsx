"use client";

import { useEffect, useId, useRef } from "react";
import { Icone } from "@/components/Icone";

// Janela no centro da tela, com <dialog> nativo: foco preso dentro, Esc ou
// clique fora fecham, e o foco volta pra quem abriu.
export function Janela({
  aberta,
  titulo,
  aoFechar,
  children,
}: {
  aberta: boolean;
  titulo: React.ReactNode;
  aoFechar: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const focoAnterior = useRef<HTMLElement | null>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (aberta && !dialog.open) {
      focoAnterior.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!aberta && dialog.open) {
      dialog.close();
    }
  }, [aberta]);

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
      aria-labelledby={id}
      className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md whitespace-normal rounded-2xl bg-white p-0 text-left text-painel-tinta shadow-xl backdrop:bg-ink/40"
    >
      {aberta && (
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 id={id} className="font-heading text-xl font-bold leading-tight">
              {titulo}
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Fechar"
              className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-painel-suave hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
            >
              <Icone nome="fechar" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
