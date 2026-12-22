import { NextRequest, NextResponse } from "next/server";
import { cancelarAcordo } from "@/lib/acordos";
import { registrarAcao } from "@/lib/adminLog";
import { comErrosTratados, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

export const maxDuration = 60;

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("acordos");
  if (negado) return negado;

  const { id } = await params;
  return comErrosTratados(async () => {
    const atleta = await cancelarAcordo(id, await nomeDeQuemFez());
    await registrarAcao("acordo.cancelar", `Cancelou o acordo de ${atleta.nome}`);
    return NextResponse.json({ ok: true });
  });
}
