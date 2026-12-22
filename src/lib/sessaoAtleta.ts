import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import type { Atleta } from "@prisma/client";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { permissaoDoEmail, type Permissao } from "./acessoAtletaRegras";
import { dadosPagador } from "./cobranca";
import { escapeHtml } from "./format";
import { hojeEmBrasilia } from "./mensalidades";
import { prisma } from "./prisma";
import { EMAIL_FROM, getResend } from "./resend";
import { segredoConfere } from "./segredo";

// Entrada do atleta e do responsável, sem senha: um código de 6 números vai
// pro e-mail do cadastro. Nada aqui dá acesso ao painel da equipe.

export const COOKIE_ATLETA = "atleta_session";
export const DURACAO_ATLETA_SEGUNDOS = 60 * 60 * 24 * 30;
const VALIDADE_CODIGO_MS = 10 * 60 * 1000;
// O código que a equipe manda pelo WhatsApp pode demorar mais pra ser lido.
export const VALIDADE_CODIGO_EQUIPE_MS = 60 * 60 * 1000;
const MAX_TENTATIVAS = 5;

export type Acesso = Permissao & { atleta: Atleta };

export const limparEmail = (email: string) => email.trim().toLowerCase();

const resumoDoToken = (token: string) => createHash("sha256").update(token).digest("hex");
// Com a chave do site: quem visse só o banco não descobriria o código testando
// o milhão de combinações.
const resumoDoCodigo = (email: string, codigo: string) =>
  createHmac("sha256", process.env.JWT_SECRET ?? "").update(`codigo-atleta|${email}|${codigo}`).digest("hex");

/** Atletas ligados a este e-mail, conforme o cadastro de agora. */
export async function acessosDoEmail(email: string, hoje = hojeEmBrasilia()): Promise<Acesso[]> {
  const atletas = await prisma.atleta.findMany({
    where: { OR: [{ email }, { responsavelEmail: email }] },
    orderBy: { nome: "asc" },
  });
  return atletas.flatMap((atleta) => {
    const p = permissaoDoEmail(email, { ...dadosPagador(atleta), ativo: atleta.ativo }, hoje);
    return p && (p.financeiro || p.esportivo) ? [{ atleta, ...p }] : [];
  });
}

/** Cria o código, ou devolve null se o e-mail não é de ninguém do time. */
export async function criarCodigo(email: string, validadeMs = VALIDADE_CODIGO_MS): Promise<string | null> {
  if ((await acessosDoEmail(email)).length === 0) return null;
  const codigo = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const dados = {
    codigoHash: resumoDoCodigo(email, codigo),
    tentativas: 0,
    expiraEm: new Date(Date.now() + validadeMs),
  };
  await prisma.codigoAtleta.upsert({ where: { email }, create: { email, ...dados }, update: dados });
  return codigo;
}

export async function enviarCodigo(email: string) {
  const codigo = await criarCodigo(email);
  if (!codigo) return;
  const resend = getResend();
  if (!resend) {
    if (process.env.NODE_ENV !== "production") console.log(`[local] Código de ${email}: ${codigo}`);
    else console.error("Código do atleta não saiu: o serviço de e-mail não está configurado.");
    return;
  }
  const { error } = await resend.emails.send({
    from: EMAIL_FROM,
    to: email,
    subject: `${codigo} é o seu código de acesso, Goiás F.A.`,
    html: `<div style="max-width:520px;margin:0 auto;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#14201a">
  <p style="margin:0 0 12px">Use este código para entrar na área do atleta do Goiás F.A.:</p>
  <p style="margin:0 0 12px;font-size:32px;font-weight:bold;letter-spacing:6px;color:#004c1b">${escapeHtml(codigo)}</p>
  <p style="margin:0;font-size:14px;color:#56625b">Ele vale por 10 minutos. Não passe para ninguém: a equipe nunca pede este código. Se não foi você, ignore este e-mail.</p>
</div>`,
  });
  if (error) console.error("Resend recusou o código do atleta:", error.name);
}

/** Confere o código e abre a sessão. Devolve o valor do cookie, ou null. */
export async function entrarComCodigo(email: string, codigo: string): Promise<string | null> {
  const agora = new Date();
  // Gasta a tentativa antes de comparar: tentativas simultâneas também contam.
  const { count } = await prisma.codigoAtleta.updateMany({
    where: { email, tentativas: { lt: MAX_TENTATIVAS }, expiraEm: { gt: agora } },
    data: { tentativas: { increment: 1 } },
  });
  if (count === 0) return null;
  const codigoHash = resumoDoCodigo(email, codigo);
  const guardado = await prisma.codigoAtleta.findUnique({ where: { email } });
  if (!guardado || !segredoConfere(codigoHash, guardado.codigoHash)) return null;
  // O código serve uma vez só: quem apaga a linha é quem entra.
  const usado = await prisma.codigoAtleta.deleteMany({ where: { email, codigoHash } });
  if (usado.count === 0) return null;

  const token = randomBytes(32).toString("base64url");
  await prisma.sessaoAtleta.deleteMany({ where: { expiraEm: { lt: agora } } });
  await prisma.sessaoAtleta.create({
    data: { id: resumoDoToken(token), email, expiraEm: new Date(agora.getTime() + DURACAO_ATLETA_SEGUNDOS * 1000) },
  });
  return token;
}

export async function emailDoToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const sessao = await prisma.sessaoAtleta.findUnique({ where: { id: resumoDoToken(token) } });
  return sessao && sessao.expiraEm > new Date() ? sessao.email : null;
}

export async function sairDoAtleta() {
  const token = (await cookies()).get(COOKIE_ATLETA)?.value;
  if (token) await prisma.sessaoAtleta.deleteMany({ where: { id: resumoDoToken(token) } });
}

/** Tudo que quem está usando a área do atleta pode ver, conferido no banco a cada pedido. */
export const getAcessos = cache(async (): Promise<Acesso[]> => {
  const email = await emailDoToken((await cookies()).get(COOKIE_ATLETA)?.value);
  return email ? acessosDoEmail(email) : [];
});

/**
 * Primeira linha de toda página da área do atleta. `escolhido` vem do endereço
 * (?atleta=) e só vale se for um dos atletas desta pessoa.
 */
export async function exigirAtleta(parte: keyof Permissao, escolhido?: string) {
  const acessos = await getAcessos();
  if (acessos.length === 0) redirect("/atleta/entrar");
  const acesso = acessos.find((a) => a.atleta.id === escolhido) ?? acessos[0];
  return { acessos, acesso, pode: acesso[parte] };
}
