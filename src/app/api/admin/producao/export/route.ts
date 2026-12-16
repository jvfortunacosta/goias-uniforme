import { NextResponse } from "next/server";
import { celulaCsv } from "@/lib/csv";
import { carregarItensProducao, numeroPedido, ordemTamanho } from "@/lib/producao";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

// Uma linha por peça de pedido pago, pronta pra mandar pra confecção.
export async function GET() {
  const negado = await barrarApi("producao");
  if (negado) return negado;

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
      i.nomePersonalizado?.toUpperCase() ?? "",
      i.numeroPersonalizado ?? "",
      numeroPedido(i.pedido.numero),
      i.pedido.clienteNome,
      i.alertas.join(", "),
    ]),
  ];

  const conteudo = "﻿" + linhas.map((l) => l.map(celulaCsv).join(";")).join("\n");
  return new NextResponse(conteudo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="producao-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
