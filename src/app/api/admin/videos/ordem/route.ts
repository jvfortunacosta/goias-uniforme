import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(200) });

// Salva a ordem da lista (arrastar ou mover com os botões): posição = ordem.
export async function PUT(req: NextRequest) {
  const negado = await barrarApi("videos");
  if (negado) return negado;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }
  await prisma.$transaction(
    parsed.data.ids.map((id, ordem) => prisma.video.update({ where: { id }, data: { ordem } }))
  );
  return NextResponse.json({ ok: true });
}
