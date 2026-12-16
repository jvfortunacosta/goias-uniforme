import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  aberta: z.boolean(),
  dataLimite: z.string().nullable().optional(),
  mensagemEncerramento: z.string().trim().min(1).max(500).optional(),
});

export async function PUT(req: NextRequest) {
  const negado = await barrarApi("seletiva");
  if (negado) return negado;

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

  const antes = await prisma.configuracaoLoja.findUnique({ where: { id: 1 } });
  const config = await prisma.configuracaoLoja.upsert({
    where: { id: 1 },
    update: dados,
    create: { id: 1, ...dados },
  });
  if (antes?.seletivaAberta !== config.seletivaAberta) {
    await registrarAcao(
      config.seletivaAberta ? "seletiva.abrir" : "seletiva.encerrar",
      config.seletivaAberta ? "Reabriu as inscrições da seletiva" : "Encerrou as inscrições da seletiva"
    );
  } else if (
    antes?.seletivaDataLimite?.getTime() !== config.seletivaDataLimite?.getTime() ||
    antes?.seletivaMensagemEncerramento !== config.seletivaMensagemEncerramento
  ) {
    await registrarAcao("seletiva.configurar", "Alterou a data limite ou a mensagem de encerramento da seletiva");
  }

  return NextResponse.json({
    aberta: config.seletivaAberta,
    dataLimite: config.seletivaDataLimite,
    mensagemEncerramento: config.seletivaMensagemEncerramento,
  });
}
