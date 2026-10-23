import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(50) });

export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const resultado = await prisma.inscricaoSeletiva.updateMany({
    where: { id: { in: parsed.data.ids }, excluidoEm: { not: null } },
    data: { excluidoEm: null },
  });

  return NextResponse.json({ restauradas: resultado.count });
}
