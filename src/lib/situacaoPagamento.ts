// Regra única de como um aviso do Mercado Pago muda um pedido ou uma inscrição.
// Sem banco, pra dar pra testar cada caso. Quem grava é registrarPagamento.ts.

export type RegistroPago = {
  situacao: string;
  pagamentoId: string | null;
  /** Último pagamento guardado, como veio do Mercado Pago. */
  raw: unknown;
};

export type PagamentoRecebido = { id: string; status?: string | null };

export type Decisao =
  | { gravar: false; motivo: "ja_quitado" | "pago_em_dobro" }
  | { gravar: true; situacao: string };

const DEVOLVIDOS = ["refunded", "charged_back"];

function statusGuardado(raw: unknown): string | null {
  if (typeof raw !== "object" || raw === null || !("status" in raw)) return null;
  return typeof raw.status === "string" ? raw.status : null;
}

/** @param pendente situação usada enquanto o Mercado Pago ainda analisa. */
export function decidirPagamento(
  atual: RegistroPago,
  pagamento: PagamentoRecebido,
  pendente: string
): Decisao {
  const quitado = atual.situacao === "pago" || atual.situacao === "estornado";
  // O pagamento que quitou é outro, e não o deste aviso.
  const quitadoPorOutro =
    quitado &&
    atual.pagamentoId !== pagamento.id &&
    ["approved", ...DEVOLVIDOS].includes(statusGuardado(atual.raw) ?? "");
  const status = pagamento.status ?? "";

  if (status === "approved") {
    if (atual.situacao === "pago" && quitadoPorOutro) return { gravar: false, motivo: "pago_em_dobro" };
    return { gravar: true, situacao: "pago" };
  }
  if (DEVOLVIDOS.includes(status)) {
    return quitadoPorOutro ? { gravar: false, motivo: "ja_quitado" } : { gravar: true, situacao: "estornado" };
  }
  // Recusa, Pix vencido ou análise de outra tentativa nunca mexem no que já foi pago.
  if (quitado) return { gravar: false, motivo: "ja_quitado" };
  if (status === "rejected") return { gravar: true, situacao: "recusado" };
  if (status === "pending" || status === "in_process") return { gravar: true, situacao: pendente };
  return { gravar: true, situacao: atual.situacao };
}
