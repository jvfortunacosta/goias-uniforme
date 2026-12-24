import { NextRequest, NextResponse } from "next/server";
import { registrarAcao } from "@/lib/adminLog";
import { LIMITES_CALL_SHEET, novaCallSheetSchema, OPCOES_PADRAO } from "@/lib/callSheet";
import { prisma } from "@/lib/prisma";
import { barrarApi, getAdminSession } from "@/lib/sessao";

export async function POST(req: NextRequest) {
  const negado = await barrarApi("playbook");
  if (negado) return negado;
  const lido = novaCallSheetSchema.safeParse(await req.json().catch(() => null));
  if (!lido.success) return NextResponse.json({ error: "Dê um nome para a call sheet." }, { status: 400 });
  const atualizadoPor = (await getAdminSession())?.nome ?? "";
  const d = lido.data;
  let data;
  if ("copiarDe" in d) {
    const antes = await prisma.callSheet.findUnique({ where: { id: d.copiarDe } });
    if (!antes) return NextResponse.json({ error: "Essa call sheet não existe mais." }, { status: 404 });
    data = { nome: `Cópia de ${antes.nome}`.slice(0, LIMITES_CALL_SHEET.nome), modalidade: antes.modalidade, blocos: antes.blocos ?? [], opcoes: antes.opcoes ?? {} };
  } else data = { ...d, blocos: [], opcoes: OPCOES_PADRAO };
  const nova = await prisma.callSheet.create({ data: { ...data, atualizadoPor }, select: { id: true, nome: true } });
  await registrarAcao("callsheet.criar", `Criou a call sheet "${nova.nome}"`);
  return NextResponse.json({ id: nova.id });
}
