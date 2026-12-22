import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { atletaSchema, errosPorCampo } from "@/lib/atletaSchema";
import { registrarAcao } from "@/lib/adminLog";
import { ehIdDeTeste, ErroAsaas, excluirCobranca, idAtual } from "@/lib/asaas";
import { anotar, sincronizarCliente } from "@/lib/cobranca";
import { atualizarValorDoDebito, desligarDebito } from "@/lib/debitoAutomatico";
import { paraData } from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const { id } = await params;
  const dados = atletaSchema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Confira os campos marcados.", 400, { campos: errosPorCampo(dados.error) });

  return comErrosTratados(async () => {
    const { dataNascimento, ...resto } = dados.data;
    const [atual, plano, repetido] = await Promise.all([
      prisma.atleta.findUnique({ where: { id } }),
      prisma.planoMensalidade.findUnique({ where: { id: resto.planoId } }),
      resto.cpf ? prisma.atleta.findFirst({ where: { cpf: resto.cpf, id: { not: id } } }) : null,
    ]);
    if (!atual) return erro("Atleta não encontrado.", 404);
    if (!plano) return erro("Confira os campos marcados.", 400, { campos: { planoId: "Escolha a categoria." } });
    if (repetido) {
      return erro("Confira os campos marcados.", 409, { campos: { cpf: `Este CPF já é de ${repetido.nome}.` } });
    }
    const atleta = await prisma.atleta.update({
      where: { id },
      data: { ...resto, dataNascimento: dataNascimento ? paraData(dataNascimento) : null },
    });
    await anotar({ atletaId: id, tipo: "cadastro", descricao: "Cadastro atualizado", autor: await nomeDeQuemFez() });
    await registrarAcao("atleta.editar", `Alterou o cadastro do atleta ${atleta.nome}`);

    // O cadastro já está salvo: se o Asaas falhar, só avisa.
    let aviso: string | undefined;
    try {
      await sincronizarCliente(atleta);
    } catch (e) {
      aviso = e instanceof ErroAsaas ? e.message : "Os dados não chegaram ao Asaas. Salve de novo mais tarde.";
    }
    const valorMudou = atual.planoId !== atleta.planoId || atual.valorEspecialCents !== atleta.valorEspecialCents;
    if (valorMudou && idAtual(atleta.asaasAssinaturaId)) {
      try {
        await atualizarValorDoDebito(id);
      } catch {
        aviso = "O valor novo não chegou ao débito automático no Asaas. Salve de novo mais tarde.";
      }
    }
    return NextResponse.json({ id, aviso });
  });
}

/** Liga ou desliga a cobrança do atleta. O histórico fica guardado. */
export async function PATCH(req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const { id } = await params;
  const dados = z.object({ ativo: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Dados inválidos.");
  return comErrosTratados(async () => {
    const atual = await prisma.atleta.findUnique({ where: { id } });
    if (!atual) return erro("Atleta não encontrado.", 404);
    // Quem sai do time para de ser cobrado no cartão.
    if (!dados.data.ativo) await desligarDebito(id, await nomeDeQuemFez(), " porque o atleta foi desativado");
    await prisma.atleta.update({ where: { id }, data: dados.data });
    const acao = dados.data.ativo ? "Reativado" : "Desativado";
    await anotar({ atletaId: id, tipo: "cadastro", descricao: acao, autor: await nomeDeQuemFez() });
    await registrarAcao("atleta.situacao", `${acao}: atleta ${atual.nome}`);
    return NextResponse.json({ ok: true });
  });
}

/** Apaga um cadastro feito por engano. Quem já pagou algum mês só pode ser desativado. */
export async function DELETE(_req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const { id } = await params;
  return comErrosTratados(async () => {
    const atleta = await prisma.atleta.findUnique({
      where: { id },
      include: { mensalidades: true, acordos: { include: { parcelas: true } } },
    });
    if (!atleta) return erro("Atleta não encontrado.", 404);
    const parcelas = atleta.acordos.flatMap((a) => a.parcelas);
    const pagouDeVerdade = [...atleta.mensalidades, ...parcelas].some((m) => m.status === "paga" && !ehIdDeTeste(m.asaasCobrancaId));
    if (pagouDeVerdade) {
      return erro("Este atleta já tem pagamento registrado, então o cadastro não pode ser apagado. Use Desativar.", 409);
    }
    // Os links de pagamento param de valer antes de o cadastro sumir.
    if (idAtual(atleta.asaasAssinaturaId) || idAtual(atleta.asaasCheckoutId)) await desligarDebito(id, null);
    for (const m of [...atleta.mensalidades, ...parcelas]) {
      const cobranca = idAtual(m.asaasCobrancaId);
      if (cobranca && m.status === "aberta") await excluirCobranca(cobranca);
    }
    await prisma.$transaction([
      prisma.historicoAtleta.deleteMany({ where: { atletaId: id } }),
      prisma.mensalidade.deleteMany({ where: { atletaId: id } }),
      prisma.acordo.deleteMany({ where: { atletaId: id } }),
      prisma.atleta.delete({ where: { id } }),
    ]);
    await registrarAcao("atleta.excluir", `Apagou o cadastro do atleta ${atleta.nome}`);
    return NextResponse.json({ ok: true });
  });
}
