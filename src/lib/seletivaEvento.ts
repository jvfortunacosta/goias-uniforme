import type { Prisma } from "@prisma/client";

// Dados de cada edição da seletiva. Para abrir uma nova, acrescente a edição
// no fim da lista: a página, a home, o e-mail, o Mercado Pago e o admin passam
// a usar a última. Cada inscrição pertence à edição em que foi feita, pela
// data de criação, então nada no banco precisa mudar.

export type EdicaoSeletiva = {
  id: string;
  /** Como a edição aparece no seletor do admin. */
  rotulo: string;
  titulo: string;
  /** Inscrições criadas a partir deste instante são desta edição. */
  inscricoesDesde: Date;
  /** Dia da seletiva (AAAA-MM-DD), usado na contagem da página inicial. */
  dia: string;
  data: string;
  local: string;
  mapaUrl: string | null;
  valorCents: number;
  formato: string;
  publico: string;
  aviso: string;
};

const PUBLICO =
  "Futebol Americano a partir de 16 anos e Flag Football a partir de 13 anos. Sem experiência prévia necessária.";

export const EDICOES_SELETIVA: EdicaoSeletiva[] = [
  {
    id: "2026-10",
    rotulo: "Outubro de 2026",
    titulo: "Seletiva Goiás F.A. 2026",
    inscricoesDesde: new Date("2026-01-01T00:00:00-03:00"),
    dia: "2026-10-21",
    data: "21/10/2026, às 20:30",
    local: "Clube Oásis (C-197 - St. Bueno)",
    mapaUrl: null,
    valorCents: 5000,
    formato: "Exercícios de força e agilidade",
    publico: PUBLICO,
    aviso: "Necessário uso de chuteira society ou tênis. Proibido chuteira de cravo e roupas vermelhas.",
  },
  {
    id: "2027-02",
    rotulo: "Fevereiro de 2027",
    titulo: "Seletiva Goiás F.A.",
    inscricoesDesde: new Date("2026-11-01T00:00:00-03:00"),
    dia: "2027-02-14",
    data: "14/02/2027, às 09:30",
    local: "Praça de esportes do Setor Pedro Ludovico",
    mapaUrl: "https://maps.app.goo.gl/R2WWY8TXRd8RRbSJ9",
    valorCents: 6000,
    formato: "Testes de força e agilidade",
    publico: PUBLICO,
    aviso: "Venha de chuteira ou tênis. Proibido usar roupas vermelhas.",
  },
];

export const EDICAO_ATUAL = EDICOES_SELETIVA[EDICOES_SELETIVA.length - 1];

export function edicaoPorId(id: string | null | undefined): EdicaoSeletiva {
  return EDICOES_SELETIVA.find((e) => e.id === id) ?? EDICAO_ATUAL;
}

export function edicaoDaInscricao(inscricao: { criadoEm: Date }): EdicaoSeletiva {
  let edicao = EDICOES_SELETIVA[0];
  for (const e of EDICOES_SELETIVA) {
    if (inscricao.criadoEm >= e.inscricoesDesde) edicao = e;
  }
  return edicao;
}

/** Filtro do Prisma com as inscrições feitas durante a edição. */
export function filtroDaEdicao(edicao: EdicaoSeletiva): Prisma.InscricaoSeletivaWhereInput {
  const indice = EDICOES_SELETIVA.indexOf(edicao);
  const proxima = EDICOES_SELETIVA[indice + 1];
  return {
    criadoEm: {
      ...(indice > 0 ? { gte: edicao.inscricoesDesde } : {}),
      ...(proxima ? { lt: proxima.inscricoesDesde } : {}),
    },
  };
}

/** Dias corridos de `hoje` até `dia` (os dois em AAAA-MM-DD). Negativo depois do dia. */
export function diasAte(dia: string, hoje: string): number {
  const ms = Date.parse(`${dia}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** "14/02" a partir de "2027-02-14". */
export function diaCurto(dia: string): string {
  const [, mes, d] = dia.split("-");
  return `${d}/${mes}`;
}
