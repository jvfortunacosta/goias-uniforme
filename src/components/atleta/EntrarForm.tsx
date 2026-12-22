"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, campoTexto, cartao, linkAcao } from "@/components/AdminUi";
import { CampoSenha } from "@/components/atleta/CampoSenha";
import { enviarJson } from "@/lib/enviarJson";

type Etapa = "entrar" | "esqueci" | "codigo";
const BOTAO: Record<Etapa, string> = { entrar: "Entrar", esqueci: "Receber código", codigo: "Salvar senha e entrar" };

export function EntrarForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [etapa, setEtapa] = useState<Etapa>("entrar");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function irPara(nova: Etapa) {
    setEtapa(nova);
    setSenha("");
    setCodigo("");
    setErro(null);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setErro(null);
    const r =
      etapa === "entrar"
        ? await enviarJson("POST", "/api/atleta/entrar", { email, senha })
        : etapa === "esqueci"
          ? await enviarJson("POST", "/api/atleta/codigo", { email })
          : await enviarJson("POST", "/api/atleta/senha", { email, codigo, senha });
    if (r.ok && etapa !== "esqueci") {
      router.replace("/atleta");
      router.refresh();
      return;
    }
    setOcupado(false);
    if (r.ok) irPara("codigo");
    else setErro(r.erro);
  }

  return (
    <form onSubmit={enviar} className={`space-y-4 p-5 ${cartao}`}>
      {etapa !== "entrar" && <h2 className="text-lg font-semibold">Criar uma senha nova</h2>}
      {etapa !== "codigo" ? (
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            E-mail do cadastro
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${campoTexto} !text-base`}
          />
          {etapa === "esqueci" && (
            <p className="mt-1.5 text-sm text-painel-suave">Vamos mandar um código para este e-mail.</p>
          )}
        </div>
      ) : (
        <div>
          <p className="mb-3 text-[15px]" role="status">
            Se <strong className="break-all">{email.trim()}</strong> está no cadastro do time, o código chega em instantes.
            Olhe também o spam.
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
      {etapa !== "esqueci" && (
        <CampoSenha
          key={etapa}
          rotulo={etapa === "codigo" ? "Senha nova" : "Senha"}
          valor={senha}
          aoMudar={setSenha}
          nova={etapa === "codigo"}
        />
      )}
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
      <button type="submit" disabled={ocupado} className={`${botaoPrimario} w-full`}>
        {ocupado ? "Aguarde..." : BOTAO[etapa]}
      </button>
      <button
        type="button"
        onClick={() => irPara(etapa === "entrar" ? "esqueci" : "entrar")}
        className={`${linkAcao} w-full justify-center`}
      >
        {etapa === "entrar" ? "Esqueci a senha" : "Voltar para a entrada"}
      </button>
      <p className="text-sm text-painel-suave">
        {etapa === "entrar"
          ? "Ainda não tem senha? Peça o link para a equipe. Se o atleta é menor, o responsável entra com o próprio e-mail."
          : "O código não chegou? Peça para a equipe um link para criar a senha."}
      </p>
    </form>
  );
}
