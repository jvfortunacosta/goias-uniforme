import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { prisma } from "@/lib/prisma";
import { barrarApi } from "@/lib/sessao";
import { apagarVideo, tamanhoGuardado } from "@/lib/videoteca";
import { videoSchema } from "@/lib/videotecaSchema";

type Contexto = { params: Promise<{ id: string }> };
const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

export async function PUT(req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("videoteca");
  if (negado) return negado;

  const { id } = await params;
  const dados = videoSchema.extend({ publicado: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro(dados.error.issues[0]?.message ?? "Dados inválidos.", 400);
  const { count } = await prisma.videoTreino.updateMany({ where: { id, enviado: true }, data: dados.data });
  if (count === 0) return erro("Esse vídeo não existe mais.", 404);
  await registrarAcao("video.editar", `Editou o vídeo de jogada "${dados.data.titulo}"${dados.data.publicado ? " (publicado)" : ""}`);
  return NextResponse.json({ ok: true });
}

/** O navegador avisa que terminou de enviar; quem confere é o depósito. */
export async function PATCH(_req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("videoteca");
  if (negado) return negado;

  const { id } = await params;
  const video = await prisma.videoTreino.findUnique({ where: { id } });
  if (!video) return erro("Esse vídeo não existe mais.", 404);
  if ((await tamanhoGuardado(video.chave)) !== video.tamanhoBytes) {
    return erro("O vídeo não chegou inteiro. Envie de novo.", 409);
  }
  await prisma.videoTreino.update({ where: { id }, data: { enviado: true } });
  await registrarAcao("video.criar", `Enviou o vídeo de jogada "${video.titulo}"`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("videoteca");
  if (negado) return negado;

  const { id } = await params;
  const video = await prisma.videoTreino.findUnique({ where: { id } });
  if (!video) return erro("Esse vídeo não existe mais.", 404);
  // Primeiro o arquivo: se falhar, a linha continua ali pra tentar de novo.
  try {
    await apagarVideo(video.chave);
  } catch {
    return erro("Não deu para apagar o arquivo agora. Tente de novo.", 502);
  }
  await prisma.videoTreino.deleteMany({ where: { id } });
  await registrarAcao("video.excluir", `Excluiu o vídeo de jogada "${video.titulo}"`);
  return NextResponse.json({ ok: true });
}
