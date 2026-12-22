export const TAMANHOS_MASCULINO = [
  "PP",
  "P",
  "M",
  "G",
  "GG",
  "XG",
  "EXG",
  "EXGG",
] as const;

export const TAMANHOS_FEMININO = ["PPF", "PF", "MF", "GF", "GGF", "XGF"] as const;

export const ORDEM_TAMANHOS = [...TAMANHOS_MASCULINO, ...TAMANHOS_FEMININO] as const;

export const SECOES_ADMIN = [
  { chave: "mensalidades", label: "Mensalidades e atletas" },
  { chave: "pedidos", label: "Pedidos" },
  { chave: "produtos", label: "Produtos" },
  { chave: "producao", label: "Resumo de produção" },
  { chave: "config", label: "Abrir e fechar vendas" },
  { chave: "seletiva", label: "Seletiva" },
  { chave: "noticias", label: "Notícias" },
  { chave: "videos", label: "Vídeos" },
  { chave: "agenda", label: "Agenda" },
  { chave: "playbook", label: "Playbook, prancheta e vídeos de jogada" },
] as const;

export const STATUS_LABELS: Record<string, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  aguardando_pix: "Aguardando pagamento (Pix)",
  processando: "Processando pagamento",
  pago: "Pago",
  recusado: "Recusado",
  estornado: "Estornado",
};

export const CATEGORIAS_PRODUTO = [
  { valor: "jersey", label: "Jersey" },
  { valor: "regata", label: "Regata" },
  { valor: "camiseta", label: "Camiseta" },
  { valor: "agasalho", label: "Agasalho" },
  { valor: "bone", label: "Boné" },
  { valor: "acessorio", label: "Acessório" },
  { valor: "outro", label: "Outro" },
] as const;

export function rotuloCategoria(valor: string) {
  return CATEGORIAS_PRODUTO.find((c) => c.valor === valor)?.label ?? valor;
}

// Seções do admin agrupadas como no menu (usado nas permissões de usuário).
export const GRUPOS_SECOES_ADMIN = [
  { titulo: "Equipe", chaves: ["mensalidades"] },
  { titulo: "Loja", chaves: ["pedidos", "produtos", "producao", "config"] },
  { titulo: "Seletiva", chaves: ["seletiva"] },
  { titulo: "Site", chaves: ["noticias", "videos", "agenda"] },
  { titulo: "Comissão técnica", chaves: ["playbook"] },
] as const;
