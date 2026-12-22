import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { registrarAcao } from "@/lib/adminLog";
import { sincronizarCliente } from "@/lib/cobranca";
import { aprovarCadastro } from "@/lib/convite";
import { competenciaValida } from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

type Contexto = { params: Promise<{ id: string }> };

const schema = z.object({
  atletaId: z.string().nullable(),
  planoId: z.string(),
  cobrarDesde: z.string().refine(competenciaValida, "Escolha o primeiro mês cobrado."),
});

export async function POST(req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;
  const { id } = await params;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Escolha a categoria e o primeiro mês cobrado.");
  return comErrosTratados(async () => {
    const { atleta, novo, temSenha } = await aprovarCadastro(id, dados.data, await nomeDeQuemFez());
    await registrarAcao("atleta.aprovar", `${novo ? "Aprovou o cadastro do" : "Atualizou pelo convite o"} atleta ${atleta.nome}`);
    // A ficha já está salva: se o Asaas falhar, só avisa.
    let aviso: string | undefined;
    if (!novo) {
      try {
        await sincronizarCliente(atleta);
      } catch {
        aviso = "Salvo no site, mas o Asaas não recebeu a mudança. Abra a ficha e salve de novo mais tarde.";
      }
    }
    return NextResponse.json({ id: atleta.id, aviso, temSenha });
  });
}

export async function DELETE(_req: NextRequest, { params }: Contexto) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;
  const { id } = await params;
  return comErrosTratados(async () => {
    const { count } = await prisma.cadastroPendente.deleteMany({ where: { id } });
    if (count > 0) await registrarAcao("atleta.recusar", "Recusou um cadastro do link de convite");
    return NextResponse.json({ ok: true });
  });
}
