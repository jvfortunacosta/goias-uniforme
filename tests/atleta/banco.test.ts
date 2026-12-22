import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { hojeEmBrasilia } from "@/lib/mensalidades";
import { cadastroSchema, modalidadesDoPlano } from "@/lib/conviteSchema";
import { ligarServicosFalsos } from "../mensalidades/servicosFalsos";

// APAGA os atletas do banco: só roda quando pedem e só em banco local, como em
// tests/mensalidades/cobranca.test.ts.
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");
const skip = !local || process.env.MENSALIDADES_BANCO_DE_TESTE !== "1";

let falsos: Awaited<ReturnType<typeof ligarServicosFalsos>>;
let prisma: typeof import("@/lib/prisma").prisma;
let sessao: typeof import("@/lib/sessaoAtleta");
let acordos: typeof import("@/lib/acordos");
let cobranca: typeof import("@/lib/cobranca");
let conteudo: typeof import("@/lib/conteudoAtleta");
let convite: typeof import("@/lib/convite");
const mensagens: { to: string; template: { components: { parameters: { text: string }[] }[] } }[] = [];
let recusar = false;
const zap = createServer(async (req, res) => {
  let t = "";
  for await (const p of req) t += p;
  mensagens.push(JSON.parse(t));
  res.writeHead(recusar ? 400 : 200).end("{}");
});

before(async () => {
  if (skip) return;
  falsos = await ligarServicosFalsos();
  await new Promise<void>((ok) => zap.listen(0, "127.0.0.1", ok));
  Object.assign(process.env, {
    ASAAS_API_KEY: "aact_hmlg_teste",
    ASAAS_API_URL: falsos.url,
    RESEND_API_KEY: "re_teste",
    RESEND_BASE_URL: falsos.url,
    MENSALIDADES_EMAIL_TESTE: "equipe@exemplo.test",
    WHATSAPP_TOKEN: "token",
    WHATSAPP_NUMERO_ID: "123",
    WHATSAPP_TESTE: "62900000009",
    WHATSAPP_API_URL: `http://127.0.0.1:${(zap.address() as AddressInfo).port}`,
  });
  ({ prisma } = await import("@/lib/prisma"));
  sessao = await import("@/lib/sessaoAtleta");
  acordos = await import("@/lib/acordos");
  cobranca = await import("@/lib/cobranca");
  conteudo = await import("@/lib/conteudoAtleta");
  convite = await import("@/lib/convite");
});
after(async () => {
  if (skip) return;
  await prisma.configuracaoMensalidade.update({ where: { id: 1 }, data: { cobrancaAutomatica: false } });
  await prisma.$disconnect();
  await falsos.desligar();
  zap.close();
});
beforeEach(async () => {
  if (skip) return;
  await prisma.conviteAtleta.deleteMany();
  await prisma.senhaAtleta.deleteMany();
  await prisma.historicoAtleta.deleteMany();
  await prisma.mensalidade.deleteMany();
  await prisma.acordo.deleteMany();
  await prisma.atleta.deleteMany();
  await prisma.codigoAtleta.deleteMany();
  await prisma.sessaoAtleta.deleteMany();
  await prisma.jogada.deleteMany({ where: { nome: { startsWith: "[teste]" } } });
  await prisma.configuracaoMensalidade.upsert({
    where: { id: 1 },
    create: { id: 1, cobrancaAutomatica: true },
    update: { diaVencimento: 10, cobrancaAutomatica: true },
  });
  falsos.clientes.clear();
  falsos.cobrancas.clear();
  falsos.emails.length = 0;
  mensagens.length = 0;
  recusar = false;
});

const criar = (extra: object = {}) =>
  prisma.atleta.create({
    data: {
      nome: "Atleta Exemplo",
      cpf: "52998224725",
      email: "atleta@example.com",
      telefone: "62900000001",
      dataNascimento: new Date("2000-01-01"),
      planoId: "fullpad",
      cobrarDesde: "2026-01",
      ...extra,
    },
  });
const atrasar = (atletaId: string, meses: string[]) =>
  Promise.all(
    meses.map((competencia) =>
      prisma.mensalidade.create({ data: { atletaId, competencia, valorCents: 7500, vencimento: new Date(`${competencia}-10`) } })
    )
  );

