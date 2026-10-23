// Mesma resposta pra e-mail inexistente, senha errada e conta bloqueada, pra
// não revelar quais e-mails são administradores.
export const MENSAGEM_LOGIN_FALHOU =
  "Não foi possível entrar. Confira o e-mail e a senha. Depois de 5 tentativas erradas, o acesso fica bloqueado por 15 minutos.";

// Hash bcrypt de um texto aleatório descartado: quando o e-mail não existe,
// a senha é comparada com ele só pra resposta levar o mesmo tempo.
export const HASH_SEM_USUARIO = "$2b$10$FqGHOXFvr8wY98eY5D8.SeG6ixN9OYYoP78kEDJ6J3cEwe2Y9gMSG";
