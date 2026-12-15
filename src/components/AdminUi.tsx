import Link from "next/link";
import { Icone, type NomeIcone } from "@/components/Icone";

// Peças visuais comuns a todas as telas do painel. Um título, uma ação
// principal e o resumo numa faixa só, pra lista aparecer logo no começo.

const foco =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2";
const botaoBase = `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm transition-colors ${foco} disabled:cursor-not-allowed disabled:opacity-50`;

export const botaoPrimario = `${botaoBase} bg-forest-500 font-semibold text-white hover:bg-forest-700`;
export const botaoSecundario = `${botaoBase} border border-painel-controle bg-white font-medium text-painel-tinta hover:bg-painel-fundo`;
export const botaoVerde = `${botaoBase} border border-[#a9cdb8] bg-white font-semibold text-forest-500 hover:bg-painel-realce`;
export const botaoPerigo = `${botaoBase} border border-red-200 bg-white font-medium text-red-700 hover:bg-red-50`;
export const linkAcao = `inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-forest-500 underline-offset-2 hover:underline ${foco}`;
export const campoTexto =
  "min-h-11 w-full rounded-lg border border-[#8a968e] bg-white px-3 text-[15px] text-painel-tinta placeholder:text-painel-suave focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/25";
export const cartao = "rounded-2xl border border-painel-linha bg-white";
export const tituloSecao = "font-heading text-lg font-bold text-painel-tinta";

export function CabecalhoPagina({
  titulo,
  voltar,
  children,
  acoes,
}: {
  titulo: React.ReactNode;
  /** Link pra tela anterior, nas páginas de detalhe e formulário. */
  voltar?: { href: string; rotulo: string };
  /** Linha de apoio abaixo do título. */
  children?: React.ReactNode;
  acoes?: React.ReactNode;
}) {
  return (
    <header className="mb-6">
      {voltar && (
        <Link
          href={voltar.href}
          className={`-ml-2 mb-1 inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-painel-suave hover:text-painel-tinta print:hidden ${foco}`}
        >
          <Icone nome="esquerda" className="h-4 w-4" />
          {voltar.rotulo}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words font-heading text-2xl font-bold leading-tight text-painel-tinta sm:text-[1.75rem]">
            {titulo}
          </h1>
          {children && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-painel-suave">
              {children}
            </div>
          )}
        </div>
        {acoes && <div className="flex flex-wrap gap-2.5 print:hidden">{acoes}</div>}
      </div>
    </header>
  );
}

/** Números da tela numa faixa só, com divisórias finas. */
export function FaixaResumo({
  itens,
}: {
  itens: { rotulo: string; valor: React.ReactNode; detalhe?: string }[];
}) {
  return (
    <dl className={`mb-6 grid grid-cols-2 gap-x-5 gap-y-4 px-5 py-4 lg:flex ${cartao}`}>
      {itens.map((item, i) => (
        <div
          key={item.rotulo}
          className={`min-w-0 flex-1 ${i > 0 ? "lg:border-l lg:border-painel-linha lg:pl-5" : ""}`}
        >
          <dt className="text-sm text-painel-suave">{item.rotulo}</dt>
          <dd className="mt-0.5 text-[22px] font-bold leading-tight tabular-nums">{item.valor}</dd>
          {item.detalhe && <dd className="mt-0.5 text-sm text-painel-suave">{item.detalhe}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Abas de situação com contagem, no topo do cartão da lista. */
export function AbasFiltro<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  opcoes: { valor: T; label: string; total: number }[];
  valor: T;
  aoMudar: (valor: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={rotulo}
      className="flex gap-6 overflow-x-auto border-b border-painel-linha px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {opcoes.map((o) => {
        const ativo = valor === o.valor;
        return (
          <button
            key={o.valor}
            type="button"
            onClick={() => aoMudar(o.valor)}
            aria-pressed={ativo}
            className={`min-h-12 shrink-0 whitespace-nowrap border-b-[3px] pt-[3px] text-[15px] transition-colors focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest-500 ${
              ativo
                ? "border-forest-500 font-semibold text-forest-500"
                : "border-transparent font-medium text-painel-suave hover:text-painel-tinta"
            }`}
          >
            {o.label} <span className="tabular-nums">{o.total}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CampoBusca({
  rotulo,
  valor,
  aoMudar,
  exemplo,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  exemplo?: string;
}) {
  return (
    <div className="relative min-w-0 flex-1 basis-36">
      <Icone
        nome="busca"
        className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-painel-suave"
      />
      <input
        type="search"
        aria-label={rotulo}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={exemplo ?? rotulo}
        className={`${campoTexto} pl-10`}
      />
    </div>
  );
}

export function Selo({
  tom,
  children,
}: {
  tom: "sucesso" | "alerta" | "erro" | "neutro" | "info";
  children: React.ReactNode;
}) {
  const cores = {
    sucesso: "bg-[#e0f4e8] text-[#00592a]",
    alerta: "bg-[#fff0d2] text-[#7a4300]",
    erro: "bg-[#fce6e3] text-[#9b1c14]",
    neutro: "bg-[#e9edea] text-[#465149]",
    info: "bg-sky-50 text-sky-800",
  }[tom];
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${cores}`}>
      {children}
    </span>
  );
}

export function EstadoVazio({
  titulo,
  children,
  acoes,
  icone,
}: {
  titulo: React.ReactNode;
  children?: React.ReactNode;
  acoes?: React.ReactNode;
  icone?: NomeIcone;
}) {
  return (
    <div className="px-6 py-12 text-center">
      {icone && (
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-painel-realce text-forest-500">
          <Icone nome={icone} className="h-6 w-6" />
        </span>
      )}
      <p className="font-semibold">{titulo}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-painel-suave">{children}</div>}
      {acoes && <div className="mt-4 flex flex-wrap justify-center gap-2">{acoes}</div>}
    </div>
  );
}
