import { test } from "node:test";
import assert from "node:assert/strict";
import { secaoDoCaminho } from "@/lib/adminAcesso";

// SEC-05: sair precisa funcionar pra qualquer sessão válida.
test("logout não exige seção nem master", () => {
  assert.equal(secaoDoCaminho("logout"), null);
});

test("rotas desconhecidas continuam exigindo master", () => {
  assert.equal(secaoDoCaminho("mensagens"), "__desconhecida__");
  assert.equal(secaoDoCaminho("qualquer-coisa"), "__desconhecida__");
});

test("rotas mapeadas continuam presas à própria seção", () => {
  assert.equal(secaoDoCaminho("seletiva"), "seletiva");
  assert.equal(secaoDoCaminho("jogos"), "agenda");
  assert.equal(secaoDoCaminho("playbook"), "playbook");
});
