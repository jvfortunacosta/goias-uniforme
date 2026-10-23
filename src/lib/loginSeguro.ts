// Mesma resposta pra e-mail inexistente, senha errada e conta bloqueada, pra
// não revelar quais e-mails são administradores.
// Curta pra caber numa linha na área reservada do formulário; a regra de
// bloqueio aparece fixa no texto de ajuda do campo de senha.
export const MENSAGEM_LOGIN_FALHOU = "Não foi possível entrar com esses dados.";

// Hash bcrypt de um texto aleatório descartado: quando o e-mail não existe,
// a senha é comparada com ele só pra resposta levar o mesmo tempo.
export const HASH_SEM_USUARIO = "$2b$10$FqGHOXFvr8wY98eY5D8.SeG6ixN9OYYoP78kEDJ6J3cEwe2Y9gMSG";
