import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { ligarServicosFalsos } from "./servicosFalsos";

// Débito automático no cartão contra um banco local e um Asaas de mentira.
// APAGA os atletas e as mensalidades do banco, como o cobranca.test.ts:
//   MENSALIDADES_BANCO_DE_TESTE=1 DATABASE_URL=postgres://...localhost... npm run test:mensalidades
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");
const skip = !local || process.env.MENSALIDADES_BANCO_DE_TESTE !== "1";

type Falsos = Awaited<ReturnType<typeof ligarServicosFalsos>>;
let falsos: Falsos;
let prisma: typeof import("@/lib/prisma").prisma;
let cobranca: typeof import("@/lib/cobranca");
let debito: typeof import("@/lib/debitoAutomatico");
let webhook: typeof import("@/app/api/webhooks/asaas/route");
const TOKEN = "token-do-webhook-so-para-testes-123";
const SITE = "https://site.test";
// Com a chave de teste, o site guarda os códigos do Asaas com este prefixo.
const guardado = (id: unknown) => `teste:${id}`;

before(async () => {
  if (skip) return;
  falsos = await ligarServicosFalsos();
  Object.assign(process.env, {
    ASAAS_API_KEY: "aact_hmlg_teste",
    ASAAS_API_URL: falsos.url,
    ASAAS_WEBHOOK_TOKEN: TOKEN,
    RESEND_API_KEY: "re_teste",
    RESEND_BASE_URL: falsos.url,
    MENSALIDADES_EMAIL_TESTE: "equipe@exemplo.test",
  });
  ({ prisma } = await import("@/lib/prisma"));
  cobranca = await import("@/lib/cobranca");
  debito = await import("@/lib/debitoAutomatico");
  webhook = await import("@/app/api/webhooks/asaas/route");
});

after(async () => {
  if (skip) return;
  await prisma.configuracaoMensalidade.update({
    where: { id: 1 },
    data: { cobrancaAutomatica: false, debitoAutomatico: false },
  });
  await prisma.$disconnect();
  await falsos.desligar();
});

beforeEach(async () => {
  if (skip) return;
  await prisma.historicoAtleta.deleteMany();
  await prisma.mensalidade.deleteMany();
  await prisma.acordo.deleteMany();
  await prisma.atleta.deleteMany();
  await prisma.eventoAsaas.deleteMany();
  await prisma.configuracaoMensalidade.update({
    where: { id: 1 },
    data: { diaVencimento: 10, cobrancaAutomatica: true, debitoAutomatico: true },
  });
  for (const tabela of [falsos.clientes, falsos.cobrancas, falsos.checkouts, falsos.assinaturas]) tabela.clear();
  falsos.emails.length = 0;
  falsos.chamadas.length = 0;
});

const criarAtleta = (extra: object = {}) =>
  prisma.atleta.create({
    data: {
      nome: "Atleta Exemplo",
      cpf: "52998224725",
      email: "atleta@example.com",
      telefone: "62900000001",
      dataNascimento: new Date("2000-01-01"),
      planoId: "fullpad",
      cobrarDesde: "2027-01",
      ...extra,
    },
  });
const noDia = (dia: string) => new Date(`${dia}T12:00:00Z`);
const atletaAtual = (id: string) => prisma.atleta.findUniqueOrThrow({ where: { id } });
const mes = (atletaId: string, competencia: string) =>
  prisma.mensalidade.findUniqueOrThrow({ where: { atletaId_competencia: { atletaId, competencia } }, include: { atleta: true } });
const ultimoCheckout = () => [...falsos.checkouts.values()].at(-1)!;
const historico = async (atletaId: string) =>
  (await prisma.historicoAtleta.findMany({ where: { atletaId } })).map((h) => h.descricao).join("\n");

async function avisarSite(event: string, dados: { payment?: unknown; subscription?: unknown }) {
  const { NextRequest } = await import("next/server");
  const res = await webhook.POST(
    new NextRequest("http://localhost/api/webhooks/asaas", {
      method: "POST",
      headers: { "asaas-access-token": TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ id: `evt_${Math.random()}`, event, ...dados }),
    })
  );
  return res.status;
}

/** Atleta com o débito ligado: abriu o Checkout, digitou o cartão e voltou pro site. */
async function comDebitoLigado(hoje: string, extra: object = {}) {
  const atleta = await criarAtleta(extra);
  await debito.iniciarDebito(atleta.id, SITE, hoje);
  const { assinatura, cobranca: primeira } = falsos.concluirCheckout(String(ultimoCheckout().id));
  assert.equal(await debito.sincronizarDebito(atleta.id), true);
  return { atleta, assinatura, primeira };
}

