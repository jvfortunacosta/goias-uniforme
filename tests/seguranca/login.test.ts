import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { HASH_SEM_USUARIO, MENSAGEM_LOGIN_FALHOU } from "@/lib/loginSeguro";

// SEC-15: login não pode revelar quais e-mails são administradores.
test("hash usado quando o e-mail não existe é bcrypt válido e não aceita senhas", async () => {
  assert.match(HASH_SEM_USUARIO, /^\$2[aby]\$10\$/);
  assert.equal(await bcrypt.compare("", HASH_SEM_USUARIO), false);
  assert.equal(await bcrypt.compare("senha-de-exemplo-123", HASH_SEM_USUARIO), false);
});

test("mensagem única de falha não fala em conta existente", () => {
  assert.doesNotMatch(MENSAGEM_LOGIN_FALHOU, /n[aã]o existe|n[aã]o encontrad|conta bloqueada/i);
});
