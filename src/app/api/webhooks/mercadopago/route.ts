import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { mpPayment, mpPreference } from "@/lib/mercadopago";
import { sendPaymentConfirmedEmail, sendSeletivaConfirmadaEmail } from "@/lib/email";
import { registrarPagamentoInscricao, registrarPagamentoPedido } from "@/lib/registrarPagamento";

function validarAssinatura(
  xSignature: string,
  xRequestId: string,
  dataId: string
): boolean {
  const partes = Object.fromEntries(
    xSignature.split(",").map((par) => {
      const [chave, valor] = par.split("=");
      return [chave?.trim(), valor?.trim()];
    })
  );
  const ts = partes.ts;
  const v1 = partes.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const esperado = crypto
    .createHmac("sha256", process.env.MP_WEBHOOK_SECRET!)
    .update(manifest)
    .digest("hex");

  return crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(v1));
}

export async function POST(req: NextRequest) {
  const url = new URL(req.url);
  const body = await req.json().catch(() => null);

  const topic = url.searchParams.get("type") ?? body?.type ?? body?.topic;
  if (topic && topic !== "payment") {
    return NextResponse.json({ received: true });
  }

  const dataId =
    url.searchParams.get("data.id") ?? body?.data?.id ?? body?.id;
  const xSignature = req.headers.get("x-signature");
  const xRequestId = req.headers.get("x-request-id");

  if (!dataId || !xSignature || !xRequestId) {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }

  let assinaturaValida: boolean;
  try {
    assinaturaValida = validarAssinatura(xSignature, xRequestId, String(dataId));
  } catch {
    assinaturaValida = false;
  }

  if (!assinaturaValida) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  const payment = await mpPayment.get({ id: String(dataId) });

  let pedido = await prisma.pedido.findFirst({
    where: { mercadopagoPaymentId: String(payment.id) },
  });

  if (!pedido && payment.external_reference) {
    pedido = await prisma.pedido.findUnique({
      where: { id: payment.external_reference },
    });
  }

  if (!pedido) {
    await processarPagamentoSeletiva(payment);
    return NextResponse.json({ received: true });
  }

  const { recemPago, pedido: pago } = await registrarPagamentoPedido(pedido.id, payment);

  if (recemPago && pago) {
    sendPaymentConfirmedEmail(pago).catch((e) =>
      console.error("Erro ao enviar e-mail de pagamento:", e)
    );
    if (pago.mercadopagoPreferenceId) {
      const itemsExpirados = pago.itens.map((item) => ({
        id: String(item.produtoId),
        title: item.nomeProduto,
        quantity: 1,
        unit_price: item.precoUnitarioCents / 100,
        currency_id: "BRL",
      }));
      itemsExpirados.push({
        id: "frete",
        title: `Frete${pago.freteServico ? ` (${pago.freteServico})` : ""}`,
        quantity: 1,
        unit_price: pago.freteCents / 100,
        currency_id: "BRL",
      });

      mpPreference
        .update({
          id: pago.mercadopagoPreferenceId,
          updatePreferenceRequest: {
            items: itemsExpirados,
            expires: true,
            expiration_date_to: new Date().toISOString(),
          },
        })
        .catch((e) => console.error("Erro ao expirar link de pagamento:", e));
    }
  }

  return NextResponse.json({ received: true });
}

async function processarPagamentoSeletiva(
  payment: Awaited<ReturnType<typeof mpPayment.get>>
) {
  let inscricao = await prisma.inscricaoSeletiva.findFirst({
    where: { mercadopagoPaymentId: String(payment.id) },
  });

  if (!inscricao && payment.external_reference) {
    inscricao = await prisma.inscricaoSeletiva.findUnique({
      where: { id: payment.external_reference },
    });
  }

  if (!inscricao) return;

  const { recemPago, inscricao: paga } = await registrarPagamentoInscricao(inscricao.id, payment);
  if (!recemPago || !paga) return;

  sendSeletivaConfirmadaEmail(paga).catch((e) =>
    console.error("Erro ao enviar e-mail de confirmação da seletiva:", e)
  );
}

export async function GET() {
  return NextResponse.json({ ok: true });
}
