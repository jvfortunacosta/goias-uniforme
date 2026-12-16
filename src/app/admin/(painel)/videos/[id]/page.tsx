import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { VideoAdminForm } from "@/components/VideoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function EditarVideoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirPagina("videos");
  const { id } = await params;
  const video = await prisma.video.findUnique({ where: { id } });

  if (!video) notFound();

  return (
    <div>
      <CabecalhoPagina titulo="Editar vídeo" voltar={{ href: "/admin/videos", rotulo: "Vídeos" }} />
      <VideoAdminForm
        videoInicial={{
          id: video.id,
          titulo: video.titulo,
          youtubeUrl: video.youtubeId,
          ordem: video.ordem,
          ativo: video.ativo,
        }}
      />
    </div>
  );
}
