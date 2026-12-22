import { randomBytes } from "node:crypto";
import type { Atleta } from "@prisma/client";
import { permissaoDoEmail } from "./acessoAtletaRegras";
import { anotar, dadosPagador, ErroCobranca } from "./cobranca";
import { cadastroSchema, modalidadesDoPlano, type DadosCadastro } from "./conviteSchema";
import { formatarCpf, formatarTelefone } from "./contato";
import { diaCompleto, ehMenor, hojeEmBrasilia, paraData, paraDia } from "./mensalidades";
import { rotuloUnidade } from "./playbook";
import { prisma } from "./prisma";
import { acessosDoEmail, definirSenha, limparEmail } from "./sessaoAtleta";

const VALIDADE_MS = 30 * 24 * 60 * 60 * 1000;
/** Freio pra um link que vazou não encher o banco. */
const MAXIMO_ESPERANDO = 300;

export const conviteAtual = () =>
  prisma.conviteAtleta.findFirst({ where: { expiraEm: { gt: new Date() } }, orderBy: { criadoEm: "desc" } });

/** Encerra os links que valem hoje. O que já chegou por eles continua esperando. */
export const encerrarConvites = () =>
  prisma.conviteAtleta.updateMany({ where: { expiraEm: { gt: new Date() } }, data: { expiraEm: new Date() } });

/** Cria o link novo. O anterior para de valer. */
export async function gerarConvite(criadoPor: string) {
  await encerrarConvites();
  return prisma.conviteAtleta.create({
    data: { token: randomBytes(18).toString("base64url"), criadoPor, expiraEm: new Date(Date.now() + VALIDADE_MS) },
  });
}

export const conviteDoToken = (token: string) =>
  prisma.conviteAtleta.findFirst({ where: { token, expiraEm: { gt: new Date() } } });

export async function receberCadastro(conviteId: string, dados: DadosCadastro, senhaHash: string | null = null) {
  if ((await prisma.cadastroPendente.count()) >= MAXIMO_ESPERANDO) {
    throw new ErroCobranca("Há muitos cadastros esperando a equipe. Tente de novo mais tarde.");
  }
  await prisma.cadastroPendente.create({ data: { conviteId, dados, senhaHash } });
}

/** O atleta que já tem este CPF ou, sem CPF igual, este e-mail. */
async function atletaExistente(d: DadosCadastro): Promise<Atleta | null> {
  const porCpf = d.cpf ? await prisma.atleta.findFirst({ where: { cpf: d.cpf } }) : null;
  return porCpf ?? (d.email ? prisma.atleta.findFirst({ where: { email: d.email } }) : null);
}

/** Só o que a pessoa preencheu: campo vazio não apaga o que a equipe já tem. */
function mudancas(d: DadosCadastro, a: Atleta) {
  const texto = ["nome", "cpf", "email", "telefone", "responsavelNome", "responsavelCpf", "responsavelEmail", "responsavelTelefone", "posicao"] as const;
  const novo: Partial<Atleta> = {};
  for (const c of texto) if (d[c] && d[c] !== a[c]) novo[c] = d[c]!;
  if (d.dataNascimento && (!a.dataNascimento || paraDia(a.dataNascimento) !== d.dataNascimento)) {
    novo.dataNascimento = paraData(d.dataNascimento);
  }
  if (d.unidades.length && [...d.unidades].sort().join() !== [...a.unidades].sort().join()) novo.unidades = d.unidades;
  if (a.modalidades.length === 0) novo.modalidades = modalidadesDoPlano(a.planoId);
  if (d.aceitaWhatsapp !== a.aceitaWhatsapp) novo.aceitaWhatsapp = d.aceitaWhatsapp;
  return novo;
}

const ROTULOS: Record<string, string> = {
  nome: "Nome",
  dataNascimento: "Nascimento",
  cpf: "CPF",
  telefone: "WhatsApp",
  email: "E-mail",
  responsavelNome: "Responsável",
  responsavelCpf: "CPF do responsável",
  responsavelTelefone: "WhatsApp do responsável",
  responsavelEmail: "E-mail do responsável",
  unidades: "Unidade",
  posicao: "Posição",
  aceitaWhatsapp: "Lembrete por WhatsApp",
};

function mostrar(campo: string, v: unknown): string {
  if (typeof v === "boolean") return v ? "Autorizado" : "Não autorizado";
  if (!v || (Array.isArray(v) && v.length === 0)) return "";
  if (Array.isArray(v)) return v.map(rotuloUnidade).join(", ");
  if (v instanceof Date) return diaCompleto(paraDia(v));
  const t = String(v);
  if (campo === "dataNascimento") return diaCompleto(t);
  if (/cpf$/i.test(campo)) return formatarCpf(t);
  if (/telefone$/i.test(campo)) return formatarTelefone(t);
  return t;
}

export type CadastroParaAprovar = {
  id: string;
  criadoEm: Date;
  nome: string;
  planoId: string;
  /** Preenchido quando a pessoa já está no time: aprovar só atualiza a ficha. */
  existente: { id: string; nome: string; planoId: string } | null;
  linhas: { rotulo: string; antes: string | null; depois: string }[];
  /** Aprovar também libera a senha que a pessoa criou neste envio. */
  ativaSenha: boolean;
};

