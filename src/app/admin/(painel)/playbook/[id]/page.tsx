import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CabecalhoPagina, cartao, tituloSecao } from "@/components/AdminUi";
import { JogadaForm } from "@/components/playbook/JogadaForm";
import { lerDesenho, type Modalidade, type Unidade } from "@/lib/playbook";
import { desenhoInicial, FORMACOES } from "@/lib/playbookFormacoes";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const quando = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export default async function EditarJogadaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ salva?: string; copia?: string }>;
}) {
  await exigirPagina("playbook");
  const { id } = await params;
  const { salva, copia } = await searchParams;
  const [jogada, usadas] = await Promise.all([
    prisma.jogada.findUnique({
      where: { id },
      include: { estudos: { include: { atleta: { select: { nome: true } } }, orderBy: { em: "desc" } } },
    }),
    prisma.jogada.findMany({ distinct: ["formacao"], select: { formacao: true }, take: 100 }),
  ]);
  if (!jogada) notFound();
  const estudaram = jogada.estudos.filter((e) => e.em >= jogada.atualizadoEm);

  const modalidade = (jogada.modalidade === "flag" ? "flag" : "fullpad") as Modalidade;
  const unidade = jogada.unidade as Unidade;
  const [data, hora] = quando.format(jogada.atualizadoEm).split(", ");
  const autor = jogada.atualizadoPor || jogada.criadoPor;
  const sugeridas = [...new Set([...usadas.map((u) => u.formacao), ...FORMACOES[modalidade].map((f) => f.nome)])]
    .map((f) => f.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "pt-BR"));

  return (
    <div>
      <CabecalhoPagina titulo={jogada.nome} voltar={{ href: `/admin/playbook?modalidade=${modalidade}`, rotulo: "Playbook" }}>
        {salva ? "Jogada salva no playbook." : copia ? "Cópia criada. Mude o que precisar e salve." : null}
      </CabecalhoPagina>
      <JogadaForm
        jogada={{
          id: jogada.id,
          nome: jogada.nome,
          modalidade,
          unidade,
          formacao: jogada.formacao,
          situacoes: jogada.situacoes,
          descricao: jogada.descricao,
          pronta: jogada.pronta,
          desenho: lerDesenho(jogada.desenho) ?? desenhoInicial(modalidade, unidade),
          atualizacao: `Atualizada em ${data} às ${hora}${autor ? ` por ${autor}` : ""}.`,
        }}
        formacoesConhecidas={sugeridas}
      />
      {jogada.pronta && (
        <section aria-labelledby="estudaram" className={`mt-6 p-5 ${cartao}`}>
          <h2 id="estudaram" className={tituloSecao}>
            Quem estudou ({estudaram.length})
          </h2>
          <p className="mt-1 text-[15px] text-painel-suave">
            {estudaram.length
              ? estudaram.map((e) => e.atleta.nome).join(", ")
              : "Ninguém marcou esta versão ainda. Quando a jogada muda, os atletas marcam de novo."}
          </p>
        </section>
      )}
    </div>
  );
}
