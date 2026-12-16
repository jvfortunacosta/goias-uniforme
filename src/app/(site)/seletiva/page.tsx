import { SeletivaForm, type RetornoCheckout } from "@/components/SeletivaForm";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getConfiguracaoLoja, seletivaAbertaAgora } from "@/lib/loja";
import { mpPayment } from "@/lib/mercadopago";
import { formatCents } from "@/lib/format";
import { EDICAO_ATUAL as edicao } from "@/lib/seletivaEvento";

export const metadata = { title: "Seletiva - Goiás F.A." };

type SearchParams = {
  external_reference?: string;
  status?: string;
  collection_status?: string;
  payment_id?: string;
};

// Quando o cliente paga pelo link do Mercado Pago, ele volta pra cá com o id
// da inscrição em external_reference e o resultado em status. Qualquer pessoa
// pode montar esse endereço, então "confirmada" só aparece se o banco ou o
// próprio Mercado Pago disserem que foi paga.
async function carregarRetorno(params: SearchParams): Promise<RetornoCheckout | undefined> {
  if (typeof params.external_reference !== "string") return undefined;

  const inscricao = await prisma.inscricaoSeletiva.findUnique({
    where: { id: params.external_reference },
    select: { id: true, valorCents: true, statusPagamento: true },
  });
  if (!inscricao || inscricao.statusPagamento === "estornado") return undefined;

  const status = params.status ?? params.collection_status;
  let situacao: RetornoCheckout["situacao"] = "nao_pago";
  if (inscricao.statusPagamento === "pago") situacao = "pago";
  else if (status === "approved") {
    situacao = (await aprovadoNoMercadoPago(params.payment_id, inscricao.id)) ? "pago" : "pendente";
  } else if (status === "pending" || status === "in_process") situacao = "pendente";
  else if (status === "rejected") situacao = "recusado";

  return { inscricaoId: inscricao.id, valorCents: inscricao.valorCents, situacao };
}

// O cliente costuma voltar segundos antes do aviso automático chegar.
async function aprovadoNoMercadoPago(pagamentoId: unknown, inscricaoId: string) {
  if (typeof pagamentoId !== "string" || !/^\d{5,20}$/.test(pagamentoId)) return false;
  try {
    const pagamento = await mpPayment.get({ id: pagamentoId });
    return pagamento.status === "approved" && pagamento.external_reference === inscricaoId;
  } catch {
    return false;
  }
}

export default async function SeletivaPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [retorno, config] = await Promise.all([carregarRetorno(await searchParams), getConfiguracaoLoja()]);
  const aberta = seletivaAbertaAgora(config);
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
          <p className="mt-4 max-w-xl text-chalk/70">{edicao.publico}</p>

          <dl className="mt-8 grid grid-cols-1 gap-4 text-chalk sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">Data</dt>
              <dd className="font-medium">{edicao.data}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">Local</dt>
              <dd className="font-medium">
                {edicao.local}
                {edicao.mapaUrl && (
                  <>
                    {" "}
                    <a
                      href={edicao.mapaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="whitespace-nowrap text-pitch underline underline-offset-2 hover:text-pitch-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
                    >
                      Ver no mapa
                    </a>
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">
                Inscrição + camiseta
              </dt>
              <dd className="font-medium">{formatCents(edicao.valorCents)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-chalk/50">Formato</dt>
              <dd className="font-medium">{edicao.formato}</dd>
            </div>
          </dl>

          <p className="mt-6 max-w-xl text-sm text-chalk/60">{edicao.aviso}</p>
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
            <p className="mx-auto mt-2 max-w-md whitespace-pre-line text-sm text-slate-600">
              {config.seletivaMensagemEncerramento}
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
