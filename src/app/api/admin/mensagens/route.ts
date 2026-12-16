import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export async function GET() {
  const negado = await barrarApi("mensagens");
  if (negado) return negado;

  const mensagens = await prisma.mensagemContato.findMany({
    orderBy: { criadoEm: "desc" },
  });
  return NextResponse.json(mensagens);
}
