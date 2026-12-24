import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { barrarApi } from "@/lib/sessao";

const schema = z.object({ pdfAtletas: z.boolean() });

export async function PUT(req: NextRequest) {
  const negado = await barrarApi("playbook");
  if (negado) return negado;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  await prisma.configuracaoLoja.upsert({ where: { id: 1 }, update: dados.data, create: { id: 1, ...dados.data } });
  return NextResponse.json({ ok: true });
}
