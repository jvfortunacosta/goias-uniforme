"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, campoTexto, cartao, linkAcao } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";

export function EntrarForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [etapa, setEtapa] = useState<"email" | "codigo">("email");
  const [jaTem, setJaTem] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setErro(null);
    const r =
      etapa === "email"
        ? await enviarJson("POST", "/api/atleta/codigo", { email })
        : await enviarJson("POST", "/api/atleta/entrar", { email, codigo });
    if (!r.ok) {
      setErro(r.erro);
      setOcupado(false);
      return;
    }
    if (etapa === "email") {
      setJaTem(false);
      setEtapa("codigo");
      setOcupado(false);
    } else {
      router.replace("/atleta");
      router.refresh();
    }
  }

  return (
    <form onSubmit={enviar} className={`space-y-4 p-5 ${cartao}`}>
      {etapa === "email" ? (
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            E-mail do seu cadastro no time
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${campoTexto} !text-base`}
          />
          <p className="mt-1.5 text-sm text-painel-suave">
            Vamos mandar um código para entrar. Se o atleta é menor, o responsável usa o próprio e-mail para ver as
            mensalidades.
          </p>
        </div>
      ) : (
        <div>
          <p className="mb-3 text-[15px]" role="status">
            {jaTem ? (
              <>
                Digite o código que a equipe mandou para <strong className="break-all">{email.trim()}</strong>.
              </>
            ) : (
              <>
                Se <strong className="break-all">{email.trim()}</strong> está no cadastro do time, o código chega em
                instantes. Olhe também o spam.
              </>
            )}
          </p>
          <label htmlFor="codigo" className="mb-1 block text-sm font-medium">
            Código de 6 números
          </label>
          <input
            key="codigo"
            id="codigo"
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={`${campoTexto} !text-2xl font-semibold tracking-[0.3em]`}
          />
        </div>
      )}
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
      <button type="submit" disabled={ocupado || (etapa === "codigo" && codigo.length < 6)} className={`${botaoPrimario} w-full`}>
        {ocupado ? "Aguarde..." : etapa === "email" ? "Receber código" : "Entrar"}
      </button>
      {etapa === "email" && (
        <button
          type="button"
          onClick={(e) => {
            // Sem pedir outro: um código novo anularia o que a equipe mandou.
            if (!e.currentTarget.form?.reportValidity()) return;
            setErro(null);
            setJaTem(true);
            setEtapa("codigo");
          }}
          className={`${linkAcao} w-full justify-center`}
        >
          Já tenho um código
        </button>
      )}
      {etapa === "codigo" && (
        <button
          type="button"
          onClick={() => {
            setEtapa("email");
            setCodigo("");
            setErro(null);
          }}
          className={`${linkAcao} w-full justify-center`}
        >
          Trocar e-mail ou pedir outro código
        </button>
      )}
      <p className="text-sm text-painel-suave">Não chegou? Fale com a equipe para conferir o e-mail do seu cadastro.</p>
    </form>
  );
}
