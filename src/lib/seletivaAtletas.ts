import type { InscricaoSeletiva } from "@prisma/client";

// Cada nova tentativa de pagamento cria uma inscrição nova, então o mesmo
// atleta aparece várias vezes no banco. Aqui as inscrições são agrupadas por
// atleta só na leitura, sem alterar nenhum registro.

export type StatusAtleta = "pago" | "pendente" | "recusado";

const PRIORIDADE: Record<string, number> = { pago: 3, pendente: 2, recusado: 1 };

export function normalizarNome(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

// Só os dígitos, sem o 55 do Brasil quando vier junto.
export function normalizarTelefone(telefone: string) {
  return telefone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
}

export function calcularIdade(nascimento: Date, referencia: Date) {
  let idade = referencia.getUTCFullYear() - nascimento.getUTCFullYear();
  const mes = referencia.getUTCMonth() - nascimento.getUTCMonth();
  if (mes < 0 || (mes === 0 && referencia.getUTCDate() < nascimento.getUTCDate())) idade--;
  return idade;
}

export type InscricaoAtleta = Omit<
  InscricaoSeletiva,
  "dataNascimento" | "criadoEm" | "dataPagamento" | "excluidoEm" | "mercadopagoRaw"
> & {
  dataNascimento: string;
  criadoEm: string;
  dataPagamento: string | null;
  excluidoEm: string | null;
};

export type AtletaSeletiva = {
  /** Inscrição usada para exibir os dados: a paga, ou a mais recente. */
  principal: InscricaoAtleta;
  /** Todas as inscrições do atleta, da mais recente para a mais antiga. */
  tentativas: InscricaoAtleta[];
  status: StatusAtleta;
  idade: number;
  /** Dados que parecem errados, pra conferir com o atleta. Só exibição. */
  alertas: string[];
};

// Sinaliza dados que provavelmente foram digitados errado. Não corrige nada.
export function alertasDaInscricao(i: InscricaoSeletiva, referencia: Date): string[] {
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

function serializar(i: InscricaoSeletiva): InscricaoAtleta {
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
  inscricoes: InscricaoSeletiva[],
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

  const grupos = new Map<number, InscricaoSeletiva[]>();
  inscricoes.forEach((inscricao, indice) => {
    const r = raiz(indice);
    grupos.set(r, [...(grupos.get(r) ?? []), inscricao]);
  });

  return [...grupos.values()].map((grupo) => {
    const tentativas = [...grupo].sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime());
    const principal =
      tentativas.find((t) => t.statusPagamento === "pago") ?? tentativas[0];
    const status = tentativas.reduce(
      (melhor, t) =>
        (PRIORIDADE[t.statusPagamento] ?? 0) > (PRIORIDADE[melhor] ?? 0)
          ? (t.statusPagamento as StatusAtleta)
          : melhor,
      "recusado" as StatusAtleta
    );

    return {
      principal: serializar(principal),
      tentativas: tentativas.map(serializar),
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
  };
}

// Telefones chegam em vários formatos ("62 99999-9999", "(62)999999999",
// "+55 62 ..."). Só normaliza para exibir e montar o link, sem tocar no banco.
export function formatarTelefone(telefone: string) {
  const d = normalizarTelefone(telefone).replace(/^0/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return telefone;
}

export function linkWhatsApp(telefone: string, nomeCompleto: string) {
  const d = normalizarTelefone(telefone).replace(/^0/, "");
  if (d.length !== 10 && d.length !== 11) return null;
  const primeiroNome = nomeCompleto.trim().split(/\s+/)[0] ?? "";
  const nome = primeiroNome.charAt(0).toUpperCase() + primeiroNome.slice(1).toLowerCase();
  const mensagem = `Olá, ${nome}! Aqui é da equipe do Goiás F.A., sobre a sua inscrição na Seletiva 2026.`;
  return `https://wa.me/55${d}?text=${encodeURIComponent(mensagem)}`;
}
