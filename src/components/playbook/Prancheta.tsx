"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TempoDoTraco, TemposDaJogada } from "@/components/playbook/TemposDaJogada";
import { CampoJogada, type Selecao } from "@/components/playbook/CampoJogada";
import { botaoSecundario, campoTexto } from "@/components/AdminUi";
import { Icone } from "@/components/Icone";
import {
  alturaDoCampo,
  arredondar,
  bolaParada,
  CAMPOS,
  caminhosDaBola,
  CORES,
  espelharDesenho,
  LIMITES,
  NOMES_CORES,
  novoId,
  RAIO_JOGADOR,
  TIPOS_TRACO,
  type Cor,
  type Desenho,
  type Jogador,
  type Lado,
  type Modalidade,
  type Nota,
  type Ponto,
  type TipoTraco,
  type Traco,
} from "@/lib/playbook";
import { bolaNoTempo, desenhoNoTempo, faseEm, montarRoteiro, type Fase } from "@/lib/playbookAnimacao";
import { aplicarFormacao, FORMACOES, modeloPorChave } from "@/lib/playbookFormacoes";
import { comprimento, distancia, distanciaALinha, prenderNaGrade, simplificarAte } from "@/lib/playbookGeometria";
import { baixarArquivo, gerarImagem, nomeDoArquivo, podeCompartilharArquivo } from "@/lib/playbookImagem";
import { caixaDaNota, pontaDaNota } from "@/lib/playbookNotas";

type Ferramenta = "mover" | TipoTraco | "nota";

type Arrasto =
  | { tipo: "jogador"; pointerId: number; id: string; inicio: Ponto; original: Desenho; moveu: boolean }
  | {
      tipo: "traco";
      pointerId: number;
      base: Omit<Traco, "pontos">;
      pontos: Ponto[];
      sobreJogador: string | null;
    }
  | { tipo: "grade"; pointerId: number; rota: RotaNaGrade; comecou: boolean; moveu: boolean; apertou: Ponto }
  | {
      tipo: "nota";
      pointerId: number;
      id: string;
      /** "nova" é o balão que está nascendo: ainda não entrou no Desfazer. */
      parte: "caixa" | "ponta" | "nova";
      inicio: Ponto;
      original: Desenho;
      moveu: boolean;
      /** Jogador onde o balão novo começou: a ponta aponta para ele. */
      sobre: string | null;
    };

type ArrastoNota = Extract<Arrasto, { tipo: "nota" }>;

/** Traço que está sendo montado ponto a ponto, com a grade ligada. */
type RotaNaGrade = { base: Omit<Traco, "pontos">; inicio: Ponto };

const CHAVE_GRADE = "prancheta-grade";

const DICAS: Record<Ferramenta, string> = {
  mover: "Arraste os jogadores. Toque num jogador ou num traço para editar.",
  rota: "Desenhe a rota com o dedo, começando em cima do jogador. Ela anda junto quando ele for arrastado.",
  opcao: "Linha tracejada, para rota de leitura ou opção. Comece em cima do jogador ou no fim da rota. No Play ela fica parada: o jogador faz só a rota.",
  bloqueio: "Desenhe até o ponto do bloqueio. O traço termina num T.",
  motion: "Desenhe o motion antes do snap. Para a rota depois dele, comece no fim do zigue-zague.",
  zona: "Desenhe do defensor até a área que ele cobre.",
  bola: "Desenhe o caminho da bola. O primeiro é o snap, saindo do center; os outros são os passes. O número mostra a ordem.",
  nota: "Toque no campo para pôr um balão de texto. Para ele apontar para alguém, arraste de quem ele aponta até onde fica o texto.",
};

const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";

const NOMES_FASES: Record<Fase, string> = {
  antes: "Posição inicial",
  motion: "Motion",
  cadencia: "Cadência",
  snap: "Snap",
  jogada: "Jogada",
  fim: "Fim",
};

function IconePlay({ pausar = false }: { pausar?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      {pausar ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /> : <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />}
    </svg>
  );
}

function IconeFerramenta({ ferramenta }: { ferramenta: Ferramenta }) {
  const comum = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  let desenho: React.ReactNode;
  switch (ferramenta) {
    case "nota":
      desenho = <path {...comum} d="M4 5h16v10h-9l-4.5 4v-4H4z" />;
      break;
    case "mover":
      desenho = <path {...comum} d="M12 3v18M3 12h18M12 3l-3 3m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3" />;
      break;
    case "rota":
      desenho = (
        <>
          <path {...comum} d="M5 20V9h11" />
          <path d="M20 9l-5-3.5v7z" fill="currentColor" />
        </>
      );
      break;
    case "opcao":
      desenho = (
        <>
          <path {...comum} d="M5 20V9h11" strokeDasharray="3 3" />
          <path d="M20 9l-5-3.5v7z" fill="currentColor" />
        </>
      );
      break;
    case "bloqueio":
      desenho = <path {...comum} d="M5 20 15 8M11 4.5l7.6 6.4" />;
      break;
    case "motion":
      desenho = (
        <>
          <path {...comum} d="M3 15l2.5-4 2.5 4 2.5-4 2.5 4 2.5-4h1.5" />
          <path d="M21 11l-4.5-3v6z" fill="currentColor" />
        </>
      );
      break;
    case "zona":
      desenho = (
        <>
          <path {...comum} d="M5 20l6-7" strokeDasharray="3 3" />
          <ellipse {...comum} cx="15" cy="9" rx="6" ry="4" />
        </>
      );
      break;
    case "bola":
      desenho = (
        <g transform="rotate(-35 12 12)">
          <ellipse {...comum} cx="12" cy="12" rx="9" ry="5.5" />
          <path {...comum} strokeWidth={1.6} d="M8.5 12h7M10 10.3v3.4M12 10.3v3.4M14 10.3v3.4" />
        </g>
      );
      break;
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      {desenho}
    </svg>
  );
}

