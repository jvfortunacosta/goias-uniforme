"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { botaoPrimario, botaoSecundario, botaoVerde } from "@/components/AdminUi";
import { Icone } from "@/components/Icone";
import { Janela } from "@/components/Janela";
import { enviarJson } from "@/lib/enviarJson";
import { formatCents } from "@/lib/format";

type Preparada = {
  mensagem: string;
  whatsapp: string | null;
  email: string | null;
  para: string;
  totalCents: number;
  modo: "desligado" | "teste" | "producao";
  /** O que falta no cadastro pra ter link de pagamento. */
  falta: string | null;
};

// Abre a mensagem pronta antes de mandar: a equipe vê o que o atleta vai ler e
// escolhe WhatsApp ou e-mail. Nada sai só de abrir a janela.
export function BotaoCobrar({ atletaId, nome, destaque = false }: { atletaId: string; nome: string; destaque?: boolean }) {
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [preparada, setPreparada] = useState<Preparada | null>(null);
  const [ocupado, setOcupado] = useState<"preparando" | "enviando" | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string; completar?: boolean } | null>(null);
  const url = `/api/admin/atletas/${atletaId}/cobrar`;

  async function abrir() {
    setAberta(true);
    setPreparada(null);
    setAviso(null);
    setOcupado("preparando");
    const r = await enviarJson<Preparada>("POST", url, { canal: "preparar" });
    setOcupado(null);
    if (r.ok) setPreparada(r.dados);
    else setAviso({ tipo: "erro", texto: r.erro, completar: r.completar });
  }

  async function mandarEmail() {
    setOcupado("enviando");
    setAviso(null);
    const r = await enviarJson<{ aviso: string }>("POST", url, { canal: "email" });
    setOcupado(null);
    setAviso(r.ok ? { tipo: "ok", texto: r.dados.aviso } : { tipo: "erro", texto: r.erro });
  }

  function anotarWhatsApp() {
    // A conversa abre em outra aba; aqui só fica registrado no histórico.
    void enviarJson("POST", url, { canal: "whatsapp" });
    setAviso({ tipo: "ok", texto: "Conversa aberta no WhatsApp. Confira e toque em enviar por lá." });
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label={destaque ? undefined : `Cobrar ${nome}`}
        className={destaque ? botaoPrimario : botaoVerde}
      >
        <Icone nome="whatsapp" className="h-[18px] w-[18px]" />
        Cobrar
      </button>
      <Janela
        aberta={aberta}
        titulo={`Cobrar ${nome}`}
        aoFechar={() => {
          setAberta(false);
          router.refresh();
        }}
      >
        {ocupado === "preparando" && (
          <p role="status" className="py-8 text-center text-painel-suave">
            Preparando a mensagem...
          </p>
        )}
        {preparada && (
          <>
            <p className="text-sm text-painel-suave">
              Vai para <strong className="font-semibold text-painel-tinta">{preparada.para}</strong>, total{" "}
              <strong className="font-semibold text-painel-tinta">{formatCents(preparada.totalCents)}</strong>.
            </p>
            {preparada.falta && preparada.modo !== "desligado" && (
              <p className="mt-3 rounded-lg bg-[#fff0d2] px-3 py-2 text-sm text-[#7a4300]">
                Mensagem sem link de pagamento: falta {preparada.falta}.{" "}
                <Link href={`/admin/atletas/${atletaId}/editar`} className="font-semibold underline underline-offset-2">
                  Completar cadastro
                </Link>
              </p>
            )}
            {!preparada.falta && preparada.modo === "teste" && (
              <p className="mt-3 rounded-lg bg-[#fff0d2] px-3 py-2 text-sm text-[#7a4300]">
                Modo de teste: os links abaixo não cobram de verdade. Não mande para atletas ainda.
              </p>
            )}
            <p className="mt-3 max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-painel-fundo px-4 py-3 text-sm leading-relaxed">
              {preparada.mensagem}
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              {preparada.whatsapp ? (
                <a
                  href={preparada.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={anotarWhatsApp}
                  className={`${botaoPrimario} flex-1`}
                >
                  <Icone nome="whatsapp" className="h-[18px] w-[18px]" />
                  Abrir no WhatsApp
                </a>
              ) : (
                <p className="flex-1 self-center text-sm text-painel-suave">Sem WhatsApp no cadastro.</p>
              )}
              {preparada.email && !preparada.falta && preparada.modo !== "desligado" && (
                <button
                  type="button"
                  onClick={mandarEmail}
                  disabled={ocupado !== null}
                  className={`${botaoSecundario} flex-1`}
                >
                  <Icone nome="email" className="h-[18px] w-[18px]" />
                  {ocupado === "enviando" ? "Enviando..." : "Enviar por e-mail"}
                </button>
              )}
            </div>
          </>
        )}
        <p
          role={aviso?.tipo === "erro" ? "alert" : "status"}
          className={`text-sm ${aviso ? "mt-3" : ""} ${aviso?.tipo === "erro" ? "text-red-700" : "font-medium text-forest-500"}`}
        >
          {aviso?.texto}
        </p>
        {aviso?.completar && (
          <Link href={`/admin/atletas/${atletaId}/editar`} className={`${botaoPrimario} mt-4 w-full`}>
            Completar cadastro
          </Link>
        )}
      </Janela>
    </>
  );
}
