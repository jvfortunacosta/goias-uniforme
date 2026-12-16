"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatCents } from "@/lib/format";
import {
  formatarTelefone,
  linkWhatsApp,
  normalizarNome,
  type AtletaSeletiva,
  type StatusAtleta,
} from "@/lib/seletivaAtletas";
import {
  AbasFiltro,
  botaoSecundario,
  botaoVerde,
  CampoBusca,
  campoTexto,
  cartao,
  EstadoVazio,
  Selo,
} from "@/components/AdminUi";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Icone } from "@/components/Icone";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import { ItemPainel, PainelLateral, SecaoPainel } from "@/components/PainelLateral";

type FiltroStatus = "todos" | StatusAtleta | "excluidos";

const STATUS_LABELS: Record<string, string> = {
  pendente: "Aguardando pagamento",
  pago: "Pago",
  recusado: "Recusado",
  estornado: "Estornado",
};

const ORDENS = {
  recentes: { rotulo: "Inscrição: mais recentes", valor: (a: AtletaSeletiva) => -Date.parse(a.principal.criadoEm) },
  antigas: { rotulo: "Inscrição: mais antigas", valor: (a: AtletaSeletiva) => Date.parse(a.principal.criadoEm) },
  "idade-menor": { rotulo: "Idade: mais novos", valor: (a: AtletaSeletiva) => a.idade },
  "idade-maior": { rotulo: "Idade: mais velhos", valor: (a: AtletaSeletiva) => -a.idade },
  "altura-maior": { rotulo: "Altura: maiores", valor: (a: AtletaSeletiva) => -a.principal.alturaCm },
  "altura-menor": { rotulo: "Altura: menores", valor: (a: AtletaSeletiva) => a.principal.alturaCm },
  "peso-maior": { rotulo: "Peso: mais pesados", valor: (a: AtletaSeletiva) => -a.principal.pesoKg },
  "peso-menor": { rotulo: "Peso: mais leves", valor: (a: AtletaSeletiva) => a.principal.pesoKg },
} as const;

type Ordem = keyof typeof ORDENS;

const FILTROS: { valor: FiltroStatus; label: string }[] = [
  { valor: "todos", label: "Todos" },
  { valor: "pago", label: "Pagos" },
  { valor: "pendente", label: "Aguardando" },
  { valor: "recusado", label: "Recusados" },
  { valor: "estornado", label: "Estornados" },
  { valor: "excluidos", label: "Excluídos" },
];

type Toast = { mensagem: string; desfazerIds?: string[] };