test("ligar: abre o Checkout no cliente do atleta, a partir do primeiro mês que não venceu", { skip }, async () => {
  const atleta = await criarAtleta();
  const link = await debito.iniciarDebito(atleta.id, SITE, "2027-03-12");
  const ck = ultimoCheckout();
  assert.equal(link, ck.link);
  assert.deepEqual([ck.billingTypes, ck.chargeTypes], [["CREDIT_CARD"], ["RECURRENT"]]);
  assert.equal(ck.customer, [...falsos.clientes.keys()][0]);
  assert.equal(ck.externalReference, `debito:${atleta.id}`);
  assert.deepEqual(ck.subscription, { cycle: "MONTHLY", nextDueDate: "2027-04-10" });
  assert.equal((ck.items as { value: number }[])[0].value, 75);
  assert.equal((ck.callback as { successUrl: string }).successUrl, `${SITE}/atleta?atleta=${atleta.id}&debito=ok`);
  assert.equal(debito.estadoDoDebito(await atletaAtual(atleta.id)), "esperando");
});

test("ligar: recusado com o débito desligado na configuração ou sem cadastro completo", { skip }, async () => {
  const atleta = await criarAtleta();
  await prisma.configuracaoMensalidade.update({ where: { id: 1 }, data: { debitoAutomatico: false } });
  await assert.rejects(debito.iniciarDebito(atleta.id, SITE, "2027-03-05"), /não está disponível/);
  await prisma.configuracaoMensalidade.update({ where: { id: 1 }, data: { debitoAutomatico: true } });
  const semCpf = await criarAtleta({ cpf: null, nome: "Sem CPF" });
  await assert.rejects(debito.iniciarDebito(semCpf.id, SITE, "2027-03-05"), /Complete o cadastro/);
  assert.equal(falsos.checkouts.size, 0);
});

test("volta do Asaas: liga e troca a cobrança avulsa do mês pela do cartão", { skip }, async () => {
  const atleta = await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  const avulsa = (await mes(atleta.id, "2027-03")).asaasCobrancaId!.replace("teste:", "");

  await debito.iniciarDebito(atleta.id, SITE, "2027-03-05");
  const { assinatura, cobranca: doCartao } = falsos.concluirCheckout(String(ultimoCheckout().id));
  assert.equal(await debito.sincronizarDebito(atleta.id), true);

  const a = await atletaAtual(atleta.id);
  assert.equal(a.asaasAssinaturaId, guardado(assinatura.id));
  assert.equal(a.asaasCheckoutId, null);
  assert.equal(debito.estadoDoDebito(a), "ligado");
  const marco = await mes(atleta.id, "2027-03");
  assert.equal(marco.asaasCobrancaId, guardado(doCartao.id));
  assert.equal(marco.linkPagamento, doCartao.invoiceUrl);
  assert.equal(falsos.cobrancas.get(avulsa)!.deleted, true);
  assert.match(await historico(atleta.id), /Débito automático no cartão ligado/);
  // Sincronizar de novo não repete nada.
  assert.equal(await debito.sincronizarDebito(atleta.id), false);
});

test("Checkout que criou outro cliente com o mesmo CPF ainda é encontrado", { skip }, async () => {
  const atleta = await criarAtleta();
  await debito.iniciarDebito(atleta.id, SITE, "2027-03-05");
  const { assinatura } = falsos.concluirCheckout(String(ultimoCheckout().id), { outroCliente: true });
  assert.equal(await debito.sincronizarDebito(atleta.id), true);
  assert.equal((await atletaAtual(atleta.id)).asaasAssinaturaId, guardado(assinatura.id));
});

test("webhook: aviso da assinatura criada liga sem esperar a volta do atleta", { skip }, async () => {
  const atleta = await criarAtleta();
  await debito.iniciarDebito(atleta.id, SITE, "2027-03-05");
  const { assinatura } = falsos.concluirCheckout(String(ultimoCheckout().id));
  assert.equal(await avisarSite("SUBSCRIPTION_CREATED", { subscription: assinatura }), 200);
  assert.equal((await atletaAtual(atleta.id)).asaasAssinaturaId, guardado(assinatura.id));
});

test("antes do vencimento não sai aviso, e o cartão aprovado dá baixa com recibo", { skip }, async () => {
  const { atleta, primeira } = await comDebitoLigado("2027-03-04");
  for (const dia of ["2027-03-05", "2027-03-09", "2027-03-10"]) await cobranca.rodarRotinaDiaria(noDia(dia));
  assert.equal(falsos.emails.length, 0);

  const paga = falsos.cobrarCartao(primeira.id, "2027-03-10");
  assert.equal(await avisarSite("PAYMENT_CONFIRMED", { payment: paga }), 200);
  const marco = await mes(atleta.id, "2027-03");
  assert.deepEqual([marco.status, marco.formaPagamento, marco.pagoManualmente], ["paga", "cartao", false]);
  assert.equal((await atletaAtual(atleta.id)).cartaoDebito, "Mastercard final 8829");
  assert.equal(falsos.emails.length, 1);
  assert.match(falsos.emails[0].subject, /Recebemos/);
});

test("webhook: a cobrança do mês seguinte cria a mensalidade e fica ligada a ela", { skip }, async () => {
  const { atleta, assinatura } = await comDebitoLigado("2027-03-04");
  const abril = falsos.gerarCobrancaDaAssinatura(assinatura.id, "2027-04-10");
  assert.equal(await avisarSite("PAYMENT_CREATED", { payment: abril }), 200);
  const m = await mes(atleta.id, "2027-04");
  assert.deepEqual([m.status, m.valorCents, m.asaasCobrancaId], ["aberta", 7500, guardado(abril.id)]);

  // Isentar o mês apaga a cobrança do cartão.
  await cobranca.isentar(m.id, "Equipe");
  assert.equal(falsos.cobrancas.get(abril.id)!.deleted, true);
});

