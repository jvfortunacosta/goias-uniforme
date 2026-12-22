import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { lerCorpoDaJogada } from "@/lib/playbookApi";
import { barrarApi, getAdminSession } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const negado = await barrarApi("playbook");
  if (negado) return negado;

  const { id } = await params;
  const lido = await lerCorpoDaJogada(req);
  if (!lido.ok) return lido.resposta;
  const existe = await prisma.jogada.findUnique({ where: { id }, select: { modalidade: true } });
  if (!existe) {
    return NextResponse.json({ error: "Essa jogada não existe mais." }, { status: 404 });
  }
  // A modalidade muda o tamanho do campo: o desenho não serviria no outro.
  if (existe.modalidade !== lido.dados.modalidade) {
    return NextResponse.json({ error: "Não dá para trocar a modalidade de uma jogada salva." }, { status: 400 });
  }
  const sessao = await getAdminSession();

  const jogada = await prisma.jogada.update({
    where: { id },
    data: { ...lido.dados, atualizadoPor: sessao?.nome ?? "" },
    select: { id: true, nome: true },
  });
  await registrarAcao("jogada.editar", `Editou a jogada "${jogada.nome}" do playbook`);
  return NextResponse.json({ id: jogada.id });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const negado = await barrarApi("playbook");
  if (negado) return negado;

  const { id } = await params;
  const jogada = await prisma.jogada.findUnique({ where: { id }, select: { nome: true } });
  if (!jogada) {
    return NextResponse.json({ error: "Essa jogada não existe mais." }, { status: 404 });
  }
  await prisma.jogada.deleteMany({ where: { id } });
  await registrarAcao("jogada.excluir", `Excluiu a jogada "${jogada.nome}" do playbook`);
  return NextResponse.json({ ok: true });
}
