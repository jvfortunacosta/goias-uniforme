import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { respostaComSessao } from "@/lib/cookieAtleta";
import { LIMITES, limitePorIp } from "@/lib/limites";
import { entrarComSenha, limparEmail } from "@/lib/sessaoAtleta";

const schema = z.object({ email: z.string().min(1).max(254), senha: z.string().min(1).max(200) });

export async function POST(req: NextRequest) {
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: "Digite o e-mail e a senha." }, { status: 400 });
  if (!(await limitePorIp(LIMITES.entrarAtletaPorIp, req))) {
    return NextResponse.json({ error: "Muitas tentativas. Espere uma hora e tente de novo." }, { status: 429 });
  }
  const token = await entrarComSenha(limparEmail(dados.data.email), dados.data.senha);
  // Mesma resposta para e-mail que não existe, senha errada e acesso bloqueado.
  if (!token) return NextResponse.json({ error: "E-mail ou senha não conferem." }, { status: 401 });
  return respostaComSessao(token);
}
