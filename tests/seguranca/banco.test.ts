import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// No Supabase, tabela nova nasce aberta pra quem tem a chave pública. Toda
// migração que cria tabela precisa fechar o acesso também.
test("SEC-01: toda tabela criada nas migrações tem o acesso público fechado", () => {
  const pasta = "prisma/migrations";
  const sql = readdirSync(pasta, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => readFileSync(`${pasta}/${d.name}/migration.sql`, "utf8"))
    .join("\n");
  const nomes = (padrao: RegExp) => new Set([...sql.matchAll(padrao)].map((m) => m[1]));
  const criadas = nomes(/CREATE TABLE (?:IF NOT EXISTS )?"(\w+)"/g);
  const apagadas = nomes(/DROP TABLE (?:IF EXISTS )?"(\w+)"/g);
  const fechadas = nomes(/ALTER TABLE "(\w+)" ENABLE ROW LEVEL SECURITY/g);
  assert.ok(criadas.size > 10);
  assert.deepEqual([...criadas].filter((t) => !apagadas.has(t) && !fechadas.has(t)), []);
});
