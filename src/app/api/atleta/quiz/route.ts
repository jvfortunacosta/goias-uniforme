import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { corrigir, quizSchema } from "@/lib/rotas";
import { getAcessos } from "@/lib/sessaoAtleta";

const schema = quizSchema.extend({ atletaId: z.string().max(40) });

/** Fim de uma rodada do quiz de rotas. Fica a última e a melhor nota. */
export async function POST(req: NextRequest) {
  const acessos = await getAcessos();
  if (acessos.length === 0) return NextResponse.json({ error: "Sua sessão terminou. Entre de novo." }, { status: 401 });
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const { atletaId, modalidade, respostas } = dados.data;
  if (!acessos.some((a) => a.atleta.id === atletaId && a.esportivo)) {
    return NextResponse.json({ error: "O quiz não está disponível para este atleta." }, { status: 404 });
  }
  const { acertos, erradas } = corrigir(respostas);
  const chave = { atletaId_modalidade: { atletaId, modalidade } };
  const antes = await prisma.quizDeRotas.findUnique({ where: chave });
  const melhor = Math.max(antes?.melhor ?? 0, acertos);
  await prisma.quizDeRotas.upsert({
    where: chave,
    create: { atletaId, modalidade, melhor, acertos, erradas },
    update: { melhor, acertos, erradas, vezes: { increment: 1 }, em: new Date() },
  });
  return NextResponse.json({ acertos, erradas, melhor });
}