test("código: serve uma vez, só pro e-mail certo, e só de quem é do time", { skip }, async () => {
  await criar();
  assert.equal(await sessao.criarCodigo("estranho@example.com"), null);
  const codigo = (await sessao.criarCodigo("atleta@example.com"))!;
  assert.match(codigo, /^\d{6}$/);
  assert.equal(await sessao.trocarSenhaComCodigo("estranho@example.com", codigo, "senha-nova-1"), null);
  const token = await sessao.trocarSenhaComCodigo("atleta@example.com", codigo, "senha-nova-1");
  assert.ok(token);
  assert.equal(await sessao.emailDoToken(token), "atleta@example.com");
  assert.equal(await sessao.emailDoToken("outro"), null);
  assert.equal(await sessao.trocarSenhaComCodigo("atleta@example.com", codigo, "senha-nova-1"), null);
  // O banco guarda só o resumo, nunca o token.
  assert.equal(await prisma.sessaoAtleta.count({ where: { id: token } }), 0);
});

test("código: cinco erros bloqueiam até o certo, e vencido não entra", { skip }, async () => {
  await criar();
  let codigo = (await sessao.criarCodigo("atleta@example.com"))!;
  const errado = codigo === "000000" ? "000001" : "000000";
  await Promise.all(Array.from({ length: 5 }, () => sessao.trocarSenhaComCodigo("atleta@example.com", errado, "senha-nova-1")));
  assert.equal(await sessao.trocarSenhaComCodigo("atleta@example.com", codigo, "senha-nova-1"), null);
  codigo = (await sessao.criarCodigo("atleta@example.com"))!;
  await prisma.codigoAtleta.updateMany({ data: { expiraEm: new Date(0) } });
  assert.equal(await sessao.trocarSenhaComCodigo("atleta@example.com", codigo, "senha-nova-1"), null);
});

test("código usado por dois ao mesmo tempo abre uma sessão só", { skip }, async () => {
  await criar();
  const codigo = (await sessao.criarCodigo("atleta@example.com"))!;
  const r = await Promise.all([1, 2, 3].map(() => sessao.trocarSenhaComCodigo("atleta@example.com", codigo, "senha-nova-1")));
  assert.equal(r.filter(Boolean).length, 1);
});

test("responsável vê os filhos; trocar o e-mail do cadastro corta o acesso", { skip }, async () => {
  const filho = { cpf: null, email: null, dataNascimento: new Date("2012-01-01"), responsavelNome: "Resp", responsavelEmail: "resp@example.com" };
  const a = await criar({ ...filho, nome: "Filho Um" });
  await criar({ ...filho, nome: "Filho Dois" });
  await criar({ nome: "Outro" });
  assert.deepEqual((await sessao.acessosDoEmail("resp@example.com")).map((x) => x.atleta.nome), ["Filho Dois", "Filho Um"]);
  await prisma.atleta.update({ where: { id: a.id }, data: { responsavelEmail: "novo@example.com" } });
  assert.equal((await sessao.acessosDoEmail("resp@example.com")).length, 1);
});

test("rascunho e jogada de outra unidade não abrem", { skip }, async () => {
  const a = await criar({ modalidades: ["fullpad"], unidades: ["ataque"] });
  const base = { modalidade: "fullpad", desenho: { v: 1, jogadores: [], tracos: [] } };
  const pronta = await prisma.jogada.create({ data: { ...base, nome: "[teste] A", unidade: "ataque", pronta: true } });
  const rascunho = await prisma.jogada.create({ data: { ...base, nome: "[teste] B", unidade: "ataque" } });
  const defesa = await prisma.jogada.create({ data: { ...base, nome: "[teste] C", unidade: "defesa", pronta: true } });
  assert.ok(await conteudo.jogadaDoAtleta(pronta.id, a));
  assert.equal(await conteudo.jogadaDoAtleta(rascunho.id, a), null);
  assert.equal(await conteudo.jogadaDoAtleta(defesa.id, a), null);
  const lista = await conteudo.jogadasDoAtleta(a);
  assert.deepEqual(lista.filter((j) => j.nome.startsWith("[teste]")).map((j) => j.nome), ["[teste] A"]);
});

