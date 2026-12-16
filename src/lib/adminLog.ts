import { prisma } from "./prisma";
import { getAdminSession } from "./sessao";
import { SECOES_ADMIN } from "./constants";

// Registra quem fez o quê no admin. Nunca derruba a ação principal: se o
// registro falhar, só fica no log do servidor.
export async function registrarAcao(acao: string, descricao: string) {
  try {
    const sessao = await getAdminSession();
    await prisma.adminLog.create({
      data: {
        acao,
        descricao,
        usuarioId: sessao?.sub ?? null,
        usuarioNome: sessao?.nome ?? "Desconhecido",
        usuarioEmail: sessao?.email ?? "",
      },
    });
  } catch (e) {
    console.error("Erro ao registrar ação do admin:", e);
  }
}

export function descreverAcesso(isMaster: boolean, permissoes: string[]) {
  if (isMaster) return "master";
  const nomes = SECOES_ADMIN.filter((s) => permissoes.includes(s.chave)).map((s) => s.label);
  return nomes.length ? nomes.join(", ") : "nenhuma seção";
}
