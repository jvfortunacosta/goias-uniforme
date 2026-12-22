import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ErroAsaas } from "@/lib/asaas";
import { ErroCobranca } from "@/lib/cobranca";
import { desligarDebito, iniciarDebito } from "@/lib/debitoAutomatico";
import { dentroDoLimite, LIMITES } from "@/lib/limites";
import { getAcessos } from "@/lib/sessaoAtleta";

export const maxDuration = 60;

const schema = z.object({ atletaId: z.string().min(1).max(40) });
const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

/** Só quem paga (o atleta adulto ou o responsável) liga e desliga o débito. */
async function atletaPermitido(req: NextRequest): Promise<string | NextResponse> {
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Dados inválidos.", 400);
  const acessos = await getAcessos();
  if (acessos.length === 0) return erro("Sua sessão terminou. Entre de novo.", 401);
  // Atleta de outra pessoa responde como inexistente.
  const acesso = acessos.find((a) => a.financeiro && a.atleta.id === dados.data.atletaId);
  if (!acesso) return erro("Atleta não encontrado.", 404);
  return acesso.atleta.id;
}

function falha(e: unknown, acao: string) {
  if (e instanceof ErroCobranca) return erro(e.message, 409);
  // O motivo do Asaas pode citar dados internos: fica no registro, não na tela.
  console.error(`Erro ao ${acao} o débito automático:`, e instanceof ErroAsaas || e instanceof Error ? e.message : e);
  return erro("Não deu para concluir agora. Tente de novo ou fale com a equipe.", 502);
}

/** Abre o Checkout do Asaas pra cadastrar o cartão. */
export async function POST(req: NextRequest) {
  const atletaId = await atletaPermitido(req);
  if (typeof atletaId !== "string") return atletaId;
  if (!(await dentroDoLimite(LIMITES.debitoPorAtleta, atletaId))) {
    return erro("Muitas tentativas. Espere um pouco e tente de novo.", 429);
  }
  try {
    return NextResponse.json({ link: await iniciarDebito(atletaId, req.nextUrl.origin) });
  } catch (e) {
    return falha(e, "ligar");
  }
}

export async function DELETE(req: NextRequest) {
  const atletaId = await atletaPermitido(req);
  if (typeof atletaId !== "string") return atletaId;
  try {
    await desligarDebito(atletaId, null, " pela área do atleta");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return falha(e, "desligar");
  }
}
