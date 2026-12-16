import { test } from "node:test";
import assert from "node:assert/strict";
import { decidirPagamento } from "@/lib/situacaoPagamento";
import { agruparPedidos, rotuloEtapa, type PedidoComItens } from "@/lib/pedidosAgrupados";
import { agruparPorAtleta } from "@/lib/seletivaAtletas";

const registro = (situacao: string, pagamentoId: string | null = null, status?: string) => ({
  situacao,
  pagamentoId,
  raw: status ? { status } : null,
});
const decidir = (atual: ReturnType<typeof registro>, id: string, status: string) =>
  decidirPagamento(atual, { id, status }, "processando");

test("devolução e contestação tiram o pedido de pago", () => {
  for (const status of ["refunded", "charged_back"]) {
    assert.deepEqual(decidir(registro("pago", "1", "approved"), "1", status), { gravar: true, situacao: "estornado" });
  }
  // Pago antigo, sem o pagamento guardado: vale a devolução.
  assert.deepEqual(decidir(registro("pago"), "1", "refunded"), { gravar: true, situacao: "estornado" });
});

test("outra tentativa nunca mexe no que já foi pago", () => {
  const pago = registro("pago", "1", "approved");
  for (const status of ["rejected", "cancelled", "pending", "in_process", "refunded", "charged_back"]) {
    assert.equal(decidir(pago, "2", status).gravar, false, status);
  }
  assert.deepEqual(decidir(pago, "2", "approved"), { gravar: false, motivo: "pago_em_dobro" });
});

test("aviso repetido do mesmo pagamento continua pago", () => {
  assert.deepEqual(decidir(registro("pago", "1", "approved"), "1", "approved"), { gravar: true, situacao: "pago" });
});

test("depois do estorno: volta a pago se a contestação cair ou se a pessoa pagar de novo", () => {
  const estornado = registro("estornado", "1", "charged_back");
  assert.deepEqual(decidir(estornado, "1", "approved"), { gravar: true, situacao: "pago" });
  assert.deepEqual(decidir(estornado, "2", "approved"), { gravar: true, situacao: "pago" });
  assert.equal(decidir(estornado, "2", "rejected").gravar, false);
  assert.equal(decidir(estornado, "1", "cancelled").gravar, false);
});

test("antes de pagar, segue o que o Mercado Pago disser", () => {
  const novo = registro("aguardando_pagamento");
  assert.deepEqual(decidir(novo, "1", "approved"), { gravar: true, situacao: "pago" });
  assert.deepEqual(decidir(novo, "1", "rejected"), { gravar: true, situacao: "recusado" });
  assert.deepEqual(decidir(novo, "1", "in_process"), { gravar: true, situacao: "processando" });
  assert.deepEqual(decidir(novo, "1", "cancelled"), { gravar: true, situacao: "aguardando_pagamento" });
});

const pedido = (id: string, statusPedido: string, dia: number) =>
  ({
    id, numero: dia, statusPedido, clienteCpf: "52998224725", clienteNome: "Cliente", statusOperacional: null,
    dataCriacao: new Date(Date.UTC(2026, 11, dia)), dataPagamento: null, statusOperacionalEm: null, arquivadoEm: null,
    itens: [{ produtoId: 1, tamanho: "M", cor: "Verde", nomePersonalizado: null, numeroPersonalizado: null }],
  }) as unknown as PedidoComItens;

test("painel: estornado sai da produção e não some atrás de uma compra nova", () => {
  const [so] = agruparPedidos([pedido("a", "estornado", 1), pedido("b", "aguardando_pagamento", 2)]);
  assert.equal(so.status, "estornado");
  assert.equal(so.etapa, "cancelado");
  assert.equal(so.principal.id, "a");
  assert.equal(rotuloEtapa(so), "Estornado");

  const duas = agruparPedidos([pedido("a", "estornado", 1), pedido("b", "pago", 2)]);
  assert.deepEqual(duas.map((c) => c.status).sort(), ["estornado", "pago"]);
});

test("painel: inscrito estornado não conta como confirmado nem como devendo", () => {
  const inscricao = (id: string, statusPagamento: string, dia: number) =>
    ({
      id, statusPagamento, nomeCompleto: "Atleta Teste", dataNascimento: new Date("2000-01-01"), email: "a@exemplo.invalid",
      telefone: "62999990000", alturaCm: 180, pesoKg: 80, criadoEm: new Date(Date.UTC(2026, 11, dia)), dataPagamento: null, excluidoEm: null,
    }) as unknown as Parameters<typeof agruparPorAtleta>[0][number];
  const [atleta] = agruparPorAtleta([inscricao("a", "pendente", 1), inscricao("b", "estornado", 2), inscricao("c", "recusado", 3)]);
  assert.equal(atleta.status, "estornado");
  assert.equal(atleta.principal.id, "b");
});

test("painel: o registro do Mercado Pago nunca vai pro navegador", () => {
  const mercadopagoRaw = { payer: { email: "SEGREDO" } };
  const compras = agruparPedidos(
    [pedido("a", "pago", 1), pedido("b", "recusado", 1)].map((p) => ({
      ...p, mercadopagoRaw, qrCodePix: "SEGREDO", qrCodePixBase64: "SEGREDO",
    }))
  );
  const atletas = agruparPorAtleta([
    {
      id: "a", statusPagamento: "pago", nomeCompleto: "Atleta Teste", dataNascimento: new Date("2000-01-01"), email: "a@exemplo.invalid",
      telefone: "62999990000", alturaCm: 180, pesoKg: 80, criadoEm: new Date(), dataPagamento: null, excluidoEm: null, mercadopagoRaw,
    } as unknown as Parameters<typeof agruparPorAtleta>[0][number],
  ]);
  assert.equal(compras[0].tentativas.length, 2);
  assert.equal(atletas.length, 1);
  assert.doesNotMatch(JSON.stringify({ compras, atletas }), /SEGREDO|mercadopagoRaw/);
});
