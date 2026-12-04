import { test } from "node:test";
import assert from "node:assert/strict";
import { destinoAposLogin } from "@/lib/redirecionamento";

// SEC-04: o ?from= do login não pode levar pra fora do site.
const PADRAO = "/admin";

test("aceita caminhos internos do admin", () => {
  assert.equal(destinoAposLogin("/admin/pedidos", PADRAO), "/admin/pedidos");
  assert.equal(destinoAposLogin("/admin", PADRAO), "/admin");
  assert.equal(destinoAposLogin("/admin/pedidos?pedido=abc", PADRAO), "/admin/pedidos?pedido=abc");
});

test("recusa destinos externos e truques de URL", () => {
  const ataques = [
    "https://example.com/falso-login",
    "//example.com/x",
    "/\\example.com",
    "\\\\example.com",
    "javascript:alert(1)",
    "data:text/html,oi",
    "/administrador-falso",
    "/admin@example.com",
    "/admin\\@example.com",
    " //example.com",
    "/admin/\texemplo",
    "https://goiasfa.vercel.app.example.com/admin",
  ];
  for (const ataque of ataques) {
    assert.equal(destinoAposLogin(ataque, PADRAO), PADRAO, `deveria recusar: ${JSON.stringify(ataque)}`);
  }
});

test("sem from, ou voltando pro próprio login, usa o padrão", () => {
  assert.equal(destinoAposLogin(null, PADRAO), PADRAO);
  assert.equal(destinoAposLogin("", PADRAO), PADRAO);
  assert.equal(destinoAposLogin("/admin/login", PADRAO), PADRAO);
});
