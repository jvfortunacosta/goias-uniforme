import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ADMIN_COOKIE, DURACAO_SESSAO_SEGUNDOS } from "@/lib/auth";
import { LIMITES, limitePorIp } from "@/lib/limites";
import { HASH_SEM_USUARIO, MENSAGEM_LOGIN_FALHOU } from "@/lib/loginSeguro";
import { abrirSessao } from "@/lib/sessao";
import { registrarEntrada, reservarTentativa } from "@/lib/tentativasLogin";

const bodySchema = z.object({
  email: z.string().email().max(254),
  senha: z.string().min(1).max(200),
});

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  if (!(await limitePorIp(LIMITES.loginPorIp, req))) {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." },
      { status: 429 }
    );
  }

  const { email, senha } = parsed.data;
  const usuario = await prisma.adminUser.findUnique({ where: { email } });
  const podeTentar = usuario ? await reservarTentativa(usuario.id) : false;

  // Compara sempre (com o hash de mentira se o e-mail não existe), mesmo com a
  // conta bloqueada, pra o tempo de resposta não denunciar nada.
  const senhaValida = await bcrypt.compare(senha, usuario?.senhaHash ?? HASH_SEM_USUARIO);

  if (!usuario || !podeTentar || !senhaValida) {
    return NextResponse.json({ error: MENSAGEM_LOGIN_FALHOU }, { status: 401 });
  }

  await registrarEntrada(usuario.id);
  const token = await abrirSessao(usuario);

  const res = NextResponse.json({
    ok: true,
    redirectPara: "/admin",
  });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SESSAO_SEGUNDOS,
  });
  return res;
}
