"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { enviarJson } from "@/lib/enviarJson";

const ABAS = [
  { href: "/atleta", label: "Mensalidades" },
  { href: "/atleta/playbook", label: "Jogadas" },
  { href: "/atleta/videos", label: "Vídeos" },
];
const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pitch";

export function MenuAtleta({ atletas }: { atletas: { id: string; nome: string }[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const escolhido = useSearchParams().get("atleta");
  const atual = atletas.find((a) => a.id === escolhido) ?? atletas[0];
  // Só quem acompanha mais de um atleta precisa do nome no endereço.
  const com = (href: string, id = atual?.id) => (atletas.length > 1 && id ? `${href}?atleta=${id}` : href);

  async function sair() {
    await enviarJson("POST", "/api/atleta/sair");
    router.replace("/atleta/entrar");
    router.refresh();
  }

  return (
    <header className="bg-forest-800 text-chalk">
      <div className="mx-auto max-w-3xl px-4">
        <div className="flex items-center justify-between gap-3 pt-3">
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
        <nav aria-label="Seções" className="flex">
          {ABAS.map((aba) => {
            const ativa = aba.href === "/atleta" ? pathname === "/atleta" : pathname.startsWith(aba.href);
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
  );
}
