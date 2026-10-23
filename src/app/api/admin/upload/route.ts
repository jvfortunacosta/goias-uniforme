import { NextRequest, NextResponse } from "next/server";
import { uploadToR2 } from "@/lib/r2";
import { getAdminSession } from "@/lib/auth";
import { podeAcessarSegmento } from "@/lib/adminAcesso";
import { detectarTipoImagem, EXTENSAO_POR_TIPO } from "@/lib/imagem";

export const dynamic = "force-dynamic";

const TAMANHO_MAXIMO_BYTES = 8 * 1024 * 1024;

export async function POST(req: NextRequest) {
  // Segunda barreira além do middleware: só Produtos, Notícias ou master.
  const sessao = await getAdminSession();
  if (!sessao || !podeAcessarSegmento("upload", sessao.isMaster, sessao.permissoes)) {
    return NextResponse.json({ error: "Você não tem acesso ao envio de imagens." }, { status: 403 });
  }

  if (
    !process.env.R2_ACCOUNT_ID ||
    !process.env.R2_ACCESS_KEY_ID ||
    !process.env.R2_SECRET_ACCESS_KEY ||
    !process.env.R2_BUCKET_NAME ||
    !process.env.R2_PUBLIC_URL
  ) {
    return NextResponse.json(
      { error: "R2 não está configurado no servidor." },
      { status: 503 }
    );
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Arquivo não enviado." }, { status: 400 });
  }

  if (file.size > TAMANHO_MAXIMO_BYTES) {
    return NextResponse.json(
      { error: "Imagem muito grande. Envie um arquivo de até 8MB." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  // O tipo vem do conteúdo do arquivo, não do que o navegador informou.
  const tipo = detectarTipoImagem(buffer);
  if (!tipo) {
    return NextResponse.json(
      { error: "Formato de imagem não suportado. Use JPG, PNG ou WebP." },
      { status: 400 }
    );
  }

  const chave = `produtos/${crypto.randomUUID()}.${EXTENSAO_POR_TIPO[tipo]}`;
  const url = await uploadToR2(chave, buffer, tipo);

  return NextResponse.json({ url });
}
