import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LIMITES, limitePorIp } from "@/lib/limites";
import { COOKIE_ATLETA, DURACAO_ATLETA_SEGUNDOS, entrarComCodigo, limparEmail } from "@/lib/sessaoAtleta";

const schema = z.object({ email: z.string().max(254), codigo: z.string().regex(/^\d{6}$/) });

export async function POST(req: NextRequest) {
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: "Digite os 6 números do código." }, { status: 400 });
  if (!(await limitePorIp(LIMITES.entrarAtletaPorIp, req))) {
    return NextResponse.json({ error: "Muitas tentativas. Espere uma hora e tente de novo." }, { status: 429 });
  }
  const token = await entrarComCodigo(limparEmail(dados.data.email), dados.data.codigo);
  if (!token) {
    return NextResponse.json({ error: "Código errado ou vencido. Confira ou peça outro." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_ATLETA, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_ATLETA_SEGUNDOS,
  });
  return res;
}
