import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { senhaAdminSchema } from "@/lib/senhaSchema";
import { prisma } from "@/lib/prisma";
import { descreverAcesso, registrarAcao } from "@/lib/adminLog";
import { SECOES_ADMIN } from "@/lib/constants";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const CHAVES_VALIDAS = SECOES_ADMIN.map((s) => s.chave);

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const usuario = await prisma.adminUser.findUnique({
    where: { id },
    select: { id: true, email: true, nome: true, isMaster: true, permissoes: true, criadoEm: true },
  });
  if (!usuario) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }
  return NextResponse.json(usuario);
}

const bodySchema = z.object({
  email: z.string().email(),
  nome: z.string().min(1),
  senha: senhaAdminSchema.optional().or(z.literal("")),
  isMaster: z.boolean(),
  permissoes: z.array(z.enum(CHAVES_VALIDAS as [string, ...string[]])),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", detalhes: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const alvo = await prisma.adminUser.findUnique({ where: { id } });
  if (!alvo) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  if (alvo.isMaster && !parsed.data.isMaster) {
    const totalMasters = await prisma.adminUser.count({ where: { isMaster: true } });
    if (totalMasters <= 1) {
      return NextResponse.json(
        { error: "Precisa existir pelo menos um usuário master." },
        { status: 400 }
      );
    }
  }

  const data: Record<string, unknown> = {
    email: parsed.data.email,
    nome: parsed.data.nome,
    isMaster: parsed.data.isMaster,
    permissoes: parsed.data.isMaster ? [] : parsed.data.permissoes,
  };
  if (parsed.data.senha) {
    data.senhaHash = await bcrypt.hash(parsed.data.senha, 10);
  }

  const usuario = await prisma.adminUser.update({
    where: { id },
    data,
    select: { id: true, email: true, nome: true, isMaster: true, permissoes: true, criadoEm: true },
  });
  const mudancas = [
    alvo.isMaster !== usuario.isMaster || alvo.permissoes.join() !== usuario.permissoes.join()
      ? `acesso: ${descreverAcesso(usuario.isMaster, usuario.permissoes)}`
      : null,
    parsed.data.senha ? "senha redefinida" : null,
    alvo.email !== usuario.email ? `e-mail: ${usuario.email}` : null,
  ].filter(Boolean);
  await registrarAcao(
    "usuario.editar",
    `Editou o usuário ${usuario.nome}${mudancas.length ? ` (${mudancas.join("; ")})` : ""}`
  );
  return NextResponse.json(usuario);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getAdminSession();
  if (session?.sub === id) {
    return NextResponse.json(
      { error: "Você não pode excluir o seu próprio usuário." },
      { status: 400 }
    );
  }

  const alvo = await prisma.adminUser.findUnique({ where: { id } });
  if (!alvo) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }
  if (alvo.isMaster) {
    const totalMasters = await prisma.adminUser.count({ where: { isMaster: true } });
    if (totalMasters <= 1) {
      return NextResponse.json(
        { error: "Precisa existir pelo menos um usuário master." },
        { status: 400 }
      );
    }
  }

  await prisma.adminUser.delete({ where: { id } });
  await registrarAcao("usuario.excluir", `Excluiu o usuário ${alvo.nome} (${alvo.email})`);
  return NextResponse.json({ ok: true });
}
