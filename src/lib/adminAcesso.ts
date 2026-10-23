import { SECOES_ADMIN } from "./constants";

// Caminho de cada seção do admin e, pras rotas de API, a qual seção ela
// pertence (nem sempre bate com o nome da seção: as rotas de agenda ficam
// em /api/admin/jogos).
export const CAMINHO_SECAO: Record<string, string> = {
  pedidos: "/admin/pedidos",
  produtos: "/admin/produtos",
  producao: "/admin/producao",
  config: "/admin/config",
  seletiva: "/admin/seletiva",
  noticias: "/admin/noticias",
  videos: "/admin/videos",
  agenda: "/admin/agenda",
};

const SEGMENTO_PARA_SECAO: Record<string, string> = {
  pedidos: "pedidos",
  produtos: "produtos",
  producao: "producao",
  config: "config",
  seletiva: "seletiva",
  noticias: "noticias",
  videos: "videos",
  agenda: "agenda",
  jogos: "agenda",
};

// Rotas que qualquer admin autenticado pode usar, independente de permissão
// por seção (ex: upload de imagem é usado tanto por Produtos quanto Notícias;
// sair precisa funcionar pra qualquer conta, inclusive as restritas).
const SEGMENTOS_LIVRES = new Set(["upload", "logout"]);

export function secaoDoCaminho(primeiroSegmento: string): string | null {
  if (SEGMENTOS_LIVRES.has(primeiroSegmento)) return null;
  return SEGMENTO_PARA_SECAO[primeiroSegmento] ?? "__desconhecida__";
}

export function primeiraSecaoPermitida(isMaster: boolean, permissoes: string[]): string {
  if (isMaster) return "/admin/pedidos";
  const permitida = SECOES_ADMIN.find((s) => permissoes.includes(s.chave));
  return permitida ? CAMINHO_SECAO[permitida.chave] : "/admin/login";
}
