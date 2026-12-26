import { memo } from "react";
import {
  alturaDoCampo,
  aoLadoDoJogador,
  bolaParada,
  CAMPOS,
  caminhosDaBola,
  CORES,
  RAIO_JOGADOR,
  type Desenho,
  type Jogador,
  type Modalidade,
  type Nota,
  type Ponto,
  type Traco,
} from "@/lib/playbook";
import { caixaDaNota, centroDaLinha, NOTA_FONTE, pontaDaNota } from "@/lib/playbookNotas";
import {
  barraDeBloqueio,
  caminhoCurvo,
  caminhoReto,
  direcaoFinal,
  pontaDeSeta,
  recuarFim,
  zigueZague,
} from "@/lib/playbookGeometria";

// Desenho da jogada em SVG, sem estado: serve à prancheta, às miniaturas da
// lista e à imagem para mandar no grupo. Medidas em jardas (viewBox).

const FONTE = "Arial, Helvetica, sans-serif";
const FUNDO = "#f4f8f3";
const LINHA_CAMPO = "#c3d3c7";
const NUMERO_CAMPO = "#8aa394";
const SCRIMMAGE = "#2f6fd6";
const ESPESSURA = 0.24;
const SETA = 1.15;
const COURO = "#8a4b24";
const COURO_ESCURO = "#4f2812";

export type Selecao = { tipo: "jogador" | "traco" | "nota"; id: string } | null;

function paraTela(frente: number, [x, y]: Ponto): Ponto {
  return [x, frente - y];
}

/** Memorizado: no Play só os jogadores e a bola mudam de um quadro para o outro. */
const MarcasDoCampo = memo(function MarcasDoCampo({ modalidade, numeros }: { modalidade: Modalidade; numeros: boolean }) {
  const campo = CAMPOS[modalidade];
  const altura = alturaDoCampo(campo);
  const linhas: React.ReactNode[] = [];
  for (let jardas = -Math.floor(campo.atras / 5) * 5; jardas <= campo.frente; jardas += 5) {
    if (jardas === 0) continue;
    const y = campo.frente - jardas;
    linhas.push(
      <line key={`l${jardas}`} x1={0} x2={campo.largura} y1={y} y2={y} stroke={LINHA_CAMPO} strokeWidth={0.1} />,
    );
    if (!numeros) continue;
    linhas.push(
      <text
        key={`n${jardas}`}
        x={0.5}
        y={y - 0.35}
        fontSize={0.95}
        fill={NUMERO_CAMPO}
        fontFamily={FONTE}
        fontWeight={700}
      >
        {Math.abs(jardas)}
      </text>
    );
  }
  const marcas: React.ReactNode[] = [];
  for (let jardas = -campo.atras + 1; jardas < campo.frente; jardas++) {
    if (jardas % 5 === 0) continue;
    const y = campo.frente - jardas;
    marcas.push(
      <line key={`e${jardas}`} x1={0} x2={0.6} y1={y} y2={y} />,
      <line key={`d${jardas}`} x1={campo.largura - 0.6} x2={campo.largura} y1={y} y2={y} />,
      ...campo.hashes.map((h) => <line key={`h${h}${jardas}`} x1={h - 0.35} x2={h + 0.35} y1={y} y2={y} />)
    );
  }
  return (
    <g>
      <rect x={0} y={0} width={campo.largura} height={altura} fill={FUNDO} />
      {linhas}
      <g stroke={LINHA_CAMPO} strokeWidth={0.1}>
        {marcas}
      </g>
      <line
        x1={0}
        x2={campo.largura}
        y1={campo.frente}
        y2={campo.frente}
        stroke={SCRIMMAGE}
        strokeWidth={0.16}
        strokeOpacity={0.75}
      />
    </g>
  );
});

