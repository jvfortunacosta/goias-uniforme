import { prisma } from "./prisma";

/** Sem configuração salva, vale o padrão: liberado. */
export async function pdfDosAtletasLiberado(): Promise<boolean> {
  const c = await prisma.configuracaoLoja.findUnique({ where: { id: 1 }, select: { pdfAtletas: true } });
  return c?.pdfAtletas ?? true;
}
