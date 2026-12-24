import { NextRequest, NextResponse } from "next/server";
import { registrarAcao } from "@/lib/adminLog";
import { callSheetSchema } from "@/lib/callSheet";
import { prisma } from "@/lib/prisma";
import { barrarApi, getAdminSession } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };
const sumiu = () => NextResponse.json({ error: "Essa call sheet não existe mais." }, { status: 404 });

export async function PUT(req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("playbook");
  if (negado) return negado;
  const { id } = await params;
  const texto = await req.text().catch(() => "");
  if (texto.length > 200_000) return NextResponse.json({ error: "Call sheet grande demais para salvar." }, { status: 413 });
  let json: unknown = null;
  try {
    json = JSON.parse(texto);
  } catch {
    // Cai no erro de dados inválidos abaixo.
  }
  const lido = callSheetSchema.safeParse(json);
  if (!lido.success) return NextResponse.json({ error: lido.error.issues[0]?.path[0] === "nome" ? "Dê um nome para a call sheet." : "Dados da call sheet inválidos." }, { status: 400 });
  const { count } = await prisma.callSheet.updateMany({ where: { id }, data: { ...lido.data, atualizadoPor: (await getAdminSession())?.nome ?? "" } });
  if (count === 0) return sumiu();
  await registrarAcao("callsheet.editar", `Editou a call sheet "${lido.data.nome}"`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("playbook");
  if (negado) return negado;
  const { id } = await params;
  const c = await prisma.callSheet.findUnique({ where: { id }, select: { nome: true } });
  if (!c) return sumiu();
  await prisma.callSheet.deleteMany({ where: { id } });
  await registrarAcao("callsheet.excluir", `Excluiu a call sheet "${c.nome}"`);
  return NextResponse.json({ ok: true });
}
