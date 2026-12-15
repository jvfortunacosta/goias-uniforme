"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type Tipo = "loja" | "seletiva";

const TEXTOS: Record<
  Tipo,
  { titulo: string; abertas: string; encerradas: string; acaoAbrir: string; acaoFechar: string; efeitoFechar: string; efeitoAbrir: string }
> = {
  loja: {
    titulo: "Vendas da loja",
    abertas: "Vendas abertas",
    encerradas: "Vendas encerradas",
    acaoAbrir: "Abrir vendas",
    acaoFechar: "Encerrar vendas",
    efeitoFechar: "A loja para de aceitar pedidos e mostra a mensagem de encerramento.",
    efeitoAbrir: "A loja volta a aceitar pedidos e pagamentos.",
  },
  seletiva: {
    titulo: "Inscrições da seletiva",
    abertas: "Inscrições abertas",
    encerradas: "Inscrições encerradas",
    acaoAbrir: "Reabrir inscrições",
    acaoFechar: "Encerrar inscrições",
    efeitoFechar: "O formulário sai do site e ninguém mais consegue se inscrever nem pagar.",
    efeitoAbrir: "O formulário volta a aparecer no site e na home, e qualquer pessoa pode se inscrever e pagar.",
  },
};

// Datas sempre no horário de Brasília (UTC-3, sem horário de verão), pra
// servidor e navegador mostrarem o mesmo valor.
function paraCampo(iso: string | null) {
  if (!iso) return "";
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  return `${v("year")}-${v("month")}-${v("day")}T${v("hour")}:${v("minute")}`;
}

function doCampo(valor: string) {
  return valor ? new Date(`${valor}:00-03:00`).toISOString() : null;
}

