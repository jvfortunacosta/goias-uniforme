import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarSenhaAleatoria, SENHA_MINIMA } from "@/lib/senha";
import { senhaAdminSchema } from "@/lib/senhaSchema";

// SEC-16: senhas novas do admin com pelo menos 12 caracteres.
test("recusa senhas curtas e aceita a partir de 12", () => {
  assert.equal(SENHA_MINIMA, 12);
  assert.equal(senhaAdminSchema.safeParse("curta123").success, false);
  assert.equal(senhaAdminSchema.safeParse("12345678901").success, false);
  assert.equal(senhaAdminSchema.safeParse("123456789012").success, true);
});

test("senha gerada tem 16 caracteres, passa na regra e não se repete", () => {
  const geradas = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const senha = gerarSenhaAleatoria();
    assert.equal(senha.length, 16);
    assert.ok(senhaAdminSchema.safeParse(senha).success);
    assert.doesNotMatch(senha, /[0O1lI]/);
    geradas.add(senha);
  }
  assert.equal(geradas.size, 200);
});
