import Link from "next/link";
import { botaoPrimario, CabecalhoPagina, cartao, EstadoVazio, Selo } from "@/components/AdminUi";
import { rotuloModalidade, rotuloUnidade } from "@/lib/playbook";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";
import { videotecaLigada } from "@/lib/videoteca";

export const dynamic = "force-dynamic";

export default async function VideotecaPage() {
  await exigirPagina("videoteca");
  const videos = await prisma.videoTreino.findMany({
    orderBy: { criadoEm: "desc" },
    include: { _count: { select: { cortes: true } } },
  });
  const ligada = videotecaLigada();
  return (
    <div>
      <CabecalhoPagina
        titulo="Vídeos de jogada"
        acoes={
          ligada && (
            <Link href="/admin/videoteca/novo" className={botaoPrimario}>
              Enviar vídeo
            </Link>
          )
        }
      >
        Vídeos fechados, só para a comissão e os atletas.
      </CabecalhoPagina>
      <div className={cartao}>
        {videos.length === 0 ? (
          <EstadoVazio icone="playbook" titulo={ligada ? "Nenhum vídeo ainda" : "Falta configurar o depósito de vídeos"}>
            {ligada
              ? "Envie um jogo ou treino, marque os cortes e desenhe por cima."
              : "Crie um bucket privado no Cloudflare R2 e coloque o nome dele em R2_VIDEOS_BUCKET. O passo a passo está no README."}
          </EstadoVazio>
        ) : (
          <ul className="divide-y divide-painel-linha">
            {videos.map((v) => (
              <li key={v.id} className="relative flex items-center justify-between gap-3 px-5 py-4 hover:bg-painel-fundo">
                <div className="min-w-0">
                  <Link
                    href={`/admin/videoteca/${v.id}`}
                    className="break-words font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500"
                  >
                    {v.titulo}
                  </Link>
                  <p className="text-sm text-painel-suave">
                    {[rotuloModalidade(v.modalidade), v.unidades.map(rotuloUnidade).join(", ") || "Todas as unidades"].join(" · ")}
                    {v._count.cortes > 0 && ` · ${v._count.cortes} ${v._count.cortes === 1 ? "corte" : "cortes"}`}
                  </p>
                </div>
                <Selo tom={!v.enviado ? "alerta" : v.publicado ? "sucesso" : "neutro"}>
                  {!v.enviado ? "Envio incompleto" : v.publicado ? "Publicado" : "Rascunho"}
                </Selo>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
