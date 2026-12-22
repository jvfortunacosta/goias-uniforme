import { z } from "zod";

// Formato dos vídeos, cortes e desenhos. Serve ao servidor e ao navegador.

export const TIPOS_VIDEO: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
export const TAMANHO_MAXIMO = 1024 * 1024 * 1024;
export const CORES_DESENHO = ["#ffd400", "#ff3b30", "#ffffff", "#22c1ff"] as const;

export const videoSchema = z.object({
  titulo: z.string().trim().min(1, "Dê um título para o vídeo.").max(100, "Título muito longo."),
  descricao: z.string().trim().max(1000).default(""),
  modalidade: z.enum(["fullpad", "flag"]),
  unidades: z.array(z.enum(["ataque", "defesa", "especiais"])).max(3).default([]),
});
export const novoVideoSchema = videoSchema.extend({
  tipo: z.string().refine((t) => t in TIPOS_VIDEO, "Use um vídeo MP4, MOV ou WebM."),
  tamanhoBytes: z.number().int().min(1).max(TAMANHO_MAXIMO, "O vídeo passa de 1 GB. Corte ou diminua a qualidade."),
});

// Posição de 0 a 1 em relação ao quadro, pra servir em qualquer tamanho de tela.
const posicao = z.number().min(0).max(1).transform((n) => Math.round(n * 10_000) / 10_000);
export const desenhoVideoSchema = z
  .array(
    z.object({
      cor: z.enum(CORES_DESENHO),
      seta: z.boolean(),
      pontos: z.array(z.tuple([posicao, posicao])).min(2).max(200),
    })
  )
  .max(30);
export type DesenhoVideo = z.infer<typeof desenhoVideoSchema>;

const instante = z.number().int().min(0).max(12 * 60 * 60 * 1000);
export const corteSchema = z
  .object({
    titulo: z.string().trim().min(1, "Dê um nome para o corte.").max(80, "Nome muito longo."),
    comentario: z.string().trim().max(2000).default(""),
    jogadaId: z.string().max(40).nullable().default(null),
    inicioMs: instante,
    fimMs: instante,
    quadroMs: instante.nullable().default(null),
    desenho: desenhoVideoSchema.default([]),
  })
  .refine((c) => c.fimMs > c.inicioMs, "O fim do corte precisa vir depois do começo.")
  .refine((c) => c.quadroMs === null || (c.quadroMs >= c.inicioMs && c.quadroMs <= c.fimMs), "O desenho precisa estar dentro do corte.")
  .refine((c) => (c.quadroMs === null) === (c.desenho.length === 0), "Desenho incompleto. Refaça ou limpe o desenho.");

export type Corte = {
  id: string;
  titulo: string;
  comentario: string;
  jogadaId: string | null;
  inicioMs: number;
  fimMs: number;
  quadroMs: number | null;
  desenho: DesenhoVideo;
};

export function lerDesenhoVideo(valor: unknown): DesenhoVideo {
  const r = desenhoVideoSchema.safeParse(valor);
  return r.success ? r.data : [];
}

export function relogio(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
