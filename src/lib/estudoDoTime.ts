import { conteudoEhDoAtleta } from "./acessoAtletaRegras";

// Quem estudou e quem falta, em cada jogada pronta. Sem banco, pra dar pra testar.

type Atleta = { id: string; nome: string; modalidades: string[]; unidades: string[] };
type Jogada = { id: string; nome: string; modalidade: string; unidade: string; atualizadoEm: Date };
type Estudo = { atletaId: string; jogadaId: string; em: Date };

/** Sem modalidade ou unidade marcada, o atleta não vê jogada nenhuma. */
export const semUnidade = (a: Pick<Atleta, "modalidades" | "unidades">) => a.modalidades.length === 0 || a.unidades.length === 0;

/** Recebe só atletas ativos e jogadas prontas. */
export function contarEstudos<A extends Atleta, J extends Jogada>(atletas: A[], jogadas: J[], estudos: Estudo[]) {
  const quando = new Map(estudos.map((e) => [`${e.atletaId} ${e.jogadaId}`, e.em]));
  const porJogada = jogadas
    .map((jogada) => {
      const doGrupo = atletas.filter((a) => conteudoEhDoAtleta({ modalidade: jogada.modalidade, unidades: [jogada.unidade] }, a));
      // Jogada que mudou depois do estudo conta como falta, igual na tela do atleta.
      const faltam = doGrupo.filter((a) => {
        const em = quando.get(`${a.id} ${jogada.id}`);
        return !em || jogada.atualizadoEm > em;
      });
      return { jogada, total: doGrupo.length, feitos: doGrupo.length - faltam.length, faltam };
    })
    .sort((a, b) => b.faltam.length - a.faltam.length || a.jogada.nome.localeCompare(b.jogada.nome, "pt-BR"));
  const porAtleta = atletas
    .map((atleta) => ({
      atleta,
      total: porJogada.filter((p) => conteudoEhDoAtleta({ modalidade: p.jogada.modalidade, unidades: [p.jogada.unidade] }, atleta)).length,
      faltam: porJogada.filter((p) => p.faltam.some((f) => f.id === atleta.id)).map((p) => p.jogada),
    }))
    .filter((p) => p.faltam.length > 0)
    .sort((a, b) => b.faltam.length - a.faltam.length || a.atleta.nome.localeCompare(b.atleta.nome, "pt-BR"));
  const total = porJogada.reduce((n, p) => n + p.total, 0);
  const feitos = porJogada.reduce((n, p) => n + p.feitos, 0);
  return { porJogada, porAtleta, total, feitos, porcento: total ? Math.floor((100 * feitos) / total) : 0 };
}

export function haQuanto(em: Date, agora = new Date()): string {
  const min = Math.max(0, Math.floor((agora.getTime() - em.getTime()) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.floor(min / 60)} h`;
  const dias = Math.floor(min / 1440);
  return dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}
