import Link from "next/link";
import { botaoPrimario, CabecalhoPagina, cartao, EstadoVazio } from "@/components/AdminUi";
import { AtletasLista } from "@/components/AtletasLista";
import { Icone } from "@/components/Icone";
import { hojeEmBrasilia } from "@/lib/mensalidades";
import { carregarAtletas } from "@/lib/mensalidadesPainel";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function AtletasPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await exigirPagina("atletas");
  const [{ ver }, atletas] = await Promise.all([searchParams, carregarAtletas(hojeEmBrasilia())]);
  const aba = ver === "incompletos" || ver === "inativos" ? ver : "ativos";
  return (
    <div>
      <CabecalhoPagina
        titulo="Atletas"
        acoes={
          atletas.length > 0 && (
            <Link href="/admin/atletas/novo" className={botaoPrimario}>
              <Icone nome="adicionar" className="h-[18px] w-[18px]" />
              Cadastrar atleta
            </Link>
          )
        }
      />
      {atletas.length === 0 ? (
        <div className={cartao}>
          <EstadoVazio
            icone="atletas"
            titulo="Nenhum atleta cadastrado"
            acoes={
              <Link href="/admin/atletas/novo" className={botaoPrimario}>
                Cadastrar o primeiro atleta
              </Link>
            }
          >
            Nome e categoria já bastam pra começar. O resto pode entrar depois.
          </EstadoVazio>
        </div>
      ) : (
        <AtletasLista key={aba} atletas={atletas} abaInicial={aba} />
      )}
    </div>
  );
}
