import { CabecalhoPagina, cartao, Selo, tituloSecao } from "@/components/AdminUi";
import { MensalidadesConfigForm } from "@/components/MensalidadesConfigForm";
import { modoAsaas, type ModoAsaas } from "@/lib/asaas";
import { getConfiguracaoMensalidade } from "@/lib/cobranca";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const ASAAS: Record<ModoAsaas, { rotulo: string; tom: "sucesso" | "alerta" | "neutro"; texto: string }> = {
  producao: { rotulo: "Conectado", tom: "sucesso", texto: "Pix, boleto e cartão estão valendo." },
  teste: {
    rotulo: "Modo de teste",
    tom: "alerta",
    texto: "Os links não cobram de verdade e nenhum atleta recebe e-mail.",
  },
  desligado: {
    rotulo: "Não conectado",
    tom: "neutro",
    texto: "Falta colocar a chave do Asaas no site. Até lá, os pagamentos são registrados na mão.",
  },
};

export default async function ConfigMensalidadesPage() {
  await exigirPagina("mensalidades");
  const [config, planos] = await Promise.all([
    getConfiguracaoMensalidade(),
    prisma.planoMensalidade.findMany({
      orderBy: { ordem: "asc" },
      include: { _count: { select: { atletas: { where: { ativo: true } } } } },
    }),
  ]);
  const modo = modoAsaas();
  const asaas = ASAAS[modo];
  const semAviso = modo !== "desligado" && !process.env.ASAAS_WEBHOOK_TOKEN;

  return (
    <div className="max-w-2xl">
      <CabecalhoPagina
        titulo="Configurar mensalidades"
        voltar={{ href: "/admin/mensalidades", rotulo: "Mensalidades" }}
      />
      <section aria-labelledby="config-asaas" className={`mb-5 p-5 sm:p-6 ${cartao}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="config-asaas" className={tituloSecao}>
            Asaas
          </h2>
          <Selo tom={asaas.tom}>{asaas.rotulo}</Selo>
        </div>
        <p className="mt-1 text-[15px] text-painel-suave">{asaas.texto}</p>
        {semAviso && (
          <p className="mt-2 text-[15px] text-[#7a4300]">
            Falta o aviso de pagamento (webhook). Sem ele a baixa não é feita na hora.
          </p>
        )}
      </section>
      <MensalidadesConfigForm
        planos={planos.map((p) => ({ id: p.id, nome: p.nome, valorCents: p.valorCents, atletas: p._count.atletas }))}
        diaVencimento={config.diaVencimento}
        cobrancaAutomatica={config.cobrancaAutomatica}
        debitoAutomatico={config.debitoAutomatico}
        podeLigar={modo !== "desligado"}
      />
    </div>
  );
}
