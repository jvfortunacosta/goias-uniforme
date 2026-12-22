"use client";

import { campoTexto } from "@/components/AdminUi";
import { MODALIDADES, UNIDADES } from "@/lib/playbook";

export type DadosVideo = { titulo: string; descricao: string; modalidade: string; unidades: string[] };

export function CamposVideo({ dados, aoMudar }: { dados: DadosVideo; aoMudar: (d: DadosVideo) => void }) {
  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium">
        Título
        <input
          required
          maxLength={100}
          value={dados.titulo}
          onChange={(e) => aoMudar({ ...dados, titulo: e.target.value })}
          className={`${campoTexto} mt-1`}
        />
      </label>
      <label className="block text-sm font-medium">
        Modalidade
        <select value={dados.modalidade} onChange={(e) => aoMudar({ ...dados, modalidade: e.target.value })} className={`${campoTexto} mt-1`}>
          {MODALIDADES.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="text-sm font-medium">Quem pode ver</legend>
        <p className="text-sm text-painel-suave">Sem marcar nada, todos da modalidade veem.</p>
        <div className="flex flex-wrap gap-x-6">
          {UNIDADES.map((u) => (
            <label key={u.valor} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
              <input
                type="checkbox"
                className="h-5 w-5 accent-forest-500"
                checked={dados.unidades.includes(u.valor)}
                onChange={() =>
                  aoMudar({
                    ...dados,
                    unidades: dados.unidades.includes(u.valor)
                      ? dados.unidades.filter((x) => x !== u.valor)
                      : [...dados.unidades, u.valor],
                  })
                }
              />
              {u.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-medium">
        Descrição (opcional)
        <textarea
          rows={2}
          maxLength={1000}
          value={dados.descricao}
          onChange={(e) => aoMudar({ ...dados, descricao: e.target.value })}
          className={`${campoTexto} mt-1 py-2.5`}
        />
      </label>
    </div>
  );
}
