import type { Prisma } from "@prisma/client";
import * as asaas from "./asaas";
import { abaterPago, dividirEmParcelas, vencimentosMensais } from "./acordoRegras";
import { anotar, dadosPagador, ErroCobranca, garantirCliente, jaFoiPagaNoAsaas, saiu } from "./cobranca";
import { formatCents } from "./format";
import {
  etapaDoAviso,
  hojeEmBrasilia,
  mesEAno,
  pagadorDe,
  paraData,
  paraDia,
  pendenciasDoCadastro,
  rotuloForma,
} from "./mensalidades";
import { emailDeParcela, enviarEmail } from "./mensalidadesEmail";
import { prisma } from "./prisma";
import { avisarPorWhatsApp } from "./whatsapp";

// Acordo: meses atrasados viram parcelas. Os meses ficam com status "acordo" e
// saem das cobranças; quem é cobrado daí em diante são as parcelas.

const comTudo = { acordo: { include: { atleta: true, parcelas: true } } } satisfies Prisma.ParcelaAcordoInclude;
type Parcela = Prisma.ParcelaAcordoGetPayload<{ include: typeof comTudo }>;

async function buscarParcela(id: string): Promise<Parcela> {
  const p = await prisma.parcelaAcordo.findUnique({ where: { id }, include: comTudo });
  if (!p) throw new ErroCobranca("Parcela não encontrada.");
  return p;
}
const nomeDaParcela = (p: Parcela) => `parcela ${p.numero} de ${p.acordo.parcelas.length} do acordo`;

export async function criarAcordo(
  atletaId: string,
  dados: { mensalidadeIds: string[]; totalCents: number; parcelas: number; primeiroVencimento: string },
  autor: string
) {
  const hoje = hojeEmBrasilia();
  const ids = [...new Set(dados.mensalidadeIds)];
  const meses = await prisma.mensalidade.findMany({
    where: { id: { in: ids }, atletaId, status: "aberta", vencimento: { lt: paraData(hoje) } },
    include: { atleta: true },
    orderBy: { competencia: "asc" },
  });
  if (meses.length === 0 || meses.length !== ids.length) {
    throw new ErroCobranca("Só entram no acordo meses atrasados e ainda não pagos. Atualize a página e confira.");
  }
  const devido = meses.reduce((t, m) => t + m.valorCents, 0);
  if (dados.totalCents > devido) throw new ErroCobranca(`O acordo não pode passar do que é devido (${formatCents(devido)}).`);
  if (dados.totalCents < dados.parcelas * 500) throw new ErroCobranca("Cada parcela precisa ter pelo menos R$ 5,00.");
  if (dados.primeiroVencimento < hoje) throw new ErroCobranca("O primeiro vencimento não pode ser no passado.");

  // Os links antigos param de valer antes: senão o mês poderia ser pago duas vezes.
  for (const m of meses) {
    if (await jaFoiPagaNoAsaas(m)) {
      throw new ErroCobranca(`O pagamento de ${mesEAno(m.competencia)} acabou de entrar. Confira e refaça o acordo.`);
    }
    const cobranca = asaas.idAtual(m.asaasCobrancaId);
    if (cobranca) {
      await asaas.excluirCobranca(cobranca);
      await prisma.mensalidade.update({ where: { id: m.id }, data: { asaasCobrancaId: null, linkPagamento: null } });
    }
  }

  const valores = dividirEmParcelas(dados.totalCents, dados.parcelas);
  const vencimentos = vencimentosMensais(dados.primeiroVencimento, dados.parcelas);
  const acordo = await prisma.$transaction(async (tx) => {
    const novo = await tx.acordo.create({
      data: {
        atletaId,
        totalCents: dados.totalCents,
        criadoPor: autor,
        parcelas: {
          create: valores.map((valorCents, i) => ({ numero: i + 1, valorCents, vencimento: paraData(vencimentos[i]) })),
        },
      },
    });
    const { count } = await tx.mensalidade.updateMany({
      where: { id: { in: ids }, status: "aberta" },
      data: { status: "acordo", acordoId: novo.id, asaasCobrancaId: null, linkPagamento: null },
    });
    if (count !== ids.length) throw new ErroCobranca("Um dos meses mudou agora. Atualize a página e refaça o acordo.");
    return novo;
  });
  await anotar({
    atletaId,
    tipo: "cobranca",
    descricao: `Acordo de ${formatCents(dados.totalCents)} em ${dados.parcelas}x, no lugar de ${meses.map((m) => mesEAno(m.competencia)).join(", ")}`,
    autor,
  });
  return { acordo, atleta: meses[0].atleta };
}

