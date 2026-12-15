import { prisma } from "@/lib/prisma";
import { agruparPedidos } from "@/lib/pedidosAgrupados";
import { getAdminSession, temPermissao } from "@/lib/auth";
import { getConfiguracaoLoja, vendasEstaoAbertas } from "@/lib/loja";
import { botaoSecundario, CabecalhoPagina, Selo } from "@/components/AdminUi";
import { BotaoConfigurar } from "@/components/BotaoConfigurar";
import { PedidosAdminLista } from "@/components/PedidosAdminLista";

export const dynamic = "force-dynamic";

export default async function AdminPedidosPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; q?: string; pedido?: string }>;
}) {
  const { aba, q, pedido } = await searchParams;

  const [pedidos, config, session] = await Promise.all([
    prisma.pedido.findMany({ orderBy: { dataCriacao: "desc" }, include: { itens: true } }),
    getConfiguracaoLoja(),
    getAdminSession(),
  ]);
  const aberta = vendasEstaoAbertas(config);

  return (
    <div>
      <CabecalhoPagina
        titulo="Pedidos"
        acoes={
          <>
            <a href="/api/admin/pedidos/export" className={botaoSecundario}>
              Exportar
            </a>
            {session && temPermissao(session, "config") && (
              <BotaoConfigurar
                titulo="Abrir e fechar vendas"
                tipo="loja"
                aberta={config.vendasAbertas}
                dataLimite={config.dataLimite?.toISOString() ?? null}
                mensagem={config.mensagemEncerramento}
              />
            )}
          </>
        }
      >
        <Selo tom={aberta ? "sucesso" : "neutro"}>{aberta ? "Vendas abertas" : "Vendas encerradas"}</Selo>
      </CabecalhoPagina>

      <PedidosAdminLista
        compras={agruparPedidos(pedidos, new Date())}
        abaInicial={aba ?? ""}
        buscaInicial={q ?? ""}
        pedidoInicial={pedido ?? ""}
      />
    </div>
  );
}
