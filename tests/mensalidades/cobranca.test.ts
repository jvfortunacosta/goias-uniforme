import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { ligarServicosFalsos } from "./servicosFalsos";

// Cobrança inteira contra um banco local e serviços falsos. APAGA os atletas e
// as mensalidades do banco, por isso só roda quando pedem e só em banco local:
//   MENSALIDADES_BANCO_DE_TESTE=1 DATABASE_URL=postgres://...localhost... npm run test:mensalidades
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");
const skip = !local || process.env.MENSALIDADES_BANCO_DE_TESTE !== "1";

type Falsos = Awaited<ReturnType<typeof ligarServicosFalsos>>;
let falsos: Falsos;
let prisma: typeof import("@/lib/prisma").prisma;
let cobranca: typeof import("@/lib/cobranca");
let webhook: typeof import("@/app/api/webhooks/asaas/route");
let rotina: typeof import("@/app/api/cron/mensalidades/route");
const TOKEN = "token-do-webhook-so-para-testes-123";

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
    CRON_SECRET: "segredo-da-rotina",
  });
  ({ prisma } = await import("@/lib/prisma"));
  cobranca = await import("@/lib/cobranca");
  webhook = await import("@/app/api/webhooks/asaas/route");
  rotina = await import("@/app/api/cron/mensalidades/route");
});

