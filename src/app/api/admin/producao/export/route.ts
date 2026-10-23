import { NextResponse } from "next/server";
import { carregarItensProducao, codigoPedido, ordemTamanho } from "@/lib/producao";

export const dynamic = "force-dynamic";

function csv(valor: string) {
  return /[";\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

// Uma linha por peça de pedido pago, pronta pra mandar pra confecção.
export async function GET() {
  const itens = (await carregarItensProducao()).sort((a, b) =>
    a.nomeProduto === b.nomeProduto
      ? (a.cor ?? "").localeCompare(b.cor ?? "") || ordemTamanho(a.tamanho) - ordemTamanho(b.tamanho)
      : a.nomeProduto.localeCompare(b.nomeProduto)
  );

  const linhas = [
    ["Produto", "Cor", "Tamanho", "Nome", "Número", "Pedido", "Cliente", "Alerta"],
    ...itens.map((i) => [
      i.nomeProduto,
      i.cor ?? "",
      i.tamanho ?? "",
      i.nomePersonalizado ?? "",
      i.numeroPersonalizado ?? "",
      `#${codigoPedido(i.pedido.id)}`,
      i.pedido.clienteNome,
      i.alertas.join(", "),
    ]),
  ];

  const conteudo = "﻿" + linhas.map((l) => l.map(csv).join(";")).join("\n");
  return new NextResponse(conteudo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="producao-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
