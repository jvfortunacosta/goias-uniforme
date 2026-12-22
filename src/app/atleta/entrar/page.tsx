import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EntrarForm } from "@/components/atleta/EntrarForm";
import { getAcessos } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

export default async function EntrarPage() {
  if ((await getAcessos()).length > 0) redirect("/atleta");
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col px-4 pb-10 pt-6 sm:justify-center">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-forest-700 hover:underline">
        Voltar ao site
      </Link>
      <div className="mb-6 mt-4 text-center">
        <Image src="/marca/logo-verde.png" alt="Goiás F.A." width={723} height={800} priority className="mx-auto h-16 w-auto" />
        <h1 className="mt-3 font-heading text-2xl font-bold">Área do atleta</h1>
        <p className="mt-1 text-[15px] text-painel-suave">Mensalidades, jogadas e vídeos do time.</p>
      </div>
      <EntrarForm />
    </main>
  );
}
