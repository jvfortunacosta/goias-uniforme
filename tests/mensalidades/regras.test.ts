import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import * as regras from "@/lib/mensalidades";
import { centavosDe } from "@/lib/format";
import { ehIdDeTeste, guardarId, idAtual, modoAsaas } from "@/lib/asaas";
import { destinoDoEmail } from "@/lib/mensalidadesEmail";
import { atletaSchema } from "@/lib/atletaSchema";

const HOJE = "2027-03-12";
const adulto: regras.DadosPagador = {
  nome: "Atleta Exemplo",
  cpf: "52998224725",
  email: "atleta@example.com",
  telefone: "62900000001",
  dataNascimento: "2000-01-01",
  responsavelNome: null,
  responsavelCpf: null,
  responsavelEmail: null,
  responsavelTelefone: null,
};

afterEach(() => {
  delete process.env.ASAAS_API_KEY;
  delete process.env.MENSALIDADES_EMAIL_TESTE;
});

test("o dia vira à meia-noite de Brasília, não de Londres", () => {
  assert.equal(regras.hojeEmBrasilia(new Date("2027-01-11T02:59:00Z")), "2027-01-10");
  assert.equal(regras.hojeEmBrasilia(new Date("2027-01-11T03:00:00Z")), "2027-01-11");
});

test("meses somam certo na virada do ano", () => {
  assert.equal(regras.somarMeses("2026-12", 1), "2027-01");
  assert.equal(regras.somarMeses("2027-01", -1), "2026-12");
  assert.equal(regras.vencimentoDa("2027-02", 31), "2027-02-28");
});

test("no dia do vencimento ainda não está atrasada", () => {
  const m = { status: "aberta", vencimento: "2027-03-10" };
  assert.equal(regras.situacaoDa(m, "2027-03-10"), "a_vencer");
  assert.equal(regras.situacaoDa(m, "2027-03-11"), "atrasada");
  assert.equal(regras.situacaoDa({ ...m, status: "paga" }, "2027-03-11"), "paga");
});

test("avisos saem em -5, -1, 0, +3 e +7, e param depois", () => {
  const etapa = (dia: string) => regras.etapaDoAviso("2027-03-10", dia);
  assert.equal(etapa("2027-03-04"), null);
  assert.equal(etapa("2027-03-05"), -5);
  assert.equal(etapa("2027-03-08"), -5);
  assert.equal(etapa("2027-03-09"), -1);
  assert.equal(etapa("2027-03-10"), 0);
  assert.equal(etapa("2027-03-13"), 3);
  assert.equal(etapa("2027-03-17"), 7);
  assert.equal(etapa("2027-03-19"), 7);
  assert.equal(etapa("2027-03-20"), null);
});

test("a rotina cria o mês 5 dias antes e nunca um mês já vencido", () => {
  assert.deepEqual(regras.competenciasParaCriar("2027-03-04", 10), []);
  assert.deepEqual(regras.competenciasParaCriar("2027-03-05", 10), ["2027-03"]);
  assert.deepEqual(regras.competenciasParaCriar("2027-03-10", 10), ["2027-03"]);
  assert.deepEqual(regras.competenciasParaCriar("2027-03-11", 10), []);
  assert.deepEqual(regras.competenciasParaCriar("2026-12-28", 2), ["2027-01"]);
});

test("menor de idade nunca é cobrado direto", () => {
  const menor = { ...adulto, dataNascimento: "2010-03-13" };
  assert.equal(regras.ehMenor(menor, HOJE), true);
  assert.equal(regras.pagadorConhecido(menor, HOJE), false);
  assert.deepEqual(regras.pagadorDe(menor, HOJE), {
    responsavel: true,
    nome: "",
    cpf: null,
    email: null,
    telefone: null,
  });
  assert.deepEqual(regras.pendenciasDoCadastro(menor, HOJE), [{ texto: "dados do responsável", bloqueia: true }]);

  const comResponsavel = { ...menor, responsavelNome: "Responsável Exemplo", responsavelEmail: "resp@example.com" };
  assert.equal(regras.pagadorDe(comResponsavel, HOJE).email, "resp@example.com");
  assert.equal(regras.pagadorConhecido(comResponsavel, HOJE), true);
});

test("no aniversário de 18 anos passa a pagar por conta própria", () => {
  const a = { ...adulto, dataNascimento: "2009-03-12" };
  assert.equal(regras.ehMenor(a, "2027-03-11"), true);
  assert.equal(regras.ehMenor(a, "2027-03-12"), false);
});

