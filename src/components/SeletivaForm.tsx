"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { initMercadoPago, Payment } from "@mercadopago/sdk-react";
import { formatCents } from "@/lib/format";
import { MUNICIPIOS_GO } from "@/lib/municipiosGO";
import {
  converterAlturaCm,
  converterPesoKg,
  erroAltura,
  erroEmail,
  erroNascimento,
  erroNome,
  erroPeso,
  erroTelefone,
  mascararTelefone,
} from "@/lib/seletivaValidacao";

let mpInicializado = false;
function garantirMercadoPagoInicializado() {
  if (mpInicializado || typeof window === "undefined") return;
  const publicKey = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY;
  if (!publicKey) return;
  initMercadoPago(publicKey, { locale: "pt-BR" });
  mpInicializado = true;
}

type FormState = {
  nomeCompleto: string;
  dataNascimento: string;
  alturaCm: string;
  pesoKg: string;
  cidade: string;
  email: string;
  telefone: string;
  conheceFutebolAmericano: "" | "sim" | "nao";
  praticaEsporte: "" | "sim" | "nao";
  qualEsporte: string;
  tempoPratica: string;
  indicadoPorAtleta: "" | "sim" | "nao";
  nomeIndicacao: string;
};

const FORM_VAZIO: FormState = {
  nomeCompleto: "",
  dataNascimento: "",
  alturaCm: "",
  pesoKg: "",
  cidade: "",
  email: "",
  telefone: "",
  conheceFutebolAmericano: "",
  praticaEsporte: "",
  qualEsporte: "",
  tempoPratica: "",
  indicadoPorAtleta: "",
  nomeIndicacao: "",
};

type Etapa =
  | { tipo: "formulario" }
  | { tipo: "pagamento"; inscricaoId: string; valorCents: number; email?: string }
  | { tipo: "pix"; qrCode: string; qrCodeBase64: string }
  | { tipo: "processando" }
  | { tipo: "sucesso" };

// Volta do checkout do Mercado Pago (link de pagamento), montado pela página
// a partir do external_reference que o Mercado Pago devolve na URL.
export type RetornoCheckout = {
  inscricaoId: string;
  valorCents: number;
  situacao: "pago" | "pendente" | "recusado" | "nao_pago";
};

function etapaInicial(retorno?: RetornoCheckout): Etapa {
  if (!retorno) return { tipo: "formulario" };
  if (retorno.situacao === "pago") return { tipo: "sucesso" };
  if (retorno.situacao === "pendente") return { tipo: "processando" };
  return {
    tipo: "pagamento",
    inscricaoId: retorno.inscricaoId,
    valorCents: retorno.valorCents,
  };
}

