import { prisma } from "@/lib/prisma";
import { CabecalhoPagina } from "@/components/AdminUi";
import { JogadaForm } from "@/components/playbook/JogadaForm";
import { type Modalidade, type Unidade } from "@/lib/playbook";
import { desenhoInicial, FORMACOES } from "@/lib/playbookFormacoes";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function NovaJogadaPage({
  searchParams,
}: {
  searchParams: Promise<{ modalidade?: string; unidade?: string }>;
}) {
  await exigirPagina("playbook");
  const params = await searchParams;
  const modalidade: Modalidade = params.modalidade === "flag" ? "flag" : "fullpad";
  const unidade: Unidade =
    params.unidade === "defesa" || params.unidade === "especiais" ? params.unidade : "ataque";
  const usadas = await prisma.jogada.findMany({ distinct: ["formacao"], select: { formacao: true }, take: 100 });

  return (
    <div>
      <CabecalhoPagina titulo="Nova jogada" voltar={{ href: `/admin/playbook?modalidade=${modalidade}`, rotulo: "Playbook" }} />
      <JogadaForm
        jogada={{
          nome: "",
          modalidade,
          unidade,
          formacao: "",
          situacoes: [],
          descricao: "",
          pronta: false,
          desenho: desenhoInicial(modalidade, unidade),
        }}
        formacoesConhecidas={formacoesSugeridas(usadas.map((u) => u.formacao))}
      />
    </div>
  );
}

function formacoesSugeridas(usadas: string[]): string[] {
  const todas = [...usadas, ...FORMACOES.fullpad.map((f) => f.nome), ...FORMACOES.flag.map((f) => f.nome)];
  return [...new Set(todas.map((f) => f.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
