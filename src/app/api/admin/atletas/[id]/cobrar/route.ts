import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { modoAsaas } from "@/lib/asaas";
import { anotar, dadosPagador, descricaoEnvio, jaFoiPagaNoAsaas, mesesParaCobrar, mesSemLink, prepararMeses, saiu } from "@/lib/cobranca";
import { linkWhatsAppCom } from "@/lib/contato";
import { hojeEmBrasilia, listarFaltas, mensagemWhatsApp, nomeDoMes, pagadorConhecido, pagadorDe, pendenciasDoCadastro } from "@/lib/mensalidades";
import { emailDeCobranca, enviarEmail } from "@/lib/mensalidadesEmail";
import { comErrosTratados, erro, nomeDeQuemFez } from "@/lib/respostaCobranca";
import { barrarApi } from "@/lib/sessao";

export const maxDuration = 60;

const schema = z.object({ canal: z.enum(["preparar", "email", "whatsapp"]) });

// preparar: cria os links e devolve a mensagem pronta, sem mandar nada.
// email: envia. whatsapp: só anota que a equipe abriu a conversa.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("atletas");
  if (negado) return negado;

  const { id } = await params;
  const dados = schema.safeParse(await req.json().catch(() => null));
  if (!dados.success) return erro("Dados inválidos.");
  const { canal } = dados.data;

  return comErrosTratados(async () => {
    const hoje = hojeEmBrasilia();
    let mensalidades = await mesesParaCobrar(id, hoje);
    if (mensalidades.length === 0) return erro("Este atleta não tem mensalidade em aberto.", 409);
    if (canal !== "whatsapp") {
      const aindaDeve = [];
      for (const m of mensalidades) if (!(await jaFoiPagaNoAsaas(m))) aindaDeve.push(m);
      if (aindaDeve.length === 0) return erro("O pagamento já entrou no Asaas. A baixa foi feita agora.", 409);
      mensalidades = aindaDeve;
    }
    const { atleta } = mensalidades[0];
    const dadosDoAtleta = dadosPagador(atleta);
    const faltas = pendenciasDoCadastro(dadosDoAtleta, hoje).filter((f) => f.bloqueia);
    if (!pagadorConhecido(dadosDoAtleta, hoje)) {
      return erro(`Antes de cobrar, complete o cadastro: falta ${listarFaltas(faltas)}.`, 409, { completar: true });
    }
    const pagador = pagadorDe(dadosDoAtleta, hoje);
    const quais = mensalidades.map((m) => nomeDoMes(m.competencia)).join(", ");
    const registro = {
      atletaId: id,
      mensalidadeId: mensalidades.length === 1 ? mensalidades[0].id : undefined,
      autor: await nomeDeQuemFez(),
    };

    if (canal === "whatsapp") {
      await anotar({ ...registro, tipo: "whatsapp", descricao: `Cobrança de ${quais} aberta no WhatsApp` });
      return NextResponse.json({ ok: true });
    }

    // Sem CPF ou e-mail o link não sai, mas a equipe ainda pode chamar no WhatsApp.
    const semLink = canal === "preparar" && faltas.length > 0;
    const meses = semLink ? mensalidades.map(mesSemLink) : await prepararMeses(mensalidades, hoje);
    const conteudo = { pagador, atleta: atleta.nome, meses, hoje };
    if (canal === "preparar") {
      const mensagem = mensagemWhatsApp(conteudo);
      return NextResponse.json({
        mensagem,
        whatsapp: pagador.telefone ? linkWhatsAppCom(pagador.telefone, mensagem) : null,
        email: pagador.email,
        para: pagador.nome || atleta.nome,
        totalCents: meses.reduce((t, m) => t + m.valorCents, 0),
        modo: modoAsaas(),
        falta: faltas.length ? listarFaltas(faltas) : null,
      });
    }

    if (!pagador.email) return erro("Falta o e-mail no cadastro.", 409);
    if (modoAsaas() === "desligado") return erro("O e-mail sai com o link de pagamento. Conecte o Asaas primeiro.", 409);
    const envio = await enviarEmail(pagador.email, emailDeCobranca(conteudo));
    if (!saiu(envio)) return erro(`O e-mail ${descricaoEnvio(envio)}.`, 409);
    await anotar({ ...registro, tipo: "email", descricao: `E-mail de cobrança de ${quais} ${descricaoEnvio(envio)}` });
    return NextResponse.json({ ok: true, aviso: `E-mail ${descricaoEnvio(envio)}.` });
  });
}
