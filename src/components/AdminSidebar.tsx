"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icone, type NomeIcone } from "@/components/Icone";
import { ItemInstalarApp } from "@/components/InstalarApp";
import { LogoutButton } from "@/components/LogoutButton";
import { SECOES_ADMIN } from "@/lib/constants";

export type ContadoresMenu = { mensalidades: number; pedidos: number; seletiva: number };

type Pagina = { href: string; secao: string | null; label: string };
type Area = {
  nome: string;
  icone: NomeIcone;
  contador?: keyof ContadoresMenu;
  /** Uma página: link direto. Várias: abrem embaixo quando a área está em uso. */
  paginas: Pagina[];
};

const AREAS: Area[] = [
  {
    nome: "Mensalidades",
    icone: "mensalidades",
    contador: "mensalidades",
    paginas: [{ href: "/admin/mensalidades", secao: "mensalidades", label: "Mensalidades" }],
  },
  {
    nome: "Atletas",
    icone: "atletas",
    paginas: [{ href: "/admin/atletas", secao: "mensalidades", label: "Atletas" }],
  },
  {
    nome: "Playbook",
    icone: "playbook",
    paginas: [
      { href: "/admin/playbook", secao: "playbook", label: "Jogadas" },
      { href: "/admin/playbook/sala", secao: "playbook", label: "Sala de aula" },
      { href: "/admin/videoteca", secao: "playbook", label: "Vídeos de jogada" },
    ],
  },
  {
    nome: "Seletiva",
    icone: "seletiva",
    contador: "seletiva",
    paginas: [{ href: "/admin/seletiva", secao: "seletiva", label: "Seletiva" }],
  },
  {
    nome: "Loja",
    icone: "loja",
    contador: "pedidos",
    paginas: [
      { href: "/admin/pedidos", secao: "pedidos", label: "Pedidos" },
      { href: "/admin/produtos", secao: "produtos", label: "Produtos" },
      { href: "/admin/producao", secao: "producao", label: "Resumo de produção" },
      { href: "/admin/config", secao: "config", label: "Abrir e fechar vendas" },
    ],
  },
  {
    nome: "Site",
    icone: "site",
    paginas: [
      { href: "/admin/noticias", secao: "noticias", label: "Notícias" },
      { href: "/admin/videos", secao: "videos", label: "Vídeos" },
      { href: "/admin/agenda", secao: "agenda", label: "Agenda" },
    ],
  },
];

// Fora das áreas do dia a dia. null = só master (não é permissão concedível).
const USUARIOS: Area = {
  nome: "Usuários",
  icone: "usuarios",
  paginas: [{ href: "/admin/usuarios", secao: null, label: "Usuários" }],
};

// Ordem dos atalhos na barra de baixo do celular; o resto fica em "Mais".
const ATALHOS_CELULAR = ["Mensalidades", "Loja", "Seletiva", "Site", "Atletas", "Playbook"];

function nivelDeAcesso(isMaster: boolean, permissoes: string[]) {
  if (isMaster) return "Acesso total";
  const nomes = SECOES_ADMIN.filter((s) => permissoes.includes(s.chave)).map((s) => s.label);
  return nomes.length ? nomes.join(", ") : "Sem seções liberadas";
}

const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";
const estaEm = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function Contador({ total, ativo = false }: { total: number; ativo?: boolean }) {
  if (total === 0) return null;
  return (
    <span
      className={`ml-auto min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums ${
        ativo ? "bg-forest-500 text-white" : "bg-[#e9edea] text-painel-tinta"
      }`}
    >
      {total}
      <span className="sr-only"> {total === 1 ? "pendência" : "pendências"}</span>
    </span>
  );
}