test("acordo: meses saem da cobrança, parcelas pagas pelo Asaas quitam", { skip }, async () => {
  const a = await criar();
  const meses = await atrasar(a.id, ["2026-01", "2026-02", "2026-03"]);
  // Um dos meses já tinha link: ele precisa parar de valer.
  await cobranca.garantirLink({ ...meses[0], atleta: a }, hojeEmBrasilia());
  const [linkAntigo] = falsos.cobrancas.values();
  await acordos.criarAcordo(a.id, { mensalidadeIds: meses.map((m) => m.id), totalCents: 20_000, parcelas: 2, primeiroVencimento: hojeEmBrasilia() }, "Equipe");
  assert.equal(linkAntigo.deleted, true);
  assert.equal(await prisma.mensalidade.count({ where: { status: "acordo" } }), 3);
  assert.equal((await cobranca.mesesParaCobrar(a.id, hojeEmBrasilia())).length, 0);
  await assert.rejects(cobranca.registrarPagamento(meses[0].id, { dia: hojeEmBrasilia(), forma: "pix" }, "Equipe"), /acordo/);

  const parcelas = await prisma.parcelaAcordo.findMany({ orderBy: { numero: "asc" } });
  assert.deepEqual(parcelas.map((p) => p.valorCents), [10_000, 10_000]);
  await acordos.linkDaParcela(parcelas[0].id);
  const c = [...falsos.cobrancas.values()].find((x) => x.externalReference === parcelas[0].id)!;
  const pago = falsos.pagar(c.id) as never;
  assert.equal(await acordos.aplicarEventoNaParcela("PAYMENT_RECEIVED", pago), true);
  assert.equal(await acordos.aplicarEventoNaParcela("PAYMENT_RECEIVED", pago), true);
  assert.equal(await prisma.historicoAtleta.count({ where: { descricao: { startsWith: "Pagou a parcela 1" } } }), 1);
  await acordos.pagarParcela(parcelas[1].id, { dia: hojeEmBrasilia(), forma: "pix" }, "Equipe");
  assert.equal((await prisma.acordo.findFirstOrThrow()).status, "quitado");
  assert.equal(await acordos.aplicarEventoNaParcela("PAYMENT_RECEIVED", { ...(pago as object), id: "x", externalReference: "y" } as never), false);

  await acordos.aplicarEventoNaParcela("PAYMENT_REFUNDED", pago);
  assert.equal((await prisma.acordo.findFirstOrThrow()).status, "ativo");
});

test("acordo: recusa mês em dia, de outro atleta ou total maior que a dívida", { skip }, async () => {
  const a = await criar();
  const b = await criar({ cpf: null, nome: "Outro" });
  const [m] = await atrasar(a.id, ["2026-01"]);
  const [futuro] = await atrasar(a.id, ["2099-01"]);
  const dados = { totalCents: 7500, parcelas: 1, primeiroVencimento: hojeEmBrasilia() };
  await assert.rejects(acordos.criarAcordo(b.id, { ...dados, mensalidadeIds: [m.id] }, "E"), /atrasados/);
  await assert.rejects(acordos.criarAcordo(a.id, { ...dados, mensalidadeIds: [futuro.id] }, "E"), /atrasados/);
  await assert.rejects(acordos.criarAcordo(a.id, { ...dados, totalCents: 9000, mensalidadeIds: [m.id] }, "E"), /passar/);
  const r = await Promise.allSettled([1, 2].map(() => acordos.criarAcordo(a.id, { ...dados, mensalidadeIds: [m.id] }, "E")));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await prisma.acordo.count(), 1);
});

