import { NextRequest } from "next/server";

const janelas = new Map<string, number[]>();

export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido";
}

/**
 * Limitador em memória por IP, pras consultas leves (status e busca de pedido):
 * cada cópia do site conta a sua parte. Onde o limite precisa valer de verdade
 * (login, compra, inscrição, cartão), use src/lib/limites.ts, que conta no banco.
 */
export function limitarPorIp(
  req: NextRequest,
  chave: string,
  limite: number,
  janelaMs: number
): boolean {
  const id = `${chave}:${clientIp(req)}`;
  const agora = Date.now();
  const tentativas = (janelas.get(id) ?? []).filter((t) => agora - t < janelaMs);

  if (tentativas.length >= limite) {
    janelas.set(id, tentativas);
    return false;
  }

  tentativas.push(agora);
  janelas.set(id, tentativas);
  return true;
}