export function AdminSidebar({
  isMaster,
  permissoes,
  nome,
  contadores,
}: {
  isMaster: boolean;
  permissoes: string[];
  nome: string;
  contadores: ContadoresMenu;
}) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setAberto(false);
  }, [pathname]);

  useEffect(() => {
    if (!aberto) return;
    const alvo = navRef.current?.querySelector<HTMLAnchorElement>("a");
    const espera = setTimeout(() => alvo?.focus(), 0);
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(espera);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [aberto]);

  const visivel = (area: Area) => ({
    ...area,
    paginas: area.paginas.filter((p) => (p.secao === null ? isMaster : isMaster || permissoes.includes(p.secao))),
  });
  const areas = AREAS.map(visivel).filter((a) => a.paginas.length > 0);
  const usuarios = visivel(USUARIOS);
  const total = (area: Area) => (area.contador ? contadores[area.contador] : 0);
  const atalhos = ATALHOS_CELULAR.map((n) => areas.find((a) => a.nome === n))
    .filter((a): a is Area => a !== undefined)
    .slice(0, 3);
  const areaAtiva = (area: Area) => area.paginas.some((p) => estaEm(pathname, p.href));

  function itemArea(area: Area) {
    const ativa = areaAtiva(area);
    const varias = area.paginas.length > 1;
    return (
      <li key={area.nome}>
        <Link
          href={area.paginas[0].href}
          aria-current={ativa && !varias ? "page" : undefined}
          className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${foco} ${
            ativa && !varias
              ? "bg-painel-realce font-semibold text-forest-500"
              : ativa
                ? "font-semibold text-forest-500"
                : "font-medium text-painel-tinta hover:bg-painel-fundo"
          }`}
        >
          <Icone nome={area.icone} />
          {area.nome}
          <Contador total={total(area)} ativo={ativa} />
        </Link>
        {varias && ativa && (
          <ul className="mb-1 ml-[1.35rem] mt-0.5 space-y-0.5 border-l border-painel-linha pl-3">
            {area.paginas.map((p) => {
              // A Sala de aula fica dentro de /admin/playbook: vale o endereço mais longo.
              const atual = estaEm(pathname, p.href) && !area.paginas.some((o) => o.href.length > p.href.length && estaEm(pathname, o.href));
              return (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    aria-current={atual ? "page" : undefined}
                    className={`flex min-h-11 items-center rounded-lg px-3 text-sm transition-colors min-[900px]:min-h-10 ${foco} ${
                      atual
                        ? "bg-painel-realce font-semibold text-forest-500"
                        : "text-painel-suave hover:bg-painel-fundo hover:text-painel-tinta"
                    }`}
                  >
                    {p.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  }

  return (
    <>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-white px-4 text-sm font-medium text-forest-800 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:inline-flex focus:min-h-11 focus:items-center focus:ring-2 focus:ring-forest-500"
      >
        Pular para o conteúdo
      </a>

      <div
        onClick={() => setAberto(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-ink/50 transition-opacity duration-300 print:hidden min-[900px]:hidden ${
          aberto ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Abaixo de 900px é gaveta (invisível quando fechada, fora do Tab);
          a partir de 900px fica fixa na lateral. */}
      <aside
        id="menu-admin"
        className={`fixed inset-y-0 left-0 z-40 flex w-[17rem] flex-col border-r border-painel-linha bg-white duration-300 ease-in-out print:hidden min-[900px]:visible min-[900px]:w-60 min-[900px]:translate-x-0 ${
          // Abrindo: fica visível na hora (dá pra focar). Fechando: só some
          // depois que a animação de saída termina.
          aberto
            ? "visible translate-x-0 transition-transform"
            : "invisible -translate-x-full transition-[transform,visibility]"
        }`}
      >
        <Link href="/admin" className={`m-3 mb-1 flex min-h-12 items-center gap-2.5 rounded-lg px-3 ${foco}`}>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-500">
            <Image src="/marca/logo-branca.png" alt="" width={26} height={29} className="h-[26px] w-auto" />
          </span>
          <span className="font-heading text-[15px] font-bold">Goiás F.A.</span>
          <span className="sr-only">, ir para o início do painel</span>
        </Link>

        <nav ref={navRef} aria-label="Menu do painel" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="space-y-1">
            <li>
              <Link
                href="/admin"
                aria-current={pathname === "/admin" ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${foco} ${
                  pathname === "/admin"
                    ? "bg-painel-realce font-semibold text-forest-500"
                    : "font-medium text-painel-tinta hover:bg-painel-fundo"
                }`}
              >
                <Icone nome="inicio" />
                Início
              </Link>
            </li>
            {areas.map(itemArea)}
          </ul>
        </nav>

        <div className="border-t border-painel-linha px-3 py-3">
          <ItemInstalarApp />
          {usuarios.paginas.length > 0 && <ul className="mb-2">{itemArea(usuarios)}</ul>}
          <div className="flex items-center justify-between gap-2 pl-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{nome}</p>
              <p className="line-clamp-2 text-xs text-painel-suave">{nivelDeAcesso(isMaster, permissoes)}</p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </aside>

      <nav
        aria-label="Atalhos"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-painel-linha bg-white pb-[env(safe-area-inset-bottom)] print:hidden min-[900px]:hidden"
      >
        {[{ nome: "Início", icone: "inicio" as const, paginas: [{ href: "/admin", secao: null, label: "" }] }, ...atalhos].map(
          (area) => {
            const ativa = area.nome === "Início" ? pathname === "/admin" : areaAtiva(area);
            const pendentes = total(area);
            return (
              <Link
                key={area.nome}
                href={area.paginas[0].href}
                aria-current={ativa ? "page" : undefined}
                className={`relative flex min-h-[3.75rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap text-xs ${foco} focus-visible:ring-inset ${
                  ativa ? "font-semibold text-forest-500" : "font-medium text-painel-suave"
                }`}
              >
                <span className="relative">
                  <Icone nome={area.icone} className="h-[22px] w-[22px]" />
                  {pendentes > 0 && (
                    <span className="absolute -right-3 -top-1.5 min-w-[1.1rem] rounded-full bg-forest-500 px-1 text-center text-[11px] font-semibold leading-[1.1rem] tabular-nums text-white">
                      {pendentes}
                    </span>
                  )}
                </span>
                {area.nome}
              </Link>
            );
          }
        )}
        <button
          ref={botaoRef}
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          aria-controls="menu-admin"
          className={`flex min-h-[3.75rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-painel-suave ${foco} focus-visible:ring-inset`}
        >
          <Icone nome="mais" className="h-[22px] w-[22px]" />
          Mais
        </button>
      </nav>
    </>
  );
}
