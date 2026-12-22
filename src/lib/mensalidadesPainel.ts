import { prisma } from "./prisma";
import { dadosPagador, valorDoAtleta } from "./cobranca";
import {
  ehMenor,
  listarFaltas,
  pagadorDe,
  paraDia,
  pendenciasDoCadastro,
  situacaoDa,
  type Situacao,
} from "./mensalidades";

// Dados prontos pras telas do painel, sem CPF nem nada que a lista não usa.

export type LinhaMes = {
  atletaId: string;
  nome: string;
  plano: string;
  ativo: boolean;
  /** Situação do mês mostrado na tela. null: atleta sem mensalidade nesse mês. */
  situacao: Situacao | null;
  mensalidadeId: string | null;
  valorCents: number;
  pagoEm: string | null;
  formaPagamento: string | null;
  /** Meses vencidos e não pagos até o mês mostrado. */
  mesesAtrasados: number;
  devidoCents: number;
  ultimoAviso: { tipo: string; em: string } | null;
  falta: string | null;
};

export async function carregarMes(competencia: string, hoje: string): Promise<LinhaMes[]> {
  const mensalidades = await prisma.mensalidade.findMany({
    where: { OR: [{ competencia }, { competencia: { lt: competencia }, status: "aberta" }] },
    include: { atleta: { include: { plano: true } } },
  });
  const avisos = await prisma.historicoAtleta.findMany({
    where: { atletaId: { in: mensalidades.map((m) => m.atletaId) }, tipo: { in: ["email", "whatsapp"] } },
    orderBy: { criadoEm: "desc" },
    distinct: ["atletaId"],
    select: { atletaId: true, tipo: true, criadoEm: true },
  });
  const avisoPor = new Map(avisos.map((a) => [a.atletaId, a]));

  const porAtleta = new Map<string, typeof mensalidades>();
  for (const m of mensalidades) porAtleta.set(m.atletaId, [...(porAtleta.get(m.atletaId) ?? []), m]);

  return [...porAtleta.values()]
    .map((lista): LinhaMes => {
      const { atleta } = lista[0];
      const doMes = lista.find((m) => m.competencia === competencia) ?? null;
      const vencidas = lista.filter((m) => situacaoDa({ status: m.status, vencimento: paraDia(m.vencimento) }, hoje) === "atrasada");
      const aviso = avisoPor.get(atleta.id);
      const faltas = pendenciasDoCadastro(dadosPagador(atleta), hoje);
      return {
        atletaId: atleta.id,
        nome: atleta.nome,
        plano: atleta.plano.nome,
        ativo: atleta.ativo,
        situacao: doMes && situacaoDa({ status: doMes.status, vencimento: paraDia(doMes.vencimento) }, hoje),
        mensalidadeId: doMes?.id ?? null,
        valorCents: doMes?.valorCents ?? 0,
        pagoEm: doMes?.pagoEm ? paraDia(doMes.pagoEm) : null,
        formaPagamento: doMes?.formaPagamento ?? null,
        mesesAtrasados: vencidas.length,
        devidoCents: vencidas.reduce((t, m) => t + m.valorCents, 0),
        ultimoAviso: aviso ? { tipo: aviso.tipo, em: aviso.criadoEm.toISOString() } : null,
        falta: faltas.length ? listarFaltas(faltas) : null,
      };
    })
    .filter((l) => l.situacao !== null || l.mesesAtrasados > 0)
    .sort((a, b) => b.devidoCents - a.devidoCents || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Atletas ativos que deveriam ter mensalidade no mês e ainda não têm. */
export function contarSemMensalidade(competencia: string) {
  return prisma.atleta.count({
    where: {
      ativo: true,
      cobrarDesde: { lte: competencia },
      mensalidades: { none: { competencia } },
      // Valor zero é bolsa integral: não gera mensalidade.
      OR: [{ valorEspecialCents: null }, { valorEspecialCents: { gt: 0 } }],
    },
  });
}

export type LinhaAtleta = {
  id: string;
  nome: string;
  plano: string;
  valorCents: number;
  valorEspecial: boolean;
  menor: boolean;
  ativo: boolean;
  contato: { nome: string | null; telefone: string | null; email: string | null };
  mesesAtrasados: number;
  devidoCents: number;
  falta: string | null;
};

export async function carregarAtletas(hoje: string): Promise<LinhaAtleta[]> {
  const atletas = await prisma.atleta.findMany({
    include: {
      plano: true,
      mensalidades: { where: { status: "aberta" }, select: { valorCents: true, vencimento: true } },
      acordos: {
        where: { status: "ativo" },
        select: { parcelas: { where: { status: "aberta" }, select: { valorCents: true, vencimento: true } } },
      },
    },
    orderBy: { nome: "asc" },
  });
  return atletas
    .map((a) => {
      const dados = dadosPagador(a);
      const pagador = pagadorDe(dados, hoje);
      const faltas = pendenciasDoCadastro(dados, hoje);
      // Parcela de acordo vencida também é atraso.
      const vencidas = [...a.mensalidades, ...a.acordos.flatMap((x) => x.parcelas)].filter((m) => paraDia(m.vencimento) < hoje);
      return {
        id: a.id,
        nome: a.nome,
        plano: a.plano.nome,
        valorCents: valorDoAtleta(a),
        valorEspecial: a.valorEspecialCents !== null,
        menor: ehMenor(dados, hoje),
        ativo: a.ativo,
        contato: {
          nome: pagador.responsavel ? pagador.nome || null : null,
          telefone: pagador.telefone,
          email: pagador.email,
        },
        mesesAtrasados: vencidas.length,
        devidoCents: vencidas.reduce((t, m) => t + m.valorCents, 0),
        falta: faltas.length ? listarFaltas(faltas) : null,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Números do mês pra faixa de resumo e pro Início. */
export async function resumoDoMes(competencia: string) {
  const grupos = await prisma.mensalidade.groupBy({
    by: ["status"],
    where: { competencia, status: { not: "isenta" } },
    _sum: { valorCents: true },
    _count: { _all: true },
  });
  const de = (status: string) => grupos.find((g) => g.status === status);
  const recebidoCents = de("paga")?._sum.valorCents ?? 0;
  const abertoCents = de("aberta")?._sum.valorCents ?? 0;
  return {
    recebidoCents,
    abertoCents,
    previstoCents: recebidoCents + abertoCents,
    pagaram: de("paga")?._count._all ?? 0,
    total: (de("paga")?._count._all ?? 0) + (de("aberta")?._count._all ?? 0),
  };
}


