import { competenciaDoDia, somarMeses } from "./mensalidades";
import { prisma } from "./prisma";

/** Categorias e meses que o formulário de atleta oferece. */
export async function opcoesDoFormulario(hoje: string, cobrarDesde?: string) {
  const atual = competenciaDoDia(hoje);
  const meses = Array.from({ length: 19 }, (_, i) => somarMeses(atual, i - 12));
  if (cobrarDesde && !meses.includes(cobrarDesde)) meses.push(cobrarDesde);
  return {
    planos: await prisma.planoMensalidade.findMany({ orderBy: { ordem: "asc" } }),
    meses: meses.sort(),
  };
}
