import type { ItemPedido, Pedido } from "@prisma/client";

// Quando o cartão é recusado, o cliente costuma refazer o checkout e isso cria
// um pedido novo. Aqui os pedidos são agrupados por compra só na leitura, sem
// alterar nenhum registro.

// Estornado: foi pago e o Mercado Pago devolveu o dinheiro (devolução do clube ou
// contestação do cliente no cartão).
export type StatusCompra = "pago" | "pendente" | "recusado" | "estornado";

export function statusCompra(statusPedido: string): StatusCompra {
  if (statusPedido === "pago" || statusPedido === "recusado" || statusPedido === "estornado") return statusPedido;
  return "pendente";
}

/** Mesmo código que o cliente vê no e-mail e na página do pedido. */
export function codigoPedido(id: string) {
  return id.slice(0, 8);
}

/** Número curto do admin: 34 vira "#0034". */
export function numeroPedido(numero: number) {
  return `#${String(numero).padStart(4, "0")}`;
}

export const STATUS_OPERACIONAL = ["em_producao", "pronto", "enviado", "retirado"] as const;
export type StatusOperacional = (typeof STATUS_OPERACIONAL)[number];

export const ROTULO_OPERACIONAL: Record<StatusOperacional, string> = {
  em_producao: "Em produção",
  pronto: "Pronto",
  enviado: "Enviado",
  retirado: "Retirado",
};

// Etapa da compra na lista do admin. Cada compra está em uma só.
export const ETAPAS = [
  "a_produzir",
  "em_producao",
  "pronto",
  "entregue",
  "aguardando_pagamento",
  "cancelado",
] as const;
export type Etapa = (typeof ETAPAS)[number];

/** Pendente sem pagamento depois disso conta como desistência. */
export const PRAZO_PENDENTE_HORAS = 48;

/** Tentativa com itens diferentes feita até esse tempo antes do pagamento gera aviso. */
const JANELA_DIVERGENCIA_MS = 24 * 60 * 60 * 1000;

/**
 * O registro do Mercado Pago (com a imagem do QR Code) pesa mais que o resto do
 * pedido inteiro. As listas não usam, então nem saem do banco.
 */
export const SEM_PAGAMENTO_BRUTO = { mercadopagoRaw: true, qrCodePix: true, qrCodePixBase64: true } as const;

export type PedidoLeve = Omit<Pedido, keyof typeof SEM_PAGAMENTO_BRUTO>;
export type PedidoComItens = PedidoLeve & { itens: ItemPedido[] };

export type PedidoSerializado = Omit<
  PedidoLeve,
  "dataCriacao" | "dataPagamento" | "statusOperacionalEm" | "arquivadoEm"
> & {
  dataCriacao: string;
  dataPagamento: string | null;
  statusOperacionalEm: string | null;
  arquivadoEm: string | null;
  itens: ItemPedido[];
};

export type CompraAgrupada = {
  /** Pedido usado pra exibir: o pago, o estornado, ou o mais recente. */
  principal: PedidoSerializado;
  /** Todos os pedidos da compra, do mais recente pro mais antigo. */
  tentativas: PedidoSerializado[];
  status: StatusCompra;
  etapa: Etapa;
  /** Só na etapa "cancelado": cartão recusado, pendente que passou do prazo ou dinheiro devolvido. */
  motivoCancelamento: "recusado" | "expirado" | "estornado" | null;
  arquivada: boolean;
  /**
   * Tentativas feitas pouco antes do pagamento com itens diferentes dos pagos
   * (outra cor, personalização que sumiu). Vale conferir com o cliente.
   */
  divergentes: PedidoSerializado[];
};

// Se uma busca esquecer o omit, o registro do pagamento é descartado aqui e não
// chega ao navegador.
function serializar(
  p: PedidoComItens & Partial<Pick<Pedido, keyof typeof SEM_PAGAMENTO_BRUTO>>
): PedidoSerializado {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { mercadopagoRaw, qrCodePix, qrCodePixBase64, ...resto } = p;
  return {
    ...resto,
    dataCriacao: p.dataCriacao.toISOString(),
    dataPagamento: p.dataPagamento?.toISOString() ?? null,
    statusOperacionalEm: p.statusOperacionalEm?.toISOString() ?? null,
    arquivadoEm: p.arquivadoEm?.toISOString() ?? null,
  };
}

const soDigitos = (texto: string) => texto.replace(/\D/g, "");

