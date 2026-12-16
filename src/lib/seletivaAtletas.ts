import type { InscricaoSeletiva } from "@prisma/client";
import { normalizarTelefone } from "./contato";

export { formatarTelefone, linkWhatsApp, normalizarTelefone } from "./contato";

// Cada nova tentativa de pagamento cria uma inscrição nova, então o mesmo
// atleta aparece várias vezes no banco. Aqui as inscrições são agrupadas por
// atleta só na leitura, sem alterar nenhum registro.

export type StatusAtleta = "pago" | "estornado" | "pendente" | "recusado";

// Quem teve o dinheiro devolvido não volta pra "aguardando pagamento" por causa
// das tentativas antigas que ficaram sem pagar.
const PRIORIDADE: Record<string, number> = { pago: 4, estornado: 3, pendente: 2, recusado: 1 };

export function normalizarNome(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function calcularIdade(nascimento: Date, referencia: Date) {
  let idade = referencia.getUTCFullYear() - nascimento.getUTCFullYear();
  const mes = referencia.getUTCMonth() - nascimento.getUTCMonth();
  if (mes < 0 || (mes === 0 && referencia.getUTCDate() < nascimento.getUTCDate())) idade--;
  return idade;
}

/** O registro do Mercado Pago é pesado e as listas não usam: nem sai do banco. */
export const SEM_PAGAMENTO_BRUTO = { mercadopagoRaw: true } as const;
export type InscricaoLeve = Omit<InscricaoSeletiva, keyof typeof SEM_PAGAMENTO_BRUTO>;

export type InscricaoAtleta = Omit<
  InscricaoLeve,
  "dataNascimento" | "criadoEm" | "dataPagamento" | "excluidoEm"
> & {
  dataNascimento: string;
  criadoEm: string;
  dataPagamento: string | null;
  excluidoEm: string | null;
};

export type AtletaSeletiva = {
  /** Inscrição usada para exibir os dados: a paga, a estornada, ou a mais recente. */
  principal: InscricaoAtleta;
  /** Todas as inscrições do atleta, da mais recente para a mais antiga. */
  tentativas: InscricaoAtleta[];
  status: StatusAtleta;
  idade: number;
  /** Dados que parecem errados, pra conferir com o atleta. Só exibição. */
  alertas: string[];
};

// Sinaliza dados que provavelmente foram digitados errado. Não corrige nada.
export function alertasDaInscricao(i: InscricaoLeve, referencia: Date): string[] {
  const alertas: string[] = [];
  if (i.alturaCm < 100 || i.alturaCm > 230) {
    alertas.push(`Altura de ${i.alturaCm} cm parece errada (esperado entre 100 e 230 cm).`);
  }
  if (i.dataNascimento > referencia) {
    alertas.push("Data de nascimento no futuro.");
  } else if (calcularIdade(i.dataNascimento, referencia) < 10) {
    alertas.push(
      `Nascimento em ${i.dataNascimento.toLocaleDateString("pt-BR", { timeZone: "UTC" })} dá menos de 10 anos de idade.`
    );
  }
  const palavras = normalizarNome(i.nomeCompleto).split(" ").filter(Boolean);
  if (palavras.some((p) => p.length >= 4 && !/[aeiouy]/.test(p))) {
    alertas.push("Nome parece digitado aleatoriamente.");
  } else if (palavras.length < 2) {
    alertas.push("Nome sem sobrenome.");
  }
  if (/[^\d\s()+.-]/.test(i.telefone)) {
    alertas.push("Telefone com caracteres inválidos.");
  }
  return alertas;
}

// Se uma busca esquecer o omit, o registro do pagamento é descartado aqui e não
// chega ao navegador.
function serializar(i: InscricaoLeve & Partial<Pick<InscricaoSeletiva, "mercadopagoRaw">>): InscricaoAtleta {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { mercadopagoRaw, ...resto } = i;
  return {
    ...resto,
    dataNascimento: i.dataNascimento.toISOString(),
    criadoEm: i.criadoEm.toISOString(),
    dataPagamento: i.dataPagamento?.toISOString() ?? null,
    excluidoEm: i.excluidoEm?.toISOString() ?? null,
  };
}

// Duas inscrições são do mesmo atleta quando têm a mesma data de nascimento,
// o mesmo primeiro nome e o mesmo e-mail OU o mesmo telefone. Isso junta quem
// digitou o nome diferente entre uma tentativa e outra ("Thiago" e "Thiago
// Alves Rezende"), mas mantém separados irmãos inscritos pelo mesmo
// responsável, que dividem e-mail mas não nascimento nem primeiro nome.
export function agruparPorAtleta(
  inscricoes: InscricaoLeve[],
  referencia: Date = new Date()
): AtletaSeletiva[] {
  const pai = inscricoes.map((_, i) => i);
  const raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
  const unir = (a: number, b: number) => {
    pai[raiz(a)] = raiz(b);
  };

  const donoDaChave = new Map<string, number>();
  inscricoes.forEach((inscricao, indice) => {
    const nascimento = inscricao.dataNascimento.toISOString().slice(0, 10);
    const primeiroNome = normalizarNome(inscricao.nomeCompleto).split(" ")[0];
    const base = `${nascimento}|${primeiroNome}`;
    const telefone = normalizarTelefone(inscricao.telefone);

    const chaves = [`${base}|e:${inscricao.email.trim().toLowerCase()}`];
    if (telefone.length >= 10) chaves.push(`${base}|t:${telefone}`);

    for (const chave of chaves) {
      const outro = donoDaChave.get(chave);
      if (outro === undefined) donoDaChave.set(chave, indice);
      else unir(indice, outro);
    }
  });

  const grupos = new Map<number, InscricaoLeve[]>();
  inscricoes.forEach((inscricao, indice) => {
    const r = raiz(indice);
    grupos.set(r, [...(grupos.get(r) ?? []), inscricao]);
  });

  return [...grupos.values()].map((grupo) => {
    const tentativas = [...grupo].sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime());
    const principal =
      tentativas.find((t) => t.statusPagamento === "pago") ??
      tentativas.find((t) => t.statusPagamento === "estornado") ??
      tentativas[0];
    const status = tentativas.reduce(
      (melhor, t) =>
        (PRIORIDADE[t.statusPagamento] ?? 0) > (PRIORIDADE[melhor] ?? 0)
          ? (t.statusPagamento as StatusAtleta)
          : melhor,
      "recusado" as StatusAtleta
    );

    const prontas = new Map(tentativas.map((t) => [t, serializar(t)]));
    return {
      principal: prontas.get(principal)!,
      tentativas: [...prontas.values()],
      status,
      idade: calcularIdade(principal.dataNascimento, referencia),
      alertas: alertasDaInscricao(principal, referencia),
    };
  });
}

export function contarPorStatus(atletas: AtletaSeletiva[]) {
  return {
    todos: atletas.length,
    pago: atletas.filter((a) => a.status === "pago").length,
    pendente: atletas.filter((a) => a.status === "pendente").length,
    recusado: atletas.filter((a) => a.status === "recusado").length,
    estornado: atletas.filter((a) => a.status === "estornado").length,
  };
}
