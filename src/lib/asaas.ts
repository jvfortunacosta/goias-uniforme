// Conversa com o Asaas (API v3). O ambiente sai da própria chave: as de teste
// começam com aact_hmlg_ e as de verdade com aact_prod_, então não dá pra
// misturar uma chave de teste com o endereço de produção.

export type ModoAsaas = "desligado" | "teste" | "producao";

// O $ do começo da chave some quando ela é colada no .env sem escapar. Aqui
// aceitamos com ou sem ele.
function chave() {
  const valor = process.env.ASAAS_API_KEY?.trim().replace(/^\\?\$/, "");
  return valor ? `$${valor}` : null;
}

export function modoAsaas(): ModoAsaas {
  const c = chave();
  if (!c) return "desligado";
  return c.startsWith("$aact_prod_") ? "producao" : "teste";
}

function enderecoBase() {
  // Só fora de produção: deixa os testes apontarem pra um Asaas de mentira.
  if (process.env.NODE_ENV !== "production" && process.env.ASAAS_API_URL) return process.env.ASAAS_API_URL;
  return modoAsaas() === "producao" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";
}

// Códigos criados em teste são gravados com este prefixo. Quando a chave de
// verdade entrar, eles deixam de valer e o site cria os definitivos.
const PREFIXO_TESTE = "teste:";

export const guardarId = (id: string) => (modoAsaas() === "teste" ? PREFIXO_TESTE + id : id);
export const ehIdDeTeste = (id: string | null) => id?.startsWith(PREFIXO_TESTE) ?? false;

/** Código pra usar na API, ou null se não existe no ambiente atual. */
export function idAtual(guardado: string | null): string | null {
  const modo = modoAsaas();
  if (!guardado || modo === "desligado") return null;
  if (ehIdDeTeste(guardado)) return modo === "teste" ? guardado.slice(PREFIXO_TESTE.length) : null;
  return modo === "producao" ? guardado : null;
}

export class ErroAsaas extends Error {
  constructor(
    mensagem: string,
    readonly status: number
  ) {
    super(mensagem);
    this.name = "ErroAsaas";
  }
}

async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const token = chave();
  if (!token) throw new ErroAsaas("O Asaas ainda não está conectado.", 0);
  let res: Response;
  try {
    res = await fetch(enderecoBase() + caminho, {
      method: metodo,
      headers: {
        access_token: token,
        "User-Agent": "site-mensalidades/1.0",
        ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ErroAsaas("O Asaas não respondeu. Tente de novo em alguns minutos.", 0);
  }
  const dados = await res.json().catch(() => null);
  if (!res.ok) {
    const motivo = dados?.errors?.[0]?.description;
    throw new ErroAsaas(
      res.status === 401
        ? "O Asaas recusou a chave de acesso. Confira a ASAAS_API_KEY."
        : motivo
          ? `O Asaas respondeu: ${motivo}`
          : "O Asaas não aceitou o pedido. Tente novamente.",
      res.status
    );
  }
  return dados as T;
}

export type CobrancaAsaas = {
  id: string;
  status: string;
  value: number;
  billingType: string;
  invoiceUrl: string | null;
  externalReference: string | null;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
  confirmedDate?: string | null;
  deleted?: boolean;
  dueDate?: string;
  customer?: string;
  /** Preenchido quando a cobrança foi gerada por uma assinatura (débito automático). */
  subscription?: string | null;
  creditCard?: { creditCardNumber?: string | null; creditCardBrand?: string | null } | null;
};

type Cliente = { nome: string; cpf: string; email: string | null; telefone: string | null; referencia: string };

function corpoCliente(c: Cliente) {
  return {
    name: c.nome,
    cpfCnpj: c.cpf.replace(/\D/g, ""),
    email: c.email ?? undefined,
    mobilePhone: c.telefone?.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "") || undefined,
    externalReference: c.referencia,
    // Os avisos saem pelo site. Os do Asaas são cobrados à parte.
    notificationDisabled: true,
  };
}

/** Cria o cliente, ou reaproveita o que já existe com a mesma referência. */
export async function criarCliente(c: Cliente): Promise<string> {
  const achados = await chamar<{ data: { id: string; deleted?: boolean }[] }>(
    "GET",
    `/customers?externalReference=${encodeURIComponent(c.referencia)}`
  );
  const existente = achados.data.find((x) => !x.deleted);
  if (existente) {
    await atualizarCliente(existente.id, c);
    return existente.id;
  }
  return (await chamar<{ id: string }>("POST", "/customers", corpoCliente(c))).id;
}

export async function atualizarCliente(id: string, c: Cliente) {
  await chamar("PUT", `/customers/${id}`, corpoCliente(c));
}

const PODE_SER_PAGA = ["PENDING", "OVERDUE"];
export const COBRANCA_PAGA = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];