test("acordo cancelado devolve os meses e desconta o que entrou", { skip }, async () => {
  const a = await criar();
  const meses = await atrasar(a.id, ["2026-01", "2026-02"]);
  await acordos.criarAcordo(a.id, { mensalidadeIds: meses.map((m) => m.id), totalCents: 15_000, parcelas: 3, primeiroVencimento: hojeEmBrasilia() }, "E");
  const parcelas = await prisma.parcelaAcordo.findMany({ orderBy: { numero: "asc" } });
  for (const p of parcelas.slice(0, 2)) await acordos.pagarParcela(p.id, { dia: hojeEmBrasilia(), forma: "pix" }, "E");
  await acordos.linkDaParcela(parcelas[2].id);
  await acordos.cancelarAcordo(parcelas[0].acordoId, "E");
  const depois = await prisma.mensalidade.findMany({ orderBy: { competencia: "asc" } });
  assert.deepEqual(depois.map((m) => [m.status, m.valorCents]), [["paga", 7500], ["aberta", 5000]]);
  assert.ok([...falsos.cobrancas.values()].find((x) => x.externalReference === parcelas[2].id)?.deleted);
  await assert.rejects(acordos.cancelarAcordo(parcelas[0].acordoId, "E"), /encerrado/);
});

test("WhatsApp: só com autorização, uma vez por etapa, e em teste vai pro número de teste", { skip }, async () => {
  await criar({ aceitaWhatsapp: true });
  await criar({ nome: "Sem Autorizar", cpf: null, email: "b@example.com" });
  const dia = new Date("2027-03-05T12:00:00Z");
  await cobranca.rodarRotinaDiaria(dia);
  await cobranca.rodarRotinaDiaria(dia);
  assert.equal(mensagens.length, 1);
  assert.equal(mensagens[0].to, "5562900000009");
  const textos = mensagens[0].template.components[0].parameters.map((p) => p.text);
  assert.deepEqual(textos.slice(0, 4), ["Atleta", "mensalidade de março de 2027", "R$ 75,00", "vence em 10/03"]);
  assert.match(textos[4], /^https:/);
});

test("WhatsApp fora do ar não segura o e-mail nem fica no histórico", { skip }, async () => {
  recusar = true;
  await criar({ aceitaWhatsapp: true });
  const r = await cobranca.rodarRotinaDiaria(new Date("2027-03-05T12:00:00Z"));
  assert.deepEqual([r.avisos, r.falhas], [1, 0]);
  assert.equal(await prisma.historicoAtleta.count({ where: { tipo: "whatsapp" } }), 0);
});

test("parcela de acordo recebe lembrete, sem repetir", { skip }, async () => {
  const a = await criar({ aceitaWhatsapp: true });
  const [m] = await atrasar(a.id, ["2026-01"]);
  await acordos.criarAcordo(a.id, { mensalidadeIds: [m.id], totalCents: 7500, parcelas: 1, primeiroVencimento: hojeEmBrasilia() }, "E");
  assert.equal((await acordos.avisarParcelas()).avisos, 1);
  assert.equal((await acordos.avisarParcelas()).avisos, 0);
  assert.equal(falsos.emails.length, 1);
  assert.match(falsos.emails[0].subject, /Parcela 1 de 1 do acordo vence hoje/);
  assert.equal(mensagens.length, 1);
});

const cadastro = (extra: object = {}) =>
  cadastroSchema.parse({
    nome: "Pessoa Nova",
    dataNascimento: "2000-05-05",
    cpf: "111.444.777-35",
    email: "nova@example.com",
    telefone: "(62) 90000-0002",
    planoId: "flag",
    unidades: ["defesa"],
    posicao: "LB",
    ...extra,
  });

test("convite: menor exige responsável com e-mail próprio, adulto exige contato", () => {
  const menor = { nome: "Atleta Menor", dataNascimento: "2015-01-01", planoId: "flag" };
  const campos = (d: object) => cadastroSchema.safeParse(d).error?.issues.map((i) => i.path[0]) ?? [];
  assert.deepEqual(campos(menor), ["responsavelNome", "responsavelCpf", "responsavelTelefone", "responsavelEmail"]);
  const resp = { responsavelNome: "Pessoa Responsável", responsavelCpf: "52998224725", responsavelTelefone: "62900000001", responsavelEmail: "resp@example.com" };
  assert.deepEqual(campos({ ...menor, ...resp }), []);
  assert.deepEqual(campos({ ...menor, ...resp, email: "RESP@example.com" }), ["email"]);
  assert.deepEqual(campos({ nome: "Pessoa Adulta", dataNascimento: "2000-01-01", planoId: "flag" }), ["cpf", "telefone", "email"]);
  assert.deepEqual(modalidadesDoPlano("academy"), ["fullpad"]);
  assert.deepEqual(modalidadesDoPlano("fullpad-flag"), ["fullpad", "flag"]);
});

