import { CabecalhoPagina, cartao, tituloSecao } from "@/components/AdminUi";
import { AprovarCadastro } from "@/components/AprovarCadastro";
import { LinkDeConvite } from "@/components/LinkDeConvite";
import { opcoesDoFormulario } from "@/lib/atletaForm";
import { cadastrosParaAprovar, conviteAtual } from "@/lib/convite";
import { formatDataHora } from "@/lib/format";
import { competenciaDoDia, hojeEmBrasilia, somarMeses } from "@/lib/mensalidades";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function ConvitePage() {
  await exigirPagina("atletas");
  const hoje = hojeEmBrasilia();
  const [convite, cadastros, { planos, meses }] = await Promise.all([
    conviteAtual(),
    cadastrosParaAprovar(),
    opcoesDoFormulario(hoje),
  ]);
  const atual = competenciaDoDia(hoje);
  return (
    <div className="max-w-3xl">
      <CabecalhoPagina titulo="Convite" voltar={{ href: "/admin/atletas", rotulo: "Atletas" }}>
        O atleta preenche os próprios dados e você confere antes de ele entrar no time.
      </CabecalhoPagina>
      <LinkDeConvite token={convite?.token ?? null} validade={convite ? formatDataHora(convite.expiraEm) : null} />
      <h2 className={`mb-3 mt-8 ${tituloSecao}`}>Para aprovar{cadastros.length > 0 && ` (${cadastros.length})`}</h2>
      {cadastros.length === 0 ? (
        <p className={`p-5 text-[15px] text-painel-suave ${cartao}`}>Nenhum cadastro esperando.</p>
      ) : (
        <ul className="space-y-4">
          {cadastros.map((c) => (
            <li key={c.id}>
              <AprovarCadastro
                cadastro={{ ...c, criadoEm: formatDataHora(c.criadoEm) }}
                planos={planos}
                meses={meses.filter((m) => m >= atual)}
                mesPadrao={somarMeses(atual, 1)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
