import { NextRequest, NextResponse } from "next/server";
import { errosPorCampo } from "@/lib/atletaSchema";
import { conviteDoToken, receberCadastro } from "@/lib/convite";
import { cadastroSchema, senhaAtletaSchema } from "@/lib/conviteSchema";
import { LIMITES, limitePorIp } from "@/lib/limites";
import { prisma } from "@/lib/prisma";
import { embaralharSenha } from "@/lib/sessaoAtleta";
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
  const senha = senhaAtletaSchema.safeParse(corpo.senha);
  if (!dados.success || !senha.success) {
    const campos = dados.success ? {} : errosPorCampo(dados.error);
    return erro("Confira os campos marcados.", 400, {
      campos: senha.success ? campos : { ...campos, senha: senha.error.issues[0].message },
    });
  }
  return comErrosTratados(async () => {
    if (!(await prisma.planoMensalidade.findUnique({ where: { id: dados.data.planoId } }))) {
      return erro("Confira os campos marcados.", 400, { campos: { planoId: "Escolha a categoria." } });
    }
    await receberCadastro(convite.id, dados.data, await embaralharSenha(senha.data));
    // A resposta não conta se a pessoa já estava no time.
    return NextResponse.json({ ok: true });
  });
}
