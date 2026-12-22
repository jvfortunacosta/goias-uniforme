import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { linkDaParcela, pagarParcela } from "@/lib/acordos";
import { registrarAcao } from "@/lib/adminLog";
import { diaValido, FORMAS_PAGAMENTO } from "@/lib/mensalidades";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

export const maxDuration = 60;

const schema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("link") }),
  z.object({
    acao: z.literal("pagar"),
    dia: z.string().refine(diaValido, "Data inválida."),
    forma: z.enum(FORMAS_PAGAMENTO.map((f) => f.valor) as [string, ...string[]]),
  }),
]);

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("acordos");
  if (negado) return negado;

  const { id } = await params;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro(dados.error.issues[0]?.message ?? "Dados inválidos.");
  const pedido = dados.data;
  return comErrosTratados(async () => {
    if (pedido.acao === "link") {
      const link = await linkDaParcela(id);
      return link ? NextResponse.json({ link }) : erro("O link sai quando o Asaas estiver conectado.", 409);
    }
    const p = await pagarParcela(id, pedido, await nomeDeQuemFez());
    await registrarAcao("acordo.pagar", `Registrou a parcela ${p.numero} do acordo de ${p.acordo.atleta.nome}`);
    return NextResponse.json({ ok: true });
  });
}
