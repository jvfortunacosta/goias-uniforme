// Telefones chegam em vários formatos ("62 99999-9999", "(62)999999999",
// "+55 62 ..."). Estas funções só normalizam pra exibir e montar links, sem
// tocar no banco.

/** Só os dígitos, sem o 55 do Brasil quando vier junto. */
export function normalizarTelefone(telefone: string) {
  return telefone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
}

export function formatarTelefone(telefone: string) {
  const d = normalizarTelefone(telefone).replace(/^0/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return telefone;
}

/**
 * Link do WhatsApp com saudação pelo primeiro nome. `assunto` completa a frase
 * "Aqui é da equipe do Goiás F.A., ...".
 */
export function linkWhatsApp(
  telefone: string,
  nomeCompleto: string,
  assunto = "sobre a sua inscrição na seletiva"
) {
  const primeiroNome = nomeCompleto.trim().split(/\s+/)[0] ?? "";
  const nome = primeiroNome.charAt(0).toUpperCase() + primeiroNome.slice(1).toLowerCase();
  const mensagem = `Olá, ${nome}! Aqui é da equipe do Goiás F.A., ${assunto}.`;
  return linkWhatsAppCom(telefone, mensagem);
}

/** Link do WhatsApp com a mensagem inteira já escrita. */
export function linkWhatsAppCom(telefone: string, mensagem: string) {
  const d = normalizarTelefone(telefone).replace(/^0/, "");
  if (d.length !== 10 && d.length !== 11) return null;
  return `https://wa.me/55${d}?text=${encodeURIComponent(mensagem)}`;
}

export function formatarCpf(cpf: string) {
  const d = cpf.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf;
}
