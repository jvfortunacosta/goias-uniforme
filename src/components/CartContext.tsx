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

type CartContextValue = {
  itens: CartItem[];
  adicionar: (item: Omit<CartItem, "itemId">) => void;
  remover: (itemId: string) => void;
  limpar: () => void;
  totalCents: number;
};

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

  const totalCents = itens.reduce((sum, i) => sum + i.precoUnitarioCents, 0);

  return (
    <CartContext.Provider
      value={{ itens, adicionar, remover, limpar, totalCents }}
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
