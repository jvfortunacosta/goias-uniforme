import { prisma } from "@/lib/prisma";
import { VideoAdminForm } from "@/components/VideoAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function NovoVideoPage() {
  await exigirPagina("videos");
  // Vídeo novo entra no fim da lista; a ordem muda arrastando na listagem.
  const ultimo = await prisma.video.aggregate({ _max: { ordem: true } });
  return (
    <div>
      <CabecalhoPagina titulo="Novo vídeo" voltar={{ href: "/admin/videos", rotulo: "Vídeos" }} />
      <VideoAdminForm ordemInicial={(ultimo._max.ordem ?? -1) + 1} />
    </div>
  );
}
