import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { aplicarEventoNaParcela } from "@/lib/acordos";
import { modoAsaas, type AssinaturaAsaas, type CobrancaAsaas } from "@/lib/asaas";
import { aplicarEventoAsaas } from "@/lib/cobranca";
import { eventoDaAssinatura, eventoDaCobrancaDaAssinatura } from "@/lib/debitoAutomatico";
import { prisma } from "@/lib/prisma";
import { segredoConfere } from "@/lib/segredo";

export const maxDuration = 60;

const schema = z.object({
  id: z.string().min(1),
  event: z.string().min(1),
  payment: z.looseObject({ id: z.string().min(1), status: z.string(), billingType: z.string() }).optional(),
  subscription: z.looseObject({ id: z.string().min(1) }).optional(),
});

// O Asaas chama aqui quando uma cobrança muda. Ele repete o aviso até receber
// 200 e pausa a fila depois de 15 erros seguidos, então só respondemos erro
// quando vale a pena tentar de novo.
export async function POST(req: NextRequest) {
  if (!segredoConfere(req.headers.get("asaas-access-token"), process.env.ASAAS_WEBHOOK_TOKEN)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const dados = schema.safeParse(await req.json().catch(() => null));
  const assinatura = dados.success && dados.data.event.startsWith("SUBSCRIPTION_") ? dados.data.subscription : undefined;
  if (!dados.success || !(dados.data.payment || assinatura) || modoAsaas() === "desligado") {
    return NextResponse.json({ received: true });
  }
  const { id, event, payment } = dados.data;

  if (await prisma.eventoAsaas.findUnique({ where: { id } })) return NextResponse.json({ received: true });
  try {
    if (payment) {
      const cobranca = payment as unknown as CobrancaAsaas;
      // Cobrança do débito automático: primeiro liga ao mês, depois a baixa segue igual.
      await eventoDaCobrancaDaAssinatura(event, cobranca);
      if (!(await aplicarEventoNaParcela(event, cobranca))) await aplicarEventoAsaas(event, cobranca);
    } else {
      await eventoDaAssinatura(event, assinatura as unknown as AssinaturaAsaas);
    }
  } catch (e) {
    console.error("Erro ao aplicar evento do Asaas:", event, e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Tente novamente." }, { status: 500 });
  }
  // Só depois de aplicar: se algo falhar no meio, o próximo envio refaz.
  await prisma.eventoAsaas.createMany({ data: { id, tipo: event }, skipDuplicates: true });
  return NextResponse.json({ received: true });
}
