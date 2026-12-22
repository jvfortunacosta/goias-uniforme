import type { Atleta } from "@prisma/client";
import * as asaas from "./asaas";
import {
  anotar,
  baixarPeloAsaas,
  dadosPagador,
  ErroCobranca,
  garantirCliente,
  getConfiguracaoMensalidade,
  lancarMes,
  valorDoAtleta,
} from "./cobranca";
import { LOGO_CHECKOUT_BASE64 } from "./logoCheckout";
import { competenciaDoDia, hojeEmBrasilia, mesEAno, pagadorDe, somarMeses, vencimentoDa } from "./mensalidades";
import { prisma } from "./prisma";

// Débito automático no cartão. O atleta (ou o responsável) abre o Checkout do
// Asaas e digita o cartão lá: o número nunca passa pelo site. O Asaas cria uma
// assinatura mensal, e cada mês ela gera uma cobrança que tenta o cartão no
// vencimento. Aqui ligamos cada cobrança da assinatura à mensalidade do mês,
// e a baixa segue pelo mesmo caminho das outras formas de pagamento.

/** O Checkout vale 60 minutos. Depois disso a tela volta a oferecer o débito. */
const ESPERA_NA_TELA_MS = 2 * 60 * 60 * 1000;
/** Depois disso a rotina desiste de procurar a assinatura de um Checkout. */
const ESPERA_MAXIMA_MS = 24 * 60 * 60 * 1000;

export type EstadoDebito = "ligado" | "esperando" | "desligado";

export function estadoDoDebito(a: Atleta, agora = new Date()): EstadoDebito {
  if (asaas.idAtual(a.asaasAssinaturaId)) return "ligado";
  const recente = a.checkoutCriadoEm && agora.getTime() - a.checkoutCriadoEm.getTime() < ESPERA_NA_TELA_MS;
  return asaas.idAtual(a.asaasCheckoutId) && recente ? "esperando" : "desligado";
}

/** Primeiro mês que o cartão vai pagar: o primeiro que ainda não venceu e não foi resolvido. */
export async function primeiroMesDoDebito(a: Atleta, hoje: string, dia: number): Promise<string> {
  const resolvidos = new Set(
    (
      await prisma.mensalidade.findMany({
        where: { atletaId: a.id, status: { not: "aberta" } },
        select: { competencia: true },
      })
    ).map((m) => m.competencia)
  );
  let competencia = [competenciaDoDia(hoje), a.cobrarDesde].sort()[1];
  for (let i = 0; i < 24; i++) {
    if (vencimentoDa(competencia, dia) > hoje && !resolvidos.has(competencia)) break;
    competencia = somarMeses(competencia, 1);
  }
  return competencia;
}

/** Abre o Checkout do Asaas e devolve o endereço pra onde o atleta vai. */
export async function iniciarDebito(atletaId: string, origem: string, hoje = hojeEmBrasilia()): Promise<string> {
  if (asaas.modoAsaas() === "desligado") throw new ErroCobranca("O pagamento pelo site ainda não está ligado.");
  const config = await getConfiguracaoMensalidade();
  if (!config.debitoAutomatico) throw new ErroCobranca("O débito automático não está disponível agora.");

  // Um Checkout anterior pode ter sido pago e ainda não ter chegado aqui.
  if (await sincronizarDebito(atletaId)) throw new ErroCobranca("O débito automático já está ligado.");
  const atleta = await prisma.atleta.findUnique({ where: { id: atletaId }, include: { plano: true } });
  if (!atleta || !atleta.ativo) throw new ErroCobranca("Atleta não encontrado.");
  if (asaas.idAtual(atleta.asaasAssinaturaId)) throw new ErroCobranca("O débito automático já está ligado.");
  const valorCents = valorDoAtleta(atleta);
  if (valorCents <= 0) throw new ErroCobranca("Não há mensalidade para cobrar.");

  const clienteId = await garantirCliente(atleta, hoje);
  const anterior = asaas.idAtual(atleta.asaasCheckoutId);
  if (anterior) await asaas.cancelarCheckout(anterior).catch(() => undefined);

  const competencia = await primeiroMesDoDebito(atleta, hoje, config.diaVencimento);
  const volta = `${origem}/atleta?atleta=${encodeURIComponent(atleta.id)}`;
  const checkout = await asaas.criarCheckoutRecorrente({
    clienteId,
    valorCents,
    primeiroVencimento: vencimentoDa(competencia, config.diaVencimento),
    descricao: `Mensalidade de ${atleta.nome} no cartão, todo dia ${config.diaVencimento}, a partir de ${mesEAno(competencia)}`,
    referencia: `debito:${atleta.id}`,
    voltaOk: `${volta}&debito=ok`,
    voltaCancelada: volta,
    imagemBase64: LOGO_CHECKOUT_BASE64,
  });
  await prisma.atleta.update({
    where: { id: atleta.id },
    data: { asaasCheckoutId: asaas.guardarId(checkout.id), checkoutCriadoEm: new Date() },
  });
  return checkout.link;
}