test("mês já pago na mão não é cobrado no cartão", { skip }, async () => {
  const { atleta, assinatura } = await comDebitoLigado("2027-03-04");
  await cobranca.lancarMes("2027-04", atleta.id);
  await cobranca.registrarPagamento((await mes(atleta.id, "2027-04")).id, { dia: "2026-12-01", forma: "pix" }, "Equipe");
  const abril = falsos.gerarCobrancaDaAssinatura(assinatura.id, "2027-04-10");
  assert.equal(await avisarSite("PAYMENT_CREATED", { payment: abril }), 200);
  assert.equal(falsos.cobrancas.get(abril.id)!.deleted, true);
  assert.match(await historico(atleta.id), /Cobrança no cartão de abril de 2027 cancelada/);
});

test("aviso perdido: o botão Pagar usa a cobrança da assinatura em vez de criar outra", { skip }, async () => {
  const { atleta, assinatura } = await comDebitoLigado("2027-03-04");
  const abril = falsos.gerarCobrancaDaAssinatura(assinatura.id, "2027-04-10");
  await cobranca.lancarMes("2027-04", atleta.id);
  const antes = falsos.cobrancas.size;
  const link = await cobranca.garantirLink(await mes(atleta.id, "2027-04"), "2027-04-05");
  assert.equal(link, abril.invoiceUrl);
  assert.equal(falsos.cobrancas.size, antes);
});

test("cartão recusado: anota e, passado o vencimento, avisa com o link", { skip }, async () => {
  const { atleta, primeira } = await comDebitoLigado("2027-03-04");
  Object.assign(falsos.cobrancas.get(primeira.id)!, { status: "OVERDUE" });
  assert.equal(await avisarSite("PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", { payment: primeira }), 200);
  assert.match(await historico(atleta.id), /O cartão recusou a mensalidade de março de 2027/);

  await cobranca.rodarRotinaDiaria(noDia("2027-03-13"));
  assert.equal(falsos.emails.length, 1);
  assert.match(falsos.emails[0].html, new RegExp(String(primeira.invoiceUrl)));
});

test("valor novo: a cobrança do cartão muda de valor e continua no cartão", { skip }, async () => {
  const { atleta, primeira } = await comDebitoLigado("2027-03-04");
  await prisma.atleta.update({ where: { id: atleta.id }, data: { valorEspecialCents: 5000 } });
  await cobranca.atualizarValor((await mes(atleta.id, "2027-03")).id, "Equipe");
  const marco = await mes(atleta.id, "2027-03");
  assert.deepEqual([marco.valorCents, marco.asaasCobrancaId], [5000, guardado(primeira.id)]);
  assert.equal(falsos.cobrancas.get(primeira.id)!.value, 50);
  assert.equal(falsos.cobrancas.get(primeira.id)!.deleted, false);
});

test("desligar: a assinatura sai do Asaas e o mês em aberto volta pro link avulso", { skip }, async () => {
  const { atleta, assinatura, primeira } = await comDebitoLigado("2027-03-04");
  await debito.desligarDebito(atleta.id, "Equipe");
  assert.equal(falsos.assinaturas.get(assinatura.id)!.deleted, true);
  assert.equal(falsos.cobrancas.get(primeira.id)!.deleted, true);
  const a = await atletaAtual(atleta.id);
  assert.deepEqual([a.asaasAssinaturaId, a.cartaoDebito, debito.estadoDoDebito(a)], [null, null, "desligado"]);
  const marco = await mes(atleta.id, "2027-03");
  assert.equal(marco.asaasCobrancaId, null);

  const link = await cobranca.garantirLink(marco, "2027-03-05");
  const nova = [...falsos.cobrancas.values()].find((c) => c.invoiceUrl === link)!;
  assert.equal(nova.billingType, "UNDEFINED");
  assert.match(await historico(atleta.id), /Débito automático no cartão desligado/);
});

test("webhook: assinatura apagada direto no Asaas desliga no site", { skip }, async () => {
  const { atleta, assinatura } = await comDebitoLigado("2027-03-04");
  assert.equal(await avisarSite("SUBSCRIPTION_DELETED", { subscription: { ...assinatura, deleted: true } }), 200);
  assert.equal(debito.estadoDoDebito(await atletaAtual(atleta.id)), "desligado");
});

test("cobrança de assinatura que não é do site é ignorada sem erro", { skip }, async () => {
  const estranha = {
    id: "pay_estranha",
    status: "PENDING",
    billingType: "CREDIT_CARD",
    subscription: "sub_estranha",
    dueDate: "2027-03-10",
    value: 10,
  };
  assert.equal(await avisarSite("PAYMENT_CREATED", { payment: estranha }), 200);
  assert.equal(await prisma.mensalidade.count(), 0);
});
