import Image from "next/image";
import { cartao } from "@/components/AdminUi";
import { CadastroForm } from "@/components/atleta/CadastroForm";
import { conviteDoToken } from "@/lib/convite";
import { hojeEmBrasilia } from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CadastroPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const convite = await conviteDoToken(token);
  const planos = convite ? await prisma.planoMensalidade.findMany({ orderBy: { ordem: "asc" } }) : [];
  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-8">
      <div className="mb-6 text-center">
        <Image src="/marca/logo-verde.png" alt="Goiás F.A." width={723} height={800} priority className="mx-auto h-16 w-auto" />
        <h1 className="mt-3 font-heading text-2xl font-bold">Cadastro de atleta</h1>
      </div>
      {convite ? (
        <CadastroForm token={token} planos={planos} hoje={hojeEmBrasilia()} />
      ) : (
        <p className={`p-5 text-center text-[15px] ${cartao}`}>Este link não vale mais. Peça um novo para a equipe.</p>
      )}
    </main>
  );
}