export const TracoSvg = memo(function TracoSvg({
  traco,
  frente,
  fantasma = false,
  reforco = 1,
}: {
  traco: Traco;
  frente: number;
  fantasma?: boolean;
  /** Traço mais grosso, para o desenho pequeno no papel. */
  reforco?: number;
}) {
  const espessura = ESPESSURA * reforco;
  const tamanhoSeta = SETA * reforco;
  const cor = CORES[traco.cor];
  const pontos = traco.pontos.map((p) => paraTela(frente, p));
  if (pontos.length < 2) return null;
  const fim = pontos[pontos.length - 1];
  const direcao = direcaoFinal(pontos);
  const linha = { fill: "none", stroke: cor, strokeWidth: espessura, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const opacidade = fantasma ? 0.55 : 1;

  if (traco.tipo === "bloqueio") {
    const [a, b] = barraDeBloqueio(fim, direcao, 1.3);
    return (
      <g opacity={opacidade}>
        <path d={traco.curva ? caminhoCurvo(pontos) : caminhoReto(pontos)} {...linha} />
        <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...linha} strokeWidth={espessura * 1.2} />
      </g>
    );
  }

  if (traco.tipo === "bola") {
    // A ponta não tem seta: leva o número da ordem, desenhado por cima de tudo.
    return (
      <g opacity={opacidade}>
        <path
          d={traco.curva ? caminhoCurvo(pontos) : caminhoReto(pontos)}
          {...linha}
          stroke={COURO}
          strokeWidth={espessura * 0.85}
          strokeDasharray="0.45 0.35"
        />
      </g>
    );
  }

  if (traco.tipo === "zona") {
    return (
      <g opacity={opacidade}>
        <path
          d={traco.curva ? caminhoCurvo(pontos) : caminhoReto(pontos)}
          {...linha}
          strokeDasharray="0.55 0.45"
        />
        <ellipse
          cx={fim[0]}
          cy={fim[1]}
          rx={2.6}
          ry={1.6}
          fill={cor}
          fillOpacity={0.14}
          stroke={cor}
          strokeWidth={espessura * 0.8}
          strokeDasharray="0.55 0.45"
        />
      </g>
    );
  }

  const seta = pontaDeSeta(fim, direcao, tamanhoSeta);
  const corpo = recuarFim(pontos, tamanhoSeta * 0.7);
  let d: string;
  if (traco.tipo === "motion") d = caminhoReto(zigueZague(corpo, 0.38, 0.95, 1.2));
  else d = traco.curva ? caminhoCurvo(corpo) : caminhoReto(corpo);
  return (
    <g opacity={opacidade}>
      <path d={d} {...linha} strokeDasharray={traco.tipo === "opcao" ? "0.7 0.5" : undefined} />
      <polygon points={seta.map((p) => p.join(",")).join(" ")} fill={cor} />
    </g>
  );
});

/** Bola de futebol americano, com os cadarços. */
export function BolaSvg({ ponto, frente, escala = 1 }: { ponto: Ponto; frente: number; escala?: number }) {
  const [x, y] = paraTela(frente, ponto);
  const rx = 0.62 * escala;
  const ry = 0.38 * escala;
  return (
    <g transform={`translate(${x} ${y}) rotate(-35)`}>
      <ellipse rx={rx} ry={ry} fill={COURO} stroke="#ffffff" strokeWidth={0.09} />
      <g stroke="#ffffff" strokeWidth={0.07} strokeLinecap="round">
        <line x1={-rx * 0.42} x2={rx * 0.42} y1={0} y2={0} />
        {[-0.25, 0, 0.25].map((k) => (
          <line key={k} x1={rx * k} x2={rx * k} y1={-ry * 0.32} y2={ry * 0.32} />
        ))}
      </g>
    </g>
  );
}

function NumeroDaBola({ ponto, frente, numero }: { ponto: Ponto; frente: number; numero: number }) {
  const [x, y] = paraTela(frente, ponto);
  return (
    <g>
      <circle cx={x} cy={y} r={0.52} fill={COURO_ESCURO} stroke="#ffffff" strokeWidth={0.08} />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontFamily={FONTE} fontWeight={700} fontSize={0.66} fill="#ffffff">
        {numero}
      </text>
    </g>
  );
}

const PAPEL = "#ffffff";
const TINTA_NOTA = "#17231b";

/**
 * Balão de anotação. Sem texto ele só aparece enquanto está selecionado na
 * prancheta, e fica fora da imagem baixada.
 */
