import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export async function GET() {
  const negado = await barrarApi("jogos");
  if (negado) return negado;

  const jogos = await prisma.jogo.findMany({ orderBy: { dataHora: "desc" } });
  return NextResponse.json(jogos);
}

const bodySchema = z.object({
  temporada: z.string().min(1),
  adversario: z.string().min(1),
  dataHora: z.string().min(1),
  local: z.string().min(1),
  mandante: z.boolean(),
  golsPro: z.number().int().nullable().optional(),
  golsContra: z.number().int().nullable().optional(),
  ativo: z.boolean(),
});

export async function POST(req: NextRequest) {
  const negado = await barrarApi("jogos");
  if (negado) return negado;

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", detalhes: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const jogo = await prisma.jogo.create({
    // O input datetime-local manda "YYYY-MM-DDTHH:mm" sem fuso, e o servidor
    // roda em UTC. Interpretar isso como horário de Brasília (fixo em
    // UTC-3, sem horário de verão desde 2019) evita salvar 3h adiantado.
    data: { ...parsed.data, dataHora: new Date(`${parsed.data.dataHora}-03:00`) },
  });
  return NextResponse.json(jogo);
}
