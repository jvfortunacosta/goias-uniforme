"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoutButton } from "@/components/LogoutButton";

const LINKS_GESTAO = [
  { href: "/admin/pedidos", secao: "pedidos", label: "Pedidos" },
  { href: "/admin/produtos", secao: "produtos", label: "Produtos" },
  { href: "/admin/producao", secao: "producao", label: "Resumo de produção" },
  { href: "/admin/config", secao: "config", label: "Configuração da loja" },
] as const;

const LINKS_CONTEUDO = [
  { href: "/admin/seletiva", secao: "seletiva", label: "Seletiva" },
  { href: "/admin/noticias", secao: "noticias", label: "Notícias" },
  { href: "/admin/videos", secao: "videos", label: "Vídeos" },
  { href: "/admin/agenda", secao: "agenda", label: "Agenda" },
] as const;

export function AdminSidebar({
  isMaster,
  permissoes,
  homeHref,
}: {
  isMaster: boolean;
  permissoes: string[];
  homeHref: string;
}) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    setAberto(false);
  }, [pathname]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const podeVer = (secao: string) => isMaster || permissoes.includes(secao);
  const gestao = LINKS_GESTAO.filter((l) => podeVer(l.secao));
  const conteudo = LINKS_CONTEUDO.filter((l) => podeVer(l.secao));

  return (
    <>
      <div className="flex items-center gap-3 bg-forest-800 px-4 py-3 print:hidden">
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-label={aberto ? "Fechar menu" : "Abrir menu"}
          aria-expanded={aberto}
          className="relative h-9 w-9 shrink-0 rounded-md border border-forest-500 text-chalk transition-colors duration-200 hover:border-pitch"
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
        <Link href={homeHref} className="flex items-center gap-2">
          <Image
            src="/marca/logo-branca.png"
            alt="Escudo Goiás F.A."
            width={28}
            height={31}
            className="h-7 w-auto"
          />
          <span className="font-heading text-xs font-bold uppercase tracking-widest text-chalk">
            Admin
          </span>
        </Link>
      </div>

      <div
        onClick={() => setAberto(false)}
        className={`fixed inset-0 z-30 bg-ink/50 transition-opacity print:hidden duration-300 ${
          aberto ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col print:hidden bg-forest-800 transition-transform duration-300 ease-in-out ${
          aberto ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-2 px-5 py-4">
          <Image
            src="/marca/logo-branca.png"
            alt="Escudo Goiás F.A."
            width={28}
            height={31}
            className="h-7 w-auto"
          />
          <span className="font-heading text-xs font-bold uppercase tracking-widest text-chalk">
            Admin
          </span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
          {gestao.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200 ${
                pathname.startsWith(link.href)
                  ? "bg-forest-700 text-pitch"
                  : "text-chalk/70 hover:bg-forest-700 hover:text-pitch"
              }`}
            >
              {link.label}
            </Link>
          ))}

          {gestao.length > 0 && conteudo.length > 0 && (
            <div className="my-2 h-px bg-forest-600" />
          )}

          {conteudo.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200 ${
                pathname.startsWith(link.href)
                  ? "bg-forest-700 text-pitch"
                  : "text-chalk/70 hover:bg-forest-700 hover:text-pitch"
              }`}
            >
              {link.label}
            </Link>
          ))}

          {isMaster && (
            <>
              <div className="my-2 h-px bg-forest-600" />
              <Link
                href="/admin/usuarios"
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200 ${
                  pathname.startsWith("/admin/usuarios")
                    ? "bg-forest-700 text-pitch"
                    : "text-chalk/70 hover:bg-forest-700 hover:text-pitch"
                }`}
              >
                Usuários
              </Link>
            </>
          )}
        </nav>

        <div className="border-t border-forest-700 px-3 py-4">
          <LogoutButton />
        </div>
      </aside>
    </>
  );
}
