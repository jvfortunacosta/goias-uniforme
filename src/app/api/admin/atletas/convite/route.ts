import { NextResponse } from "next/server";
import { registrarAcao } from "@/lib/adminLog";
import { encerrarConvites, gerarConvite } from "@/lib/convite";
import { comErrosTratados, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

export async function POST() {
  const negado = await barrarApi("atletas");
  if (negado) return negado;
  return comErrosTratados(async () => {
    await gerarConvite(await nomeDeQuemFez());
    await registrarAcao("atleta.convite", "Criou um link de convite para atletas");
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE() {
  const negado = await barrarApi("atletas");
  if (negado) return negado;
  return comErrosTratados(async () => {
    await encerrarConvites();
    await registrarAcao("atleta.convite", "Encerrou o link de convite para atletas");
    return NextResponse.json({ ok: true });
  });
}
