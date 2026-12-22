import Link from "next/link";
import { notFound } from "next/navigation";
import { linkAcao } from "@/components/AdminUi";
import { SemConteudo } from "@/components/atleta/SemConteudo";
import { VideoComCortes } from "@/components/videoteca/VideoComCortes";
import { conteudoEhDoAtleta } from "@/lib/acessoAtletaRegras";
import { videoDoAtleta } from "@/lib/conteudoAtleta";
import { exigirAtleta } from "@/lib/sessaoAtleta";
import { enderecoParaAssistir, videotecaLigada } from "@/lib/videoteca";
import { lerDesenhoVideo } from "@/lib/videotecaSchema";

export const dynamic = "force-dynamic";

export default async function VideoAtletaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ atleta?: string }>;
}) {
  const { acessos, acesso, pode } = await exigirAtleta("esportivo", (await searchParams).atleta);
  const { atleta } = acesso;
  const video = pode ? await videoDoAtleta((await params).id, atleta) : null;
  if (!video) notFound();
  const sufixo = acessos.length > 1 ? `?atleta=${atleta.id}` : "";

  return (
    <>
      <Link href={`/atleta/videos${sufixo}`} className={`${linkAcao} -ml-2`}>
        Voltar aos vídeos
      </Link>
      <h1 className="mb-4 break-words font-heading text-2xl font-bold">{video.titulo}</h1>
      {videotecaLigada() ? (
        <VideoComCortes
          endereco={await enderecoParaAssistir(video.chave)}
          cortes={video.cortes.map(({ jogada, ...c }) => ({
            id: c.id,
            titulo: c.titulo,
            comentario: c.comentario,
            jogadaId: c.jogadaId,
            inicioMs: c.inicioMs,
            fimMs: c.fimMs,
            quadroMs: c.quadroMs,
            desenho: lerDesenhoVideo(c.desenho),
            // O link só aparece se o atleta também pode abrir a jogada.
            jogada:
              jogada?.pronta && conteudoEhDoAtleta({ modalidade: jogada.modalidade, unidades: [jogada.unidade] }, atleta)
                ? { nome: jogada.nome, href: `/atleta/playbook/${jogada.id}${sufixo}` }
                : null,
          }))}
        />
      ) : (
        <SemConteudo titulo="Vídeo indisponível agora">Tente de novo mais tarde.</SemConteudo>
      )}
      {video.descricao && <p className="mt-5 whitespace-pre-wrap text-[15px]">{video.descricao}</p>}
    </>
  );
}
