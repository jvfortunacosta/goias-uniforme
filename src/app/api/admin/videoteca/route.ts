import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { barrarApi, getAdminSession } from "@/lib/sessao";
import { enderecoDeEnvio, videotecaLigada } from "@/lib/videoteca";
import { novoVideoSchema, TIPOS_VIDEO } from "@/lib/videotecaSchema";

export async function POST(req: NextRequest) {
  const negado = await barrarApi("videoteca");
  if (negado) return negado;

  if (!videotecaLigada()) {
    return NextResponse.json({ error: "O depósito de vídeos ainda não foi configurado." }, { status: 409 });
  }
  const dados = novoVideoSchema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: dados.error.issues[0]?.message ?? "Dados inválidos." }, { status: 400 });
  const chave = `videos/${randomUUID()}.${TIPOS_VIDEO[dados.data.tipo]}`;
  const video = await prisma.videoTreino.create({
    data: { ...dados.data, chave, criadoPor: (await getAdminSession())?.nome ?? "" },
  });
  return NextResponse.json({ id: video.id, envio: await enderecoDeEnvio(chave, video.tipo, video.tamanhoBytes) });
}
