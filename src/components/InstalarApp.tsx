"use client";

import { useEffect, useState } from "react";

// Instalar o site como app (tela inicial do celular ou do computador).
// Chrome, Edge e Android avisam com o evento beforeinstallprompt, e aí dá
// para abrir a janela de instalação deles com um botão. iPhone e Safari no
// Mac não têm isso: lá a pessoa instala pelo menu do navegador, e o que dá
// para fazer é mostrar o caminho.

type PedidoDeInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    /** Guardado pelo script do layout raiz, caso o evento chegue antes da página carregar. */
    __pedidoInstalacao?: PedidoDeInstalacao | null;
  }
}

export type ModoInstalacao = "botao" | "iphone" | "mac";

function jaInstalado() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function modoPeloMenu(): ModoInstalacao | null {
  const ua = navigator.userAgent;
  // iPad novo se apresenta como Mac, mas tem tela de toque.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Macintosh/.test(ua) && /Version\/[\d.]+.*Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua)) {
    return "mac";
  }
  return null;
}

/** Diz se dá para instalar neste aparelho e como. Null: já instalado ou o navegador não instala. */
export function useInstalarApp() {
  const [pedido, setPedido] = useState<PedidoDeInstalacao | null>(null);
  const [modo, setModo] = useState<ModoInstalacao | null>(null);

  useEffect(() => {
    if (jaInstalado()) return;
    if (window.__pedidoInstalacao) {
      setPedido(window.__pedidoInstalacao);
      setModo("botao");
    } else {
      setModo(modoPeloMenu());
    }
    function aoPedir(e: Event) {
      e.preventDefault();
      window.__pedidoInstalacao = e as PedidoDeInstalacao;
      setPedido(e as PedidoDeInstalacao);
      setModo("botao");
    }
    function aoInstalar() {
      window.__pedidoInstalacao = null;
      setPedido(null);
      setModo(null);
    }
    window.addEventListener("beforeinstallprompt", aoPedir);
    window.addEventListener("appinstalled", aoInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoPedir);
      window.removeEventListener("appinstalled", aoInstalar);
    };
  }, []);

  async function instalar() {
    if (!pedido) return;
    await pedido.prompt();
    await pedido.userChoice;
    // A janela do navegador só abre uma vez por pedido.
    window.__pedidoInstalacao = null;
    setPedido(null);
    setModo(null);
  }

  return { modo, instalar };
}

function Passos({ modo, className = "" }: { modo: ModoInstalacao; className?: string }) {
  if (modo === "mac") {
    return (
      <p className={`text-sm ${className}`}>
        No Safari, abra o menu <strong>Arquivo</strong> e escolha <strong>Adicionar ao Dock</strong>.
      </p>
    );
  }
  return (
    <ol className={`list-decimal space-y-1 pl-5 text-sm ${className}`}>
      <li>
        Toque em <strong>Compartilhar</strong>, o quadrado com a seta para cima. Se ele não aparecer, toque antes em{" "}
        <strong>⋯</strong>.
      </li>
      <li>
        Toque em <strong>Adicionar à Tela de Início</strong>.
      </li>
      <li>
        Toque em <strong>Adicionar</strong>.
      </li>
    </ol>
  );
}

const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2";
const DISPENSADO = "goias:instalar-app-dispensado";
const DIAS_SEM_MOSTRAR = 30;

/** Aviso no alto da área do atleta. "Agora não" esconde por 30 dias. */
export function FaixaInstalarApp() {
  const { modo, instalar } = useInstalarApp();
  const [dispensado, setDispensado] = useState(true);
  const [passos, setPassos] = useState(false);

  useEffect(() => {
    const quando = Number(localStorage.getItem(DISPENSADO) ?? 0);
    setDispensado(Date.now() - quando < DIAS_SEM_MOSTRAR * 24 * 60 * 60 * 1000);
  }, []);

  if (!modo || dispensado) return null;

  function dispensar() {
    localStorage.setItem(DISPENSADO, String(Date.now()));
    setDispensado(true);
  }

  return (
    <aside aria-label="Instalar o app" className="mb-6 rounded-xl border border-painel-linha bg-white p-4">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- ícone fixo, já no tamanho certo */}
        <img src="/app/icone-192.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Instale a área do atleta</p>
          <p className="mt-0.5 text-sm text-painel-suave">
            Fica na tela do celular ou do computador e abre com um toque, como um aplicativo.
          </p>
          {passos && modo !== "botao" && <Passos modo={modo} className="mt-3" />}
          <div className="mt-3 flex flex-wrap gap-2">
            {modo === "botao" ? (
              <button
                type="button"
                onClick={instalar}
                className={`min-h-11 rounded-lg bg-forest-500 px-5 text-sm font-semibold text-white hover:bg-forest-600 ${foco}`}
              >
                Instalar
              </button>
            ) : (
              !passos && (
                <button
                  type="button"
                  onClick={() => setPassos(true)}
                  className={`min-h-11 rounded-lg bg-forest-500 px-5 text-sm font-semibold text-white hover:bg-forest-600 ${foco}`}
                >
                  Como instalar
                </button>
              )
            )}
            <button
              type="button"
              onClick={dispensar}
              className={`min-h-11 rounded-lg border border-painel-linha px-4 text-sm font-medium text-painel-tinta hover:bg-painel-fundo ${foco}`}
            >
              {passos ? "Fechar" : "Agora não"}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

/** Item no menu do painel. Some depois de instalado. */
export function ItemInstalarApp() {
  const { modo, instalar } = useInstalarApp();
  const [passos, setPassos] = useState(false);
  if (!modo) return null;
  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={modo === "botao" ? instalar : () => setPassos((v) => !v)}
        aria-expanded={modo === "botao" ? undefined : passos}
        className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-painel-tinta transition-colors hover:bg-painel-fundo ${foco}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
          <path d="M12 7v7m0 0-3-3m3 3 3-3M10 18.5h4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Instalar o app
      </button>
      {passos && modo !== "botao" && <Passos modo={modo} className="mt-1 px-3 text-painel-suave" />}
    </div>
  );
}
