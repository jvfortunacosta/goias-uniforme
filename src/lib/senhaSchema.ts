import { z } from "zod";
import { MENSAGEM_SENHA_CURTA, SENHA_MINIMA } from "./senha";

// Validação da senha nas rotas do admin (separado pra não levar o zod pro navegador).
export const senhaAdminSchema = z.string().min(SENHA_MINIMA, MENSAGEM_SENHA_CURTA).max(200);