function NotaSvg({ nota, frente, selecionada }: { nota: Nota; frente: number; selecionada: boolean }) {
  const vazia = nota.texto.trim() === "";
  if (vazia && !selecionada) return null;
  const c = caixaDaNota(nota);
  const ponta = pontaDaNota(nota, c);
  const tela = (p: Ponto) => paraTela(frente, p).join(",");
  const borda = 0.1;
  return (
    <g data-ui={vazia ? "" : undefined}>
      <rect
        x={c.esquerda}
        y={frente - c.cima}
        width={c.largura}
        height={c.altura}
        rx={0.35}
        fill={PAPEL}
        stroke={TINTA_NOTA}
        strokeWidth={borda}
      />
      {ponta && (
        <>
          <polygon
            points={[ponta.dentro[0], ponta.base[0], ponta.ponta, ponta.base[1], ponta.dentro[1]].map(tela).join(" ")}
            fill={PAPEL}
          />
          <polyline
            points={[ponta.base[0], ponta.ponta, ponta.base[1]].map(tela).join(" ")}
            fill="none"
            stroke={TINTA_NOTA}
            strokeWidth={borda}
            strokeLinejoin="round"
          />
        </>
      )}
      {c.linhas.map((linha, i) => (
        <text
          key={i}
          x={nota.x}
          // Linha de base um pouco abaixo do centro: o texto fica no meio da linha.
          y={frente - centroDaLinha(c, i) + NOTA_FONTE * 0.36}
          textAnchor="middle"
          fontFamily={FONTE}
          fontSize={NOTA_FONTE}
          fontStyle={vazia ? "italic" : undefined}
          fill={vazia ? "#7a8a80" : TINTA_NOTA}
        >
          {linha}
        </text>
      ))}
    </g>
  );
}

function tamanhoDoRotulo(rotulo: string) {
  if (rotulo.length <= 1) return 1.15;
  if (rotulo.length === 2) return 0.92;
  return 0.7;
}

/** A peça em volta do ponto zero. Quem anda é o grupo de fora, com a letra e a cor juntas. */
const PecaSvg = memo(function PecaSvg({ rotulo, corDaPeca, lado, reforco }: { rotulo: string; corDaPeca: Jogador["cor"]; lado: Jogador["lado"]; reforco: number }) {
  const cor = CORES[corDaPeca];
  const ataque = lado === "ataque";
  const r = RAIO_JOGADOR * reforco;
  // O center vai num quadrado, como nos playbooks.
  const quadrado = ataque && rotulo.toUpperCase() === "C";
  return (
    <>
      {quadrado ? (
        <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={0.15} fill={cor} stroke="#ffffff" strokeWidth={0.12} />
      ) : (
        <circle r={r} fill={ataque ? cor : "#ffffff"} stroke={ataque ? "#ffffff" : cor} strokeWidth={ataque ? 0.12 : 0.22} />
      )}
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={FONTE}
        fontWeight={700}
        fontSize={tamanhoDoRotulo(rotulo) * reforco}
        fill={ataque ? "#ffffff" : cor}
      >
        {rotulo}
      </text>
    </>
  );
});

function JogadorSvg({ jogador, frente, reforco = 1 }: { jogador: Jogador; frente: number; reforco?: number }) {
  const [x, y] = paraTela(frente, [jogador.x, jogador.y]);
  return (
    <g transform={`translate(${x} ${y})`}>
      <PecaSvg rotulo={jogador.rotulo} corDaPeca={jogador.cor} lado={jogador.lado} reforco={reforco} />
    </g>
  );
}

function MiraSvg({ ponto, largura, altura, frente }: { ponto: Ponto; largura: number; altura: number; frente: number }) {
  const [x, y] = paraTela(frente, ponto);
  const jardas = Number(Math.abs(ponto[1]).toFixed(1)).toLocaleString("pt-BR");
  const naDireita = x > largura - 5;
  return (
    <g data-ui="" pointerEvents="none">
      <g stroke="#56625b" strokeWidth={0.08} strokeOpacity={0.8}>
        <line x1={x} x2={x} y1={0} y2={altura} />
        <line x1={0} x2={largura} y1={y} y2={y} />
      </g>
      <text
        x={naDireita ? x - 0.6 : x + 0.6}
        y={y < 2 ? y + 1.6 : y - 0.6}
        textAnchor={naDireita ? "end" : "start"}
        fontSize={1.1}
        fontWeight={700}
        fontFamily={FONTE}
        fill="#14201a"
        stroke={FUNDO}
        strokeWidth={0.3}
        paintOrder="stroke"
      >
        {jardas} jd{ponto[1] < 0 ? " atrás" : ""}
      </text>
    </g>
  );
}

