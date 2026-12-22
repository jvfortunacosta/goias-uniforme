// Regra de senha dos usuários do admin (vale pra senhas novas e trocas).
export const SENHA_MINIMA = 12;
export const MENSAGEM_SENHA_CURTA = `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;

// Atleta e responsável: a conta mostra bem menos que o painel.
export const SENHA_ATLETA_MINIMA = 8;

// Sem caracteres parecidos (0/O, 1/l/I) pra facilitar quem digita a senha.
const ALFABETO = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Senha aleatória com o gerador criptográfico (navegador e servidor). */
export function gerarSenhaAleatoria(tamanho = 16): string {
  const limite = 256 - (256 % ALFABETO.length);
  const resultado: string[] = [];
  while (resultado.length < tamanho) {
    const bytes = crypto.getRandomValues(new Uint8Array(tamanho * 2));
    for (const b of bytes) {
      // Descarta bytes acima do limite pra não favorecer nenhum caractere.
      if (b < limite && resultado.length < tamanho) resultado.push(ALFABETO[b % ALFABETO.length]);
    }
  }
  return resultado.join("");
}
