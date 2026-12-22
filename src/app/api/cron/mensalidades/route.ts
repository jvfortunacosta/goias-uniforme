import { NextRequest, NextResponse } from "next/server";
import { avisarParcelas } from "@/lib/acordos";
import { rodarRotinaDiaria } from "@/lib/cobranca";
import { segredoConfere } from "@/lib/segredo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Chamada todo dia às 9h (12h UTC) pela Vercel, ver vercel.json. A Vercel manda
// o CRON_SECRET no cabeçalho; sem ele ninguém dispara cobrança por fora.
export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;
  if (!segredoConfere(token, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const mensalidades = await rodarRotinaDiaria();
  const resumo = { ...mensalidades, parcelas: await avisarParcelas(new Date(), 10_000) };
  console.log("Rotina das mensalidades:", JSON.stringify(resumo));
  return NextResponse.json(resumo);
}
