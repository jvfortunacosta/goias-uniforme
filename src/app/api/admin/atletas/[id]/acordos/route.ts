import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MAX_PARCELAS } from "@/lib/acordoRegras";
import { criarAcordo } from "@/lib/acordos";
import { registrarAcao } from "@/lib/adminLog";
import { formatCents } from "@/lib/format";
import { diaValido } from "@/lib/mensalidades";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

export const maxDuration = 60;

const schema = z.object({
  mensalidadeIds: z.array(z.string()).min(1, "Escolha pelo menos um mês.").max(36),
  totalCents: z.number().int().min(500, "Valor muito baixo."),
  parcelas: z.number().int().min(1).max(MAX_PARCELAS),
  primeiroVencimento: z.string().refine(diaValido, "Data inválida."),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const { id } = await params;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro(dados.error.issues[0]?.message ?? "Dados inválidos.");
  return comErrosTratados(async () => {
    const { atleta } = await criarAcordo(id, dados.data, await nomeDeQuemFez());
    await registrarAcao(
      "acordo.criar",
      `Fez acordo de ${formatCents(dados.data.totalCents)} em ${dados.data.parcelas}x com ${atleta.nome}`
    );
    return NextResponse.json({ ok: true });
  });
}
