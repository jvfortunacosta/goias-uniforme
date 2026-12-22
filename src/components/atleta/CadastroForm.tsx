"use client";

import { useRef, useState } from "react";
import { botaoPrimario, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { CampoSenha } from "@/components/atleta/CampoSenha";
import { formatarCpf, formatarTelefone } from "@/lib/contato";
import { enviarJson } from "@/lib/enviarJson";
import { formatCents } from "@/lib/format";
import { ehMenor } from "@/lib/mensalidades";
import { UNIDADES } from "@/lib/playbook";

const CAMPOS = [
  "nome",
  "dataNascimento",
  "cpf",
  "telefone",
  "email",
  "responsavelNome",
  "responsavelCpf",
  "responsavelTelefone",
  "responsavelEmail",
  "planoId",
  "posicao",
] as const;
type Campo = (typeof CAMPOS)[number];

export function CadastroForm({
  token,
  planos,
  hoje,
}: {
  token: string;
  planos: { id: string; nome: string; valorCents: number }[];
  hoje: string;
}) {
  const formulario = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState(() => Object.fromEntries(CAMPOS.map((c) => [c, ""])) as Record<Campo, string>);
  const [unidades, setUnidades] = useState<string[]>([]);
  const [senha, setSenha] = useState("");
  const [aceitaWhatsapp, setAceita] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const menor = ehMenor({ dataNascimento: form.dataNascimento || null }, hoje);

  // Corrigiu o campo: o erro antigo sai.
  const tirarErro = (nome: string) =>
    setErros((e) => Object.fromEntries(Object.entries(e).filter(([campo]) => campo !== nome)));

  function mudar(nome: Campo, valor: string) {
    setForm((f) => ({ ...f, [nome]: valor }));
    tirarErro(nome);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setErros({});
    setErroGeral(null);
    const semResponsavel = { responsavelNome: "", responsavelCpf: "", responsavelTelefone: "", responsavelEmail: "" };
    const r = await enviarJson("POST", "/api/atleta/cadastro", {
      ...form,
      ...(menor ? {} : semResponsavel),
      unidades,
      aceitaWhatsapp,
      senha,
      token,
    });
    setOcupado(false);
    if (r.ok) {
      setEnviado(true);
      window.scrollTo({ top: 0 });
      return;
    }
    setErroGeral(r.erro);
    setErros(r.campos ?? {});
    const primeiro = [...CAMPOS, "senha"].find((c) => r.campos?.[c]);
    if (primeiro) formulario.current?.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus();
  }

  if (enviado) {
    return (
      <div role="status" className={`p-6 text-center ${cartao}`}>
        <h2 className={tituloSecao}>Cadastro enviado</h2>
        <p className="mt-2 text-[15px]">
          A equipe vai conferir os dados. Depois disso, {menor ? "o responsável entra" : "você entra"} na área do atleta com o
          e-mail e a senha que acabou de criar.
        </p>
      </div>
    );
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
          value={form[nome]}
          onChange={(e) => mudar(nome, e.target.value)}
          onBlur={formatar && ((e) => setForm((f) => ({ ...f, [nome]: formatar(e.target.value) })))}
          aria-invalid={erros[nome] ? true : undefined}
          aria-describedby={descricao || undefined}
          className={`${campoTexto} !text-base ${erros[nome] ? "!border-red-600" : ""}`}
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

  const cpf = { inputMode: "numeric", maxLength: 14, formatar: formatarCpf, autoComplete: "off" } as const;
  const telefone = { type: "tel", placeholder: "(62) 99999-9999", formatar: formatarTelefone } as const;
  const opcional = menor ? " (opcional)" : "";
  const secao = `space-y-4 p-5 ${cartao}`;

  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="space-y-5">
      <section aria-labelledby="cad-atleta" className={secao}>
        <h2 id="cad-atleta" className={tituloSecao}>
          Atleta
        </h2>
        {campo("nome", "Nome completo", { autoComplete: "name" })}
        {campo("dataNascimento", "Data de nascimento", { type: "date", max: hoje })}
        {campo("cpf", `CPF${opcional}`, cpf)}
        {campo("telefone", `WhatsApp${opcional}`, telefone)}
        {campo("email", `E-mail${opcional}`, {
          type: "email",
          autoComplete: "email",
          ajuda: menor
            ? "Para o atleta ver as jogadas. Use um diferente do e-mail do responsável."
            : "É com ele que você vai entrar no site.",
        })}
      </section>

      {menor && (
        <section aria-labelledby="cad-responsavel" className={secao}>
          <div>
            <h2 id="cad-responsavel" className={tituloSecao}>
              Responsável
            </h2>
            <p className="mt-1 text-[15px] text-painel-suave">
              O atleta é menor de idade, então o responsável precisa preencher este cadastro. As mensalidades ficam no nome dele.
            </p>
          </div>
          {campo("responsavelNome", "Nome completo do responsável")}
          {campo("responsavelCpf", "CPF do responsável", cpf)}
          {campo("responsavelTelefone", "WhatsApp do responsável", telefone)}
          {campo("responsavelEmail", "E-mail do responsável", { type: "email" })}
        </section>
      )}

      <section aria-labelledby="cad-time" className={secao}>
        <h2 id="cad-time" className={tituloSecao}>
          No time
        </h2>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Categoria</legend>
          <div className="space-y-2">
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
                <span className="tabular-nums text-painel-suave">{formatCents(p.valorCents)} por mês</span>
              </label>
            ))}
          </div>
          {erros.planoId && <p className="mt-1 text-sm text-red-700">{erros.planoId}</p>}
        </fieldset>
        <fieldset>
          <legend className="text-sm font-medium">Onde joga (se já souber)</legend>
          <div className="flex flex-wrap gap-x-6">
            {UNIDADES.map((u) => (
              <label key={u.valor} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px]">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-forest-500"
                  checked={unidades.includes(u.valor)}
                  onChange={() =>
                    setUnidades((v) => (v.includes(u.valor) ? v.filter((x) => x !== u.valor) : [...v, u.valor]))
                  }
                />
                {u.label}
              </label>
            ))}
          </div>
        </fieldset>
        {campo("posicao", "Posição (se já souber)", { maxLength: 40, placeholder: "WR", autoComplete: "off" })}
      </section>

      <section aria-labelledby="cad-senha" className={secao}>
        <h2 id="cad-senha" className={tituloSecao}>
          {menor ? "Senha do responsável" : "Sua senha"}
        </h2>
        <CampoSenha
          rotulo="Crie uma senha"
          valor={senha}
          aoMudar={(v) => {
            setSenha(v);
            tirarErro("senha");
          }}
          erro={erros.senha}
          nova
        />
      </section>

      <section className={secao}>
        <label className="flex cursor-pointer items-start gap-3 text-[15px]">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-forest-500"
            checked={aceitaWhatsapp}
            onChange={(e) => setAceita(e.target.checked)}
          />
          {menor ? "O responsável aceita" : "Aceito"} receber lembretes de mensalidade por WhatsApp.
        </label>
        <p className="text-sm text-painel-suave">
          O Goiás F.A. usa estes dados só para o cadastro, as mensalidades e as atividades do time. Para corrigir ou apagar, fale
          com a equipe.
        </p>
        {erroGeral && (
          <p role="alert" className="text-sm text-red-700">
            {erroGeral}
          </p>
        )}
        <button type="submit" disabled={ocupado} className={`${botaoPrimario} w-full`}>
          {ocupado ? "Enviando..." : "Enviar cadastro"}
        </button>
      </section>
    </form>
  );
}