export async function cadastrosParaAprovar(): Promise<CadastroParaAprovar[]> {
  const pendentes = await prisma.cadastroPendente.findMany({ orderBy: { criadoEm: "asc" } });
  return Promise.all(
    pendentes.map(async ({ id, criadoEm, dados, senhaHash }) => {
      const d = dados as DadosCadastro;
      const a = await atletaExistente(d);
      const base: Record<string, unknown> = a ? mudancas(d, a) : d;
      const linhas = Object.keys(ROTULOS)
        .filter((c) => c in base)
        .map((c) => ({
          rotulo: ROTULOS[c],
          antes: a ? mostrar(c, a[c as keyof Atleta]) || "vazio" : null,
          depois: mostrar(c, base[c]),
        }))
        .filter((l) => l.depois);
      return {
        id,
        criadoEm,
        nome: d.nome,
        planoId: d.planoId,
        existente: a && { id: a.id, nome: a.nome, planoId: a.planoId },
        linhas,
        ativaSenha: Boolean(senhaHash) && !(await temSenha(emailDeLogin(d))),
      };
    })
  );
}

/** Quem usa a senha do formulário: o atleta adulto ou o responsável do menor. */
const emailDeLogin = (d: DadosCadastro) =>
  limparEmail((ehMenor({ dataNascimento: d.dataNascimento }, hojeEmBrasilia()) ? d.responsavelEmail : d.email) ?? "");

const temSenha = async (email: string) =>
  Boolean((await prisma.senhaAtleta.findUnique({ where: { email } }))?.senhaHash);

/**
 * Libera a senha criada no formulário. Nunca troca uma que já existe, nem abre
 * outro atleta ligado ao mesmo e-mail: nesses casos a equipe manda o link.
 */
async function ativarSenha(atletaId: string, email: string, senhaHash: string | null): Promise<boolean> {
  if (await temSenha(email)) return true;
  if (!senhaHash) return false;
  const acessos = await acessosDoEmail(email);
  if (acessos.length !== 1 || acessos[0].atleta.id !== atletaId) return false;
  await definirSenha(email, senhaHash);
  return true;
}

/**
 * Cria o atleta ou completa a ficha de quem já está no time. `atletaId` é o que
 * a equipe viu na tela: se mudou nesse meio tempo, pede pra conferir de novo.
 */
export async function aprovarCadastro(
  id: string,
  escolha: { atletaId: string | null; planoId: string; cobrarDesde: string },
  autor: string
): Promise<{ atleta: Atleta; novo: boolean; temSenha: boolean }> {
  const pendente = await prisma.cadastroPendente.findUnique({ where: { id } });
  if (!pendente) throw new ErroCobranca("Este cadastro já foi resolvido.");
  const lido = cadastroSchema.safeParse(pendente.dados);
  if (!lido.success) throw new ErroCobranca("Os dados deste cadastro não valem mais. Recuse e peça para preencher de novo.");
  const d = lido.data;
  const existente = await atletaExistente(d);
  if ((existente?.id ?? null) !== escolha.atletaId) {
    throw new ErroCobranca("O cadastro mudou enquanto a tela estava aberta. Atualize a página e confira de novo.");
  }
  if (!existente && !(await prisma.planoMensalidade.findUnique({ where: { id: escolha.planoId } }))) {
    throw new ErroCobranca("Escolha a categoria.");
  }
  const atleta = await prisma.$transaction(async (tx) => {
    // Quem apaga a linha é quem aprova: dois cliques não criam dois atletas.
    const { count } = await tx.cadastroPendente.deleteMany({ where: { id } });
    if (count === 0) throw new ErroCobranca("Este cadastro já foi resolvido.");
    if (existente) return tx.atleta.update({ where: { id: existente.id }, data: mudancas(d, existente) });
    const { dataNascimento, ...resto } = d;
    return tx.atleta.create({
      data: {
        ...resto,
        planoId: escolha.planoId,
        cobrarDesde: escolha.cobrarDesde,
        modalidades: modalidadesDoPlano(escolha.planoId),
        dataNascimento: dataNascimento ? paraData(dataNascimento) : null,
      },
    });
  });
  await anotar({
    atletaId: atleta.id,
    tipo: "cadastro",
    descricao: existente ? "Cadastro atualizado pelo link de convite" : "Cadastro feito pelo link de convite",
    autor,
  });
  return { atleta, novo: !existente, temSenha: await ativarSenha(atleta.id, emailDeLogin(d), pendente.senhaHash) };
}

/** E-mails da ficha que entram na área do atleta, e o WhatsApp de cada um. */
export function contatosDeAcesso(a: Atleta, hoje = hojeEmBrasilia()) {
  const dados = { ...dadosPagador(a), ativo: a.ativo };
  return [
    { quem: "atleta" as const, rotulo: "Atleta", nome: a.nome, email: a.email, telefone: a.telefone },
    { quem: "responsavel" as const, rotulo: "Responsável", nome: a.responsavelNome ?? "", email: a.responsavelEmail, telefone: a.responsavelTelefone },
  ].flatMap((c) => {
    const email = c.email?.trim().toLowerCase();
    const p = email ? permissaoDoEmail(email, dados, hoje) : null;
    return email && p && (p.financeiro || p.esportivo) ? [{ ...c, email, veMensalidades: p.financeiro }] : [];
  });
}

/** O mesmo, dizendo quem já criou a senha. */
export async function acessosDaFicha(a: Atleta, hoje = hojeEmBrasilia()) {
  const contatos = contatosDeAcesso(a, hoje);
  const senhas = await prisma.senhaAtleta.findMany({
    where: { email: { in: contatos.map((c) => c.email) }, senhaHash: { not: null } },
    select: { email: true },
  });
  return contatos.map((c) => ({ ...c, temSenha: senhas.some((s) => s.email === c.email) }));
}
