import { pagadorConhecido, pagadorDe, type DadosPagador } from "./mensalidades";

// O que cada e-mail pode ver de um atleta, sem banco, pra dar pra testar.

export type Permissao = {
  /** Vê e paga mensalidades. Só quem recebe a cobrança: nunca o menor. */
  financeiro: boolean;
  /** Vê playbook e vídeos. Só de atleta ativo. */
  esportivo: boolean;
};

const igual = (a: string | null, b: string) => a !== null && a.trim().toLowerCase() === b;

/** null: o e-mail não tem relação com o atleta. O e-mail chega em minúsculas. */
export function permissaoDoEmail(email: string, a: DadosPagador & { ativo: boolean }, hoje: string): Permissao | null {
  if (!igual(a.email, email) && !igual(a.responsavelEmail, email)) return null;
  return {
    // Sem data de nascimento pode ser menor: não mostra até completarem o cadastro.
    financeiro: pagadorConhecido(a, hoje) && igual(pagadorDe(a, hoje).email, email),
    esportivo: a.ativo,
  };
}

type Conteudo = { modalidade: string; unidades: string[] };

/** Se a jogada ou o vídeo é da modalidade e da unidade do atleta. Sem unidades = todas. */
export function conteudoEhDoAtleta(c: Conteudo, a: { modalidades: string[]; unidades: string[] }) {
  return (
    a.modalidades.includes(c.modalidade) && (c.unidades.length === 0 || c.unidades.some((u) => a.unidades.includes(u)))
  );
}
