import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { MENSAGEM_SELETIVA_ENCERRADA, seletivaEstaAberta } from "@/lib/loja";
import { caixaDeEmail, dentroDoLimite, LIMITES, limitePorIp } from "@/lib/limites";
import { EDICAO_ATUAL } from "@/lib/seletivaEvento";
import {
  converterAlturaCm,
  erroAltura,
  erroNascimento,
  erroNome,
  erroPeso,
  erroTelefone,
} from "@/lib/seletivaValidacao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  nomeCompleto: z.string().min(1).max(100),
  dataNascimento: z.string().min(1).max(10),
  alturaCm: z.number().min(1),
  pesoKg: z.number().min(1),
  cidade: z.string().min(1).max(100),
  email: z.string().email().max(254),
  telefone: z.string().min(8).max(25),
  conheceFutebolAmericano: z.boolean(),
  praticaEsporte: z.boolean(),
  qualEsporte: z.string().max(200).nullable().optional(),
  tempoPratica: z.string().max(200).nullable().optional(),
  indicadoPorAtleta: z.boolean(),
  nomeIndicacao: z.string().max(100).nullable().optional(),
});

export async function POST(req: NextRequest) {
  if (!(await seletivaEstaAberta())) {
    return NextResponse.json({ error: MENSAGEM_SELETIVA_ENCERRADA }, { status: 403 });
  }
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", detalhes: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Mesmas regras do formulário (valem só para inscrições novas). A altura
  // em metros (1,75) é convertida pra centímetros antes de validar.
  const erroValidacao =
    erroNome(data.nomeCompleto) ??
    erroNascimento(data.dataNascimento) ??
    erroAltura(data.alturaCm) ??
    erroPeso(data.pesoKg) ??
    erroTelefone(data.telefone);
  if (erroValidacao) {
    return NextResponse.json({ error: erroValidacao }, { status: 400 });
  }
  const alturaCm = converterAlturaCm(data.alturaCm)!;

  const dentro =
    (await limitePorIp(LIMITES.inscricaoPorIp, req)) &&
    (await dentroDoLimite(LIMITES.inscricaoPorEmail, caixaDeEmail(data.email)));
  if (!dentro) {
    return NextResponse.json(
      { error: "Foram feitas muitas inscrições em pouco tempo. Espere uma hora e tente de novo, ou fale com a gente." },
      { status: 429 }
    );
  }

  const inscricao = await prisma.inscricaoSeletiva.create({
    data: {
      nomeCompleto: data.nomeCompleto,
      dataNascimento: new Date(data.dataNascimento),
      alturaCm,
      pesoKg: data.pesoKg,
      cidade: data.cidade,
      email: data.email,
      telefone: data.telefone,
      conheceFutebolAmericano: data.conheceFutebolAmericano,
      praticaEsporte: data.praticaEsporte,
      qualEsporte: data.praticaEsporte ? data.qualEsporte || null : null,
      tempoPratica: data.praticaEsporte ? data.tempoPratica || null : null,
      indicadoPorAtleta: data.indicadoPorAtleta,
      nomeIndicacao: data.indicadoPorAtleta ? data.nomeIndicacao || null : null,
      valorCents: EDICAO_ATUAL.valorCents,
    },
  });

  return NextResponse.json({
    inscricaoId: inscricao.id,
    valorCents: inscricao.valorCents,
  });
}
