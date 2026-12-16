import { prisma } from "./prisma";

const LIMITE_TENTATIVAS = 5;
const DURACAO_BLOQUEIO_MS = 15 * 60 * 1000;

/**
 * Gasta uma tentativa antes de conferir a senha. Devolve false com a conta
 * bloqueada. Contar e bloquear acontecem juntos no banco: de muitas tentativas
 * ao mesmo tempo, só as cinco primeiras chegam a ter a senha conferida.
 */
export async function reservarTentativa(usuarioId: string): Promise<boolean> {
  const agora = new Date();
  const bloqueio = new Date(agora.getTime() + DURACAO_BLOQUEIO_MS);
  const linhas = await prisma.$queryRaw<unknown[]>`
    UPDATE "AdminUser" SET
      "tentativasFalhas" = CASE WHEN "bloqueadoAte" IS NULL THEN "tentativasFalhas" + 1 ELSE 1 END,
      "bloqueadoAte" = CASE
        WHEN "bloqueadoAte" IS NULL AND "tentativasFalhas" + 1 >= ${LIMITE_TENTATIVAS} THEN ${bloqueio}
        ELSE NULL
      END
    WHERE "id" = ${usuarioId} AND ("bloqueadoAte" IS NULL OR "bloqueadoAte" <= ${agora})
    RETURNING "id"`;
  return linhas.length > 0;
}

/** Login certo: zera as tentativas e guarda o último acesso. */
export async function registrarEntrada(usuarioId: string) {
  await prisma.adminUser.update({
    where: { id: usuarioId },
    data: { tentativasFalhas: 0, bloqueadoAte: null, ultimoAcessoEm: new Date() },
  });
}
