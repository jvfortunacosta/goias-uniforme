import { test } from "node:test";
import assert from "node:assert/strict";
import { celulaCsv } from "@/lib/csv";

// SEC-10: nada que venha de formulário público pode virar fórmula na planilha.
test("neutraliza valores que começam como fórmula", () => {
  for (const ataque of ["=HYPERLINK(\"http://x\",\"clique\")", "+1+1", "-2+3", "@SUM(A1)", "\t=1", "\r=1"]) {
    const celula = celulaCsv(ataque);
    const conteudo = celula.startsWith('"') ? celula.slice(1, -1).replace(/""/g, '"') : celula;
    assert.ok(conteudo.startsWith("'"), `deveria começar com apóstrofo: ${JSON.stringify(ataque)} -> ${celula}`);
  }
});

test("escapa separador, aspas e quebra de linha", () => {
  assert.equal(celulaCsv("Goiânia; GO"), '"Goiânia; GO"');
  assert.equal(celulaCsv('Nome "apelido"'), '"Nome ""apelido"""');
  assert.equal(celulaCsv("linha1\nlinha2"), '"linha1\nlinha2"');
  assert.equal(celulaCsv("a,b"), '"a,b"');
});

test("valores comuns saem iguais", () => {
  assert.equal(celulaCsv("Maria Silva"), "Maria Silva");
  assert.equal(celulaCsv(175), "175");
  assert.equal(celulaCsv(null), "");
  assert.equal(celulaCsv("23/10/2026"), "23/10/2026");
});
