"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoSecundario, botaoVerde, cartao, tituloSecao } from "@/components/AdminUi";
import { BotaoCopiar } from "@/components/BotaoCopiar";
import { Icone } from "@/components/Icone";
import { linkWhatsAppCom } from "@/lib/contato";
import { enviarJson } from "@/lib/enviarJson";

type Contato = {
  quem: "atleta" | "responsavel";
  rotulo: string;
  nome: string;
  email: string;
  telefone: string | null;
  veMensalidades: boolean;
};

export function AcessoDoAtleta({ atletaId, nome, contatos }: { atletaId: string; nome: string; contatos: Contato[] }) {
  const router = useRouter();
  const [gerado, setGerado] = useState<{ quem: string; codigo: string; mensagem: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function gerar(c: Contato) {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson<{ codigo: string }>("POST", `/api/admin/atletas/${atletaId}/codigo`, { quem: c.quem });
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    const { codigo } = r.dados;
    const primeiro = c.nome.trim().split(/\s+/)[0] || nome;
    setGerado({
      quem: c.quem,
      codigo,
      mensagem: `Olá, ${primeiro}! Para entrar na área do atleta do Goiás F.A.:\n\n1. Abra ${location.origin}/atleta/entrar\n2. Digite o e-mail ${c.email}\n3. Toque em "Já tenho um código"\n4. Digite ${codigo}\n\nO código vale por 1 hora e serve uma vez. Não passe para ninguém.`,
    });
    router.refresh();
  }

  return (
    <section aria-labelledby="ficha-acesso" className={`mb-6 p-5 ${cartao}`}>
      <h2 id="ficha-acesso" className={tituloSecao}>
        Área do atleta
      </h2>
      <p className="mt-1 text-[15px] text-painel-suave">
        {contatos.length > 0
          ? "Não tem senha: a pessoa entra com um código. Gere aqui e mande pelo WhatsApp se o e-mail não chegar."
          : "Ninguém consegue entrar ainda. Preencha o e-mail e a data de nascimento na ficha."}
      </p>
      {contatos.map((c) => {
        const zap = gerado?.quem === c.quem && c.telefone ? linkWhatsAppCom(c.telefone, gerado.mensagem) : null;
        return (
          <div key={c.quem} className="mt-3 border-t border-painel-linha pt-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium">{c.rotulo}</p>
                <p className="break-all text-sm text-painel-suave">{c.email}</p>
                {!c.veMensalidades && <p className="text-sm text-painel-suave">Não vê as mensalidades.</p>}
              </div>
              <button type="button" disabled={ocupado} onClick={() => gerar(c)} className={botaoSecundario}>
                {gerado?.quem === c.quem ? "Gerar outro" : "Gerar código"}
              </button>
            </div>
            {gerado?.quem === c.quem && (
              <div role="status" className="mt-3 rounded-xl bg-painel-realce p-4">
                <p className="text-3xl font-bold tabular-nums tracking-[0.2em] text-forest-700">{gerado.codigo}</p>
                <p className="mt-1 text-sm">Vale por 1 hora e serve uma vez. Só mande para o dono deste e-mail.</p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {zap && (
                    <a href={zap} target="_blank" rel="noopener noreferrer" className={botaoVerde}>
                      <Icone nome="whatsapp" className="h-[18px] w-[18px]" />
                      Mandar no WhatsApp
                    </a>
                  )}
                  <BotaoCopiar texto={gerado.mensagem}>Copiar mensagem</BotaoCopiar>
                </div>
              </div>
            )}
          </div>
        );
      })}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {erro}
        </p>
      )}
    </section>
  );
}
