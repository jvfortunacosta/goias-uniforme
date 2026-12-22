import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { barrarApi } from "@/lib/sessao";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; corteId: string }> }) {
  const negado = await barrarApi("videoteca");
  if (negado) return negado;

  const { id, corteId } = await params;
  await prisma.corteVideo.deleteMany({ where: { id: corteId, videoId: id } });
  return NextResponse.json({ ok: true });
}
