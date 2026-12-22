import { cartao, EstadoVazio } from "@/components/AdminUi";

/** Por que o atleta não vê jogadas nem vídeos, ou null se ele pode ver. */
export function motivoSemConteudo(pode: boolean, a: { modalidades: string[]; unidades: string[] }) {
  if (!pode) return "O acesso é só para atletas ativos. Se você voltou a treinar, fale com a equipe.";
  if (a.modalidades.length === 0 || a.unidades.length === 0) {
    return "Falta marcar no seu cadastro se você joga no ataque, na defesa ou no special teams. Peça para a equipe.";
  }
  return null;
}

export function SemConteudo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className={cartao}>
      <EstadoVazio icone="playbook" titulo={titulo}>
        {children}
      </EstadoVazio>
    </div>
  );
}
