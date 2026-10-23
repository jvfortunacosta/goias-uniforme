import { test } from "node:test";
import assert from "node:assert/strict";
import { SignJWT } from "jose";

// Testes contra um servidor rodando (local). Só rodam com SEGURANCA_BASE_URL,
// por exemplo: SEGURANCA_BASE_URL=http://localhost:3000 npm run test:seguranca
// Nenhum deles grava no banco: usam tokens temporários de contas que não
// existem e e-mails inexistentes.
const BASE = process.env.SEGURANCA_BASE_URL;
const pular = !BASE || !process.env.JWT_SECRET;

async function tokenTemporario(permissoes: string[], isMaster = false) {
  return new SignJWT({ email: "teste@exemplo.invalid", nome: "Teste", isMaster, permissoes })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("teste-sem-registro")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(new TextEncoder().encode(process.env.JWT_SECRET));
}

test("SEC-05: conta restrita consegue sair e o cookie é apagado", { skip: pular }, async () => {
  const token = await tokenTemporario(["seletiva"]);
  const res = await fetch(`${BASE}/api/admin/logout`, {
    method: "POST",
    headers: { cookie: `admin_session=${token}` },
  });
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie") ?? "";
  assert.match(cookie, /admin_session=;/);
  assert.match(cookie, /Max-Age=0/i);
  assert.match(cookie, /Path=\//i);
  assert.match(cookie, /HttpOnly/i);
});

test("SEC-05: logout sem sessão continua bloqueado", { skip: pular }, async () => {
  const res = await fetch(`${BASE}/api/admin/logout`, { method: "POST" });
  assert.equal(res.status, 401);
});
