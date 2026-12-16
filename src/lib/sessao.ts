import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { podeAcessarSegmento, primeiraSecaoPermitida } from "./adminAcesso";
import {
  ADMIN_COOKIE,
  DURACAO_SESSAO_SEGUNDOS,
  signAdminToken,
  verifyAdminToken,
  type AdminSession,
} from "./auth";
import { prisma } from "./prisma";

type Conta = { id: string; email: string; nome: string; isMaster: boolean; permissoes: string[] };

/** Registra o login e devolve o valor do cookie. */
export async function abrirSessao(conta: Conta): Promise<string> {
  const agora = new Date();
  const sid = crypto.randomUUID();
  await prisma.sessaoAdmin.deleteMany({ where: { usuarioId: conta.id, expiraEm: { lt: agora } } });
  await prisma.sessaoAdmin.create({
    data: {
      id: sid,
      usuarioId: conta.id,
      expiraEm: new Date(agora.getTime() + DURACAO_SESSAO_SEGUNDOS * 1000),
    },
  });
  return signAdminToken({
    sub: conta.id,
    sid,
    email: conta.email,
    nome: conta.nome,
    isMaster: conta.isMaster,
    permissoes: conta.permissoes,
  });
}

/** Encerra a sessão deste navegador. */
export async function encerrarSessaoAtual() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  const dados = token ? await verifyAdminToken(token) : null;
  if (dados) await prisma.sessaoAdmin.deleteMany({ where: { id: dados.sid } });
}

/**
 * Quem está usando o painel agora. Confere no banco a cada pedido: a sessão
 * precisa existir, e nome, acesso e seções vêm da conta como ela está hoje,
 * não de quando a pessoa entrou.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  const dados = token ? await verifyAdminToken(token) : null;
  if (!dados) return null;

  const sessao = await prisma.sessaoAdmin.findUnique({
    where: { id: dados.sid },
    select: {
      expiraEm: true,
      usuario: { select: { id: true, email: true, nome: true, isMaster: true, permissoes: true } },
    },
  });
  if (!sessao || sessao.expiraEm <= new Date() || sessao.usuario.id !== dados.sub) return null;

  const { id, ...conta } = sessao.usuario;
  return { sub: id, sid: dados.sid, ...conta };
});

/**
 * Primeira linha de toda API do painel. Devolve a recusa, ou null pra seguir.
 * O segmento é o que vem depois de /api/admin/ no endereço.
 */
export async function barrarApi(segmento: string): Promise<NextResponse | null> {
  const sessao = await getAdminSession();
  if (!sessao) {
    return NextResponse.json({ error: "Sua sessão terminou. Entre de novo no painel." }, { status: 401 });
  }
  if (!podeAcessarSegmento(segmento, sessao.isMaster, sessao.permissoes)) {
    return NextResponse.json({ error: "Você não tem acesso a essa seção." }, { status: 403 });
  }
  return null;
}

/** Primeira linha de toda página do painel. O segmento é o que vem depois de /admin/. */
export async function exigirPagina(segmento: string): Promise<AdminSession> {
  const sessao = await getAdminSession();
  if (!sessao) redirect("/admin/login");
  if (!podeAcessarSegmento(segmento, sessao.isMaster, sessao.permissoes)) {
    redirect(primeiraSecaoPermitida(sessao.isMaster, sessao.permissoes));
  }
  return sessao;
}