function assinaturaItens(p: { itens: ItemPedido[] }) {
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

// O estornado também foi uma compra de verdade: não se mistura com outra.
const ehPago = (p: PedidoLeve) => p.statusPedido === "pago" || p.statusPedido === "estornado";

// Mesmo CPF + exatamente os mesmos itens = mesma compra. Duas compras pagas
// iguais são compras de verdade e nunca se juntam: nesse caso cada uma vira um
// grupo e as tentativas sem pagamento vão pra primeira paga feita depois delas.
function agruparPorItens(pedidos: PedidoComItens[]): PedidoComItens[][] {
  const porChave = new Map<string, PedidoComItens[]>();
  for (const p of pedidos) {
    const chave = `${soDigitos(p.clienteCpf)}|${assinaturaItens(p)}`;
    porChave.set(chave, [...(porChave.get(chave) ?? []), p]);
  }

  const grupos: PedidoComItens[][] = [];
  for (const lista of porChave.values()) {
    const ordenados = [...lista].sort((a, b) => a.dataCriacao.getTime() - b.dataCriacao.getTime());
    const pagos = ordenados.filter(ehPago);
    if (pagos.length <= 1) {
      grupos.push(ordenados);
      continue;
    }
    const porPago = new Map(pagos.map((p) => [p.id, [p]]));
    for (const p of ordenados) {
      if (ehPago(p)) continue;
      const destino = pagos.find((pg) => pg.dataCriacao >= p.dataCriacao) ?? pagos[pagos.length - 1];
      porPago.get(destino.id)!.push(p);
    }
    grupos.push(...porPago.values());
  }
  return grupos;
}

// Cliente que largou uma tentativa e depois pagou outra com itens diferentes
// (trocou a cor, refez o carrinho sem a personalização): a tentativa sem
// pagamento vai pro histórico do primeiro pedido pago que ele fez depois dela,
// em vez de continuar contando como pendente.
function juntarAoPagoSeguinte(grupos: PedidoComItens[][]): PedidoComItens[][] {
  const pagosPorCpf = new Map<string, { pago: PedidoComItens; grupo: PedidoComItens[] }[]>();
  for (const grupo of grupos) {
    const pago = grupo.find(ehPago);
    if (!pago) continue;
    const cpf = soDigitos(pago.clienteCpf);
    pagosPorCpf.set(cpf, [...(pagosPorCpf.get(cpf) ?? []), { pago, grupo }]);
  }
  for (const lista of pagosPorCpf.values()) {
    lista.sort((a, b) => a.pago.dataCriacao.getTime() - b.pago.dataCriacao.getTime());
  }

  const resultado: PedidoComItens[][] = [];
  for (const grupo of grupos) {
    if (grupo.some(ehPago)) {
      resultado.push(grupo);
      continue;
    }
    const ultima = Math.max(...grupo.map((p) => p.dataCriacao.getTime()));
    const destino = pagosPorCpf
      .get(soDigitos(grupo[0].clienteCpf))
      ?.find((d) => d.pago.dataCriacao.getTime() >= ultima);
    if (destino) destino.grupo.push(...grupo);
    else resultado.push(grupo);
  }
  return resultado;
}

function etapaDoAndamento(statusOperacional: string | null): Etapa {
  if (statusOperacional === "em_producao") return "em_producao";
  if (statusOperacional === "pronto") return "pronto";
  if (statusOperacional === "enviado" || statusOperacional === "retirado") return "entregue";
  return "a_produzir";
}

function montarCompras(grupos: PedidoComItens[][], agora: Date, arquivada: boolean): CompraAgrupada[] {
  return grupos.map((grupo) => {
    const tentativas = [...grupo].sort((a, b) => b.dataCriacao.getTime() - a.dataCriacao.getTime());
    const pago = tentativas.find((p) => p.statusPedido === "pago");
    const estornado = pago ? undefined : tentativas.find((p) => p.statusPedido === "estornado");
    const principal = pago ?? estornado ?? tentativas[0];
    const status: StatusCompra = pago
      ? "pago"
      : estornado
      ? "estornado"
      : tentativas.some((p) => statusCompra(p.statusPedido) === "pendente")
        ? "pendente"
        : "recusado";

    let etapa: Etapa;
    let motivoCancelamento: CompraAgrupada["motivoCancelamento"] = null;
    if (status === "pago") {
      etapa = etapaDoAndamento(principal.statusOperacional);
    } else if (status === "pendente") {
      const horas = (agora.getTime() - tentativas[0].dataCriacao.getTime()) / 3_600_000;
      etapa = horas > PRAZO_PENDENTE_HORAS ? "cancelado" : "aguardando_pagamento";
      if (etapa === "cancelado") motivoCancelamento = "expirado";
    } else {
      etapa = "cancelado";
      motivoCancelamento = status;
    }

    const divergentes = pago
      ? tentativas.filter(
          (t) =>
            t !== pago &&
            !ehPago(t) &&
            t.dataCriacao <= pago.dataCriacao &&
            pago.dataCriacao.getTime() - t.dataCriacao.getTime() <= JANELA_DIVERGENCIA_MS &&
            assinaturaItens(t) !== assinaturaItens(pago)
        )
      : [];

    // O mesmo pedido aparece em mais de um campo: usa um objeto só, pra ir uma
    // vez só pro navegador.
    const prontos = new Map(tentativas.map((t) => [t, serializar(t)]));
    return {
      principal: prontos.get(principal)!,
      tentativas: [...prontos.values()],
      status,
      etapa,
      motivoCancelamento,
      arquivada,
      divergentes: divergentes.map((t) => prontos.get(t)!),
    };
  });
}

export function agruparPedidos(pedidos: PedidoComItens[], agora = new Date()): CompraAgrupada[] {
  const ativos = pedidos.filter((p) => !p.arquivadoEm);
  const arquivados = pedidos.filter((p) => p.arquivadoEm);
  return [
    ...montarCompras(juntarAoPagoSeguinte(agruparPorItens(ativos)), agora, false),
    ...montarCompras(agruparPorItens(arquivados), agora, true),
  ];
}

/** Rótulo de uma compra na sua etapa: "Enviado", "Expirado", "A produzir"... */
export function rotuloEtapa(compra: Pick<CompraAgrupada, "etapa" | "motivoCancelamento" | "principal">) {
  switch (compra.etapa) {
    case "a_produzir":
      return "A produzir";
    case "em_producao":
      return "Em produção";
    case "pronto":
      return "Pronto";
    case "entregue":
      return compra.principal.statusOperacional === "retirado" ? "Retirado" : "Enviado";
    case "aguardando_pagamento":
      return "Aguardando pagamento";
    case "cancelado":
      return { expirado: "Expirado", estornado: "Estornado", recusado: "Recusado" }[
        compra.motivoCancelamento ?? "recusado"
      ];
  }
}

export function rotuloPagamento(p: { metodoPagamento: string; parcelas: number }) {
  if (p.metodoPagamento === "pix") return "Pix via Mercado Pago";
  if (p.metodoPagamento === "credit_card") {
    return `Cartão via Mercado Pago${p.parcelas > 1 ? ` em ${p.parcelas}x` : ""}`;
  }
  return "Mercado Pago, pagamento não iniciado";
}

// Nome digitado todo em maiúsculas ou todo em minúsculas aparece como
// "João da Silva". Nome com maiúsculas misturadas fica como o cliente escreveu.
export function nomeExibicao(nome: string) {
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (limpo !== limpo.toUpperCase() && limpo !== limpo.toLowerCase()) return limpo;
  return limpo
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, antes: string, letra: string) => antes + letra.toUpperCase())
    .replace(/(?<= )(Da|Das|De|Do|Dos|E)(?= )/g, (p) => p.toLowerCase());
}

