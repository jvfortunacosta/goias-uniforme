import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { MENSAGEM_SELETIVA_ENCERRADA, seletivaEstaAberta } from "@/lib/loja";
import { dentroDoLimite, LIMITES, limitePorIp } from "@/lib/limites";
import { mpPreference } from "@/lib/mercadopago";
import { dadosPagadorSeletiva, itemSeletiva } from "@/lib/seletivaPagamento";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ inscricaoId: z.string().min(1).max(40) });

// Alternativa ao pagamento direto no site: gera o link do checkout do próprio
// Mercado Pago (o mesmo tipo de link que aprovou cartões recusados no Brick).
// O external_reference é a inscrição, então o webhook marca como paga sozinho.
export async function POST(req: NextRequest) {
  if (!(await seletivaEstaAberta())) {
    return NextResponse.json({ error: MENSAGEM_SELETIVA_ENCERRADA }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const inscricao = await prisma.inscricaoSeletiva.findUnique({
    where: { id: parsed.data.inscricaoId },
  });
  if (!inscricao) {
    return NextResponse.json({ error: "Inscrição não encontrada." }, { status: 404 });
  }
  if (inscricao.statusPagamento === "pago") {
    return NextResponse.json({ error: "Esta inscrição já foi paga." }, { status: 409 });
  }

  const dentro =
    (await limitePorIp(LIMITES.pagamentoPorIp, req)) &&
    (await dentroDoLimite(LIMITES.linkPorInscricao, inscricao.id));
  if (!dentro) {
    return NextResponse.json(
      { error: "Foram geradas muitas cobranças em pouco tempo. Espere uma hora e tente de novo." },
      { status: 429 }
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;
  const { primeiroNome, sobrenome, telefone } = dadosPagadorSeletiva(inscricao);

  try {
    const preference = await mpPreference.create({
      body: {
        items: [{ ...itemSeletiva(inscricao), currency_id: "BRL" }],
        payer: {
          name: primeiroNome,
          surname: sobrenome,
          email: inscricao.email,
          phone: telefone,
        },
        external_reference: inscricao.id,
        notification_url: `${siteUrl}/api/webhooks/mercadopago`,
        statement_descriptor: "GOIASFA",
        back_urls: {
          success: `${siteUrl}/seletiva`,
          pending: `${siteUrl}/seletiva`,
          failure: `${siteUrl}/seletiva`,
        },
        auto_return: "approved",
      },
    });

    if (!preference.init_point) throw new Error("Preference sem init_point");
    return NextResponse.json({ url: preference.init_point });
  } catch (err) {
    console.error("Erro ao gerar link de pagamento da seletiva:", err);
    return NextResponse.json(
      { error: "Não foi possível gerar o link de pagamento. Tente novamente." },
      { status: 502 }
    );
  }
}
