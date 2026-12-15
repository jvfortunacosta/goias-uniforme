"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { botaoSecundario } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";

export function BotaoLancarMes({ competencia, rotulo }: { competencia: string; rotulo: string }) {
  const router = useRouter();
  const [lancando, setLancando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function lancar() {
    setLancando(true);
    setErro(null);
    const r = await enviarJson("POST", "/api/admin/mensalidades/lancar", { competencia });
    setLancando(false);
    if (r.ok) router.refresh();
    else setErro(r.erro);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button type="button" onClick={lancar} disabled={lancando} className={botaoSecundario}>
        {lancando ? "Lançando..." : rotulo}
      </button>
      {erro && (
        <span role="alert" className="text-sm text-red-700">
          {erro}
        </span>
      )}
    </span>
  );
}
