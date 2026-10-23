import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatCents, formatDataHora } from "@/lib/format";

const STATUS_VALIDOS = ["pendente", "pago", "recusado"];

function csvEscape(value: string): string {
  if (/[",\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status");
  const filtro = status && STATUS_VALIDOS.includes(status) ? status : undefined;

  const inscricoes = await prisma.inscricaoSeletiva.findMany({
    where: { excluidoEm: null, ...(filtro ? { statusPagamento: filtro } : {}) },
    orderBy: { criadoEm: "desc" },
  });

  const cabecalho = [
    "Nome completo",
    "Data de nascimento",
    "Altura (cm)",
    "Peso (kg)",
    "Cidade",
    "E-mail",
    "Telefone",
    "Já conhece futebol americano/flag",
    "Pratica esporte",
    "Qual esporte",
    "Há quanto tempo",
    "Indicado por atleta",
    "Nome da indicação",
    "Inscrito em",
    "Status do pagamento",
    "Valor",
  ];

  const linhas: string[] = [cabecalho.join(";")];

  for (const i of inscricoes) {
    linhas.push(
      [
        i.nomeCompleto,
        i.dataNascimento.toLocaleDateString("pt-BR", { timeZone: "UTC" }),
        String(i.alturaCm),
        String(i.pesoKg),
        i.cidade,
        i.email,
        i.telefone,
        i.conheceFutebolAmericano ? "Sim" : "Não",
        i.praticaEsporte ? "Sim" : "Não",
        i.qualEsporte ?? "",
        i.tempoPratica ?? "",
        i.indicadoPorAtleta ? "Sim" : "Não",
        i.nomeIndicacao ?? "",
        formatDataHora(i.criadoEm),
        i.statusPagamento,
        formatCents(i.valorCents),
      ]
        .map((v) => csvEscape(String(v)))
        .join(";")
    );
  }

  const csv = "﻿" + linhas.join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="seletiva-goiasfa-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}
