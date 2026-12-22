import Link from "next/link";
import { cartao } from "@/components/AdminUi";
import { motivoSemConteudo, SemConteudo } from "@/components/atleta/SemConteudo";
import { videosDoAtleta } from "@/lib/conteudoAtleta";
import { rotuloModalidade } from "@/lib/playbook";
import { exigirAtleta } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

export default async function VideosAtletaPage({ searchParams }: { searchParams: Promise<{ atleta?: string }> }) {
  const { acessos, acesso, pode } = await exigirAtleta("esportivo", (await searchParams).atleta);
  const { atleta } = acesso;
  const motivo = motivoSemConteudo(pode, atleta);
  const videos = motivo ? [] : await videosDoAtleta(atleta);
  return (
    <>
      <h1 className="font-heading text-2xl font-bold">Vídeos</h1>
      <p className="mb-5 mt-1 text-[15px] text-painel-suave">Só para o time. Não grave nem compartilhe: há menores nas imagens.</p>
      {motivo || videos.length === 0 ? (
        <SemConteudo titulo="Nenhum vídeo para mostrar">{motivo ?? "Quando a comissão publicar, ele aparece aqui."}</SemConteudo>
      ) : (
        <ul className={`divide-y divide-painel-linha ${cartao}`}>
          {videos.map((v) => (
            <li key={v.id}>
              <Link
                href={`/atleta/videos/${v.id}${acessos.length > 1 ? `?atleta=${atleta.id}` : ""}`}
                className="block px-5 py-4 hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest-500"
              >
                <span className="font-semibold">{v.titulo}</span>
                <span className="mt-0.5 block text-sm text-painel-suave">
                  {rotuloModalidade(v.modalidade)}, {dia.format(v.criadoEm)}
                  {v._count.cortes > 0 && `, ${v._count.cortes} ${v._count.cortes === 1 ? "corte" : "cortes"}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
