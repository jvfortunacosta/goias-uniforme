import Link from "next/link";
import { notFound } from "next/navigation";
import { cartao, linkAcao, tituloSecao } from "@/components/AdminUi";
import { BotaoEstudei } from "@/components/atleta/BotaoEstudei";
import { JogadaPlayer } from "@/components/playbook/JogadaPlayer";
import { jogadaDoAtleta, situacaoDoEstudo } from "@/lib/conteudoAtleta";
import { DESENHO_VAZIO, lerDesenho, rotuloUnidade, type Modalidade } from "@/lib/playbook";
import { exigirAtleta } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

export default async function JogadaAtletaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ atleta?: string }>;
}) {
  const { acessos, acesso, pode } = await exigirAtleta("esportivo", (await searchParams).atleta);
  const { atleta } = acesso;
  const jogada = pode ? await jogadaDoAtleta((await params).id, atleta) : null;
  if (!jogada) notFound();
  const desenho = lerDesenho(jogada.desenho) ?? DESENHO_VAZIO;
  const minha = atleta.posicao.trim().toUpperCase();
  const comFuncao = desenho.jogadores.filter((j) => j.funcao);
  const ehMinha = (rotulo: string) => minha !== "" && rotulo.trim().toUpperCase() === minha;
  const ordenados = [...comFuncao.filter((j) => ehMinha(j.rotulo)), ...comFuncao.filter((j) => !ehMinha(j.rotulo))];

  return (
    <>
      <Link href={`/atleta/playbook${acessos.length > 1 ? `?atleta=${atleta.id}` : ""}`} className={`${linkAcao} -ml-2`}>
        Voltar às jogadas
      </Link>
      <h1 className="break-words font-heading text-2xl font-bold">{jogada.nome}</h1>
      <p className="mb-4 mt-1 text-[15px] text-painel-suave">
        {[rotuloUnidade(jogada.unidade), jogada.formacao, ...jogada.situacoes].filter(Boolean).join(" · ")}
      </p>
      <JogadaPlayer
        nome={jogada.nome}
        modalidade={jogada.modalidade as Modalidade}
        desenho={desenho}
        destaque={desenho.jogadores.find((j) => ehMinha(j.rotulo))?.id ?? null}
      />
      <BotaoEstudei jogadaId={jogada.id} atletaId={atleta.id} estudo={situacaoDoEstudo(jogada)} />
      {jogada.descricao && <p className={`mt-5 whitespace-pre-wrap p-5 text-[15px] ${cartao}`}>{jogada.descricao}</p>}
      {ordenados.length > 0 && (
        <section aria-labelledby="funcoes" className={`mt-5 ${cartao}`}>
          <h2 id="funcoes" className={`px-5 pt-5 ${tituloSecao}`}>
            Função de cada posição
          </h2>
          <dl className="mt-3 divide-y divide-painel-linha">
            {ordenados.map((j) => (
              <div key={j.id} className={`flex gap-4 px-5 py-3.5 last:rounded-b-2xl ${ehMinha(j.rotulo) ? "bg-painel-realce" : ""}`}>
                <dt className="w-14 shrink-0 font-bold">
                  {j.rotulo || "?"}
                  {ehMinha(j.rotulo) && <span className="block text-xs font-semibold text-forest-500">Você</span>}
                </dt>
                <dd className="min-w-0 break-words text-[15px]">{j.funcao}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}
