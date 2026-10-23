"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatCents } from "@/lib/format";
import {
  formatarTelefone,
  linkWhatsApp,
  normalizarNome,
  type AtletaSeletiva,
  type StatusAtleta,
} from "@/lib/seletivaAtletas";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type FiltroStatus = "todos" | StatusAtleta | "excluidos";

const STATUS_LABELS: Record<string, string> = {
  pendente: "Aguardando pagamento",
  pago: "Pago",
  recusado: "Recusado",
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
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
        {FILTROS.filter((f) => f.valor !== "excluidos" || excluidos.length > 0).map((f) => {
          const ativo = status === f.valor;
          return (
            <button
              key={f.valor}
              type="button"
              onClick={() => setStatus(f.valor)}
              aria-pressed={ativo}
              className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${
                ativo
                  ? "border-forest-700 bg-forest-700 text-white"
                  : "border-slate-300 text-slate-600 hover:border-forest-400"
              }`}
            >
              {f.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  ativo ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {contagem[f.valor]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="busca-seletiva" className="mb-1 block text-sm font-medium text-ink">
            Buscar atleta
          </label>
          <div className="relative">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="busca-seletiva"
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Nome, e-mail ou telefone"
              className="min-h-11 w-full rounded-lg border border-slate-400 bg-white pl-9 pr-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            />
          </div>
        </div>
        <div>
          <label htmlFor="ordem-seletiva" className="mb-1 block text-sm font-medium text-ink">
            Ordenar por
          </label>
          <select
            id="ordem-seletiva"
            value={ordem}
            onChange={(e) => setOrdem(e.target.value as Ordem)}
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 sm:w-56"
          >
            {Object.entries(ORDENS).map(([chave, o]) => (
              <option key={chave} value={chave}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="sr-only" role="status" aria-atomic="true">
        {visiveis.length} {visiveis.length === 1 ? "atleta encontrado" : "atletas encontrados"}
      </p>

      {visiveis.length === 0 ? (
        <EstadoVazio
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
          <div className="hidden rounded-lg border border-slate-200 bg-white md:block">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                  <th scope="col" className="px-2 py-3 lg:px-3">Nome</th>
                  <th scope="col" className="w-24 px-2 py-3 lg:w-32 lg:px-3">Idade</th>
                  <th scope="col" className="w-[4.5rem] px-2 py-3 lg:w-20 lg:px-3">Altura</th>
                  <th scope="col" className="w-[4.5rem] px-2 py-3 lg:w-20 lg:px-3">Peso</th>
                  <th scope="col" className="w-[15%] px-2 py-3 lg:px-3">Cidade</th>
                  <th scope="col" className="w-28 px-2 py-3 lg:w-32 lg:px-3">Status</th>
                  <th scope="col" className="w-[6.75rem] px-2 py-3 text-right lg:px-3">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((atleta) => (
                  <tr
                    key={atleta.principal.id}
                    onClick={() => setAberto(atleta)}
                    className="cursor-pointer border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50"
                  >
                    <td className="px-2 py-3 lg:px-3">
                      <div className="flex items-start gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAberto(atleta);
                          }}
                          className="line-clamp-2 min-w-0 break-words rounded text-left font-medium text-ink hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                        >
                          {atleta.principal.nomeCompleto}
                        </button>
                        <AlertaDados atleta={atleta} aoAbrir={() => setAberto(atleta)} />
                      </div>
                      <MaisTentativas atleta={atleta} />
                    </td>
                    <td className="px-2 py-3 tabular-nums text-slate-600 lg:px-3">
                      <Idade atleta={atleta} />
                    </td>
                    <td className="whitespace-nowrap px-2 py-3 tabular-nums text-slate-600 lg:px-3">
                      {atleta.principal.alturaCm} cm
                    </td>
                    <td className="whitespace-nowrap px-2 py-3 tabular-nums text-slate-600 lg:px-3">
                      {atleta.principal.pesoKg} kg
                    </td>
                    <td className="truncate px-2 py-3 text-slate-600 lg:px-3">{atleta.principal.cidade}</td>
                    <td className="px-2 py-3 lg:px-3">
                      <SeloStatus status={atleta.status} />
                    </td>
                    <td className="px-2 py-3 text-right lg:px-3" onClick={(e) => e.stopPropagation()}>
                      {acoes(atleta)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {visiveis.map((atleta) => (
              <li
                key={atleta.principal.id}
                className="relative rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        onClick={() => setAberto(atleta)}
                        className="block min-w-0 truncate text-left font-medium text-ink after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-forest-500"
                      >
                        {atleta.principal.nomeCompleto}
                      </button>
                      <span className="relative z-10">
                        <AlertaDados atleta={atleta} aoAbrir={() => setAberto(atleta)} tooltip={false} />
                      </span>
                    </div>
                    <MaisTentativas atleta={atleta} />
                  </div>
                  <SeloStatus status={atleta.status} />
                </div>
                <p className="mt-2 text-sm tabular-nums text-slate-600">
                  <Idade atleta={atleta} /> · {atleta.principal.alturaCm} cm ·{" "}
                  {atleta.principal.pesoKg} kg
                </p>
                <p className="truncate text-sm text-slate-600">{atleta.principal.cidade}</p>
                <div className="relative z-10 mt-3 flex justify-end">
                  {acoes(atleta)}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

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

      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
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

function EstadoVazio({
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
  const botao =
    "min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-forest-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
      {busca ? (
        <>
          <p className="font-medium text-ink">Nenhum atleta encontrado para &ldquo;{busca}&rdquo;.</p>
          <p className="mt-1 text-sm text-slate-500">
            Confira a grafia, tente só o primeiro nome ou os últimos dígitos do telefone.
          </p>
        </>
      ) : (
        <>
          <p className="font-medium text-ink">
            Nenhum atleta com status &ldquo;{FILTROS.find((f) => f.valor === status)?.label}&rdquo;.
          </p>
          <p className="mt-1 text-sm text-slate-500">Os outros status continuam disponíveis.</p>
        </>
      )}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {busca && (
          <button type="button" onClick={aoLimparBusca} className={botao}>
            Limpar busca
          </button>
        )}
        {status !== "todos" && (
          <button type="button" onClick={aoVerTodos} className={botao}>
            Ver todos os status
          </button>
        )}
      </div>
    </div>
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
  const cores =
    status === "pago"
      ? "bg-pitch-50 text-forest-700"
      : status === "recusado"
        ? "bg-red-50 text-red-700"
        : "bg-amber-50 text-amber-800";
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${cores}`}>
      {status === "pendente" ? "Aguardando" : (STATUS_LABELS[status] ?? status)}
    </span>
  );
}

function Idade({ atleta }: { atleta: AtletaSeletiva }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <span className="whitespace-nowrap">{atleta.idade} anos</span>
      {atleta.idade < 18 && (
        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-sky-800">
          Menor
        </span>
      )}
    </span>
  );
}

function IconeAlerta({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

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
        <IconeAlerta className="h-4 w-4" />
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
    <span className="mt-0.5 block text-xs text-slate-500">
      +{extras} {extras === 1 ? "tentativa" : "tentativas"}
    </span>
  );
}

function IconeWhatsApp({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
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
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-forest-700 transition-colors hover:border-forest-400 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
        comTexto ? "px-4" : ""
      }`}
    >
      <IconeWhatsApp className="h-5 w-5" />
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
      <MenuAcoes
        nome={atleta.principal.nomeCompleto}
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

function MenuAcoes({
  nome,
  itens,
}: {
  nome: string;
  itens: { rotulo: string; acao: () => void; perigo?: boolean }[];
}) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    raiz.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    function fora(e: MouseEvent) {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  function teclado(e: React.KeyboardEvent) {
    const itensMenu = [...(raiz.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    const atual = itensMenu.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") {
      e.stopPropagation();
      setAberto(false);
      gatilho.current?.focus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const prox = (atual + (e.key === "ArrowDown" ? 1 : -1) + itensMenu.length) % itensMenu.length;
      itensMenu[prox]?.focus();
    } else if (e.key === "Tab") {
      setAberto(false);
    }
  }

  return (
    <div ref={raiz} className="relative inline-block text-left" onKeyDown={teclado}>
      <button
        ref={gatilho}
        type="button"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label={`Mais ações para ${nome}`}
        onClick={() => setAberto((v) => !v)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {aberto && (
        <div
          role="menu"
          aria-label={`Ações para ${nome}`}
          className="absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {itens.map((item) => (
            <button
              key={item.rotulo}
              type="button"
              role="menuitem"
              onClick={() => {
                setAberto(false);
                item.acao();
              }}
              className={`flex min-h-11 w-full items-center px-4 text-left text-sm focus-visible:bg-slate-100 focus-visible:outline-none ${
                item.perigo ? "text-red-700 hover:bg-red-50" : "text-ink hover:bg-slate-50"
              }`}
            >
              {item.rotulo}
            </button>
          ))}
        </div>
      )}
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
  const ref = useRef<HTMLDialogElement>(null);
  const focoAnterior = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (atleta && !dialog.open) {
      focoAnterior.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!atleta && dialog.open) {
      dialog.close();
    }
  }, [atleta]);

  function aoFecharDialog() {
    aoFechar();
    focoAnterior.current?.focus();
  }

  const i = atleta?.principal;

  return (
    <dialog
      ref={ref}
      onClose={aoFecharDialog}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      aria-labelledby="painel-atleta-titulo"
      className="m-0 ml-auto h-full max-h-full w-full max-w-md bg-white p-0 shadow-xl backdrop:bg-ink/40"
    >
      {atleta && i && (
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
            <div className="min-w-0">
              <h2 id="painel-atleta-titulo" className="font-heading text-lg font-bold text-forest-800">
                {i.nomeCompleto}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <SeloStatus status={atleta.status} />
                <span>{formatCents(i.valorCents)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Fechar detalhes"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto p-5 text-sm">
            {atleta.alertas.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
                <p className="flex items-center gap-2 font-semibold">
                  <IconeAlerta className="h-4 w-4 shrink-0" />
                  Confira com o atleta
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-6">
                  {atleta.alertas.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            )}

            <SecaoDetalhe titulo="Dados">
              <ItemDetalhe rotulo="Idade">
                <Idade atleta={atleta} /> ({formatarNascimento(i.dataNascimento)})
              </ItemDetalhe>
              <ItemDetalhe rotulo="Altura">{i.alturaCm} cm</ItemDetalhe>
              <ItemDetalhe rotulo="Peso">{i.pesoKg} kg</ItemDetalhe>
              <ItemDetalhe rotulo="Cidade">{i.cidade}</ItemDetalhe>
            </SecaoDetalhe>

            <SecaoDetalhe titulo="Contato">
              <ItemDetalhe rotulo="E-mail">
                <a href={`mailto:${i.email}`} className="break-all text-forest-700 underline-offset-2 hover:underline">
                  {i.email}
                </a>
              </ItemDetalhe>
              <ItemDetalhe rotulo="Telefone">
                <a href={`tel:${i.telefone.replace(/\D/g, "")}`} className="text-forest-700 underline-offset-2 hover:underline">
                  {formatarTelefone(i.telefone)}
                </a>
              </ItemDetalhe>
              <div className="pt-2">
                <BotaoWhatsApp atleta={atleta} comTexto />
              </div>
            </SecaoDetalhe>

            <SecaoDetalhe titulo="Experiência">
              <ItemDetalhe rotulo="Já conhece o esporte?">
                {i.conheceFutebolAmericano ? "Sim" : "Não"}
              </ItemDetalhe>
              <ItemDetalhe rotulo="Pratica esporte">
                {i.praticaEsporte
                  ? [i.qualEsporte || "Sim", i.tempoPratica].filter(Boolean).join(" · ")
                  : "Não"}
              </ItemDetalhe>
              <ItemDetalhe rotulo="Indicação">
                {i.indicadoPorAtleta ? i.nomeIndicacao || "Sim" : "Não"}
              </ItemDetalhe>
            </SecaoDetalhe>

            <SecaoDetalhe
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
            </SecaoDetalhe>
          </div>
        </div>
      )}
    </dialog>
  );
}

function SecaoDetalhe({
  titulo,
  children,
  lista = false,
}: {
  titulo: string;
  children: React.ReactNode;
  lista?: boolean;
}) {
  return (
    <section>
      <h3 className="mb-2 font-heading text-xs font-bold uppercase tracking-wide text-forest-700">
        {titulo}
      </h3>
      {lista ? children : <dl className="space-y-1.5">{children}</dl>}
    </section>
  );
}

function ItemDetalhe({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
      <dt className="text-slate-500">{rotulo}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}
