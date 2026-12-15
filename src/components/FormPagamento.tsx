"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { botaoPrimario, campoTexto } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";
import { formatCents } from "@/lib/format";
import { FORMAS_PAGAMENTO, maiuscula, mesEAno } from "@/lib/mensalidades";

export type MesAberto = { id: string; competencia: string; valorCents: number; atrasada: boolean };

/** Pagamento que chegou fora do site: dinheiro, Pix na conta do time. */
export function FormPagamento({
  atletaId,
  meses,
  hoje,
  aoSalvar,
}: {
  atletaId: string;
  meses: MesAberto[];
  hoje: string;
  aoSalvar: () => void;
}) {
  const router = useRouter();
  const [ids, setIds] = useState<string[]>(() => {
    const atrasados = meses.filter((m) => m.atrasada);
    return (atrasados.length ? atrasados : meses.slice(0, 1)).map((m) => m.id);
  });
  const [dia, setDia] = useState(hoje);
  const [forma, setForma] = useState<string>("pix");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const total = meses.filter((m) => ids.includes(m.id)).reduce((t, m) => t + m.valorCents, 0);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    const r = await enviarJson("POST", `/api/admin/atletas/${atletaId}/pagamentos`, { ids, dia, forma });
    setSalvando(false);
    // Mesmo com erro, parte dos meses pode ter entrado.
    router.refresh();
    if (r.ok) aoSalvar();
    else setErro(r.erro);
  }

  return (
    <form onSubmit={salvar} className="space-y-5">
      {meses.length > 1 ? (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">O que foi pago</legend>
          <div className="max-h-56 divide-y divide-painel-linha overflow-y-auto rounded-xl border border-painel-linha">
            {meses.map((m) => (
              <label key={m.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 text-[15px]">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-forest-500"
                  checked={ids.includes(m.id)}
                  onChange={() => setIds((v) => (v.includes(m.id) ? v.filter((x) => x !== m.id) : [...v, m.id]))}
                />
                <span className="flex-1">{maiuscula(mesEAno(m.competencia))}</span>
                <span className="tabular-nums text-painel-suave">{formatCents(m.valorCents)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-[15px]">
          {maiuscula(mesEAno(meses[0].competencia))}, <strong>{formatCents(meses[0].valorCents)}</strong>
        </p>
      )}

      <div>
        <label htmlFor="pagamento-dia" className="mb-1 block text-sm font-medium">
          Dia do pagamento
        </label>
        <input
          id="pagamento-dia"
          type="date"
          required
          max={hoje}
          value={dia}
          onChange={(e) => setDia(e.target.value)}
          className={campoTexto}
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Como pagou</legend>
        <div className="flex flex-wrap gap-2">
          {FORMAS_PAGAMENTO.map((f) => (
            <label
              key={f.valor}
              className="relative inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-painel-controle px-4 text-sm font-medium has-[:checked]:border-forest-500 has-[:checked]:bg-painel-realce has-[:checked]:font-semibold has-[:checked]:text-forest-500 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest-500"
            >
              <input
                type="radio"
                name="forma"
                value={f.valor}
                checked={forma === f.valor}
                onChange={() => setForma(f.valor)}
                className="sr-only"
              />
              {f.label}
            </label>
          ))}
        </div>
      </fieldset>

      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
      <button type="submit" disabled={salvando || ids.length === 0} className={`${botaoPrimario} w-full`}>
        {salvando ? "Registrando..." : `Registrar ${formatCents(total)}`}
      </button>
    </form>
  );
}