test("convite: link novo encerra o anterior, e nada entra no time sem aprovação", { skip }, async () => {
  const a = await convite.gerarConvite("Equipe");
  const b = await convite.gerarConvite("Equipe");
  assert.equal(await convite.conviteDoToken(a.token), null);
  await convite.receberCadastro(b.id, cadastro());
  assert.equal(await prisma.atleta.count(), 0);
  assert.deepEqual(await sessao.acessosDoEmail("nova@example.com"), []);

  const [p] = await convite.cadastrosParaAprovar();
  assert.equal(p.existente, null);
  const escolha = { atletaId: null, planoId: "fullpad", cobrarDesde: "2027-01" };
  // Dois cliques ao mesmo tempo criam um atleta só.
  const r = await Promise.allSettled([convite.aprovarCadastro(p.id, escolha, "Equipe"), convite.aprovarCadastro(p.id, escolha, "Equipe")]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  const [atleta, ...outros] = await prisma.atleta.findMany();
  assert.equal(outros.length, 0);
  assert.equal(atleta.planoId, "fullpad");
  assert.deepEqual(atleta.modalidades, ["fullpad"]);
  assert.equal((await sessao.acessosDoEmail("nova@example.com")).length, 1);
  await convite.encerrarConvites();
  assert.equal(await convite.conviteDoToken(b.token), null);
});

test("convite: quem já está no time só tem a ficha completada", { skip }, async () => {
  const atleta = await criar({ observacoes: "não mexer", valorEspecialCents: 4000 });
  const c = await convite.gerarConvite("Equipe");
  await convite.receberCadastro(c.id, cadastro({ nome: "Atleta Exemplo", cpf: "52998224725", dataNascimento: "2000-01-01", email: "outro@example.com", telefone: "62900000001" }));
  const [p] = await convite.cadastrosParaAprovar();
  assert.equal(p.existente?.id, atleta.id);
  // A troca de e-mail, que muda quem entra, aparece com o antes e o depois.
  assert.deepEqual(p.linhas.map((l) => [l.rotulo, l.antes, l.depois]), [
    ["E-mail", "atleta@example.com", "outro@example.com"],
    ["Unidade", "vazio", "Defesa"],
    ["Posição", "vazio", "LB"],
  ]);
  await assert.rejects(convite.aprovarCadastro(p.id, { atletaId: null, planoId: "flag", cobrarDesde: "2030-01" }, "Equipe"), /mudou/);
  await convite.aprovarCadastro(p.id, { atletaId: atleta.id, planoId: "flag", cobrarDesde: "2030-01" }, "Equipe");
  const depois = await prisma.atleta.findUniqueOrThrow({ where: { id: atleta.id } });
  assert.deepEqual(
    [depois.planoId, depois.cobrarDesde, depois.valorEspecialCents, depois.observacoes, depois.posicao, depois.modalidades],
    ["fullpad", "2026-01", 4000, "não mexer", "LB", ["fullpad"]]
  );
  assert.equal(await prisma.cadastroPendente.count(), 0);
});

const EMAIL = "atleta@example.com";

test("senha: entra com a certa, bloqueia depois de oito erros, e trocar derruba os aparelhos", { skip }, async () => {
  const atleta = await criar();
  assert.equal(await sessao.entrarComSenha(EMAIL, "senha-boa-1"), null);
  await sessao.definirSenha(EMAIL, await sessao.embaralharSenha("senha-boa-1"));
  assert.equal(await sessao.entrarComSenha(EMAIL, "senha-ruim-1"), null);
  const token = (await sessao.entrarComSenha(EMAIL, "senha-boa-1"))!;
  assert.equal(await sessao.emailDoToken(token), EMAIL);

  await sessao.definirSenha(EMAIL, await sessao.embaralharSenha("senha-boa-2"));
  assert.equal(await sessao.emailDoToken(token), null);
  assert.equal(await sessao.entrarComSenha(EMAIL, "senha-boa-1"), null);
  assert.ok(await sessao.entrarComSenha(EMAIL, "senha-boa-2"));

  await Promise.all(Array.from({ length: 8 }, () => sessao.entrarComSenha(EMAIL, "senha-ruim-1")));
  assert.equal(await sessao.entrarComSenha(EMAIL, "senha-boa-2"), null);
  await prisma.senhaAtleta.updateMany({ data: { bloqueadoAte: new Date(0) } });
  assert.ok(await sessao.entrarComSenha(EMAIL, "senha-boa-2"));

  // Saiu do cadastro: a senha não abre mais nada.
  await prisma.atleta.update({ where: { id: atleta.id }, data: { email: "outro@example.com" } });
  assert.equal(await sessao.entrarComSenha(EMAIL, "senha-boa-2"), null);
});

test("link de senha: só para quem é do time, serve uma vez, e o novo cancela o anterior", { skip }, async () => {
  await criar();
  assert.equal(await sessao.criarLinkSenha("estranho@example.com"), null);
  const velho = (await sessao.criarLinkSenha(EMAIL))!;
  const link = (await sessao.criarLinkSenha(EMAIL))!;
  assert.equal(await sessao.trocarSenhaComLink(velho, "senha-boa-1"), null);
  assert.equal(await prisma.senhaAtleta.count({ where: { linkHash: link } }), 0);
  const r = await Promise.all([1, 2, 3].map(() => sessao.trocarSenhaComLink(link, "senha-boa-1")));
  assert.equal(r.filter(Boolean).length, 1);
  assert.ok(await sessao.entrarComSenha(EMAIL, "senha-boa-1"));
  const vencido = (await sessao.criarLinkSenha(EMAIL))!;
  await prisma.senhaAtleta.updateMany({ data: { linkExpiraEm: new Date(0) } });
  assert.equal(await sessao.trocarSenhaComLink(vencido, "senha-boa-2"), null);
  // Pedir o link não derruba a senha que já existe.
  assert.ok(await sessao.entrarComSenha(EMAIL, "senha-boa-1"));
});

test("convite: a senha só vale depois de aprovar, não troca a que existe nem abre outro atleta", { skip }, async () => {
  const c = await convite.gerarConvite("Equipe");
  const enviar = async (dados: ReturnType<typeof cadastro>, senha: string) => {
    await convite.receberCadastro(c.id, dados, await sessao.embaralharSenha(senha));
    const [p] = await convite.cadastrosParaAprovar();
    const antes = await sessao.entrarComSenha(dados.responsavelEmail ?? dados.email!, senha);
    const r = await convite.aprovarCadastro(p.id, { atletaId: p.existente?.id ?? null, planoId: "flag", cobrarDesde: "2027-01" }, "Equipe");
    return { p, antes, r };
  };
  const novo = await enviar(cadastro(), "senha-boa-1");
  assert.equal(novo.antes, null);
  assert.equal(novo.r.temSenha, true);
  assert.ok(await sessao.entrarComSenha("nova@example.com", "senha-boa-1"));

  const repetido = await enviar(cadastro(), "senha-intrusa");
  assert.equal(repetido.p.ativaSenha, false);
  assert.equal(await sessao.entrarComSenha("nova@example.com", "senha-intrusa"), null);
  assert.ok(await sessao.entrarComSenha("nova@example.com", "senha-boa-1"));

  // Um "filho" inventado com o e-mail de um responsável de verdade.
  const resp = { responsavelNome: "Pessoa Responsável", responsavelCpf: "52998224725", responsavelTelefone: "62900000001", responsavelEmail: "resp@example.com" };
  await criar({ cpf: null, email: null, nome: "Filho Real", dataNascimento: new Date("2015-01-01"), ...resp });
  const falso = await enviar(cadastro({ nome: "Filho Falso", cpf: "", email: "", dataNascimento: "2014-02-02", ...resp }), "senha-intrusa");
  assert.equal(falso.r.temSenha, false);
  assert.equal(await sessao.entrarComSenha("resp@example.com", "senha-intrusa"), null);
});
