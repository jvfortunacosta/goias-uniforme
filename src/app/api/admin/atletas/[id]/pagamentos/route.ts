import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { ErroCobranca, registrarPagamento } from "@/lib/cobranca";
import { diaValido, FORMAS_PAGAMENTO, nomeDoMes } from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

export const maxDuration = 60;

const schema = z.object({
  ids: z.array(z.string()).min(1, "Escolha pelo menos um mês.").max(24),
  dia: z.string().refine(diaValido, "Data inválida."),
  forma: z.enum(FORMAS_PAGAMENTO.map((f) => f.valor) as [string, ...string[]]),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const { id } = await params;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro(dados.error.issues[0]?.message ?? "Dados inválidos.");
  const { ids, dia, forma } = dados.data;

  return comErrosTratados(async () => {
    const doAtleta = await prisma.mensalidade.findMany({
      where: { id: { in: ids }, atletaId: id },
      include: { atleta: { select: { nome: true } } },
      orderBy: { competencia: "asc" },
    });
    if (doAtleta.length !== new Set(ids).size) return erro("Mensalidade não encontrada.", 404);

    const autor = await nomeDeQuemFez();
    const feitos: string[] = [];
    try {
      for (const m of doAtleta) {
        await registrarPagamento(m.id, { dia, forma }, autor);
        feitos.push(nomeDoMes(m.competencia));
      }
    } catch (e) {
      // Diz até onde foi, pra ninguém registrar de novo o que já entrou.
      if (feitos.length && e instanceof Error) {
        throw new ErroCobranca(`Registrado: ${feitos.join(", ")}. O restante não entrou. ${e.message}`);
      }
      throw e;
    } finally {
      if (feitos.length) {
        await registrarAcao("mensalidade.pagar", `Registrou pagamento de ${feitos.join(", ")} de ${doAtleta[0].atleta.nome}`);
      }
    }
    return NextResponse.json({ ok: true });
  });
}
