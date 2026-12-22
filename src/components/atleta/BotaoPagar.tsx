"use client";

import { useState } from "react";
import { botaoPrimario } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";

export function BotaoPagar({ tipo, id, nome }: { tipo: "mensalidade" | "parcela"; id: string; nome: string }) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function pagar() {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson<{ link: string }>("POST", "/api/atleta/pagar", { tipo, id });
    // Na mesma aba: abrir outra depois da espera seria bloqueado no celular.
    if (r.ok) window.location.assign(r.dados.link);
    else {
      setErro(r.erro);
      setOcupado(false);
    }
  }
  return (
    <div className="max-w-xs">
      <button type="button" onClick={pagar} disabled={ocupado} className={botaoPrimario}>
        {ocupado ? "Abrindo..." : "Pagar"}
        <span className="sr-only">, {nome}</span>
      </button>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}
