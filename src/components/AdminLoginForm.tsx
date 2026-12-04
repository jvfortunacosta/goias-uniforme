"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { destinoAposLogin } from "@/lib/redirecionamento";

type Campo = "email" | "senha";

function validar(campo: Campo, valor: string): string | null {
  if (campo === "email") {
    if (!valor.trim()) return "Informe seu e-mail";
    if (!/^\S+@\S+\.\S+$/.test(valor.trim())) return "E-mail inválido";
    return null;
  }
  return valor ? null : "Informe sua senha";
}

const classeCampo = (invalido: boolean) =>
  `block h-12 w-full rounded-lg border bg-white px-3.5 text-base text-ink shadow-sm transition-colors placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
    invalido
      ? "border-red-600 focus:ring-red-600"
      : "border-slate-400 focus:border-forest-500 focus:ring-forest-500"
  }`;

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({});
  const [erroServidor, setErroServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const senhaRef = useRef<HTMLInputElement>(null);

  function atualizarErro(campo: Campo, valor: string) {
    const msg = validar(campo, valor);
    setErros((e) => {
      const n = { ...e };
      if (msg) n[campo] = msg;
      else delete n[campo];
      return n;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;

    const encontrados: Partial<Record<Campo, string>> = {};
    const erroEmail = validar("email", email);
    const erroSenha = validar("senha", senha);
    if (erroEmail) encontrados.email = erroEmail;
    if (erroSenha) encontrados.senha = erroSenha;
    setErros(encontrados);
    if (erroEmail || erroSenha) {
      (erroEmail ? emailRef : senhaRef).current?.focus();
      return;
    }

    setEnviando(true);
    setErroServidor(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), senha }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setErroServidor(data?.error ?? "Não foi possível entrar. Tente novamente.");
        setEnviando(false);
        return;
      }

      router.push(destinoAposLogin(searchParams.get("from"), data?.redirectPara || "/admin"));
      router.refresh();
    } catch {
      setErroServidor("Falha de conexão. Confira a internet e tente novamente.");
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center px-4 pb-10 pt-6 sm:justify-center sm:pt-10">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-medium text-forest-700 hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Voltar ao site
        </Link>

        <div className="mt-4 flex flex-col items-center text-center">
          <Image
            src="/marca/logo-verde.png"
            alt="Goiás F.A."
            width={723}
            height={800}
            priority
            className="h-16 w-auto"
          />
          <p className="mt-3 font-heading text-xs font-bold uppercase tracking-[0.2em] text-forest-700">
            Goiás F.A.
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
            Painel administrativo
          </h1>
          <p className="mt-1 text-sm text-slate-600">Acesso da equipe</p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          aria-busy={enviando}
          className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-ink">
              E-mail
            </label>
            <input
              ref={emailRef}
              id="login-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="nome@goiasfa.com.br"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (erros.email) atualizarErro("email", e.target.value);
              }}
              onBlur={() => email && atualizarErro("email", email)}
              aria-invalid={erros.email ? true : undefined}
              aria-describedby={erros.email ? "login-email-erro" : undefined}
              className={classeCampo(Boolean(erros.email))}
            />
            {erros.email && (
              <p id="login-email-erro" className="mt-1.5 text-sm text-red-700">
                {erros.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-senha" className="mb-1.5 block text-sm font-medium text-ink">
              Senha
            </label>
            <div className="relative">
              <input
                ref={senhaRef}
                id="login-senha"
                name="password"
                type={mostrarSenha ? "text" : "password"}
                autoComplete="current-password"
                required
                value={senha}
                onChange={(e) => {
                  setSenha(e.target.value);
                  if (erros.senha) atualizarErro("senha", e.target.value);
                }}
                onBlur={() => senha && atualizarErro("senha", senha)}
                aria-invalid={erros.senha ? true : undefined}
                aria-describedby={
                  [erros.senha ? "login-senha-erro" : null, "login-senha-ajuda"].filter(Boolean).join(" ")
                }
                className={`${classeCampo(Boolean(erros.senha))} pr-12`}
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((v) => !v)}
                aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={mostrarSenha}
                className="absolute right-0.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-slate-600 hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
              >
                {mostrarSenha ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c7 0 10 8 10 8a17.6 17.6 0 0 1-2.2 3.3M6.6 6.6A17.3 17.3 0 0 0 2 12s3 8 10 8a10.7 10.7 0 0 0 5.4-1.5" />
                    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20" />
                  </svg>
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            {erros.senha && (
              <p id="login-senha-erro" className="mt-1.5 text-sm text-red-700">
                {erros.senha}
              </p>
            )}
            {/* Ainda não existe fluxo de redefinição de senha no backend. */}
            <p id="login-senha-ajuda" className="mt-1.5 text-xs text-slate-600">
              Depois de 5 tentativas erradas, o acesso fica bloqueado por 15 minutos. Esqueceu a
              senha? Fale com o administrador para redefinir sua senha.
            </p>
          </div>

          {/* Espaço reservado: a mensagem aparece sem empurrar o card. */}
          <div role="alert" aria-live="polite" className="min-h-11">
            {erroServidor && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erroServidor}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={enviando}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest-700 px-4 font-heading text-base font-bold uppercase tracking-wide text-white transition-colors hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {enviando && (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 animate-spin" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            )}
            {enviando ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}
