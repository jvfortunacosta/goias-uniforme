"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SeletivaAbertaToggle({ aberta }: { aberta: boolean }) {
  const router = useRouter();
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function alternar() {
    const mensagem = aberta
      ? "Encerrar as inscrições? O formulário sai do site e ninguém mais consegue se inscrever nem pagar."
      : "Reabrir as inscrições? O formulário volta a aparecer no site.";
    if (!confirm(mensagem)) return;

    setErro(null);
    setSalvando(true);
    try {
      const res = await fetch("/api/admin/seletiva/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aberta: !aberta }),
      });
      if (!res.ok) {
        setErro("Não foi possível salvar.");
        return;
      }
      router.refresh();
    } catch {
      setErro("Falha de conexão.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 ${
        aberta ? "border-forest-200 bg-forest-50" : "border-slate-200 bg-slate-50"
      }`}
    >
      <div>
        <p className="text-sm font-semibold text-ink">
          Inscrições {aberta ? "abertas" : "encerradas"}
        </p>
        <p className="text-xs text-slate-500">
          {aberta
            ? "O formulário está no site e aceitando inscrições."
            : "O site mostra que a seletiva foi encerrada e não aceita novas inscrições."}
        </p>
        {erro && <p className="mt-1 text-xs text-red-600">{erro}</p>}
      </div>
      <button
        type="button"
        onClick={alternar}
        disabled={salvando}
        className={`rounded-md px-4 py-2 text-sm font-medium text-white transition disabled:opacity-50 ${
          aberta ? "bg-red-600 hover:bg-red-700" : "bg-forest-700 hover:bg-forest-800"
        }`}
      >
        {salvando ? "Salvando..." : aberta ? "Encerrar inscrições" : "Reabrir inscrições"}
      </button>
    </div>
  );
}
