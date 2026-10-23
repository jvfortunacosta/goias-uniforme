"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatCents } from "@/lib/format";
import {
  formatarTelefone,
  linkWhatsApp,
  normalizarNome,
  type AtletaSeletiva,
  type StatusAtleta,
} from "@/lib/seletivaAtletas";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";

type FiltroStatus = "todos" | StatusAtleta;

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
];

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
  statusInicial,
  buscaInicial,
  ordemInicial,
}: {
  atletas: AtletaSeletiva[];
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
    }),
    [atletas]
  );

  const visiveis = useMemo(() => {
    const valor = ORDENS[ordem].valor;
    return atletas
      .filter((a) => status === "todos" || a.status === status)
      .filter((a) => combinaComBusca(a, busca))
      .sort((a, b) => valor(a) - valor(b));
  }, [atletas, status, busca, ordem]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
        {FILTROS.map((f) => {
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
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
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
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 sm:w-56"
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
                  <th scope="col" className="w-[72px] px-2 py-3 lg:w-20 lg:px-3">Altura</th>
                  <th scope="col" className="w-[72px] px-2 py-3 lg:w-20 lg:px-3">Peso</th>
                  <th scope="col" className="w-[15%] px-2 py-3 lg:px-3">Cidade</th>
                  <th scope="col" className="w-28 px-2 py-3 lg:w-32 lg:px-3">Status</th>
                  <th scope="col" className="w-[108px] px-2 py-3 text-right lg:px-3">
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
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAberto(atleta);
                        }}
                        className="line-clamp-2 max-w-full break-words rounded text-left font-medium text-ink hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                      >
                        {atleta.principal.nomeCompleto}
                      </button>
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
                      <AcoesAtleta atleta={atleta} />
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
                    <button
                      type="button"
                      onClick={() => setAberto(atleta)}
                      className="block max-w-full truncate text-left font-medium text-ink after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-forest-500"
                    >
                      {atleta.principal.nomeCompleto}
                    </button>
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
                  <AcoesAtleta atleta={atleta} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <PainelAtleta atleta={aberto} aoFechar={() => setAberto(null)} />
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

function AcoesAtleta({ atleta }: { atleta: AtletaSeletiva }) {
  return (
    <div className="inline-flex items-center gap-1">
      <BotaoWhatsApp atleta={atleta} />
      {atleta.status !== "pago" && (
        <AdminDeleteButton
          url={`/api/admin/seletiva/${atleta.principal.id}`}
          confirmMessage={`Excluir a inscrição de "${atleta.principal.nomeCompleto}"? Essa inscrição ainda não está paga.`}
        />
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
