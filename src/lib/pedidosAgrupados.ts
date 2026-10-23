import type { ItemPedido, Pedido } from "@prisma/client";

// Quando o cartão é recusado, o cliente costuma refazer o checkout e isso cria
// um pedido novo. Aqui os pedidos são agrupados por compra só na leitura, sem
// alterar nenhum registro.

export type StatusCompra = "pago" | "pendente" | "recusado";

export function statusCompra(statusPedido: string): StatusCompra {
  if (statusPedido === "pago") return "pago";
  if (statusPedido === "recusado") return "recusado";
  return "pendente";
}

/** Mesmo código que o cliente vê no e-mail e na página do pedido. */
export function codigoPedido(id: string) {
  return id.slice(0, 8);
}

export const STATUS_OPERACIONAL = ["em_producao", "pronto", "enviado", "retirado"] as const;
export type StatusOperacional = (typeof STATUS_OPERACIONAL)[number];

export const ROTULO_OPERACIONAL: Record<StatusOperacional, string> = {
  em_producao: "Em produção",
  pronto: "Pronto",
  enviado: "Enviado",
  retirado: "Retirado",
};

export type PedidoComItens = Pedido & { itens: ItemPedido[] };

export type PedidoSerializado = Omit<
  Pedido,
  | "dataCriacao"
  | "dataPagamento"
  | "statusOperacionalEm"
  | "mercadopagoRaw"
  | "qrCodePix"
  | "qrCodePixBase64"
> & {
  dataCriacao: string;
  dataPagamento: string | null;
  statusOperacionalEm: string | null;
  itens: ItemPedido[];
};

export type CompraAgrupada = {
  /** Pedido usado pra exibir: o pago, ou o mais recente. */
  principal: PedidoSerializado;
  /** Todos os pedidos da compra, do mais recente pro mais antigo. */
  tentativas: PedidoSerializado[];
  status: StatusCompra;
};

function serializar(p: PedidoComItens): PedidoSerializado {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { mercadopagoRaw, qrCodePix, qrCodePixBase64, ...resto } = p;
  return {
    ...resto,
    dataCriacao: p.dataCriacao.toISOString(),
    dataPagamento: p.dataPagamento?.toISOString() ?? null,
    statusOperacionalEm: p.statusOperacionalEm?.toISOString() ?? null,
  };
}

function assinaturaItens(p: PedidoComItens) {
  return p.itens
    .map((i) =>
      [
        i.produtoId,
        i.tamanho ?? "",
        i.cor ?? "",
        (i.nomePersonalizado ?? "").trim().toLowerCase(),
        (i.numeroPersonalizado ?? "").trim(),
      ].join("/")
    )
    .sort()
    .join("|");
}

// Mesmo CPF + exatamente os mesmos itens = mesma compra. Duas compras pagas
// iguais são compras de verdade e nunca se juntam: nesse caso cada uma vira um
// grupo e as tentativas sem pagamento vão pra primeira paga feita depois delas.
export function agruparPedidos(pedidos: PedidoComItens[]): CompraAgrupada[] {
  const porChave = new Map<string, PedidoComItens[]>();
  for (const p of pedidos) {
    const chave = `${p.clienteCpf.replace(/\D/g, "")}|${assinaturaItens(p)}`;
    porChave.set(chave, [...(porChave.get(chave) ?? []), p]);
  }

  const grupos: PedidoComItens[][] = [];
  for (const lista of porChave.values()) {
    const ordenados = [...lista].sort((a, b) => a.dataCriacao.getTime() - b.dataCriacao.getTime());
    const pagos = ordenados.filter((p) => p.statusPedido === "pago");
    if (pagos.length <= 1) {
      grupos.push(ordenados);
      continue;
    }
    const porPago = new Map(pagos.map((p) => [p.id, [p]]));
    for (const p of ordenados) {
      if (p.statusPedido === "pago") continue;
      const destino = pagos.find((pg) => pg.dataCriacao >= p.dataCriacao) ?? pagos[pagos.length - 1];
      porPago.get(destino.id)!.push(p);
    }
    grupos.push(...porPago.values());
  }

  return grupos.map((grupo) => {
    const tentativas = [...grupo].sort((a, b) => b.dataCriacao.getTime() - a.dataCriacao.getTime());
    const principal = tentativas.find((p) => p.statusPedido === "pago") ?? tentativas[0];
    const status: StatusCompra = tentativas.some((p) => p.statusPedido === "pago")
      ? "pago"
      : tentativas.some((p) => statusCompra(p.statusPedido) === "pendente")
        ? "pendente"
        : "recusado";
    return { principal: serializar(principal), tentativas: tentativas.map(serializar), status };
  });
}

type ItemResumo = Pick<ItemPedido, "nomeProduto" | "tamanho" | "cor">;

export function descricaoCurtaItem(item: ItemResumo) {
  return [item.nomeProduto, item.tamanho, item.cor].filter(Boolean).join(" ");
}

/** "2 itens · Regata Flag M Branca, Jersey Torcedor F.A. G Verde" */
export function resumoItens(itens: ItemResumo[]) {
  const quantidade = `${itens.length} ${itens.length === 1 ? "item" : "itens"}`;
  return `${quantidade} · ${itens.map(descricaoCurtaItem).join(", ")}`;
}
