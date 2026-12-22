import { NextResponse } from "next/server";
import { COOKIE_ATLETA, sairDoAtleta } from "@/lib/sessaoAtleta";

export async function POST() {
  await sairDoAtleta();
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_ATLETA);
  return res;
}
