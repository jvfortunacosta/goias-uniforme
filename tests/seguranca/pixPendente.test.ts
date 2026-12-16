import { test } from "node:test";
import assert from "node:assert/strict";
import { pixParaPagar } from "@/lib/pixPendente";

const AGORA = Date.parse("2026-12-16T12:00:00.000-03:00");
const pagamento = (mudar: object = {}, dados: object = { qr_code: "000201PIX", qr_code_base64: "aW1n" }) => ({
  payment_method_id: "pix",
  status: "pending",
  date_of_expiration: "2026-12-16T12:30:00.000-03:00",
  point_of_interaction: { transaction_data: dados },
  ...mudar,
});

test("Pix esperando e dentro da validade mostra código e imagem", () => {
  assert.deepEqual(pixParaPagar(pagamento(), AGORA), { codigo: "000201PIX", imagemBase64: "aW1n" });
  assert.deepEqual(pixParaPagar(pagamento({ date_of_expiration: null }), AGORA)?.codigo, "000201PIX");
  assert.deepEqual(pixParaPagar(pagamento({}, { qr_code: "000201PIX" }), AGORA), { codigo: "000201PIX", imagemBase64: null });
});

test("Pix vencido, cancelado ou já pago nunca mostra o código", () => {
  assert.equal(pixParaPagar(pagamento({ date_of_expiration: "2026-12-16T12:00:00.000-03:00" }), AGORA), null);
  // O fuso faz parte da data: 11h30 de Manaus é 12h30 em Brasília.
  assert.ok(pixParaPagar(pagamento({ date_of_expiration: "2026-12-16T11:30:00.000-04:00" }), AGORA));
  for (const status of ["cancelled", "approved", "rejected", "refunded"]) {
    assert.equal(pixParaPagar(pagamento({ status }), AGORA), null, status);
  }
});

test("pagamento sem código, de cartão ou vazio não quebra", () => {
  for (const raw of [null, undefined, "texto", [], {}, pagamento({}, {}), pagamento({ point_of_interaction: null }), pagamento({ payment_method_id: "visa" })]) {
    assert.equal(pixParaPagar(raw, AGORA), null);
  }
});
