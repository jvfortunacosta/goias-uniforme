import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(50) });

export async function POST(req: NextRequest) {
  const negado = await barrarApi("seletiva");
  if (negado) return negado;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const nomes = await prisma.inscricaoSeletiva.findMany({
    where: { id: { in: parsed.data.ids }, excluidoEm: { not: null } },
    select: { nomeCompleto: true },
  });
  const resultado = await prisma.inscricaoSeletiva.updateMany({
    where: { id: { in: parsed.data.ids }, excluidoEm: { not: null } },
    data: { excluidoEm: null },
  });
  if (resultado.count > 0) {
    await registrarAcao("seletiva.restaurar", `Restaurou a inscrição de ${nomes[0]?.nomeCompleto.trim() ?? "atleta"}`);
  }

  return NextResponse.json({ restauradas: resultado.count });
}
