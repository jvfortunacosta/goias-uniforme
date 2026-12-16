import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { senhaAdminSchema } from "@/lib/senhaSchema";
import { prisma } from "@/lib/prisma";
import { descreverAcesso, registrarAcao } from "@/lib/adminLog";
import { SECOES_ADMIN } from "@/lib/constants";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const CHAVES_VALIDAS = SECOES_ADMIN.map((s) => s.chave);

export async function GET() {
  const negado = await barrarApi("usuarios");
  if (negado) return negado;

  const usuarios = await prisma.adminUser.findMany({
    orderBy: { criadoEm: "asc" },
    select: {
      id: true,
      email: true,
      nome: true,
      isMaster: true,
      permissoes: true,
      criadoEm: true,
    },
  });
  return NextResponse.json(usuarios);
}

const bodySchema = z.object({
  email: z.string().email(),
  nome: z.string().min(1),
  senha: senhaAdminSchema,
  isMaster: z.boolean(),
  permissoes: z.array(z.enum(CHAVES_VALIDAS as [string, ...string[]])),
});

export async function POST(req: NextRequest) {
  const negado = await barrarApi("usuarios");
  if (negado) return negado;

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", detalhes: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existente = await prisma.adminUser.findUnique({ where: { email: parsed.data.email } });
  if (existente) {
    return NextResponse.json({ error: "Já existe um usuário com esse e-mail." }, { status: 409 });
  }

  const senhaHash = await bcrypt.hash(parsed.data.senha, 10);
  const usuario = await prisma.adminUser.create({
    data: {
      email: parsed.data.email,
      nome: parsed.data.nome,
      senhaHash,
      isMaster: parsed.data.isMaster,
      permissoes: parsed.data.isMaster ? [] : parsed.data.permissoes,
    },
    select: { id: true, email: true, nome: true, isMaster: true, permissoes: true, criadoEm: true },
  });
  await registrarAcao(
    "usuario.criar",
    `Criou o usuário ${usuario.nome} (${usuario.email}), acesso: ${descreverAcesso(usuario.isMaster, usuario.permissoes)}`
  );
  return NextResponse.json(usuario);
}