/** Link de pagamento da parcela, criando a cobrança no Asaas se precisar. */
export async function linkDaParcela(id: string, hoje = hojeEmBrasilia()): Promise<string | null> {
  const p = await buscarParcela(id);
  if (p.status !== "aberta") throw new ErroCobranca("Essa parcela não está em aberto.");
  if (asaas.modoAsaas() === "desligado") return null;
  if (p.linkPagamento && asaas.idAtual(p.asaasCobrancaId)) return p.linkPagamento;
  const clienteId = await garantirCliente(p.acordo.atleta, hoje);
  const vencimento = paraDia(p.vencimento);
  const cobranca = await asaas.criarCobranca({
    clienteId,
    valorCents: p.valorCents,
    vencimento: vencimento < hoje ? hoje : vencimento,
    descricao: `Mensalidades atrasadas, ${nomeDaParcela(p)}, ${p.acordo.atleta.nome}, Goiás F.A.`,
    referencia: p.id,
  });
  await prisma.parcelaAcordo.update({
    where: { id },
    data: { asaasCobrancaId: asaas.guardarId(cobranca.id), linkPagamento: cobranca.invoiceUrl },
  });
  return cobranca.invoiceUrl;
}

async function darBaixa(p: Parcela, dados: { dia: string; forma: string; cobrancaId?: string }, autor?: string) {
  const { count } = await prisma.parcelaAcordo.updateMany({
    where: { id: p.id, status: { not: "paga" } },
    data: {
      status: "paga",
      pagoEm: paraData(dados.dia),
      formaPagamento: dados.forma,
      ...(dados.cobrancaId ? { asaasCobrancaId: dados.cobrancaId } : {}),
    },
  });
  if (count === 0) return false;
  await anotar({
    atletaId: p.acordo.atletaId,
    tipo: "pagamento",
    descricao: `Pagou a ${nomeDaParcela(p)}, ${formatCents(p.valorCents)} (${rotuloForma(dados.forma)})`,
    autor,
  });
  if (p.acordo.status === "cancelado") {
    await anotar({
      atletaId: p.acordo.atletaId,
      tipo: "pagamento",
      descricao: "Atenção: essa parcela era de um acordo cancelado. Confira e abata o valor dos meses em aberto.",
    });
    return true;
  }
  const quitou = await prisma.acordo.updateMany({
    where: { id: p.acordoId, status: "ativo", parcelas: { none: { status: "aberta" } } },
    data: { status: "quitado", encerradoEm: new Date() },
  });
  if (quitou.count) await anotar({ atletaId: p.acordo.atletaId, tipo: "pagamento", descricao: "Acordo quitado" });
  return true;
}

/** Parcela recebida fora do site. */
export async function pagarParcela(id: string, dados: { dia: string; forma: string }, autor: string) {
  const p = await buscarParcela(id);
  if (p.status !== "aberta") throw new ErroCobranca("Essa parcela não está em aberto.");
  if (dados.dia > hojeEmBrasilia()) throw new ErroCobranca("A data do pagamento não pode ser no futuro.");
  const cobranca = asaas.idAtual(p.asaasCobrancaId);
  if (cobranca) await asaas.receberPorFora(cobranca, dados.dia, p.valorCents);
  await darBaixa(p, dados, autor);
  return p;
}

