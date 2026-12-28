"use client";

import { useState } from "react";
import { cartao, tituloSecao } from "@/components/AdminUi";
import { CampoDeRotas } from "@/components/sala/CampoDeRotas";
import type { Modalidade } from "@/lib/playbook";
import { ARVORES } from "@/lib/rotas";

/** A árvore inteira. Tocou numa rota, ela corre e a explicação aparece. */
export function LivroDeRotas({ modalidade }: { modalidade: Modalidade }) {
  const [numero, setNumero] = useState(0);
  const arvore = ARVORES[modalidade];
  const rota = arvore[numero];
  return (
    <section aria-labelledby="livro">
      <h2 id="livro" className={tituloSecao}>Livro de rotas</h2>
      <p className="mb-4 mt-1 text-[15px] text-painel-suave">Toque numa rota para ver ela correr.</p>
      <div className={`grid overflow-hidden md:grid-cols-[1.35fr_1fr] ${cartao}`}>
        <div className="flex items-center bg-forest-800"><CampoDeRotas arvore modalidade={modalidade} rota={rota} aoEscolher={setNumero} titulo={`Árvore de rotas com a ${rota.nome} em destaque`} className="block w-full" /></div>
        <div className="flex flex-col gap-5 p-5">
          <div aria-live="polite" className="min-h-[11.5rem]">
            <p className="text-sm font-semibold text-forest-500">Rota {rota.numero}</p>
            <h3 className="font-heading text-2xl font-bold leading-tight">{rota.nome}</h3>
            <p className="mt-2 text-[15px]">{rota.caminho}</p>
            <p className="mt-2 text-[15px] text-painel-suave"><strong className="font-semibold text-painel-tinta">Dica:</strong> {rota.dica}</p>
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {arvore.map((r) => (
              <li key={r.numero}>
                <button type="button" aria-pressed={r.numero === numero} onClick={() => setNumero(r.numero)} className={`flex min-h-11 w-full items-center gap-2 rounded-lg border px-2.5 text-left text-sm leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${r.numero === numero ? "border-forest-500 bg-painel-realce font-bold" : "border-painel-controle bg-white font-medium hover:bg-painel-fundo"}`}>
                  <span className="w-3 shrink-0 text-center font-bold tabular-nums text-forest-500">{r.numero}</span>{r.nome}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
