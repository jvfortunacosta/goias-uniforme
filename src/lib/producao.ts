import { prisma } from "./prisma";
import { ORDEM_TAMANHOS } from "./constants";
import { numeroPedido } from "./pedidosAgrupados";

// Itens de pedidos pagos e não arquivados, base do resumo de produção e do export.
export async function carregarItensProducao() {
  const itens = await prisma.itemPedido.findMany({
    where: { pedido: { statusPedido: "pago", arquivadoEm: null } },
    include: {
      pedido: { select: { id: true, numero: true, clienteNome: true, statusOperacional: true } },
      produto: { select: { cores: true } },
    },
  });
  return itens.map((item) => ({ ...item, alertas: alertasItem(item) }));
}

export type ItemProducao = Awaited<ReturnType<typeof carregarItensProducao>>[number];

export function alertasItem(item: {
  cor: string | null;
  nomePersonalizado: string | null;
  numeroPersonalizado: string | null;
  produto: { cores: string[] };
}): string[] {
  const alertas: string[] = [];
  if (!item.cor && item.produto.cores.length > 0) alertas.push("Cor não informada");
  const nome = item.nomePersonalizado?.trim();
  const numero = item.numeroPersonalizado?.trim();
  if (nome && !numero) alertas.push("Personalização sem número");
  if (!nome && numero) alertas.push("Personalização sem nome");
  return alertas;
}

export function ordemTamanho(tamanho: string | null) {
  const i = (ORDEM_TAMANHOS as readonly string[]).indexOf(tamanho ?? "");
  return i === -1 ? 999 : i;
}

export type LinhaResumo = { cor: string; tamanho: string; quantidade: number };

/** Quantidade por produto, cor e tamanho, com total por produto. */
export function resumirPorProduto(itens: Pick<ItemProducao, "nomeProduto" | "cor" | "tamanho">[]) {
  const produtos = new Map<string, Map<string, LinhaResumo>>();
  for (const item of itens) {
    const linhas = produtos.get(item.nomeProduto) ?? new Map<string, LinhaResumo>();
    const chave = `${item.cor ?? "-"}__${item.tamanho ?? "-"}`;
    const linha = linhas.get(chave) ?? { cor: item.cor ?? "-", tamanho: item.tamanho ?? "-", quantidade: 0 };
    linha.quantidade += 1;
    linhas.set(chave, linha);
    produtos.set(item.nomeProduto, linhas);
  }
  return [...produtos.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([nomeProduto, linhas]) => {
      const ordenadas = [...linhas.values()].sort((a, b) =>
        a.cor === b.cor ? ordemTamanho(a.tamanho) - ordemTamanho(b.tamanho) : a.cor.localeCompare(b.cor)
      );
      return { nomeProduto, linhas: ordenadas, total: ordenadas.reduce((t, l) => t + l.quantidade, 0) };
    });
}

export { numeroPedido };
