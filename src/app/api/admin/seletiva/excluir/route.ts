import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(50) });

// Exclusão reversível: só marca excluidoEm. Inscrição paga nunca é excluída.
export async function POST(req: NextRequest) {
  const negado = await barrarApi("seletiva");
  if (negado) return negado;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }
  const { ids } = parsed.data;

  const pagas = await prisma.inscricaoSeletiva.count({
    where: { id: { in: ids }, statusPagamento: "pago" },
  });
  if (pagas > 0) {
    return NextResponse.json(
      { error: "Não é possível excluir uma inscrição já paga." },
      { status: 409 }
    );
  }

  const nomes = await prisma.inscricaoSeletiva.findMany({
    where: { id: { in: ids }, excluidoEm: null },
    select: { nomeCompleto: true },
  });
  const resultado = await prisma.inscricaoSeletiva.updateMany({
    where: { id: { in: ids }, statusPagamento: { not: "pago" }, excluidoEm: null },
    data: { excluidoEm: new Date() },
  });
  if (resultado.count > 0) {
    await registrarAcao(
      "seletiva.excluir",
      `Excluiu a inscrição de ${nomes[0]?.nomeCompleto.trim() ?? "atleta"}${resultado.count > 1 ? ` (${resultado.count} tentativas)` : ""}`
    );
  }

  return NextResponse.json({ excluidas: resultado.count });
}
