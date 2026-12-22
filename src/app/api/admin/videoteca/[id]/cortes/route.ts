import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { barrarApi } from "@/lib/sessao";
import { corteSchema } from "@/lib/videotecaSchema";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("videoteca");
  if (negado) return negado;

  const { id } = await params;
  const dados = corteSchema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: dados.error.issues[0]?.message ?? "Dados inválidos." }, { status: 400 });
  const [video, jogada] = await Promise.all([
    prisma.videoTreino.findUnique({ where: { id }, include: { _count: { select: { cortes: true } } } }),
    dados.data.jogadaId ? prisma.jogada.findUnique({ where: { id: dados.data.jogadaId } }) : null,
  ]);
  if (!video) return NextResponse.json({ error: "Esse vídeo não existe mais." }, { status: 404 });
  if (dados.data.jogadaId && !jogada) return NextResponse.json({ error: "Essa jogada não existe mais." }, { status: 400 });
  if (video._count.cortes >= 200) return NextResponse.json({ error: "Este vídeo já tem 200 cortes." }, { status: 409 });
  const corte = await prisma.corteVideo.create({ data: { ...dados.data, videoId: id } });
  return NextResponse.json({ id: corte.id });
}
