"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPerigo, botaoPrimario, botaoSecundario, campoTexto, cartao, Selo, tituloSecao } from "@/components/AdminUi";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { MesAberto } from "@/components/FormPagamento";
import { Janela } from "@/components/Janela";
import { dividirEmParcelas, MAX_PARCELAS } from "@/lib/acordoRegras";
import { enviarJson } from "@/lib/enviarJson";
import { centavosDe, formatCents, textoDeCentavos } from "@/lib/format";
import { diaCompleto, FORMAS_PAGAMENTO, maiuscula, mesEAno, rotuloForma } from "@/lib/mensalidades";

export type AcordoNaFicha = {
  id: string;
  status: string;
  totalCents: number;
  parcelas: { id: string; numero: number; valorCents: number; vencimento: string; status: string; pagoEm: string | null; forma: string | null }[];
};

function FormAcordo({ atletaId, atrasadas, hoje, aoSalvar }: { atletaId: string; atrasadas: MesAberto[]; hoje: string; aoSalvar: () => void }) {
  const router = useRouter();
  const [ids, setIds] = useState(atrasadas.map((m) => m.id));
  const [valor, setValor] = useState<string | null>(null);
  const [parcelas, setParcelas] = useState(Math.min(3, Math.max(1, atrasadas.length)));
  const [primeiro, setPrimeiro] = useState(hoje);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const devido = atrasadas.filter((m) => ids.includes(m.id)).reduce((t, m) => t + m.valorCents, 0);
  // Acompanha a soma dos meses até alguém digitar outro valor.
  const totalCents = valor === null ? devido : centavosDe(valor);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (totalCents === null) return setErro("Digite um valor, como 150,00.");
    setSalvando(true);
    setErro(null);
    const r = await enviarJson("POST", `/api/admin/atletas/${atletaId}/acordos`, {
      mensalidadeIds: ids,
      totalCents,
      parcelas,
      primeiroVencimento: primeiro,
    });
    setSalvando(false);
    router.refresh();
    if (r.ok) aoSalvar();
    else setErro(r.erro);
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Meses que entram</legend>
        <div className="max-h-48 divide-y divide-painel-linha overflow-y-auto rounded-xl border border-painel-linha">
          {atrasadas.map((m) => (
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
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          Total combinado (R$)
          <input
            inputMode="decimal"
            value={valor ?? textoDeCentavos(devido)}
            onChange={(e) => setValor(e.target.value)}
            className={`${campoTexto} mt-1`}
          />
        </label>
        <label className="text-sm font-medium">
          Parcelas
          <select value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))} className={`${campoTexto} mt-1`}>
            {Array.from({ length: MAX_PARCELAS }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}x
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium">
        Primeiro vencimento
        <input type="date" required min={hoje} value={primeiro} onChange={(e) => setPrimeiro(e.target.value)} className={`${campoTexto} mt-1`} />
      </label>
      {totalCents !== null && totalCents > 0 && (
        <p className="text-sm text-painel-suave">
          {parcelas}x de {formatCents(dividirEmParcelas(totalCents, parcelas)[0])}, uma por mês. Os links de pagamento antigos desses
          meses deixam de valer.
        </p>
      )}
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
      <button type="submit" disabled={salvando || ids.length === 0} className={`${botaoPrimario} w-full`}>
        {salvando ? "Salvando..." : "Fazer acordo"}
      </button>
    </form>
  );
}

