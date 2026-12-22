import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

// Asaas e Resend de mentira, na memória, pra testar a cobrança inteira sem
// falar com ninguém de fora. Cobre só o que o site usa.

type Registro = Record<string, unknown> & { id: string };

export async function ligarServicosFalsos(porta = 0) {
  const clientes = new Map<string, Registro>();
  const cobrancas = new Map<string, Registro>();
  const checkouts = new Map<string, Registro>();
  const assinaturas = new Map<string, Registro>();
  const tabelas: Record<string, Map<string, Registro>> = {
    customers: clientes,
    payments: cobrancas,
    checkouts,
    subscriptions: assinaturas,
  };
  const novoId = (prefixo: string) => `${prefixo}_${randomUUID().slice(0, 12)}`;
  const hojeReal = () => new Date().toISOString().slice(0, 10);
  function novaCobrancaDaAssinatura(assinatura: Registro, dueDate: string): Registro {
    const id = novoId("pay");
    const c: Registro = {
      id,
      customer: assinatura.customer,
      subscription: assinatura.id,
      value: assinatura.value,
      dueDate,
      billingType: "CREDIT_CARD",
      status: "PENDING",
      externalReference: null,
      invoiceUrl: `https://sandbox.asaas.com/i/${id.slice(4)}`,
      deleted: false,
    };
    cobrancas.set(id, c);
    return c;
  }
  const emails: { to: string; subject: string; html: string }[] = [];
  const chamadas: string[] = [];

  const servidor = createServer(async (req, res) => {
    let texto = "";
    for await (const parte of req) texto += parte;
    const corpo = texto ? JSON.parse(texto) : {};
    const url = new URL(req.url ?? "/", "http://falso");
    const responder = (status: number, dados: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(dados));
    };
    const recusar = (description: string) => responder(400, { errors: [{ code: "invalid_action", description }] });
    const [, recurso, id, acao] = url.pathname.split("/");
    chamadas.push(`${req.method} /${recurso}${id ? "/:id" : ""}${acao ? `/${acao}` : ""}`);

    if (recurso === "emails") {
      emails.push(corpo);
      return responder(200, { id: randomUUID() });
    }
    if (!req.headers.access_token) return responder(401, {});
    const tabela = tabelas[recurso];
    if (!tabela) return responder(404, {});

    if (req.method === "GET" && !id) {
      const filtros = [...url.searchParams].filter(([k]) => k !== "limit" && k !== "offset");
      return responder(200, {
        data: [...tabela.values()].filter((x) => filtros.every(([k, v]) => String(x[k] ?? "") === v)),
      });
    }
    if (recurso === "checkouts" && req.method === "POST" && !id) {
      if (corpo.customer && !clientes.has(corpo.customer)) return recusar("Cliente inválido.");
      if (!corpo.items?.[0]?.imageBase64) return recusar("Informe a imagem do item.");
      const novo: Registro = { ...corpo, id: novoId("chk"), status: "ACTIVE" };
      novo.link = `https://sandbox.asaas.com/checkoutSession/show/${novo.id}`;
      checkouts.set(novo.id, novo);
      return responder(200, novo);
    }
    if (req.method === "POST" && !id) {
      if (recurso === "payments") {
        if (!clientes.has(corpo.customer)) return recusar("Cliente inválido.");
        const hoje = new Date().toISOString().slice(0, 10);
        if (corpo.dueDate < hoje.slice(0, 8) + "01" && corpo.dueDate < hoje) {
          return recusar("Não é permitido data de vencimento inferior a hoje.");
        }
      }
      const novo: Registro = { ...corpo, id: novoId(recurso === "customers" ? "cus" : "pay"), deleted: false };
      if (recurso === "payments") {
        novo.status = "PENDING";
        novo.invoiceUrl = `https://sandbox.asaas.com/i/${novo.id.slice(4)}`;
      }
      tabela.set(novo.id, novo);
      return responder(200, novo);
    }

    const item = tabela.get(id);
    if (!item) return responder(404, {});
    if (recurso === "subscriptions" && acao === "payments") {
      return responder(200, { data: [...cobrancas.values()].filter((c) => c.subscription === id && !c.deleted) });
    }
    if (recurso === "checkouts" && acao === "cancel") {
      if (item.status !== "ACTIVE") return recusar("Este checkout não pode ser cancelado.");
      item.status = "CANCELED";
      return responder(200, item);
    }
    if (recurso === "subscriptions" && req.method === "DELETE") {
      item.deleted = true;
      for (const c of cobrancas.values()) {
        if (c.subscription === id && ["PENDING", "OVERDUE"].includes(String(c.status))) c.deleted = true;
      }
      return responder(200, { deleted: true, id });
    }
    if (req.method === "GET") return responder(200, item);
    if (req.method === "PUT") {
      Object.assign(item, corpo);
      return responder(200, item);
    }
    if (req.method === "DELETE") {
      if (item.status !== "PENDING") return recusar("Esta cobrança não pode ser removida.");
      item.deleted = true;
      return responder(200, { deleted: true, id });
    }
    if (acao === "receiveInCash") {
      if (item.status !== "PENDING") return recusar("Esta cobrança já foi recebida.");
      item.status = "RECEIVED_IN_CASH";
      return responder(200, item);
    }
    if (acao === "undoReceivedInCash") {
      item.status = "PENDING";
      return responder(200, item);
    }
    return responder(404, {});
  });
  await new Promise<void>((ok) => servidor.listen(porta, "127.0.0.1", ok));

  return {
    url: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`,
    clientes,
    cobrancas,
    checkouts,
    assinaturas,
    emails,
    chamadas,
    /**
     * Simula o atleta digitando o cartão no Checkout: o Asaas cria a assinatura
     * e a cobrança do primeiro mês. Com outroCliente, cria um cliente novo com o
     * mesmo CPF em vez de usar o que o site mandou.
     */
    concluirCheckout(checkoutId: string, { outroCliente = false } = {}) {
      const ck = checkouts.get(checkoutId)!;
      ck.status = "PAID";
      let customer = String(ck.customer);
      if (outroCliente) {
        const copia: Registro = { ...clientes.get(customer)!, id: novoId("cus"), externalReference: null };
        clientes.set(copia.id, copia);
        customer = copia.id;
      }
      const item = (ck.items as { value: number }[])[0];
      const nextDueDate = String((ck.subscription as { nextDueDate: string }).nextDueDate);
      const assinatura: Registro = {
        id: novoId("sub"),
        customer,
        checkoutSession: ck.id,
        status: "ACTIVE",
        billingType: "CREDIT_CARD",
        cycle: "MONTHLY",
        value: item.value,
        nextDueDate,
        deleted: false,
      };
      assinaturas.set(assinatura.id, assinatura);
      const cobranca = novaCobrancaDaAssinatura(assinatura, nextDueDate);
      return { assinatura, cobranca };
    },
    /** A assinatura gera a cobrança de mais um mês. */
    gerarCobrancaDaAssinatura: (assinaturaId: string, dueDate: string) =>
      novaCobrancaDaAssinatura(assinaturas.get(assinaturaId)!, dueDate),
    /** O cartão passou no vencimento. */
    cobrarCartao(id: string, dia = hojeReal()) {
      const c = cobrancas.get(id)!;
      Object.assign(c, {
        status: "CONFIRMED",
        confirmedDate: dia,
        clientPaymentDate: dia,
        creditCard: { creditCardNumber: "8829", creditCardBrand: "MASTERCARD" },
      });
      return c;
    },
    /** Simula o atleta pagando pelo link. */
    pagar(id: string, forma = "PIX", dia = new Date().toISOString().slice(0, 10)) {
      const c = cobrancas.get(id)!;
      Object.assign(c, { status: "RECEIVED", billingType: forma, paymentDate: dia, clientPaymentDate: dia });
      return c;
    },
    desligar: () => new Promise((ok) => servidor.close(ok)),
  };
}
