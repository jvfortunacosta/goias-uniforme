import { getConfiguracaoLoja } from "@/lib/loja";
import { CabecalhoPagina } from "@/components/AdminUi";
import { JanelaAberturaControle } from "@/components/JanelaAberturaControle";

export const dynamic = "force-dynamic";

export default async function ConfigLojaPage() {
  const config = await getConfiguracaoLoja();
  return (
    <div className="max-w-3xl">
      <CabecalhoPagina titulo="Abrir e fechar vendas" />
      <JanelaAberturaControle
        tipo="loja"
        aberta={config.vendasAbertas}
        dataLimite={config.dataLimite?.toISOString() ?? null}
        mensagem={config.mensagemEncerramento}
      />
    </div>
  );
}
