import type { Atleta, Mensalidade, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { avisarPorWhatsApp } from "./whatsapp";
import * as asaas from "./asaas";
import { sincronizarPendentes, vincularCobrancasDaAssinatura } from "./debitoAutomatico";
import { formatCents } from "./format";
import { emailDeCobranca, emailDeRecibo, enviarEmail, type ResultadoEnvio } from "./mensalidadesEmail";
import {
  competenciasParaCriar,
  etapaDoAviso,
  hojeEmBrasilia,
  listarFaltas,
  maiuscula,
  mesEAno,
  nomeDoMes,
  pagadorDe,
  paraData,
  paraDia,
  pendenciasDoCadastro,
  rotuloForma,
  vencimentoDa,
  type DadosPagador,
  type MesCobrado,
} from "./mensalidades";

// Tudo que cria, cobra e dá baixa em mensalidade passa por aqui: as telas do
// painel, a rotina diária e o aviso de pagamento do Asaas.

/** Erro com texto pronto pra mostrar pra equipe. */
export class ErroCobranca extends Error {}

type AtletaComPlano = Prisma.AtletaGetPayload<{ include: { plano: true } }>;
type MensalidadeComAtleta = Mensalidade & { atleta: Atleta };

export async function getConfiguracaoMensalidade() {
  return prisma.configuracaoMensalidade.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

export function dadosPagador(a: Atleta): DadosPagador {
  return { ...a, dataNascimento: a.dataNascimento ? paraDia(a.dataNascimento) : null };
}

export const valorDoAtleta = (a: AtletaComPlano) => a.valorEspecialCents ?? a.plano.valorCents;

export async function anotar(dados: {
  atletaId: string;
  mensalidadeId?: string;
  tipo: "email" | "whatsapp" | "pagamento" | "cobranca" | "cadastro";
  descricao: string;
  autor?: string | null;
}) {
  await prisma.historicoAtleta.create({ data: dados });
}

// --- Criar mensalidades ---------------------------------------------------

/** Cria a mensalidade do mês pra cada atleta ativo que ainda não tem. */
export async function lancarMes(competencia: string, atletaId?: string): Promise<number> {
  const [config, atletas] = await Promise.all([
    getConfiguracaoMensalidade(),
    prisma.atleta.findMany({
      where: atletaId ? { id: atletaId } : { ativo: true, cobrarDesde: { lte: competencia } },
      include: { plano: true },
    }),
  ]);
  const { count } = await prisma.mensalidade.createMany({
    data: atletas
      .filter((a) => valorDoAtleta(a) > 0)
      .map((a) => ({
        atletaId: a.id,
        competencia,
        valorCents: valorDoAtleta(a),
        vencimento: paraData(vencimentoDa(competencia, config.diaVencimento)),
      })),
    skipDuplicates: true,
  });
  return count;
}

// --- Asaas ----------------------------------------------------------------

function clienteAsaas(a: Atleta, hoje: string) {
  const p = pagadorDe(dadosPagador(a), hoje);
  return { nome: p.nome, cpf: p.cpf ?? "", email: p.email, telefone: p.telefone, referencia: a.id };
}

/** Código de quem paga no Asaas, criando o cliente se precisar. */
export async function garantirCliente(atleta: Atleta, hoje: string): Promise<string> {
  const faltas = pendenciasDoCadastro(dadosPagador(atleta), hoje).filter((f) => f.bloqueia);
  if (faltas.length) throw new ErroCobranca(`Complete o cadastro de ${atleta.nome}: falta ${listarFaltas(faltas)}.`);

  const existente = asaas.idAtual(atleta.asaasClienteId);
  if (existente) return existente;
  const clienteId = await asaas.criarCliente(clienteAsaas(atleta, hoje));
  await prisma.atleta.update({ where: { id: atleta.id }, data: { asaasClienteId: asaas.guardarId(clienteId) } });
  return clienteId;
}

/** Link de pagamento da mensalidade, criando a cobrança no Asaas se precisar. */
export async function garantirLink(m: MensalidadeComAtleta, hoje: string): Promise<string | null> {
  if (asaas.modoAsaas() === "desligado") return null;
  if (m.linkPagamento && asaas.idAtual(m.asaasCobrancaId)) return m.linkPagamento;
  if (asaas.idAtual(m.atleta.asaasAssinaturaId)) {
    // No débito automático a cobrança do mês vem da assinatura. Se o aviso
    // dela se perdeu, busca agora em vez de criar outra e cobrar em dobro.
    await vincularCobrancasDaAssinatura(m.atletaId);
    const atual = await prisma.mensalidade.findUniqueOrThrow({ where: { id: m.id } });
    if (atual.status !== "aberta") throw new ErroCobranca("Essa mensalidade já foi resolvida. Atualize a página.");
    if (atual.linkPagamento && asaas.idAtual(atual.asaasCobrancaId)) return atual.linkPagamento;
  }
  const clienteId = await garantirCliente(m.atleta, hoje);

  const vencimento = paraDia(m.vencimento);
  const cobranca = await asaas.criarCobranca({
    clienteId,
    valorCents: m.valorCents,
    // O Asaas não aceita vencimento no passado.
    vencimento: vencimento < hoje ? hoje : vencimento,
    descricao: `Mensalidade de ${mesEAno(m.competencia)}, ${m.atleta.nome}, Goiás F.A.`,
    referencia: m.id,
  });
  await prisma.mensalidade.update({
    where: { id: m.id },
    data: { asaasCobrancaId: asaas.guardarId(cobranca.id), linkPagamento: cobranca.invoiceUrl },
  });
  return cobranca.invoiceUrl;
}

/** Leva pro Asaas a mudança de nome, CPF ou contato de quem paga. */
export async function sincronizarCliente(a: Atleta) {
  const id = asaas.idAtual(a.asaasClienteId);
  const hoje = hojeEmBrasilia();
  if (!id || pendenciasDoCadastro(dadosPagador(a), hoje).some((f) => f.bloqueia)) return;
  await asaas.atualizarCliente(id, clienteAsaas(a, hoje));
}

// --- Cobrar pelo painel ---------------------------------------------------

/**
 * O que cobrar do atleta agora: todos os meses vencidos ou, se não deve nada,
 * o próximo que está em aberto.
 */
export async function mesesParaCobrar(atletaId: string, hoje: string): Promise<MensalidadeComAtleta[]> {
  const abertas = await prisma.mensalidade.findMany({
    where: { atletaId, status: "aberta" },
    orderBy: { competencia: "asc" },
    include: { atleta: true },
  });
  const vencidas = abertas.filter((m) => paraDia(m.vencimento) < hoje);
  return vencidas.length ? vencidas : abertas.slice(0, 1);
}

export const mesSemLink = (m: Mensalidade): MesCobrado => ({
  competencia: m.competencia,
  valorCents: m.valorCents,
  vencimento: paraDia(m.vencimento),
  link: null,
});

export async function prepararMeses(mensalidades: MensalidadeComAtleta[], hoje: string): Promise<MesCobrado[]> {
  const meses: MesCobrado[] = [];
  // Um de cada vez: o primeiro pode criar o cliente no Asaas pros seguintes.
  for (const m of mensalidades) {
    const atleta = meses.length ? await prisma.atleta.findUniqueOrThrow({ where: { id: m.atletaId } }) : m.atleta;
    meses.push({ ...mesSemLink(m), link: await garantirLink({ ...m, atleta }, hoje) });
  }
  return meses;
}

const DESCRICAO_ENVIO: Record<ResultadoEnvio, string> = {
  enviado: "enviado",
  enviado_teste: "enviado para o endereço de teste",
  nao_enviado_teste: "não saiu: o site está em modo de teste",
  sem_servico: "não saiu: o serviço de e-mail não está configurado",
  falhou: "não saiu por uma falha no envio",
};
export const saiu = (r: ResultadoEnvio) => r === "enviado" || r === "enviado_teste";
export const descricaoEnvio = (r: ResultadoEnvio) => DESCRICAO_ENVIO[r];

// --- Dar baixa ------------------------------------------------------------

async function buscar(id: string): Promise<MensalidadeComAtleta> {
  const m = await prisma.mensalidade.findUnique({ where: { id }, include: { atleta: true } });
  if (!m) throw new ErroCobranca("Mensalidade não encontrada.");
  return m;
}

/** Pagamento recebido fora do site (dinheiro, Pix direto na conta do time). */
export async function registrarPagamento(id: string, dados: { dia: string; forma: string }, autor: string) {
  const m = await buscar(id);
  if (m.status === "paga") throw new ErroCobranca("Essa mensalidade já está paga.");
  if (m.status === "acordo") throw new ErroCobranca("Esse mês está num acordo. Registre o pagamento na parcela.");
  if (dados.dia > hojeEmBrasilia()) throw new ErroCobranca("A data do pagamento não pode ser no futuro.");

  // Primeiro no Asaas: se falhar lá, o link continuaria cobrando quem já pagou.
  const cobrancaId = asaas.idAtual(m.asaasCobrancaId);
  if (cobrancaId) await asaas.receberPorFora(cobrancaId, dados.dia, m.valorCents);

  await prisma.mensalidade.update({
    where: { id },
    data: { status: "paga", pagoEm: paraData(dados.dia), formaPagamento: dados.forma, pagoManualmente: true },
  });
  await anotar({
    atletaId: m.atletaId,
    mensalidadeId: id,
    tipo: "pagamento",
    descricao: `Pagamento de ${mesEAno(m.competencia)} registrado (${rotuloForma(dados.forma)})`,
    autor,
  });
  return m;
}

export async function desfazerPagamento(id: string, autor: string) {
  const m = await buscar(id);
  if (m.status !== "paga" || !m.pagoManualmente) {
    throw new ErroCobranca("Só dá pra desfazer pagamento registrado pela equipe.");
  }
  const cobrancaId = asaas.idAtual(m.asaasCobrancaId);
  if (cobrancaId) await asaas.desfazerRecebimentoPorFora(cobrancaId);
  await prisma.mensalidade.update({
    where: { id },
    data: { status: "aberta", pagoEm: null, formaPagamento: null, pagoManualmente: false },
  });
  await anotar({
    atletaId: m.atletaId,
    mensalidadeId: id,
    tipo: "pagamento",
    descricao: `Pagamento de ${mesEAno(m.competencia)} desfeito`,
    autor,
  });
  return m;
}

/** Mês que não será cobrado (lesão, acordo). O link de pagamento deixa de valer. */
export async function isentar(id: string, autor: string) {
  const m = await buscar(id);
  if (m.status !== "aberta") throw new ErroCobranca("Só dá pra isentar uma mensalidade em aberto.");
  const cobrancaId = asaas.idAtual(m.asaasCobrancaId);
  if (cobrancaId) await asaas.excluirCobranca(cobrancaId);
  await prisma.mensalidade.update({
    where: { id },
    data: { status: "isenta", asaasCobrancaId: null, linkPagamento: null },
  });
  await anotar({
    atletaId: m.atletaId,
    mensalidadeId: id,
    tipo: "cobranca",
    descricao: `${maiuscula(mesEAno(m.competencia))} marcado como isento`,
    autor,
  });
  return m;
}

export async function voltarACobrar(id: string, autor: string) {
  const m = await buscar(id);
  if (m.status !== "isenta") throw new ErroCobranca("Essa mensalidade não está isenta.");
  await prisma.mensalidade.update({ where: { id }, data: { status: "aberta" } });
  await anotar({
    atletaId: m.atletaId,
    mensalidadeId: id,
    tipo: "cobranca",
    descricao: `${maiuscula(mesEAno(m.competencia))} voltou a ser cobrado`,
    autor,
  });
  return m;
}

/**
 * Passa uma mensalidade em aberto pro valor atual do cadastro, quando a
 * categoria ou o desconto mudou depois do lançamento. O link antigo deixa de valer.
 */
export async function atualizarValor(id: string, autor: string) {
  const m = await buscar(id);
  if (m.status !== "aberta") throw new ErroCobranca("Só dá pra mudar o valor de uma mensalidade em aberto.");
  const atleta = await prisma.atleta.findUniqueOrThrow({ where: { id: m.atletaId }, include: { plano: true } });
  const valorCents = valorDoAtleta(atleta);
  if (valorCents === 0) throw new ErroCobranca("O valor deste atleta é zero. Use Isentar.");
  const cobrancaId = asaas.idAtual(m.asaasCobrancaId);
  // A cobrança do débito automático muda de valor e continua no cartão.
  const doCartao = cobrancaId && asaas.idAtual(atleta.asaasAssinaturaId) ? await asaas.buscarCobranca(cobrancaId) : null;
  if (cobrancaId && doCartao?.subscription && asaas.PODE_SER_COBRADA.includes(doCartao.status)) {
    await asaas.mudarValorDaCobranca(cobrancaId, valorCents);
    await prisma.mensalidade.update({ where: { id }, data: { valorCents } });
  } else {
    if (cobrancaId) await asaas.excluirCobranca(cobrancaId);
    await prisma.mensalidade.update({
      where: { id },
      data: { valorCents, asaasCobrancaId: null, linkPagamento: null },
    });
  }
  await anotar({
    atletaId: m.atletaId,
    mensalidadeId: id,
    tipo: "cobranca",
    descricao: `Valor de ${mesEAno(m.competencia)} mudou de ${formatCents(m.valorCents)} para ${formatCents(valorCents)}`,
    autor,
  });
  return m;
}

// --- Aviso de pagamento do Asaas ------------------------------------------

/**
 * Marca como paga a partir do que o Asaas informou. Pode ser chamada mais de
 * uma vez com a mesma cobrança: só a primeira grava e manda o recibo.
 */
export async function baixarPeloAsaas(m: MensalidadeComAtleta, c: asaas.CobrancaAsaas): Promise<boolean> {
  const hoje = hojeEmBrasilia();
  const porFora = c.status === "RECEIVED_IN_CASH";
  const pagoEm = (c.clientPaymentDate ?? c.paymentDate ?? c.confirmedDate ?? hoje).slice(0, 10);
  const forma = porFora ? "dinheiro" : asaas.formaDoAsaas(c.billingType);

  // A condição vai no banco, não na memória: dois avisos ao mesmo tempo não
  // dão baixa duas vezes.
  const { count } = await prisma.mensalidade.updateMany({
    where: { id: m.id, status: { not: "paga" } },
    data: {
      status: "paga",
      pagoEm: paraData(pagoEm),
      formaPagamento: forma,
      pagoManualmente: porFora,
      asaasCobrancaId: asaas.guardarId(c.id),
    },
  });

  if (count === 0) {
    const atual = await prisma.mensalidade.findUnique({ where: { id: m.id } });
    if (!porFora && atual?.pagoManualmente) {
      // O atleta pagou pelo link um mês que a equipe já tinha dado como pago.
      await prisma.historicoAtleta.createMany({
        data: {
          atletaId: m.atletaId,
          mensalidadeId: m.id,
          tipo: "pagamento",
          descricao: `Atenção: entrou um pagamento pelo Asaas de ${mesEAno(m.competencia)}, que já estava pago. Confira se foi em dobro.`,
          chave: `dobro:${c.id}`,
        },
        skipDuplicates: true,
      });
    }
    return false;
  }

  await anotar({
    atletaId: m.atletaId,
    mensalidadeId: m.id,
    tipo: "pagamento",
    descricao: `Pagou ${mesEAno(m.competencia)} (${rotuloForma(forma)})`,
  });
  const pagador = pagadorDe(dadosPagador(m.atleta), hoje);
  if (pagador.email && !porFora) {
    await enviarEmail(
      pagador.email,
      emailDeRecibo({
        pagador,
        atleta: m.atleta.nome,
        competencia: m.competencia,
        valorCents: m.valorCents,
        pagoEm,
      })
    );
  }
  return true;
}

/**
 * Pergunta ao Asaas se a mensalidade já foi paga e dá baixa se foi. Cobre o
 * caso de o aviso de pagamento ter se perdido, pra não cobrar quem já pagou.
 */
export async function jaFoiPagaNoAsaas(m: MensalidadeComAtleta): Promise<boolean> {
  const cobrancaId = asaas.idAtual(m.asaasCobrancaId);
  if (!cobrancaId) return false;
  const cobranca = await asaas.buscarCobranca(cobrancaId);
  if (!asaas.COBRANCA_PAGA.includes(cobranca.status)) return false;
  await baixarPeloAsaas(m, cobranca);
  return true;
}

/** Aplica um evento do Asaas. Eventos que não mudam nada são ignorados. */
export async function aplicarEventoAsaas(evento: string, c: asaas.CobrancaAsaas) {
  const porCodigo = await prisma.mensalidade.findUnique({
    where: { asaasCobrancaId: asaas.guardarId(c.id) },
    include: { atleta: true },
  });

  if (evento === "PAYMENT_RECEIVED" || evento === "PAYMENT_CONFIRMED") {
    const m =
      porCodigo ??
      (c.externalReference
        ? await prisma.mensalidade.findUnique({ where: { id: c.externalReference }, include: { atleta: true } })
        : null);
    if (m) await baixarPeloAsaas(m, c);
    return;
  }

  // Daqui pra baixo só vale pra cobrança que está ligada à mensalidade hoje.
  if (!porCodigo) return;
  const nota = (descricao: string) =>
    anotar({ atletaId: porCodigo.atletaId, mensalidadeId: porCodigo.id, tipo: "pagamento", descricao });
  const mes = mesEAno(porCodigo.competencia);

  if (evento === "PAYMENT_REFUNDED") {
    await prisma.mensalidade.update({
      where: { id: porCodigo.id },
      data: {
        status: "aberta",
        pagoEm: null,
        formaPagamento: null,
        pagoManualmente: false,
        // A cobrança estornada não pode ser paga de novo: a próxima será nova.
        asaasCobrancaId: null,
        linkPagamento: null,
      },
    });
    await nota(`Pagamento de ${mes} estornado no Asaas`);
  } else if (evento === "PAYMENT_RECEIVED_IN_CASH_UNDONE") {
    const { count } = await prisma.mensalidade.updateMany({
      where: { id: porCodigo.id, status: "paga" },
      data: { status: "aberta", pagoEm: null, formaPagamento: null, pagoManualmente: false },
    });
    if (count) await nota(`Pagamento de ${mes} desfeito no Asaas`);
  } else if (evento === "PAYMENT_CHARGEBACK_REQUESTED") {
    await nota(`Atenção: o pagamento de ${mes} foi contestado no cartão. Confira no Asaas.`);
  } else if (evento === "PAYMENT_DELETED") {
    await prisma.mensalidade.updateMany({
      where: { id: porCodigo.id, status: "aberta" },
      data: { asaasCobrancaId: null, linkPagamento: null },
    });
  }
}

// --- Rotina diária --------------------------------------------------------

export type ResumoRotina = {
  ligada: boolean;
  criadas: number;
  avisos: number;
  baixas: number;
  semCadastro: number;
  falhas: number;
};

/**
 * Roda uma vez por dia: cria as mensalidades que vencem em até 5 dias e manda
 * o aviso do dia. Pode rodar de novo sem problema, nada sai repetido.
 */
export async function rodarRotinaDiaria(agora = new Date(), limiteMs = 35_000): Promise<ResumoRotina> {
  const inicio = Date.now();
  const hoje = hojeEmBrasilia(agora);
  const resumo: ResumoRotina = { ligada: false, criadas: 0, avisos: 0, baixas: 0, semCadastro: 0, falhas: 0 };
  const config = await getConfiguracaoMensalidade();
  if (!config.cobrancaAutomatica) return resumo;
  resumo.ligada = true;

  for (const competencia of competenciasParaCriar(hoje, config.diaVencimento)) {
    resumo.criadas += await lancarMes(competencia);
  }
  // Sem o Asaas não há link pra mandar, então nenhum aviso automático sai.
  if (asaas.modoAsaas() === "desligado") return resumo;
  await sincronizarPendentes(agora);

  const abertas = await prisma.mensalidade.findMany({
    where: {
      status: "aberta",
      atleta: { ativo: true },
      vencimento: {
        gte: paraData(paraDia(new Date(paraData(hoje).getTime() - 10 * 86_400_000))),
        lte: paraData(paraDia(new Date(paraData(hoje).getTime() + 5 * 86_400_000))),
      },
    },
    include: { atleta: true },
    orderBy: { vencimento: "asc" },
  });
  const fila = abertas.flatMap((m) => {
    const etapa = etapaDoAviso(paraDia(m.vencimento), hoje);
    if (etapa === null) return [];
    // No débito automático o cartão paga no vencimento: só avisa se passar do dia.
    if (etapa <= 0 && asaas.idAtual(m.atleta.asaasAssinaturaId)) return [];
    return [{ m, chave: `aviso:${m.id}:${etapa}` }];
  });
  const jaFeitos = new Set(
    (
      await prisma.historicoAtleta.findMany({
        where: { chave: { in: fila.map((f) => f.chave) } },
        select: { chave: true },
      })
    ).map((h) => h.chave)
  );
  const pendentes = fila.filter((f) => !jaFeitos.has(f.chave));

  async function avisar({ m, chave }: (typeof fila)[number]) {
    const faltas = pendenciasDoCadastro(dadosPagador(m.atleta), hoje).filter((f) => f.bloqueia);
    if (faltas.length) {
      resumo.semCadastro++;
      return;
    }
    if (await jaFoiPagaNoAsaas(m)) {
      resumo.baixas++;
      return;
    }
    const meses = await prepararMeses([m], hoje);
    const pagador = pagadorDe(dadosPagador(m.atleta), hoje);

    // Reserva o aviso antes de mandar: duas rotinas juntas não repetem o e-mail.
    const reserva = await prisma.historicoAtleta.createMany({
      data: {
        atletaId: m.atletaId,
        mensalidadeId: m.id,
        tipo: "email",
        descricao: `E-mail da mensalidade de ${nomeDoMes(m.competencia)}`,
        chave,
      },
      skipDuplicates: true,
    });
    if (reserva.count === 0) return;
    const envio = await enviarEmail(pagador.email!, emailDeCobranca({ pagador, atleta: m.atleta.nome, meses, hoje }));
    if (envio === "falhou" || envio === "sem_servico") {
      await prisma.historicoAtleta.delete({ where: { chave } });
      resumo.falhas++;
      return;
    }
    await prisma.historicoAtleta.update({
      where: { chave },
      data: { descricao: `E-mail da mensalidade de ${nomeDoMes(m.competencia)} ${descricaoEnvio(envio)}` },
    });
    if (saiu(envio)) resumo.avisos++;
    await avisarPorWhatsApp({
      atleta: m.atleta,
      pagador,
      mensalidadeId: m.id,
      chave,
      descricao: `mensalidade de ${mesEAno(m.competencia)}`,
      valorCents: m.valorCents,
      vencimento: paraDia(m.vencimento),
      link: meses[0].link,
      hoje,
    });
  }

  // Quatro por vez, parando antes do limite de tempo. O que sobrar sai na
  // próxima vez, porque a etapa do aviso vale por mais de um dia.
  for (let i = 0; i < pendentes.length && Date.now() - inicio < limiteMs; i += 4) {
    await Promise.all(
      pendentes.slice(i, i + 4).map((item) =>
        avisar(item).catch((e) => {
          resumo.falhas++;
          console.error("Falha ao avisar mensalidade:", e instanceof Error ? e.message : e);
        })
      )
    );
  }
  return resumo;
}
