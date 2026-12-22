import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Vídeos fechados. Ficam num depósito próprio do R2, SEM endereço público: há
// menores nas imagens. Cada pessoa recebe um endereço que vence em poucas horas.

const balde = () => process.env.R2_VIDEOS_BUCKET || null;
export const videotecaLigada = () => Boolean(balde() && process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID);

let cliente: S3Client | null = null;
function s3() {
  const local = process.env.NODE_ENV !== "production" ? process.env.R2_VIDEOS_ENDPOINT : undefined;
  return (cliente ??= new S3Client({
    region: "auto",
    endpoint: local || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    // Sem isto o endereço de envio exige um checksum que o navegador não manda.
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  }));
}

/** Endereço pro navegador enviar o arquivo direto, preso ao tipo e ao tamanho informados. */
export const enderecoDeEnvio = (chave: string, tipo: string, tamanho: number) =>
  getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: balde()!, Key: chave, ContentType: tipo, ContentLength: tamanho }),
    { expiresIn: 2 * 60 * 60, signableHeaders: new Set(["content-type", "content-length", "host"]) }
  );

export const enderecoParaAssistir = (chave: string) =>
  getSignedUrl(s3(), new GetObjectCommand({ Bucket: balde()!, Key: chave }), { expiresIn: 4 * 60 * 60 });

export async function tamanhoGuardado(chave: string): Promise<number | null> {
  try {
    return (await s3().send(new HeadObjectCommand({ Bucket: balde()!, Key: chave }))).ContentLength ?? null;
  } catch {
    return null;
  }
}

export const apagarVideo = (chave: string) => s3().send(new DeleteObjectCommand({ Bucket: balde()!, Key: chave }));
