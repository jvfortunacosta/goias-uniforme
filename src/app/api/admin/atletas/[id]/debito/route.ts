import { NextRequest, NextResponse } from "next/server";
import { registrarAcao } from "@/lib/adminLog";
import { desligarDebito } from "@/lib/debitoAutomatico";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };

/** A equipe desliga o débito automático do atleta (cartão perdido, pedido do atleta). */
export async function DELETE(_req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const { id } = await params;
  return comErrosTratados(async () => {
    const atleta = await prisma.atleta.findUnique({ where: { id } });
    if (!atleta) return erro("Atleta não encontrado.", 404);
    await desligarDebito(id, await nomeDeQuemFez());
    await registrarAcao("atleta.debito", `Desligou o débito automático do atleta ${atleta.nome}`);
    return NextResponse.json({ ok: true });
  });
}
