"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Prancheta } from "@/components/playbook/Prancheta";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { botaoPerigo, botaoPrimario, botaoSecundario, campoTexto, cartao, Selo } from "@/components/AdminUi";
import {
  LIMITES,
  MODALIDADES,
  rotuloModalidade,
  rotuloUnidade,
  separarSituacoes,
  UNIDADES,
  type Desenho,
  type Modalidade,
  type Unidade,
} from "@/lib/playbook";
import { desenhoInicial } from "@/lib/playbookFormacoes";

export type JogadaInicial = {
  id?: string;
  nome: string;
  modalidade: Modalidade;
  unidade: Unidade;
  formacao: string;
  situacoes: string[];
  descricao: string;
  pronta: boolean;
  desenho: Desenho;
  /** "Atualizada em 22/12 às 14:05 por Fulano". */
  atualizacao?: string;
};

function Segmentado<T extends string>({
  rotulo,
  nome,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string;
  nome: string;
  opcoes: readonly { valor: T; label: string }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium">{rotulo}</legend>
      <div className="flex flex-wrap gap-1.5">
        {opcoes.map((o) => (
          <label key={o.valor} className="cursor-pointer">
            <input
              type="radio"
              name={nome}
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => aoMudar(o.valor)}
              className="peer sr-only"
            />
            <span
              className={`inline-flex min-h-11 items-center rounded-lg border border-painel-controle bg-white px-3.5 text-sm font-medium text-painel-tinta transition-colors hover:bg-painel-fundo peer-checked:border-forest-500 peer-checked:bg-forest-500 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-forest-500 peer-focus-visible:ring-offset-2`}
            >
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function JogadaForm({
  jogada,
  formacoesConhecidas,
}: {
  jogada: JogadaInicial;
  formacoesConhecidas: string[];
}) {
  const router = useRouter();
  const editando = Boolean(jogada.id);
  const [nome, setNome] = useState(jogada.nome);
  const [modalidade, setModalidade] = useState<Modalidade>(jogada.modalidade);
  const [unidade, setUnidade] = useState<Unidade>(jogada.unidade);
  const [formacao, setFormacao] = useState(jogada.formacao);
  const [situacoes, setSituacoes] = useState(jogada.situacoes.join(", "));
  const [descricao, setDescricao] = useState(jogada.descricao);
  const [pronta, setPronta] = useState(jogada.pronta);
  const [inicialPrancheta, setInicialPrancheta] = useState(jogada.desenho);
  const [versaoPrancheta, setVersaoPrancheta] = useState(0);
  const desenhoRef = useRef(jogada.desenho);
  const [desenhoMexido, setDesenhoMexido] = useState(false);
  const [sujo, setSujo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [apagarAberto, setApagarAberto] = useState(false);

  const marcar = () => {
    setSujo(true);
    setStatus(null);
  };

  // Sair sem salvar perde o desenho: o navegador pergunta antes.
  useEffect(() => {
    if (!sujo) return;
    function antesDeSair(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    function aoClicar(e: MouseEvent) {
      const link = (e.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || e.defaultPrevented) return;
      if (!confirm("Sair sem salvar? O que você mudou nesta jogada vai se perder.")) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", antesDeSair);
    document.addEventListener("click", aoClicar, true);
    return () => {
      window.removeEventListener("beforeunload", antesDeSair);
      document.removeEventListener("click", aoClicar, true);
    };
  }, [sujo]);

  function recomecarDesenho(m: Modalidade, u: Unidade) {
    const novo = desenhoInicial(m, u);
    desenhoRef.current = novo;
    setInicialPrancheta(novo);
    setVersaoPrancheta((v) => v + 1);
    setDesenhoMexido(false);
  }

  function trocarModalidade(m: Modalidade) {
    setModalidade(m);
    recomecarDesenho(m, unidade);
    marcar();
  }

  function trocarUnidade(u: Unidade) {
    setUnidade(u);
    // Numa jogada nova e ainda sem desenho, a prancheta acompanha a unidade.
    if (!editando && !desenhoMexido) recomecarDesenho(modalidade, u);
    marcar();
  }

  function corpo(extra?: { nome?: string; pronta?: boolean }) {
    return JSON.stringify({
      nome: (extra?.nome ?? nome).trim(),
      modalidade,
      unidade,
      formacao: formacao.trim(),
      situacoes: separarSituacoes(situacoes),
      descricao: descricao.trim(),
      pronta: extra?.pronta ?? pronta,
      desenho: desenhoRef.current,
    });
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!nome.trim()) {
      setErro("Dê um nome para a jogada antes de salvar.");
      document.getElementById("jogada-nome")?.focus();
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch(editando ? `/api/admin/playbook/${jogada.id}` : "/api/admin/playbook", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: corpo(),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível salvar a jogada.");
        return;
      }
      setSujo(false);
      if (!editando) {
        router.replace(`/admin/playbook/${dados.id}?salva=1`);
        return;
      }
      const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date());
      setStatus(`Salva às ${hora}.`);
      router.refresh();
    } catch {
      setErro("Falha de conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  async function duplicar() {
    if (!jogada.id) return;
    setErro(null);
    setEnviando(true);
    try {
      const copia = `${nome.trim()} (cópia)`.slice(0, LIMITES.nome);
      const res = await fetch("/api/admin/playbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corpo({ nome: copia, pronta: false }),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível duplicar a jogada.");
        return;
      }
      setSujo(false);
      router.push(`/admin/playbook/${dados.id}?copia=1`);
    } catch {
      setErro("Falha de conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  async function apagar(): Promise<string | null> {
    try {
      const res = await fetch(`/api/admin/playbook/${jogada.id}`, { method: "DELETE" });
      if (!res.ok) {
        const dados = await res.json().catch(() => ({}));
        return dados.error ?? "Não foi possível excluir a jogada.";
      }
      setSujo(false);
      router.push("/admin/playbook");
      router.refresh();
      return null;
    } catch {
      return "Falha de conexão. Tente de novo.";
    }
  }

  const subtitulo = [rotuloModalidade(modalidade), rotuloUnidade(unidade), formacao.trim()].filter(Boolean).join(" · ");

  const botoesSalvar = (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={enviando} aria-busy={enviando} className={botaoPrimario}>
        {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Salvar jogada"}
      </button>
      {sujo ? (
        <span className="text-sm text-painel-suave">Alterações ainda não salvas.</span>
      ) : status ? (
        <span className="text-sm font-medium text-forest-700">{status}</span>
      ) : null}
    </div>
  );

  return (
    <form onSubmit={salvar} className="space-y-6" noValidate>
      <section aria-labelledby="jogada-dados" className={`p-5 ${cartao}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="jogada-dados" className="font-heading text-lg font-bold">
            Jogada
          </h2>
          <Selo tom={pronta ? "sucesso" : "neutro"}>{pronta ? "Pronta" : "Rascunho"}</Selo>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <label htmlFor="jogada-nome" className="mb-1 block text-sm font-medium">
              Nome da jogada
            </label>
            <input
              id="jogada-nome"
              value={nome}
              maxLength={LIMITES.nome}
              onChange={(e) => {
                setNome(e.target.value);
                marcar();
              }}
              placeholder="Ex.: Trips Right Mesh"
              autoComplete="off"
              className={campoTexto}
            />
          </div>
          {editando ? (
            <div>
              <p className="mb-1 text-sm font-medium">Modalidade</p>
              <p className="flex min-h-11 items-center text-[15px]">{rotuloModalidade(modalidade)}</p>
            </div>
          ) : (
            <div>
              <Segmentado
                rotulo="Modalidade"
                nome="jogada-modalidade"
                opcoes={MODALIDADES}
                valor={modalidade}
                aoMudar={trocarModalidade}
              />
              {/* Sempre na tela: se aparecesse no meio do desenho, empurraria o campo. */}
              <p className="mt-1.5 text-sm text-painel-suave">Trocar a modalidade recomeça o desenho.</p>
            </div>
          )}
          <Segmentado rotulo="Unidade" nome="jogada-unidade" opcoes={UNIDADES} valor={unidade} aoMudar={trocarUnidade} />
          <div className="lg:col-span-2">
            <label htmlFor="jogada-formacao" className="mb-1 block text-sm font-medium">
              Formação
            </label>
            <input
              id="jogada-formacao"
              list="jogada-formacoes"
              value={formacao}
              maxLength={LIMITES.formacao}
              onChange={(e) => {
                setFormacao(e.target.value);
                marcar();
              }}
              placeholder="Ex.: Shotgun trips"
              autoComplete="off"
              className={campoTexto}
            />
            <datalist id="jogada-formacoes">
              {formacoesConhecidas.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </div>
        </div>
      </section>

      <section aria-labelledby="jogada-prancheta" className={`p-4 sm:p-5 ${cartao}`}>
        <h2 id="jogada-prancheta" className="mb-3 font-heading text-lg font-bold">
          Prancheta
        </h2>
        <Prancheta
          key={`${modalidade}-${versaoPrancheta}`}
          modalidade={modalidade}
          inicial={inicialPrancheta}
          nomeJogada={nome}
          subtitulo={subtitulo}
          aoMudar={(d) => {
            desenhoRef.current = d;
            setDesenhoMexido(true);
            marcar();
          }}
        />
      </section>

      <section aria-labelledby="jogada-detalhes" className={`p-5 ${cartao}`}>
        <h2 id="jogada-detalhes" className="mb-4 font-heading text-lg font-bold">
          Detalhes
        </h2>
        <div className="space-y-4">
          <div>
            <label htmlFor="jogada-situacoes" className="mb-1 block text-sm font-medium">
              Situações de jogo
            </label>
            <input
              id="jogada-situacoes"
              value={situacoes}
              onChange={(e) => {
                setSituacoes(e.target.value);
                marcar();
              }}
              placeholder="Ex.: 3ª descida longa, red zone"
              aria-describedby="jogada-situacoes-ajuda"
              autoComplete="off"
              className={campoTexto}
            />
            <p id="jogada-situacoes-ajuda" className="mt-1 text-sm text-painel-suave">
              Separe por vírgula. Até {LIMITES.situacoes}.
            </p>
          </div>
          <div>
            <label htmlFor="jogada-descricao" className="mb-1 block text-sm font-medium">
              Explicação da jogada
            </label>
            <textarea
              id="jogada-descricao"
              rows={5}
              value={descricao}
              maxLength={LIMITES.descricao}
              onChange={(e) => {
                setDescricao(e.target.value);
                marcar();
              }}
              placeholder="A ideia da jogada, a leitura do QB, o que fazer contra blitz..."
              className={`${campoTexto} min-h-32 py-2`}
            />
          </div>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={pronta}
              onChange={(e) => {
                setPronta(e.target.checked);
                marcar();
              }}
              className="mt-0.5 h-5 w-5 shrink-0 accent-forest-700"
            />
            <span>
              <span className="block text-[15px] font-medium">Jogada pronta</span>
              <span className="block text-sm text-painel-suave">
                Na área do atleta aparecem só as jogadas prontas. Rascunho fica só com a comissão.
              </span>
            </span>
          </label>
        </div>
      </section>

      {erro && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {erro}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-painel-linha pt-5">
        {botoesSalvar}
        {editando && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={duplicar}
              disabled={enviando || sujo}
              title={sujo ? "Salve antes de duplicar" : undefined}
              className={botaoSecundario}
            >
              Duplicar
            </button>
            <button type="button" onClick={() => setApagarAberto(true)} disabled={enviando} className={botaoPerigo}>
              Excluir
            </button>
          </div>
        )}
      </div>
      {jogada.atualizacao && <p className="text-sm text-painel-suave">{jogada.atualizacao}</p>}

      {editando && (
        <ConfirmDialog
          aberto={apagarAberto}
          titulo="Excluir esta jogada?"
          descricao={
            <>
              <strong>{jogada.nome}</strong> sai do playbook e não dá para recuperar depois.
            </>
          }
          rotuloConfirmar="Excluir jogada"
          perigo
          aoConfirmar={apagar}
          aoFechar={() => setApagarAberto(false)}
        />
      )}
    </form>
  );
}
