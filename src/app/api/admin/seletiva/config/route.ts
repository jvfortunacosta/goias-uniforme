import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  aberta: z.boolean(),
  dataLimite: z.string().nullable().optional(),
  mensagemEncerramento: z.string().trim().min(1).max(500).optional(),
});

export async function PUT(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }
  const { aberta, dataLimite, mensagemEncerramento } = parsed.data;

  const dados = {
    seletivaAberta: aberta,
    ...(dataLimite !== undefined ? { seletivaDataLimite: dataLimite ? new Date(dataLimite) : null } : {}),
    ...(mensagemEncerramento !== undefined ? { seletivaMensagemEncerramento: mensagemEncerramento } : {}),
  };

  const config = await prisma.configuracaoLoja.upsert({
    where: { id: 1 },
    update: dados,
    create: { id: 1, ...dados },
  });

  return NextResponse.json({
    aberta: config.seletivaAberta,
    dataLimite: config.seletivaDataLimite,
    mensagemEncerramento: config.seletivaMensagemEncerramento,
  });
}
