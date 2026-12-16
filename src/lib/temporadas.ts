const PRIMEIRA = 2025;

/**
 * Temporadas da agenda, da mais nova pra mais antiga. A partir de outubro já
 * entra a do ano seguinte, pra dar tempo de cadastrar os jogos.
 * @param hoje dia em Brasília, "2026-12-16"
 * @param comJogos temporadas que já têm jogo e precisam aparecer de qualquer jeito
 */
export function temporadasDaAgenda(hoje: string, comJogos: string[] = []): string[] {
  const [ano, mes] = hoje.split("-").map(Number);
  const ultima = mes >= 10 ? ano + 1 : ano;
  const anos = Array.from({ length: ultima - PRIMEIRA + 1 }, (_, i) => String(PRIMEIRA + i));
  return [...new Set([...anos, ...comJogos])].sort().reverse();
}
