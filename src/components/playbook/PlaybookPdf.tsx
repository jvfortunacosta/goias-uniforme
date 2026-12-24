"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CampoJogada } from "@/components/playbook/CampoJogada";
import { AbasFiltro, botaoPrimario, botaoSecundario, CampoBusca, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { MODALIDADES, rotuloUnidade, UNIDADES, type Modalidade, type Unidade } from "@/lib/playbook";
import {
  montarFolhas,
  POR_FOLHA,
  tamanhoDaFolha,
  type Folha,
  type JogadaDaFolha,
  type Medir,
  type OpcoesFolha,
  type Orientacao,
} from "@/lib/playbookFolhas";
import { montarPdf, type ImagemPdf, type ItemPdf } from "@/lib/playbookPdf";
import { baixarArquivo, nomeDoArquivo } from "@/lib/playbookImagem";

export type JogadaParaPdf = JogadaDaFolha & { pronta: boolean };

const FONTE = "Helvetica, Arial, sans-serif";
/** Pontos por polegada das imagens: nítido no papel e ainda leve no WhatsApp. */
const NITIDEZ = 300;

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function criarMedidor(): Medir {
  const ctx = document.createElement("canvas").getContext("2d")!;
  return (texto, tamanho, negrito) => {
    // Mede grande e reduz: em letra miúda o navegador arredonda.
    ctx.font = `${negrito ? "bold " : ""}100px ${FONTE}`;
    return (ctx.measureText(texto).width * tamanho) / 100;
  };
}

async function campoEmJpeg(svg: SVGSVGElement, larguraPt: number, alturaPt: number): Promise<ImagemPdf> {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  const largura = Math.max(1, Math.round((larguraPt / 72) * NITIDEZ));
  const altura = Math.max(1, Math.round((alturaPt / 72) * NITIDEZ));
  copia.removeAttribute("x");
  copia.removeAttribute("y");
  copia.setAttribute("width", String(largura));
  copia.setAttribute("height", String(altura));
  const imagem = new Image();
  imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`;
  await imagem.decode();
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Sem canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  ctx.drawImage(imagem, 0, 0, largura, altura);
  const blob = await new Promise<Blob>((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Falha na imagem"))), "image/jpeg", 0.92)
  );
  return { bytes: new Uint8Array(await blob.arrayBuffer()), largura, altura };
}

function FolhaSvg({ folha, orientacao, numero, guardar }: { folha: Folha; orientacao: Orientacao; numero: number; guardar: (chave: string, el: SVGSVGElement | null) => void }) {
  const { largura, altura } = tamanhoDaFolha(orientacao);
  return (
    <svg
      viewBox={`0 0 ${largura} ${altura}`}
      role="img"
      aria-label={`Folha ${numero}`}
      className="block w-full rounded border border-painel-controle bg-white shadow-sm"
    >
      {folha.map((e, i) =>
        e.tipo === "texto" ? (
          <text key={i} x={e.x} y={e.y} fontSize={e.tamanho} fontWeight={e.negrito ? 700 : 400} fill={e.cor} fontFamily={FONTE}>
            {e.texto}
          </text>
        ) : e.tipo === "caixa" ? (
          <rect key={i} x={e.x} y={e.y} width={e.largura} height={e.altura} fill={e.fundo ?? "none"} stroke={e.borda} strokeWidth={0.6} />
        ) : (
          <CampoJogada
            key={i}
            ref={(el) => guardar(e.jogada.id, el)}
            modalidade={e.jogada.modalidade}
            desenho={e.jogada.desenho}
            recorte={e.recorte}
            reforco={e.reforco}
            titulo={e.jogada.nome}
            x={e.x}
            y={e.y}
            width={e.largura}
            height={e.altura}
          />
        )
      )}
    </svg>
  );
}

export function PlaybookPdf({
  jogadas,
  modalidadeInicial,
  tituloInicial,
  atleta,
}: {
  jogadas: JogadaParaPdf[];
  modalidadeInicial: Modalidade;
  tituloInicial: string;
  /** Nome de quem vai imprimir, na área do atleta. Sai no pé de cada folha. */
  atleta?: string;
}) {
  const [modalidade, setModalidade] = useState(modalidadeInicial);
  const [unidade, setUnidade] = useState<Unidade | "todas">("todas");
  const [busca, setBusca] = useState("");
  const [escolhidas, setEscolhidas] = useState<string[]>(() =>
    jogadas.filter((j) => j.modalidade === modalidadeInicial && j.pronta).map((j) => j.id)
  );
  const [opcoes, setOpcoes] = useState<OpcoesFolha>({
    titulo: tituloInicial,
    porFolha: 6,
    orientacao: "retrato",
    numerar: true,
    mostrarFormacao: true,
    mostrarSituacoes: true,
    mostrarDetalhes: true,
    aproximar: true,
    rodape: atleta ? `Cópia de ${atleta}` : undefined,
  });
  const [medir, setMedir] = useState<Medir | null>(null);
  const [gerando, setGerando] = useState(false);
  const [compartilhavel, setCompartilhavel] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const campos = useRef(new Map<string, SVGSVGElement>());

  // Só dá para medir texto no navegador, depois que a tela abriu.
  useEffect(() => {
    setMedir(() => criarMedidor());
    const teste = new File([new Blob([""])], "teste.pdf", { type: "application/pdf" });
    setCompartilhavel(Boolean(navigator.canShare?.({ files: [teste] })));
  }, []);

  const porId = useMemo(() => new Map(jogadas.map((j) => [j.id, j])), [jogadas]);
  const selecionadas = useMemo(() => escolhidas.map((id) => porId.get(id)!).filter(Boolean), [escolhidas, porId]);
  const folhas = useMemo(
    () => (medir && selecionadas.length ? montarFolhas(selecionadas, opcoes, medir) : []),
    [medir, selecionadas, opcoes]
  );
  const termo = semAcento(busca.trim());
  const visiveis = jogadas.filter(
    (j) =>
      j.modalidade === modalidade &&
      (unidade === "todas" || j.unidade === unidade) &&
      (!termo || semAcento([j.nome, j.formacao, ...j.situacoes].join(" ")).includes(termo))
  );
  const mudar = (m: Partial<OpcoesFolha>) => setOpcoes((o) => ({ ...o, ...m }));

  function mover(i: number, passo: number) {
    setEscolhidas((e) => {
      const nova = [...e];
      const [id] = nova.splice(i, 1);
      nova.splice(i + passo, 0, id);
      return nova;
    });
  }

  async function gerar(modo: "baixar" | "compartilhar") {
    if (gerando || folhas.length === 0) return;
    setGerando(true);
    setAviso(null);
    try {
      const paginas: ItemPdf[][] = [];
      for (const folha of folhas) {
        const itens: ItemPdf[] = [];
        for (const e of folha) {
          if (e.tipo !== "campo") {
            itens.push(e);
            continue;
          }
          const svg = campos.current.get(e.jogada.id);
          if (!svg) throw new Error("Desenho fora da tela");
          itens.push({
            tipo: "imagem",
            x: e.x,
            y: e.y,
            largura: e.largura,
            altura: e.altura,
            imagem: await campoEmJpeg(svg, e.largura, e.altura),
          });
        }
        paginas.push(itens);
      }
      const titulo = opcoes.titulo.trim() || "Playbook";
      const blob = new Blob([montarPdf(paginas, tamanhoDaFolha(opcoes.orientacao), titulo)], { type: "application/pdf" });
      const nome = nomeDoArquivo(titulo).replace(/\.png$/, ".pdf");
      if (modo === "compartilhar") {
        try {
          await navigator.share({ files: [new File([blob], nome, { type: "application/pdf" })], title: titulo });
          return;
        } catch (erro) {
          if (erro instanceof DOMException && erro.name === "AbortError") return;
        }
      }
      baixarArquivo(blob, nome);
      setAviso(atleta ? "PDF baixado. Agora é só imprimir." : "PDF baixado. Agora é só imprimir ou mandar no grupo.");
    } catch {
      setAviso("Não consegui gerar o PDF. Tente de novo com menos jogadas.");
    } finally {
      setGerando(false);
    }
  }

  const caixaDeMarcar = (campo: "numerar" | "mostrarFormacao" | "mostrarSituacoes" | "aproximar" | "mostrarDetalhes", rotulo: string, desligado = false) => (
    <label className={`flex min-h-11 items-center gap-2 text-sm ${desligado ? "text-painel-suave" : ""}`}>
      <input
        type="checkbox"
        className="h-5 w-5 accent-forest-700"
        checked={opcoes[campo] && !desligado}
        disabled={desligado}
        onChange={(e) => mudar({ [campo]: e.target.checked })}
      />
      {rotulo}
    </label>
  );
  const pequeno =
    "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:opacity-30";

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="space-y-5">
        <section className={`space-y-4 p-5 ${cartao}`} aria-labelledby="pdf-formato">
          <h2 id="pdf-formato" className={tituloSecao}>Formato</h2>
          <div>
            <label htmlFor="pdf-titulo" className="mb-1 block text-sm font-medium">Título no alto da folha</label>
            <input id="pdf-titulo" value={opcoes.titulo} maxLength={80} onChange={(e) => mudar({ titulo: e.target.value })} className={campoTexto} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pdf-por-folha" className="mb-1 block text-sm font-medium">Jogadas por folha</label>
              <select id="pdf-por-folha" value={opcoes.porFolha} onChange={(e) => mudar({ porFolha: Number(e.target.value) })} className={campoTexto}>
                {POR_FOLHA.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pdf-orientacao" className="mb-1 block text-sm font-medium">Folha A4</label>
              <select id="pdf-orientacao" value={opcoes.orientacao} onChange={(e) => mudar({ orientacao: e.target.value as Orientacao })} className={campoTexto}>
                <option value="retrato">Em pé</option>
                <option value="paisagem">Deitada</option>
              </select>
            </div>
          </div>
          <div>
            {caixaDeMarcar("numerar", "Numerar as jogadas")}
            {caixaDeMarcar("mostrarFormacao", "Mostrar a formação")}
            {caixaDeMarcar("mostrarSituacoes", "Mostrar as situações")}
            {caixaDeMarcar("aproximar", "Aproximar o desenho para ficar maior")}
            {caixaDeMarcar("mostrarDetalhes", "Explicação e funções (com 1 ou 2 por folha)", opcoes.porFolha > 2)}
          </div>
          {atleta && <p className="text-sm text-painel-suave">Seu nome sai no pé de cada folha. O playbook é só do time: não passe para fora.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => gerar("baixar")} disabled={gerando || folhas.length === 0} className={botaoPrimario}>
              {gerando ? "Gerando PDF..." : "Baixar PDF"}
            </button>
            {compartilhavel && (
              <button type="button" onClick={() => gerar("compartilhar")} disabled={gerando || folhas.length === 0} className={botaoSecundario}>
                Compartilhar
              </button>
            )}
          </div>
          <p role="status" aria-live="polite" className={aviso ? "text-sm font-semibold text-forest-700" : "sr-only"}>{aviso ?? ""}</p>
        </section>

        <section className={`overflow-hidden ${cartao}`} aria-labelledby="pdf-ordem">
          <div className="flex items-center justify-between gap-2 px-5 pt-4">
            <h2 id="pdf-ordem" className={tituloSecao}>No PDF ({selecionadas.length})</h2>
            {selecionadas.length > 0 && (
              <button type="button" onClick={() => setEscolhidas([])} className="min-h-11 px-2 text-sm font-semibold text-forest-500 hover:underline">Tirar todas</button>
            )}
          </div>
          {selecionadas.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-painel-suave">Marque as jogadas na lista abaixo.</p>
          ) : (
            <ol className="max-h-96 divide-y divide-painel-linha overflow-y-auto px-3 pb-2">
              {selecionadas.map((j, i) => (
                <li key={j.id} className="flex items-center gap-1 pl-2 text-sm">
                  <span className="w-7 shrink-0 tabular-nums text-painel-suave">{i + 1}.</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{j.nome}</span>
                  <button type="button" aria-label={`Subir ${j.nome}`} disabled={i === 0} onClick={() => mover(i, -1)} className={pequeno}>↑</button>
                  <button type="button" aria-label={`Descer ${j.nome}`} disabled={i === selecionadas.length - 1} onClick={() => mover(i, 1)} className={pequeno}>↓</button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={`overflow-hidden ${cartao}`} aria-label="Escolher jogadas">
          <AbasFiltro
            rotulo="Modalidade"
            opcoes={MODALIDADES.filter((m) => !atleta || jogadas.some((j) => j.modalidade === m.valor)).map((m) => ({ valor: m.valor, label: m.label, total: jogadas.filter((j) => j.modalidade === m.valor).length }))}
            valor={modalidade}
            aoMudar={(m) => {
              // Campos de tamanhos diferentes: cada PDF leva uma modalidade.
              setModalidade(m);
              setEscolhidas(jogadas.filter((j) => j.modalidade === m && j.pronta).map((j) => j.id));
            }}
          />
          <div className="space-y-3 p-4">
            <CampoBusca rotulo="Buscar jogada" valor={busca} aoMudar={setBusca} />
            <div className="flex gap-2">
              <select aria-label="Unidade" value={unidade} onChange={(e) => setUnidade(e.target.value as Unidade | "todas")} className={campoTexto}>
                <option value="todas">Todas as unidades</option>
                {UNIDADES.map((u) => <option key={u.valor} value={u.valor}>{u.label}</option>)}
              </select>
              <button
                type="button"
                className={botaoSecundario}
                onClick={() => setEscolhidas((e) => [...e, ...visiveis.map((j) => j.id).filter((id) => !e.includes(id))])}
              >
                Marcar estas
              </button>
            </div>
          </div>
          <ul className="max-h-96 divide-y divide-painel-linha overflow-y-auto border-t border-painel-linha">
            {visiveis.map((j) => (
              <li key={j.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 text-sm hover:bg-painel-fundo">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-forest-700"
                    checked={escolhidas.includes(j.id)}
                    onChange={(e) => setEscolhidas((l) => (e.target.checked ? [...l, j.id] : l.filter((id) => id !== j.id)))}
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{j.nome}</span>
                    <span className="block truncate text-painel-suave">
                      {[rotuloUnidade(j.unidade), j.formacao, j.pronta ? "" : "Rascunho"].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </label>
              </li>
            ))}
            {visiveis.length === 0 && <li className="px-4 py-5 text-sm text-painel-suave">Nenhuma jogada aqui.</li>}
          </ul>
        </section>
      </div>

      <section aria-labelledby="pdf-previa" className="min-w-0">
        <h2 id="pdf-previa" className={`mb-3 ${tituloSecao}`}>
          Prévia{folhas.length > 0 && ` (${folhas.length} ${folhas.length === 1 ? "folha" : "folhas"})`}
        </h2>
        {folhas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-painel-controle p-10 text-center text-sm text-painel-suave">
            {jogadas.length === 0 ? "Desenhe jogadas no playbook para montar o PDF." : "Escolha pelo menos uma jogada para ver a folha."}
          </p>
        ) : (
          <div className={`grid gap-5 ${opcoes.orientacao === "retrato" && !atleta ? "xl:grid-cols-2" : ""}`}>
            {folhas.map((folha, i) => (
              <FolhaSvg
                key={i}
                folha={folha}
                orientacao={opcoes.orientacao}
                numero={i + 1}
                guardar={(id, el) => {
                  if (el) campos.current.set(id, el);
                  else campos.current.delete(id);
                }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