const dataHoraLonga = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export function JanelaAberturaControle({
  tipo,
  aberta,
  dataLimite,
  mensagem,
  compacto = false,
}: {
  tipo: Tipo;
  /** Chave ligada/desligada (sem considerar a data limite). */
  aberta: boolean;
  dataLimite: string | null;
  mensagem: string;
  /** Uma coluna só, pra caber no painel lateral. */
  compacto?: boolean;
}) {
  const textos = TEXTOS[tipo];
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [campoData, setCampoData] = useState(paraCampo(dataLimite));
  const [campoMensagem, setCampoMensagem] = useState(mensagem);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [agora, setAgora] = useState<number | null>(null);

  useEffect(() => {
    setAgora(Date.now());
  }, [aberta, dataLimite]);

  useEffect(() => {
    setCampoData(paraCampo(dataLimite));
    setCampoMensagem(mensagem);
  }, [dataLimite, mensagem]);

  const limiteVencido = dataLimite !== null && agora !== null && Date.parse(dataLimite) < agora;
  const abertaAgora = aberta && !limiteVencido;
  const alterado = campoData !== paraCampo(dataLimite) || campoMensagem.trim() !== mensagem;

  async function enviar(dados: { aberta: boolean; dataLimite: string | null; mensagem: string }) {
    const corpo =
      tipo === "loja"
        ? { vendasAbertas: dados.aberta, dataLimite: dados.dataLimite, mensagemEncerramento: dados.mensagem }
        : { aberta: dados.aberta, dataLimite: dados.dataLimite, mensagemEncerramento: dados.mensagem };
    const res = await fetch(tipo === "loja" ? "/api/admin/config" : "/api/admin/seletiva/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    if (!res.ok) return "Não foi possível salvar. Tente novamente.";
    router.refresh();
    return null;
  }

  async function salvarDetalhes(e: React.FormEvent) {
    e.preventDefault();
    if (!campoMensagem.trim()) {
      setAviso({ tipo: "erro", texto: "Escreva a mensagem de encerramento." });
      return;
    }
    setSalvando(true);
    setAviso(null);
    try {
      const erro = await enviar({ aberta, dataLimite: doCampo(campoData), mensagem: campoMensagem.trim() });
      setAviso(erro ? { tipo: "erro", texto: erro } : { tipo: "ok", texto: "Alterações salvas." });
    } catch {
      setAviso({ tipo: "erro", texto: "Falha de conexão. Tente novamente." });
    } finally {
      setSalvando(false);
    }
  }

  const idBase = `janela-${tipo}`;

  return (
    <section
      aria-labelledby={`${idBase}-titulo`}
      className="rounded-2xl border border-painel-linha bg-white"
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-t-2xl border-b p-4 ${
          abertaAgora ? "border-forest-200 bg-forest-50" : "border-slate-200 bg-slate-50"
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${abertaAgora ? "bg-pitch-600" : "bg-slate-500"}`}
          />
          <div>
            <h2 id={`${idBase}-titulo`} className="text-xs font-medium text-slate-600">
              {textos.titulo}
            </h2>
            <p className="font-heading text-lg font-bold text-ink" role="status">
              {abertaAgora ? textos.abertas : textos.encerradas}
            </p>
            <p className="text-sm text-slate-600">
              {abertaAgora && dataLimite && `Fecham sozinhas em ${dataHoraLonga.format(new Date(dataLimite))}.`}
              {abertaAgora && !dataLimite && "Sem data limite: ficam abertas até alguém encerrar."}
              {!abertaAgora && limiteVencido && aberta && `Fecharam sozinhas em ${dataHoraLonga.format(new Date(dataLimite!))}.`}
              {!abertaAgora && !aberta && "Encerradas manualmente."}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={aberta}
          aria-labelledby={`${idBase}-titulo`}
          onClick={() => setConfirmando(true)}
          className="group inline-flex min-h-11 items-center gap-3 rounded-full px-1 text-sm font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2"
        >
          <span
            aria-hidden="true"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 transition-colors ${
              aberta ? "border-forest-700 bg-forest-700" : "border-slate-500 bg-slate-200"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                aberta ? "translate-x-[1.35rem]" : "translate-x-0.5"
              }`}
            />
          </span>
          {aberta ? "Ligado" : "Desligado"}
        </button>
      </div>

      <form onSubmit={salvarDetalhes} className={`grid gap-4 p-4 ${compacto ? "" : "md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]"}`}>
        <div>
          <label htmlFor={`${idBase}-data`} className="mb-1 block text-sm font-medium text-ink">
            Data limite <span className="font-normal text-slate-600">(opcional)</span>
          </label>
          <input
            id={`${idBase}-data`}
            type="datetime-local"
            value={campoData}
            onChange={(e) => setCampoData(e.target.value)}
            aria-describedby={`${idBase}-data-ajuda`}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
          />
          <p id={`${idBase}-data-ajuda`} className="mt-1 text-xs text-slate-600">
            Horário de Brasília. Depois dessa data fecha sozinho, mesmo ligado.
            {campoData && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setCampoData("")}
                  className="font-medium text-forest-700 underline underline-offset-2"
                >
                  Remover data
                </button>
              </>
            )}
          </p>
        </div>
        <div>
          <label htmlFor={`${idBase}-mensagem`} className="mb-1 block text-sm font-medium text-ink">
            Mensagem de encerramento
          </label>
          <textarea
            id={`${idBase}-mensagem`}
            rows={3}
            value={campoMensagem}
            onChange={(e) => setCampoMensagem(e.target.value)}
            aria-describedby={`${idBase}-mensagem-ajuda`}
            className="w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
          />
          <p id={`${idBase}-mensagem-ajuda`} className="mt-1 text-xs text-slate-600">
            Aparece no site quando estiver encerrado.
          </p>
        </div>
        <div className={`flex flex-wrap items-center gap-3 ${compacto ? "" : "md:col-span-2"}`}>
          <button
            type="submit"
            disabled={!alterado || salvando}
            aria-busy={salvando}
            className="min-h-11 rounded-md bg-forest-700 px-4 text-sm font-medium text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {salvando ? "Salvando..." : "Salvar alterações"}
          </button>
          <span role="status" className={`text-sm ${aviso?.tipo === "erro" ? "text-red-700" : "text-forest-700"}`}>
            {aviso?.texto}
          </span>
        </div>
      </form>

      <ConfirmDialog
        aberto={confirmando}
        titulo={aberta ? `${textos.acaoFechar}?` : `${textos.acaoAbrir}?`}
        descricao={
          <>
            {aberta ? textos.efeitoFechar : textos.efeitoAbrir}
            {!aberta && limiteVencido && (
              <span className="mt-2 block font-medium text-amber-800">
                A data limite já passou: remova ou mude a data pra abrir de verdade.
              </span>
            )}
          </>
        }
        rotuloConfirmar={aberta ? textos.acaoFechar : textos.acaoAbrir}
        perigo={aberta}
        aoConfirmar={() => enviar({ aberta: !aberta, dataLimite, mensagem })}
        aoFechar={() => setConfirmando(false)}
      />
    </section>
  );
}
