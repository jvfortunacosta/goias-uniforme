import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { anotar, lancarMes } from "@/lib/cobranca";
import { competenciaDoDia, competenciaValida, hojeEmBrasilia, maiuscula, mesEAno, somarMeses } from "@/lib/mensalidades";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

const schema = z.object({
  competencia: z.string().refine(competenciaValida),
  /** Vazio: todos os atletas ativos que ainda não têm a mensalidade do mês. */
  atletaId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const negado = await barrarApi("mensalidades");
  if (negado) return negado;

  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Dados inválidos.");
  const { competencia, atletaId } = dados.data;

  const atual = competenciaDoDia(hojeEmBrasilia());
  if (competencia > somarMeses(atual, atletaId ? 12 : 1)) return erro("Esse mês ainda está longe demais.");

  return comErrosTratados(async () => {
    const criadas = await lancarMes(competencia, atletaId);
    if (atletaId && criadas === 0) {
      return erro("Nada foi lançado: o mês já existe ou o valor deste atleta é zero.", 409);
    }
    if (atletaId) {
      await anotar({
        atletaId,
        tipo: "cobranca",
        descricao: `${maiuscula(mesEAno(competencia))} lançado`,
        autor: await nomeDeQuemFez(),
      });
    }
    await registrarAcao("mensalidade.lancar", `Lançou ${criadas} mensalidade(s) de ${mesEAno(competencia)}`);
    return NextResponse.json({ criadas });
  });
}
