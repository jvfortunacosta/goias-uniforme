import Link from "next/link";
import { botaoSecundario, Selo } from "@/components/AdminUi";
import { motivoSemConteudo, SemConteudo } from "@/components/atleta/SemConteudo";
import { CampoJogada } from "@/components/playbook/CampoJogada";
import { jogadasDoAtleta, situacaoDoEstudo } from "@/lib/conteudoAtleta";
import { pdfDosAtletasLiberado } from "@/lib/pdfDosAtletas";
import { DESENHO_VAZIO, lerDesenho, rotuloUnidade, type Modalidade } from "@/lib/playbook";
import { exigirAtleta } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

export default async function PlaybookAtletaPage({ searchParams }: { searchParams: Promise<{ atleta?: string }> }) {
  const { acessos, acesso, pode } = await exigirAtleta("esportivo", (await searchParams).atleta);
  const { atleta } = acesso;
  const motivo = motivoSemConteudo(pode, atleta);
  const jogadas = motivo ? [] : await jogadasDoAtleta(atleta);
  const comPdf = jogadas.length > 0 && (await pdfDosAtletasLiberado());
  const estudadas = jogadas.filter((j) => situacaoDoEstudo(j) === "sim").length;
  const sufixo = acessos.length > 1 ? `?atleta=${atleta.id}` : "";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold">Jogadas</h1>
        {comPdf && <Link href={`/atleta/playbook/pdf${sufixo}`} className={botaoSecundario}>Gerar PDF</Link>}
      </div>
      <p className="mb-5 mt-1 text-[15px] text-painel-suave">
        {jogadas.length > 0 ? `Você estudou ${estudadas} de ${jogadas.length}.` : "O playbook da sua unidade."}
      </p>
      {motivo ? (
        <SemConteudo titulo="Nenhuma jogada para mostrar">{motivo}</SemConteudo>
      ) : jogadas.length === 0 ? (
        <SemConteudo titulo="Nenhuma jogada pronta ainda">Quando a comissão liberar, ela aparece aqui.</SemConteudo>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {jogadas.map((j) => {
            const estudo = situacaoDoEstudo(j);
            return (
              <li key={j.id} className="relative overflow-hidden rounded-xl border border-painel-linha bg-white hover:shadow-md">
                <CampoJogada
                  modalidade={j.modalidade as Modalidade}
                  desenho={lerDesenho(j.desenho) ?? DESENHO_VAZIO}
                  titulo=""
                  aria-hidden="true"
                  className={`block w-full bg-[#f4f8f3] ${j.modalidade === "flag" ? "aspect-[4/3]" : "aspect-[16/9]"}`}
                />
                <div className="flex items-start justify-between gap-2 border-t border-painel-linha px-4 py-3">
                  <div>
                    <Link
                      href={`/atleta/playbook/${j.id}${sufixo}`}
                      className="font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-forest-500"
                    >
                      {j.nome}
                    </Link>
                    <p className="mt-0.5 text-sm text-painel-suave">
                      {[rotuloUnidade(j.unidade), j.formacao].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <Selo tom={estudo === "sim" ? "sucesso" : estudo === "mudou" ? "alerta" : "neutro"}>
                    {estudo === "sim" ? "Estudei" : estudo === "mudou" ? "Mudou" : "Estudar"}
                  </Selo>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
