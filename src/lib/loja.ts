import { prisma } from "./prisma";

export async function getConfiguracaoLoja() {
  const config = await prisma.configuracaoLoja.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });
  return config;
}

export function vendasEstaoAbertas(config: {
  vendasAbertas: boolean;
  dataLimite: Date | null;
}): boolean {
  if (!config.vendasAbertas) return false;
  if (config.dataLimite && new Date() > config.dataLimite) return false;
  return true;
}

export const MENSAGEM_SELETIVA_ENCERRADA = "As inscrições da seletiva estão encerradas.";

// Mesma regra das vendas: ligada e antes da data limite (se houver).
export function seletivaAbertaAgora(config: {
  seletivaAberta: boolean;
  seletivaDataLimite: Date | null;
}): boolean {
  return vendasEstaoAbertas({ vendasAbertas: config.seletivaAberta, dataLimite: config.seletivaDataLimite });
}

export async function seletivaEstaAberta(): Promise<boolean> {
  return seletivaAbertaAgora(await getConfiguracaoLoja());
}
