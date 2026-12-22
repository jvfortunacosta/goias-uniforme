// Campos do formulário de atleta. Fora do componente porque a página, que roda
// no servidor, também usa os valores vazios.
export const CAMPOS_TEXTO = [
  "nome",
  "cpf",
  "email",
  "telefone",
  "dataNascimento",
  "responsavelNome",
  "responsavelCpf",
  "responsavelEmail",
  "responsavelTelefone",
  "planoId",
  "valorEspecial",
  "cobrarDesde",
  "observacoes",
  "posicao",
] as const;
export type Campo = (typeof CAMPOS_TEXTO)[number];
export type AtletaFormData = Record<Campo, string>;

/** Campos de marcar, fora dos de texto. */
export type AtletaMarcacoes = { modalidades: string[]; unidades: string[]; aceitaWhatsapp: boolean };
export const MARCACOES_VAZIAS: AtletaMarcacoes = { modalidades: [], unidades: [], aceitaWhatsapp: false };

export const ATLETA_VAZIO = Object.fromEntries(CAMPOS_TEXTO.map((c) => [c, ""])) as AtletaFormData;
