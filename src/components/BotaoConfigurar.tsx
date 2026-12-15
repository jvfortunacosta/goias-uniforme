"use client";

import { useState } from "react";
import { botaoSecundario } from "@/components/AdminUi";
import { Icone } from "@/components/Icone";
import { JanelaAberturaControle } from "@/components/JanelaAberturaControle";
import { PainelLateral } from "@/components/PainelLateral";

// Abertura e encerramento ficam atrás deste botão: é coisa de uma vez por mês,
// não precisa ocupar o topo da lista todo dia.
export function BotaoConfigurar({
  titulo,
  ...controle
}: { titulo: string } & Omit<React.ComponentProps<typeof JanelaAberturaControle>, "compacto">) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={botaoSecundario}>
        <Icone nome="ajustes" className="h-[18px] w-[18px]" />
        Configurar
      </button>
      <PainelLateral aberto={aberto} aoFechar={() => setAberto(false)} titulo={titulo}>
        <JanelaAberturaControle {...controle} compacto />
      </PainelLateral>
    </>
  );
}
