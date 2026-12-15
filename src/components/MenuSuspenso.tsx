"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icone } from "@/components/Icone";

export type ItemMenu = {
  rotulo: string;
  perigo?: boolean;
  /** Item que representa a tela atual. */
  atual?: boolean;
} & (
  | { acao: () => void; href?: undefined }
  | { href: string; acao?: undefined; /** Arquivo pra baixar, não uma tela. */ baixar?: boolean }
);

// Menu que abre no clique, com setas, Esc e foco de volta no botão.
export function MenuSuspenso({
  rotulo,
  itens,
  children,
  abrirPara = "esquerda",
  classeGatilho = "inline-flex h-11 w-11 items-center justify-center rounded-lg text-painel-tinta transition-colors hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500",
}: {
  rotulo: string;
  itens: ItemMenu[];
  /** Conteúdo do botão. Sem ele, mostra os três pontinhos. */
  children?: React.ReactNode;
  classeGatilho?: string;
  /** No celular o botão pode estar na ponta esquerda da tela. */
  abrirPara?: "esquerda" | "direita-no-celular";
}) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  const opcoes = () => [...(raiz.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  useEffect(() => {
    if (!aberto) return;
    opcoes()[0]?.focus();
    function fora(e: MouseEvent) {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  function teclado(e: React.KeyboardEvent) {
    if (!aberto) return;
    const lista = opcoes();
    const atual = lista.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.stopPropagation();
      e.preventDefault();
      setAberto(false);
      gatilho.current?.focus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      lista[(atual + (e.key === "ArrowDown" ? 1 : -1) + lista.length) % lista.length]?.focus();
    } else if (e.key === "Tab") {
      setAberto(false);
    }
  }

  const classeItem = (item: ItemMenu) =>
    `flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left text-sm focus-visible:bg-painel-fundo focus-visible:outline-none ${
      item.perigo ? "text-red-700 hover:bg-red-50" : "text-painel-tinta hover:bg-painel-fundo"
    }`;

  return (
    <div ref={raiz} className="relative inline-block text-left" onKeyDown={teclado}>
      <button
        ref={gatilho}
        type="button"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label={children ? undefined : rotulo}
        onClick={() => setAberto((v) => !v)}
        className={classeGatilho}
      >
        {children ?? <Icone nome="mais" />}
      </button>
      {aberto && (
        <div
          role="menu"
          aria-label={rotulo}
          className={`absolute z-30 mt-1 w-56 overflow-hidden rounded-xl border border-painel-linha bg-white py-1 shadow-lg ${
            abrirPara === "esquerda" ? "right-0" : "left-0 sm:left-auto sm:right-0"
          }`}
        >
          {itens.map((item) =>
            item.href !== undefined ? (
              <Link
                key={item.rotulo}
                href={item.href}
                prefetch={item.baixar ? false : undefined}
                role="menuitem"
                aria-current={item.atual ? "page" : undefined}
                onClick={() => setAberto(false)}
                className={classeItem(item)}
              >
                {item.rotulo}
                {item.atual && <Icone nome="certo" className="h-4 w-4 text-forest-500" />}
              </Link>
            ) : (
              <button
                key={item.rotulo}
                type="button"
                role="menuitem"
                onClick={() => {
                  setAberto(false);
                  item.acao();
                }}
                className={classeItem(item)}
              >
                {item.rotulo}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
