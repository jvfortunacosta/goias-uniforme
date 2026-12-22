"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { botaoPerigo, botaoPrimario, botaoSecundario, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CamposVideo, type DadosVideo } from "@/components/videoteca/CamposVideo";
import { DesenhoSobreVideo } from "@/components/videoteca/DesenhoSobreVideo";
import { VideoComCortes, type CorteNaTela } from "@/components/videoteca/VideoComCortes";
import { enviarJson } from "@/lib/enviarJson";
import { CORES_DESENHO, relogio, type DesenhoVideo } from "@/lib/videotecaSchema";

const NOMES_CORES = ["Amarelo", "Vermelho", "Branco", "Azul"];
const CORTE_VAZIO = { titulo: "", comentario: "", jogadaId: "", inicioMs: null as number | null, fimMs: null as number | null };

export function EditorVideo({
  video,
  endereco,
  jogadas,
  cortes,
}: {
  video: DadosVideo & { id: string; publicado: boolean };
  endereco: string | null;
  jogadas: { id: string; nome: string }[];
  cortes: CorteNaTela[];
}) {
  const router = useRouter();
  const ref = useRef<HTMLVideoElement>(null);
  const [dados, setDados] = useState<DadosVideo>(video);
  const [corte, setCorte] = useState(CORTE_VAZIO);
  const [desenho, setDesenho] = useState<DesenhoVideo>([]);
  const [quadroMs, setQuadroMs] = useState<number | null>(null);
  const [desenhando, setDesenhando] = useState(false);
  const [cor, setCor] = useState<(typeof CORES_DESENHO)[number]>(CORES_DESENHO[0]);
  const [seta, setSeta] = useState(true);
  const [proporcao, setProporcao] = useState(16 / 9);
  const [apagando, setApagando] = useState<"video" | CorteNaTela | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const tracando = useRef(false);
  const agoraMs = () => Math.round((ref.current?.currentTime ?? 0) * 1000);

  async function pedir(metodo: string, url: string, corpo: unknown, certo: string) {
    setOcupado(true);
    setAviso(null);
    const r = await enviarJson(metodo, url, corpo);
    setOcupado(false);
    setAviso({ erro: !r.ok, texto: r.ok ? certo : r.erro });
    if (r.ok) router.refresh();
    return r.ok;
  }
  const salvarVideo = (publicado: boolean) =>
    pedir(
      "PUT",
      `/api/admin/videoteca/${video.id}`,
      { titulo: dados.titulo, descricao: dados.descricao, modalidade: dados.modalidade, unidades: dados.unidades, publicado },
      publicado === video.publicado ? "Alterações salvas." : publicado ? "Publicado para os atletas." : "Voltou a ser rascunho."
    );

  function limparDesenho() {
    setDesenho([]);
    setQuadroMs(null);
    setDesenhando(false);
  }
  async function salvarCorte(e: React.FormEvent) {
    e.preventDefault();
    if (corte.inicioMs === null || corte.fimMs === null) {
      return setAviso({ erro: true, texto: "Marque o começo e o fim do corte no vídeo." });
    }
    const ok = await pedir(
      "POST",
      `/api/admin/videoteca/${video.id}/cortes`,
      { ...corte, jogadaId: corte.jogadaId || null, quadroMs: desenho.length ? quadroMs : null, desenho },
      "Corte salvo."
    );
    if (ok) {
      setCorte(CORTE_VAZIO);
      limparDesenho();
    }
  }

  function comecarDesenho() {
    ref.current?.pause();
    // Outro instante, outro desenho: os traços antigos não fariam sentido.
    if (quadroMs !== agoraMs()) setDesenho([]);
    setQuadroMs(agoraMs());
    setDesenhando(true);
  }
  function ponto(e: React.PointerEvent<HTMLDivElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect();
    const dentro = (n: number) => Math.min(1, Math.max(0, n));
    return [dentro((e.clientX - r.left) / r.width), dentro((e.clientY - r.top) / r.height)];
  }

  if (!endereco) {
    return (
      <div className={`p-5 ${cartao}`}>
        <p className="mb-4 text-[15px]">Este vídeo não está disponível: o envio não terminou ou o depósito não está configurado.</p>
        <button type="button" onClick={() => setApagando("video")} className={botaoPerigo}>
          Excluir
        </button>
        {confirmar()}
      </div>
    );
  }

  function confirmar() {
    const ehVideo = apagando === "video";
    return (
      <ConfirmDialog
        aberto={apagando !== null}
        titulo={ehVideo ? "Excluir o vídeo?" : "Excluir o corte?"}
        descricao={ehVideo ? "O arquivo e todos os cortes são apagados. Não dá para desfazer." : "O vídeo continua inteiro."}
        rotuloConfirmar="Excluir"
        perigo
        aoConfirmar={async () => {
          const alvo = apagando;
          const r = await enviarJson("DELETE", `/api/admin/videoteca/${video.id}${alvo && alvo !== "video" ? `/cortes/${alvo.id}` : ""}`);
          if (!r.ok) return r.erro;
          setApagando(null);
          if (alvo === "video") router.push("/admin/videoteca");
          router.refresh();
        }}
        aoFechar={() => setApagando(null)}
      />
    );
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div>
        <VideoComCortes
          endereco={endereco}
          cortes={cortes}
          videoRef={ref}
          aoMedir={setProporcao}
          acoesDoCorte={(c) => (
            <button type="button" onClick={() => setApagando(c)} className={botaoPerigo}>
              Excluir<span className="sr-only"> {c.titulo}</span>
            </button>
          )}
          sobre={
            desenhando && (
              <div
                className="absolute inset-0 cursor-crosshair touch-none"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  tracando.current = true;
                  const p = ponto(e);
                  setDesenho((d) => (d.length >= 30 ? d : [...d, { cor, seta, pontos: [p, p] }]));
                }}
                onPointerMove={(e) => {
                  if (!tracando.current) return;
                  const p = ponto(e);
                  setDesenho((d) => {
                    const ultimo = d[d.length - 1];
                    const [x, y] = ultimo.pontos[ultimo.pontos.length - 1];
                    if (ultimo.pontos.length >= 200 || Math.hypot(p[0] - x, p[1] - y) < 0.006) return d;
                    return [...d.slice(0, -1), { ...ultimo, pontos: [...ultimo.pontos, p] }];
                  });
                }}
                onPointerUp={() => {
                  tracando.current = false;
                  // Toque sem arrastar não é traço.
                  setDesenho((d) => d.filter((t) => t.pontos.length > 2));
                }}
              >
                <DesenhoSobreVideo desenho={desenho} proporcao={proporcao} />
              </div>
            )
          }
        />
      </div>

      <div className="space-y-6">
        <form onSubmit={salvarCorte} className={`space-y-4 p-5 ${cartao}`}>
          <h2 className={tituloSecao}>Novo corte</h2>
          <p className="text-sm text-painel-suave">Leve o vídeo até o ponto certo e marque.</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => setCorte((c) => ({ ...c, inicioMs: agoraMs() }))} className={botaoSecundario}>
              Começo {corte.inicioMs !== null && relogio(corte.inicioMs)}
            </button>
            <button type="button" onClick={() => setCorte((c) => ({ ...c, fimMs: agoraMs() }))} className={botaoSecundario}>
              Fim {corte.fimMs !== null && relogio(corte.fimMs)}
            </button>
          </div>
          <div className="rounded-xl border border-painel-linha p-3">
            {desenhando ? (
              <>
                <div role="group" aria-label="Cor do traço" className="mb-2 flex gap-2">
                  {CORES_DESENHO.map((c, i) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={NOMES_CORES[i]}
                      aria-pressed={cor === c}
                      onClick={() => setCor(c)}
                      style={{ background: c }}
                      className={`h-11 w-11 rounded-full border border-painel-controle ${cor === c ? "ring-2 ring-forest-500 ring-offset-2" : ""}`}
                    />
                  ))}
                </div>
                <label className="flex min-h-11 items-center gap-2.5 text-[15px]">
                  <input type="checkbox" checked={seta} onChange={(e) => setSeta(e.target.checked)} className="h-5 w-5 accent-forest-500" />
                  Com seta na ponta
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setDesenho((d) => d.slice(0, -1))} disabled={!desenho.length} className={botaoSecundario}>
                    Desfazer
                  </button>
                  <button type="button" onClick={() => (desenho.length ? setDesenhando(false) : limparDesenho())} className={botaoSecundario}>
                    Pronto
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={comecarDesenho} className={botaoSecundario}>
                  Desenhar neste quadro
                </button>
                {quadroMs !== null && (
                  <>
                    <span className="text-sm text-painel-suave">Desenho em {relogio(quadroMs)}</span>
                    <button type="button" onClick={limparDesenho} className={botaoSecundario}>
                      Limpar
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          <label className="block text-sm font-medium">
            Nome do corte
            <input required maxLength={80} value={corte.titulo} onChange={(e) => setCorte({ ...corte, titulo: e.target.value })} className={`${campoTexto} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            Comentário
            <textarea
              rows={3}
              maxLength={2000}
              value={corte.comentario}
              onChange={(e) => setCorte({ ...corte, comentario: e.target.value })}
              className={`${campoTexto} mt-1 py-2.5`}
            />
          </label>
          {jogadas.length > 0 && (
            <label className="block text-sm font-medium">
              Jogada do playbook
              <select value={corte.jogadaId} onChange={(e) => setCorte({ ...corte, jogadaId: e.target.value })} className={`${campoTexto} mt-1`}>
                <option value="">Nenhuma</option>
                {jogadas.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" disabled={ocupado} className={`${botaoPrimario} w-full`}>
            Salvar corte
          </button>
        </form>

        <p role="status" className={`text-[15px] empty:hidden ${aviso?.erro ? "text-red-700" : "text-forest-500"}`}>
          {aviso?.texto}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            salvarVideo(video.publicado);
          }}
          className={`space-y-4 p-5 ${cartao}`}
        >
          <h2 className={tituloSecao}>Sobre o vídeo</h2>
          <CamposVideo dados={dados} aoMudar={setDados} />
          <div className="flex flex-wrap gap-2.5">
            <button type="button" disabled={ocupado} onClick={() => salvarVideo(!video.publicado)} className={video.publicado ? botaoSecundario : botaoPrimario}>
              {video.publicado ? "Tirar do ar" : "Publicar para os atletas"}
            </button>
            <button type="submit" disabled={ocupado} className={botaoSecundario}>
              Salvar
            </button>
            <button type="button" onClick={() => setApagando("video")} className={botaoPerigo}>
              Excluir
            </button>
          </div>
        </form>
      </div>
      {confirmar()}
    </div>
  );
}
