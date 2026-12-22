import { redirect } from "next/navigation";
import { CabecalhoPagina } from "@/components/AdminUi";
import { EnviarVideoForm } from "@/components/videoteca/EnviarVideoForm";
import { exigirPagina } from "@/lib/sessao";
import { videotecaLigada } from "@/lib/videoteca";

export const dynamic = "force-dynamic";

export default async function NovoVideoPage() {
  await exigirPagina("videoteca");
  if (!videotecaLigada()) redirect("/admin/videoteca");
  return (
    <div>
      <CabecalhoPagina titulo="Enviar vídeo" voltar={{ href: "/admin/videoteca", rotulo: "Vídeos de jogada" }}>
        Fica como rascunho até você publicar.
      </CabecalhoPagina>
      <EnviarVideoForm />
    </div>
  );
}
