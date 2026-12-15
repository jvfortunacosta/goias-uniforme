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

test("SEC-15: e-mail inexistente recebe a mensagem única e leva o tempo do bcrypt", { skip: pular }, async () => {
  const { MENSAGEM_LOGIN_FALHOU } = await import("@/lib/loginSeguro");
  const inicio = performance.now();
  const res = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `ninguem-${Date.now()}@exemplo.invalid`, senha: "qualquer-coisa" }),
  });
  const duracao = performance.now() - inicio;
  assert.equal(res.status, 401);
  assert.equal((await res.json()).error, MENSAGEM_LOGIN_FALHOU);
  // bcrypt com custo 10 leva dezenas de ms; antes, e-mail inexistente respondia na hora.
  assert.ok(duracao > 25, `resposta rápida demais (${duracao.toFixed(0)} ms)`);
});

test("SEC-16: API recusa senha curta ao criar e ao trocar (antes de gravar)", { skip: pular }, async () => {
  const token = await tokenTemporario([], true);
  const headers = { "Content-Type": "application/json", cookie: `admin_session=${token}` };
  const criar = await fetch(`${BASE}/api/admin/usuarios`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email: "teste@exemplo.invalid", nome: "Teste", senha: "curta123", isMaster: false, permissoes: ["seletiva"] }),
  });
  assert.equal(criar.status, 400);
  const trocar = await fetch(`${BASE}/api/admin/usuarios/id-que-nao-existe`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ email: "teste@exemplo.invalid", nome: "Teste", senha: "curta123", isMaster: false, permissoes: ["seletiva"] }),
  });
  assert.equal(trocar.status, 400);
});

test("SEC-14 / INF-03: cabeçalhos de segurança e admin fora dos buscadores", { skip: pular }, async () => {
  const home = await fetch(`${BASE}/`);
  assert.equal(home.headers.get("x-powered-by"), null, "não deve anunciar Next.js");
  const csp = home.headers.get("content-security-policy-report-only") ?? "";
  for (const diretiva of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'"]) {
    assert.ok(csp.includes(diretiva), `CSP sem ${diretiva}`);
  }
  assert.equal(home.headers.get("x-frame-options"), "DENY");
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.equal(home.headers.get("x-robots-tag"), null, "o site público continua indexável");

  const login = await fetch(`${BASE}/admin/login`);
  assert.equal(login.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.match(await login.text(), /<meta name="robots" content="noindex, nofollow"/);

  const api = await fetch(`${BASE}/api/admin/pedidos/export`, { redirect: "manual" });
  assert.equal(api.headers.get("x-robots-tag"), "noindex, nofollow");
});

test("SEC-13: upload recusa conta sem Produtos/Notícias e arquivo que não é imagem", { skip: pular }, async () => {
  const falso = () => {
    const form = new FormData();
    // HTML com tipo de imagem informado pelo "navegador": deve ser recusado pelos bytes.
    form.append("file", new Blob(["<html><script>alert(1)</script></html>"], { type: "image/png" }), "foto.png");
    return form;
  };
  const restrito = await tokenTemporario(["seletiva"]);
  const semPermissao = await fetch(`${BASE}/api/admin/upload`, { method: "POST", headers: { cookie: `admin_session=${restrito}` }, body: falso() });
  assert.equal(semPermissao.status, 403);

  const produtos = await tokenTemporario(["produtos"]);
  const arquivoFalso = await fetch(`${BASE}/api/admin/upload`, { method: "POST", headers: { cookie: `admin_session=${produtos}` }, body: falso() });
  // 400 quando o R2 está configurado (local); 503 se não estiver. Nos dois casos nada é enviado.
  assert.ok([400, 503].includes(arquivoFalso.status), `status ${arquivoFalso.status}`);
});

test("Início do painel: sem login vai direto pra entrada, e conta restrita entra", { skip: pular }, async () => {
  const semLogin = await fetch(`${BASE}/admin`, { redirect: "manual" });
  assert.equal(semLogin.status, 307);
  assert.match(semLogin.headers.get("location") ?? "", /\/admin\/login/);
  const restrito = await tokenTemporario(["seletiva"]);
  const comLogin = await fetch(`${BASE}/admin`, { redirect: "manual", headers: { cookie: `admin_session=${restrito}` } });
  assert.equal(comLogin.status, 200);
});