after(async () => {
  if (skip) return;
  await prisma.configuracaoMensalidade.update({ where: { id: 1 }, data: { cobrancaAutomatica: false } });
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
  await prisma.configuracaoMensalidade.update({ where: { id: 1 }, data: { diaVencimento: 10, cobrancaAutomatica: true } });
  falsos.clientes.clear();
  falsos.cobrancas.clear();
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
const mensalidade = () => prisma.mensalidade.findFirstOrThrow({ include: { atleta: true } });
const cobrancaUnica = () => {
  assert.equal(falsos.cobrancas.size, 1);
  return [...falsos.cobrancas.values()][0];
};

async function avisarSite(event: string, payment: unknown, { id = `evt_${Math.random()}`, token = TOKEN } = {}) {
  const { NextRequest } = await import("next/server");
  const res = await webhook.POST(
    new NextRequest("http://localhost/api/webhooks/asaas", {
      method: "POST",
      headers: { "asaas-access-token": token, "Content-Type": "application/json" },
      body: JSON.stringify({ id, event, payment }),
    })
  );
  return res.status;
}

test("rotina desligada não cria nem manda nada", { skip }, async () => {
  await criarAtleta();
  await prisma.configuracaoMensalidade.update({ where: { id: 1 }, data: { cobrancaAutomatica: false } });
  const r = await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  assert.equal(r.ligada, false);
  assert.equal(await prisma.mensalidade.count(), 0);
  assert.equal(falsos.chamadas.length, 0);
});

test("rotina cria o mês, manda um aviso por etapa e não repete", { skip }, async () => {
  await criarAtleta();
  await criarAtleta({ cpf: null, nome: "Bolsista Exemplo", valorEspecialCents: 0 });
  await criarAtleta({ cpf: null, nome: "Inativo Exemplo", ativo: false });
  await criarAtleta({ cpf: null, nome: "Futuro Exemplo", cobrarDesde: "2027-04" });

  const primeira = await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  assert.deepEqual([primeira.criadas, primeira.avisos, primeira.falhas], [1, 1, 0]);
  const c = cobrancaUnica();
  assert.deepEqual([c.value, c.dueDate, c.billingType], [75, "2027-03-10", "UNDEFINED"]);
  assert.equal(falsos.emails.length, 1);
  assert.deepEqual([falsos.emails[0].to].flat(), ["equipe@exemplo.test"]);
  assert.match(falsos.emails[0].subject, /^\[TESTE\] Mensalidade de março/);
  assert.match(falsos.emails[0].html, new RegExp(String(c.invoiceUrl)));

  for (const dia of ["2027-03-05", "2027-03-06", "2027-03-08"]) await cobranca.rodarRotinaDiaria(noDia(dia));
  assert.equal(falsos.emails.length, 1);
  for (const dia of ["2027-03-09", "2027-03-10", "2027-03-13", "2027-03-17", "2027-03-25"]) {
    await cobranca.rodarRotinaDiaria(noDia(dia));
  }
  assert.equal(falsos.emails.length, 5);
  assert.equal(falsos.cobrancas.size, 1);
  assert.equal(await prisma.mensalidade.count(), 1);
});

test("duas rotinas ao mesmo tempo não repetem cobrança nem e-mail", { skip }, async () => {
  await criarAtleta();
  await Promise.all([1, 2, 3].map(() => cobranca.rodarRotinaDiaria(noDia("2027-03-05"))));
  assert.equal(await prisma.mensalidade.count(), 1);
  assert.equal(falsos.emails.length, 1);
});

test("menor de idade: a cobrança sai no nome do responsável", { skip }, async () => {
  await criarAtleta({
    cpf: null,
    dataNascimento: new Date("2012-01-01"),
    responsavelNome: "Responsável Exemplo",
    responsavelCpf: "52998224725",
    responsavelEmail: "resp@example.com",
  });
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  const [cliente] = falsos.clientes.values();
  assert.deepEqual([cliente.name, cliente.email], ["Responsável Exemplo", "resp@example.com"]);
  assert.match(falsos.emails[0].html, /Olá, Responsável Exemplo!/);
});

test("cadastro incompleto não é cobrado e aparece no resumo", { skip }, async () => {
  await criarAtleta({ cpf: null });
  await criarAtleta({ cpf: null, dataNascimento: new Date("2012-01-01") });
  const r = await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  assert.deepEqual([r.criadas, r.avisos, r.semCadastro], [2, 0, 2]);
  assert.equal(falsos.chamadas.length, 0);
});

test("webhook: recusa sem a senha certa", { skip }, async () => {
  assert.equal(await avisarSite("PAYMENT_RECEIVED", { id: "pay_x", status: "RECEIVED", billingType: "PIX" }, { token: "errada" }), 401);
  assert.equal(await prisma.eventoAsaas.count(), 0);
});

test("webhook: dá baixa uma vez só, com um recibo só", { skip }, async () => {
  await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  falsos.emails.length = 0;
  const paga = falsos.pagar(cobrancaUnica().id, "PIX");
  assert.equal(await avisarSite("PAYMENT_RECEIVED", paga, { id: "evt_1" }), 200);
  assert.equal(await avisarSite("PAYMENT_RECEIVED", paga, { id: "evt_1" }), 200);
  assert.equal(await avisarSite("PAYMENT_CONFIRMED", paga, { id: "evt_2" }), 200);
  const m = await mensalidade();
  assert.deepEqual([m.status, m.formaPagamento, m.pagoManualmente], ["paga", "pix", false]);
  assert.equal(falsos.emails.length, 1);
  assert.match(falsos.emails[0].subject, /Recebemos/);

  await cobranca.rodarRotinaDiaria(noDia("2027-03-10"));
  assert.equal(falsos.emails.length, 1);
});

test("webhook: cobrança que não é do site é ignorada sem erro", { skip }, async () => {
  const outra = { id: "pay_outra", status: "RECEIVED", billingType: "PIX", externalReference: null };
  assert.equal(await avisarSite("PAYMENT_RECEIVED", outra), 200);
  assert.equal(await avisarSite("EVENTO_NOVO", undefined), 200);
});

test("aviso de pagamento perdido: a rotina confere e dá baixa em vez de cobrar", { skip }, async () => {
  await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  falsos.pagar(cobrancaUnica().id, "BOLETO");
  falsos.emails.length = 0;
  const r = await cobranca.rodarRotinaDiaria(noDia("2027-03-13"));
  assert.deepEqual([r.baixas, r.avisos], [1, 0]);
  assert.equal((await mensalidade()).formaPagamento, "boleto");
  assert.match(falsos.emails[0].subject, /Recebemos/);
});

test("pagamento na mão: o link para de cobrar, e desfazer volta atrás", { skip }, async () => {
  await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  const { id } = await mensalidade();
  const c = cobrancaUnica();
  await cobranca.registrarPagamento(id, { dia: "2026-12-01", forma: "dinheiro" }, "Equipe");
  assert.equal(c.status, "RECEIVED_IN_CASH");
  assert.equal((await mensalidade()).status, "paga");
  await assert.rejects(cobranca.registrarPagamento(id, { dia: "2026-12-01", forma: "pix" }, "Equipe"), /já está paga/);
  await cobranca.desfazerPagamento(id, "Equipe");
  assert.equal(c.status, "PENDING");
  assert.equal((await mensalidade()).status, "aberta");
});

test("pagou pelo link um mês que a equipe já tinha baixado: avisa que foi em dobro", { skip }, async () => {
  await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  const { id } = await mensalidade();
  await prisma.mensalidade.update({ where: { id }, data: { status: "paga", pagoManualmente: true } });
  const paga = falsos.pagar(cobrancaUnica().id);
  await avisarSite("PAYMENT_RECEIVED", paga);
  await avisarSite("PAYMENT_CONFIRMED", paga);
  assert.equal(await prisma.historicoAtleta.count({ where: { descricao: { contains: "em dobro" } } }), 1);
});

test("isentar apaga a cobrança, e voltar a cobrar cria outra", { skip }, async () => {
  await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  const { id } = await mensalidade();
  await cobranca.isentar(id, "Equipe");
  assert.equal(cobrancaUnica().deleted, true);
  await cobranca.voltarACobrar(id, "Equipe");
  const link = await cobranca.garantirLink(await mensalidade(), "2027-03-06");
  assert.ok(link);
  assert.equal(falsos.cobrancas.size, 2);
});

test("mudança de valor: o link antigo sai e o novo tem o valor certo", { skip }, async () => {
  const atleta = await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  await prisma.atleta.update({ where: { id: atleta.id }, data: { valorEspecialCents: 4000 } });
  const { id } = await mensalidade();
  await cobranca.atualizarValor(id, "Equipe");
  await cobranca.garantirLink(await mensalidade(), "2027-03-06");
  const [velha, nova] = [...falsos.cobrancas.values()];
  assert.deepEqual([velha.deleted, velha.value, nova.deleted, nova.value], [true, 75, false, 40]);
});

test("estorno reabre a mensalidade e a próxima cobrança é nova", { skip }, async () => {
  await criarAtleta();
  await cobranca.rodarRotinaDiaria(noDia("2027-03-05"));
  const paga = falsos.pagar(cobrancaUnica().id);
  await avisarSite("PAYMENT_RECEIVED", paga);
  paga.status = "REFUNDED";
  await avisarSite("PAYMENT_REFUNDED", paga);
  const m = await mensalidade();
  assert.deepEqual([m.status, m.linkPagamento], ["aberta", null]);
  await cobranca.garantirLink(m, "2027-03-06");
  assert.equal(falsos.cobrancas.size, 2);
});

test("endereço da rotina só responde com o segredo", { skip }, async () => {
  const { NextRequest } = await import("next/server");
  const chamar = (authorization?: string) =>
    rotina.GET(new NextRequest("http://localhost/api/cron/mensalidades", { headers: authorization ? { authorization } : {} }));
  assert.equal((await chamar()).status, 401);
  assert.equal((await chamar("Bearer errado")).status, 401);
  assert.equal((await chamar("Bearer segredo-da-rotina")).status, 200);
});
