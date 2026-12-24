import { bolaParada, caminhosDaBola, CORES, LIMITES, RITMOS, TIPOS_TRACO, type Desenho, type Traco } from "@/lib/playbook";

const PASSO = 0.25;
const segundos = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} s`;

function Espera({ rotulo, valor, aoMudar }: { rotulo: string; valor: number; aoMudar: (n: number) => void }) {
  const botao =
    "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-painel-controle bg-white text-xl font-semibold hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div role="group" aria-label={rotulo} className="flex items-center gap-1">
      <button type="button" aria-label="Menos tempo" disabled={valor <= 0} onClick={() => aoMudar(Math.max(0, valor - PASSO))} className={botao}>
        −
      </button>
      <span aria-live="polite" className="w-16 text-center text-[15px] font-semibold tabular-nums">
        {segundos(valor)}
      </span>
      <button
        type="button"
        aria-label="Mais tempo"
        disabled={valor >= LIMITES.atraso}
        onClick={() => aoMudar(Math.min(LIMITES.atraso, valor + PASSO))}
        className={botao}
      >
        +
      </button>
    </div>
  );
}

/** Espera e velocidade de uma peça: um traço de jogador, o snap ou um passe. */
export function TempoDoTraco({
  desenho,
  traco,
  aoMudar,
}: {
  desenho: Desenho;
  traco: Traco;
  aoMudar: (id: string, mudanca: Partial<Traco>) => void;
}) {
  const ordem = traco.tipo === "bola" ? caminhosDaBola(desenho).findIndex((t) => t.id === traco.id) : -1;
  const parada = traco.tipo === "bola" && bolaParada(desenho);
  const passe = ordem > 0;
  if (passe && parada) return <p className="text-sm text-painel-suave">Com a bola parada, o passe não anda no Play.</p>;
  const automatico = passe && traco.atraso === undefined;
  const rotulo = ordem === 0 ? "Cadência antes do snap" : passe ? "QB segura a bola por" : "Espera antes de sair";
  return (
    <div className="space-y-2">
      {passe && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 accent-forest-700"
            checked={automatico}
            onChange={(e) => aoMudar(traco.id, { atraso: e.target.checked ? undefined : 1 })}
          />
          Automático: chega junto com o recebedor
        </label>
      )}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        {!automatico && (
          <div>
            <p className="mb-1 text-sm">{rotulo}</p>
            <Espera rotulo={rotulo} valor={traco.atraso ?? 0} aoMudar={(n) => aoMudar(traco.id, { atraso: n || passe ? n : undefined })} />
          </div>
        )}
        {!parada && (
          <label className="text-sm">
            <span className="mb-1 block">{traco.tipo === "bola" ? "Velocidade da bola" : "Velocidade"}</span>
            <select
              value={traco.ritmo ?? 1}
              onChange={(e) => aoMudar(traco.id, { ritmo: Number(e.target.value) === 1 ? undefined : Number(e.target.value) })}
              className="min-h-11 rounded-lg border border-painel-controle bg-white px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
            >
              {RITMOS.map((r) => (
                <option key={r.valor} value={r.valor}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

/** Traços que andam no Play: a opção pontilhada e o traço solto ficam de fora. */
function pecasComTempo(desenho: Desenho): { traco: Traco; nome: string; cor: string }[] {
  const lista: { traco: Traco; nome: string; cor: string }[] = [];
  caminhosDaBola(desenho).forEach((traco, i) => lista.push({ traco, nome: i === 0 ? "Snap" : `Passe ${i}`, cor: "#4f2812" }));
  for (const j of desenho.jogadores) {
    for (const traco of desenho.tracos) {
      if (traco.jogadorId !== j.id || traco.tipo === "opcao" || traco.tipo === "bola") continue;
      lista.push({ traco, nome: `${j.rotulo || "?"} · ${TIPOS_TRACO.find((t) => t.valor === traco.tipo)!.label}`, cor: CORES[j.cor] });
    }
  }
  // Os bloqueios quase nunca mudam de tempo: vão para o fim.
  const bloqueio = (p: { traco: Traco }) => Number(p.traco.tipo === "bloqueio");
  return lista.sort((a, b) => bloqueio(a) - bloqueio(b));
}

/** Todas as peças da jogada numa lista só, para acertar o tempo de cada uma. */
export function TemposDaJogada({
  desenho,
  aoMudar,
  aoLimpar,
}: {
  desenho: Desenho;
  aoMudar: (id: string, mudanca: Partial<Traco>) => void;
  aoLimpar: () => void;
}) {
  const pecas = pecasComTempo(desenho);
  const mexidas = pecas.filter((p) => p.traco.atraso !== undefined || p.traco.ritmo !== undefined).length;
  return (
    <details className="rounded-xl border border-painel-linha bg-white">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl px-4 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500">
        Tempo de cada peça
        {mexidas > 0 && <span className="text-sm font-normal text-painel-suave">{mexidas} {mexidas === 1 ? "ajustada" : "ajustadas"}</span>}
      </summary>
      <div className="border-t border-painel-linha px-4 pb-4 pt-3">
        <p className="text-sm text-painel-suave">
          Sem ajuste, todos saem juntos no snap. Mude aqui e toque em Play para ver. O snap também aceita cadência.
        </p>
        {pecas.length === 0 ? (
          <p className="mt-3 text-sm">Desenhe uma rota ou o caminho da bola para acertar o tempo.</p>
        ) : (
          <ul className="mt-2 divide-y divide-painel-linha">
            {pecas.map((p) => (
              <li key={p.traco.id} className="grid gap-2 py-3 sm:grid-cols-[9rem_1fr]">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.cor }} aria-hidden="true" />
                  {p.nome}
                </p>
                <TempoDoTraco desenho={desenho} traco={p.traco} aoMudar={aoMudar} />
              </li>
            ))}
          </ul>
        )}
        {mexidas > 0 && (
          <button
            type="button"
            onClick={aoLimpar}
            className="mt-2 min-h-11 rounded-lg border border-painel-controle bg-white px-4 text-sm font-medium hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
          >
            Voltar tudo ao automático
          </button>
        )}
      </div>
    </details>
  );
}
