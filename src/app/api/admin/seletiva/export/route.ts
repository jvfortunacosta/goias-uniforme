import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { celulaCsv } from "@/lib/csv";
import { formatCents, formatDataHora } from "@/lib/format";
import { SEM_PAGAMENTO_BRUTO } from "@/lib/seletivaAtletas";
import { edicaoPorId, filtroDaEdicao } from "@/lib/seletivaEvento";
import { barrarApi } from "@/lib/sessao";

const STATUS_VALIDOS = ["pendente", "pago", "recusado", "estornado"];

export async function GET(req: NextRequest) {
  const negado = await barrarApi("seletiva");
  if (negado) return negado;

  const status = req.nextUrl.searchParams.get("status");
  const filtro = status && STATUS_VALIDOS.includes(status) ? status : undefined;
  const edicao = edicaoPorId(req.nextUrl.searchParams.get("edicao"));

  const inscricoes = await prisma.inscricaoSeletiva.findMany({
    where: { excluidoEm: null, ...filtroDaEdicao(edicao), ...(filtro ? { statusPagamento: filtro } : {}) },
    orderBy: { criadoEm: "desc" },
    omit: SEM_PAGAMENTO_BRUTO,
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

  const linhas: string[] = [cabecalho.map(celulaCsv).join(";")];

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
        .map(celulaCsv)
        .join(";")
    );
  }

  const csv = "﻿" + linhas.join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="seletiva-goiasfa-${edicao.id}-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}
