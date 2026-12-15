import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

// Asaas e Resend de mentira, na memória, pra testar a cobrança inteira sem
// falar com ninguém de fora. Cobre só o que o site usa.

type Registro = Record<string, unknown> & { id: string };

export async function ligarServicosFalsos(porta = 0) {
  const clientes = new Map<string, Registro>();
  const cobrancas = new Map<string, Registro>();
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
    const tabela = recurso === "customers" ? clientes : cobrancas;

    if (req.method === "GET" && !id) {
      const referencia = url.searchParams.get("externalReference");
      return responder(200, { data: [...tabela.values()].filter((x) => x.externalReference === referencia) });
    }
    if (req.method === "POST" && !id) {
      if (recurso === "payments") {
        if (!clientes.has(corpo.customer)) return recusar("Cliente inválido.");
        const hoje = new Date().toISOString().slice(0, 10);
        if (corpo.dueDate < hoje.slice(0, 8) + "01" && corpo.dueDate < hoje) {
          return recusar("Não é permitido data de vencimento inferior a hoje.");
        }
      }
      const novo: Registro = {
        ...corpo,
        id: `${recurso === "customers" ? "cus" : "pay"}_${randomUUID().slice(0, 12)}`,
        deleted: false,
      };
      if (recurso === "payments") {
        novo.status = "PENDING";
        novo.invoiceUrl = `https://sandbox.asaas.com/i/${novo.id.slice(4)}`;
      }
      tabela.set(novo.id, novo);
      return responder(200, novo);
    }

    const item = tabela.get(id);
    if (!item) return responder(404, {});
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
    emails,
    chamadas,
    /** Simula o atleta pagando pelo link. */
    pagar(id: string, forma = "PIX", dia = new Date().toISOString().slice(0, 10)) {
      const c = cobrancas.get(id)!;
      Object.assign(c, { status: "RECEIVED", billingType: forma, paymentDate: dia, clientPaymentDate: dia });
      return c;
    },
    desligar: () => new Promise((ok) => servidor.close(ok)),
  };
}
