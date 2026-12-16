import { test } from "node:test";
import assert from "node:assert/strict";
import { temporadasDaAgenda } from "@/lib/temporadas";

test("agenda: a temporada seguinte entra em outubro, sem mexer no código", () => {
  assert.deepEqual(temporadasDaAgenda("2026-09-30"), ["2026", "2025"]);
  assert.deepEqual(temporadasDaAgenda("2026-10-01"), ["2027", "2026", "2025"]);
  assert.deepEqual(temporadasDaAgenda("2026-12-31"), ["2027", "2026", "2025"]);
  assert.deepEqual(temporadasDaAgenda("2027-01-01"), ["2027", "2026", "2025"]);
  assert.equal(temporadasDaAgenda("2027-12-01")[0], "2028");
});

test("agenda: temporada que já tem jogo nunca some da lista", () => {
  assert.deepEqual(temporadasDaAgenda("2026-05-01", ["2027", "2026", "2026"]), ["2027", "2026", "2025"]);
});
