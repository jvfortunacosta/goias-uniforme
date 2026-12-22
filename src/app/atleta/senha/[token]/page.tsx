import Image from "next/image";
import Link from "next/link";
import { botaoSecundario, cartao } from "@/components/AdminUi";
import { NovaSenhaForm } from "@/components/atleta/NovaSenhaForm";
import { emailDoLink } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

export default async function NovaSenhaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const email = await emailDoLink(token);
  return (
    <main className="mx-auto w-full max-w-sm px-4 pb-10 pt-8">
      <div className="mb-6 text-center">
        <Image src="/marca/logo-verde.png" alt="Goiás F.A." width={723} height={800} priority className="mx-auto h-16 w-auto" />
        <h1 className="mt-3 font-heading text-2xl font-bold">Sua senha</h1>
      </div>
      {email ? (
        <NovaSenhaForm token={token} email={email} />
      ) : (
        <div className={`p-5 text-center text-[15px] ${cartao}`}>
          <p>Este link já foi usado ou venceu. Se você já criou a senha, é só entrar. Se não, peça outro link para a equipe.</p>
          <Link href="/atleta/entrar" className={`${botaoSecundario} mt-4`}>
            Ir para a entrada
          </Link>
        </div>
      )}
    </main>
  );
}