function Cores({ valor, aoMudar, nome }: { valor: Cor; aoMudar: (c: Cor) => void; nome: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Cor</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(CORES) as Cor[]).map((c) => (
          <label key={c} className="relative cursor-pointer">
            <input
              type="radio"
              name={nome}
              value={c}
              checked={valor === c}
              onChange={() => aoMudar(c)}
              className="peer sr-only"
            />
            <span
              className="block h-11 w-11 rounded-full border-4 border-white ring-2 ring-transparent peer-checked:ring-painel-tinta peer-focus-visible:ring-forest-500"
              style={{ background: CORES[c] }}
            />
            <span className="sr-only">{NOMES_CORES[c]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Prancheta({
  modalidade,
  inicial,
  aoMudar,
  nomeJogada,
  subtitulo,
}: {
  modalidade: Modalidade;
  inicial: Desenho;
  aoMudar: (desenho: Desenho) => void;
  /** Nome que vai no topo da imagem. */
  nomeJogada: string;
  subtitulo: string;
}) {
  const campo = CAMPOS[modalidade];
  const [desenho, setDesenho] = useState<Desenho>(inicial);
  const desenhoRef = useRef(inicial);
  const passado = useRef<Desenho[]>([]);
  const futuro = useRef<Desenho[]>([]);
  const [, setVersao] = useState(0);
  const [ferramenta, setFerramenta] = useState<Ferramenta>("mover");
  const [curva, setCurva] = useState(false);
  const [selecao, setSelecao] = useState<Selecao>(null);
  const [rascunho, setRascunho] = useState<Traco | null>(null);
  const [grade, setGrade] = useState(false);
  // Antes do primeiro caminho da bola, a escolha fica guardada aqui.
  const [paradaNova, setParadaNova] = useState(false);
  const [rota, setRota] = useState<RotaNaGrade | null>(null);
  const [mira, setMira] = useState<Ponto | null>(null);
  const [telaCheia, setTelaCheia] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [compartilhavel, setCompartilhavel] = useState(false);
  // Animação: o segundo atual e se está tocando. null = editando.
  const [anim, setAnim] = useState<{ t: number; tocando: boolean } | null>(null);
  const [lento, setLento] = useState(false);
  const tempoRef = useRef(0);
  const taxaRef = useRef(1);
  const arrasto = useRef<Arrasto | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const funcaoRef = useRef<HTMLTextAreaElement>(null);
  const notaRef = useRef<HTMLTextAreaElement>(null);
  const rotuloRef = useRef<HTMLInputElement>(null);

  useEffect(() => setCompartilhavel(podeCompartilharArquivo()), []);

  // A escolha da grade fica guardada neste aparelho.
  useEffect(() => {
    try {
      setGrade(localStorage.getItem(CHAVE_GRADE) === "1");
    } catch {
      // Sem armazenamento, a grade só começa desligada.
    }
  }, []);

  function alternarGrade() {
    const nova = !grade;
    encerrarRota();
    setGrade(nova);
    if (nova && ferramenta === "mover") setFerramenta("rota");
    try {
      localStorage.setItem(CHAVE_GRADE, nova ? "1" : "0");
    } catch {
      // Vale só até sair da página.
    }
  }

  function encerrarRota() {
    setRota(null);
    setMira(null);
  }

  /** Pontos já marcados do traço da grade. */
  function pontosDaRota(r: RotaNaGrade): Ponto[] {
    return desenhoRef.current.tracos.find((t) => t.id === r.base.id)?.pontos ?? [r.inicio];
  }

  function concluirRota() {
    if (rota && pontosDaRota(rota).length > 1) setSelecao({ tipo: "traco", id: rota.base.id });
    encerrarRota();
  }

  /** Cada ponto entra na jogada na hora, e também no Desfazer. */
  function marcarPonto(r: RotaNaGrade, ponto: Ponto) {
    const pontos = pontosDaRota(r);
    if (distancia(pontos[pontos.length - 1], ponto) < 0.05) {
      // Tocou de novo no último ponto: terminou.
      if (pontos.length > 1) setSelecao({ tipo: "traco", id: r.base.id });
      else if (r.base.jogadorId) setSelecao({ tipo: "jogador", id: r.base.jogadorId });
      encerrarRota();
      return;
    }
    const traco: Traco = { ...r.base, pontos: [...pontos, ponto] };
    const d = desenhoRef.current;
    const existe = d.tracos.some((t) => t.id === traco.id);
    aplicar({ ...d, tracos: existe ? d.tracos.map((t) => (t.id === traco.id ? traco : t)) : [...d.tracos, traco] }, d, true);
    if (traco.pontos.length >= LIMITES.pontos) {
      setAviso(`Chegou ao limite de ${LIMITES.pontos} pontos neste traço.`);
      setSelecao({ tipo: "traco", id: traco.id });
      encerrarRota();
    }
  }

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (!telaCheia) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") setTelaCheia(false);
    }
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.body.style.overflow = antes;
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [telaCheia]);

  const roteiro = useMemo(() => montarRoteiro(desenho), [desenho]);
  const tocando = anim?.tocando ?? false;
  const duracao = roteiro.total;

  useEffect(() => {
    taxaRef.current = lento ? 0.5 : 1;
  }, [lento]);

  useEffect(() => {
    if (!tocando) return;
    let quadro = 0;
    let ultimo = performance.now();
    const passo = (agora: number) => {
      const t = Math.min(tempoRef.current + ((agora - ultimo) / 1000) * taxaRef.current, duracao);
      ultimo = agora;
      tempoRef.current = t;
      setAnim({ t, tocando: t < duracao });
      if (t < duracao) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando, duracao]);

  function tocar() {
    if (roteiro.percursos.length === 0 && roteiro.voos.length === 0) {
      setAviso("Desenhe uma rota saindo de um jogador, ou o caminho da bola, para ver a jogada andar.");
      return;
    }
    if (!anim || tempoRef.current >= roteiro.total) tempoRef.current = 0;
    setSelecao(null);
    encerrarRota();
    setAnim({ t: tempoRef.current, tocando: true });
  }

  function pausar() {
    setAnim({ t: tempoRef.current, tocando: false });
  }

  function pararAnimacao() {
    tempoRef.current = 0;
    setAnim(null);
  }

  function irPara(t: number) {
    tempoRef.current = t;
    setAnim({ t, tocando: false });
  }

  /** Troca o desenho. Com `anterior`, a mudança entra no Desfazer. */
  function aplicar(novo: Desenho, anterior: Desenho | null, manterRota = false) {
    pararAnimacao();
    if (!manterRota) encerrarRota();
    if (anterior) {
      passado.current = [...passado.current.slice(-59), anterior];
      futuro.current = [];
      setVersao((v) => v + 1);
    }
    desenhoRef.current = novo;
    setDesenho(novo);
    aoMudar(novo);
  }
  const salvarPasso = (novo: Desenho) => aplicar(novo, desenhoRef.current);

  function selecaoAindaExiste(d: Desenho, s: Selecao): Selecao {
    if (!s) return null;
    const lista = s.tipo === "jogador" ? d.jogadores : s.tipo === "nota" ? (d.notas ?? []) : d.tracos;
    return lista.some((x) => x.id === s.id) ? s : null;
  }

  function desfazer() {
    const anterior = passado.current.pop();
    if (!anterior) return;
    futuro.current.push(desenhoRef.current);
    setVersao((v) => v + 1);
    aplicar(anterior, null, anterior.tracos.some((t) => t.id === rota?.base.id));
    setSelecao((s) => selecaoAindaExiste(anterior, s));
  }

  function refazer() {
    const proximo = futuro.current.pop();
    if (!proximo) return;
    passado.current.push(desenhoRef.current);
    setVersao((v) => v + 1);
    aplicar(proximo, null, proximo.tracos.some((t) => t.id === rota?.base.id));
    setSelecao((s) => selecaoAindaExiste(proximo, s));
  }

  // --- Coordenadas e toque ---------------------------------------------------

  /** Ponto do campo (jardas, y para a frente) e quantas jardas cabem num dedo. */
  function lerPonto(e: { clientX: number; clientY: number }): { p: Ponto; dedo: number } | null {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const x = Math.min(Math.max(local.x, 0), campo.largura);
    const y = Math.min(Math.max(campo.frente - local.y, -campo.atras), campo.frente);
    return { p: [x, y], dedo: 22 / m.a };
  }

  function jogadorEm(p: Ponto, dedo: number): Jogador | undefined {
    let melhor: Jogador | undefined;
    let menor = Math.max(RAIO_JOGADOR + 0.3, dedo);
    for (const j of desenhoRef.current.jogadores) {
      const d = distancia(p, [j.x, j.y]);
      if (d <= menor) {
        menor = d;
        melhor = j;
      }
    }
    return melhor;
  }

  function tracoEm(p: Ponto, dedo: number): Traco | undefined {
    let melhor: Traco | undefined;
    let menor = Math.max(0.8, dedo * 0.7);
    for (const t of desenhoRef.current.tracos) {
      const d = distanciaALinha(p, t.pontos);
      if (d <= menor) {
        menor = d;
        melhor = t;
      }
    }
    return melhor;
  }

  /**
   * Balão no ponto. A bolinha da ponta só pega no balão selecionado: assim
   * ela não rouba o toque do jogador para quem aponta.
   */
  function notaEm(p: Ponto, dedo: number): { nota: Nota; parte: "caixa" | "ponta" } | undefined {
    const notas = desenhoRef.current.notas ?? [];
    const selecionada = selecao?.tipo === "nota" ? notas.find((n) => n.id === selecao.id) : undefined;
    if (selecionada?.ponta && pontaDaNota(selecionada) && distancia(p, selecionada.ponta) <= Math.max(0.8, dedo * 0.8)) {
      return { nota: selecionada, parte: "ponta" };
    }
    // De trás para a frente: o último balão desenhado fica por cima.
    for (let i = notas.length - 1; i >= 0; i--) {
      const n = notas[i];
      if (n.texto.trim() === "" && n.id !== selecionada?.id) continue;
      const c = caixaDaNota(n);
      if (p[0] >= c.esquerda - 0.2 && p[0] <= c.direita + 0.2 && p[1] >= c.baixo - 0.2 && p[1] <= c.cima + 0.2) {
        return { nota: n, parte: "caixa" };
      }
    }
    return undefined;
  }

  const prenderNoCampo = ([x, y]: Ponto): Ponto => [
    arredondar(Math.min(Math.max(x, 0), campo.largura)),
    arredondar(Math.min(Math.max(y, -campo.atras), campo.frente)),
  ];

  /** O balão inteiro fica dentro do campo, também depois de o texto crescer. */
  function encaixarNota(n: Nota): Nota {
    const c = caixaDaNota(n);
    const x = Math.min(Math.max(n.x, c.largura / 2), campo.largura - c.largura / 2);
    const y = Math.min(Math.max(n.y, -campo.atras + c.altura / 2), campo.frente - c.altura / 2);
    return { ...n, x: arredondar(x), y: arredondar(y) };
  }

  /** Ponta na borda do jogador, virada para o balão, sem cobrir a letra dele. */
  function pontaNoJogador(j: Jogador, caixa: Ponto): Ponto {
    const dx = caixa[0] - j.x;
    const dy = caixa[1] - j.y;
    const d = Math.hypot(dx, dy) || 1;
    const r = RAIO_JOGADOR + 0.2;
    return prenderNoCampo([j.x + (dx / d) * r, j.y + (dy / d) * r]);
  }

  /** Balão que está nascendo, com a caixa no ponto dado. */
  function colocarNovaNota(a: ArrastoNota, caixa: Ponto, comPonta: boolean): Desenho {
    const j = a.sobre ? a.original.jogadores.find((x) => x.id === a.sobre) : undefined;
    let nota = encaixarNota({ id: a.id, texto: "", x: caixa[0], y: caixa[1], ponta: null });
    if (comPonta) nota = { ...nota, ponta: j ? pontaNoJogador(j, [nota.x, nota.y]) : prenderNoCampo(a.inicio) };
    return { ...a.original, notas: [...(a.original.notas ?? []), nota] };
  }

  function moverNota(original: Desenho, id: string, parte: "caixa" | "ponta", delta: Ponto): Desenho {
    return {
      ...original,
      notas: (original.notas ?? []).map((n) => {
        if (n.id !== id) return n;
        if (parte === "ponta" && n.ponta) return { ...n, ponta: prenderNoCampo([n.ponta[0] + delta[0], n.ponta[1] + delta[1]]) };
        return encaixarNota({ ...n, x: n.x + delta[0], y: n.y + delta[1] });
      }),
    };
  }

  /**
   * Traço cujo fim está mais perto do ponto: o próximo traço pode continuar
   * dele. A bola só continua de outro caminho da bola, e rota nenhuma sai dele.
   */
  function pontaEm(p: Ponto, dedo: number, daBola: boolean): Traco | undefined {
    let melhor: Traco | undefined;
    let menor = Math.max(1.2, dedo);
    for (const t of desenhoRef.current.tracos) {
      if ((t.tipo === "bola") !== daBola) continue;
      const d = distancia(p, t.pontos[t.pontos.length - 1]);
      if (d <= menor) {
        menor = d;
        melhor = t;
      }
    }
    return melhor;
  }

  function aoApertar(e: React.PointerEvent<SVGSVGElement>) {
    if (anim || arrasto.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const lido = lerPonto(e);
    if (!lido) return;
    const { p, dedo } = lido;
    e.preventDefault();
    svgRef.current?.focus({ preventScroll: true });

    // Os balões ficam por cima de tudo: tocar num deles pega o balão.
    if (ferramenta === "mover" || ferramenta === "nota") {
      const achada = notaEm(p, dedo);
      if (achada) {
        svgRef.current?.setPointerCapture(e.pointerId);
        arrasto.current = {
          tipo: "nota",
          pointerId: e.pointerId,
          id: achada.nota.id,
          parte: achada.parte,
          inicio: p,
          original: desenhoRef.current,
          moveu: false,
          sobre: null,
        };
        setSelecao({ tipo: "nota", id: achada.nota.id });
        return;
      }
    }

    if (ferramenta === "nota") {
      const d = desenhoRef.current;
      if ((d.notas?.length ?? 0) >= LIMITES.notas) {
        setAviso(`Chegou ao limite de ${LIMITES.notas} balões nesta jogada.`);
        return;
      }
      svgRef.current?.setPointerCapture(e.pointerId);
      const a: ArrastoNota = {
        tipo: "nota",
        pointerId: e.pointerId,
        id: novoId(),
        parte: "nova",
        inicio: p,
        original: d,
        moveu: false,
        sobre: jogadorEm(p, dedo)?.id ?? null,
      };
      arrasto.current = a;
      const comNova = colocarNovaNota(a, p, false);
      desenhoRef.current = comNova;
      setDesenho(comNova);
      setSelecao({ tipo: "nota", id: a.id });
      return;
    }

    if (ferramenta === "mover") {
      const j = jogadorEm(p, dedo);
      if (j) {
        svgRef.current?.setPointerCapture(e.pointerId);
        arrasto.current = { tipo: "jogador", pointerId: e.pointerId, id: j.id, inicio: p, original: desenhoRef.current, moveu: false };
        setSelecao({ tipo: "jogador", id: j.id });
        return;
      }
      const t = tracoEm(p, dedo);
      setSelecao(t ? { tipo: "traco", id: t.id } : null);
      return;
    }

    if (grade && rota) {
      // Tocar em cima de alguém do mesmo lado começa a rota dessa pessoa. No
      // motion não, porque ele passa por cima dos companheiros.
      const dono = desenhoRef.current.jogadores.find((x) => x.id === rota.base.jogadorId);
      const alvo = jogadorEm(p, 0);
      // Na bola também não: o passe termina justamente em cima do recebedor.
      const trocou =
        ferramenta !== "motion" &&
        ferramenta !== "bola" &&
        dono &&
        alvo &&
        alvo.id !== dono.id &&
        alvo.lado === dono.lado &&
        pontosDaRota(rota).length > 1;
      if (!trocou) {
        svgRef.current?.setPointerCapture(e.pointerId);
        arrasto.current = { tipo: "grade", pointerId: e.pointerId, rota, comecou: false, moveu: true, apertou: p };
        setMira(prenderNaGrade(p, rota.inicio, campo));
        return;
      }
      encerrarRota();
    }

    if (desenhoRef.current.tracos.length >= LIMITES.tracos) {
      setAviso(`Chegou ao limite de ${LIMITES.tracos} traços nesta jogada.`);
      return;
    }
    // Começa no que estiver mais perto do dedo: um jogador ou o fim de outro
    // traço (a rota depois do motion, por exemplo).
    const daBola = ferramenta === "bola";
    const perto = jogadorEm(p, dedo);
    const ponta = pontaEm(p, dedo, daBola);
    const distJogador = perto ? distancia(p, [perto.x, perto.y]) : Infinity;
    const distPonta = ponta ? distancia(p, ponta.pontos[ponta.pontos.length - 1]) : Infinity;
    const j = distJogador <= distPonta ? perto : undefined;
    let inicio: Ponto = p;
    let jogadorId: string | null = null;
    let cor: Cor = "preto";
    if (j) {
      inicio = [j.x, j.y];
      jogadorId = j.id;
      cor = j.cor;
    } else if (ponta) {
      inicio = ponta.pontos[ponta.pontos.length - 1];
      // O passe que sai de onde a bola chegou não é de quem deu o snap.
      jogadorId = daBola ? null : ponta.jogadorId;
      cor = ponta.cor;
    }
    svgRef.current?.setPointerCapture(e.pointerId);
    const temBola = caminhosDaBola(desenhoRef.current).length > 0;
    const parada = daBola && (temBola ? bolaParada(desenhoRef.current) : paradaNova);
    const base = { id: novoId(), jogadorId, tipo: ferramenta, cor: daBola ? "preto" : cor, curva, ...(parada ? { parada } : {}) };
    if (grade) {
      const comeco: Ponto = j || ponta ? inicio : [Math.round(p[0]), Math.round(p[1]) || 0];
      const nova: RotaNaGrade = { base, inicio: comeco };
      arrasto.current = { tipo: "grade", pointerId: e.pointerId, rota: nova, comecou: true, moveu: false, apertou: p };
      setSelecao(null);
      setRota(nova);
      setMira(comeco);
      return;
    }
    arrasto.current = { tipo: "traco", pointerId: e.pointerId, base, pontos: [inicio], sobreJogador: j?.id ?? null };
    setRascunho({ ...base, pontos: [inicio, inicio] });
  }

  function moverJogador(original: Desenho, id: string, delta: Ponto): Desenho {
    const j = original.jogadores.find((x) => x.id === id);
    if (!j) return original;
    const margem = 0.5;
    const nx = Math.min(Math.max(j.x + delta[0], margem), campo.largura - margem);
    const ny = Math.min(Math.max(j.y + delta[1], -campo.atras + margem), campo.frente - margem);
    const dx = nx - j.x;
    const dy = ny - j.y;
    const mover = ([px, py]: Ponto): Ponto => [
      arredondar(Math.min(Math.max(px + dx, -5), 60)),
      arredondar(Math.min(Math.max(py + dy, -20), 30)),
    ];
    // O caminho da bola liga dois jogadores: só a ponta que encosta em quem
    // foi arrastado, ou no fim de uma rota dele, vai junto. A outra continua
    // no outro jogador.
    const ancoras: Ponto[] = [
      [j.x, j.y],
      ...original.tracos
        .filter((t) => t.jogadorId === id && t.tipo !== "bola")
        .map((t) => t.pontos[t.pontos.length - 1]),
    ];
    const encosta = ([px, py]: Ponto) => ancoras.some(([ax, ay]) => Math.hypot(px - ax, py - ay) <= RAIO_JOGADOR + 0.6);
    return {
      ...original,
      jogadores: original.jogadores.map((x) => (x.id === id ? { ...x, x: arredondar(nx), y: arredondar(ny) } : x)),
      tracos: original.tracos.map((t) => {
        if (t.tipo === "bola") {
          const ultimo = t.pontos.length - 1;
          return { ...t, pontos: t.pontos.map((p, i) => ((i === 0 || i === ultimo) && encosta(p) ? mover(p) : p)) };
        }
        return t.jogadorId === id ? { ...t, pontos: t.pontos.map(mover) } : t;
      }),
    };
  }

  function aoMover(e: React.PointerEvent<SVGSVGElement>) {
    const a = arrasto.current;
    if (!a && rota && !anim) {
      // Mouse solto: a mira acompanha e mostra onde o próximo ponto vai cair.
      const solto = lerPonto(e);
      if (solto) setMira(prenderNaGrade(solto.p, rota.inicio, campo));
      return;
    }
    if (!a || a.pointerId !== e.pointerId) return;
    const lido = lerPonto(e);
    if (!lido) return;
    const { p } = lido;
    if (a.tipo === "grade") {
      if (distancia(a.apertou, p) >= 0.9) a.moveu = true;
      if (a.moveu) setMira(prenderNaGrade(p, a.rota.inicio, campo));
      return;
    }
    if (a.tipo === "nota") {
      const delta: Ponto = [p[0] - a.inicio[0], p[1] - a.inicio[1]];
      // O balão novo só ganha ponta quando o dedo anda de verdade.
      if (!a.moveu && Math.hypot(delta[0], delta[1]) < (a.parte === "nova" ? 0.9 : 0.2)) return;
      a.moveu = true;
      const novo = a.parte === "nova" ? colocarNovaNota(a, p, true) : moverNota(a.original, a.id, a.parte, delta);
      desenhoRef.current = novo;
      setDesenho(novo);
      return;
    }
    if (a.tipo === "jogador") {
      const delta: Ponto = [p[0] - a.inicio[0], p[1] - a.inicio[1]];
      if (!a.moveu && Math.hypot(delta[0], delta[1]) < 0.2) return;
      a.moveu = true;
      const novo = moverJogador(a.original, a.id, delta);
      desenhoRef.current = novo;
      setDesenho(novo);
      return;
    }
    if (distancia(a.pontos[a.pontos.length - 1], p) < 0.2) return;
    a.pontos.push(p);
    setRascunho({ ...a.base, pontos: a.pontos.slice() });
  }

  function aoSoltar(e: React.PointerEvent<SVGSVGElement>, cancelado = false) {
    const a = arrasto.current;
    if (!a || a.pointerId !== e.pointerId) return;
    arrasto.current = null;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);

    if (a.tipo === "jogador") {
      if (a.moveu) aplicar(desenhoRef.current, a.original);
      return;
    }

    if (a.tipo === "nota") {
      if (a.parte !== "nova") {
        if (a.moveu) aplicar(desenhoRef.current, a.original);
        return;
      }
      if (cancelado) {
        aplicar(a.original, null);
        setSelecao(null);
        return;
      }
      let novo = desenhoRef.current;
      if (!a.moveu) {
        // Um toque: em cima de um jogador, o balão vai para cima dele e aponta
        // para ele; no campo vazio, fica ali mesmo, sem ponta.
        const j = a.sobre ? a.original.jogadores.find((x) => x.id === a.sobre) : undefined;
        novo = j ? colocarNovaNota(a, [j.x, j.y + 3.2], true) : colocarNovaNota(a, a.inicio, false);
      }
      aplicar(novo, a.original);
      setSelecao({ tipo: "nota", id: a.id });
      setTimeout(() => notaRef.current?.focus(), 0);
      return;
    }

    if (a.tipo === "grade") {
      if (cancelado) {
        if (a.comecou) encerrarRota();
        return;
      }
      const fim = lerPonto(e);
      // Só um toque no jogador começa a rota; arrastar já marca o primeiro ponto.
      if (fim && a.moveu) marcarPonto(a.rota, prenderNaGrade(fim.p, a.rota.inicio, campo));
      return;
    }

    setRascunho(null);
    if (cancelado) return;
    const lido = lerPonto(e);
    if (lido && distancia(a.pontos[a.pontos.length - 1], lido.p) > 0.05) a.pontos.push(lido.p);
    if (comprimento(a.pontos) < 0.9) {
      // Foi um toque, não um traço: seleciona o que estiver ali.
      if (a.sobreJogador) setSelecao({ tipo: "jogador", id: a.sobreJogador });
      else if (lido) {
        const t = tracoEm(lido.p, lido.dedo);
        setSelecao(t ? { tipo: "traco", id: t.id } : null);
      }
      return;
    }
    const pontos = simplificarAte(a.pontos, a.base.curva ? 0.22 : 0.45, LIMITES.pontos).map(
      ([x, y]): Ponto => [arredondar(x), arredondar(y)]
    );
    if (pontos.length < 2) return;
    const traco: Traco = { ...a.base, pontos };
    salvarPasso({ ...desenhoRef.current, tracos: [...desenhoRef.current.tracos, traco] });
    setSelecao({ tipo: "traco", id: traco.id });
  }

  // --- Ações -------------------------------------------------------------------

  function apagarSelecionado() {
    if (!selecao) return;
    const d = desenhoRef.current;
    if (selecao.tipo === "nota") {
      salvarPasso({ ...d, notas: (d.notas ?? []).filter((n) => n.id !== selecao.id) });
    } else if (selecao.tipo === "jogador") {
      salvarPasso({
        ...d,
        jogadores: d.jogadores.filter((j) => j.id !== selecao.id),
        tracos: d.tracos.filter((t) => t.jogadorId !== selecao.id),
      });
    } else {
      salvarPasso({ ...d, tracos: d.tracos.filter((t) => t.id !== selecao.id) });
    }
    setSelecao(null);
  }

  function adicionarJogador(lado: Lado) {
    const d = desenhoRef.current;
    if (d.jogadores.length >= LIMITES.jogadores) {
      setAviso(`Chegou ao limite de ${LIMITES.jogadores} jogadores na prancheta.`);
      return;
    }
    let x = campo.largura / 2;
    const y = lado === "ataque" ? -3.5 : 4;
    while (d.jogadores.some((j) => distancia([j.x, j.y], [x, y]) < 2.2) && x < campo.largura - 2) x += 2.2;
    const novo: Jogador = {
      id: novoId(),
      lado,
      rotulo: "",
      x: arredondar(x),
      y,
      cor: lado === "ataque" ? "verde" : "vermelho",
      funcao: "",
    };
    salvarPasso({ ...d, jogadores: [...d.jogadores, novo] });
    setSelecao({ tipo: "jogador", id: novo.id });
    setFerramenta("mover");
    setTimeout(() => rotuloRef.current?.focus(), 0);
  }

  function usarFormacao(chave: string) {
    const modelo = modeloPorChave(modalidade, chave);
    if (!modelo) return;
    salvarPasso(aplicarFormacao(desenhoRef.current, modelo));
    setSelecao(null);
    setAviso(`${modelo.nome} na prancheta. Se não era isso, use Desfazer.`);
  }

  function espelhar() {
    const d = desenhoRef.current;
    if (d.jogadores.length === 0 && d.tracos.length === 0) return;
    salvarPasso(espelharDesenho(d, campo.largura));
    setAviso("Jogada espelhada para o outro lado. Para voltar, use Flip de novo.");
  }

  /** Bola animada ou parada no Play, para a jogada inteira. */
  function mudarModoDaBola(parada: boolean) {
    setParadaNova(parada);
    const d = desenhoRef.current;
    if (caminhosDaBola(d).length === 0 || bolaParada(d) === parada) return;
    salvarPasso({ ...d, tracos: d.tracos.map((t) => (t.tipo === "bola" ? { ...t, parada } : t)) });
  }

  /** Muda a ordem de um caminho da bola: o primeiro é o snap. */
  function mudarOrdemDaBola(id: string, posicao: number) {
    const d = desenhoRef.current;
    const bolas = caminhosDaBola(d);
    const atual = bolas.findIndex((t) => t.id === id);
    if (atual < 0 || atual === posicao) return;
    const nova = bolas.filter((t) => t.id !== id);
    nova.splice(posicao, 0, bolas[atual]);
    let k = 0;
    salvarPasso({ ...d, tracos: d.tracos.map((t) => (t.tipo === "bola" ? nova[k++] : t)) });
  }

  function limparTracos() {
    if (desenhoRef.current.tracos.length === 0) return;
    salvarPasso({ ...desenhoRef.current, tracos: [] });
    setSelecao(null);
    setAviso("Traços apagados. Se não era isso, use Desfazer.");
  }

  function mudarJogador(id: string, mudanca: Partial<Jogador>, comPasso: boolean) {
    const d = desenhoRef.current;
    const novo: Desenho = {
      ...d,
      jogadores: d.jogadores.map((j) => (j.id === id ? { ...j, ...mudanca } : j)),
      // A cor do jogador vale para as rotas dele.
      tracos: mudanca.cor ? d.tracos.map((t) => (t.jogadorId === id ? { ...t, cor: mudanca.cor! } : t)) : d.tracos,
    };
    aplicar(novo, comPasso ? d : null);
  }

  function mudarNota(id: string, mudanca: Partial<Nota>, comPasso: boolean) {
    const d = desenhoRef.current;
    const novo: Desenho = { ...d, notas: (d.notas ?? []).map((n) => (n.id === id ? encaixarNota({ ...n, ...mudanca }) : n)) };
    aplicar(novo, comPasso ? d : null);
  }

  function mudarTraco(id: string, mudanca: Partial<Traco>) {
    const d = desenhoRef.current;
    salvarPasso({ ...d, tracos: d.tracos.map((t) => (t.id === id ? { ...t, ...mudanca } : t)) });
  }

  function limparTempos() {
    const d = desenhoRef.current;
    salvarPasso({ ...d, tracos: d.tracos.map((t) => ({ ...t, atraso: undefined, ritmo: undefined })) });
    setAviso("Todos voltaram a sair juntos no snap.");
  }

  function aoTeclarNoCampo(e: React.KeyboardEvent<SVGSVGElement>) {
    if (anim) {
      if (e.key === " ") {
        e.preventDefault();
        if (anim.tocando) pausar();
        else tocar();
      } else if (e.key === "Escape") {
        e.stopPropagation();
        pararAnimacao();
      }
      return;
    }
    if (rota && (e.key === "Enter" || e.key === "Escape")) {
      e.preventDefault();
      e.stopPropagation();
      concluirRota();
      return;
    }
    if (selecao && (e.key === "Delete" || e.key === "Backspace")) {
      e.preventDefault();
      apagarSelecionado();
      return;
    }
    if (e.key === "Escape" && selecao) {
      e.stopPropagation();
      setSelecao(null);
      return;
    }
    const setas: Record<string, Ponto> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const dir = setas[e.key];
    if (dir && selecao?.tipo === "jogador") {
      e.preventDefault();
      const passo = e.shiftKey ? 2 : 0.5;
      salvarPasso(moverJogador(desenhoRef.current, selecao.id, [dir[0] * passo, dir[1] * passo]));
    } else if (dir && selecao?.tipo === "nota") {
      e.preventDefault();
      const passo = e.shiftKey ? 2 : 0.5;
      salvarPasso(moverNota(desenhoRef.current, selecao.id, "caixa", [dir[0] * passo, dir[1] * passo]));
    }
  }

  function aoTeclar(e: React.KeyboardEvent<HTMLDivElement>) {
    const alvo = e.target as HTMLElement;
    if (alvo.closest("input, textarea, select")) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) refazer();
      else desfazer();
    } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "f") {
      e.preventDefault();
      espelhar();
    }
  }

  async function exportar(modo: "baixar" | "compartilhar") {
    const svg = svgRef.current;
    if (!svg || gerando) return;
    setGerando(true);
    try {
      const titulo = nomeJogada.trim() || "Jogada sem nome";
      const blob = await gerarImagem(svg, titulo, subtitulo);
      const arquivo = nomeDoArquivo(titulo);
      if (modo === "compartilhar") {
        const file = new File([blob], arquivo, { type: "image/png" });
        try {
          await navigator.share({ files: [file], title: titulo });
          return;
        } catch (erro) {
          if (erro instanceof DOMException && erro.name === "AbortError") return;
        }
      }
      baixarArquivo(blob, arquivo);
      setAviso("Imagem baixada. Agora é só mandar no grupo.");
    } catch {
      setAviso("Não consegui gerar a imagem. Tente de novo.");
    } finally {
      setGerando(false);
    }
  }

  // --- Tela ------------------------------------------------------------------

  const jogadorSel = selecao?.tipo === "jogador" ? desenho.jogadores.find((j) => j.id === selecao.id) : undefined;
  const tracoSel = selecao?.tipo === "traco" ? desenho.tracos.find((t) => t.id === selecao.id) : undefined;
  const proporcao = campo.largura / alturaDoCampo(campo);
  const formacoes = FORMACOES[modalidade];
  const botaoFerramenta = (ativo: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${foco} ${
      ativo
        ? "border-forest-500 bg-forest-500 text-white"
        : "border-painel-controle bg-white text-painel-tinta hover:bg-painel-fundo"
    }`;
  const botaoAcao = `inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-painel-controle bg-white px-3 text-sm font-medium text-painel-tinta hover:bg-painel-fundo disabled:cursor-not-allowed disabled:opacity-40 ${foco}`;
  // Como no Playmaker: a bola anima junto com os jogadores ou fica parada,
  // só mostrando para onde vão o snap e os passes.
  const paradaAgora = caminhosDaBola(desenho).length > 0 ? bolaParada(desenho) : paradaNova;
  const modoDaBola = (compacto: boolean) => (
    <fieldset className={compacto ? "flex flex-wrap items-center gap-x-3 gap-y-1.5" : undefined}>
      <legend className={compacto ? "float-left text-sm font-medium" : "mb-1.5 text-sm font-medium"}>Bola no Play</legend>
      <div className="flex flex-wrap gap-1.5">
        {[
          { parada: false, label: "Animada" },
          { parada: true, label: "Parada" },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={paradaAgora === o.parada}
            onClick={() => mudarModoDaBola(o.parada)}
            className={botaoFerramenta(paradaAgora === o.parada)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className={compacto ? "sr-only" : "mt-1.5 text-sm text-painel-suave"}>
        {paradaAgora
          ? "A bola fica no desenho, só mostrando para onde vão o snap e os passes."
          : "A bola anda junto com os jogadores: sai no snap e cada passe chega no recebedor."}
      </p>
    </fieldset>
  );
  const descricaoCampo = `Prancheta de ${modalidade === "flag" ? "flag" : "fullpad"} com ${desenho.jogadores.length} jogadores e ${desenho.tracos.length} traços.`;

  const botaoTelaCheia = (
    <button type="button" onClick={() => setTelaCheia((t) => !t)} className={botaoAcao} aria-pressed={telaCheia}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <path
          d={telaCheia ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {telaCheia ? "Sair da tela cheia" : "Tela cheia"}
    </button>
  );

  const barra = (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="Ferramentas"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin] sm:flex-wrap sm:overflow-visible"
      >
        <button
          type="button"
          aria-pressed={grade}
          onClick={alternarGrade}
          className={botaoFerramenta(grade)}
          title="Marca a rota ponto a ponto, travando de jarda em jarda"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
          </svg>
          Grade
        </button>
        {(["mover", ...TIPOS_TRACO.map((t) => t.valor), "nota"] as Ferramenta[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={ferramenta === f}
            onClick={() => {
              pararAnimacao();
              encerrarRota();
              setFerramenta(f);
            }}
            className={botaoFerramenta(ferramenta === f)}
          >
            <IconeFerramenta ferramenta={f} />
            {f === "mover" ? "Mover" : f === "nota" ? "Balão" : TIPOS_TRACO.find((t) => t.valor === f)!.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={curva}
          onClick={() => setCurva((c) => !c)}
          className={botaoFerramenta(curva)}
          title="Os próximos traços saem em curva"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path d="M4 19c2-9 7-14 16-14" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
          </svg>
          Curva
        </button>
      </div>
      {anim ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-painel-fundo px-3 py-2">
          <button
            type="button"
            onClick={anim.tocando ? pausar : tocar}
            className={`${botaoFerramenta(true)} min-w-[7.5rem] justify-center`}
          >
            <IconePlay pausar={anim.tocando} />
            {anim.tocando ? "Pausar" : anim.t >= roteiro.total ? "Repetir" : "Continuar"}
          </button>
          <input
            type="range"
            min={0}
            max={Number(roteiro.total.toFixed(2))}
            step={0.01}
            value={Math.min(anim.t, roteiro.total)}
            onChange={(e) => irPara(Number(e.target.value))}
            aria-label="Momento da jogada"
            aria-valuetext={`${NOMES_FASES[faseEm(roteiro, anim.t)]}, ${anim.t.toFixed(1)} de ${roteiro.total.toFixed(1)} segundos`}
            className="h-11 min-w-[8rem] flex-1 cursor-pointer accent-forest-500"
          />
          <span id="prancheta-fase" className="w-28 shrink-0 text-sm font-semibold text-forest-700">{NOMES_FASES[faseEm(roteiro, anim.t)]}</span>
          <button type="button" aria-pressed={lento} onClick={() => setLento((v) => !v)} className={botaoFerramenta(lento)}>
            Lento
          </button>
          <button type="button" onClick={pararAnimacao} className={botaoAcao}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" />
            </svg>
            Parar
          </button>
          {botaoTelaCheia}
        </div>
      ) : (
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin] sm:flex-wrap sm:overflow-visible">
        {rota ? (
          <button type="button" onClick={concluirRota} className={`${botaoFerramenta(true)} min-w-[8.75rem] justify-center`}>
            Concluir traço
          </button>
        ) : (
          <button type="button" onClick={tocar} className={`${botaoFerramenta(true)} min-w-[8.75rem] justify-center`}>
            <IconePlay />
            Play
          </button>
        )}
        <button type="button" onClick={desfazer} disabled={passado.current.length === 0} className={botaoAcao}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Desfazer
        </button>
        <button type="button" onClick={refazer} disabled={futuro.current.length === 0} className={botaoAcao}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Refazer
        </button>
        <button
          type="button"
          onClick={espelhar}
          disabled={desenho.jogadores.length === 0 && desenho.tracos.length === 0}
          className={botaoAcao}
          title="Espelha a jogada para o outro lado do campo (tecla F)"
          aria-keyshortcuts="F"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
            <path d="M12 3v18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeDasharray="2.5 2.5" />
            <path d="M9 6 3 18h6zM15 6l6 12h-6z" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
          </svg>
          Flip
        </button>
        <button type="button" onClick={apagarSelecionado} disabled={!selecao} className={botaoAcao}>
          <Icone nome="fechar" className="h-5 w-5" />
          Apagar
        </button>
        <button type="button" onClick={() => adicionarJogador("ataque")} className={botaoAcao}>
          <Icone nome="adicionar" className="h-5 w-5" />
          Ataque
        </button>
        <button type="button" onClick={() => adicionarJogador("defesa")} className={botaoAcao}>
          <Icone nome="adicionar" className="h-5 w-5" />
          Defesa
        </button>
        <label className="sr-only" htmlFor="prancheta-formacao">
          Formação pronta
        </label>
        <select
          id="prancheta-formacao"
          value=""
          onChange={(e) => {
            if (e.target.value) usarFormacao(e.target.value);
          }}
          className={`${botaoAcao} cursor-pointer pr-8`}
        >
          <option value="">Formação pronta</option>
          {(["ataque", "defesa"] as Lado[]).map((lado) => (
            <optgroup key={lado} label={lado === "ataque" ? "Ataque" : "Defesa"}>
              {formacoes
                .filter((f) => f.lado === lado)
                .map((f) => (
                  <option key={f.chave} value={f.chave}>
                    {f.nome}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <button type="button" onClick={limparTracos} disabled={desenho.tracos.length === 0} className={botaoAcao}>
          Apagar traços
        </button>
        {botaoTelaCheia}
      </div>
      )}
      {/* Altura fixa: a dica muda de tamanho e o campo não pode sair do lugar. */}
      <p className="min-h-[3.75rem] text-sm text-painel-suave sm:min-h-10">
        {anim
          ? `Os jogadores fazem a jogada padrão: motion antes do snap, a rota depois${
              caminhosDaBola(desenho).length === 0
                ? ""
                : bolaParada(desenho)
                  ? ", e a bola fica parada no desenho"
                  : ", e a bola segue os caminhos dela"
            }. As opções pontilhadas ficam só no desenho. Toque em Parar para voltar a editar.`
          : rota
            ? "Toque em cada ponto. Para terminar, toque de novo no último ponto ou em Concluir traço."
            : grade && ferramenta !== "mover" && ferramenta !== "nota"
              ? "Toque no jogador e depois em cada ponto: trava de jarda em jarda. Para desenhar livre, desligue a Grade."
              : DICAS[ferramenta]}
      </p>
      {ferramenta === "bola" && !anim && modoDaBola(true)}
      <p role="status" aria-live="polite" className={aviso ? "text-sm font-semibold text-forest-700" : "sr-only"}>
        {aviso ?? ""}
      </p>
    </div>
  );

  // Com a grade, o traço em construção aparece inteiro, já até a mira.
  const marcados = rota ? pontosDaRota(rota) : [];
  const naGrade: Traco | null =
    rota && mira && distancia(marcados[marcados.length - 1], mira) > 0.05 ? { ...rota.base, pontos: [...marcados, mira] } : null;
  const visivel = naGrade ? { ...desenho, tracos: desenho.tracos.filter((t) => t.id !== naGrade.id) } : desenho;
  const donoDaRota: Selecao = rota?.base.jogadorId ? { tipo: "jogador", id: rota.base.jogadorId } : null;

  const quadro = (
    <CampoJogada
      ref={svgRef}
      modalidade={modalidade}
      desenho={anim ? desenhoNoTempo(desenho, roteiro, anim.t) : visivel}
      bola={anim ? bolaNoTempo(desenho, roteiro, anim.t) : null}
      selecao={anim ? null : rota ? donoDaRota : selecao}
      rascunho={anim ? null : (naGrade ?? rascunho)}
      mira={anim || !rota ? null : mira}
      atenuarTracos={Boolean(anim)}
      titulo={descricaoCampo}
      tabIndex={0}
      onPointerDown={aoApertar}
      onPointerMove={aoMover}
      onPointerUp={(e) => aoSoltar(e)}
      onPointerLeave={() => {
        if (!arrasto.current) setMira(null);
      }}
      onPointerCancel={(e) => aoSoltar(e, true)}
      onKeyDown={aoTeclarNoCampo}
      className={`block h-auto select-none rounded-xl border border-painel-linha ${foco} ${
        anim || ferramenta === "mover" ? "cursor-default" : "cursor-crosshair"
      } ${telaCheia ? "" : "w-full"}`}
      style={{
        touchAction: "none",
        aspectRatio: `${campo.largura} / ${alturaDoCampo(campo)}`,
        // Na tela cheia o campo cresce até encostar na largura ou na altura.
        width: telaCheia ? `min(100cqw, calc(100cqh * ${proporcao.toFixed(4)}))` : undefined,
      }}
    />
  );

  const painelSelecao = jogadorSel ? (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Jogador selecionado</h3>
        <button type="button" onClick={() => setSelecao(null)} className={`${botaoSecundario} px-3`}>
          Fechar
        </button>
      </div>
      <div className="grid grid-cols-[6rem_1fr] items-end gap-3">
        <div>
          <label htmlFor="prancheta-rotulo" className="mb-1 block text-sm font-medium">
            Posição
          </label>
          <input
            id="prancheta-rotulo"
            ref={rotuloRef}
            value={jogadorSel.rotulo}
            maxLength={LIMITES.rotulo}
            autoComplete="off"
            onChange={(e) => mudarJogador(jogadorSel.id, { rotulo: e.target.value.toUpperCase() }, false)}
            className={`${campoTexto} text-center font-bold uppercase`}
          />
        </div>
        <p className="pb-2 text-sm text-painel-suave">
          {jogadorSel.lado === "ataque" ? "Ataque" : "Defesa"}. Até {LIMITES.rotulo} letras, como QB, X ou LB.
        </p>
      </div>
      <Cores nome="cor-jogador" valor={jogadorSel.cor} aoMudar={(c) => mudarJogador(jogadorSel.id, { cor: c }, true)} />
      <div>
        <label htmlFor="prancheta-funcao" className="mb-1 block text-sm font-medium">
          Função {jogadorSel.rotulo ? `do ${jogadorSel.rotulo}` : "dele"} nesta jogada
        </label>
        <textarea
          id="prancheta-funcao"
          ref={funcaoRef}
          rows={3}
          maxLength={LIMITES.funcao}
          value={jogadorSel.funcao}
          onChange={(e) => mudarJogador(jogadorSel.id, { funcao: e.target.value }, false)}
          placeholder="Ex.: corre 12 jardas e quebra para dentro. Lê o safety."
          className={`${campoTexto} min-h-[5.5rem] py-2`}
        />
      </div>
    </div>
  ) : tracoSel?.tipo === "bola" ? (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Caminho da bola</h3>
        <button type="button" onClick={() => setSelecao(null)} className={`${botaoSecundario} px-3`}>
          Fechar
        </button>
      </div>
      {modoDaBola(false)}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Ordem</legend>
        <div className="flex flex-wrap gap-1.5">
          {caminhosDaBola(desenho).map((t, i) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === tracoSel.id}
              onClick={() => mudarOrdemDaBola(tracoSel.id, i)}
              className={`${botaoFerramenta(t.id === tracoSel.id)} min-w-11 justify-center`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-painel-suave">A bola 1 é o snap. As outras são os passes, na ordem.</p>
      </fieldset>
      <TempoDoTraco desenho={desenho} traco={tracoSel} aoMudar={mudarTraco} />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5 accent-forest-700"
          checked={tracoSel.curva}
          onChange={(e) => mudarTraco(tracoSel.id, { curva: e.target.checked })}
        />
        Caminho em curva
      </label>
    </div>
  ) : tracoSel ? (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Traço selecionado</h3>
        <button type="button" onClick={() => setSelecao(null)} className={`${botaoSecundario} px-3`}>
          Fechar
        </button>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Tipo</legend>
        <div className="flex flex-wrap gap-1.5">
          {TIPOS_TRACO.filter((t) => t.valor !== "bola").map((t) => (
            <button
              key={t.valor}
              type="button"
              aria-pressed={tracoSel.tipo === t.valor}
              onClick={() => mudarTraco(tracoSel.id, { tipo: t.valor })}
              className={botaoFerramenta(tracoSel.tipo === t.valor)}
            >
              <IconeFerramenta ferramenta={t.valor} />
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5 accent-forest-700"
          checked={tracoSel.curva}
          onChange={(e) => mudarTraco(tracoSel.id, { curva: e.target.checked })}
        />
        Traço em curva
      </label>
      {tracoSel.tipo !== "opcao" && tracoSel.jogadorId && (
        <TempoDoTraco desenho={desenho} traco={tracoSel} aoMudar={mudarTraco} />
      )}
      <Cores nome="cor-traco" valor={tracoSel.cor} aoMudar={(c) => mudarTraco(tracoSel.id, { cor: c })} />
    </div>
  ) : null;

  const notaSel = selecao?.tipo === "nota" ? desenho.notas?.find((n) => n.id === selecao.id) : undefined;
  const painelNota =
    notaSel && !anim ? (
      <div className="space-y-2 rounded-xl border border-painel-linha bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="prancheta-nota" className="text-sm font-semibold">
            Texto do balão
          </label>
          <button type="button" onClick={() => setSelecao(null)} className={`${botaoSecundario} px-3`}>
            Fechar
          </button>
        </div>
        <textarea
          id="prancheta-nota"
          ref={notaRef}
          rows={2}
          maxLength={LIMITES.nota}
          value={notaSel.texto}
          onChange={(e) => mudarNota(notaSel.id, { texto: e.target.value }, false)}
          placeholder="Ex.: Ler o safety. Se ele subir, vai de go."
          className={`${campoTexto} min-h-[4rem] py-2`}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5 accent-forest-700"
              checked={Boolean(notaSel.ponta)}
              onChange={(e) => {
                const c = caixaDaNota(notaSel);
                const y = c.baixo - 2.5 >= -campo.atras ? c.baixo - 2.5 : c.cima + 2.5;
                mudarNota(notaSel.id, { ponta: e.target.checked ? prenderNoCampo([notaSel.x, y]) : null }, true);
              }}
            />
            Com ponta
          </label>
          <button type="button" onClick={apagarSelecionado} className={`${botaoSecundario} px-3`}>
            Apagar balão
          </button>
        </div>
        <p className="text-sm text-painel-suave">
          Arraste o balão para mudar de lugar. Com ele selecionado, arraste a bolinha amarela para mudar para onde a ponta
          aponta.
        </p>
      </div>
    ) : null;

  const funcoes = (["ataque", "defesa"] as Lado[])
    .map((lado) => ({ lado, jogadores: desenho.jogadores.filter((j) => j.lado === lado) }))
    .filter((g) => g.jogadores.length > 0);

  return (
    <div onKeyDown={aoTeclar}>
      {telaCheia ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Prancheta em tela cheia"
          className="fixed inset-0 z-50 flex flex-col gap-2 bg-white p-2 sm:p-3"
        >
          {barra}
          {painelNota}
          <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">{quadro}</div>
          {modalidade === "fullpad" && (
            <p className="text-center text-xs text-painel-suave sm:hidden">Vire o celular de lado para o campo ficar maior.</p>
          )}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-3">
            {barra}
            <div className="mx-auto" style={{ maxWidth: `calc(72vh * ${proporcao.toFixed(3)})` }}>
              {quadro}
            </div>
            {painelNota}
            <TemposDaJogada desenho={desenho} aoMudar={mudarTraco} aoLimpar={limparTempos} />
            <div className="flex flex-wrap gap-2">
              {compartilhavel && (
                <button type="button" onClick={() => exportar("compartilhar")} disabled={gerando || Boolean(anim)} className={botaoAcao}>
                  <Icone nome="whatsapp" className="h-5 w-5" />
                  Compartilhar imagem
                </button>
              )}
              <button type="button" onClick={() => exportar("baixar")} disabled={gerando || Boolean(anim)} className={botaoAcao}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                  <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {gerando ? "Gerando imagem..." : "Baixar imagem"}
              </button>
            </div>
          </div>
          <aside className="space-y-6">
            {painelSelecao && <div className="rounded-xl border border-painel-linha bg-white p-4">{painelSelecao}</div>}
            <div>
              <h3 className="mb-1 font-semibold">Função de cada posição</h3>
              <p className="mb-3 text-sm text-painel-suave">Toque numa posição para escrever o que ela faz.</p>
              {funcoes.length === 0 ? (
                <p className="text-sm text-painel-suave">Nenhum jogador na prancheta.</p>
              ) : (
                <div className="space-y-4">
                  {funcoes.map((g) => (
                    <div key={g.lado}>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-painel-suave">
                        {g.lado === "ataque" ? "Ataque" : "Defesa"}
                      </p>
                      <ul className="divide-y divide-painel-linha rounded-xl border border-painel-linha bg-white">
                        {g.jogadores.map((j) => (
                          <li key={j.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelecao({ tipo: "jogador", id: j.id });
                                setTimeout(() => funcaoRef.current?.focus(), 0);
                              }}
                              aria-current={selecao?.id === j.id ? "true" : undefined}
                              className={`flex min-h-11 w-full items-start gap-3 px-3 py-2 text-left text-sm hover:bg-painel-fundo ${foco} ${
                                selecao?.id === j.id ? "bg-painel-realce" : ""
                              }`}
                            >
                              <span
                                className="mt-0.5 inline-flex h-7 min-w-9 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold text-white"
                                style={{ background: CORES[j.cor] }}
                              >
                                {j.rotulo || "?"}
                              </span>
                              <span className={j.funcao ? "text-painel-tinta" : "text-painel-suave"}>
                                {j.funcao || "Sem função escrita"}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
