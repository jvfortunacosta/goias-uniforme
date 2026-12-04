import { getConfiguracaoLoja } from "@/lib/loja";
import { JanelaAberturaControle } from "@/components/JanelaAberturaControle";

export const dynamic = "force-dynamic";

export default async function ConfigLojaPage() {
  const config = await getConfiguracaoLoja();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
        Configuração da loja
      </h1>
      <JanelaAberturaControle
        tipo="loja"
        aberta={config.vendasAbertas}
        dataLimite={config.dataLimite?.toISOString() ?? null}
        mensagem={config.mensagemEncerramento}
      />
    </div>
  );
}
