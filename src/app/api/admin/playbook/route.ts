import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { lerCorpoDaJogada } from "@/lib/playbookApi";
import { barrarApi, getAdminSession } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const negado = await barrarApi("playbook");
  if (negado) return negado;

  const lido = await lerCorpoDaJogada(req);
  if (!lido.ok) return lido.resposta;
  const sessao = await getAdminSession();
  const autor = sessao?.nome ?? "";

  const jogada = await prisma.jogada.create({
    data: { ...lido.dados, criadoPor: autor, atualizadoPor: autor },
    select: { id: true, nome: true },
  });
  await registrarAcao("jogada.criar", `Criou a jogada "${jogada.nome}" no playbook`);
  return NextResponse.json({ id: jogada.id });
}
