import { isValidCpf } from "./format";

// Regras das mensalidades, sem banco nem rede, pra dar pra testar sozinhas.
// Dias são textos "2027-01-10" e meses são "2027-01", sempre no horário de
// Brasília. Assim nada muda de dia por causa do fuso do servidor.

export function hojeEmBrasilia(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

export function competenciaValida(valor: unknown): valor is string {
  return typeof valor === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(valor);
}

export function diaValido(valor: unknown): valor is string {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

export const competenciaDoDia = (dia: string) => dia.slice(0, 7);
export const paraData = (dia: string) => new Date(`${dia}T00:00:00Z`);
export const paraDia = (data: Date) => data.toISOString().slice(0, 10);

export function somarMeses(competencia: string, meses: number): string {
  const [ano, mes] = competencia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1 + meses, 1)).toISOString().slice(0, 7);
}

/** Dias de `de` até `ate` (negativo se `ate` vem antes). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((paraData(ate).getTime() - paraData(de).getTime()) / 86_400_000);
}

export function vencimentoDa(competencia: string, dia: number): string {
  return `${competencia}-${String(Math.min(Math.max(dia, 1), 28)).padStart(2, "0")}`;
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export const nomeDoMes = (competencia: string) => MESES[Number(competencia.slice(5)) - 1];
export const mesEAno = (competencia: string) => `${nomeDoMes(competencia)} de ${competencia.slice(0, 4)}`;
export const diaEMes = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
export const diaCompleto = (dia: string) => `${diaEMes(dia)}/${dia.slice(0, 4)}`;
export const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

// --- Situação -------------------------------------------------------------

export type Situacao = "paga" | "isenta" | "acordo" | "atrasada" | "a_vencer";

export function situacaoDa(m: { status: string; vencimento: string }, hoje: string): Situacao {
  if (m.status === "paga" || m.status === "isenta" || m.status === "acordo") return m.status;
  return m.vencimento < hoje ? "atrasada" : "a_vencer";
}

export const FORMAS_PAGAMENTO = [
  { valor: "pix", label: "Pix" },
  { valor: "dinheiro", label: "Dinheiro" },
  { valor: "cartao", label: "Cartão" },
  { valor: "boleto", label: "Boleto" },
  { valor: "outro", label: "Outro" },
] as const;

export function rotuloForma(forma: string | null) {
  return FORMAS_PAGAMENTO.find((f) => f.valor === forma)?.label ?? null;
}

// --- Quem paga ------------------------------------------------------------

export type DadosPagador = {
  nome: string;
  cpf: string | null;
  email: string | null;
  telefone: string | null;
  dataNascimento: string | null;
  responsavelNome: string | null;
  responsavelCpf: string | null;
  responsavelEmail: string | null;
  responsavelTelefone: string | null;
};

export function idadeEm(nascimento: string, hoje: string): number {
  const anos = Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4));
  return hoje.slice(5) < nascimento.slice(5) ? anos - 1 : anos;
}

export function ehMenor(a: Pick<DadosPagador, "dataNascimento">, hoje: string): boolean {
  return a.dataNascimento !== null && idadeEm(a.dataNascimento, hoje) < 18;
}

/**
 * Quem recebe a cobrança. Menor de idade nunca é cobrado direto: sem
 * responsável cadastrado, os dados de contato vêm vazios.
 */
export function pagadorDe(a: DadosPagador, hoje: string) {
  if (a.responsavelNome || ehMenor(a, hoje)) {
    return {
      responsavel: true,
      nome: a.responsavelNome ?? "",
      cpf: a.responsavelCpf,
      email: a.responsavelEmail,
      telefone: a.responsavelTelefone,
    };
  }
  return { responsavel: false, nome: a.nome, cpf: a.cpf, email: a.email, telefone: a.telefone };
}

/** Sem data de nascimento não dá pra saber se quem paga é o atleta ou o responsável. */
export function pagadorConhecido(a: DadosPagador, hoje: string) {
  return Boolean(a.responsavelNome) || (a.dataNascimento !== null && !ehMenor(a, hoje));
}

/** O que falta no cadastro. `bloqueia`: sem isso a cobrança não sai. */
export function pendenciasDoCadastro(a: DadosPagador, hoje: string) {
  const falta: { texto: string; bloqueia: boolean }[] = [];
  if (!a.dataNascimento) falta.push({ texto: "data de nascimento", bloqueia: true });
  const p = pagadorDe(a, hoje);
  if (p.responsavel && !p.nome) return [...falta, { texto: "dados do responsável", bloqueia: true }];
  const de = p.responsavel ? " do responsável" : "";
  if (!p.cpf || !isValidCpf(p.cpf)) falta.push({ texto: `CPF${de}`, bloqueia: true });
  if (!p.email) falta.push({ texto: `e-mail${de}`, bloqueia: true });
  if (!p.telefone) falta.push({ texto: `WhatsApp${de}`, bloqueia: false });
  return falta;
}

