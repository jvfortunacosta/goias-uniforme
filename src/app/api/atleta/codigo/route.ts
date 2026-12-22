import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { caixaDeEmail, dentroDoLimite, LIMITES, limitePorIp } from "@/lib/limites";
import { enviarCodigo, limparEmail } from "@/lib/sessaoAtleta";

const schema = z.object({ email: z.string().trim().max(254).pipe(z.email()) });

export async function POST(req: NextRequest) {
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return NextResponse.json({ error: "Confira o e-mail digitado." }, { status: 400 });
  const email = limparEmail(dados.data.email);
  const dentro =
    (await limitePorIp(LIMITES.codigoPorIp, req)) && (await dentroDoLimite(LIMITES.codigoPorEmail, caixaDeEmail(email)));
  if (!dentro) {
    return NextResponse.json({ error: "Muitos códigos pedidos. Espere uma hora e tente de novo." }, { status: 429 });
  }
  // Depois da resposta, e sempre com a mesma resposta: nem o texto nem o tempo
  // revelam se o e-mail é de alguém do time.
  after(() => enviarCodigo(email).catch((e) => console.error("Erro ao mandar código:", e instanceof Error ? e.message : e)));
  return NextResponse.json({ ok: true });
}