/**
 * Procura a assinatura criada pelo Checkout. O Asaas pode ter usado o nosso
 * cliente ou criado outro com o mesmo CPF, então olha os dois.
 */
async function assinaturaDoCheckout(a: Atleta, checkout: string): Promise<asaas.AssinaturaAsaas | null> {
  const achar = async (clienteId: string) =>
    (await asaas.assinaturasDoCliente(clienteId)).find(
      (s) => s.checkoutSession === checkout && !s.deleted && s.status === "ACTIVE"
    ) ?? null;
  const nosso = asaas.idAtual(a.asaasClienteId);
  if (nosso) {
    const s = await achar(nosso);
    if (s) return s;
  }
  const cpf = pagadorDe(dadosPagador(a), hojeEmBrasilia()).cpf;
  if (!cpf) return null;
  for (const clienteId of await asaas.clientesComCpf(cpf)) {
    if (clienteId === nosso) continue;
    const s = await achar(clienteId);
    if (s) return s;
  }
  return null;
}

async function ligar(atletaId: string, s: asaas.AssinaturaAsaas) {
  const { count } = await prisma.atleta.updateMany({
    where: { id: atletaId, asaasAssinaturaId: null },
    data: { asaasAssinaturaId: asaas.guardarId(s.id), asaasCheckoutId: null, checkoutCriadoEm: null },
  });
  if (count) await anotar({ atletaId, tipo: "cobranca", descricao: "Débito automático no cartão ligado" });
  await vincularCobrancasDaAssinatura(atletaId);
}

/** Confere se o Checkout aberto do atleta já virou assinatura. Devolve true se ligou agora. */
export async function sincronizarDebito(atletaId: string, agora = new Date()): Promise<boolean> {
  const a = await prisma.atleta.findUnique({ where: { id: atletaId } });
  if (!a || asaas.idAtual(a.asaasAssinaturaId)) return false;
  const checkout = asaas.idAtual(a.asaasCheckoutId);
  if (!checkout) return false;
  const s = await assinaturaDoCheckout(a, checkout);
  if (s) {
    await ligar(a.id, s);
    return true;
  }
  const velho = !a.checkoutCriadoEm || agora.getTime() - a.checkoutCriadoEm.getTime() > ESPERA_MAXIMA_MS;
  if (velho) {
    await prisma.atleta.updateMany({
      where: { id: a.id, asaasCheckoutId: a.asaasCheckoutId },
      data: { asaasCheckoutId: null, checkoutCriadoEm: null },
    });
  }
  return false;
}

/** Roda na rotina e quando chega aviso de uma assinatura que o site ainda não conhece. */
export async function sincronizarPendentes(agora = new Date()) {
  const pendentes = await prisma.atleta.findMany({
    where: { asaasCheckoutId: { not: null }, asaasAssinaturaId: null },
    select: { id: true },
  });
  for (const { id } of pendentes) {
    try {
      await sincronizarDebito(id, agora);
    } catch (e) {
      console.error("Erro ao conferir o débito automático:", id, e instanceof Error ? e.message : e);
    }
  }
}

