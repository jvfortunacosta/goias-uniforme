import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { atualizarValor, desfazerPagamento, isentar, voltarACobrar } from "@/lib/cobranca";
import { mesEAno } from "@/lib/mensalidades";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

const ACOES = {
  isentar: { faz: isentar, log: "Isentou" },
  voltar_a_cobrar: { faz: voltarACobrar, log: "Voltou a cobrar" },
  atualizar_valor: { faz: atualizarValor, log: "Atualizou o valor de" },
  desfazer_pagamento: { faz: desfazerPagamento, log: "Desfez o pagamento de" },
} as const;

const schema = z.object({ acao: z.enum(["isentar", "voltar_a_cobrar", "atualizar_valor", "desfazer_pagamento"]) });

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("mensalidades");
  if (negado) return negado;

  const { id } = await params;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Dados inválidos.");
  const { faz, log } = ACOES[dados.data.acao];
  return comErrosTratados(async () => {
    const m = await faz(id, await nomeDeQuemFez());
    await registrarAcao(`mensalidade.${dados.data.acao}`, `${log} ${mesEAno(m.competencia)} de ${m.atleta.nome}`);
    return NextResponse.json({ ok: true });
  });
}
