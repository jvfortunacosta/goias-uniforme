import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jogadaDoAtleta } from "@/lib/conteudoAtleta";
import { prisma } from "@/lib/prisma";
import { getAcessos } from "@/lib/sessaoAtleta";

const schema = z.object({ atletaId: z.string().max(40), jogadaId: z.string().max(40), estudei: z.boolean() });

export async function POST(req: NextRequest) {
  const acessos = await getAcessos();
  if (acessos.length === 0) return NextResponse.json({ error: "Sua sessão terminou. Entre de novo." }, { status: 401 });
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const { atletaId, jogadaId, estudei } = dados.data;
  const acesso = acessos.find((a) => a.atleta.id === atletaId && a.esportivo);
  if (!acesso || !(await jogadaDoAtleta(jogadaId, acesso.atleta))) {
    return NextResponse.json({ error: "Essa jogada não está disponível." }, { status: 404 });
  }
  if (estudei) {
    await prisma.estudoJogada.upsert({
      where: { jogadaId_atletaId: { jogadaId, atletaId } },
      create: { jogadaId, atletaId },
      update: { em: new Date() },
    });
  } else {
    await prisma.estudoJogada.deleteMany({ where: { jogadaId, atletaId } });
  }
  return NextResponse.json({ ok: true });
}