/**
 * Liga a cobrança que a assinatura gerou à mensalidade do mês. Se o mês já
 * estava resolvido, apaga a cobrança pra o cartão não ser cobrado à toa.
 */
export async function vincularCobranca(atletaId: string, c: asaas.CobrancaAsaas) {
  if (c.deleted || !c.dueDate) return;
  const guardado = asaas.guardarId(c.id);
  const competencia = c.dueDate.slice(0, 7);
  const cobravel = asaas.PODE_SER_COBRADA.includes(c.status);
  const paga = asaas.COBRANCA_PAGA.includes(c.status);

  const atleta = await prisma.atleta.findUniqueOrThrow({ where: { id: atletaId } });
  const cartao = asaas.descricaoDoCartao(c);
  if (cartao && cartao !== atleta.cartaoDebito) {
    await prisma.atleta.update({ where: { id: atletaId }, data: { cartaoDebito: cartao } });
  }
  if (competencia >= atleta.cobrarDesde) await lancarMes(competencia, atletaId);
  const m = await prisma.mensalidade.findUnique({
    where: { atletaId_competencia: { atletaId, competencia } },
    include: { atleta: true },
  });
  if (m?.asaasCobrancaId === guardado) {
    if (paga) await baixarPeloAsaas(m, c);
    return;
  }

  if (!m || m.status !== "aberta") {
    if (cobravel) {
      await asaas.excluirCobranca(c.id);
      if (m) {
        await anotar({
          atletaId,
          mensalidadeId: m.id,
          tipo: "cobranca",
          descricao: `Cobrança no cartão de ${mesEAno(competencia)} cancelada: o mês já estava resolvido`,
        });
      }
    } else if (paga && m) {
      await prisma.historicoAtleta.createMany({
        data: {
          atletaId,
          mensalidadeId: m.id,
          tipo: "pagamento",
          descricao: `Atenção: o cartão pagou ${mesEAno(competencia)}, que já estava resolvido. Confira se foi em dobro.`,
          chave: `dobro:${c.id}`,
        },
        skipDuplicates: true,
      });
    }
    return;
  }

  // O mês tinha uma cobrança avulsa (Pix, boleto ou cartão): ela sai pra
  // ninguém pagar duas vezes. Se já foi paga, vale ela e a do cartão sai.
  const avulsa = asaas.idAtual(m.asaasCobrancaId);
  if (avulsa) {
    try {
      await asaas.excluirCobranca(avulsa);
    } catch (e) {
      const velha = await asaas.buscarCobranca(avulsa);
      if (asaas.COBRANCA_PAGA.includes(velha.status)) {
        await baixarPeloAsaas(m, velha);
        if (cobravel) await asaas.excluirCobranca(c.id);
        return;
      }
      if (!velha.deleted) throw e;
    }
  }
  if (cobravel && Math.round(c.value * 100) !== m.valorCents) await asaas.mudarValorDaCobranca(c.id, m.valorCents);
  await prisma.mensalidade.updateMany({
    where: { id: m.id, status: "aberta", asaasCobrancaId: m.asaasCobrancaId },
    data: { asaasCobrancaId: guardado, linkPagamento: c.invoiceUrl },
  });
  if (paga) await baixarPeloAsaas({ ...m, asaasCobrancaId: guardado }, c);
}

/** Busca no Asaas as cobranças que a assinatura já gerou e liga cada uma ao seu mês. */
export async function vincularCobrancasDaAssinatura(atletaId: string) {
  const a = await prisma.atleta.findUnique({ where: { id: atletaId } });
  const assinatura = a && asaas.idAtual(a.asaasAssinaturaId);
  if (!assinatura) return;
  const cobrancas = await asaas.cobrancasDaAssinatura(assinatura);
  for (const c of cobrancas.sort((x, y) => (x.dueDate ?? "").localeCompare(y.dueDate ?? ""))) {
    await vincularCobranca(atletaId, c);
  }
}

