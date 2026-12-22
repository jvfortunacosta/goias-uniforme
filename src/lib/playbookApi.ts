import { NextRequest, NextResponse } from "next/server";
import { jogadaSchema, LIMITES, type DadosJogada } from "./playbook";

// Leitura do pedido de salvar jogada, comum às rotas de criar e editar.

type Leitura = { ok: true; dados: DadosJogada } | { ok: false; resposta: NextResponse };

export async function lerCorpoDaJogada(req: NextRequest): Promise<Leitura> {
  const texto = await req.text().catch(() => "");
  if (texto.length > LIMITES.corpo) {
    return { ok: false, resposta: NextResponse.json({ error: "Jogada grande demais para salvar." }, { status: 413 }) };
  }
  let json: unknown = null;
  try {
    json = JSON.parse(texto);
  } catch {
    // Cai no erro de dados inválidos abaixo.
  }
  const lido = jogadaSchema.safeParse(json);
  if (!lido.success) {
    const mensagem =
      lido.error.issues[0]?.path[0] === "nome"
        ? `Dê um nome para a jogada, com até ${LIMITES.nome} letras.`
        : "Dados da jogada inválidos.";
    return { ok: false, resposta: NextResponse.json({ error: mensagem }, { status: 400 }) };
  }
  return { ok: true, dados: lido.data };
}