export function CampoJogada({
  modalidade,
  desenho,
  selecao = null,
  rascunho = null,
  mira = null,
  atenuarTracos = false,
  bola = null,
  recorte,
  reforco = 1,
  titulo,
  className,
  ref,
  ...resto
}: {
  modalidade: Modalidade;
  desenho: Desenho;
  selecao?: Selecao;
  /** Traço sendo desenhado agora, ainda sem soltar o dedo. */
  rascunho?: Traco | null;
  /** Cruz da grade, no ponto onde o próximo toque vai cair. */
  mira?: Ponto | null;
  /** Traços mais claros, para os jogadores andando por cima aparecerem. */
  atenuarTracos?: boolean;
  /** Bola em movimento, durante a animação. */
  bola?: Ponto | null;
  /** Mostra só uma parte do campo, na impressão. */
  recorte?: { x: number; y: number; largura: number; altura: number };
  /** Peças e traços maiores, para o desenho pequeno no papel. */
  reforco?: number;
  /** Texto para leitor de tela. */
  titulo: string;
  className?: string;
  ref?: React.Ref<SVGSVGElement>;
} & Omit<React.SVGProps<SVGSVGElement>, "ref">) {
  const campo = CAMPOS[modalidade];
  const altura = alturaDoCampo(campo);
  const selecionado =
    selecao?.tipo === "jogador" ? desenho.jogadores.find((j) => j.id === selecao.id) : undefined;
  const tracoSelecionado =
    selecao?.tipo === "traco" ? desenho.tracos.find((t) => t.id === selecao.id) : undefined;
  const notaSelecionada = selecao?.tipo === "nota" ? desenho.notas?.find((n) => n.id === selecao.id) : undefined;
  const caixaSelecionada = notaSelecionada && caixaDaNota(notaSelecionada);
  // Parada, a bola fica no começo do snap e cada caminho mostra a ordem na
  // ponta. Andando, só a bola aparece. Na bola parada, o desenho continua
  // igual durante o Play.
  const caminhos = atenuarTracos && !bolaParada(desenho) ? [] : caminhosDaBola(desenho);

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={
        recorte
          ? [recorte.x, recorte.y, recorte.largura, recorte.altura].map((n) => Number(n.toFixed(3))).join(" ")
          : `0 0 ${Number(campo.largura.toFixed(3))} ${altura}`
      }
      role="img"
      aria-label={titulo}
      className={className}
      {...resto}
    >
      {/* No recorte, o número da jarda sairia cortado na borda. */}
      <MarcasDoCampo modalidade={modalidade} numeros={!recorte} />
      {tracoSelecionado && (
        <path
          data-ui=""
          d={caminhoReto(tracoSelecionado.pontos.map((p) => paraTela(campo.frente, p)))}
          fill="none"
          stroke="#f5b400"
          strokeOpacity={0.45}
          strokeWidth={1.1}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {desenho.tracos.map((t) => (
        <TracoSvg key={t.id} traco={t} frente={campo.frente} fantasma={atenuarTracos} reforco={reforco} />
      ))}
      {rascunho && <TracoSvg traco={rascunho} frente={campo.frente} fantasma />}
      {desenho.jogadores.map((j) => (
        <JogadorSvg key={j.id} jogador={j} frente={campo.frente} reforco={reforco} />
      ))}
      {caminhos[0] && <BolaSvg ponto={aoLadoDoJogador(caminhos[0].pontos[0], desenho.jogadores)} frente={campo.frente} />}
      {caminhos.map((t, i) => (
        <NumeroDaBola
          key={t.id}
          numero={i + 1}
          frente={campo.frente}
          ponto={aoLadoDoJogador(t.pontos[t.pontos.length - 1], desenho.jogadores)}
        />
      ))}
      {bola && <BolaSvg ponto={bola} frente={campo.frente} escala={1.1} />}
      {desenho.notas?.map((n) => (
        <NotaSvg key={n.id} nota={n} frente={campo.frente} selecionada={n.id === notaSelecionada?.id} />
      ))}
      {caixaSelecionada && (
        <rect
          data-ui=""
          x={caixaSelecionada.esquerda - 0.3}
          y={campo.frente - caixaSelecionada.cima - 0.3}
          width={caixaSelecionada.largura + 0.6}
          height={caixaSelecionada.altura + 0.6}
          rx={0.55}
          fill="none"
          stroke="#f5b400"
          strokeWidth={0.25}
        />
      )}
      {notaSelecionada?.ponta && (
        <circle
          data-ui=""
          cx={notaSelecionada.ponta[0]}
          cy={campo.frente - notaSelecionada.ponta[1]}
          r={0.42}
          fill="#f5b400"
          fillOpacity={0.85}
          stroke="#ffffff"
          strokeWidth={0.08}
        />
      )}
      {mira && <MiraSvg ponto={mira} largura={campo.largura} altura={altura} frente={campo.frente} />}
      {selecionado && (
        <circle
          data-ui=""
          cx={selecionado.x}
          cy={campo.frente - selecionado.y}
          r={RAIO_JOGADOR + 0.45}
          fill="none"
          stroke="#f5b400"
          strokeWidth={0.3}
        />
      )}
    </svg>
  );
}
