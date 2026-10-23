import { SeletivaForm, type RetornoCheckout } from "@/components/SeletivaForm";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { seletivaEstaAberta } from "@/lib/loja";

export const metadata = { title: "Seletiva 2026 - Goiás F.A." };

type SearchParams = {
  external_reference?: string;
  status?: string;
  collection_status?: string;
};

// Quando o cliente paga pelo link do Mercado Pago, ele volta pra cá com o id
// da inscrição em external_reference e o resultado em status.
async function carregarRetorno(params: SearchParams): Promise<RetornoCheckout | undefined> {
  if (!params.external_reference) return undefined;

  const inscricao = await prisma.inscricaoSeletiva.findUnique({
    where: { id: params.external_reference },
    select: { id: true, valorCents: true, email: true, statusPagamento: true },
  });
  if (!inscricao) return undefined;

  const status = params.status ?? params.collection_status;
  let situacao: RetornoCheckout["situacao"] = "nao_pago";
  if (inscricao.statusPagamento === "pago" || status === "approved") situacao = "pago";
  else if (status === "pending" || status === "in_process") situacao = "pendente";
  else if (status === "rejected") situacao = "recusado";

  return {
    inscricaoId: inscricao.id,
    valorCents: inscricao.valorCents,
    email: inscricao.email,
    situacao,
  };
}

export default async function SeletivaPage({ searchParams }: { searchParams: SearchParams }) {
  const [retorno, aberta] = await Promise.all([
    carregarRetorno(searchParams),
    seletivaEstaAberta(),
  ]);
  // Quem volta do Mercado Pago com pagamento aprovado ou em análise ainda vê
  // o status, mesmo depois das inscrições fecharem.
  const mostrarFormulario =
    aberta || retorno?.situacao === "pago" || retorno?.situacao === "pendente";

  return (
    <div>
      <section className="relative overflow-hidden bg-forest-800">
        <div className="absolute inset-0 bg-hash-lines opacity-60" />
        <div className="relative mx-auto max-w-5xl px-4 py-14 sm:py-20">
          <p className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-pitch">
            {aberta ? "Inscrições abertas" : "Inscrições encerradas"}
          </p>
          <h1 className="mt-3 font-display text-4xl uppercase leading-[0.95] text-chalk sm:text-6xl">
            Seletiva Goiás F.A.
          </h1>
          <p className="mt-4 max-w-xl text-chalk/70">
            Futebol Americano a partir de 16 anos e Flag Football a partir de 13
            anos. Sem experiência prévia necessária.
          </p>

          <dl className="mt-8 grid grid-cols-1 gap-4 text-chalk sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">Data</dt>
              <dd className="font-medium">21/10/2026, às 20:30</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">Local</dt>
              <dd className="font-medium">Clube Oásis (C-197 - St. Bueno)</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">
                Inscrição + camiseta
              </dt>
              <dd className="font-medium">R$ 50</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">Formato</dt>
              <dd className="font-medium">Exercícios de força e agilidade</dd>
            </div>
          </dl>

          <p className="mt-6 max-w-xl text-sm text-chalk/60">
            Necessário uso de chuteira society ou tênis. Proibido chuteira de cravo e
            roupas vermelhas.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-4 py-10">
        {mostrarFormulario ? (
          <>
            <h2 className="mb-6 font-heading text-xl font-bold uppercase tracking-wide text-forest-800">
              Inscreva-se
            </h2>
            <SeletivaForm retorno={retorno} />
          </>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <p className="font-heading text-lg font-bold uppercase tracking-wide text-forest-800">
              Inscrições encerradas
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              A Seletiva Goiás F.A. 2026 já aconteceu. Obrigado a todos que participaram!
              Fique de olho no site para a próxima seletiva.
            </p>
            <Link
              href="/agenda"
              className="mt-5 inline-block rounded-md bg-forest-700 px-5 py-2.5 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800"
            >
              Ver agenda do time
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
