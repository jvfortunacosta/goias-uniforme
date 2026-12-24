"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, botaoSecundario, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { LIMITES_CALL_SHEET } from "@/lib/callSheet";
import { MODALIDADES, type Modalidade } from "@/lib/playbook";

export type ItemCallSheet = { id: string; nome: string; modalidade: Modalidade; blocos: number; jogadas: number; mudou: string };

export function CallSheetLista({ itens, url, base, modalidadeInicial }: { itens: ItemCallSheet[]; url: string; base: string; modalidadeInicial: Modalidade }) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [modalidade, setModalidade] = useState(modalidadeInicial);
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function pedir(caminho: string, metodo: string, dados?: unknown): Promise<{ id?: string } | null> {
    setOcupado(true);
    setErro(null);
    const r = await fetch(caminho, { method: metodo, headers: { "Content-Type": "application/json" }, body: dados ? JSON.stringify(dados) : undefined }).catch(() => null);
    const corpo = await r?.json().catch(() => null);
    setOcupado(false);
    if (r?.ok) return corpo ?? {};
    setErro(corpo?.error ?? "Não deu certo. Confira a internet e tente de novo.");
    return null;
  }
  async function criar(dados: unknown) {
    const nova = await pedir(url, "POST", dados);
    if (nova?.id) router.push(`${base}/${nova.id}`);
  }

  return (
    <div className="space-y-6">
      <form
        className={`grid items-end gap-3 p-5 sm:grid-cols-[1fr_auto_auto] ${cartao}`}
        onSubmit={(e) => {
          e.preventDefault();
          criar({ nome, modalidade });
        }}
      >
        <div>
          <label htmlFor="nova-cs" className="mb-1 block text-sm font-medium">Nova call sheet</label>
          <input id="nova-cs" required value={nome} maxLength={LIMITES_CALL_SHEET.nome} placeholder="Ex.: Semifinal, ataque" onChange={(e) => setNome(e.target.value)} className={campoTexto} />
        </div>
        <select aria-label="Modalidade" value={modalidade} onChange={(e) => setModalidade(e.target.value as Modalidade)} className={campoTexto}>
          {MODALIDADES.map((m) => <option key={m.valor} value={m.valor}>{m.label}</option>)}
        </select>
        <button type="submit" disabled={ocupado} className={botaoPrimario}>Criar</button>
      </form>
      {erro && <p role="alert" className="text-sm font-semibold text-red-700">{erro}</p>}
      {itens.length > 0 && (
        <section aria-labelledby="cs-suas">
          <h2 id="cs-suas" className={`mb-3 ${tituloSecao}`}>Call sheets do time</h2>
          <ul className={`divide-y divide-painel-linha ${cartao}`}>
            {itens.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 px-5 py-3">
                <div className="min-w-48 flex-1">
                  <Link href={`${base}/${c.id}`} className="inline-flex min-h-11 items-center font-semibold hover:underline">{c.nome}</Link>
                  <p className="text-sm text-painel-suave">
                    {[MODALIDADES.find((m) => m.valor === c.modalidade)?.label, `${c.blocos} ${c.blocos === 1 ? "bloco" : "blocos"}`, `${c.jogadas} ${c.jogadas === 1 ? "jogada" : "jogadas"}`, c.mudou].join(" · ")}
                  </p>
                </div>
                {apagando === c.id ? (
                  <>
                    <button type="button" disabled={ocupado} onClick={async () => { if (await pedir(`${url}/${c.id}`, "DELETE")) { setApagando(null); router.refresh(); } }} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:underline">Apagar mesmo</button>
                    <button type="button" onClick={() => setApagando(null)} className={botaoSecundario}>Cancelar</button>
                  </>
                ) : (
                  <>
                    <button type="button" disabled={ocupado} onClick={() => criar({ copiarDe: c.id })} className={botaoSecundario} aria-label={`Copiar ${c.nome}`}>Copiar</button>
                    <button type="button" onClick={() => setApagando(c.id)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:underline" aria-label={`Apagar ${c.nome}`}>Apagar</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
