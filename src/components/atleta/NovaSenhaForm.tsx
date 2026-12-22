"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, cartao } from "@/components/AdminUi";
import { CampoSenha } from "@/components/atleta/CampoSenha";
import { enviarJson } from "@/lib/enviarJson";

export function NovaSenhaForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setErro(null);
    const r = await enviarJson("POST", "/api/atleta/senha", { token, senha });
    if (r.ok) {
      router.replace("/atleta");
      router.refresh();
      return;
    }
    setOcupado(false);
    setErro(r.erro);
  }

  return (
    <form onSubmit={enviar} className={`space-y-4 p-5 ${cartao}`}>
      <p className="text-[15px]">
        Você vai entrar com <strong className="break-all">{email}</strong> e a senha que criar aqui.
      </p>
      {/* Para o navegador guardar a senha junto com o e-mail certo. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <CampoSenha rotulo="Crie uma senha" valor={senha} aoMudar={setSenha} nova />
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
      <button type="submit" disabled={ocupado} className={`${botaoPrimario} w-full`}>
        {ocupado ? "Aguarde..." : "Salvar senha e entrar"}
      </button>
    </form>
  );
}