type ItemResumo = Pick<ItemPedido, "nomeProduto" | "tamanho" | "cor">;
type ItemPersonalizavel = Pick<ItemPedido, "nomePersonalizado" | "numeroPersonalizado">;

export function descricaoCurtaItem(item: ItemResumo) {
  return [item.nomeProduto, item.tamanho, item.cor].filter(Boolean).join(" ");
}

/** "GUILHERME 10", do jeito que vai estampado. Sem personalização: null. */
export function textoPersonalizacao(item: ItemPersonalizavel) {
  const texto = [item.nomePersonalizado?.trim().toUpperCase(), item.numeroPersonalizado?.trim()]
    .filter(Boolean)
    .join(" ");
  return texto || null;
}

/** "Regata Flag G Verde · GUILHERME 10" */
export function descricaoItem(item: ItemResumo & ItemPersonalizavel) {
  const personalizacao = textoPersonalizacao(item);
  return personalizacao ? `${descricaoCurtaItem(item)} · ${personalizacao}` : descricaoCurtaItem(item);
}

/** "2 itens · Regata Flag M Branca, Jersey Torcedor F.A. G Verde" */
export function resumoItens(itens: ItemResumo[]) {
  const quantidade = `${itens.length} ${itens.length === 1 ? "item" : "itens"}`;
  return `${quantidade} · ${itens.map(descricaoCurtaItem).join(", ")}`;
}
