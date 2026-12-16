import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import { caixaDeEmail, dentroDoLimite, redeDoIp } from "@/lib/limites";
import { registrarEntrada, reservarTentativa } from "@/lib/tentativasLogin";

test("IPv6 conta por rede, IPv4 por endereço", () => {
  assert.equal(redeDoIp("203.0.113.7"), "203.0.113.7");
  assert.equal(redeDoIp("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(redeDoIp("2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd"), "2001:db8:1:2");
  assert.equal(redeDoIp("2001:db8:1:2::1"), redeDoIp("2001:db8:1:2:ffff::9"));
  assert.notEqual(redeDoIp("2001:db8:1:2::1"), redeDoIp("2001:db8:1:3::1"));
  assert.equal(redeDoIp("2001:db8::1"), "2001:db8:0:0");
  assert.equal(redeDoIp("::1"), "0:0:0:0");
});

test("apelidos do mesmo e-mail caem na mesma conta", () => {
  assert.equal(caixaDeEmail(" Ana+Loja@Exemplo.test "), "ana@exemplo.test");
  assert.equal(caixaDeEmail("ana@exemplo.test"), "ana@exemplo.test");
});

// Daqui pra baixo grava no banco. Só roda com um banco local de teste:
//   SEGURANCA_BANCO_DE_TESTE=1 DATABASE_URL=postgres://...localhost... npm run test:seguranca
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");
const pular = process.env.SEGURANCA_BANCO_DE_TESTE !== "1" || !local;
const conta = "conta-teste-limites";

before(async () => {
  if (pular) return;
  await prisma.limiteUso.deleteMany();
  await prisma.adminUser.deleteMany({ where: { id: conta } });
  await prisma.adminUser.create({ data: { id: conta, email: "limites@exemplo.invalid", senhaHash: "x", nome: "Teste" } });
});
after(async () => {
  if (!pular) {
    await prisma.adminUser.deleteMany({ where: { id: conta } });
    await prisma.limiteUso.deleteMany();
  }
  await prisma.$disconnect();
});

const curto = { acao: "teste", limite: 5, janelaMs: 400 } as unknown as Parameters<typeof dentroDoLimite>[0];
const quantos = (r: boolean[]) => r.filter(Boolean).length;

test("40 usos ao mesmo tempo: só passam os do limite, e a janela reabre", { skip: pular }, async () => {
  assert.equal(quantos(await Promise.all(Array.from({ length: 40 }, () => dentroDoLimite(curto, "a")))), 5);
  assert.equal(await dentroDoLimite(curto, "b"), true, "outra pessoa não é afetada");
  await new Promise((r) => setTimeout(r, 450));
  assert.equal(await dentroDoLimite(curto, "a"), true);
  const linhas = await prisma.limiteUso.findMany();
  assert.ok(linhas.every((l) => /^[0-9a-f]{64}$/.test(l.chave)), "não guarda IP nem e-mail");
});

test("30 senhas ao mesmo tempo: só cinco são conferidas e a conta bloqueia", { skip: pular }, async () => {
  assert.equal(quantos(await Promise.all(Array.from({ length: 30 }, () => reservarTentativa(conta)))), 5);
  const bloqueada = await prisma.adminUser.findUniqueOrThrow({ where: { id: conta } });
  assert.ok(bloqueada.bloqueadoAte && bloqueada.bloqueadoAte > new Date());

  // Passado o bloqueio, começa de novo do zero, com outras cinco.
  await prisma.adminUser.update({ where: { id: conta }, data: { bloqueadoAte: new Date(Date.now() - 1000) } });
  assert.equal(quantos(await Promise.all(Array.from({ length: 30 }, () => reservarTentativa(conta)))), 5);

  await registrarEntrada(conta);
  assert.equal(await reservarTentativa(conta), true);
});
