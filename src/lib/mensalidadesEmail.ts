import { getResend, EMAIL_FROM } from "./resend";
import { escapeHtml, formatCents } from "./format";
import { modoAsaas } from "./asaas";
import { diaCompleto, fraseVencimento, maiuscula, mesEAno, nomeDoMes, type MesCobrado } from "./mensalidades";

type Email = { assunto: string; html: string };

function moldura(titulo: string, corpo: string) {
  return `<div style="margin:0;padding:24px 12px;background:#f5f7f5">
  <div style="max-width:520px;margin:0 auto;padding:28px 24px;background:#ffffff;border:1px solid #dde3de;border-radius:12px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#14201a">
    <p style="margin:0 0 4px;font-size:14px;font-weight:bold;color:#004c1b">Goiás F.A.</p>
    <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${titulo}</h1>
    ${corpo}
  </div>
</div>`;
}

const botao = (link: string, texto: string) =>
  `<a href="${escapeHtml(link)}" style="display:inline-block;padding:13px 22px;border-radius:8px;background:#004c1b;color:#ffffff;font-weight:bold;text-decoration:none">${texto}</a>`;

/** Cobrança de um ou mais meses. Quem paga pode ser o atleta ou o responsável. */
export function emailDeCobranca(dados: {
  pagador: { nome: string; responsavel: boolean };
  atleta: string;
  meses: MesCobrado[];
  hoje: string;
}): Email {
  const { pagador, atleta, meses, hoje } = dados;
  const de = pagador.responsavel ? ` de ${escapeHtml(atleta)}` : "";
  const ola = `<p style="margin:0 0 12px">Olá, ${escapeHtml(pagador.nome)}!</p>`;
  const rodape = `<p style="margin:20px 0 0;font-size:14px;color:#56625b">Se já pagou, pode desconsiderar este e-mail. Dúvidas? É só responder aqui.</p>`;

  if (meses.length === 1) {
    const m = meses[0];
    const atrasada = m.vencimento < hoje;
    return {
      assunto: atrasada
        ? `Mensalidade de ${nomeDoMes(m.competencia)} em aberto, Goiás F.A.`
        : `Mensalidade de ${nomeDoMes(m.competencia)}: ${fraseVencimento(m.vencimento, hoje)}, Goiás F.A.`,
      html: moldura(
        `Mensalidade de ${mesEAno(m.competencia)}`,
        `${ola}
    <p style="margin:0 0 16px">A mensalidade${de} ${fraseVencimento(m.vencimento, hoje)}.</p>
    <p style="margin:0 0 20px;font-size:26px;font-weight:bold">${formatCents(m.valorCents)}</p>
    ${m.link ? `<p style="margin:0">${botao(m.link, "Pagar mensalidade")}</p><p style="margin:12px 0 0;font-size:14px;color:#56625b">Você escolhe: Pix, boleto ou cartão.</p>` : ""}
    ${rodape}`
      ),
    };
  }

  const linhas = meses
    .map(
      (m) => `<tr>
        <td style="padding:12px 0;border-top:1px solid #dde3de">${maiuscula(mesEAno(m.competencia))}<br><span style="font-size:14px;color:#56625b">${fraseVencimento(m.vencimento, hoje)}</span></td>
        <td style="padding:12px 8px;border-top:1px solid #dde3de;text-align:right;font-weight:bold;white-space:nowrap">${formatCents(m.valorCents)}</td>
        <td style="padding:12px 0;border-top:1px solid #dde3de;text-align:right">${m.link ? `<a href="${escapeHtml(m.link)}" style="color:#004c1b;font-weight:bold">Pagar</a>` : ""}</td>
      </tr>`
    )
    .join("");
  return {
    assunto: `${meses.length} mensalidades em aberto, Goiás F.A.`,
    html: moldura(
      `${meses.length} mensalidades em aberto`,
      `${ola}
    <p style="margin:0 0 12px">Estas mensalidades${de} estão em aberto:</p>
    <table role="presentation" style="width:100%;border-collapse:collapse">${linhas}</table>
    <p style="margin:16px 0 0">Total: <strong>${formatCents(meses.reduce((t, m) => t + m.valorCents, 0))}</strong></p>
    ${rodape}`
    ),
  };
}

/** Parcela de acordo de mensalidades atrasadas. */
export function emailDeParcela(dados: {
  pagador: { nome: string; responsavel: boolean };
  atleta: string;
  descricao: string;
  valorCents: number;
  vencimento: string;
  link: string;
  hoje: string;
}): Email {
  const frase = fraseVencimento(dados.vencimento, dados.hoje);
  const de = dados.pagador.responsavel ? ` de ${escapeHtml(dados.atleta)}` : "";
  return {
    assunto: `${maiuscula(dados.descricao)} ${frase}, Goiás F.A.`,
    html: moldura(
      "Acordo de mensalidades",
      `<p style="margin:0 0 12px">Olá, ${escapeHtml(dados.pagador.nome)}!</p>
    <p style="margin:0 0 16px">A ${dados.descricao}${de} ${frase}.</p>
    <p style="margin:0 0 20px;font-size:26px;font-weight:bold">${formatCents(dados.valorCents)}</p>
    <p style="margin:0">${botao(dados.link, "Pagar parcela")}</p>
    <p style="margin:20px 0 0;font-size:14px;color:#56625b">Se já pagou, pode desconsiderar este e-mail.</p>`
    ),
  };
}

export function emailDeRecibo(dados: {
  pagador: { nome: string; responsavel: boolean };
  atleta: string;
  competencia: string;
  valorCents: number;
  pagoEm: string;
}): Email {
  const de = dados.pagador.responsavel ? ` de ${escapeHtml(dados.atleta)}` : "";
  return {
    assunto: `Recebemos a mensalidade de ${nomeDoMes(dados.competencia)}, Goiás F.A.`,
    html: moldura(
      "Pagamento recebido",
      `<p style="margin:0 0 12px">Olá, ${escapeHtml(dados.pagador.nome)}!</p>
    <p style="margin:0">Recebemos ${formatCents(dados.valorCents)} da mensalidade${de} de ${mesEAno(dados.competencia)}, em ${diaCompleto(dados.pagoEm)}. Obrigado!</p>`
    ),
  };
}

export type ResultadoEnvio = "enviado" | "enviado_teste" | "nao_enviado_teste" | "sem_servico" | "falhou";

/**
 * Para onde o e-mail vai. Em modo de teste nenhum atleta recebe nada: vai pro
 * endereço de MENSALIDADES_EMAIL_TESTE, ou não sai.
 */
export function destinoDoEmail(email: string): string | null {
  if (modoAsaas() === "producao") return email;
  return process.env.MENSALIDADES_EMAIL_TESTE?.trim() || null;
}

export async function enviarEmail(para: string, email: Email): Promise<ResultadoEnvio> {
  const teste = modoAsaas() !== "producao";
  const destino = destinoDoEmail(para);
  if (!destino) return "nao_enviado_teste";
  const resend = getResend();
  if (!resend) return "sem_servico";
  try {
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: destino,
      subject: teste ? `[TESTE] ${email.assunto}` : email.assunto,
      html: email.html,
    });
    if (error) {
      console.error("Resend recusou o e-mail de mensalidade:", error.name);
      return "falhou";
    }
    return teste ? "enviado_teste" : "enviado";
  } catch (e) {
    console.error("Erro ao enviar e-mail de mensalidade:", e instanceof Error ? e.message : e);
    return "falhou";
  }
}
