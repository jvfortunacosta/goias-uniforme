import { test } from "node:test";
import assert from "node:assert/strict";
import { EDICOES_SELETIVA, diaCurto, diasAte } from "../../src/lib/seletivaEvento";

test("contagem da seletiva conta dias corridos, inclusive na virada do ano", () => {
  assert.equal(diasAte("2027-02-14", "2026-12-17"), 59);
  assert.equal(diasAte("2027-02-14", "2027-02-13"), 1);
  assert.equal(diasAte("2027-02-14", "2027-02-14"), 0);
  assert.equal(diasAte("2027-02-14", "2027-02-15"), -1);
});

test("dia de cada edição bate com a data escrita por extenso", () => {
  for (const e of EDICOES_SELETIVA) {
    const [ano, mes, dia] = e.dia.split("-");
    assert.ok(e.data.startsWith(`${dia}/${mes}/${ano}`), `${e.id}: ${e.dia} x ${e.data}`);
    assert.equal(diaCurto(e.dia), `${dia}/${mes}`);
  }
});