// Respeita quem pediu pro sistema reduzir movimento.
function rolagem(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

function classeInput(invalido = false) {
  return `min-h-11 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors duration-150 placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
    invalido
      ? "border-red-600 focus:border-red-600 focus:ring-red-600/20"
      : "border-slate-400 focus:border-forest-500 focus:ring-forest-500/15"
  }`;
}
const labelClass = "mb-1.5 block text-sm font-medium text-ink";
const cardClass = "space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const legendClass = "px-1 font-heading text-xs font-bold uppercase tracking-wide text-forest-700";

const CUSTOMIZACAO_BRICK = {
  paymentMethods: { creditCard: "all", bankTransfer: "all" },
} as const;

// O Brick do Mercado Pago se remonta (e perde o que o cliente digitou) sempre
// que initialization/customization/onSubmit mudam de referência. Por isso fica
// isolado aqui com valores estáveis, e os callbacks do pai passam por ref.
function BrickPagamento({
  inscricaoId,
  valorCents,
  email,
  aoMudarEtapa,
  aoRecusarCartao,
}: {
  inscricaoId: string;
  valorCents: number;
  /** Vazio na volta do Mercado Pago: aí o próprio formulário pede. */
  email?: string;
  aoMudarEtapa: (etapa: Etapa) => void;
  aoRecusarCartao: (aviso?: string) => void;
}) {
  garantirMercadoPagoInicializado();

  const callbacks = useRef({ aoMudarEtapa, aoRecusarCartao });
  callbacks.current = { aoMudarEtapa, aoRecusarCartao };

  const initialization = useMemo(
    () => ({ amount: valorCents / 100, ...(email ? { payer: { email } } : {}) }),
    [valorCents, email]
  );

  const onSubmit = useCallback(
    async ({ formData }: { formData: unknown }) => {
      const deviceId = (window as { MP_DEVICE_SESSION_ID?: string }).MP_DEVICE_SESSION_ID;
      const res = await fetch("/api/seletiva/pagamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inscricaoId, formData, deviceId }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429) callbacks.current.aoRecusarCartao(data.error);
        throw new Error(data.error ?? "Pagamento recusado.");
      }
      if (data.status === "approved") {
        callbacks.current.aoMudarEtapa({ tipo: "sucesso" });
      } else if (data.point_of_interaction?.transaction_data?.qr_code) {
        callbacks.current.aoMudarEtapa({
          tipo: "pix",
          qrCode: data.point_of_interaction.transaction_data.qr_code,
          qrCodeBase64: data.point_of_interaction.transaction_data.qr_code_base64,
        });
      } else if (data.status === "pending" || data.status === "in_process") {
        callbacks.current.aoMudarEtapa({ tipo: "processando" });
      } else if (data.status === "rejected") {
        callbacks.current.aoRecusarCartao();
        throw new Error("Pagamento recusado.");
      }
    },
    [inscricaoId]
  );

  return (
    <Payment
      initialization={initialization}
      customization={CUSTOMIZACAO_BRICK}
      onSubmit={onSubmit}
    />
  );
}

type CampoValidado =
  | "nomeCompleto"
  | "dataNascimento"
  | "alturaCm"
  | "pesoKg"
  | "cidade"
  | "email"
  | "telefone"
  | "conheceFutebolAmericano"
  | "praticaEsporte"
  | "qualEsporte"
  | "indicadoPorAtleta"
  | "nomeIndicacao";

// Também define a ordem do resumo de erros (a mesma do formulário).
const IDS_CAMPOS: Record<CampoValidado, string> = {
  nomeCompleto: "seletiva-nome",
  dataNascimento: "seletiva-nascimento",
  alturaCm: "seletiva-altura",
  pesoKg: "seletiva-peso",
  cidade: "seletiva-cidade",
  email: "seletiva-email",
  telefone: "seletiva-telefone",
  conheceFutebolAmericano: "seletiva-conhece",
  praticaEsporte: "seletiva-pratica",
  qualEsporte: "seletiva-qual-esporte",
  indicadoPorAtleta: "seletiva-indicado",
  nomeIndicacao: "seletiva-nome-indicacao",
};

function validarCampo(chave: CampoValidado, f: FormState): string | null {
  switch (chave) {
    case "nomeCompleto":
      return erroNome(f.nomeCompleto);
    case "dataNascimento":
      return erroNascimento(f.dataNascimento);
    case "alturaCm":
      return erroAltura(f.alturaCm);
    case "pesoKg":
      return erroPeso(f.pesoKg);
    case "cidade":
      return f.cidade.trim() ? null : "Informe a cidade onde você mora.";
    case "email":
      return erroEmail(f.email);
    case "telefone":
      return erroTelefone(f.telefone);
    case "conheceFutebolAmericano":
      return f.conheceFutebolAmericano
        ? null
        : "Responda se já conhece o futebol americano ou o flag football.";
    case "praticaEsporte":
      return f.praticaEsporte ? null : "Responda se pratica algum esporte.";
    case "qualEsporte":
      return f.praticaEsporte === "sim" && !f.qualEsporte.trim()
        ? "Informe qual esporte você pratica."
        : null;
    case "indicadoPorAtleta":
      return f.indicadoPorAtleta ? null : "Responda se foi indicado por algum atleta.";
    case "nomeIndicacao":
      return f.indicadoPorAtleta === "sim" && !f.nomeIndicacao.trim()
        ? "Informe o nome de quem te indicou."
        : null;
  }
}

function ToggleSimNao({
  id,
  rotuloId,
  erroId,
  value,
  onChange,
}: {
  id: string;
  rotuloId: string;
  erroId?: string;
  value: "" | "sim" | "nao";
  onChange: (valor: "sim" | "nao") => void;
}) {
  return (
    <div
      role="group"
      aria-labelledby={rotuloId}
      aria-describedby={erroId}
      className={`inline-flex rounded-lg border bg-slate-50 p-1 ${
        erroId ? "border-red-600" : "border-slate-400"
      }`}
    >
      {(["sim", "nao"] as const).map((opcao, indice) => (
        <button
          key={opcao}
          id={indice === 0 ? id : undefined}
          type="button"
          aria-pressed={value === opcao}
          onClick={() => onChange(opcao)}
          className={`min-h-11 rounded-md px-5 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
            value === opcao
              ? "bg-forest-700 text-white shadow-sm"
              : "text-slate-600 hover:text-forest-700"
          }`}
        >
          {opcao === "sim" ? "Sim" : "Não"}
        </button>
      ))}
    </div>
  );
}

export function SeletivaForm({ retorno }: { retorno?: RetornoCheckout }) {
  const [form, setForm] = useState<FormState>(FORM_VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>(() => etapaInicial(retorno));
  const [cartaoRecusado, setCartaoRecusado] = useState(retorno?.situacao === "recusado");
  const [avisoLimite, setAvisoLimite] = useState<string | null>(null);
  const [gerandoLink, setGerandoLink] = useState(false);
  const [erroLink, setErroLink] = useState<string | null>(null);
  const topoRef = useRef<HTMLDivElement>(null);
  const [erros, setErros] = useState<Partial<Record<CampoValidado, string>>>({});
  const [tentouEnviar, setTentouEnviar] = useState(false);
  const [focarResumo, setFocarResumo] = useState(0);
  const resumoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focarResumo) resumoRef.current?.focus();
  }, [focarResumo]);

  useEffect(() => {
    if (retorno) topoRef.current?.scrollIntoView({ behavior: rolagem(), block: "start" });
  }, [retorno]);

  async function pagarPeloMercadoPago(inscricaoId: string) {
    setErroLink(null);
    setGerandoLink(true);
    try {
      const res = await fetch("/api/seletiva/link-pagamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inscricaoId }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setErroLink(data.error ?? "Não foi possível abrir o Mercado Pago.");
        setGerandoLink(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setErroLink("Falha de conexão. Tente novamente.");
      setGerandoLink(false);
    }
  }

  // Depois que um campo mostra erro, ele é revalidado a cada mudança, pra
  // mensagem sumir assim que a pessoa corrigir (inclusive campos que dependem
  // de outro, como "qual esporte").
  function campo<K extends keyof FormState>(chave: K, valor: FormState[K]) {
    const novo = { ...form, [chave]: valor };
    setForm(novo);
    setErros((atuais) => {
      const proximos: Partial<Record<CampoValidado, string>> = {};
      for (const k of Object.keys(atuais) as CampoValidado[]) {
        const msg = validarCampo(k, novo);
        if (msg) proximos[k] = msg;
      }
      return proximos;
    });
  }

  function aoSair(chave: CampoValidado) {
    let atual = form;
    // "1,75" vira "175" ao sair do campo, pra pessoa ver o que vai ser salvo.
    if (chave === "alturaCm" && !erroAltura(form.alturaCm)) {
      atual = { ...form, alturaCm: String(converterAlturaCm(form.alturaCm)) };
      setForm(atual);
    }
    const msg = validarCampo(chave, atual);
    setErros((e) => {
      const n = { ...e };
      if (msg) n[chave] = msg;
      else delete n[chave];
      return n;
    });
  }

  function propsCampo(chave: CampoValidado, ajudaId?: string) {
    const erroCampo = erros[chave];
    const describedBy = [ajudaId, erroCampo ? `${IDS_CAMPOS[chave]}-erro` : null]
      .filter(Boolean)
      .join(" ");
    return {
      id: IDS_CAMPOS[chave],
      "aria-invalid": erroCampo ? true : undefined,
      "aria-describedby": describedBy || undefined,
      onBlur: () => aoSair(chave),
      className: classeInput(Boolean(erroCampo)),
    };
  }

  function mensagemErro(chave: CampoValidado) {
    const msg = erros[chave];
    if (!msg) return null;
    return (
      <p id={`${IDS_CAMPOS[chave]}-erro`} className="mt-1.5 text-sm text-red-700">
        {msg}
      </p>
    );
  }

  function irParaCampo(chave: CampoValidado) {
    const el = document.getElementById(IDS_CAMPOS[chave]);
    el?.scrollIntoView({ behavior: rolagem(), block: "center" });
    el?.focus({ preventScroll: true });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const encontrados: Partial<Record<CampoValidado, string>> = {};
    for (const chave of Object.keys(IDS_CAMPOS) as CampoValidado[]) {
      const msg = validarCampo(chave, form);
      if (msg) encontrados[chave] = msg;
    }
    setErros(encontrados);
    setTentouEnviar(true);
    if (Object.keys(encontrados).length > 0) {
      setErro(null);
      setFocarResumo((n) => n + 1);
      return;
    }

    setErro(null);
    setEnviando(true);
    try {
      const res = await fetch("/api/seletiva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeCompleto: form.nomeCompleto.trim(),
          dataNascimento: form.dataNascimento,
          alturaCm: converterAlturaCm(form.alturaCm),
          pesoKg: converterPesoKg(form.pesoKg),
          cidade: form.cidade.trim(),
          email: form.email.trim(),
          telefone: mascararTelefone(form.telefone),
          conheceFutebolAmericano: form.conheceFutebolAmericano === "sim",
          praticaEsporte: form.praticaEsporte === "sim",
          qualEsporte: form.qualEsporte || null,
          tempoPratica: form.tempoPratica || null,
          indicadoPorAtleta: form.indicadoPorAtleta === "sim",
          nomeIndicacao: form.nomeIndicacao || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível registrar sua inscrição.");
        setEnviando(false);
        return;
      }
      garantirMercadoPagoInicializado();
      setEtapa({
        tipo: "pagamento",
        inscricaoId: data.inscricaoId,
        valorCents: data.valorCents,
        email: form.email.trim(),
      });
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  if (etapa.tipo === "sucesso") {
    return (
      <div ref={topoRef} className="rounded-lg border border-forest-200 bg-forest-50 p-6 text-forest-800">
        <p className="font-heading text-lg font-bold uppercase tracking-wide">
          Inscrição confirmada!
        </p>
        <p className="mt-2 text-sm">
          Seu pagamento foi aprovado e sua vaga na seletiva está garantida. Te
          enviamos um e-mail com os detalhes.
        </p>
      </div>
    );
  }

  if (etapa.tipo === "pix") {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <p className="font-heading text-lg font-bold uppercase tracking-wide text-forest-800">
          Pague com Pix para confirmar
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Escaneie o QR Code abaixo ou copie o código Pix. Assim que o pagamento for
          aprovado, você receberá um e-mail de confirmação.
        </p>
        {etapa.qrCodeBase64 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:image/png;base64,${etapa.qrCodeBase64}`}
            alt="QR Code Pix"
            className="mx-auto mt-4 h-56 w-56"
          />
        )}
        <textarea
          readOnly
          className="mt-4 w-full rounded-md border border-slate-300 bg-slate-50 p-2 text-xs text-slate-600"
          rows={3}
          value={etapa.qrCode}
          onClick={(e) => e.currentTarget.select()}
        />
      </div>
    );
  }

  if (etapa.tipo === "pagamento") {
    return (
      <div ref={topoRef}>
        <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Inscrição + camiseta</p>
          <p className="font-display text-2xl text-forest-700">
            {formatCents(etapa.valorCents)}
          </p>
        </div>
        {cartaoRecusado && (
          <div className="mb-4 animate-fade-in rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            {avisoLimite ? (
              <p className="font-semibold">{avisoLimite}</p>
            ) : (
              <>
                <p className="font-semibold">O cartão não foi aprovado.</p>
                <p className="mt-1">
                  Pague com Pix aqui embaixo ou use o botão abaixo pra pagar com cartão direto
                  no site do Mercado Pago, que costuma aprovar com mais facilidade.
                </p>
              </>
            )}
          </div>
        )}

        <BrickPagamento
          inscricaoId={etapa.inscricaoId}
          valorCents={etapa.valorCents}
          email={etapa.email}
          aoMudarEtapa={setEtapa}
          aoRecusarCartao={(aviso) => {
            setCartaoRecusado(true);
            setAvisoLimite(aviso ?? null);
          }}
        />

        <div
          className={`mt-4 rounded-lg border p-4 ${
            cartaoRecusado ? "border-forest-300 bg-forest-50" : "border-slate-200 bg-white"
          }`}
        >
          <p className="text-sm text-slate-600">
            Prefere pagar pelo site do Mercado Pago? Aceita cartão, Pix e saldo da conta.
          </p>
          <button
            type="button"
            onClick={() => pagarPeloMercadoPago(etapa.inscricaoId)}
            disabled={gerandoLink}
            className="mt-3 w-full rounded-lg bg-forest-700 px-5 py-3 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 disabled:opacity-50"
          >
            {gerandoLink ? "Abrindo Mercado Pago..." : "Pagar pelo Mercado Pago"}
          </button>
          {erroLink && <p className="mt-2 text-sm text-red-600">{erroLink}</p>}
        </div>
      </div>
    );
  }

  if (etapa.tipo === "processando") {
    return (
      <div ref={topoRef} className="rounded-lg border border-slate-200 bg-white p-6">
        <p className="font-heading text-lg font-bold uppercase tracking-wide text-forest-800">
          Pagamento em análise
        </p>
        <p className="mt-2 text-sm text-slate-600">
          O Mercado Pago está processando seu pagamento. Assim que for aprovado, sua
          inscrição é confirmada e você recebe um e-mail.
        </p>
      </div>
    );
  }

  const listaErros = (Object.keys(IDS_CAMPOS) as CampoValidado[]).filter((k) => erros[k]);
  const hojeIso = new Date().toISOString().slice(0, 10);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {tentouEnviar && listaErros.length > 0 && (
        <div
          ref={resumoRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="seletiva-resumo-erros"
          className="animate-fade-in rounded-xl border border-red-300 bg-red-50 p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
        >
          <h3 id="seletiva-resumo-erros" className="font-heading text-sm font-bold text-red-800">
            {listaErros.length === 1
              ? "Falta corrigir 1 campo"
              : `Falta corrigir ${listaErros.length} campos`}
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-800">
            {listaErros.map((chave) => (
              <li key={chave}>
                <a
                  href={`#${IDS_CAMPOS[chave]}`}
                  onClick={(e) => {
                    e.preventDefault();
                    irParaCampo(chave);
                  }}
                  className="underline underline-offset-2 hover:text-red-900"
                >
                  {erros[chave]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset className={cardClass}>
        <legend className={legendClass}>Seus dados</legend>

        <div>
          <label htmlFor={IDS_CAMPOS.nomeCompleto} className={labelClass}>
            Nome completo
          </label>
          <input
            {...propsCampo("nomeCompleto")}
            autoComplete="name"
            value={form.nomeCompleto}
            onChange={(e) => campo("nomeCompleto", e.target.value)}
          />
          {mensagemErro("nomeCompleto")}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor={IDS_CAMPOS.dataNascimento} className={labelClass}>
              Data de nascimento
            </label>
            <input
              {...propsCampo("dataNascimento")}
              type="date"
              min="1930-01-01"
              max={hojeIso}
              autoComplete="bday"
              value={form.dataNascimento}
              onChange={(e) => campo("dataNascimento", e.target.value)}
            />
            {mensagemErro("dataNascimento")}
          </div>
          <div>
            <label htmlFor={IDS_CAMPOS.alturaCm} className={labelClass}>
              Altura (cm)
            </label>
            <input
              {...propsCampo("alturaCm", "seletiva-altura-ajuda")}
              type="text"
              inputMode="decimal"
              placeholder="Ex.: 175"
              value={form.alturaCm}
              onChange={(e) => campo("alturaCm", e.target.value)}
            />
            <p id="seletiva-altura-ajuda" className="mt-1 text-xs text-slate-600">
              Se digitar em metros (1,75), a gente converte.
            </p>
            {mensagemErro("alturaCm")}
          </div>
          <div>
            <label htmlFor={IDS_CAMPOS.pesoKg} className={labelClass}>
              Peso (kg)
            </label>
            <input
              {...propsCampo("pesoKg")}
              type="text"
              inputMode="decimal"
              placeholder="Ex.: 72"
              value={form.pesoKg}
              onChange={(e) => campo("pesoKg", e.target.value)}
            />
            {mensagemErro("pesoKg")}
          </div>
        </div>

        <div>
          <label htmlFor={IDS_CAMPOS.cidade} className={labelClass}>
            Em qual cidade você mora?
          </label>
          <input
            {...propsCampo("cidade", "seletiva-cidade-ajuda")}
            list="seletiva-municipios"
            autoComplete="address-level2"
            placeholder="Ex.: Goiânia"
            value={form.cidade}
            onChange={(e) => campo("cidade", e.target.value)}
          />
          <datalist id="seletiva-municipios">
            {MUNICIPIOS_GO.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <p id="seletiva-cidade-ajuda" className="mt-1 text-xs text-slate-600">
            Comece a digitar pra ver as cidades de Goiás. Mora em outro estado? Pode escrever normalmente.
          </p>
          {mensagemErro("cidade")}
        </div>
      </fieldset>

      <fieldset className={cardClass}>
        <legend className={legendClass}>Contato</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={IDS_CAMPOS.email} className={labelClass}>
              E-mail
            </label>
            <input
              {...propsCampo("email")}
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => campo("email", e.target.value)}
            />
            {mensagemErro("email")}
          </div>
          <div>
            <label htmlFor={IDS_CAMPOS.telefone} className={labelClass}>
              Telefone (WhatsApp)
            </label>
            <input
              {...propsCampo("telefone")}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="(62) 99999-9999"
              value={form.telefone}
              onChange={(e) => campo("telefone", mascararTelefone(e.target.value))}
            />
            {mensagemErro("telefone")}
          </div>
        </div>
      </fieldset>

      <fieldset className={cardClass}>
        <legend className={legendClass}>Sua experiência</legend>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="seletiva-conhece-rotulo" className="text-sm font-medium text-ink">
              Já conhece o futebol americano e/ou o flag football?
            </p>
            <ToggleSimNao
              id={IDS_CAMPOS.conheceFutebolAmericano}
              rotuloId="seletiva-conhece-rotulo"
              erroId={erros.conheceFutebolAmericano ? `${IDS_CAMPOS.conheceFutebolAmericano}-erro` : undefined}
              value={form.conheceFutebolAmericano}
              onChange={(v) => campo("conheceFutebolAmericano", v)}
            />
          </div>
          {mensagemErro("conheceFutebolAmericano")}
        </div>

        <div className="h-px bg-slate-100" />

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="seletiva-pratica-rotulo" className="text-sm font-medium text-ink">
              Pratica algum esporte?
            </p>
            <ToggleSimNao
              id={IDS_CAMPOS.praticaEsporte}
              rotuloId="seletiva-pratica-rotulo"
              erroId={erros.praticaEsporte ? `${IDS_CAMPOS.praticaEsporte}-erro` : undefined}
              value={form.praticaEsporte}
              onChange={(v) => campo("praticaEsporte", v)}
            />
          </div>
          {mensagemErro("praticaEsporte")}
        </div>

        {form.praticaEsporte === "sim" && (
          <div className="grid animate-fade-in grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={IDS_CAMPOS.qualEsporte} className={labelClass}>
                Qual esporte?
              </label>
              <input
                {...propsCampo("qualEsporte")}
                value={form.qualEsporte}
                onChange={(e) => campo("qualEsporte", e.target.value)}
              />
              {mensagemErro("qualEsporte")}
            </div>
            <div>
              <label htmlFor="seletiva-tempo-pratica" className={labelClass}>
                Há quanto tempo? <span className="font-normal text-slate-600">(opcional)</span>
              </label>
              <input
                id="seletiva-tempo-pratica"
                className={classeInput()}
                value={form.tempoPratica}
                onChange={(e) => campo("tempoPratica", e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="h-px bg-slate-100" />

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="seletiva-indicado-rotulo" className="text-sm font-medium text-ink">
              Foi indicado para a seletiva por algum atleta?
            </p>
            <ToggleSimNao
              id={IDS_CAMPOS.indicadoPorAtleta}
              rotuloId="seletiva-indicado-rotulo"
              erroId={erros.indicadoPorAtleta ? `${IDS_CAMPOS.indicadoPorAtleta}-erro` : undefined}
              value={form.indicadoPorAtleta}
              onChange={(v) => campo("indicadoPorAtleta", v)}
            />
          </div>
          {mensagemErro("indicadoPorAtleta")}
        </div>

        {form.indicadoPorAtleta === "sim" && (
          <div className="animate-fade-in">
            <label htmlFor={IDS_CAMPOS.nomeIndicacao} className={labelClass}>
              Qual atleta?
            </label>
            <input
              {...propsCampo("nomeIndicacao")}
              value={form.nomeIndicacao}
              onChange={(e) => campo("nomeIndicacao", e.target.value)}
            />
            {mensagemErro("nomeIndicacao")}
          </div>
        )}
      </fieldset>

      {erro && (
        <p
          role="alert"
          className="animate-fade-in rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {erro}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        aria-busy={enviando}
        className="min-h-11 w-full rounded-lg bg-forest-700 px-6 py-3.5 font-heading font-bold uppercase tracking-wide text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-forest-800 hover:shadow-glow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none sm:w-auto"
      >
        {enviando ? "Enviando..." : "Continuar para o pagamento"}
      </button>
    </form>
  );
}
