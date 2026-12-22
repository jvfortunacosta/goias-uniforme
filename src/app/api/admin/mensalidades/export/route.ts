import { NextRequest, NextResponse } from "next/server";
import { celulaCsv } from "@/lib/csv";
import { formatCents } from "@/lib/format";
import { competenciaDoDia, competenciaValida, diaCompleto, hojeEmBrasilia, rotuloForma } from "@/lib/mensalidades";
import { carregarMes } from "@/lib/mensalidadesPainel";
import { barrarApi } from "@/lib/sessao";

const SITUACAO = { paga: "Paga", isenta: "Isenta", acordo: "Em acordo", atrasada: "Atrasada", a_vencer: "A vencer" };

export async function GET(req: NextRequest) {
  const negado = await barrarApi("mensalidades");
  if (negado) return negado;

  const hoje = hojeEmBrasilia();
  const pedido = req.nextUrl.searchParams.get("mes");
  const mes = competenciaValida(pedido) ? pedido : competenciaDoDia(hoje);
  const linhas = await carregarMes(mes, hoje);

  const tabela = [
    ["Atleta", "Categoria", "Situação no mês", "Valor do mês", "Pago em", "Forma", "Meses atrasados", "Total em aberto"],
    ...linhas.map((l) => [
      l.nome,
      l.plano,
      l.situacao ? SITUACAO[l.situacao] : "Sem mensalidade no mês",
      l.situacao ? formatCents(l.valorCents) : "",
      l.pagoEm ? diaCompleto(l.pagoEm) : "",
      rotuloForma(l.formaPagamento) ?? "",
      String(l.mesesAtrasados),
      formatCents(l.devidoCents),
    ]),
  ];
  return new NextResponse("﻿" + tabela.map((l) => l.map(celulaCsv).join(";")).join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mensalidades-goiasfa-${mes}.csv"`,
    },
  });
}
