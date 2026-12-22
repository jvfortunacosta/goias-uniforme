import { modoAsaas } from "./asaas";
import { normalizarTelefone } from "./contato";
import { formatCents } from "./format";
import { fraseVencimento } from "./mensalidades";
import { prisma } from "./prisma";

// Lembretes pela API oficial do WhatsApp (Meta). Fica desligado até existirem
// WHATSAPP_TOKEN e WHATSAPP_NUMERO_ID. Fora de uma conversa aberta, a Meta só
// deixa mandar modelo aprovado. Texto do modelo, categoria Utilidade, pt_BR:
//
//   Olá, {{1}}! Lembrete do Goiás F.A.: {{2}}, no valor de {{3}}, {{4}}.
//   Para pagar por Pix, boleto ou cartão: {{5}}
//   Se já pagou, pode desconsiderar.

const VERSAO_DA_API = "v27.0";

export const whatsappLigado = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_NUMERO_ID);

/**
 * Como no e-mail, em modo de teste nenhum atleta recebe nada: vai pro número de
 * WHATSAPP_TESTE, ou não sai.
 */
export function destinoDoWhatsApp(telefone: string | null): string | null {
  const escolhido = modoAsaas() === "producao" ? telefone : process.env.WHATSAPP_TESTE;
  const d = normalizarTelefone(escolhido ?? "").replace(/^0/, "");
  return d.length === 10 || d.length === 11 ? `55${d}` : null;
}

function enderecoBase() {
  if (process.env.NODE_ENV !== "production" && process.env.WHATSAPP_API_URL) return process.env.WHATSAPP_API_URL;
  return `https://graph.facebook.com/${VERSAO_DA_API}`;
}

async function enviarModelo(para: string, parametros: string[]): Promise<boolean> {
  try {
    const res = await fetch(`${enderecoBase()}/${process.env.WHATSAPP_NUMERO_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: para,
        type: "template",
        template: {
          name: process.env.WHATSAPP_MODELO || "lembrete_mensalidade",
          language: { code: "pt_BR" },
          components: [{ type: "body", parameters: parametros.map((text) => ({ type: "text", text })) }],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return true;
    const dados = await res.json().catch(() => null);
    console.error("WhatsApp recusou o lembrete:", res.status, dados?.error?.code ?? "");
  } catch (e) {
    console.error("Erro ao mandar WhatsApp:", e instanceof Error ? e.name : "desconhecido");
  }
  return false;
}

/**
 * Lembrete que acompanha o e-mail. Só pra quem autorizou no cadastro, e nunca
 * derruba a rotina: se falhar, o e-mail já saiu.
 */
export async function avisarPorWhatsApp(a: {
  atleta: { id: string; nome: string; aceitaWhatsapp: boolean };
  pagador: { nome: string; telefone: string | null; responsavel: boolean };
  mensalidadeId?: string;
  /** Chave do aviso por e-mail: o do WhatsApp usa a mesma, com prefixo. */
  chave: string;
  descricao: string;
  valorCents: number;
  vencimento: string;
  link: string | null;
  hoje: string;
}): Promise<boolean> {
  if (!whatsappLigado() || !a.atleta.aceitaWhatsapp || !a.link) return false;
  const para = destinoDoWhatsApp(a.pagador.telefone);
  if (!para) return false;

  const chave = `whatsapp:${a.chave}`;
  const reserva = await prisma.historicoAtleta.createMany({
    data: {
      atletaId: a.atleta.id,
      mensalidadeId: a.mensalidadeId,
      tipo: "whatsapp",
      descricao: `Lembrete por WhatsApp: ${a.descricao}${modoAsaas() === "producao" ? "" : " (número de teste)"}`,
      chave,
    },
    skipDuplicates: true,
  });
  if (reserva.count === 0) return false;
  const primeiroNome = a.pagador.nome.trim().split(/\s+/)[0];
  const descricao = a.pagador.responsavel ? `${a.descricao} de ${a.atleta.nome}` : a.descricao;
  const enviou = await enviarModelo(para, [
    primeiroNome,
    descricao,
    formatCents(a.valorCents).replace(/\s/g, " "),
    fraseVencimento(a.vencimento, a.hoje),
    a.link,
  ]);
  if (!enviou) await prisma.historicoAtleta.delete({ where: { chave } });
  return enviou;
}