async function parcelaJaPagaNoAsaas(p: Parcela) {
  const id = asaas.idAtual(p.asaasCobrancaId);
  if (!id) return false;
  const c = await asaas.buscarCobranca(id);
  if (!asaas.COBRANCA_PAGA.includes(c.status)) return false;
  await baixarParcela(p, c);
  return true;
}

export async function cancelarAcordo(id: string, autor: string) {
  const parcelas = await prisma.parcelaAcordo.findMany({ where: { acordoId: id }, include: comTudo });
  if (parcelas.length === 0) throw new ErroCobranca("Acordo não encontrado.");
  const { atleta, status } = parcelas[0].acordo;
  if (status !== "ativo") throw new ErroCobranca("Esse acordo já foi encerrado.");
  for (const p of parcelas.filter((x) => x.status === "aberta")) {
    if (await parcelaJaPagaNoAsaas(p)) {
      throw new ErroCobranca("Acabou de entrar um pagamento deste acordo. Atualize a página e confira antes de cancelar.");
    }
    const cobranca = asaas.idAtual(p.asaasCobrancaId);
    if (cobranca) {
      await asaas.excluirCobranca(cobranca);
      await prisma.parcelaAcordo.update({ where: { id: p.id }, data: { asaasCobrancaId: null, linkPagamento: null } });
    }
  }

  const pago = await prisma.$transaction(async (tx) => {
    const { count } = await tx.acordo.updateMany({
      where: { id, status: "ativo" },
      data: { status: "cancelado", encerradoEm: new Date() },
    });
    if (count === 0) throw new ErroCobranca("Esse acordo já foi encerrado.");
    await tx.parcelaAcordo.updateMany({ where: { acordoId: id, status: "aberta" }, data: { status: "cancelada" } });
    const pagas = await tx.parcelaAcordo.findMany({ where: { acordoId: id, status: "paga" }, orderBy: { pagoEm: "desc" } });
    const pagoCents = pagas.reduce((t, x) => t + x.valorCents, 0);
    const meses = await tx.mensalidade.findMany({
      where: { acordoId: id, status: "acordo" },
      orderBy: { competencia: "asc" },
    });
    for (const { mes, restoCents } of abaterPago(meses, pagoCents)) {
      await tx.mensalidade.update({
        where: { id: mes.id },
        data:
          restoCents === 0
            ? { status: "paga", pagoEm: pagas[0].pagoEm, formaPagamento: pagas[0].formaPagamento }
            : { status: "aberta", valorCents: restoCents },
      });
    }
    return pagoCents;
  });
  await anotar({
    atletaId: atleta.id,
    tipo: "cobranca",
    descricao: `Acordo cancelado. Os meses voltaram a ser cobrados${pago ? `, já descontados ${formatCents(pago)} pagos` : ""}`,
    autor,
  });
  return atleta;
}

// --- Asaas ----------------------------------------------------------------

async function baixarParcela(p: Parcela, c: asaas.CobrancaAsaas) {
  const dia = (c.clientPaymentDate ?? c.paymentDate ?? c.confirmedDate ?? hojeEmBrasilia()).slice(0, 10);
  const forma = c.status === "RECEIVED_IN_CASH" ? "dinheiro" : asaas.formaDoAsaas(c.billingType);
  return darBaixa(p, { dia, forma, cobrancaId: asaas.guardarId(c.id) });
}

