import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { VideosAdminLista } from "@/components/VideosAdminLista";
import { botaoPrimario, CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function AdminVideosPage() {
  await exigirPagina("videos");
  const videos = await prisma.video.findMany({
    orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
    select: { id: true, titulo: true, youtubeId: true, ativo: true },
  });

  return (
    <div>
      <CabecalhoPagina
        titulo="Vídeos"
        acoes={
          <Link
            href="/admin/videos/novo"
            className={botaoPrimario}
          >
            Novo vídeo
          </Link>
        }
      />
      <VideosAdminLista videos={videos} />
    </div>
  );
}
