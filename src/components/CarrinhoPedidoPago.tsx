"use client";

import { useEffect } from "react";
import { useCart } from "./CartContext";

// Na página de um pedido pago, tira do carrinho os itens que foram nesse pedido.
export function CarrinhoPedidoPago({ pedidoId }: { pedidoId: string }) {
  const { pedidoPago } = useCart();
  useEffect(() => pedidoPago(pedidoId), [pedidoId, pedidoPago]);
  return null;
}
