"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { botaoPrimario, botaoSecundario, cartao } from "@/components/AdminUi";
import { CampoDeRotas } from "@/components/sala/CampoDeRotas";
import { enviarJson } from "@/lib/enviarJson";
import type { Modalidade } from "@/lib/playbook";
import { ARVORES, corrigir, PERGUNTAS, sortearQuiz, type Pergunta } from "@/lib/rotas";

type Resposta = { rota: number; resposta: number };

/** "Que rota é essa?": a rota corre sem nome e o atleta escolhe entre quatro. */
export function QuizDeRotas({ modalidade, melhor = null, atletaId }: { modalidade: Modalidade; melhor?: number | null; /** De quem é a nota. Sem ele é teste da comissão e nada é guardado. */ atletaId?: string }) {
  const router = useRouter();
  const [perguntas, setPerguntas] = useState<Pergunta[] | null>(null);
  const [respostas, setRespostas] = useState<Resposta[]>([]);
  const [vez, setVez] = useState(0);
  const [envio, setEnvio] = useState<"nada" | "enviando" | "feito" | { erro: string }>("nada");
  const caixa = useRef<HTMLElement>(null);
  const seguir = useRef<HTMLButtonElement>(null);
  const guardar = atletaId !== undefined;
  const arvore = ARVORES[modalidade];
  const respondida = respostas[vez];

  // Depois de responder, Enter já leva para a próxima.
  useEffect(() => { if (respondida) seguir.current?.focus({ preventScroll: true }); }, [respondida]);

  function comecar() {
    setPerguntas(sortearQuiz(modalidade));
    setRespostas([]);
    setVez(0);
    setEnvio("nada");
    caixa.current?.scrollIntoView({ block: "start" });
  }
  async function salvar(todas: Resposta[]) {
    if (!guardar) return;
    setEnvio("enviando");
    const r = await enviarJson("POST", "/api/atleta/quiz", { atletaId, modalidade, respostas: todas });
    setEnvio(r.ok ? "feito" : { erro: r.erro });
    if (r.ok) router.refresh();
  }

  if (!perguntas)
    return (
      <section ref={caixa} aria-labelledby="quiz" className="grid scroll-mt-4 overflow-hidden rounded-2xl bg-forest-800 text-chalk sm:grid-cols-[1fr_15rem]">
        <div className="flex flex-col items-start justify-center p-6">
          <h2 id="quiz" className="font-heading text-2xl font-bold leading-tight">Que rota é essa?</h2>
          <p className="mt-2 text-[15px]">São {PERGUNTAS} rotas sem nome. Veja a corrida e escolha a resposta.</p>
          {guardar && <p className="mt-1 text-[15px]">{melhor === null ? "A comissão vê a sua nota." : <>Sua melhor nota: <strong className="tabular-nums">{melhor} de {PERGUNTAS}</strong></>}</p>}
          <button type="button" onClick={comecar} className={`mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-pitch px-5 text-[15px] font-semibold text-forest-800 hover:bg-pitch-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}>{melhor === null ? "Começar o quiz" : "Fazer de novo"}</button>
        </div>
        <CampoDeRotas modalidade={modalidade} rota={arvore[modalidade === "flag" ? 8 : 7]} titulo="Uma rota correndo, sem o nome" className="hidden h-full max-h-72 w-full bg-forest-800 sm:block" />
      </section>
    );

  if (vez >= perguntas.length) {
    const { acertos, erradas } = corrigir(respostas);
    return (
      <section ref={caixa} aria-labelledby="quiz" className={`scroll-mt-4 p-6 ${cartao}`}>
        <h2 id="quiz" className="font-heading text-2xl font-bold" role="status">Você acertou {acertos} de {PERGUNTAS}</h2>
        {erradas.length === 0 ? <p className="mt-2 text-[15px]">Você sabe a árvore inteira.</p> : (
          <>
            <p className="mt-3 text-[15px] font-semibold">Para rever:</p>
            <ul className="mt-1 divide-y divide-painel-linha text-[15px]">{erradas.map((n) => <li key={n} className="py-2"><strong>{arvore[n].nome}</strong> ({n}). <span className="text-painel-suave">{arvore[n].caminho}</span></li>)}</ul>
          </>
        )}
        {!guardar && <p className="mt-3 text-sm text-painel-suave">Rodada de teste: a sua nota não é guardada.</p>}
        {envio === "enviando" && <p className="mt-3 text-sm text-painel-suave">Guardando a nota...</p>}
        {envio === "feito" && <p className="mt-3 text-sm text-painel-suave">Nota guardada. A comissão já vê.</p>}
        {typeof envio === "object" && <p role="alert" className="mt-3 text-sm text-red-700">A nota não foi guardada. {envio.erro} <button type="button" className="min-h-11 font-semibold underline" onClick={() => salvar(respostas)}>Tentar de novo</button></p>}
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button type="button" onClick={comecar} disabled={envio === "enviando"} className={botaoPrimario}>Fazer de novo</button>
          <button type="button" onClick={() => setPerguntas(null)} disabled={envio === "enviando"} className={botaoSecundario}>Fechar</button>
        </div>
      </section>
    );
  }

  const p = perguntas[vez];
  const certa = arvore[p.rota];
  const acertou = respondida?.resposta === p.rota;
  return (
    <section ref={caixa} data-rodando aria-labelledby="quiz" className={`grid scroll-mt-4 overflow-hidden md:grid-cols-[1.2fr_1fr] ${cartao}`}>
      <CampoDeRotas key={vez} modalidade={modalidade} rota={certa} lado={p.lado} titulo={certa.caminho} className="block max-h-[46svh] w-full bg-forest-800 md:max-h-none" />
      <div className="flex flex-col p-5">
        <p className="text-sm font-semibold tabular-nums text-painel-suave">Rota {vez + 1} de {perguntas.length}</p>
        <h2 id="quiz" className="font-heading text-2xl font-bold leading-tight">Que rota é essa?</h2>
        <ul className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-1">
          {p.opcoes.map((n) => {
            const cor = !respondida ? "border-painel-controle bg-white hover:bg-painel-fundo" : n === p.rota ? "border-[#1d5c3f] bg-[#e0f4e8] text-[#1d5c3f]" : n === respondida.resposta ? "border-[#9b1c14] bg-[#fce6e3] text-[#9b1c14]" : "border-painel-linha bg-white text-painel-suave";
            return (
              <li key={n}>
                <button type="button" disabled={!!respondida} onClick={() => setRespostas([...respostas, { rota: p.rota, resposta: n }])} className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border px-3.5 text-left font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${cor}`}>
                  {arvore[n].nome}
                  {respondida && n === p.rota && <span aria-label="certa">✓</span>}
                  {respondida && n === respondida.resposta && !acertou && <span aria-label="errada">✕</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <div aria-live="polite" className="mt-4 min-h-[4.5rem] text-[15px]">
          {respondida && <p><strong>{acertou ? "Certa!" : `Era ${certa.nome}.`}</strong> {certa.caminho}</p>}
        </div>
        {respondida && (
          <button ref={seguir} type="button" className={`mt-2 w-full ${botaoPrimario}`} onClick={() => {
            if (vez === perguntas.length - 1) void salvar(respostas);
            setVez(vez + 1);
          }}>{vez === perguntas.length - 1 ? "Ver o resultado" : "Próxima rota"}</button>
        )}
      </div>
    </section>
  );
}
