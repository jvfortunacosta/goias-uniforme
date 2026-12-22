import { diaValido, paraData, paraDia } from "./mensalidades";

// Contas dos acordos, sem banco, pra dar pra testar.

export const MAX_PARCELAS = 12;

/** Divide sem perder centavo: a sobra vai nas primeiras parcelas. */
export function dividirEmParcelas(totalCents: number, quantas: number): number[] {
  const base = Math.floor(totalCents / quantas);
  const sobra = totalCents - base * quantas;
  return Array.from({ length: quantas }, (_, i) => base + (i < sobra ? 1 : 0));
}

/** Um vencimento por mês, no mesmo dia. Dia 31 vira o último dia do mês curto. */
export function vencimentosMensais(primeiro: string, quantas: number): string[] {
  if (!diaValido(primeiro)) throw new Error("Data inválida.");
  const [ano, mes, dia] = primeiro.split("-").map(Number);
  return Array.from({ length: quantas }, (_, i) => {
    const ultimoDia = new Date(Date.UTC(ano, mes + i, 0)).getUTCDate();
    return paraDia(new Date(Date.UTC(ano, mes - 1 + i, Math.min(dia, ultimoDia))));
  });
}

/**
 * Acordo cancelado: o que já foi pago abate os meses, do mais antigo pro mais
 * novo. `restoCents` 0 = mês quitado.
 */
export function abaterPago<T extends { valorCents: number }>(meses: T[], pagoCents: number) {
  let credito = pagoCents;
  return meses.map((mes) => {
    const abatido = Math.min(credito, mes.valorCents);
    credito -= abatido;
    return { mes, abatidoCents: abatido, restoCents: mes.valorCents - abatido };
  });
}

export const vencida = (p: { status: string; vencimento: Date }, hoje: string) =>
  p.status === "aberta" && p.vencimento < paraData(hoje);
