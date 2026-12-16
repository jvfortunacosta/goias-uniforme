import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { NoticiaAdminForm } from "@/components/NoticiaAdminForm";
import { CabecalhoPagina } from "@/components/AdminUi";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function EditarNoticiaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirPagina("noticias");
  const { id } = await params;
  const noticia = await prisma.noticia.findUnique({ where: { id } });

  if (!noticia) notFound();

  return (
    <div>
      <CabecalhoPagina titulo="Editar notícia" voltar={{ href: "/admin/noticias", rotulo: "Notícias" }} />
      <NoticiaAdminForm
        noticiaInicial={{
          id: noticia.id,
          titulo: noticia.titulo,
          resumo: noticia.resumo,
          conteudo: noticia.conteudo,
          imagemUrl: noticia.imagemUrl,
          ativo: noticia.ativo,
          publicadoEm: noticia.publicadoEm.toISOString(),
        }}
      />
    </div>
  );
}
