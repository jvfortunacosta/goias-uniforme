import Link from "next/link";
import type { ModoAsaas } from "@/lib/asaas";
import { Icone } from "@/components/Icone";

/** Lembra em que pé está a ligação com o Asaas. Some quando está valendo. */
export function AvisoAsaas({ modo }: { modo: ModoAsaas }) {
  if (modo === "producao") return null;
  return (
    <p className="mb-6 flex items-start gap-3 rounded-2xl bg-[#fff0d2] px-5 py-3.5 text-sm text-[#7a4300]">
      <Icone nome="alerta" className="mt-px h-5 w-5" />
      <span>
        {modo === "teste" ? (
          <>
            <strong className="font-semibold">Modo de teste.</strong> Os links não cobram de verdade e nenhum atleta
            recebe e-mail.
          </>
        ) : (
          <>
            <strong className="font-semibold">O Asaas ainda não está conectado.</strong> Já dá pra cadastrar atletas e
            registrar pagamentos. Os links de Pix, boleto e cartão saem depois da conexão.
          </>
        )}{" "}
        <Link href="/admin/mensalidades/config" className="font-semibold underline underline-offset-2">
          Ver configuração
        </Link>
      </span>
    </p>
  );
}
