import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { senhaAtletaSchema } from "@/lib/conviteSchema";
import { respostaComSessao } from "@/lib/cookieAtleta";
import { LIMITES, limitePorIp } from "@/lib/limites";
import { limparEmail, trocarSenhaComCodigo, trocarSenhaComLink } from "@/lib/sessaoAtleta";

const schema = z.union([
  z.object({ token: z.string().min(1).max(100), senha: senhaAtletaSchema }),
  z.object({ email: z.string().min(1).max(254), codigo: z.string().regex(/^\d{6}$/), senha: senhaAtletaSchema }),
]);

/** Cria ou troca a senha, com o link da equipe ou com o código do e-mail. */
export async function POST(req: NextRequest) {
  const corpo = await req.json().catch(() => null);
  const senha = senhaAtletaSchema.safeParse(corpo?.senha);
  if (!senha.success) return NextResponse.json({ error: senha.error.issues[0].message }, { status: 400 });
  const dados = schema.safeParse(corpo);
  if (!dados.success) return NextResponse.json({ error: "Digite os 6 números do código." }, { status: 400 });
  if (!(await limitePorIp(LIMITES.entrarAtletaPorIp, req))) {
    return NextResponse.json({ error: "Muitas tentativas. Espere uma hora e tente de novo." }, { status: 429 });
  }
  const d = dados.data;
  const sessao =
    "token" in d
      ? await trocarSenhaComLink(d.token, d.senha)
      : await trocarSenhaComCodigo(limparEmail(d.email), d.codigo, d.senha);
  if (sessao) return respostaComSessao(sessao);
  const error =
    "token" in d ? "Este link já foi usado ou venceu. Peça outro para a equipe." : "Código errado ou vencido. Confira ou peça outro.";
  return NextResponse.json({ error }, { status: 401 });
}
