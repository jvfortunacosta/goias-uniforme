"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { botaoPerigo, botaoSecundario, cartao, tituloSecao } from "@/components/AdminUi";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { enviarJson } from "@/lib/enviarJson";

/** Parar de cobrar ou apagar o cadastro, no fim da tela de edição. */
export function AtletaSituacao({
  id,
  nome,
  ativo,
  temPagamento,
}: {
  id: string;
  nome: string;
  ativo: boolean;
  /** Quem já pagou algum mês só pode ser desativado. */
  temPagamento: boolean;
}) {
  const router = useRouter();
  const [janela, setJanela] = useState<"situacao" | "excluir" | null>(null);

  async function mudarSituacao() {
    const r = await enviarJson("PATCH", `/api/admin/atletas/${id}`, { ativo: !ativo });
    if (!r.ok) return r.erro;
    router.push(`/admin/atletas/${id}`);
    router.refresh();
  }
  async function excluir() {
    const r = await enviarJson("DELETE", `/api/admin/atletas/${id}`);
    if (!r.ok) return r.erro;
    router.push("/admin/atletas");
    router.refresh();
  }

  return (
    <section aria-labelledby="atleta-situacao" className={`mt-8 max-w-3xl p-5 sm:p-6 ${cartao}`}>
      <h2 id="atleta-situacao" className={tituloSecao}>
        {ativo ? "Saiu do time?" : "Atleta inativo"}
      </h2>
      <p className="mt-1.5 text-[15px] text-painel-suave">
        {ativo
          ? "Desativar para as próximas cobranças e guarda o histórico."
          : "Nenhuma mensalidade nova é criada enquanto estiver inativo."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <button type="button" onClick={() => setJanela("situacao")} className={botaoSecundario}>
          {ativo ? "Desativar atleta" : "Reativar atleta"}
        </button>
        {!temPagamento && (
          <button type="button" onClick={() => setJanela("excluir")} className={botaoPerigo}>
            Excluir cadastro
          </button>
        )}
      </div>
      <ConfirmDialog
        aberto={janela === "situacao"}
        titulo={ativo ? `Desativar ${nome}?` : `Reativar ${nome}?`}
        descricao={
          ativo
            ? "Nenhuma mensalidade nova será criada. O que já está em aberto continua em aberto na ficha."
            : "O atleta volta a ser cobrado nos próximos meses."
        }
        rotuloConfirmar={ativo ? "Desativar" : "Reativar"}
        aoConfirmar={mudarSituacao}
        aoFechar={() => setJanela(null)}
      />
      <ConfirmDialog
        aberto={janela === "excluir"}
        titulo={`Excluir o cadastro de ${nome}?`}
        descricao="O cadastro, as mensalidades e o histórico são apagados de vez. Não dá para desfazer."
        rotuloConfirmar="Excluir cadastro"
        perigo
        aoConfirmar={excluir}
        aoFechar={() => setJanela(null)}
      />
    </section>
  );
}