/** Cria a cobrança com as três formas de pagamento, sem duplicar a que já existir. */
export async function criarCobranca(c: {
  clienteId: string;
  valorCents: number;
  vencimento: string;
  descricao: string;
  referencia: string;
}): Promise<CobrancaAsaas> {
  const achadas = await chamar<{ data: CobrancaAsaas[] }>(
    "GET",
    `/payments?externalReference=${encodeURIComponent(c.referencia)}`
  );
  const existente = achadas.data.find((x) => !x.deleted && PODE_SER_PAGA.includes(x.status));
  if (existente) return existente;
  return chamar<CobrancaAsaas>("POST", "/payments", {
    customer: c.clienteId,
    billingType: "UNDEFINED",
    value: c.valorCents / 100,
    dueDate: c.vencimento,
    description: c.descricao,
    externalReference: c.referencia,
  });
}

export const buscarCobranca = (id: string) => chamar<CobrancaAsaas>("GET", `/payments/${id}`);

export const mudarValorDaCobranca = (id: string, valorCents: number) =>
  chamar<CobrancaAsaas>("PUT", `/payments/${id}`, { value: valorCents / 100 });

export const receberPorFora = (id: string, dia: string, valorCents: number) =>
  chamar("POST", `/payments/${id}/receiveInCash`, {
    paymentDate: dia,
    value: valorCents / 100,
    notifyCustomer: false,
  });

export const desfazerRecebimentoPorFora = (id: string) => chamar("POST", `/payments/${id}/undoReceivedInCash`);

export const excluirCobranca = (id: string) => chamar("DELETE", `/payments/${id}`);

export function formaDoAsaas(billingType: string) {
  if (billingType === "PIX") return "pix";
  if (billingType === "BOLETO") return "boleto";
  if (billingType === "CREDIT_CARD" || billingType === "DEBIT_CARD") return "cartao";
  return "outro";
}

// --- Débito automático no cartão ------------------------------------------
// O atleta digita o cartão no Checkout do Asaas, que cria uma assinatura
// mensal. Cada mês a assinatura gera uma cobrança e tenta o cartão no vencimento.

export type AssinaturaAsaas = {
  id: string;
  customer: string;
  status: string;
  value: number;
  nextDueDate: string;
  billingType: string;
  /** Código do Checkout que criou a assinatura. */
  checkoutSession?: string | null;
  deleted?: boolean;
};

export async function criarCheckoutRecorrente(c: {
  clienteId: string;
  valorCents: number;
  primeiroVencimento: string;
  descricao: string;
  referencia: string;
  voltaOk: string;
  voltaCancelada: string;
  imagemBase64: string;
}): Promise<{ id: string; link: string }> {
  return chamar("POST", "/checkouts", {
    billingTypes: ["CREDIT_CARD"],
    chargeTypes: ["RECURRENT"],
    minutesToExpire: 60,
    customer: c.clienteId,
    externalReference: c.referencia,
    callback: { successUrl: c.voltaOk, cancelUrl: c.voltaCancelada, expiredUrl: c.voltaCancelada },
    items: [
      {
        name: "Mensalidade Goiás F.A.",
        description: c.descricao.slice(0, 150),
        quantity: 1,
        value: c.valorCents / 100,
        imageBase64: c.imagemBase64,
      },
    ],
    subscription: { cycle: "MONTHLY", nextDueDate: c.primeiroVencimento },
  });
}

export const cancelarCheckout = (id: string) => chamar("POST", `/checkouts/${id}/cancel`);

export async function assinaturasDoCliente(clienteId: string): Promise<AssinaturaAsaas[]> {
  const r = await chamar<{ data: AssinaturaAsaas[] }>(
    "GET",
    `/subscriptions?customer=${encodeURIComponent(clienteId)}&limit=100`
  );
  return r.data;
}

/** Clientes com este CPF: o Checkout pode ter criado um novo em vez de usar o nosso. */
export async function clientesComCpf(cpf: string): Promise<string[]> {
  const r = await chamar<{ data: { id: string; deleted?: boolean }[] }>(
    "GET",
    `/customers?cpfCnpj=${encodeURIComponent(cpf.replace(/\D/g, ""))}&limit=100`
  );
  return r.data.filter((c) => !c.deleted).map((c) => c.id);
}

export async function cobrancasDaAssinatura(id: string): Promise<CobrancaAsaas[]> {
  const r = await chamar<{ data: CobrancaAsaas[] }>("GET", `/subscriptions/${id}/payments?limit=100`);
  return r.data;
}

/** Encerra a assinatura. O Asaas apaga junto as cobranças dela que não foram pagas. */
export const removerAssinatura = (id: string) => chamar("DELETE", `/subscriptions/${id}`);

export const mudarValorDaAssinatura = (id: string, valorCents: number) =>
  chamar("PUT", `/subscriptions/${id}`, { value: valorCents / 100, updatePendingPayments: true });

export const PODE_SER_COBRADA = PODE_SER_PAGA;

/** "Mastercard final 8829", ou null quando o Asaas não mandou o cartão. */
export function descricaoDoCartao(c: CobrancaAsaas): string | null {
  const final = c.creditCard?.creditCardNumber?.replace(/\D/g, "").slice(-4);
  if (!final) return null;
  const bandeira = c.creditCard?.creditCardBrand;
  const nome = bandeira ? bandeira.charAt(0) + bandeira.slice(1).toLowerCase() : "Cartão";
  return `${nome} final ${final}`;
}
