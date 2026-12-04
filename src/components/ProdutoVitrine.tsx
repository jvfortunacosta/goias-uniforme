"use client";

import { useState, type ReactNode } from "react";
import type { Produto } from "@prisma/client";
import { ProdutoForm } from "@/components/ProdutoForm";
import { PalcoProduto, type VariantePalco } from "@/components/PalcoProduto";

// Página do produto: palco animado (camisa no cabide) de um lado e
// informações + formulário do outro. A cor escolhida é uma só para os dois:
// trocar no formulário troca a camisa, e trocar no palco marca no formulário.
//
// Produto sem imagens no palco (fora de src/lib/heroProdutos.ts) mostra a
// foto cadastrada no admin, parada.

const mesmaCor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function ProdutoVitrine({
  produto,
  variantes,
  corInicial,
  aviso,
  children,
}: {
  produto: Produto;
  variantes: VariantePalco[];
  corInicial?: string;
  /** Mostrado no lugar do formulário (ex.: vendas encerradas). */
  aviso?: ReactNode;
  /** Nome, preço e descrição (renderizados no servidor). */
  children: ReactNode;
}) {
  const temPalco = variantes.length > 0;

  // Começa na cor do link (?cor=). Sem ela, já marca a cor da camisa que
  // aparece no palco, para a foto e o formulário não ficarem diferentes.
  const [cor, setCor] = useState(() => {
    const doLink = produto.cores.find((c) => corInicial && mesmaCor(c, corInicial));
    if (doLink || !temPalco) return doLink ?? "";
    return produto.cores.find((c) => mesmaCor(c, variantes[0].cor)) ?? "";
  });
  const [ativo, setAtivo] = useState(() => {
    const i = variantes.findIndex((v) => cor && mesmaCor(v.cor, cor));
    return i >= 0 ? i : 0;
  });

  const mudarCor = (nova: string) => {
    setCor(nova);
    const i = variantes.findIndex((v) => mesmaCor(v.cor, nova));
    if (i >= 0) setAtivo(i);
  };
  const escolherNoPalco = (i: number) => {
    setAtivo(i);
    const naLista = produto.cores.find((c) => mesmaCor(c, variantes[i].cor));
    if (naLista) setCor(naLista);
  };

  const amostras = Object.fromEntries(
    produto.cores.flatMap((c) => {
      const v = variantes.find((x) => mesmaCor(x.cor, c));
      return v ? [[c, v.amostra]] : [];
    }),
  );

  return (
    <div className="mx-auto max-w-6xl lg:px-6 lg:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12 xl:gap-16">
        <div className="lg:sticky lg:top-[5.5rem] lg:self-start">
          {temPalco ? (
            <PalcoProduto variantes={variantes} ativo={ativo} onEscolher={escolherNoPalco} />
          ) : (
            <div className="flex justify-center overflow-hidden bg-slate-100 lg:rounded-3xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={produto.imagemUrl} alt={produto.nome} className="max-h-[640px] w-auto object-contain" />
            </div>
          )}
        </div>

        <div className="entrada-suave px-4 pb-12 pt-8 lg:px-0 lg:pb-16 lg:pt-10">
          {children}
          {aviso ?? <ProdutoForm produto={produto} cor={cor} onCorChange={mudarCor} amostras={amostras} />}
        </div>
      </div>
    </div>
  );
}
