import { z } from "zod";
import { atletaSchema } from "./atletaSchema";
import { ehMenor, hojeEmBrasilia } from "./mensalidades";
import { SENHA_ATLETA_MINIMA } from "./senha";

// O que o atleta preenche pelo convite. Aqui tudo que a cobrança e o acesso
// precisam é obrigatório, ao contrário do cadastro feito pela equipe.
export const cadastroSchema = atletaSchema
  .pick({
    nome: true,
    dataNascimento: true,
    cpf: true,
    email: true,
    telefone: true,
    responsavelNome: true,
    responsavelCpf: true,
    responsavelEmail: true,
    responsavelTelefone: true,
    planoId: true,
    unidades: true,
    posicao: true,
    aceitaWhatsapp: true,
  })
  .superRefine((d, ctx) => {
    const exigir = (campo: keyof typeof d, message: string) => {
      if (!d[campo]) ctx.addIssue({ code: "custom", path: [campo], message });
    };
    exigir("dataNascimento", "Informe a data de nascimento.");
    if (!d.dataNascimento) return;
    if (!ehMenor({ dataNascimento: d.dataNascimento }, hojeEmBrasilia())) {
      exigir("cpf", "Informe o CPF.");
      exigir("telefone", "Informe o WhatsApp.");
      exigir("email", "Informe o e-mail.");
      return;
    }
    exigir("responsavelNome", "Informe o nome do responsável.");
    exigir("responsavelCpf", "Informe o CPF do responsável.");
    exigir("responsavelTelefone", "Informe o WhatsApp do responsável.");
    exigir("responsavelEmail", "Informe o e-mail do responsável.");
    if (d.email && d.email === d.responsavelEmail) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "Use um e-mail diferente do e-mail do responsável, ou deixe vazio." });
    }
  });

// Curta o bastante pra decorar; as tentativas erradas são limitadas. O bcrypt
// só lê os primeiros 72 bytes.
export const senhaAtletaSchema = z
  .string({ error: "Crie uma senha." })
  .min(SENHA_ATLETA_MINIMA, `A senha precisa ter pelo menos ${SENHA_ATLETA_MINIMA} caracteres.`)
  .refine((s) => new TextEncoder().encode(s).length <= 72, "Use uma senha mais curta.");

export type DadosCadastro = z.infer<typeof cadastroSchema>;

/** Modalidades que a categoria inclui. O Academy treina fullpad. */
export function modalidadesDoPlano(planoId: string): ("fullpad" | "flag")[] {
  const lista: ("fullpad" | "flag")[] = [];
  if (/fullpad|academy/.test(planoId)) lista.push("fullpad");
  if (planoId.includes("flag")) lista.push("flag");
  return lista;
}
