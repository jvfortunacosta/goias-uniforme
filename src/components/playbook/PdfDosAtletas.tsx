"use client";

import { useState } from "react";
import { cartao } from "@/components/AdminUi";

/** O treinador decide se os atletas podem gerar o PDF das jogadas deles. */
export function PdfDosAtletas({ url, liberado }: { url: string; liberado: boolean }) {
  const [ligado, setLigado] = useState(liberado);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);

  async function mudar(novo: boolean) {
    setLigado(novo);
    setSalvando(true);
    setAviso(null);
    const certo = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pdfAtletas: novo }) }).then((r) => r.ok, () => false);
    setSalvando(false);
    if (!certo) setLigado(!novo);
    setAviso(certo ? { erro: false, texto: novo ? "Liberado para os atletas." : "Bloqueado para os atletas." } : { erro: true, texto: "Não consegui salvar. Tente de novo." });
  }

  return (
    <div className={`mb-6 px-5 py-3 ${cartao}`}>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" className="h-5 w-5 shrink-0 accent-forest-700" checked={ligado} disabled={salvando} onChange={(e) => mudar(e.target.checked)} />
        <span>
          <span className="block font-medium">Atletas podem gerar o PDF deles</span>
          <span className="block text-sm text-painel-suave">Só com jogadas prontas da modalidade e da unidade de cada um, com o nome do atleta em cada folha.</span>
        </span>
      </label>
      <p role="status" className={aviso ? `mt-1 text-sm font-medium ${aviso.erro ? "text-red-700" : "text-forest-700"}` : "sr-only"}>{aviso?.texto ?? ""}</p>
    </div>
  );
}
