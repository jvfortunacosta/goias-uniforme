// Depois do login, o parâmetro ?from= decide pra onde a pessoa vai. Como ele
// vem da URL, qualquer um pode montar um link apontando pra fora do site.
// Só aceitamos caminhos internos do próprio admin.
export function destinoAposLogin(from: string | null | undefined, padrao: string): string {
  if (!from) return padrao;
  const valor = from.trim();
  const caminhoDoAdmin = /^\/admin(?:[/?#]|$)/.test(valor);
  const temCaractereSuspeito = /[\\\s]/.test(valor);
  if (!caminhoDoAdmin || temCaractereSuspeito || valor.startsWith("/admin/login")) return padrao;
  return valor;
}
