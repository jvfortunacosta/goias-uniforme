"use client";

import { useState } from "react";
import { botaoSecundario } from "@/components/AdminUi";

export function BotaoCopiar({ texto, children, className = botaoSecundario }: { texto: string; children: React.ReactNode; className?: string }) {
  const [estado, setEstado] = useState<"" | "ok" | "erro">("");
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setEstado("ok");
        } catch {
          setEstado("erro");
        }
        setTimeout(() => setEstado(""), 2500);
      }}
    >
      <span aria-live="polite">{estado === "ok" ? "Copiado" : estado === "erro" ? "Copie na mão" : children}</span>
    </button>
  );
}
