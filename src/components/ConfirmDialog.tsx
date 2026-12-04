"use client";

import { useEffect, useRef, useState } from "react";

// Modal de confirmação com <dialog> nativo: foco fica preso dentro, Esc
// cancela e o foco volta pro botão que abriu. O foco inicial fica no
// Cancelar, pra um Enter apressado não confirmar sem querer.
export function ConfirmDialog({
  aberto,
  titulo,
  descricao,
  rotuloConfirmar,
  perigo = false,
  aoConfirmar,
  aoFechar,
}: {
  aberto: boolean;
  titulo: string;
  descricao: React.ReactNode;
  rotuloConfirmar: string;
  perigo?: boolean;
  /** Devolve uma mensagem de erro, ou nada se deu certo. */
  aoConfirmar: () => Promise<string | null | void>;
  aoFechar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const focoAnterior = useRef<HTMLElement | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (aberto && !dialog.open) {
      focoAnterior.current = document.activeElement as HTMLElement | null;
      setErro(null);
      dialog.showModal();
    } else if (!aberto && dialog.open) {
      dialog.close();
    }
  }, [aberto]);

  async function confirmar() {
    setErro(null);
    setEnviando(true);
    try {
      const mensagem = await aoConfirmar();
      if (mensagem) {
        setErro(mensagem);
        return;
      }
      ref.current?.close();
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={() => {
        aoFechar();
        focoAnterior.current?.focus();
      }}
      onCancel={(e) => {
        if (enviando) e.preventDefault();
      }}
      aria-labelledby="confirm-titulo"
      aria-describedby="confirm-descricao"
      className="w-[calc(100%-2rem)] max-w-md rounded-xl bg-white p-0 shadow-xl backdrop:bg-ink/40"
    >
      <div className="p-6">
        <h2 id="confirm-titulo" className="font-heading text-lg font-bold text-forest-800">
          {titulo}
        </h2>
        <div id="confirm-descricao" className="mt-2 text-sm text-slate-600">
          {descricao}
        </div>
        {erro && (
          <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {erro}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            disabled={enviando}
            onClick={() => ref.current?.close()}
            className="min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={confirmar}
            aria-busy={enviando}
            className={`min-h-11 rounded-md px-4 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 ${
              perigo
                ? "bg-red-700 hover:bg-red-800 focus-visible:ring-red-600"
                : "bg-forest-700 hover:bg-forest-800 focus-visible:ring-forest-500"
            }`}
          >
            {enviando ? "Salvando..." : rotuloConfirmar}
          </button>
        </div>
      </div>
    </dialog>
  );
}
