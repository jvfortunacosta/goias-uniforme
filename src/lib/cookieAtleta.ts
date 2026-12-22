import { NextResponse } from "next/server";
import { COOKIE_ATLETA, DURACAO_ATLETA_SEGUNDOS } from "./sessaoAtleta";

/** Resposta de quem acabou de entrar na área do atleta. */
export function respostaComSessao(token: string) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_ATLETA, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_ATLETA_SEGUNDOS,
  });
  return res;
}
