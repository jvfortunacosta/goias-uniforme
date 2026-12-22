"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, botaoSecundario } from "@/components/AdminUi";
import { Icone } from "@/components/Icone";
import { enviarJson } from "@/lib/enviarJson";

export function BotaoEstudei({ jogadaId, atletaId, estudo }: { jogadaId: string; atletaId: string; estudo: "nao" | "sim" | "mudou" }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const feito = estudo === "sim";

  async function mudar() {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson("POST", "/api/atleta/estudo", { jogadaId, atletaId, estudei: !feito });
    setOcupado(false);
    if (r.ok) router.refresh();
    else setErro(r.erro);
  }
  return (
    <div className="mt-4">
      {estudo === "mudou" && <p className="mb-2 text-sm text-[#7a4300]">A comissão mudou esta jogada depois que você estudou.</p>}
      <button type="button" onClick={mudar} disabled={ocupado} aria-pressed={feito} className={`${feito ? botaoSecundario : botaoPrimario} w-full sm:w-auto`}>
        {feito && <Icone nome="certo" className="h-[18px] w-[18px]" />}
        {feito ? "Estudei esta jogada" : "Marcar que estudei"}
      </button>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}
