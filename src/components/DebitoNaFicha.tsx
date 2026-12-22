"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, botaoSecundario, cartao, Selo, tituloSecao } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";

/** Débito automático no cartão na ficha: a equipe vê o cartão e pode desligar. */
export function DebitoNaFicha({
  atletaId,
  estado,
  cartaoDebito,
  dia,
}: {
  atletaId: string;
  estado: "ligado" | "esperando";
  cartaoDebito: string | null;
  dia: number;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function desligar() {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson("DELETE", `/api/admin/atletas/${atletaId}/debito`);
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    setConfirmando(false);
    router.refresh();
  }

  return (
    <section aria-labelledby="ficha-debito" className={`mb-6 p-5 ${cartao}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ficha-debito" className={tituloSecao}>
          Débito automático no cartão
        </h2>
        <Selo tom={estado === "ligado" ? "sucesso" : "alerta"}>{estado === "ligado" ? "Ligado" : "Confirmando"}</Selo>
      </div>
      <p className="mt-1 text-[15px] text-painel-suave">
        {estado === "ligado"
          ? `Cobrado no ${cartaoDebito ?? "cartão cadastrado"} todo dia ${dia}. Se o cartão recusar, o mês fica em aberto e os avisos saem depois do vencimento.`
          : "O atleta abriu a página do Asaas para cadastrar o cartão. Assim que o Asaas confirmar, aparece como ligado."}
      </p>
      {!confirmando ? (
        <button type="button" onClick={() => setConfirmando(true)} className={`mt-4 ${botaoSecundario}`}>
          Desligar débito automático
        </button>
      ) : (
        <div className="mt-4 rounded-xl bg-painel-fundo p-4">
          <p className="text-[15px]">
            Desligar? A assinatura sai do Asaas e os meses em aberto voltam a ser pagos pelo link.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button type="button" disabled={ocupado} onClick={desligar} className={botaoPrimario}>
              {ocupado ? "Desligando..." : "Desligar"}
            </button>
            <button type="button" disabled={ocupado} onClick={() => setConfirmando(false)} className={botaoSecundario}>
              Manter ligado
            </button>
          </div>
        </div>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {erro}
        </p>
      )}
    </section>
  );
}
