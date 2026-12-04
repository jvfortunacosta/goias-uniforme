"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import type { CartItem } from "@/types/cart";

const STORAGE_KEY = "goiasfa_carrinho";
const PEDIDO_KEY = "goiasfa_pedido_em_aberto";

type CartContextValue = {
  itens: CartItem[];
  adicionar: (item: Omit<CartItem, "itemId">) => void;
  remover: (itemId: string) => void;
  limpar: () => void;
  /** Checkout criou o pedido: os itens ficam no carrinho até o pagamento sair. */
  registrarPedidoEmAberto: (pedidoId: string, itemIds: string[]) => void;
  /** Página do pedido viu que ele foi pago: tira do carrinho os itens dele. */
  pedidoPago: (pedidoId: string) => void;
  totalCents: number;
};

type PedidoEmAberto = { pedidoId: string; itemIds: string[] };

const CartContext = createContext<CartContextValue | null>(null);

// O carrinho guarda o preço de quando o item foi adicionado. Se o preço mudou
// desde então (promoção começou ou acabou), troca pelo atual do servidor, que é
// o que o checkout vai cobrar. Falhou a busca? Fica como está.
function atualizarPrecos(setItens: React.Dispatch<React.SetStateAction<CartItem[]>>) {
  fetch("/api/produtos/precos")
    .then((res) => (res.ok ? res.json() : null))
    .then((lista: { id: number; precoCents: number }[] | null) => {
      if (!Array.isArray(lista)) return;
      const precos = new Map(lista.map((p) => [p.id, p.precoCents]));
      setItens((prev) => {
        const mudou = prev.some((i) => {
          const atual = precos.get(i.produtoId);
          return atual !== undefined && atual !== i.precoUnitarioCents;
        });
        if (!mudou) return prev;
        return prev.map((i) => {
          const atual = precos.get(i.produtoId);
          return atual === undefined ? i : { ...i, precoUnitarioCents: atual };
        });
      });
    })
    .catch(() => {});
}

// O carrinho não é esvaziado ao criar o pedido, só quando o pagamento é
// confirmado. Se o cliente sai do Mercado Pago sem pagar, volta e encontra os
// itens como deixou, com nome e número, em vez de montar tudo de novo e
// esquecer a personalização. Só saem os itens daquele pedido.
function conferirPedidoEmAberto(setItens: React.Dispatch<React.SetStateAction<CartItem[]>>) {
  let aberto: PedidoEmAberto | null = null;
  try {
    aberto = JSON.parse(localStorage.getItem(PEDIDO_KEY) ?? "null");
  } catch {
    // ignora registro corrompido
  }
  if (!aberto?.pedidoId || !Array.isArray(aberto.itemIds)) {
    localStorage.removeItem(PEDIDO_KEY);
    return;
  }
  const { pedidoId, itemIds } = aberto;
  fetch(`/api/pedidos/status?id=${encodeURIComponent(pedidoId)}`)
    .then(async (res) => {
      if (res.status === 404) {
        localStorage.removeItem(PEDIDO_KEY);
        return;
      }
      const data = res.ok ? await res.json() : null;
      if (!data?.pago) return;
      const pagos = new Set(itemIds);
      setItens((prev) => prev.filter((i) => !pagos.has(i.itemId)));
      localStorage.removeItem(PEDIDO_KEY);
    })
    .catch(() => {});
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [itens, setItens] = useState<CartItem[]>([]);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    let salvos: CartItem[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) salvos = JSON.parse(raw);
    } catch {
      // ignora carrinho corrompido
    }
    if (Array.isArray(salvos) && salvos.length > 0) {
      setItens(salvos);
      atualizarPrecos(setItens);
      conferirPedidoEmAberto(setItens);
    }
    setCarregado(true);
  }, []);

  useEffect(() => {
    if (!carregado) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(itens));
  }, [itens, carregado]);

  const adicionar = useCallback((item: Omit<CartItem, "itemId">) => {
    const itemId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;
    setItens((prev) => [...prev, { ...item, itemId }]);
  }, []);

  const remover = useCallback((itemId: string) => {
    setItens((prev) => prev.filter((i) => i.itemId !== itemId));
  }, []);

  const limpar = useCallback(() => setItens([]), []);

  const registrarPedidoEmAberto = useCallback((pedidoId: string, itemIds: string[]) => {
    try {
      localStorage.setItem(PEDIDO_KEY, JSON.stringify({ pedidoId, itemIds } satisfies PedidoEmAberto));
    } catch {
      // sem localStorage o carrinho só fica como está
    }
  }, []);

  const pedidoPago = useCallback((pedidoId: string) => {
    let aberto: PedidoEmAberto | null = null;
    try {
      aberto = JSON.parse(localStorage.getItem(PEDIDO_KEY) ?? "null");
    } catch {
      return;
    }
    if (aberto?.pedidoId !== pedidoId || !Array.isArray(aberto.itemIds)) return;
    const pagos = new Set(aberto.itemIds);
    setItens((prev) => prev.filter((i) => !pagos.has(i.itemId)));
    // Na primeira carga da página este efeito roda antes do CartProvider ler o
    // carrinho salvo, então o salvo também precisa sair filtrado.
    try {
      const salvos: CartItem[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(salvos)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(salvos.filter((i) => !pagos.has(i.itemId))));
      }
    } catch {
      // carrinho corrompido: o CartProvider já ignora
    }
    localStorage.removeItem(PEDIDO_KEY);
  }, []);

  const totalCents = itens.reduce((sum, i) => sum + i.precoUnitarioCents, 0);

  return (
    <CartContext.Provider
      value={{ itens, adicionar, remover, limpar, registrarPedidoEmAberto, pedidoPago, totalCents }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart precisa estar dentro de CartProvider");
  return ctx;
}
