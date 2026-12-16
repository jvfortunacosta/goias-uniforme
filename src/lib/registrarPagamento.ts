import type { Prisma } from "@prisma/client";
import type { mpPayment } from "./mercadopago";
import { numeroPedido } from "./pedidosAgrupados";
import { prisma } from "./prisma";
import { decidirPagamento } from "./situacaoPagamento";

type Pagamento = Awaited<ReturnType<typeof mpPayment.get>>;

const TENTATIVAS = 20;

// Espera curta e sorteada, pra dois avisos não ficarem se atropelando.
const respirar = () => new Promise((ok) => setTimeout(ok, 10 + Math.random() * 60));

const avisarPagoEmDobro = (registro: string, id: string) =>
  console.warn(`Pagamento ${id} aprovado para ${registro}, que já estava pago por outro. Confira a devolução.`);

// Fica no registro de ações do painel, no lugar do nome de quem mexeu.
async function anotarEstorno(descricao: string) {
  await prisma.adminLog
    .create({ data: { acao: "pagamento.estorno", descricao, usuarioNome: "Mercado Pago", usuarioEmail: "" } })
    .catch((e) => console.error("Erro ao registrar estorno:", e));
}

// Dois avisos podem chegar ao mesmo tempo. Cada gravação só vale se a linha
// ainda está como foi lida; se outra passou na frente, lê de novo e decide de
// novo. Assim só uma delas vê a passagem pra "pago" (e manda o e-mail).

/** Aplica o aviso num pedido. recemPago: foi este aviso que confirmou a compra. */
export async function registrarPagamentoPedido(pedidoId: string, pagamento: Pagamento) {
  const id = String(pagamento.id);
  const ehPix = pagamento.payment_method_id === "pix";

  for (let i = 0; i < TENTATIVAS; i++) {
    const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId }, include: { itens: true } });
    if (!pedido) return { recemPago: false, pedido: null };

    const decisao = decidirPagamento(
      { situacao: pedido.statusPedido, pagamentoId: pedido.mercadopagoPaymentId, raw: pedido.mercadopagoRaw },
      { id, status: pagamento.status },
      ehPix ? "aguardando_pix" : "processando"
    );
    if (!decisao.gravar) {
      if (decisao.motivo === "pago_em_dobro") avisarPagoEmDobro(`o pedido ${pedido.id}`, id);
      return { recemPago: false, pedido };
    }

    const primeiraVez =
      decisao.situacao === "pago" && pedido.statusPedido !== "pago" && !pedido.dataPagamento;
    const dados = {
      mercadopagoPaymentId: id,
      metodoPagamento: ehPix ? "pix" : "credit_card",
      parcelas: pagamento.installments ?? pedido.parcelas,
      statusPedido: decisao.situacao,
      ...(primeiraVez ? { dataPagamento: new Date() } : {}),
    };
    const { count } = await prisma.pedido.updateMany({
      where: {
        id: pedido.id,
        statusPedido: pedido.statusPedido,
        mercadopagoPaymentId: pedido.mercadopagoPaymentId,
        dataPagamento: pedido.dataPagamento,
      },
      data: { ...dados, mercadopagoRaw: pagamento as unknown as Prisma.InputJsonValue },
    });
    if (count === 0) {
      await respirar();
      continue;
    }

    if (decisao.situacao === "estornado" && pedido.statusPedido !== "estornado") {
      await anotarEstorno(`O pagamento do pedido ${numeroPedido(pedido.numero)} foi devolvido ao cliente`);
    }
    return { recemPago: primeiraVez, pedido: { ...pedido, ...dados } };
  }
  // O Mercado Pago repete o aviso quando a resposta não é de sucesso.
  throw new Error(`Pedido ${pedidoId} mudou durante a gravação do pagamento ${id}.`);
}

/** Aplica o aviso numa inscrição da seletiva. */
export async function registrarPagamentoInscricao(inscricaoId: string, pagamento: Pagamento) {
  const id = String(pagamento.id);

  for (let i = 0; i < TENTATIVAS; i++) {
    const inscricao = await prisma.inscricaoSeletiva.findUnique({ where: { id: inscricaoId } });
    if (!inscricao) return { recemPago: false, inscricao: null };

    const decisao = decidirPagamento(
      {
        situacao: inscricao.statusPagamento,
        pagamentoId: inscricao.mercadopagoPaymentId,
        raw: inscricao.mercadopagoRaw,
      },
      { id, status: pagamento.status },
      "pendente"
    );
    if (!decisao.gravar) {
      if (decisao.motivo === "pago_em_dobro") avisarPagoEmDobro(`a inscrição ${inscricao.id}`, id);
      return { recemPago: false, inscricao };
    }

    const primeiraVez =
      decisao.situacao === "pago" && inscricao.statusPagamento !== "pago" && !inscricao.dataPagamento;
    const dados = {
      mercadopagoPaymentId: id,
      statusPagamento: decisao.situacao,
      ...(primeiraVez ? { dataPagamento: new Date() } : {}),
      // Inscrição paga nunca fica escondida, mesmo se alguém tinha excluído.
      ...(decisao.situacao === "pago" ? { excluidoEm: null } : {}),
    };
    const { count } = await prisma.inscricaoSeletiva.updateMany({
      where: {
        id: inscricao.id,
        statusPagamento: inscricao.statusPagamento,
        mercadopagoPaymentId: inscricao.mercadopagoPaymentId,
        dataPagamento: inscricao.dataPagamento,
      },
      data: { ...dados, mercadopagoRaw: pagamento as unknown as Prisma.InputJsonValue },
    });
    if (count === 0) {
      await respirar();
      continue;
    }

    if (decisao.situacao === "estornado" && inscricao.statusPagamento !== "estornado") {
      await anotarEstorno(`O pagamento da inscrição de ${inscricao.nomeCompleto.trim()} na seletiva foi devolvido`);
    }
    return { recemPago: primeiraVez, inscricao: { ...inscricao, ...dados } };
  }
  throw new Error(`Inscrição ${inscricaoId} mudou durante a gravação do pagamento ${id}.`);
}
