import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { linkDaParcela } from "@/lib/acordos";
import { garantirLink, jaFoiPagaNoAsaas } from "@/lib/cobranca";
import { hojeEmBrasilia } from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";
import { getAcessos } from "@/lib/sessaoAtleta";

export const maxDuration = 60;

const schema = z.object({ tipo: z.enum(["mensalidade", "parcela"]), id: z.string().max(40) });
const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

export async function POST(req: NextRequest) {
  const atletaIds = (await getAcessos()).filter((a) => a.financeiro).map((a) => a.atleta.id);
  if (atletaIds.length === 0) return erro("Sua sessão terminou. Entre de novo.", 401);
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Dados inválidos.", 400);
  const { tipo, id } = dados.data;
  const hoje = hojeEmBrasilia();

  // A busca já traz o dono: item de outro atleta responde como inexistente.
  try {
    let link: string | null = null;
    if (tipo === "mensalidade") {
      const m = await prisma.mensalidade.findFirst({
        where: { id, atletaId: { in: atletaIds }, status: "aberta" },
        include: { atleta: true },
      });
      if (!m) return erro("Essa mensalidade não está em aberto. Atualize a página.", 404);
      if (await jaFoiPagaNoAsaas(m)) return erro("Seu pagamento já entrou. Atualize a página.", 409);
      link = await garantirLink(m, hoje);
    } else {
      const p = await prisma.parcelaAcordo.findFirst({
        where: { id, status: "aberta", acordo: { atletaId: { in: atletaIds }, status: "ativo" } },
      });
      if (!p) return erro("Essa parcela não está em aberto. Atualize a página.", 404);
      link = await linkDaParcela(id, hoje);
    }
    if (!link) return erro("O pagamento pelo site ainda não está ligado. Combine com a equipe.", 409);
    return NextResponse.json({ link });
  } catch (e) {
    // O motivo pode citar dados internos: fica no registro, não na tela.
    console.error("Erro ao gerar link do atleta:", e instanceof Error ? e.message : e);
    return erro("Não deu para gerar o pagamento agora. Tente de novo ou fale com a equipe.", 502);
  }
}
