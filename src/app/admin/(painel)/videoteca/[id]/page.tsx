import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/components/AdminUi";
import { EditorVideo } from "@/components/videoteca/EditorVideo";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";
import { enderecoParaAssistir, videotecaLigada } from "@/lib/videoteca";
import { lerDesenhoVideo } from "@/lib/videotecaSchema";

export const dynamic = "force-dynamic";

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirPagina("videoteca");
  const { id } = await params;
  const video = await prisma.videoTreino.findUnique({
    where: { id },
    include: { cortes: { orderBy: { inicioMs: "asc" }, include: { jogada: { select: { nome: true } } } } },
  });
  if (!video) notFound();
  const jogadas = await prisma.jogada.findMany({
    where: { modalidade: video.modalidade },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });
  return (
    <div>
      <CabecalhoPagina titulo={video.titulo} voltar={{ href: "/admin/videoteca", rotulo: "Vídeos de jogada" }} />
      <EditorVideo
        video={{
          id,
          titulo: video.titulo,
          descricao: video.descricao,
          modalidade: video.modalidade,
          unidades: video.unidades,
          publicado: video.publicado,
        }}
        endereco={video.enviado && videotecaLigada() ? await enderecoParaAssistir(video.chave) : null}
        jogadas={jogadas}
        cortes={video.cortes.map((c) => ({
          id: c.id,
          titulo: c.titulo,
          comentario: c.comentario,
          jogadaId: c.jogadaId,
          inicioMs: c.inicioMs,
          fimMs: c.fimMs,
          quadroMs: c.quadroMs,
          desenho: lerDesenhoVideo(c.desenho),
          jogada: c.jogada && { nome: c.jogada.nome, href: `/admin/playbook/${c.jogadaId}` },
        }))}
      />
    </div>
  );
}
