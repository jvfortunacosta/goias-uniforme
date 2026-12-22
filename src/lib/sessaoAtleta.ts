import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import type { Atleta } from "@prisma/client";
import bcrypt from "bcryptjs";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { permissaoDoEmail, type Permissao } from "./acessoAtletaRegras";
import { dadosPagador } from "./cobranca";
import { escapeHtml } from "./format";
import { HASH_SEM_USUARIO } from "./loginSeguro";
import { hojeEmBrasilia } from "./mensalidades";
import { prisma } from "./prisma";
import { EMAIL_FROM, getResend } from "./resend";
import { segredoConfere } from "./segredo";

// Entrada do atleta e do responsável, com e-mail e senha. Quem esqueceu troca com
// um código por e-mail ou com um link que a equipe manda. Nada aqui dá acesso ao painel da equipe.

export const COOKIE_ATLETA = "atleta_session";
export const DURACAO_ATLETA_SEGUNDOS = 60 * 60 * 24 * 30;
const VALIDADE_CODIGO_MS = 10 * 60 * 1000;
const MAX_TENTATIVAS = 5;
const VALIDADE_LINK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SENHAS_ERRADAS = 8;
const BLOQUEIO_MS = 15 * 60 * 1000;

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
export async function criarCodigo(email: string): Promise<string | null> {
  if ((await acessosDoEmail(email)).length === 0) return null;
  const codigo = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const dados = {
    codigoHash: resumoDoCodigo(email, codigo),
    tentativas: 0,
    expiraEm: new Date(Date.now() + VALIDADE_CODIGO_MS),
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
    subject: `${codigo} é o código para trocar a sua senha, Goiás F.A.`,
    html: `<div style="max-width:520px;margin:0 auto;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#14201a">
  <p style="margin:0 0 12px">Use este código para criar uma senha nova na área do atleta do Goiás F.A.:</p>
  <p style="margin:0 0 12px;font-size:32px;font-weight:bold;letter-spacing:6px;color:#004c1b">${escapeHtml(codigo)}</p>
  <p style="margin:0;font-size:14px;color:#56625b">Ele vale por 10 minutos. Não passe para ninguém: a equipe nunca pede este código. Se não foi você, ignore este e-mail.</p>
</div>`,
  });
  if (error) console.error("Resend recusou o código do atleta:", error.name);
}

/** Confere o código e já o gasta. */
async function usarCodigo(email: string, codigo: string): Promise<boolean> {
  const agora = new Date();
  // Gasta a tentativa antes de comparar: tentativas simultâneas também contam.
  const { count } = await prisma.codigoAtleta.updateMany({
    where: { email, tentativas: { lt: MAX_TENTATIVAS }, expiraEm: { gt: agora } },
    data: { tentativas: { increment: 1 } },
  });
  if (count === 0) return false;
  const codigoHash = resumoDoCodigo(email, codigo);
  const guardado = await prisma.codigoAtleta.findUnique({ where: { email } });
  if (!guardado || !segredoConfere(codigoHash, guardado.codigoHash)) return false;
  // O código serve uma vez só: quem apaga a linha é quem entra.
  const usado = await prisma.codigoAtleta.deleteMany({ where: { email, codigoHash } });
  return usado.count > 0;
}

async function abrirSessaoAtleta(email: string): Promise<string> {
  const agora = new Date();
  const token = randomBytes(32).toString("base64url");
  await prisma.sessaoAtleta.deleteMany({ where: { expiraEm: { lt: agora } } });
  await prisma.sessaoAtleta.create({
    data: { id: resumoDoToken(token), email, expiraEm: new Date(agora.getTime() + DURACAO_ATLETA_SEGUNDOS * 1000) },
  });
  return token;
}

/** Confere a senha e abre a sessão. Devolve o valor do cookie, ou null. */
export async function entrarComSenha(email: string, senha: string): Promise<string | null> {
  const agora = new Date();
  const bloqueio = new Date(agora.getTime() + BLOQUEIO_MS);
  // Gasta a tentativa antes de comparar, numa operação só: tentativas ao mesmo
  // tempo também contam.
  const podeTentar = await prisma.$queryRaw<unknown[]>`
    UPDATE "SenhaAtleta" SET
      "tentativas" = CASE WHEN "bloqueadoAte" IS NULL THEN "tentativas" + 1 ELSE 1 END,
      "bloqueadoAte" = CASE
        WHEN "bloqueadoAte" IS NULL AND "tentativas" + 1 >= ${MAX_SENHAS_ERRADAS} THEN ${bloqueio}
        ELSE NULL
      END
    WHERE "email" = ${email} AND ("bloqueadoAte" IS NULL OR "bloqueadoAte" <= ${agora})
    RETURNING "email"`;
  const guardada = await prisma.senhaAtleta.findUnique({ where: { email } });
  // Compara sempre, pra o tempo de resposta não revelar quem é do time.
  const confere = await bcrypt.compare(senha, guardada?.senhaHash ?? HASH_SEM_USUARIO);
  if (!confere || !guardada?.senhaHash || podeTentar.length === 0) return null;
  if ((await acessosDoEmail(email)).length === 0) return null;
  await prisma.senhaAtleta.update({ where: { email }, data: { tentativas: 0, bloqueadoAte: null } });
  return abrirSessaoAtleta(email);
}

export const embaralharSenha = (senha: string) => bcrypt.hash(senha, 10);

/** Grava a senha, cancela link e código pendentes e desconecta os aparelhos. */
export async function definirSenha(email: string, senhaHash: string) {
  const dados = { senhaHash, tentativas: 0, bloqueadoAte: null, linkHash: null, linkExpiraEm: null };
  await prisma.$transaction([
    prisma.senhaAtleta.upsert({ where: { email }, create: { email, ...dados }, update: dados }),
    prisma.codigoAtleta.deleteMany({ where: { email } }),
    prisma.sessaoAtleta.deleteMany({ where: { email } }),
  ]);
}

/** Link para criar ou trocar a senha, ou null se o e-mail não é de ninguém do time. */
export async function criarLinkSenha(email: string): Promise<string | null> {
  if ((await acessosDoEmail(email)).length === 0) return null;
  const token = randomBytes(24).toString("base64url");
  const dados = { linkHash: resumoDoToken(token), linkExpiraEm: new Date(Date.now() + VALIDADE_LINK_MS) };
  await prisma.senhaAtleta.upsert({ where: { email }, create: { email, ...dados }, update: dados });
  return token;
}

export async function emailDoLink(token: string): Promise<string | null> {
  const linha = await prisma.senhaAtleta.findFirst({
    where: { linkHash: resumoDoToken(token), linkExpiraEm: { gt: new Date() } },
  });
  return linha && (await acessosDoEmail(linha.email)).length > 0 ? linha.email : null;
}

export async function trocarSenhaComLink(token: string, senha: string): Promise<string | null> {
  const email = await emailDoLink(token);
  if (!email) return null;
  const senhaHash = await embaralharSenha(senha);
  // O link serve uma vez só: quem limpa o campo é quem troca.
  const { count } = await prisma.senhaAtleta.updateMany({
    where: { email, linkHash: resumoDoToken(token) },
    data: { linkHash: null },
  });
  if (count === 0) return null;
  await definirSenha(email, senhaHash);
  return abrirSessaoAtleta(email);
}

export async function trocarSenhaComCodigo(email: string, codigo: string, senha: string): Promise<string | null> {
  if (!(await usarCodigo(email, codigo))) return null;
  await definirSenha(email, await embaralharSenha(senha));
  return abrirSessaoAtleta(email);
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
