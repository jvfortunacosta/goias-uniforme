"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { botaoPrimario, botaoSecundario, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { CAMPOS_TEXTO, MARCACOES_VAZIAS, type AtletaFormData, type AtletaMarcacoes, type Campo } from "@/lib/atletaFormCampos";
import { formatarCpf, formatarTelefone } from "@/lib/contato";
import { enviarJson } from "@/lib/enviarJson";
import { centavosDe, formatCents } from "@/lib/format";
import { competenciaDoDia, ehMenor, maiuscula, mesEAno } from "@/lib/mensalidades";
import { MODALIDADES, UNIDADES } from "@/lib/playbook";

export function AtletaAdminForm({
  id,
  inicial,
  marcacoes = MARCACOES_VAZIAS,
  planos,
  meses,
  hoje,
}: {
  id?: string;
  inicial: AtletaFormData;
  marcacoes?: AtletaMarcacoes;
  planos: { id: string; nome: string; valorCents: number }[];
  /** Opções de primeiro mês cobrado. */
  meses: string[];
  hoje: string;
}) {
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState(inicial);
  const [marcado, setMarcado] = useState(marcacoes);
  const [outroPaga, setOutroPaga] = useState(Boolean(inicial.responsavelNome));
  const [temEspecial, setTemEspecial] = useState(Boolean(inicial.valorEspecial));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const menor = ehMenor({ dataNascimento: form.dataNascimento || null }, hoje);
  const comResponsavel = menor || outroPaga;

  // O mais usado vem primeiro. Os meses que já passaram ficam no fim, do mais
  // recente pro mais antigo, pra quem entrou antes do cadastro.
  const atual = competenciaDoDia(hoje);
  const gruposDeMeses = [
    { rotulo: "Este mês e os próximos", meses: meses.filter((m) => m >= atual) },
    { rotulo: "Meses anteriores", meses: meses.filter((m) => m < atual).reverse() },
  ].filter((g) => g.meses.length > 0);

  const mudar = (campo: Campo, valor: string) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErros((atuais) => {
      const resto = { ...atuais };
      delete resto[campo];
      return resto;
    });
  };

  function mostrarErros(campos: Record<string, string>, geral: string) {
    setErros(campos);
    setErroGeral(geral);
    const primeiro = CAMPOS_TEXTO.find((c) => campos[c]);
    if (primeiro) formulario.current?.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus();
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const { valorEspecial, ...dados } = form;
    const valorEspecialCents = temEspecial ? centavosDe(valorEspecial) : null;
    if (temEspecial && valorEspecialCents === null) {
      return mostrarErros({ valorEspecial: "Digite um valor, como 40,00." }, "Confira os campos marcados.");
    }
    setSalvando(true);
    setErroGeral(null);
    setErros({});
    const semResponsavel = { responsavelNome: "", responsavelCpf: "", responsavelEmail: "", responsavelTelefone: "" };
    const r = await enviarJson<{ id: string; aviso?: string }>(id ? "PUT" : "POST", `/api/admin/atletas${id ? `/${id}` : ""}`, {
      ...dados,
      ...marcado,
      ...(comResponsavel ? {} : semResponsavel),
      valorEspecialCents,
    });
    if (!r.ok) {
      setSalvando(false);
      const { valorEspecialCents: erroValor, ...campos } = r.campos ?? {};
      return mostrarErros({ ...campos, ...(erroValor ? { valorEspecial: erroValor } : {}) }, r.erro);
    }
    if (r.dados.aviso) {
      setSalvando(false);
      setErroGeral(`O cadastro foi salvo, mas o Asaas não recebeu a mudança. ${r.dados.aviso}`);
      router.refresh();
      return;
    }
    router.push(`/admin/atletas/${r.dados.id}`);
    router.refresh();
  }

  // Função, não componente: um componente criado aqui perderia o foco a cada tecla.
  function campo(
    nome: Campo,
    rotulo: string,
    extra: React.InputHTMLAttributes<HTMLInputElement> & { ajuda?: string; formatar?: (v: string) => string } = {}
  ) {
    const { ajuda, formatar, ...props } = extra;
    const descricao = [ajuda && `${nome}-ajuda`, erros[nome] && `${nome}-erro`].filter(Boolean).join(" ");
    return (
      <div>
        <label htmlFor={nome} className="mb-1 block text-sm font-medium">
          {rotulo}
        </label>
        <input
          id={nome}
          name={nome}
          autoComplete="off"
          value={form[nome]}
          onChange={(e) => mudar(nome, e.target.value)}
          onBlur={formatar && ((e) => setForm((f) => ({ ...f, [nome]: formatar(e.target.value) })))}
          aria-invalid={erros[nome] ? true : undefined}
          aria-describedby={descricao || undefined}
          className={`${campoTexto} ${erros[nome] ? "!border-red-600" : ""}`}
          {...props}
        />
        {ajuda && (
          <p id={`${nome}-ajuda`} className="mt-1 text-sm text-painel-suave">
            {ajuda}
          </p>
        )}
        {erros[nome] && (
          <p id={`${nome}-erro`} className="mt-1 text-sm text-red-700">
            {erros[nome]}
          </p>
        )}
      </div>
    );
  }
  const contato = (prefixo: "" | "responsavel") => {
    const n = (c: string) => (prefixo ? `${prefixo}${c}` : c.charAt(0).toLowerCase() + c.slice(1)) as Campo;
    return (
      <>
        {campo(n("Cpf"), "CPF", { inputMode: "numeric", maxLength: 14, formatar: formatarCpf })}
        {campo(n("Telefone"), "WhatsApp", { type: "tel", placeholder: "(62) 99999-9999", formatar: formatarTelefone })}
        {campo(n("Email"), "E-mail", { type: "email" })}
      </>
    );
  };

  const marcar = (lista: "modalidades" | "unidades", rotulo: string, opcoes: readonly { valor: string; label: string }[]) => (
    <fieldset>
      <legend className="text-sm font-medium">{rotulo}</legend>
      <div className="flex flex-wrap gap-x-6">
        {opcoes.map((o) => (
          <label key={o.valor} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
            <input
              type="checkbox"
              className="h-5 w-5 accent-forest-500"
              checked={marcado[lista].includes(o.valor)}
              onChange={() =>
                setMarcado((m) => ({
                  ...m,
                  [lista]: m[lista].includes(o.valor) ? m[lista].filter((x) => x !== o.valor) : [...m[lista], o.valor],
                }))
              }
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const secao = `p-5 sm:p-6 ${cartao}`;
  const grade = "mt-4 grid gap-4 sm:grid-cols-2";

  return (
    <form ref={formulario} onSubmit={salvar} noValidate className="max-w-3xl space-y-5">
      <section aria-labelledby="form-atleta" className={secao}>
        <h2 id="form-atleta" className={tituloSecao}>
          Atleta
        </h2>
        <div className={grade}>
          <div className="sm:col-span-2">{campo("nome", "Nome completo", { required: true, autoFocus: !id })}</div>
          {campo("dataNascimento", "Data de nascimento", { type: "date", max: hoje })}
          {contato("")}
        </div>
        {menor ? (
          <p className="mt-4 text-sm text-painel-suave">
            Menor de idade: a cobrança vai para o responsável. CPF e contato do atleta são opcionais.
          </p>
        ) : (
          <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              className="h-5 w-5 accent-forest-500"
              checked={outroPaga}
              onChange={(e) => setOutroPaga(e.target.checked)}
            />
            Outra pessoa paga a mensalidade
          </label>
        )}
      </section>

      {comResponsavel && (
        <section aria-labelledby="form-responsavel" className={secao}>
          <h2 id="form-responsavel" className={tituloSecao}>
            Responsável pelo pagamento
          </h2>
          <div className={grade}>
            <div className="sm:col-span-2">{campo("responsavelNome", "Nome completo do responsável")}</div>
            {contato("responsavel")}
          </div>
        </section>
      )}

      <section aria-labelledby="form-mensalidade" className={secao}>
        <h2 id="form-mensalidade" className={tituloSecao}>
          Mensalidade
        </h2>
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-sm font-medium">Categoria</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {planos.map((p) => (
              <label
                key={p.id}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-painel-controle px-4 text-[15px] has-[:checked]:border-forest-500 has-[:checked]:bg-painel-realce has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest-500"
              >
                <input
                  type="radio"
                  name="planoId"
                  value={p.id}
                  checked={form.planoId === p.id}
                  onChange={() => mudar("planoId", p.id)}
                  className="h-4 w-4 accent-forest-500"
                />
                <span className="flex-1 font-medium">{p.nome}</span>
                <span className="tabular-nums text-painel-suave">{formatCents(p.valorCents)}</span>
              </label>
            ))}
          </div>
          {erros.planoId && <p className="mt-1 text-sm text-red-700">{erros.planoId}</p>}
        </fieldset>
        <div className={grade}>
          <div>
            <label htmlFor="cobrarDesde" className="mb-1 block text-sm font-medium">
              Primeiro mês cobrado
            </label>
            <select
              id="cobrarDesde"
              name="cobrarDesde"
              value={form.cobrarDesde}
              onChange={(e) => mudar("cobrarDesde", e.target.value)}
              className={campoTexto}
            >
              {gruposDeMeses.map((g) => (
                <optgroup key={g.rotulo} label={g.rotulo}>
                  {g.meses.map((m) => (
                    <option key={m} value={m}>
                      {maiuscula(mesEAno(m))}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {erros.cobrarDesde && <p className="mt-1 text-sm text-red-700">{erros.cobrarDesde}</p>}
          </div>
        </div>
        <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-forest-500"
            checked={temEspecial}
            onChange={(e) => setTemEspecial(e.target.checked)}
          />
          Este atleta paga um valor diferente
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-forest-500"
            checked={marcado.aceitaWhatsapp}
            onChange={(e) => setMarcado((m) => ({ ...m, aceitaWhatsapp: e.target.checked }))}
          />
          Quem paga autorizou receber lembretes por WhatsApp
        </label>
        {temEspecial && (
          <div className="mt-2 sm:w-1/2 sm:pr-2">
            {campo("valorEspecial", "Valor por mês (R$)", {
              inputMode: "decimal",
              placeholder: "40,00",
              ajuda: "Use 0 para bolsa integral.",
            })}
          </div>
        )}
        {id && (
          <p className="mt-3 text-sm text-painel-suave">
            Mudança de valor vale para os próximos meses. Os já lançados mudam na ficha, mês a mês.
          </p>
        )}
      </section>

      <section aria-labelledby="form-campo" className={secao}>
        <h2 id="form-campo" className={tituloSecao}>
          Em campo
        </h2>
        <p className="mt-1 text-sm text-painel-suave">Define quais jogadas e vídeos aparecem na área do atleta.</p>
        <div className={grade}>
          {marcar("modalidades", "Modalidade", MODALIDADES)}
          {marcar("unidades", "Unidade", UNIDADES)}
          {campo("posicao", "Posição", {
            maxLength: 40,
            placeholder: "WR",
            ajuda: "Use a mesma sigla da prancheta, para destacar a função dele.",
          })}
        </div>
      </section>

      <section className={secao}>
        <label htmlFor="observacoes" className={tituloSecao}>
          Observações
        </label>
        <textarea
          id="observacoes"
          name="observacoes"
          rows={3}
          value={form.observacoes}
          onChange={(e) => mudar("observacoes", e.target.value)}
          className={`${campoTexto} mt-3 py-2.5`}
        />
        {erros.observacoes && <p className="mt-1 text-sm text-red-700">{erros.observacoes}</p>}
      </section>

      {erroGeral && (
        <p role="alert" className="text-[15px] text-red-700">
          {erroGeral}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          {salvando ? "Salvando..." : id ? "Salvar alterações" : "Cadastrar atleta"}
        </button>
        <Link href={id ? `/admin/atletas/${id}` : "/admin/atletas"} className={botaoSecundario}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
