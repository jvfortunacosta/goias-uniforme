import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { VideosAdminLista } from "@/components/VideosAdminLista";

export const dynamic = "force-dynamic";

export default async function AdminVideosPage() {
  const videos = await prisma.video.findMany({
    orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
    select: { id: true, titulo: true, youtubeId: true, ativo: true },
  });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Vídeos
        </h1>
        <Link
          href="/admin/videos/novo"
          className="inline-flex min-h-11 items-center rounded-md bg-forest-700 px-4 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2"
        >
          Novo vídeo
        </Link>
      </div>
      <VideosAdminLista videos={videos} />
    </div>
  );
}