export function listarFaltas(faltas: { texto: string }[]) {
  const textos = faltas.map((f) => f.texto);
  if (textos.length < 2) return textos[0] ?? "";
  return `${textos.slice(0, -1).join(", ")} e ${textos[textos.length - 1]}`;
}

// --- Avisos automáticos ---------------------------------------------------

/** Dias em relação ao vencimento em que o aviso sai, como a diretoria definiu. */
export const DIAS_DE_AVISO = [-5, -1, 0, 3, 7] as const;
export type EtapaAviso = (typeof DIAS_DE_AVISO)[number];
export const ANTECEDENCIA = -DIAS_DE_AVISO[0];

/**
 * Em que aviso a mensalidade está hoje, ou null se não é dia. Cada etapa vale
 * até a próxima, então um dia sem a rotina rodar não faz perder o aviso. A
 * última vale só 3 dias: quem deve há semanas não recebe cobrança automática.
 */
export function etapaDoAviso(vencimento: string, hoje: string): EtapaAviso | null {
  const dias = diasEntre(vencimento, hoje);
  const ultima = DIAS_DE_AVISO[DIAS_DE_AVISO.length - 1];
  if (dias > ultima + 2) return null;
  return [...DIAS_DE_AVISO].reverse().find((d) => dias >= d) ?? null;
}

/**
 * Meses que a rotina cria hoje: da antecedência até o dia do vencimento. Mês já
 * vencido só entra quando alguém da equipe lança, pra ligar a cobrança
 * automática no meio do mês não gerar dívida sozinha.
 */
export function competenciasParaCriar(hoje: string, diaVencimento: number): string[] {
  const atual = competenciaDoDia(hoje);
  return [atual, somarMeses(atual, 1)].filter((c) => {
    const faltam = diasEntre(hoje, vencimentoDa(c, diaVencimento));
    return faltam >= 0 && faltam <= ANTECEDENCIA;
  });
}

// --- Textos ---------------------------------------------------------------

export type MesCobrado = { competencia: string; valorCents: number; vencimento: string; link: string | null };

const reais = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/ /g, " ");
const primeiroNome = (nome: string) => {
  const n = nome.trim().split(/\s+/)[0] ?? "";
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
};

/** Frase que resume a cobrança: "venceu em 10/12", "vence hoje (10/12)". */
export function fraseVencimento(vencimento: string, hoje: string) {
  const d = diasEntre(hoje, vencimento);
  if (d === 0) return `vence hoje (${diaEMes(vencimento)})`;
  if (d === 1) return `vence amanhã (${diaEMes(vencimento)})`;
  return `${d > 0 ? "vence" : "venceu"} em ${diaEMes(vencimento)}`;
}

/** Mensagem de WhatsApp que a equipe manda. Um link por linha, sem ponto no fim. */
export function mensagemWhatsApp(dados: {
  pagador: { nome: string; responsavel: boolean };
  atleta: string;
  meses: MesCobrado[];
  hoje: string;
}) {
  const { pagador, meses, hoje } = dados;
  const de = pagador.responsavel ? ` de ${primeiroNome(dados.atleta)}` : "";
  const linhas = [`Olá, ${primeiroNome(pagador.nome)}! Aqui é da equipe do Goiás F.A.`, ""];
  if (meses.length === 1) {
    const m = meses[0];
    linhas.push(
      `A mensalidade${de} de ${mesEAno(m.competencia)}, no valor de ${reais(m.valorCents)}, ${fraseVencimento(m.vencimento, hoje)}.`
    );
    if (m.link) linhas.push("", "Para pagar por Pix, boleto ou cartão:", m.link);
  } else {
    linhas.push(`Estas mensalidades${de} estão em aberto:`, "");
    for (const m of meses) {
      linhas.push(`${maiuscula(mesEAno(m.competencia))}: ${reais(m.valorCents)}`);
      if (m.link) linhas.push(m.link);
    }
    linhas.push("", `Total: ${reais(meses.reduce((t, m) => t + m.valorCents, 0))}`);
  }
  linhas.push(
    "",
    meses.every((m) => m.link)
      ? "Se já pagou, pode desconsiderar. Qualquer dúvida é só responder por aqui."
      : "Pode me responder por aqui para combinar o pagamento? Se já pagou, desconsidere."
  );
  return linhas.join("\n");
}
