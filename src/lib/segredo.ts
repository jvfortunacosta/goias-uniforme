import { createHash, timingSafeEqual } from "node:crypto";

const resumo = (texto: string) => createHash("sha256").update(texto).digest();

/** Compara segredos sem revelar, pelo tempo, quantas letras bateram. */
export function segredoConfere(recebido: string | null, esperado: string | undefined): boolean {
  if (!recebido || !esperado) return false;
  return timingSafeEqual(resumo(recebido), resumo(esperado));
}
