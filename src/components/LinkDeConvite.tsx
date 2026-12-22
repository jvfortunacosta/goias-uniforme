"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { botaoPerigo, botaoPrimario, botaoSecundario, botaoVerde, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { BotaoCopiar } from "@/components/BotaoCopiar";
import { Icone } from "@/components/Icone";
import { enviarJson } from "@/lib/enviarJson";

export function LinkDeConvite({ token, validade }: { token: string | null; validade: string | null }) {
  const router = useRouter();
  const [origem, setOrigem] = useState("");
  const [trocando, setTrocando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => setOrigem(location.origin), []);

  const link = `${origem}/atleta/cadastro/${token}`;
  const mensagem = `Fala, atleta! Preencha seu cadastro no site do Goiás F.A. por este link:\n\n${link}\n\nSe você já é do time, preencha também: serve para atualizar sua unidade e posição. Se for menor de idade, peça para o responsável preencher.`;

  async function fazer(metodo: "POST" | "DELETE") {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson(metodo, "/api/admin/atletas/convite");
    setOcupado(false);
    setTrocando(false);
    if (!r.ok) return setErro(r.erro);
    router.refresh();
  }

  return (
    <section aria-labelledby="convite-link" className={`p-5 ${cartao}`}>
      <h2 id="convite-link" className={tituloSecao}>
        Link do time
      </h2>
      {token ? (
        <>
          <p className="mt-1 text-[15px] text-painel-suave">
            O mesmo link serve para todos. Vale até {validade}. Mande só para gente do time.
          </p>
          <input
            readOnly
            aria-label="Link de convite"
            value={origem && link}
            onFocus={(e) => e.target.select()}
            className={`${campoTexto} mt-3`}
          />
          <div className="mt-3 flex flex-wrap gap-2.5">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={botaoVerde}
            >
              <Icone nome="whatsapp" className="h-[18px] w-[18px]" />
              Mandar no WhatsApp
            </a>
            <BotaoCopiar texto={link}>Copiar link</BotaoCopiar>
            {!trocando && (
              <button type="button" className={botaoSecundario} onClick={() => setTrocando(true)}>
                Trocar ou encerrar
              </button>
            )}
          </div>
          {trocando && (
            <div className="mt-3 rounded-xl bg-painel-fundo p-4">
              <p className="text-[15px]">O link atual para de funcionar na hora. Os cadastros que já chegaram continuam aqui.</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <button type="button" disabled={ocupado} className={botaoSecundario} onClick={() => fazer("POST")}>
                  Criar outro link
                </button>
                <button type="button" disabled={ocupado} className={botaoPerigo} onClick={() => fazer("DELETE")}>
                  Encerrar
                </button>
                <button type="button" className={botaoSecundario} onClick={() => setTrocando(false)}>
                  Voltar
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-1 text-[15px] text-painel-suave">Nenhum link ativo. O novo vale por 30 dias.</p>
          <button type="button" disabled={ocupado} className={`${botaoPrimario} mt-3`} onClick={() => fazer("POST")}>
            {ocupado ? "Criando..." : "Criar link de convite"}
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
