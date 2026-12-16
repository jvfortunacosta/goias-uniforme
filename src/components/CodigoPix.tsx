"use client";

import { useRef, useState } from "react";

// Código "copia e cola" do Pix, com botão de copiar.
export function CodigoPix({ codigo }: { codigo: string }) {
  const campo = useRef<HTMLTextAreaElement>(null);
  const [aviso, setAviso] = useState("");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setAviso("Código copiado. Cole no app do seu banco.");
    } catch {
      // Navegador sem permissão de copiar: deixa o código selecionado.
      campo.current?.select();
      setAviso("Não deu pra copiar sozinho. O código está selecionado, é só copiar.");
    }
  }

  return (
    <div className="mt-4">
      <label htmlFor="codigo-pix" className="mb-1 block text-sm text-slate-500">
        Pix copia e cola:
      </label>
      <textarea
        ref={campo}
        id="codigo-pix"
        readOnly
        value={codigo}
        className="w-full resize-none rounded-md border border-slate-300 p-2 text-xs"
        rows={3}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button
        type="button"
        onClick={copiar}
        className="mt-2 min-h-11 w-full rounded-md bg-forest-700 px-5 py-2.5 font-heading font-bold uppercase tracking-wide text-white transition hover:bg-forest-800"
      >
        Copiar código
      </button>
      <p role="status" className="mt-2 min-h-5 text-sm text-forest-700">
        {aviso}
      </p>
    </div>
  );
}
