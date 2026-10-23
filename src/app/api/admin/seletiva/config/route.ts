import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ aberta: z.boolean() });

export async function PUT(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const config = await prisma.configuracaoLoja.upsert({
    where: { id: 1 },
    update: { seletivaAberta: parsed.data.aberta },
    create: { id: 1, seletivaAberta: parsed.data.aberta },
  });

  return NextResponse.json({ aberta: config.seletivaAberta });
}
