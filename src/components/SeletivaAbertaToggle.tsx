"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export function SeletivaAbertaToggle({ aberta }: { aberta: boolean }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);

  async function alternar() {
    const res = await fetch("/api/admin/seletiva/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aberta: !aberta }),
    });
    if (!res.ok) return "Não foi possível salvar. Tente novamente.";
    router.refresh();
  }

  return (
    <div
      className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 ${
        aberta ? "border-forest-200 bg-forest-50" : "border-slate-200 bg-slate-50"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${aberta ? "bg-pitch-600" : "bg-slate-500"}`}
        />
        <div>
          <p className="text-sm font-semibold text-ink">
            Inscrições {aberta ? "abertas" : "encerradas"}
          </p>
          <p className="text-xs text-slate-600">
            {aberta
              ? "O formulário está no site e aceitando inscrições."
              : "O site mostra que a seletiva foi encerrada e não aceita novas inscrições."}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className={`min-h-11 rounded-md border bg-white px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
          aberta
            ? "border-red-300 text-red-700 hover:bg-red-50"
            : "border-slate-300 text-forest-700 hover:bg-slate-50"
        }`}
      >
        {aberta ? "Encerrar inscrições" : "Reabrir inscrições"}
      </button>

      <ConfirmDialog
        aberto={confirmando}
        titulo={aberta ? "Encerrar as inscrições?" : "Reabrir as inscrições?"}
        descricao={
          aberta
            ? "O formulário sai do site e ninguém mais consegue se inscrever nem pagar. Dá pra reabrir depois."
            : "O formulário volta a aparecer no site e na home, e qualquer pessoa pode se inscrever e pagar."
        }
        rotuloConfirmar={aberta ? "Encerrar inscrições" : "Reabrir inscrições"}
        perigo={aberta}
        aoConfirmar={alternar}
        aoFechar={() => setConfirmando(false)}
      />
    </div>
  );
}
