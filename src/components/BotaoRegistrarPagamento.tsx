"use client";

import { useState } from "react";
import { botaoSecundario } from "@/components/AdminUi";
import { FormPagamento, type MesAberto } from "@/components/FormPagamento";
import { Janela } from "@/components/Janela";

export function BotaoRegistrarPagamento({
  atletaId,
  meses,
  hoje,
}: {
  atletaId: string;
  meses: MesAberto[];
  hoje: string;
}) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberta(true)} className={botaoSecundario}>
        Registrar pagamento
      </button>
      <Janela aberta={aberta} titulo="Registrar pagamento" aoFechar={() => setAberta(false)}>
        <FormPagamento atletaId={atletaId} meses={meses} hoje={hoje} aoSalvar={() => setAberta(false)} />
      </Janela>
    </>
  );
}
