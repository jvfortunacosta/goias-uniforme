"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { SECOES_ADMIN } from "@/lib/constants";

type LinkMenu = { href: string; secao: string | null; label: string };

const GRUPOS: { titulo: string; links: LinkMenu[] }[] = [
  {
    titulo: "Loja",
    links: [
      { href: "/admin/pedidos", secao: "pedidos", label: "Pedidos" },
      { href: "/admin/produtos", secao: "produtos", label: "Produtos" },
      { href: "/admin/producao", secao: "producao", label: "Resumo de produção" },
      { href: "/admin/config", secao: "config", label: "Configuração da loja" },
    ],
  },
  {
    titulo: "Seletiva",
    links: [{ href: "/admin/seletiva", secao: "seletiva", label: "Inscrições" }],
  },
  {
    titulo: "Conteúdo",
    links: [
      { href: "/admin/noticias", secao: "noticias", label: "Notícias" },
      { href: "/admin/videos", secao: "videos", label: "Vídeos" },
      { href: "/admin/agenda", secao: "agenda", label: "Agenda" },
    ],
  },
  {
    titulo: "Sistema",
    // null = só master (não é uma permissão concedível)
    links: [{ href: "/admin/usuarios", secao: null, label: "Usuários" }],
  },
];

function nivelDeAcesso(isMaster: boolean, permissoes: string[]) {
  if (isMaster) return "Master, acesso total";
  const nomes = SECOES_ADMIN.filter((s) => permissoes.includes(s.chave)).map((s) => s.label);
  return nomes.length ? `Acesso: ${nomes.join(", ")}` : "Sem seções liberadas";
}

const classeLink = (ativo: boolean) =>
  `flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch ${
    ativo ? "bg-forest-700 text-pitch" : "text-chalk/80 hover:bg-forest-700 hover:text-pitch"
  }`;

function Marca() {
  return (
    <>
      <Image src="/marca/logo-branca.png" alt="" width={28} height={31} className="h-7 w-auto" />
      <span className="font-heading text-xs font-bold uppercase tracking-widest text-chalk">
        Admin <span className="sr-only">Goiás F.A., ir para o início</span>
      </span>
    </>
  );
}

export function AdminSidebar({
  isMaster,
  permissoes,
  nome,
}: {
  isMaster: boolean;
  permissoes: string[];
  nome: string;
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
    const foco = setTimeout(() => navRef.current?.querySelector<HTMLAnchorElement>("a")?.focus(), 0);
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(foco);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [aberto]);

  const podeVer = (secao: string | null) =>
    secao === null ? isMaster : isMaster || permissoes.includes(secao);
  const grupos = GRUPOS.map((g) => ({ ...g, links: g.links.filter((l) => podeVer(l.secao)) })).filter(
    (g) => g.links.length > 0
  );

  return (
    <>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-white px-4 text-sm font-medium text-forest-800 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:inline-flex focus:min-h-11 focus:items-center focus:ring-2 focus:ring-pitch"
      >
        Pular para o conteúdo
      </a>

      {/* Barra do topo: só abaixo de 900px, onde o menu vira gaveta. */}
      <div className="flex items-center gap-3 bg-forest-800 px-4 py-2 print:hidden min-[900px]:hidden">
        <button
          ref={botaoRef}
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-label={aberto ? "Fechar menu" : "Abrir menu"}
          aria-expanded={aberto}
          aria-controls="menu-admin"
          className="relative h-11 w-11 shrink-0 rounded-md border border-forest-500 text-chalk transition-colors duration-200 hover:border-pitch focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
        >
          <span
            className={`absolute left-1/2 top-1/2 block h-0.5 w-4 -translate-x-1/2 bg-current transition-all duration-300 ease-out ${
              aberto ? "-translate-y-1/2 rotate-45" : "-translate-y-[5px] rotate-0"
            }`}
          />
          <span
            className={`absolute left-1/2 top-1/2 block h-0.5 w-4 -translate-x-1/2 bg-current transition-all duration-300 ease-out ${
              aberto ? "opacity-0" : "-translate-y-1/2 opacity-100"
            }`}
          />
          <span
            className={`absolute left-1/2 top-1/2 block h-0.5 w-4 -translate-x-1/2 bg-current transition-all duration-300 ease-out ${
              aberto ? "-translate-y-1/2 -rotate-45" : "translate-y-[4px] rotate-0"
            }`}
          />
        </button>
        <Link
          href="/admin"
          className="flex min-h-11 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
        >
          <Marca />
        </Link>
      </div>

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
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-forest-800 duration-300 ease-in-out print:hidden min-[900px]:visible min-[900px]:translate-x-0 ${
          // Abrindo: fica visível na hora (dá pra focar). Fechando: só some
          // depois que a animação de saída termina.
          aberto ? "visible translate-x-0 transition-transform" : "invisible -translate-x-full transition-[transform,visibility]"
        }`}
      >
        <Link
          href="/admin"
          className="m-2 flex min-h-11 items-center gap-2 rounded-md px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
        >
          <Marca />
        </Link>

        <nav
          ref={navRef}
          aria-label="Menu do painel"
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-4"
        >
          <Link
            href="/admin"
            aria-current={pathname === "/admin" ? "page" : undefined}
            className={classeLink(pathname === "/admin")}
          >
            Início
          </Link>
          {grupos.map((grupo) => {
            const id = `grupo-${grupo.titulo.toLowerCase()}`;
            return (
              <div key={grupo.titulo} role="group" aria-labelledby={id}>
                <p id={id} className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-chalk/70">
                  {grupo.titulo}
                </p>
                <ul className="space-y-0.5">
                  {grupo.links.map((link) => {
                    const ativo = pathname.startsWith(link.href);
                    return (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          aria-current={ativo ? "page" : undefined}
                          className={classeLink(ativo)}
                        >
                          {link.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-forest-700 px-4 py-3">
          <p className="truncate text-sm font-semibold text-chalk">{nome}</p>
          <p className="text-xs text-chalk/70">{nivelDeAcesso(isMaster, permissoes)}</p>
          <div className="mt-1">
            <LogoutButton />
          </div>
        </div>
      </aside>
    </>
  );
}
