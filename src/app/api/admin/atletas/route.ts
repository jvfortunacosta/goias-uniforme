import { NextRequest, NextResponse } from "next/server";
import { atletaSchema, errosPorCampo } from "@/lib/atletaSchema";
import { registrarAcao } from "@/lib/adminLog";
import { anotar } from "@/lib/cobranca";
import { paraData } from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

export async function POST(req: NextRequest) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const dados = atletaSchema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Confira os campos marcados.", 400, { campos: errosPorCampo(dados.error) });

  return comErrosTratados(async () => {
    const { dataNascimento, ...resto } = dados.data;
    const [plano, repetido] = await Promise.all([
      prisma.planoMensalidade.findUnique({ where: { id: resto.planoId } }),
      resto.cpf ? prisma.atleta.findFirst({ where: { cpf: resto.cpf } }) : null,
    ]);
    if (!plano) return erro("Confira os campos marcados.", 400, { campos: { planoId: "Escolha a categoria." } });
    if (repetido) {
      return erro("Confira os campos marcados.", 409, { campos: { cpf: `Este CPF já é de ${repetido.nome}.` } });
    }
    const atleta = await prisma.atleta.create({
      data: { ...resto, dataNascimento: dataNascimento ? paraData(dataNascimento) : null },
    });
    await anotar({ atletaId: atleta.id, tipo: "cadastro", descricao: "Cadastro criado", autor: await nomeDeQuemFez() });
    await registrarAcao("atleta.criar", `Cadastrou o atleta ${atleta.nome}`);
    return NextResponse.json({ id: atleta.id });
  });
}