export function AcordosDoAtleta({
  atletaId,
  acordos,
  atrasadas,
  hoje,
}: {
  atletaId: string;
  acordos: AcordoNaFicha[];
  atrasadas: MesAberto[];
  hoje: string;
}) {
  const router = useRouter();
  const [novo, setNovo] = useState(false);
  const [pagando, setPagando] = useState<AcordoNaFicha["parcelas"][number] | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [dia, setDia] = useState(hoje);
  const [forma, setForma] = useState("pix");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    const r = await enviarJson("POST", `/api/admin/acordos/parcelas/${pagando!.id}`, { acao: "pagar", dia, forma });
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    setPagando(null);
    router.refresh();
  }
  async function copiar(id: string) {
    setAviso("Gerando o link...");
    const r = await enviarJson<{ link: string }>("POST", `/api/admin/acordos/parcelas/${id}`, { acao: "link" });
    if (!r.ok) return setAviso(r.erro);
    await navigator.clipboard.writeText(r.dados.link).then(
      () => setAviso("Link da parcela copiado."),
      () => setAviso(r.dados.link)
    );
  }

  if (acordos.length === 0 && atrasadas.length === 0) return null;
  return (
    <section aria-labelledby="ficha-acordos" className={`mb-6 p-5 ${cartao}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ficha-acordos" className={tituloSecao}>
          Acordos
        </h2>
        {atrasadas.length > 0 && (
          <button type="button" onClick={() => setNovo(true)} className={botaoSecundario}>
            Fazer acordo
          </button>
        )}
      </div>
      {acordos.length === 0 && <p className="mt-1 text-[15px] text-painel-suave">Junte os meses atrasados e divida em parcelas.</p>}
      {acordos.map((a) => (
        <div key={a.id} className="mt-4 border-t border-painel-linha pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2.5 font-semibold">
              {formatCents(a.totalCents)} em {a.parcelas.length}x
              <Selo tom={a.status === "quitado" ? "sucesso" : a.status === "ativo" ? "info" : "neutro"}>
                {a.status === "quitado" ? "Quitado" : a.status === "ativo" ? "Em andamento" : "Cancelado"}
              </Selo>
            </p>
            {a.status === "ativo" && (
              <button type="button" onClick={() => setCancelando(a.id)} className={botaoPerigo}>
                Cancelar acordo
              </button>
            )}
          </div>
          {a.status !== "cancelado" && (
            <ul className="mt-2 divide-y divide-painel-linha">
              {a.parcelas.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[15px]">
                  <span>
                    Parcela {p.numero}, {formatCents(p.valorCents)}
                    <span className={`block text-sm ${p.status === "aberta" && p.vencimento < hoje ? "font-medium text-[#9b1c14]" : "text-painel-suave"}`}>
                      {p.pagoEm
                        ? `${rotuloForma(p.forma) ?? "Paga"} em ${diaCompleto(p.pagoEm)}`
                        : `${p.vencimento < hoje ? "Venceu" : "Vence"} em ${diaCompleto(p.vencimento)}`}
                    </span>
                  </span>
                  {p.status === "aberta" && (
                    <span className="flex gap-2">
                      <button type="button" onClick={() => copiar(p.id)} className={botaoSecundario}>
                        Copiar link
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setErro(null);
                          setPagando(p);
                        }}
                        className={botaoSecundario}
                      >
                        Registrar pagamento
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      <p role="status" className="mt-2 break-all text-sm text-painel-suave">
        {aviso}
      </p>

      <Janela aberta={novo} titulo="Fazer acordo" aoFechar={() => setNovo(false)}>
        <FormAcordo atletaId={atletaId} atrasadas={atrasadas} hoje={hoje} aoSalvar={() => setNovo(false)} />
      </Janela>
      <Janela aberta={pagando !== null} titulo={`Parcela ${pagando?.numero ?? ""}`} aoFechar={() => setPagando(null)}>
        <form onSubmit={pagar} className="space-y-4">
          <p className="font-semibold">{formatCents(pagando?.valorCents ?? 0)}</p>
          <label className="block text-sm font-medium">
            Dia do pagamento
            <input type="date" required max={hoje} value={dia} onChange={(e) => setDia(e.target.value)} className={`${campoTexto} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Como pagou
            <select value={forma} onChange={(e) => setForma(e.target.value)} className={`${campoTexto} mt-1`}>
              {FORMAS_PAGAMENTO.map((f) => (
                <option key={f.valor} value={f.valor}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          {erro && (
            <p role="alert" className="text-sm text-red-700">
              {erro}
            </p>
          )}
          <button type="submit" disabled={ocupado} className={`${botaoPrimario} w-full`}>
            {ocupado ? "Registrando..." : "Registrar pagamento"}
          </button>
        </form>
      </Janela>
      <ConfirmDialog
        aberto={cancelando !== null}
        titulo="Cancelar o acordo?"
        descricao="Os meses voltam a ser cobrados pelo valor cheio. O que já foi pago nas parcelas é descontado, começando pelo mês mais antigo."
        rotuloConfirmar="Cancelar acordo"
        perigo
        aoConfirmar={async () => {
          const r = await enviarJson("DELETE", `/api/admin/acordos/${cancelando}`);
          router.refresh();
          if (!r.ok) return r.erro;
          setCancelando(null);
        }}
        aoFechar={() => setCancelando(null)}
      />
    </section>
  );
}
