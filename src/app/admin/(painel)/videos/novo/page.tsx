import { prisma } from "@/lib/prisma";
import { VideoAdminForm } from "@/components/VideoAdminForm";

export const dynamic = "force-dynamic";

export default async function NovoVideoPage() {
  // Vídeo novo entra no fim da lista; a ordem muda arrastando na listagem.
  const ultimo = await prisma.video.aggregate({ _max: { ordem: true } });
  return (
    <div>
      <h1 className="mb-6 font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
        Novo vídeo
      </h1>
      <VideoAdminForm ordemInicial={(ultimo._max.ordem ?? -1) + 1} />
    </div>
  );
}
