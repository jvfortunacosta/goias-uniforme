import { cache } from "react";
import { prisma } from "./prisma";
import { hojeEmBrasilia, paraData, pendenciasDoCadastro } from "./mensalidades";
import { dadosPagador } from "./cobranca";
import { agruparPorAtleta, SEM_PAGAMENTO_BRUTO } from "./seletivaAtletas";
import { EDICAO_ATUAL, filtroDaEdicao } from "./seletivaEvento";

export type Pendencias = {
  mensalidades: { atletas: number; valorCents: number };
  cadastros: number;
  /** Cadastros vindos do convite, esperando a equipe aprovar. */
  convites: number;
  pedidos: { total: number; maisAntigo: Date | null };
  /** Pedidos com o dinheiro devolvido, até alguém arquivar. */
  estornados: number;
  seletiva: number;
  rascunhos: { total: number; maisRecente: Date | null };
};

/** Inscrições da seletiva atual. O menu e o Início usam a mesma busca. */
export const inscricoesAtuais = cache(() =>
  prisma.inscricaoSeletiva.findMany({
    where: { excluidoEm: null, ...filtroDaEdicao(EDICAO_ATUAL) },
    omit: SEM_PAGAMENTO_BRUTO,
  })
);

/**
 * O que está esperando alguém da equipe. Alimenta os contadores do menu e a
 * lista do Início; só consulta as áreas que a pessoa pode ver.
 */
export const carregarPendencias = cache(async (secoes: string): Promise<Pendencias> => {
  const pode = new Set(secoes.split(","));
  const hoje = hojeEmBrasilia();
  const [vencidas, atletas, pedidos, estornados, inscricoes, rascunhos, convites] = await Promise.all([
    pode.has("mensalidades")
      ? prisma.mensalidade.groupBy({
          by: ["atletaId"],
          where: { status: "aberta", vencimento: { lt: paraData(hoje) } },
          _sum: { valorCents: true },
        })
      : [],
    pode.has("mensalidades") ? prisma.atleta.findMany({ where: { ativo: true } }) : [],
    pode.has("pedidos")
      ? prisma.pedido.aggregate({
          where: { arquivadoEm: null, statusPedido: "pago", statusOperacional: null },
          _count: { _all: true },
          _min: { dataPagamento: true },
        })
      : null,
    pode.has("pedidos") ? prisma.pedido.count({ where: { arquivadoEm: null, statusPedido: "estornado" } }) : 0,
    pode.has("seletiva") ? inscricoesAtuais() : [],
    pode.has("noticias")
      ? prisma.noticia.aggregate({ where: { ativo: false }, _count: { _all: true }, _max: { criadoEm: true } })
      : null,
    pode.has("mensalidades") ? prisma.cadastroPendente.count() : 0,
  ]);
  return {
    mensalidades: {
      atletas: vencidas.length,
      valorCents: vencidas.reduce((t, v) => t + (v._sum.valorCents ?? 0), 0),
    },
    cadastros: atletas.filter((a) => pendenciasDoCadastro(dadosPagador(a), hoje).length > 0).length,
    pedidos: { total: pedidos?._count._all ?? 0, maisAntigo: pedidos?._min.dataPagamento ?? null },
    convites,
    estornados,
    seletiva: agruparPorAtleta(inscricoes).filter((a) => a.status === "pendente").length,
    rascunhos: { total: rascunhos?._count._all ?? 0, maisRecente: rascunhos?._max.criadoEm ?? null },
  };
});