test("sem data de nascimento a cobrança não sai", () => {
  const a = { ...adulto, dataNascimento: null };
  assert.equal(regras.pagadorConhecido(a, HOJE), false);
  assert.equal(regras.pendenciasDoCadastro(a, HOJE).some((f) => f.bloqueia), true);
  assert.deepEqual(regras.pendenciasDoCadastro(adulto, HOJE), []);
});

test("mensagem do WhatsApp: um mês, vários meses e sem link", () => {
  const mes = { competencia: "2027-03", valorCents: 7500, vencimento: "2027-03-10", link: "https://exemplo.test/1" };
  const base = { pagador: { nome: "ANA EXEMPLO", responsavel: true }, atleta: "Bia Exemplo", hoje: HOJE };
  const um = regras.mensagemWhatsApp({ ...base, meses: [mes] });
  assert.match(um, /^Olá, Ana!/);
  assert.match(um, /A mensalidade de Bia de março de 2027, no valor de R\$ 75,00, venceu em 10\/03\./);
  assert.match(um, /\nhttps:\/\/exemplo\.test\/1\n/);

  const dois = regras.mensagemWhatsApp({ ...base, meses: [{ ...mes, competencia: "2027-02" }, mes] });
  assert.match(dois, /Total: R\$ 150,00/);
  const semLink = regras.mensagemWhatsApp({ ...base, meses: [{ ...mes, link: null }] });
  assert.match(semLink, /combinar o pagamento/);
  for (const texto of [um, dois, semLink]) assert.doesNotMatch(texto, /—|undefined|null/);
});

test("valores digitados viram centavos", () => {
  assert.equal(centavosDe("75"), 7500);
  assert.equal(centavosDe("75,5"), 7550);
  assert.equal(centavosDe("R$ 1.250,50"), 125050);
  assert.equal(centavosDe("1.250"), 125000);
  assert.equal(centavosDe("49.90"), 4990);
  assert.equal(centavosDe("0"), 0);
  for (const ruim of ["", "abc", "-5", "7,555", "1,2,3"]) assert.equal(centavosDe(ruim), null, ruim);
});

test("código criado em teste não vale com a chave de verdade", () => {
  assert.equal(modoAsaas(), "desligado");
  process.env.ASAAS_API_KEY = "$aact_hmlg_exemplo";
  assert.equal(modoAsaas(), "teste");
  const guardado = guardarId("pay_1");
  assert.equal(ehIdDeTeste(guardado), true);
  assert.equal(idAtual(guardado), "pay_1");

  // Sem o $ do começo, como fica quando é colada no .env.
  process.env.ASAAS_API_KEY = "aact_prod_exemplo";
  assert.equal(modoAsaas(), "producao");
  assert.equal(idAtual(guardado), null);
  assert.equal(idAtual(guardarId("pay_2")), "pay_2");
});

test("em teste nenhum atleta recebe e-mail", () => {
  process.env.ASAAS_API_KEY = "aact_hmlg_exemplo";
  assert.equal(destinoDoEmail("atleta@example.com"), null);
  process.env.MENSALIDADES_EMAIL_TESTE = "equipe@exemplo.test";
  assert.equal(destinoDoEmail("atleta@example.com"), "equipe@exemplo.test");
  process.env.ASAAS_API_KEY = "aact_prod_exemplo";
  assert.equal(destinoDoEmail("atleta@example.com"), "atleta@example.com");
});

test("cadastro: só nome, categoria e mês são obrigatórios", () => {
  const minimo = atletaSchema.safeParse({ nome: "Atleta Exemplo", planoId: "flag", cobrarDesde: "2027-01", cpf: "" });
  assert.equal(minimo.success, true);
  assert.equal(minimo.data?.cpf, null);
  const ruim = atletaSchema.safeParse({
    nome: "Atleta Exemplo",
    planoId: "flag",
    cobrarDesde: "2027-13",
    cpf: "111.111.111-11",
    email: "sem-arroba",
    telefone: "999",
    dataNascimento: "2027-02-31",
  });
  assert.deepEqual(
    [...new Set(ruim.error?.issues.map((i) => i.path[0]))].sort(),
    ["cobrarDesde", "cpf", "dataNascimento", "email", "telefone"]
  );
  const ok = atletaSchema.parse({
    nome: "Atleta Exemplo",
    planoId: "flag",
    cobrarDesde: "2027-01",
    cpf: "529.982.247-25",
    telefone: "+55 (62) 90000-0001",
  });
  assert.equal(ok.cpf, "52998224725");
  assert.equal(ok.telefone, "62900000001");
});
