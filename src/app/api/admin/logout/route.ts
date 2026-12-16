import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/auth";
import { encerrarSessaoAtual } from "@/lib/sessao";

export async function POST() {
  // Sem isso, uma cópia do cookie continuaria valendo depois de sair.
  await encerrarSessaoAtual();
  const res = NextResponse.json({ ok: true });
  // Mesmos atributos do login, pra o navegador apagar o cookie certo.
  res.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
