"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPrimario, botaoSecundario, botaoVerde, campoTexto, cartao, Selo, tituloSecao } from "@/components/AdminUi";
import { BotaoCopiar } from "@/components/BotaoCopiar";
import { Icone } from "@/components/Icone";
import { linkWhatsAppCom } from "@/lib/contato";
import { enviarJson } from "@/lib/enviarJson";
import { gerarSenhaAleatoria, SENHA_ATLETA_MINIMA } from "@/lib/senha";

type Contato = {
  quem: "atleta" | "responsavel";
  rotulo: string;
  nome: string;
  email: string;
  telefone: string | null;
  veMensalidades: boolean;
  temSenha: boolean;
};

function AcessoDoContato({ atletaId, c }: { atletaId: string; c: Contato }) {
  const router = useRouter();
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [trocando, setTrocando] = useState(false);
  const [senha, setSenha] = useState("");
  const [trocada, setTrocada] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const primeiro = c.nome.trim().split(/\s+/)[0];
  const campo = `senha-${c.quem}`;
  // Não espera a página recarregar para mostrar a senha que acabou de ser salva.
  const temSenha = c.temSenha || trocada;

  async function enviar(nova?: string) {
    setOcupado(true);
    setErro(null);
    setMensagem(null);
    setTrocada(false);
    const r = await enviarJson<{ token: string | null }>("POST", `/api/admin/atletas/${atletaId}/senha`, { quem: c.quem, senha: nova });
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    if (nova) {
      setTrocada(true);
      setTrocando(false);
      setSenha("");
    } else {
      setMensagem(
        `Olá, ${primeiro}! Crie a sua senha para entrar na área do atleta do Goiás F.A.:\n\n${location.origin}/atleta/senha/${r.dados.token}\n\nDepois é só entrar em ${location.origin}/atleta com o e-mail ${c.email} e a sua senha.\n\nO link vale por 7 dias e serve uma vez. Não passe para ninguém.`
      );
    }
    router.refresh();
  }

  const zap = mensagem && c.telefone ? linkWhatsAppCom(c.telefone, mensagem) : null;
  return (
    <div className="mt-3 border-t border-painel-linha pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[15px] font-medium">
            {c.rotulo}
            <Selo tom={temSenha ? "sucesso" : "neutro"}>{temSenha ? "Senha criada" : "Sem senha"}</Selo>
          </p>
          <p className="break-all text-sm text-painel-suave">{c.email}</p>
          {!c.veMensalidades && <p className="text-sm text-painel-suave">Não vê as mensalidades.</p>}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={ocupado} onClick={() => enviar()} className={botaoSecundario}>
            {temSenha ? "Link para nova senha" : "Link para criar senha"}
          </button>
          {!trocando && (
            <button type="button" disabled={ocupado} onClick={() => setTrocando(true)} className={botaoSecundario}>
              Trocar senha
            </button>
          )}
        </div>
      </div>
      {mensagem && (
        <div role="status" className="mt-3 rounded-xl bg-painel-realce p-4">
          <p className="text-[15px]">Link pronto. Vale por 7 dias e serve uma vez. Só mande para o dono deste e-mail.</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {zap && (
              <a href={zap} target="_blank" rel="noopener noreferrer" className={botaoVerde}>
                <Icone nome="whatsapp" className="h-[18px] w-[18px]" />
                Mandar no WhatsApp
              </a>
            )}
            <BotaoCopiar texto={mensagem}>Copiar mensagem</BotaoCopiar>
          </div>
        </div>
      )}
      {trocando && (
        <form
          className="mt-3 rounded-xl bg-painel-fundo p-4"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(senha);
          }}
        >
          <label htmlFor={campo} className="mb-1 block text-sm font-medium">
            Senha nova de {primeiro}
          </label>
          <div className="flex flex-wrap gap-2.5">
            <input
              id={campo}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              minLength={SENHA_ATLETA_MINIMA}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={`${campoTexto} min-w-0 flex-1`}
            />
            <button type="button" onClick={() => setSenha(gerarSenhaAleatoria(10))} className={botaoSecundario}>
              Gerar
            </button>
          </div>
          <p className="mt-1 text-sm text-painel-suave">
            Pelo menos {SENHA_ATLETA_MINIMA} caracteres. Anote antes de salvar: ela não aparece de novo.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button type="submit" disabled={ocupado} className={botaoPrimario}>
              {ocupado ? "Salvando..." : "Salvar senha"}
            </button>
            <button type="button" onClick={() => setTrocando(false)} className={botaoSecundario}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {trocada && (
        <p role="status" className="mt-3 text-[15px] font-medium text-forest-700">
          Senha trocada. {primeiro} precisa entrar de novo nos aparelhos.
        </p>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}

export function AcessoDoAtleta({ atletaId, contatos }: { atletaId: string; contatos: Contato[] }) {
  return (
    <section aria-labelledby="ficha-acesso" className={`mb-6 p-5 ${cartao}`}>
      <h2 id="ficha-acesso" className={tituloSecao}>
        Área do atleta
      </h2>
      <p className="mt-1 text-[15px] text-painel-suave">
        {contatos.length > 0
          ? "Mande o link para a pessoa criar a própria senha, ou troque por aqui se ela esqueceu."
          : "Ninguém consegue entrar ainda. Preencha o e-mail e a data de nascimento na ficha."}
      </p>
      {contatos.map((c) => (
        <AcessoDoContato key={c.quem} atletaId={atletaId} c={c} />
      ))}
    </section>
  );
}
