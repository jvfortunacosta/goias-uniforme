import { contarEstudos, semUnidade } from "./estudoDoTime";
import { prisma } from "./prisma";

export async function carregarEstudoDoTime() {
  const [atletas, jogadas, estudos] = await Promise.all([
    prisma.atleta.findMany({ where: { ativo: true }, select: { id: true, nome: true, posicao: true, modalidades: true, unidades: true } }),
    prisma.jogada.findMany({ where: { pronta: true }, select: { id: true, nome: true, modalidade: true, unidade: true, formacao: true, atualizadoEm: true } }),
    prisma.estudoJogada.findMany({
      where: { atleta: { ativo: true }, jogada: { pronta: true } },
      select: { atletaId: true, jogadaId: true, em: true },
      orderBy: { em: "desc" },
    }),
  ]);
  const nomes = new Map(atletas.map((a) => [a.id, a.nome]));
  const titulos = new Map(jogadas.map((j) => [j.id, j.nome]));
  return {
    ...contarEstudos(atletas, jogadas, estudos),
    prontas: jogadas.length,
    ativos: atletas.length,
    semUnidade: atletas.filter(semUnidade).length,
    recentes: estudos.slice(0, 5).map((e) => ({ ...e, atleta: nomes.get(e.atletaId) ?? "", jogada: titulos.get(e.jogadaId) ?? "" })),
  };
}
