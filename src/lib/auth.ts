import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev-secret-troque-em-producao"
);

export const ADMIN_COOKIE = "admin_session";

export type AdminSession = {
  sub: string;
  email: string;
  nome: string;
  isMaster: boolean;
  permissoes: string[];
};

export async function signAdminToken(payload: AdminSession) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyAdminToken(token: string): Promise<AdminSession | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as AdminSession;
  } catch {
    return null;
  }
}

// Helper pra Server Components/pages dentro do painel: lê a sessão direto do
// cookie, sem precisar passar o payload do middleware manualmente adiante.
export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  return verifyAdminToken(token);
}

export function temPermissao(session: AdminSession, secao: string): boolean {
  return session.isMaster || session.permissoes.includes(secao);
}
