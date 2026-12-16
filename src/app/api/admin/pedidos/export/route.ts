import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { celulaCsv } from "@/lib/csv";
import { formatCents, formatDataHora } from "@/lib/format";
import {
  numeroPedido,
  ROTULO_OPERACIONAL,
  rotuloPagamento,
  SEM_PAGAMENTO_BRUTO,
  type StatusOperacional,
} from "@/lib/pedidosAgrupados";
import { barrarApi } from "@/lib/sessao";

const STATUS_VALIDOS = [
  "aguardando_pagamento",
  "aguardando_pix",
  "processando",
  "pago",
  "recusado",
  "estornado",
];

export async function GET(req: NextRequest) {
  const negado = await barrarApi("pedidos");
  if (negado) return negado;

  const status = req.nextUrl.searchParams.get("status");
  const filtro = status && STATUS_VALIDOS.includes(status) ? status : undefined;

  // Pedidos arquivados (testes, descartados) ficam fora do CSV.
  const pedidos = await prisma.pedido.findMany({
    where: { arquivadoEm: null, ...(filtro ? { statusPedido: filtro } : {}) },
    orderBy: { numero: "desc" },
    include: { itens: true },
    omit: SEM_PAGAMENTO_BRUTO,
  });

  const cabecalho = [
    "Número",
    "Pedido",
    "Data",
    "Status",
    "Andamento",
    "Cliente",
    "CPF",
    "E-mail",
    "Telefone",
    "Endereço",
    "Produto",
    "Tamanho",
    "Cor",
    "Nome personalizado",
    "Número personalizado",
    "Preço unitário",
    "Pagamento",
    "Parcelas",
    "Envio",
    "Rastreio",
    "Frete",
    "Total do pedido",
  ];

  const linhas: string[] = [cabecalho.map(celulaCsv).join(";")];

  for (const pedido of pedidos) {
    const endereco = [
      pedido.enderecoLogradouro,
      pedido.enderecoNumero,
      pedido.enderecoComplemento,
      pedido.enderecoBairro,
      pedido.enderecoCidade,
      pedido.enderecoEstado,
      pedido.enderecoCep,
    ]
      .filter(Boolean)
      .join(", ");

    for (const item of pedido.itens) {
      linhas.push(
        [
          numeroPedido(pedido.numero),
          pedido.id,
          formatDataHora(pedido.dataCriacao),
          pedido.statusPedido,
          pedido.statusOperacional
            ? (ROTULO_OPERACIONAL[pedido.statusOperacional as StatusOperacional] ?? pedido.statusOperacional)
            : pedido.statusPedido === "pago"
              ? "A produzir"
              : "",
          pedido.clienteNome,
          pedido.clienteCpf,
          pedido.clienteEmail,
          pedido.clienteTelefone,
          endereco,
          item.nomeProduto,
          item.tamanho ?? "",
          item.cor ?? "",
          item.nomePersonalizado?.toUpperCase() ?? "",
          item.numeroPersonalizado ?? "",
          formatCents(item.precoUnitarioCents),
          rotuloPagamento(pedido),
          String(pedido.parcelas),
          pedido.freteServico ?? "",
          pedido.codigoRastreio ?? "",
          formatCents(pedido.freteCents),
          formatCents(pedido.valorTotalCents),
        ]
          .map(celulaCsv)
          .join(";")
      );
    }
  }

  const csv = "﻿" + linhas.join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pedidos-goiasfa-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}
