"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { botaoPerigo, botaoPrimario, botaoSecundario, campoTexto, cartao, Selo } from "@/components/AdminUi";
import { enviarJson } from "@/lib/enviarJson";
import { formatCents } from "@/lib/format";
import { maiuscula, mesEAno } from "@/lib/mensalidades";

type Cadastro = {
  id: string;
  criadoEm: string;
  nome: string;
  planoId: string;
  existente: { id: string; nome: string; planoId: string } | null;
  linhas: { rotulo: string; antes: string | null; depois: string }[];
  ativaSenha: boolean;
};

export function AprovarCadastro({
  cadastro: c,
  planos,
  meses,
  mesPadrao,
}: {
  cadastro: Cadastro;
  planos: { id: string; nome: string; valorCents: number }[];
  meses: string[];
  mesPadrao: string;
}) {
  const router = useRouter();
  const [planoId, setPlanoId] = useState(c.planoId);
  const [cobrarDesde, setCobrarDesde] = useState(mesPadrao);
  const [recusando, setRecusando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const nomeDoPlano = (id: string) => planos.find((p) => p.id === id)?.nome ?? id;
  const trocaContato = c.linhas.some((l) => /E-mail|CPF|WhatsApp do/.test(l.rotulo) && l.antes && l.antes !== "vazio");

  async function fazer(metodo: "POST" | "DELETE") {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson<{ id: string; aviso?: string; temSenha?: boolean }>(
      metodo,
      `/api/admin/atletas/cadastros/${c.id}`,
      metodo === "POST" ? { atletaId: c.existente?.id ?? null, planoId, cobrarDesde } : undefined
    );
    if (!r.ok || r.dados.aviso) {
      setOcupado(false);
      setErro(r.ok ? r.dados.aviso! : r.erro);
      if (!r.ok) return;
    }
    // Sem senha liberada, a ficha é onde a equipe manda o link.
    if (metodo === "POST" && r.ok && r.dados.temSenha === false) {
      router.push(`/admin/atletas/${r.dados.id}`);
      return;
    }
    router.refresh();
  }

  return (
    <article className={`p-5 ${cartao}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="text-lg font-semibold">{c.nome}</h3>
        <Selo tom={c.existente ? "neutro" : "sucesso"}>{c.existente ? "Já está no time" : "Novo"}</Selo>
      </div>
      <p className="text-sm text-painel-suave">Enviado em {c.criadoEm}</p>
      {c.existente && (
        <p className="mt-2 text-[15px]">
          Aprovar atualiza a ficha de <strong>{c.existente.nome}</strong> só no que aparece abaixo.
        </p>
      )}
      {trocaContato && (
        <p className="mt-3 rounded-xl bg-[#fff0d2] px-4 py-2.5 text-[15px] text-[#7a4300]">
          Este envio troca o contato ou o CPF da ficha. Confirme com a pessoa antes: quem tiver o e-mail novo passa a entrar no
          lugar dela.
        </p>
      )}
      {c.existente && c.ativaSenha && (
        <p className="mt-3 rounded-xl bg-[#fff0d2] px-4 py-2.5 text-[15px] text-[#7a4300]">
          Aprovar também libera a senha criada neste envio. Confirme com {c.existente.nome.split(" ")[0]} que o envio é da
          própria pessoa.
        </p>
      )}
      {c.linhas.length === 0 ? (
        <p className="mt-3 text-[15px] text-painel-suave">Nada mudou em relação à ficha.</p>
      ) : (
        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {c.linhas.map((l) => (
            <div key={l.rotulo} className="min-w-0">
              <dt className="text-sm text-painel-suave">{l.rotulo}</dt>
              <dd className="break-words text-[15px]">
                {l.antes && <span className="block text-sm text-painel-suave">Antes: {l.antes}</span>}
                {l.depois}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {c.existente ? (
        c.planoId !== c.existente.planoId && (
          <p className="mt-3 text-[15px]">
            Informou a categoria {nomeDoPlano(c.planoId)}, mas a ficha está em {nomeDoPlano(c.existente.planoId)}. A categoria não
            muda aqui: se for o caso, edite a ficha.
          </p>
        )
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Categoria
            <select value={planoId} onChange={(e) => setPlanoId(e.target.value)} className={`${campoTexto} mt-1 font-normal`}>
              {planos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}, {formatCents(p.valorCents)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Primeiro mês cobrado
            <select value={cobrarDesde} onChange={(e) => setCobrarDesde(e.target.value)} className={`${campoTexto} mt-1 font-normal`}>
              {meses.map((m) => (
                <option key={m} value={m}>
                  {maiuscula(mesEAno(m))}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {recusando ? (
          <>
            <span className="text-[15px]">Recusar apaga este envio.</span>
            <button type="button" disabled={ocupado} onClick={() => fazer("DELETE")} className={botaoPerigo}>
              Recusar e apagar
            </button>
            <button type="button" onClick={() => setRecusando(false)} className={botaoSecundario}>
              Voltar
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={ocupado} onClick={() => fazer("POST")} className={botaoPrimario}>
              {ocupado ? "Aguarde..." : c.existente ? "Atualizar ficha" : "Aprovar atleta"}
            </button>
            <button type="button" disabled={ocupado} onClick={() => setRecusando(true)} className={botaoSecundario}>
              Recusar
            </button>
          </>
        )}
      </div>
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {erro}
        </p>
      )}
    </article>
  );
}
