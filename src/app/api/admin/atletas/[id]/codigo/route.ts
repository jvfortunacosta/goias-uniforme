import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { anotar } from "@/lib/cobranca";
import { contatosDeAcesso } from "@/lib/convite";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";
import { criarCodigo, VALIDADE_CODIGO_EQUIPE_MS } from "@/lib/sessaoAtleta";

/** Código de entrada para a equipe mandar pelo WhatsApp, quando o e-mail não chega. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;
  const { id } = await params;
  const dados = z.object({ quem: z.enum(["atleta", "responsavel"]) }).safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Dados inválidos.");
  return comErrosTratados(async () => {
    const atleta = await prisma.atleta.findUnique({ where: { id } });
    if (!atleta) return erro("Atleta não encontrado.", 404);
    const contato = contatosDeAcesso(atleta).find((c) => c.quem === dados.data.quem);
    const codigo = contato && (await criarCodigo(contato.email, VALIDADE_CODIGO_EQUIPE_MS));
    if (!codigo) return erro("Este contato não tem acesso. Confira o e-mail e a data de nascimento na ficha.", 409);
    await anotar({
      atletaId: id,
      tipo: "cadastro",
      descricao: `Código de acesso gerado para ${contato.rotulo.toLowerCase()}`,
      autor: await nomeDeQuemFez(),
    });
    await registrarAcao("atleta.codigo", `Gerou um código de acesso para o atleta ${atleta.nome}`);
    return NextResponse.json({ codigo });
  });
}
