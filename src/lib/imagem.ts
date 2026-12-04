// Identifica o tipo da imagem pelos primeiros bytes do arquivo (assinatura),
// em vez de confiar no tipo informado pelo navegador.
export type TipoImagem = "image/jpeg" | "image/png" | "image/webp";

export const EXTENSAO_POR_TIPO: Record<TipoImagem, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function comeca(bytes: Uint8Array, assinatura: number[], deslocamento = 0) {
  return assinatura.every((b, i) => bytes[deslocamento + i] === b);
}

export function detectarTipoImagem(bytes: Uint8Array): TipoImagem | null {
  if (comeca(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (comeca(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // RIFF....WEBP
  if (comeca(bytes, [0x52, 0x49, 0x46, 0x46]) && comeca(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}
