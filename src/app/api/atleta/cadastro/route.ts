import { NextRequest, NextResponse } from "next/server";
import { errosPorCampo } from "@/lib/atletaSchema";
import { conviteDoToken, receberCadastro } from "@/lib/convite";
import { cadastroSchema } from "@/lib/conviteSchema";
import { LIMITES, limitePorIp } from "@/lib/limites";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro } from "@/lib/respostaCobranca";

/** Pública: só aceita com um convite que ainda vale, e nada entra no time sem aprovação. */
export async function POST(req: NextRequest) {
  if (!(await limitePorIp(LIMITES.cadastroPorIp, req))) {
    return erro("Muitos envios seguidos. Espere uma hora e tente de novo.", 429);
  }
  const corpo = await req.json().catch(() => null);
  const convite = typeof corpo?.token === "string" ? await conviteDoToken(corpo.token) : null;
  if (!convite) return erro("Este link não vale mais. Peça um novo para a equipe.", 404);
  const dados = cadastroSchema.safeParse(corpo);
  if (!dados.success) return erro("Confira os campos marcados.", 400, { campos: errosPorCampo(dados.error) });
  return comErrosTratados(async () => {
    if (!(await prisma.planoMensalidade.findUnique({ where: { id: dados.data.planoId } }))) {
      return erro("Confira os campos marcados.", 400, { campos: { planoId: "Escolha a categoria." } });
    }
    await receberCadastro(convite.id, dados.data);
    // A resposta não conta se a pessoa já estava no time.
    return NextResponse.json({ ok: true });
  });
}
