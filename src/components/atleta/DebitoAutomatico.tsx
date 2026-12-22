"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, botaoSecundario, cartao, Selo, tituloSecao } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";

type Props = {
  atletaId: string;
  estado: "ligado" | "esperando" | "desligado";
  cartaoDebito: string | null;
  dia: number;
  /** "janeiro de 2027": o primeiro mês que o cartão paga, se ligar agora. */
  primeiroMes: string;
  temAtraso: boolean;
};

export function DebitoAutomatico({ atletaId, estado, cartaoDebito, dia, primeiroMes, temAtraso }: Props) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function ligar() {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson<{ link: string }>("POST", "/api/atleta/debito", { atletaId });
    // Na mesma aba: abrir outra depois da espera seria bloqueado no celular.
    if (r.ok) return window.location.assign(r.dados.link);
    setErro(r.erro);
    setOcupado(false);
  }

  async function desligar() {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson("DELETE", "/api/atleta/debito", { atletaId });
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    setConfirmando(false);
    router.refresh();
  }

  return (
    <section aria-labelledby="debito" className={`mb-6 p-5 ${cartao}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="debito" className={tituloSecao}>
          Débito automático no cartão
        </h2>
        {estado === "ligado" && <Selo tom="sucesso">Ligado</Selo>}
        {estado === "esperando" && <Selo tom="alerta">Confirmando</Selo>}
      </div>

      {estado === "ligado" && (
        <>
          <p className="mt-1 text-[15px]">
            A mensalidade é cobrada sozinha no {cartaoDebito ?? "cartão cadastrado"} todo dia {dia}.
          </p>
          {temAtraso && (
            <p className="mt-1 text-[15px] text-painel-suave">Os meses em atraso não entram: pague pelo botão Pagar.</p>
          )}
          {!confirmando ? (
            <button type="button" onClick={() => setConfirmando(true)} className={`mt-4 ${botaoSecundario}`}>
              Desligar débito automático
            </button>
          ) : (
            <div className="mt-4 rounded-xl bg-painel-fundo p-4">
              <p className="text-[15px]">
                Desligar? As próximas mensalidades deixam de cair no cartão e voltam a ser pagas pelo botão Pagar.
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
        </>
      )}

      {estado === "esperando" && (
        <>
          <p className="mt-1 text-[15px]">
            Estamos confirmando o seu cartão com o Asaas. Pode levar alguns minutos: atualize a página daqui a pouco.
          </p>
          <button type="button" disabled={ocupado} onClick={ligar} className={`mt-4 ${botaoSecundario}`}>
            {ocupado ? "Abrindo..." : "Não terminei, começar de novo"}
          </button>
        </>
      )}

      {estado === "desligado" && (
        <>
          <p className="mt-1 text-[15px]">
            Cadastre o cartão de crédito uma vez e a mensalidade é cobrada sozinha todo dia {dia}, a partir de {primeiroMes}.
          </p>
          <p className="mt-1 text-[15px] text-painel-suave">
            Você digita o cartão na página do Asaas, e o time não vê o número. Dá para desligar quando quiser.
            {temAtraso && " Os meses em atraso não entram: pague pelo botão Pagar."}
          </p>
          <button type="button" disabled={ocupado} onClick={ligar} className={`mt-4 ${botaoPrimario}`}>
            {ocupado ? "Abrindo..." : "Ligar débito automático"}
          </button>
        </>
      )}

      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {erro}
        </p>
      )}
    </section>
  );
}
