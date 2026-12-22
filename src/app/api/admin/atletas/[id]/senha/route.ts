import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { anotar } from "@/lib/cobranca";
import { contatosDeAcesso } from "@/lib/convite";
import { senhaAtletaSchema } from "@/lib/conviteSchema";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";
import { criarLinkSenha, definirSenha, embaralharSenha } from "@/lib/sessaoAtleta";

const schema = z.object({ quem: z.enum(["atleta", "responsavel"]), senha: senhaAtletaSchema.optional() });

/** Com senha, troca na hora. Sem senha, cria o link para a própria pessoa escolher. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;
  const { id } = await params;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro(dados.error.issues[0].message);
  const { quem, senha } = dados.data;
  return comErrosTratados(async () => {
    const atleta = await prisma.atleta.findUnique({ where: { id } });
    if (!atleta) return erro("Atleta não encontrado.", 404);
    const contato = contatosDeAcesso(atleta).find((c) => c.quem === quem);
    if (!contato) return erro("Este contato não tem acesso. Confira o e-mail e a data de nascimento na ficha.", 409);
    const token = senha ? null : await criarLinkSenha(contato.email);
    if (senha) await definirSenha(contato.email, await embaralharSenha(senha));
    const feito = senha ? "Trocou a senha" : "Gerou o link de senha";
    await anotar({
      atletaId: id,
      tipo: "cadastro",
      descricao: `${senha ? "Senha trocada" : "Link de senha gerado"} pela equipe para ${contato.rotulo.toLowerCase()}`,
      autor: await nomeDeQuemFez(),
    });
    await registrarAcao("atleta.senha", `${feito} (${contato.rotulo.toLowerCase()}) de ${atleta.nome}`);
    return NextResponse.json({ token });
  });
}
