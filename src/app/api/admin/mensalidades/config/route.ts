import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { modoAsaas } from "@/lib/asaas";
import { formatCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

const schema = z.object({
  diaVencimento: z.number().int().min(1).max(28),
  cobrancaAutomatica: z.boolean(),
  debitoAutomatico: z.boolean().default(false),
  planos: z
    .array(
      z.object({
        id: z.string(),
        nome: z.string().trim().min(2).max(40),
        valorCents: z.number().int().min(500).max(200_000),
      })
    )
    .min(1),
});

export async function PUT(req: NextRequest) {
  const negado = await barrarApi("mensalidades");
  if (negado) return negado;

  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Confira os valores: cada um precisa ser de pelo menos R$ 5,00.");
  const { planos, ...config } = dados.data;
  if ((config.cobrancaAutomatica || config.debitoAutomatico) && modoAsaas() === "desligado") {
    return erro("Conecte o Asaas antes de ligar a cobrança automática.", 409);
  }
  return comErrosTratados(async () => {
    await prisma.$transaction([
      prisma.configuracaoMensalidade.upsert({ where: { id: 1 }, update: config, create: { id: 1, ...config } }),
      ...planos.map((p) =>
        prisma.planoMensalidade.update({ where: { id: p.id }, data: { nome: p.nome, valorCents: p.valorCents } })
      ),
    ]);
    await registrarAcao(
      "mensalidade.config",
      `Mensalidades: vence dia ${config.diaVencimento}, cobrança automática ${
        config.cobrancaAutomatica ? "ligada" : "desligada"
      }, débito automático ${config.debitoAutomatico ? "oferecido" : "não oferecido"}, ${planos.map((p) => `${p.nome} ${formatCents(p.valorCents)}`).join(", ")}`
    );
    return NextResponse.json({ ok: true });
  });
}
