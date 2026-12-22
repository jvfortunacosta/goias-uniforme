import { SECOES_ADMIN } from "./constants";

// Caminho de cada seção do admin e, pras rotas de API, a qual seção ela
// pertence (nem sempre bate com o nome da seção: as rotas de agenda ficam
// em /api/admin/jogos).
export const CAMINHO_SECAO: Record<string, string> = {
  mensalidades: "/admin/mensalidades",
  pedidos: "/admin/pedidos",
  produtos: "/admin/produtos",
  producao: "/admin/producao",
  config: "/admin/config",
  seletiva: "/admin/seletiva",
  noticias: "/admin/noticias",
  videos: "/admin/videos",
  agenda: "/admin/agenda",
  playbook: "/admin/playbook",
};

const SEGMENTO_PARA_SECAO: Record<string, string> = {
  mensalidades: "mensalidades",
  atletas: "mensalidades",
  acordos: "mensalidades",
  pedidos: "pedidos",
  produtos: "produtos",
  producao: "producao",
  config: "config",
  seletiva: "seletiva",
  noticias: "noticias",
  videos: "videos",
  agenda: "agenda",
  jogos: "agenda",
  playbook: "playbook",
  videoteca: "playbook",
};

// Rotas que qualquer admin autenticado pode usar, independente de permissão
// por seção (sair precisa funcionar pra qualquer conta, inclusive as restritas).
// O vazio é o Início, /admin, que só mostra o que a conta pode ver.
const SEGMENTOS_LIVRES = new Set(["logout", ""]);

// Rotas usadas por mais de uma seção: basta ter uma delas (o upload de imagem
// serve aos formulários de Produtos e de Notícias).
export const SEGMENTO_PARA_VARIAS_SECOES: Record<string, string[]> = {
  upload: ["produtos", "noticias"],
};

export function secaoDoCaminho(primeiroSegmento: string): string | null {
  if (SEGMENTOS_LIVRES.has(primeiroSegmento)) return null;
  return SEGMENTO_PARA_SECAO[primeiroSegmento] ?? "__desconhecida__";
}

/** Se a sessão pode usar a rota cujo primeiro segmento é este. */
export function podeAcessarSegmento(
  primeiroSegmento: string,
  isMaster: boolean,
  permissoes: string[]
): boolean {
  if (isMaster) return true;
  if (SEGMENTOS_LIVRES.has(primeiroSegmento)) return true;
  if (primeiroSegmento === "usuarios") return false;
  const varias = SEGMENTO_PARA_VARIAS_SECOES[primeiroSegmento];
  if (varias) return varias.some((s) => permissoes.includes(s));
  const secao = SEGMENTO_PARA_SECAO[primeiroSegmento];
  return secao !== undefined && permissoes.includes(secao);
}

/** Seções que a pessoa pode ver. Master vê todas. */
export function secoesPermitidas(isMaster: boolean, permissoes: string[]): string[] {
  return SECOES_ADMIN.map((s) => s.chave as string).filter((c) => isMaster || permissoes.includes(c));
}

export function primeiraSecaoPermitida(isMaster: boolean, permissoes: string[]): string {
  if (isMaster) return "/admin/pedidos";
  const permitida = SECOES_ADMIN.find((s) => permissoes.includes(s.chave));
  return permitida ? CAMINHO_SECAO[permitida.chave] : "/admin/login";
}
