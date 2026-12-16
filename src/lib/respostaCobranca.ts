import { NextResponse } from "next/server";
import { ErroAsaas } from "./asaas";
import { ErroCobranca } from "./cobranca";
import { getAdminSession } from "./sessao";

export const erro = (mensagem: string, status = 400, extra: object = {}) =>
  NextResponse.json({ error: mensagem, ...extra }, { status });

/** Roda a ação e transforma os erros conhecidos em mensagem pra equipe. */
export async function comErrosTratados(acao: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await acao();
  } catch (e) {
    if (e instanceof ErroCobranca) return erro(e.message, 409);
    if (e instanceof ErroAsaas) return erro(e.message, 502);
    console.error("Erro nas mensalidades:", e instanceof Error ? e.message : e);
    return erro("Não foi possível concluir. Tente novamente.", 500);
  }
}

export async function nomeDeQuemFez() {
  return (await getAdminSession())?.nome ?? "Equipe";
}
