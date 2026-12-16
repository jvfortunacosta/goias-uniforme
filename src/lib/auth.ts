import { SignJWT, jwtVerify } from "jose";

// Só o cookie assinado, sem banco: o middleware roda num ambiente que não
// acessa o banco. Quem confere se a sessão ainda vale é src/lib/sessao.ts.
const secret = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev-secret-troque-em-producao"
);

export const ADMIN_COOKIE = "admin_session";
export const DURACAO_SESSAO_SEGUNDOS = 60 * 60 * 24 * 7;

export type AdminSession = {
  sub: string;
  /** Linha de SessaoAdmin que mantém este login valendo. */
  sid: string;
  email: string;
  nome: string;
  isMaster: boolean;
  permissoes: string[];
};

export async function signAdminToken(payload: AdminSession) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_SESSAO_SEGUNDOS}s`)
    .sign(secret);
}

export async function verifyAdminToken(token: string): Promise<AdminSession | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    // Cookie de antes das sessões no banco não tem sid e não vale mais.
    if (typeof payload.sid !== "string" || !payload.sid) return null;
    return payload as unknown as AdminSession;
  } catch {
    return null;
  }
}

export function temPermissao(session: AdminSession, secao: string): boolean {
  return session.isMaster || session.permissoes.includes(secao);
}
