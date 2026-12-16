import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { getConfiguracaoLoja } from "@/lib/loja";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export async function GET() {
  const negado = await barrarApi("config");
  if (negado) return negado;

  const config = await getConfiguracaoLoja();
  return NextResponse.json(config);
}

const bodySchema = z.object({
  vendasAbertas: z.boolean(),
  dataLimite: z.string().nullable(),
  mensagemEncerramento: z.string().min(1),
});

export async function PUT(req: NextRequest) {
  const negado = await barrarApi("config");
  if (negado) return negado;

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const { vendasAbertas, dataLimite, mensagemEncerramento } = parsed.data;

  const antes = await prisma.configuracaoLoja.findUnique({ where: { id: 1 } });
  const config = await prisma.configuracaoLoja.upsert({
    where: { id: 1 },
    update: {
      vendasAbertas,
      dataLimite: dataLimite ? new Date(dataLimite) : null,
      mensagemEncerramento,
    },
    create: {
      id: 1,
      vendasAbertas,
      dataLimite: dataLimite ? new Date(dataLimite) : null,
      mensagemEncerramento,
    },
  });

  if (antes?.vendasAbertas !== config.vendasAbertas) {
    await registrarAcao(
      config.vendasAbertas ? "loja.abrir" : "loja.encerrar",
      config.vendasAbertas ? "Abriu as vendas da loja" : "Encerrou as vendas da loja"
    );
  } else if (
    antes?.dataLimite?.getTime() !== config.dataLimite?.getTime() ||
    antes?.mensagemEncerramento !== config.mensagemEncerramento
  ) {
    await registrarAcao("loja.configurar", "Alterou a data limite ou a mensagem de encerramento da loja");
  }

  return NextResponse.json(config);
}
