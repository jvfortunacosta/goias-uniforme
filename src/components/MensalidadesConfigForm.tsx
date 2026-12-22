"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { botaoPrimario, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";
import { centavosDe, textoDeCentavos } from "@/lib/format";

type Plano = { id: string; nome: string; valorCents: number; atletas: number };

export function MensalidadesConfigForm({
  planos,
  diaVencimento,
  cobrancaAutomatica,
  debitoAutomatico,
  podeLigar,
}: {
  planos: Plano[];
  diaVencimento: number;
  cobrancaAutomatica: boolean;
  debitoAutomatico: boolean;
  /** Sem o Asaas conectado não há link pra mandar, então a chave fica travada. */
  podeLigar: boolean;
}) {
  const router = useRouter();
  const [valores, setValores] = useState(() =>
    Object.fromEntries(planos.map((p) => [p.id, textoDeCentavos(p.valorCents)]))
  );
  const [dia, setDia] = useState(String(diaVencimento));
  const [automatica, setAutomatica] = useState(cobrancaAutomatica);
  const [debito, setDebito] = useState(debitoAutomatico);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const lista = planos.map((p) => ({ id: p.id, nome: p.nome, valorCents: centavosDe(valores[p.id]) }));
    const invalido = lista.find((p) => p.valorCents === null || p.valorCents < 500);
    if (invalido) {
      setAviso({ tipo: "erro", texto: `Confira o valor de ${invalido.nome}: use pelo menos R$ 5,00.` });
      return;
    }
    setSalvando(true);
    setAviso(null);
    const r = await enviarJson("PUT", "/api/admin/mensalidades/config", {
      diaVencimento: Number(dia),
      cobrancaAutomatica: automatica,
      debitoAutomatico: debito,
      planos: lista,
    });
    setSalvando(false);
    setAviso(r.ok ? { tipo: "ok", texto: "Configuração salva." } : { tipo: "erro", texto: r.erro });
    if (r.ok) router.refresh();
  }

  return (
    <form onSubmit={salvar} className="space-y-5">
      <section aria-labelledby="config-valores" className={`p-5 sm:p-6 ${cartao}`}>
        <h2 id="config-valores" className={tituloSecao}>
          Valores e vencimento
        </h2>
        <div className="mt-3 divide-y divide-painel-linha">
          {planos.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-4 py-3">
              <label htmlFor={`valor-${p.id}`} className="min-w-0 text-[15px] font-medium">
                {p.nome}
                <span className="block text-[13px] font-normal text-painel-suave">
                  {p.atletas === 1 ? "1 atleta" : `${p.atletas} atletas`}
                </span>
              </label>
              <div className="relative w-36 shrink-0">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-painel-suave">R$</span>
                <input
                  id={`valor-${p.id}`}
                  inputMode="decimal"
                  autoComplete="off"
                  value={valores[p.id]}
                  onChange={(e) => setValores((v) => ({ ...v, [p.id]: e.target.value }))}
                  className={`${campoTexto} pl-10 text-right tabular-nums`}
                />
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between gap-4 py-3">
            <label htmlFor="config-dia" className="text-[15px] font-medium">
              Vence todo dia
            </label>
            <select
              id="config-dia"
              value={dia}
              onChange={(e) => setDia(e.target.value)}
              className={`${campoTexto} !w-36 shrink-0`}
            >
              {Array.from({ length: 28 }, (_, i) => (
                <option key={i + 1}>{i + 1}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-sm text-painel-suave">As mudanças valem para os meses que ainda não foram lançados.</p>
      </section>

      <section aria-labelledby="config-automatica" className={`p-5 sm:p-6 ${cartao}`}>
        <label className={`flex items-start justify-between gap-4 ${podeLigar || automatica ? "cursor-pointer" : ""}`}>
          <span>
            <span id="config-automatica" className={`block ${tituloSecao}`}>
              Cobrança automática
            </span>
            <span className="mt-1 block text-[15px] text-painel-suave">
              {podeLigar
                ? "O site cria a mensalidade de cada mês e manda os avisos por e-mail sozinho."
                : "Disponível depois de conectar o Asaas."}
            </span>
          </span>
          <span className="relative mt-0.5 inline-flex h-7 w-12 shrink-0">
            <input
              type="checkbox"
              role="switch"
              aria-labelledby="config-automatica"
              className="peer absolute inset-0 z-10 cursor-[inherit] opacity-0"
              checked={automatica}
              disabled={!podeLigar && !automatica}
              onChange={(e) => setAutomatica(e.target.checked)}
            />
            <span className="absolute inset-0 rounded-full bg-[#8a968e] transition-colors peer-checked:bg-forest-500 peer-focus-visible:ring-2 peer-focus-visible:ring-forest-500 peer-focus-visible:ring-offset-2 peer-disabled:opacity-40" />
            <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform peer-checked:translate-x-5" />
          </span>
        </label>
        <p className="mt-4 text-sm font-medium">Quando o aviso sai</p>
        <ol className="mt-2 flex flex-wrap gap-2 text-sm">
          {["5 dias antes", "1 dia antes", "No vencimento", "3 dias depois", "7 dias depois"].map((t) => (
            <li key={t} className="rounded-lg bg-painel-fundo px-3 py-2">
              {t}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-painel-suave">Sai de manhã, a partir das 9h. Quem já pagou não recebe.</p>
      </section>

      <section aria-labelledby="config-debito" className={`p-5 sm:p-6 ${cartao}`}>
        <label className={`flex items-start justify-between gap-4 ${podeLigar || debito ? "cursor-pointer" : ""}`}>
          <span>
            <span id="config-debito" className={`block ${tituloSecao}`}>
              Débito automático no cartão
            </span>
            <span className="mt-1 block text-[15px] text-painel-suave">
              {podeLigar
                ? "Mostra na área do atleta a opção de cadastrar o cartão e pagar sozinho todo mês. Quem já ligou continua no débito se você desligar aqui."
                : "Disponível depois de conectar o Asaas."}
            </span>
          </span>
          <span className="relative mt-0.5 inline-flex h-7 w-12 shrink-0">
            <input
              type="checkbox"
              role="switch"
              aria-labelledby="config-debito"
              className="peer absolute inset-0 z-10 cursor-[inherit] opacity-0"
              checked={debito}
              disabled={!podeLigar && !debito}
              onChange={(e) => setDebito(e.target.checked)}
            />
            <span className="absolute inset-0 rounded-full bg-[#8a968e] transition-colors peer-checked:bg-forest-500 peer-focus-visible:ring-2 peer-focus-visible:ring-forest-500 peer-focus-visible:ring-offset-2 peer-disabled:opacity-40" />
            <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform peer-checked:translate-x-5" />
          </span>
        </label>
        <p className="mt-3 text-sm text-painel-suave">
          O cartão é digitado na página do Asaas, e o site não vê o número. Antes de ligar, cadastre no aviso de
          pagamento do Asaas também os eventos de assinatura.
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          {salvando ? "Salvando..." : "Salvar configuração"}
        </button>
        <p
          role={aviso?.tipo === "erro" ? "alert" : "status"}
          className={`text-[15px] ${aviso?.tipo === "erro" ? "text-red-700" : "font-medium text-forest-500"}`}
        >
          {aviso?.texto}
        </p>
      </div>
    </form>
  );
}
