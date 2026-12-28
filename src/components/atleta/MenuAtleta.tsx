"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icone } from "@/components/Icone";
import { enviarJson } from "@/lib/enviarJson";

const ABAS = [
  { href: "/atleta", label: "Mensalidades", icone: "mensalidades" },
  { href: "/atleta/playbook", label: "Jogadas", icone: "playbook" },
  { href: "/atleta/sala", label: "Sala de aula", icone: "aula" },
  { href: "/atleta/videos", label: "Vídeos", icone: "videos" },
] as const;
const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pitch";

export function MenuAtleta({ atletas }: { atletas: { id: string; nome: string }[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const escolhido = useSearchParams().get("atleta");
  const atual = atletas.find((a) => a.id === escolhido) ?? atletas[0];
  // Só quem acompanha mais de um atleta precisa do nome no endereço.
  const com = (href: string, id = atual?.id) => (atletas.length > 1 && id ? `${href}?atleta=${id}` : href);

  const ehAtiva = (href: string) => (href === "/atleta" ? pathname === "/atleta" : pathname.startsWith(href));

  async function sair() {
    await enviarJson("POST", "/api/atleta/sair");
    router.replace("/atleta/entrar");
    router.refresh();
  }

  return (
    <>
    <header className="bg-forest-800 text-chalk">
      <div className="mx-auto max-w-3xl px-4">
        <div className="flex items-center justify-between gap-3 py-2 sm:pb-0 sm:pt-3">
          <Link href="/" className={`flex min-h-11 items-center gap-2.5 rounded ${foco}`}>
            <Image src="/marca/logo-branca.png" alt="Goiás F.A., voltar ao site" width={36} height={40} className="h-9 w-auto" />
            <span className="font-heading font-bold">Área do atleta</span>
          </Link>
          <button type="button" onClick={sair} className={`min-h-11 rounded px-3 text-sm font-medium text-chalk/80 hover:text-pitch ${foco}`}>
            Sair
          </button>
        </div>
        {atletas.length > 1 && (
          <nav aria-label="Atleta" className="flex gap-2 overflow-x-auto py-2">
            {atletas.map((a) => (
              <Link
                key={a.id}
                href={com(ABAS.find((x) => x.href !== "/atleta" && pathname.startsWith(x.href))?.href ?? "/atleta", a.id)}
                aria-current={a.id === atual?.id ? "true" : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium ${foco} ${
                  a.id === atual?.id ? "border-pitch text-pitch" : "border-forest-500 text-chalk/80"
                }`}
              >
                {a.nome.split(" ")[0]}
              </Link>
            ))}
          </nav>
        )}
        <nav aria-label="Seções" className="hidden sm:flex">
          {ABAS.map((aba) => {
            const ativa = ehAtiva(aba.href);
            return (
              <Link
                key={aba.href}
                href={com(aba.href)}
                aria-current={ativa ? "page" : undefined}
                className={`inline-flex min-h-12 flex-1 items-center justify-center border-b-[3px] text-[15px] font-medium sm:flex-none sm:px-6 ${foco} ${
                  ativa ? "border-pitch text-pitch" : "border-transparent text-chalk/80 hover:text-pitch"
                }`}
              >
                {aba.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
    {/* No celular as seções ficam embaixo, perto do polegar, como num aplicativo. */}
    <nav
      aria-label="Seções"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-painel-linha bg-white pb-[env(safe-area-inset-bottom)] print:hidden sm:hidden"
    >
      {ABAS.map((aba) => {
        const ativa = ehAtiva(aba.href);
        return (
          <Link
            key={aba.href}
            href={com(aba.href)}
            aria-current={ativa ? "page" : undefined}
            className={`flex min-h-[3.75rem] flex-1 flex-col items-center justify-center gap-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest-500 ${
              ativa ? "font-semibold text-forest-500" : "font-medium text-painel-suave"
            }`}
          >
            <Icone nome={aba.icone} className="h-[22px] w-[22px]" />
            {aba.label}
          </Link>
        );
      })}
    </nav>
    </>
  );
}