/** Aviso de pagamento de uma cobrança gerada por assinatura. Roda antes da baixa normal. */
export async function eventoDaCobrancaDaAssinatura(evento: string, c: asaas.CobrancaAsaas) {
  if (!c.subscription) return;
  const chave = { asaasAssinaturaId: asaas.guardarId(c.subscription) };
  let atleta = await prisma.atleta.findUnique({ where: chave });
  if (!atleta) {
    await sincronizarPendentes();
    atleta = await prisma.atleta.findUnique({ where: chave });
  }
  if (!atleta || evento === "PAYMENT_DELETED") return;

  if (evento === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED" && c.dueDate) {
    await prisma.historicoAtleta.createMany({
      data: {
        atletaId: atleta.id,
        tipo: "pagamento",
        descricao: `O cartão recusou a mensalidade de ${mesEAno(c.dueDate.slice(0, 7))}. Se não passar, ela fica em aberto para pagar pelo site.`,
        chave: `recusa:${c.id}`,
      },
      skipDuplicates: true,
    });
  }
  await vincularCobranca(atleta.id, c);
}

/** Avisos da própria assinatura (criada, apagada ou desativada no Asaas). */
export async function eventoDaAssinatura(evento: string, s: asaas.AssinaturaAsaas) {
  if (evento === "SUBSCRIPTION_DELETED" || evento === "SUBSCRIPTION_INACTIVATED") {
    const a = await prisma.atleta.findUnique({ where: { asaasAssinaturaId: asaas.guardarId(s.id) } });
    if (!a) return;
    await prisma.atleta.update({ where: { id: a.id }, data: { asaasAssinaturaId: null, cartaoDebito: null } });
    await anotar({ atletaId: a.id, tipo: "cobranca", descricao: "Débito automático no cartão desligado no Asaas" });
    return;
  }
  if (s.checkoutSession && s.status === "ACTIVE" && !s.deleted) {
    const a = await prisma.atleta.findFirst({ where: { asaasCheckoutId: asaas.guardarId(s.checkoutSession) } });
    if (a) await ligar(a.id, s);
  }
}

/** Desliga o débito: a assinatura sai do Asaas e os meses em aberto voltam pro botão Pagar. */
export async function desligarDebito(atletaId: string, autor: string | null, motivo = "") {
  const a = await prisma.atleta.findUnique({ where: { id: atletaId } });
  if (!a) throw new ErroCobranca("Atleta não encontrado.");
  const assinatura = asaas.idAtual(a.asaasAssinaturaId);
  if (assinatura) {
    const cobrancas = await asaas.cobrancasDaAssinatura(assinatura).catch(() => [] as asaas.CobrancaAsaas[]);
    try {
      await asaas.removerAssinatura(assinatura);
    } catch (e) {
      if (!(e instanceof asaas.ErroAsaas && e.status === 404)) throw e;
    }
    const apagadas = cobrancas.filter((c) => asaas.PODE_SER_COBRADA.includes(c.status)).map((c) => asaas.guardarId(c.id));
    if (apagadas.length) {
      await prisma.mensalidade.updateMany({
        where: { atletaId, status: "aberta", asaasCobrancaId: { in: apagadas } },
        data: { asaasCobrancaId: null, linkPagamento: null },
      });
    }
  }
  const checkout = asaas.idAtual(a.asaasCheckoutId);
  if (checkout) await asaas.cancelarCheckout(checkout).catch(() => undefined);
  await prisma.atleta.update({
    where: { id: atletaId },
    data: { asaasAssinaturaId: null, asaasCheckoutId: null, checkoutCriadoEm: null, cartaoDebito: null },
  });
  if (assinatura) {
    await anotar({ atletaId, tipo: "cobranca", descricao: `Débito automático no cartão desligado${motivo}`, autor });
  }
}

/** Leva pro Asaas o valor novo do atleta. Os meses já lançados seguem o valor da mensalidade. */
export async function atualizarValorDoDebito(atletaId: string) {
  const atleta = await prisma.atleta.findUniqueOrThrow({ where: { id: atletaId }, include: { plano: true } });
  const assinatura = asaas.idAtual(atleta.asaasAssinaturaId);
  const valorCents = valorDoAtleta(atleta);
  if (!assinatura || valorCents <= 0) return;
  await asaas.mudarValorDaAssinatura(assinatura, valorCents);
}