/** Aplica um evento do Asaas se ele for de uma parcela. false: não é de acordo. */
export async function aplicarEventoNaParcela(evento: string, c: asaas.CobrancaAsaas): Promise<boolean> {
  const p = await prisma.parcelaAcordo.findFirst({
    where: {
      OR: [{ asaasCobrancaId: asaas.guardarId(c.id) }, ...(c.externalReference ? [{ id: c.externalReference }] : [])],
    },
    include: comTudo,
  });
  if (!p) return false;
  const { atletaId } = p.acordo;
  if (evento === "PAYMENT_RECEIVED" || evento === "PAYMENT_CONFIRMED") {
    await baixarParcela(p, c);
    return true;
  }
  if (p.asaasCobrancaId !== asaas.guardarId(c.id)) return true;

  if (evento === "PAYMENT_REFUNDED" || evento === "PAYMENT_RECEIVED_IN_CASH_UNDONE") {
    const estorno = evento === "PAYMENT_REFUNDED";
    await prisma.$transaction([
      prisma.parcelaAcordo.update({
        where: { id: p.id },
        data: {
          status: p.acordo.status === "cancelado" ? "cancelada" : "aberta",
          pagoEm: null,
          formaPagamento: null,
          ...(estorno ? { asaasCobrancaId: null, linkPagamento: null } : {}),
        },
      }),
      prisma.acordo.updateMany({ where: { id: p.acordoId, status: "quitado" }, data: { status: "ativo", encerradoEm: null } }),
    ]);
    await anotar({ atletaId, tipo: "pagamento", descricao: `Pagamento da ${nomeDaParcela(p)} ${estorno ? "estornado" : "desfeito"} no Asaas` });
  } else if (evento === "PAYMENT_CHARGEBACK_REQUESTED") {
    await anotar({ atletaId, tipo: "pagamento", descricao: `Atenção: o pagamento da ${nomeDaParcela(p)} foi contestado no cartão. Confira no Asaas.` });
  } else if (evento === "PAYMENT_DELETED") {
    await prisma.parcelaAcordo.updateMany({
      where: { id: p.id, status: "aberta" },
      data: { asaasCobrancaId: null, linkPagamento: null },
    });
  }
  return true;
}

// --- Avisos ---------------------------------------------------------------

/** Lembretes das parcelas, nos mesmos dias das mensalidades. Pode rodar de novo sem repetir. */
export async function avisarParcelas(agora = new Date(), limiteMs = 20_000) {
  const inicio = Date.now();
  const hoje = hojeEmBrasilia(agora);
  const resumo = { avisos: 0, falhas: 0 };
  const config = await prisma.configuracaoMensalidade.findUnique({ where: { id: 1 } });
  if (!config?.cobrancaAutomatica || asaas.modoAsaas() === "desligado") return resumo;

  const parcelas = await prisma.parcelaAcordo.findMany({
    where: { status: "aberta", acordo: { status: "ativo" }, vencimento: { lte: new Date(paraData(hoje).getTime() + 5 * 86_400_000) } },
    include: comTudo,
    orderBy: { vencimento: "asc" },
  });
  for (const p of parcelas) {
    if (Date.now() - inicio > limiteMs) break;
    const etapa = etapaDoAviso(paraDia(p.vencimento), hoje);
    const { atleta } = p.acordo;
    const pagador = pagadorDe(dadosPagador(atleta), hoje);
    if (etapa === null || pendenciasDoCadastro(dadosPagador(atleta), hoje).some((f) => f.bloqueia)) continue;
    const chave = `parcela:${p.id}:${etapa}`;
    try {
      if (await prisma.historicoAtleta.findUnique({ where: { chave } })) continue;
      if (await parcelaJaPagaNoAsaas(p)) continue;
      const link = await linkDaParcela(p.id, hoje);
      const { count } = await prisma.historicoAtleta.createMany({
        data: { atletaId: atleta.id, tipo: "email", descricao: `E-mail da ${nomeDaParcela(p)}`, chave },
        skipDuplicates: true,
      });
      if (count === 0 || !link) continue;
      const cobrado = { descricao: nomeDaParcela(p), valorCents: p.valorCents, vencimento: paraDia(p.vencimento), link };
      const envio = await enviarEmail(pagador.email!, emailDeParcela({ pagador, atleta: atleta.nome, ...cobrado, hoje }));
      if (envio === "falhou" || envio === "sem_servico") {
        await prisma.historicoAtleta.delete({ where: { chave } });
        resumo.falhas++;
        continue;
      }
      if (saiu(envio)) resumo.avisos++;
      await avisarPorWhatsApp({ atleta, pagador, chave, hoje, ...cobrado });
    } catch (e) {
      resumo.falhas++;
      console.error("Falha ao avisar parcela:", e instanceof Error ? e.message : e);
    }
  }
  return resumo;
}
