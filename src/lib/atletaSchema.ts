import { z } from "zod";
import { normalizarTelefone } from "./contato";
import { isValidCpf } from "./format";
import { competenciaValida, diaValido, hojeEmBrasilia } from "./mensalidades";

const vazioViraNulo = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const opcional = <T extends z.ZodType>(schema: T) => z.preprocess(vazioViraNulo, schema.nullable().default(null));

const nome = z.string().trim().min(3, "Escreva o nome completo.").max(120, "Nome muito longo.");
const cpf = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .refine(isValidCpf, "CPF inválido. Confira os números.");
const email = z.string().trim().toLowerCase().pipe(z.email("E-mail inválido."));
const telefone = z
  .string()
  .transform((v) => normalizarTelefone(v).replace(/^0/, ""))
  .refine((v) => v.length === 10 || v.length === 11, "Telefone inválido. Use DDD e número.");

// Só nome, categoria e primeiro mês são obrigatórios: dá pra cadastrar o time
// todo hoje e completar CPF e contato conforme cada um responde.
export const atletaSchema = z.object({
  nome,
  cpf: opcional(cpf),
  email: opcional(email),
  telefone: opcional(telefone),
  dataNascimento: opcional(
    z
      .string()
      .refine(diaValido, "Data inválida.")
      .refine((v) => v > "1930-01-01" && v <= hojeEmBrasilia(), "Confira o ano de nascimento.")
  ),
  responsavelNome: opcional(nome),
  responsavelCpf: opcional(cpf),
  responsavelEmail: opcional(email),
  responsavelTelefone: opcional(telefone),
  planoId: z.string().min(1, "Escolha a categoria."),
  valorEspecialCents: z.number().int().min(0).max(200_000, "Valor alto demais.").nullable().default(null),
  cobrarDesde: z.string().refine(competenciaValida, "Escolha o primeiro mês cobrado."),
  observacoes: opcional(z.string().trim().max(1000, "Observação muito longa.")),
  posicao: z.string().trim().max(40, "Posição muito longa.").default(""),
  modalidades: z.array(z.enum(["fullpad", "flag"])).max(2).default([]),
  unidades: z.array(z.enum(["ataque", "defesa", "especiais"])).max(3).default([]),
  aceitaWhatsapp: z.boolean().default(false),
});

export type DadosAtleta = z.infer<typeof atletaSchema>;

/** Primeira mensagem de cada campo, pra mostrar embaixo dele no formulário. */
export function errosPorCampo(erro: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const i of erro.issues) campos[String(i.path[0] ?? "")] ??= i.message;
  return campos;
}
