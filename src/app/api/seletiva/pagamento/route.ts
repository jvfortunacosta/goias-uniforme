import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { MENSAGEM_SELETIVA_ENCERRADA, seletivaEstaAberta } from "@/lib/loja";
import { sendSeletivaConfirmadaEmail } from "@/lib/email";
import { dentroDoLimite, LIMITES, limitePorIp } from "@/lib/limites";
import { mpPayment } from "@/lib/mercadopago";
import { registrarPagamentoInscricao } from "@/lib/registrarPagamento";
import { dadosPagadorSeletiva, itemSeletiva } from "@/lib/seletivaPagamento";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  inscricaoId: z.string().min(1).max(40),
  deviceId: z.string().max(200).optional(),
  formData: z.object({
    transaction_amount: z.number(),
    token: z.string().max(200).optional(),
    installments: z.number().optional(),
    payment_method_id: z.string().max(60),
    issuer_id: z.union([z.string().max(20), z.number()]).optional(),
    payer: z.object({
      // Sem e-mail no formulário, vale o da inscrição.
      email: z.string().email().max(254).optional(),
      identification: z
        .object({
          type: z.string().max(20).optional(),
          number: z.string().max(30).optional(),
        })
        .optional(),
    }),
  }),
});

export async function POST(req: NextRequest) {
  if (!(await seletivaEstaAberta())) {
    return NextResponse.json({ error: MENSAGEM_SELETIVA_ENCERRADA }, { status: 403 });
  }
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados de pagamento inválidos." },
      { status: 400 }
    );
  }

  const { inscricaoId, formData, deviceId } = parsed.data;

  const inscricao = await prisma.inscricaoSeletiva.findUnique({
    where: { id: inscricaoId },
  });
  if (!inscricao) {
    return NextResponse.json({ error: "Inscrição não encontrada." }, { status: 404 });
  }
  if (inscricao.statusPagamento === "pago") {
    return NextResponse.json({ error: "Esta inscrição já foi paga." }, { status: 409 });
  }

  // Sem limite, a conta do clube serviria pra testar cartões roubados. O Pix tem
  // contagem separada: quem errou o cartão ainda consegue pagar.
  const ehPix = formData.payment_method_id === "pix";
  const dentro =
    (await limitePorIp(LIMITES.pagamentoPorIp, req)) &&
    (ehPix
      ? await dentroDoLimite(LIMITES.pixPorInscricao, inscricao.id)
      : (await dentroDoLimite(LIMITES.cartaoPorInscricao, inscricao.id)) &&
        (await limitePorIp(LIMITES.cartaoPorIp, req)) &&
        (await dentroDoLimite(LIMITES.cartaoNoSite, "todos")));
  if (!dentro) {
    return NextResponse.json(
      {
        error: ehPix
          ? "Foram gerados muitos códigos Pix em pouco tempo. Espere uma hora e tente de novo."
          : "Foram feitas muitas tentativas com cartão. Pague com Pix ou use o botão do Mercado Pago.",
      },
      { status: 429 }
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;
  const { primeiroNome, sobrenome, telefone } = dadosPagadorSeletiva(inscricao);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  try {
    const payment = await mpPayment.create({
      body: {
        transaction_amount: inscricao.valorCents / 100,
        token: formData.token,
        installments: formData.installments ?? 1,
        payment_method_id: formData.payment_method_id,
        issuer_id: formData.issuer_id ? Number(formData.issuer_id) : undefined,
        payer: {
          email: formData.payer.email ?? inscricao.email,
          identification: formData.payer.identification,
          first_name: primeiroNome,
          last_name: sobrenome,
        },
        additional_info: {
          ip_address: ip,
          items: [itemSeletiva(inscricao)],
          payer: { first_name: primeiroNome, last_name: sobrenome, phone: telefone },
        },
        description: itemSeletiva(inscricao).title,
        statement_descriptor: "GOIASFA",
        external_reference: inscricao.id,
        notification_url: `${siteUrl}/api/webhooks/mercadopago`,
      },
      requestOptions: deviceId ? { meliSessionId: deviceId } : undefined,
    });

    // A cobrança já foi feita: se a gravação falhar, responder erro faria a
    // pessoa pagar de novo. O aviso automático do Mercado Pago grava depois.
    const registro = await registrarPagamentoInscricao(inscricao.id, payment).catch((e) => {
      console.error(`Pagamento ${payment.id} feito, mas ainda não gravado:`, e);
      return null;
    });

    if (registro?.recemPago && registro.inscricao) {
      sendSeletivaConfirmadaEmail(registro.inscricao).catch((e) =>
        console.error("Erro ao enviar e-mail de confirmação da seletiva:", e)
      );
    }

    return NextResponse.json({
      status: payment.status,
      status_detail: payment.status_detail,
      payment_method_id: payment.payment_method_id,
      point_of_interaction: payment.point_of_interaction ?? null,
    });
  } catch (err) {
    console.error("Erro ao processar pagamento da seletiva:", err);
    return NextResponse.json(
      { error: "Não foi possível processar o pagamento. Tente novamente." },
      { status: 502 }
    );
  }
}
