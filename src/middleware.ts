import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/auth";
import { secaoDoCaminho, primeiraSecaoPermitida } from "@/lib/adminAcesso";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const token = req.cookies.get(ADMIN_COOKIE)?.value;
  const payload = token ? await verifyAdminToken(token) : null;

  if (!payload) {
    if (pathname.startsWith("/api/admin")) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
    const loginUrl = new URL("/admin/login", req.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const prefixo = pathname.startsWith("/api/admin/")
    ? "/api/admin/"
    : pathname.startsWith("/admin/")
      ? "/admin/"
      : null;
  const primeiroSegmento = prefixo ? pathname.slice(prefixo.length).split("/")[0] : "";

  // /admin/usuarios e /api/admin/usuarios só existem pro master, não entram
  // no mapa de seções normal (não é uma permissão concedível).
  if (primeiroSegmento === "usuarios" && !payload.isMaster) {
    if (pathname.startsWith("/api/admin")) {
      return NextResponse.json({ error: "Acesso restrito ao administrador master." }, { status: 403 });
    }
    return NextResponse.redirect(
      new URL(primeiraSecaoPermitida(payload.isMaster, payload.permissoes), req.url)
    );
  }

  const secao = secaoDoCaminho(primeiroSegmento);
  const precisaChecar = secao !== null && secao !== "usuarios";
  const temAcesso = !precisaChecar || payload.isMaster || payload.permissoes.includes(secao!);

  if (!temAcesso) {
    if (pathname.startsWith("/api/admin")) {
      return NextResponse.json({ error: "Você não tem acesso a essa seção." }, { status: 403 });
    }
    return NextResponse.redirect(
      new URL(primeiraSecaoPermitida(payload.isMaster, payload.permissoes), req.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/((?!login).*)",
    "/api/admin/((?!login).*)",
  ],
};
