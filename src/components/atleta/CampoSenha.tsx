"use client";

import { useState } from "react";
import { campoTexto } from "@/components/AdminUi";
import { SENHA_ATLETA_MINIMA } from "@/lib/senha";

export function CampoSenha({
  rotulo,
  valor,
  aoMudar,
  erro,
  nova = false,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  /** Senha sendo criada: mostra a regra e pede para o navegador guardar. */
  nova?: boolean;
}) {
  const [visivel, setVisivel] = useState(false);
  const descricao = [nova && "senha-ajuda", erro && "senha-erro"].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor="senha" className="mb-1 block text-sm font-medium">
        {rotulo}
      </label>
      <div className="relative">
        <input
          id="senha"
          name="senha"
          type={visivel ? "text" : "password"}
          autoComplete={nova ? "new-password" : "current-password"}
          autoCapitalize="none"
          spellCheck={false}
          required
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descricao || undefined}
          className={`${campoTexto} !pr-24 !text-base ${erro ? "!border-red-600" : ""}`}
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-pressed={visivel}
          aria-label={visivel ? "Esconder senha" : "Mostrar senha"}
          className="absolute right-1 top-1/2 min-h-11 -translate-y-1/2 rounded-lg px-3 text-sm font-medium text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          {visivel ? "Esconder" : "Mostrar"}
        </button>
      </div>
      {nova && (
        <p id="senha-ajuda" className="mt-1 text-sm text-painel-suave">
          Pelo menos {SENHA_ATLETA_MINIMA} caracteres. Não use a mesma senha do seu e-mail.
        </p>
      )}
      {erro && (
        <p id="senha-erro" className="mt-1 text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}