async function enviarIds(acao: "excluir" | "restaurar", ids: string[]) {
  const res = await fetch(`/api/admin/seletiva/${acao}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  const data = await res.json().catch(() => ({}));
  return res.ok ? null : (data.error ?? "Não foi possível concluir. Tente novamente.");
}

function combinaComBusca(atleta: AtletaSeletiva, termo: string) {
  if (!termo) return true;
  const texto = normalizarNome(termo);
  const digitos = termo.replace(/\D/g, "");
  return atleta.tentativas.some(
    (t) =>
      normalizarNome(t.nomeCompleto).includes(texto) ||
      t.email.toLowerCase().includes(texto) ||
      (digitos.length >= 3 && t.telefone.replace(/\D/g, "").includes(digitos))
  );
}

export function SeletivaAdminLista({
  atletas,
  excluidos,
  statusInicial,
  buscaInicial,
  ordemInicial,
}: {
  atletas: AtletaSeletiva[];
  excluidos: AtletaSeletiva[];
  statusInicial: string;
  buscaInicial: string;
  ordemInicial: string;
}) {
  const [status, setStatus] = useState<FiltroStatus>(
    FILTROS.some((f) => f.valor === statusInicial) ? (statusInicial as FiltroStatus) : "todos"
  );
  const [texto, setTexto] = useState(buscaInicial);
  const [busca, setBusca] = useState(buscaInicial);
  const [aberto, setAberto] = useState<AtletaSeletiva | null>(null);
  const [paraExcluir, setParaExcluir] = useState<AtletaSeletiva | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  async function excluir(atleta: AtletaSeletiva) {
    const ids = atleta.tentativas.map((t) => t.id);
    const erro = await enviarIds("excluir", ids);
    if (erro) return erro;
    setToast({ mensagem: `Inscrição de ${atleta.principal.nomeCompleto} excluída.`, desfazerIds: ids });
    router.refresh();
  }

  async function restaurar(ids: string[], nome?: string) {
    const erro = await enviarIds("restaurar", ids);
    setToast({ mensagem: erro ?? (nome ? `Inscrição de ${nome} restaurada.` : "Inscrição restaurada.") });
    if (!erro) router.refresh();
  }
  const [ordem, setOrdem] = useState<Ordem>(
    ordemInicial in ORDENS ? (ordemInicial as Ordem) : "recentes"
  );

  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 250);
    return () => clearTimeout(t);
  }, [texto]);

  // Mantém filtros na URL pra dar pra compartilhar ou voltar pra mesma visão.
  useEffect(() => {
    const params = new URLSearchParams();
    const edicao = new URLSearchParams(window.location.search).get("edicao");
    if (edicao) params.set("edicao", edicao);
    if (status !== "todos") params.set("status", status);
    if (busca) params.set("q", busca);
    if (ordem !== "recentes") params.set("ordem", ordem);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [status, busca, ordem]);

  const contagem = useMemo(
    () => ({
      todos: atletas.length,
      pago: atletas.filter((a) => a.status === "pago").length,
      pendente: atletas.filter((a) => a.status === "pendente").length,
      recusado: atletas.filter((a) => a.status === "recusado").length,
      estornado: atletas.filter((a) => a.status === "estornado").length,
      excluidos: excluidos.length,
    }),
    [atletas, excluidos]
  );

  // Se o último excluído for restaurado, sai da visão de excluídos.
  useEffect(() => {
    if (status === "excluidos" && excluidos.length === 0) setStatus("todos");
  }, [status, excluidos.length]);

  const verExcluidos = status === "excluidos";

  const visiveis = useMemo(() => {
    const valor = ORDENS[ordem].valor;
    return (status === "excluidos" ? excluidos : atletas)
      .filter((a) => status === "todos" || status === "excluidos" || a.status === status)
      .filter((a) => combinaComBusca(a, busca))
      .sort((a, b) => valor(a) - valor(b));
  }, [atletas, excluidos, status, busca, ordem]);

  function acoes(atleta: AtletaSeletiva) {
    return (
      <AcoesAtleta
        atleta={atleta}
        excluido={verExcluidos}
        aoVerDetalhes={() => setAberto(atleta)}
        aoExcluir={() => setParaExcluir(atleta)}
        aoRestaurar={() =>
          restaurar(
            atleta.tentativas.map((t) => t.id),
            atleta.principal.nomeCompleto
          )
        }
      />
    );
  }

  return (
    <div>
      <div className={cartao}>
      <AbasFiltro
        rotulo="Situação do pagamento"
        valor={status}
        aoMudar={setStatus}
        opcoes={FILTROS.filter(
          (f) =>
            !["excluidos", "recusado", "estornado"].includes(f.valor) || contagem[f.valor] > 0 || status === f.valor
        ).map((f) => ({ ...f, total: contagem[f.valor] }))}
      />
      <div className="flex flex-wrap gap-2.5 border-b border-painel-linha px-4 py-3.5 sm:px-5">
        <CampoBusca rotulo="Buscar inscrito" exemplo="Buscar por nome, e-mail ou telefone" valor={texto} aoMudar={setTexto} />
        <select
          aria-label="Ordenar por"
          value={ordem}
          onChange={(e) => setOrdem(e.target.value as Ordem)}
          className={`${campoTexto} !w-[10.25rem] flex-none sm:!w-56`}
        >
          {Object.entries(ORDENS).map(([chave, o]) => (
            <option key={chave} value={chave}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </div>

      <p className="sr-only" role="status" aria-atomic="true">
        {visiveis.length} {visiveis.length === 1 ? "atleta encontrado" : "atletas encontrados"}
      </p>

      {visiveis.length === 0 ? (
        <SemResultado
          busca={busca}
          status={status}
          aoLimparBusca={() => {
            setTexto("");
            setBusca("");
          }}
          aoVerTodos={() => setStatus("todos")}
        />
      ) : (
        <>
          <table className="hidden w-full table-fixed text-[15px] md:table">
            <thead>
              <tr className="border-b border-painel-linha bg-painel-fundo/60 text-left text-[13px] font-semibold text-painel-suave">
                <th scope="col" className="py-2.5 pl-5 pr-3 font-semibold">Inscrito</th>
                <th scope="col" className="w-36 px-3 py-2.5 font-semibold">Pagamento</th>
                <th scope="col" className="w-[20%] px-3 py-2.5 font-semibold">Cidade</th>
                <th scope="col" className="w-24 px-3 py-2.5 font-semibold">Inscrição</th>
                <th scope="col" className="w-[7.5rem] py-2.5 pl-3 pr-4">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9edea]">
              {visiveis.map((atleta) => (
                <tr
                  key={atleta.principal.id}
                  onClick={() => setAberto(atleta)}
                  className="cursor-pointer transition-colors hover:bg-painel-fundo/70"
                >
                  <td className="py-3 pl-5 pr-3">
                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAberto(atleta);
                        }}
                        className="line-clamp-2 min-w-0 break-words rounded text-left font-semibold hover:text-forest-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                      >
                        {atleta.principal.nomeCompleto}
                      </button>
                      <AlertaDados atleta={atleta} aoAbrir={() => setAberto(atleta)} />
                    </div>
                    <Medidas atleta={atleta} />
                    <MaisTentativas atleta={atleta} />
                  </td>
                  <td className="px-3 py-3">
                    <SeloStatus status={atleta.status} />
                  </td>
                  <td className="truncate px-3 py-3">{atleta.principal.cidade}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-painel-suave">
                    {diaDaInscricao(atleta.principal.criadoEm)}
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                    {acoes(atleta)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-painel-linha md:hidden">
            {visiveis.map((atleta) => (
              <li key={atleta.principal.id} className="relative flex items-center gap-2 py-3 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-1">
                    <button
                      type="button"
                      onClick={() => setAberto(atleta)}
                      className="block min-w-0 truncate text-left font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500"
                    >
                      {atleta.principal.nomeCompleto}
                    </button>
                    <span className="relative z-10">
                      <AlertaDados atleta={atleta} aoAbrir={() => setAberto(atleta)} tooltip={false} />
                    </span>
                  </div>
                  <Medidas atleta={atleta} />
                  <MaisTentativas atleta={atleta} />
                  <div className="mt-1.5">
                    <SeloStatus status={atleta.status} />
                  </div>
                </div>
                <div className="relative z-10">{acoes(atleta)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
      </div>

      <PainelAtleta atleta={aberto} aoFechar={() => setAberto(null)} />

      <ConfirmDialog
        aberto={paraExcluir !== null}
        titulo="Excluir inscrição?"
        descricao={
          paraExcluir && (
            <>
              A inscrição de <strong className="text-ink">{paraExcluir.principal.nomeCompleto}</strong>
              {paraExcluir.tentativas.length > 1
                ? ` e as outras ${paraExcluir.tentativas.length - 1} tentativas saem da lista.`
                : " sai da lista."}{" "}
              Dá pra desfazer logo em seguida ou restaurar depois em &ldquo;Excluídos&rdquo;.
            </>
          )
        }
        rotuloConfirmar="Excluir"
        perigo
        aoConfirmar={() => (paraExcluir ? excluir(paraExcluir) : Promise.resolve())}
        aoFechar={() => setParaExcluir(null)}
      />

      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 min-[900px]:bottom-4">
        {toast && (
          <div className="pointer-events-auto flex max-w-md animate-fade-in items-center gap-4 rounded-lg bg-ink px-4 py-3 text-sm text-white shadow-lg">
            <span>{toast.mensagem}</span>
            {toast.desfazerIds && (
              <button
                type="button"
                onClick={() => restaurar(toast.desfazerIds!)}
                className="min-h-11 shrink-0 rounded-md px-3 font-semibold text-pitch hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
              >
                Desfazer
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SemResultado({
  busca,
  status,
  aoLimparBusca,
  aoVerTodos,
}: {
  busca: string;
  status: FiltroStatus;
  aoLimparBusca: () => void;
  aoVerTodos: () => void;
}) {
  const rotulo = FILTROS.find((f) => f.valor === status)?.label;
  return (
    <EstadoVazio
      titulo={
        busca ? (
          <>Nenhum inscrito encontrado para &ldquo;{busca}&rdquo;.</>
        ) : status === "todos" ? (
          "Ninguém se inscreveu ainda."
        ) : (
          <>Ninguém em &ldquo;{rotulo}&rdquo;.</>
        )
      }
      acoes={
        <>
          {busca && (
            <button type="button" onClick={aoLimparBusca} className={botaoSecundario}>
              Limpar busca
            </button>
          )}
          {status !== "todos" && (
            <button type="button" onClick={aoVerTodos} className={botaoSecundario}>
              Ver todos
            </button>
          )}
        </>
      }
    >
      {busca
        ? "Confira a grafia, tente só o primeiro nome ou os últimos dígitos do telefone."
        : status === "todos" && "As inscrições aparecem aqui assim que chegam pelo site."}
    </EstadoVazio>
  );
}

const dataHoraCurta = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function formatarDataHora(iso: string) {
  return dataHoraCurta.format(new Date(iso));
}

function formatarNascimento(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

function SeloStatus({ status }: { status: string }) {
  return (
    <Selo tom={status === "pago" ? "sucesso" : status === "pendente" ? "alerta" : "erro"}>
      {status === "pendente" ? "Aguardando" : (STATUS_LABELS[status] ?? status)}
    </Selo>
  );
}

const diaCurto = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
const diaDaInscricao = (iso: string) => diaCurto.format(new Date(iso));

/** Linha de apoio da lista: "24 anos, 182 cm, 91 kg". */
function Medidas({ atleta }: { atleta: AtletaSeletiva }) {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] tabular-nums text-painel-suave">
      {atleta.idade} anos, {atleta.principal.alturaCm} cm, {atleta.principal.pesoKg} kg
      {atleta.idade < 18 && <SeloMenor />}
    </p>
  );
}

function Idade({ atleta }: { atleta: AtletaSeletiva }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <span className="whitespace-nowrap">{atleta.idade} anos</span>
      {atleta.idade < 18 && <SeloMenor />}
    </span>
  );
}

const SeloMenor = () => (
  <span className="rounded bg-sky-50 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-sky-800">
    Menor
  </span>
);

// Ícone com tooltip que aparece no hover e também no foco do teclado; o clique
// abre o painel, que lista os mesmos alertas em texto.
function AlertaDados({
  atleta,
  aoAbrir,
  tooltip = true,
}: {
  atleta: AtletaSeletiva;
  aoAbrir: () => void;
  /** No celular não há hover; o toque abre o painel com os alertas. */
  tooltip?: boolean;
}) {
  if (atleta.alertas.length === 0) return null;
  const id = `alerta-${atleta.principal.id}`;
  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          aoAbrir();
        }}
        aria-label={tooltip ? "Dados para conferir" : `Dados para conferir: ${atleta.alertas.join(" ")}`}
        aria-describedby={tooltip ? id : undefined}
        className="-mx-1 -my-2.5 inline-flex h-11 w-11 items-center justify-center rounded text-amber-700 hover:text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
      >
        <Icone nome="alerta" className="h-4 w-4" />
      </button>
      {tooltip && (
        <span
          id={id}
          role="tooltip"
          className="pointer-events-none absolute left-1/2 top-full z-30 mt-1 hidden w-64 -translate-x-1/2 animate-fade-in rounded-md bg-ink px-3 py-2 text-xs font-normal leading-snug text-white shadow-lg group-focus-within:block group-hover:block"
        >
          {atleta.alertas.join(" ")}
        </span>
      )}
    </span>
  );
}

function MaisTentativas({ atleta }: { atleta: AtletaSeletiva }) {
  const extras = atleta.tentativas.length - 1;
  if (extras < 1) return null;
  return (
    <span className="mt-0.5 block text-xs text-painel-suave">
      +{extras} {extras === 1 ? "tentativa" : "tentativas"}
    </span>
  );
}

function BotaoWhatsApp({ atleta, comTexto = false }: { atleta: AtletaSeletiva; comTexto?: boolean }) {
  const href = linkWhatsApp(atleta.principal.telefone, atleta.principal.nomeCompleto);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={comTexto ? undefined : `Conversar com ${atleta.principal.nomeCompleto} no WhatsApp`}
      className={`${botaoVerde} ${comTexto ? "" : "w-11 !px-0"}`}
    >
      <Icone nome="whatsapp" className="h-5 w-5" />
      {comTexto && "WhatsApp"}
    </a>
  );
}

function AcoesAtleta({
  atleta,
  excluido,
  aoVerDetalhes,
  aoExcluir,
  aoRestaurar,
}: {
  atleta: AtletaSeletiva;
  excluido: boolean;
  aoVerDetalhes: () => void;
  aoExcluir: () => void;
  aoRestaurar: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-1">
      {!excluido && <BotaoWhatsApp atleta={atleta} />}
      <MenuSuspenso
        rotulo={`Mais ações para ${atleta.principal.nomeCompleto}`}
        itens={[
          { rotulo: "Ver detalhes", acao: aoVerDetalhes },
          ...(excluido
            ? [{ rotulo: "Restaurar inscrição", acao: aoRestaurar }]
            : atleta.status !== "pago"
              ? [{ rotulo: "Excluir inscrição", acao: aoExcluir, perigo: true }]
              : []),
        ]}
      />
    </div>
  );
}

function PainelAtleta({
  atleta,
  aoFechar,
}: {
  atleta: AtletaSeletiva | null;
  aoFechar: () => void;
}) {
  const i = atleta?.principal;
  return (
    <PainelLateral
      aberto={atleta !== null}
      aoFechar={aoFechar}
      titulo={i?.nomeCompleto}
      cabecalho={
        atleta &&
        i && (
          <>
            <SeloStatus status={atleta.status} />
            <span>{formatCents(i.valorCents)}</span>
          </>
        )
      }
    >
      {atleta && i && (
        <>
            {atleta.alertas.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
                <p className="flex items-center gap-2 font-semibold">
                  <Icone nome="alerta" className="h-4 w-4 shrink-0" />
                  Confira com o atleta
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-6">
                  {atleta.alertas.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            )}

            <SecaoPainel titulo="Dados">
              <ItemPainel rotulo="Idade">
                <Idade atleta={atleta} /> ({formatarNascimento(i.dataNascimento)})
              </ItemPainel>
              <ItemPainel rotulo="Altura">{i.alturaCm} cm</ItemPainel>
              <ItemPainel rotulo="Peso">{i.pesoKg} kg</ItemPainel>
              <ItemPainel rotulo="Cidade">{i.cidade}</ItemPainel>
            </SecaoPainel>

            <SecaoPainel titulo="Contato">
              <ItemPainel rotulo="E-mail">
                <a href={`mailto:${i.email}`} className="break-all text-forest-700 underline-offset-2 hover:underline">
                  {i.email}
                </a>
              </ItemPainel>
              <ItemPainel rotulo="Telefone">
                <a href={`tel:${i.telefone.replace(/\D/g, "")}`} className="text-forest-700 underline-offset-2 hover:underline">
                  {formatarTelefone(i.telefone)}
                </a>
              </ItemPainel>
              <div className="pt-2">
                <BotaoWhatsApp atleta={atleta} comTexto />
              </div>
            </SecaoPainel>

            <SecaoPainel titulo="Experiência">
              <ItemPainel rotulo="Já conhece o esporte?">
                {i.conheceFutebolAmericano ? "Sim" : "Não"}
              </ItemPainel>
              <ItemPainel rotulo="Pratica esporte">
                {i.praticaEsporte
                  ? [i.qualEsporte || "Sim", i.tempoPratica].filter(Boolean).join(" · ")
                  : "Não"}
              </ItemPainel>
              <ItemPainel rotulo="Indicação">
                {i.indicadoPorAtleta ? i.nomeIndicacao || "Sim" : "Não"}
              </ItemPainel>
            </SecaoPainel>

            <SecaoPainel
              lista
              titulo={atleta.tentativas.length > 1 ? `Inscrições (${atleta.tentativas.length})` : "Inscrição"}
            >
              <ul className="space-y-2">
                {atleta.tentativas.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2">
                    <span className="tabular-nums text-slate-700">{formatarDataHora(t.criadoEm)}</span>
                    <SeloStatus status={t.statusPagamento} />
                  </li>
                ))}
              </ul>
            </SecaoPainel>
        </>
      )}
    </PainelLateral>
  );
}
