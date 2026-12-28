import Link from "next/link";
import { MODALIDADES, type Modalidade } from "@/lib/playbook";

export function AbasDaAula({ base, atual, atleta }: { base: string; atual: Modalidade; /** Só para quem acompanha mais de um. */ atleta?: string }) {
  return (
    <nav aria-label="Modalidade" className="mb-6 flex gap-2">
      {MODALIDADES.map((m) => (
        <Link key={m.valor} href={`${base}?m=${m.valor}${atleta ? `&atleta=${atleta}` : ""}`} aria-current={m.valor === atual ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-5 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${m.valor === atual ? "border-forest-500 bg-forest-500 text-white" : "border-painel-controle bg-white hover:bg-painel-fundo"}`}>{m.label}</Link>
      ))}
    </nav>
  );
}
