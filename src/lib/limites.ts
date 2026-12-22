import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { clientIp } from "./rateLimit";

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;

// Folgados de propósito: até dez/2026, quem mais tentou fez 4 pedidos numa hora.
// O limite por IP é maior porque um time inteiro pode estar no mesmo wi-fi.
export const LIMITES = {
  pedidoPorEmail: { acao: "pedido-email", limite: 6, janelaMs: HORA },
  pedidoPorIp: { acao: "pedido-ip", limite: 30, janelaMs: HORA },
  inscricaoPorEmail: { acao: "inscricao-email", limite: 8, janelaMs: HORA },
  inscricaoPorIp: { acao: "inscricao-ip", limite: 40, janelaMs: HORA },
  cartaoPorInscricao: { acao: "cartao-inscricao", limite: 6, janelaMs: HORA },
  cartaoPorIp: { acao: "cartao-ip", limite: 20, janelaMs: HORA },
  // Segura quem troca de IP a cada tentativa. O Pix e o link do Mercado Pago
  // continuam funcionando quando este enche.
  cartaoNoSite: { acao: "cartao-site", limite: 60, janelaMs: HORA },
  pixPorInscricao: { acao: "pix-inscricao", limite: 10, janelaMs: HORA },
  linkPorInscricao: { acao: "link-inscricao", limite: 10, janelaMs: HORA },
  pagamentoPorIp: { acao: "pagamento-ip", limite: 60, janelaMs: HORA },
  codigoPorEmail: { acao: "codigo-email", limite: 5, janelaMs: HORA },
  codigoPorIp: { acao: "codigo-ip", limite: 40, janelaMs: HORA },
  entrarAtletaPorIp: { acao: "entrar-atleta-ip", limite: 60, janelaMs: HORA },
  cadastroPorIp: { acao: "cadastro-atleta-ip", limite: 60, janelaMs: HORA },
  loginPorIp: { acao: "login-ip", limite: 20, janelaMs: 15 * MINUTO },
  // Cada pedido abre um Checkout no Asaas.
  debitoPorAtleta: { acao: "debito-atleta", limite: 10, janelaMs: HORA },
} as const;

type Limite = (typeof LIMITES)[keyof typeof LIMITES];

/**
 * Um aparelho com IPv6 troca de endereço à vontade dentro da própria rede, então
 * conta a rede (os quatro primeiros blocos), não o endereço inteiro.
 */
export function redeDoIp(ip: string): string {
  if (!ip.includes(":")) return ip;
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1);
  const [inicio, fim] = ip.toLowerCase().split("::");
  const antes = inicio ? inicio.split(":") : [];
  const depois = fim ? fim.split(":") : [];
  const zeros = fim === undefined ? 0 : Math.max(0, 8 - antes.length - depois.length);
  return [...antes, ...Array<string>(zeros).fill("0"), ...depois]
    .slice(0, 4)
    .map((bloco) => bloco.replace(/^0+(?=.)/, ""))
    .join(":");
}

/** "Ana+loja@x.com" e "ana@x.com" caem na mesma caixa de entrada. */
export function caixaDeEmail(email: string): string {
  const limpo = email.trim().toLowerCase();
  const arroba = limpo.lastIndexOf("@");
  return limpo.slice(0, arroba).replace(/\+.*$/, "") + limpo.slice(arroba);
}

function chave(acao: string, quem: string) {
  return createHmac("sha256", process.env.JWT_SECRET ?? "").update(`${acao}|${quem}`).digest("hex");
}

/**
 * Conta mais um uso e diz se ainda está dentro do limite. A soma é feita numa
 * operação só no banco, então pedidos ao mesmo tempo não passam despercebidos,
 * e vale pra todas as cópias do site na Vercel.
 */
export async function dentroDoLimite(tipo: Limite, quem: string): Promise<boolean> {
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + tipo.janelaMs);
  const [linha] = await prisma.$queryRaw<{ contagem: number }[]>`
    INSERT INTO "LimiteUso" ("chave", "contagem", "expiraEm")
    VALUES (${chave(tipo.acao, quem)}, 1, ${expiraEm})
    ON CONFLICT ("chave") DO UPDATE SET
      "contagem" = CASE WHEN "LimiteUso"."expiraEm" <= ${agora} THEN 1 ELSE "LimiteUso"."contagem" + 1 END,
      "expiraEm" = CASE WHEN "LimiteUso"."expiraEm" <= ${agora} THEN ${expiraEm} ELSE "LimiteUso"."expiraEm" END
    RETURNING "contagem"`;
  // Faxina ocasional, pra tabela não crescer com contadores vencidos.
  if (Math.random() < 0.02) {
    await prisma.limiteUso.deleteMany({ where: { expiraEm: { lte: agora } } });
  }
  return linha.contagem <= tipo.limite;
}

export const limitePorIp = (tipo: Limite, req: NextRequest) =>
  dentroDoLimite(tipo, redeDoIp(clientIp(req)));
